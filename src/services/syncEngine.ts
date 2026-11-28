// Motor de sincronización secuencial, controlado y tolerante a fallos sin pérdida de datos

import type {
  BackendError,
  LinksDetails,
  PendingOperation,
  SyncStatusSnapshot,
} from '../types/domain';
import { applyOperation, checkHealth, fetchSnapshot } from './backend';
import { CACHE_KEYS, dataCache } from './dataCache';
import { getMetaValue, localDb, META_KEYS } from './localDb';
import {
  applyStandaloneChanges,
  commitOperationChanges,
  replaceConfirmedSnapshot,
} from './localRepository';
import {
  getOrderedRunnableOperations,
  listPendingOperations,
  markOperationConflict,
  markOperationInFlight,
  markOperationRetryLater,
  toOperationPayload,
} from './operationQueue';

type StatusListener = (snapshot: SyncStatusSnapshot) => void;

const CONFLICT_CODES = new Set(['CONFLICT', 'REUSE', 'DUPLICATE', 'VALIDATION', 'LINKS']);

class SyncEngineService {
  private listeners = new Set<StatusListener>();
  private runningPromise: Promise<void> | null = null;
  private retryTimer: number | null = null;
  private initializedListeners = false;
  private reconnectAttempts = 0;

  private state: SyncStatusSnapshot = {
    connectionState: typeof navigator !== 'undefined' && navigator.onLine ? 'online' : 'offline',
    browserOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    backendReachable: false,
    backendMessage: null,
    isSyncing: false,
    pendingCount: 0,
    conflictCount: 0,
    lastSyncAt: null,
    storagePersisted: null,
  };

  getStatus(): SyncStatusSnapshot {
    return { ...this.state };
  }

  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getStatus();
    for (const fn of this.listeners) {
      fn(snap);
    }
  }

  private computeConnectionState(): SyncStatusSnapshot['connectionState'] {
    if (this.state.isSyncing) return 'syncing';
    if (this.state.conflictCount > 0) return 'error';
    if (!this.state.browserOnline || !this.state.backendReachable) return 'offline';
    return 'online';
  }

  async refreshCountsFromDb(): Promise<void> {
    const [ops, lastSyncAt, storagePersistedStr] = await Promise.all([
      listPendingOperations(),
      getMetaValue(META_KEYS.LAST_SYNC_AT),
      getMetaValue(META_KEYS.STORAGE_PERSISTED),
    ]);
    const conflictCount = ops.filter((o) => o.status === 'conflict').length;
    this.state.pendingCount = ops.length;
    this.state.conflictCount = conflictCount;
    this.state.lastSyncAt = lastSyncAt;
    this.state.storagePersisted =
      storagePersistedStr === 'true' ? true : storagePersistedStr === 'false' ? false : null;
    this.state.connectionState = this.computeConnectionState();
    this.emit();
  }

  initBrowserListeners(): void {
    if (this.initializedListeners || typeof window === 'undefined') return;
    this.initializedListeners = true;

    window.addEventListener('online', () => {
      this.state.browserOnline = true;
      this.reconnectAttempts = 0;
      this.state.connectionState = this.computeConnectionState();
      this.emit();
      void this.syncNow({ manual: false });
    });

    window.addEventListener('offline', () => {
      this.state.browserOnline = false;
      this.state.backendReachable = false;
      this.state.backendMessage = 'Sin conexión a Internet.';
      this.state.connectionState = this.computeConnectionState();
      this.emit();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        this.reconnectAttempts = 0;
        void this.syncNow({ manual: false });
      }
    });

    window.addEventListener('focus', () => {
      if (!this.state.backendReachable && navigator.onLine) {
        this.reconnectAttempts = 0;
        void this.syncNow({ manual: false });
      }
    });
  }

  async syncNow(options: { manual?: boolean } = {}): Promise<void> {
    if (this.runningPromise) {
      return this.runningPromise;
    }

    const promise = this.runSyncCycle(Boolean(options.manual)).finally(() => {
      this.runningPromise = null;
    });
    this.runningPromise = promise;
    return promise;
  }

  private async runSyncCycle(manual: boolean): Promise<void> {
    await this.refreshCountsFromDb();

    if (!manual && typeof navigator !== 'undefined' && !navigator.onLine) {
      this.state.browserOnline = false;
      this.state.backendReachable = false;
      this.state.backendMessage = 'Sin conexión a Internet.';
      this.state.isSyncing = false;
      this.state.connectionState = this.computeConnectionState();
      this.emit();
      return;
    }

    if (manual) {
      this.reconnectAttempts = 0;
    }

    this.state.browserOnline = manual ? true : typeof navigator !== 'undefined' ? navigator.onLine : true;
    this.state.isSyncing = true;
    this.state.connectionState = 'syncing';
    this.emit();

    try {
      // 1. Comprobar disponibilidad real del backend (con 1 reintento breve ante arranque en frío de Netlify/GAS)
      let health = await checkHealth({ bypassNavigatorOffline: manual });
      if (
        !health.ok &&
        (health.error?.code === 'NETWORK' || health.error?.code === 'SERVER') &&
        (manual || (typeof navigator !== 'undefined' && navigator.onLine))
      ) {
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
        health = await checkHealth({ bypassNavigatorOffline: manual });
      }

      if (!health.ok) {
        const actuallyOffline = typeof navigator !== 'undefined' && !navigator.onLine;
        this.state.browserOnline = !actuallyOffline;
        this.state.backendReachable = false;
        this.state.backendMessage = actuallyOffline
          ? 'Sin conexión a Internet.'
          : health.error?.message || 'El servidor de Google Apps Script no está disponible.';
        this.reconnectAttempts += 1;
        this.state.isSyncing = false;
        this.state.connectionState = this.computeConnectionState();
        this.emit();
        return;
      }

      this.state.browserOnline = true;
      this.state.backendReachable = true;
      this.state.backendMessage = null;
      this.reconnectAttempts = 0;

      // 2. Sincronizar operaciones pendientes de forma secuencial respetando dependencias
      await this.drainQueueSequentially(manual);

      // 3. Descargar snapshot actualizado del servidor y reconstruir copia confirmada
      // (las operaciones pendientes o en conflicto que sigan en pendingOperations se preservan)
      const snapshotRes = await fetchSnapshot({ bypassNavigatorOffline: true });
      if (snapshotRes.ok) {
        await replaceConfirmedSnapshot(snapshotRes.data);
        this.state.backendMessage = null;
      } else {
        this.state.backendMessage = snapshotRes.error.message;
        if (
          snapshotRes.error.code === 'NETWORK' ||
          snapshotRes.error.code === 'SERVER' ||
          snapshotRes.error.code === 'UNAUTHORIZED'
        ) {
          this.state.backendReachable = false;
          this.reconnectAttempts += 1;
        }
      }
    } finally {
      this.state.isSyncing = false;
      await this.refreshCountsFromDb();
      this.scheduleNextRetryIfNeeded();
    }
  }

  private async drainQueueSequentially(ignoreBackoff: boolean): Promise<void> {
    const processedInPass = new Set<string>();

    while (true) {
      const allOps = await listPendingOperations();
      const runnable = getOrderedRunnableOperations(allOps, ignoreBackoff).filter(
        (op) => !processedInPass.has(op.id)
      );

      if (runnable.length === 0) break;

      const op = runnable[0];
      processedInPass.add(op.id);

      const shouldContinue = await this.executeSinglePendingOp(op);
      await this.refreshCountsFromDb();

      if (!shouldContinue) {
        break;
      }

      // Breve pausa entre operaciones para no saturar Google Apps Script
      await new Promise((resolve) => window.setTimeout(resolve, 180));
    }
  }

  private async executeSinglePendingOp(op: PendingOperation): Promise<boolean> {
    await markOperationInFlight(op.id);

    // Si es una actualización/eliminación de un registro cuya versión confirmada pudo actualizarse
    // (por ejemplo, madre cambiada automáticamente a Actual), mantenemos la baseVersion explícita
    // para no sobrescribir cambios de otro dispositivo silenciosamente.
    const payload = toOperationPayload(op);
    const res = await applyOperation(payload, { bypassNavigatorOffline: true });

    if (res.ok) {
      await commitOperationChanges(op.id, res.data.changes);
      dataCache.invalidate(CACHE_KEYS.pendingOps());
      return true;
    }

    const err = res.error;

    if (err.code === 'NETWORK') {
      // Resultado incierto o caída de red: conservar exactamente mismo ID y payload para reintento idempotente
      await markOperationRetryLater(op.id, op.attempts, err.code, err.message);
      this.state.backendReachable = false;
      this.state.backendMessage = err.message;
      return false;
    }

    if (err.code === 'SERVER' || err.code === 'UNAUTHORIZED') {
      await markOperationRetryLater(op.id, op.attempts, err.code, err.message);
      this.state.backendMessage = err.message;
      return false;
    }

    if (CONFLICT_CODES.has(err.code)) {
      await markOperationConflict(op.id, err.code, err.message, err.details);
      // Continuar sincronizando operaciones independientes no bloqueadas por este conflicto
      return true;
    }

    await markOperationRetryLater(op.id, op.attempts, err.code, err.message);
    return true;
  }

  private scheduleNextRetryIfNeeded(): void {
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    void listPendingOperations().then((ops) => {
      const retryable = ops.filter((o) => o.status === 'pending' && o.nextRetryAt);
      let nextDelay: number | null = null;

      if (retryable.length > 0) {
        const earliest = Math.min(...retryable.map((o) => o.nextRetryAt!));
        nextDelay = Math.max(2000, earliest - Date.now());
      }

      // Si el navegador tiene Internet pero el backend falló temporalmente (ej. arranque en frío),
      // reintentar automáticamente con backoff controlado para no quedar atrapado en «Sin conexión».
      if (
        typeof navigator !== 'undefined' &&
        navigator.onLine &&
        !this.state.backendReachable &&
        this.reconnectAttempts <= 6
      ) {
        const backoffSteps = [5000, 10000, 20000, 30000, 60000];
        const idx = Math.min(Math.max(0, this.reconnectAttempts - 1), backoffSteps.length - 1);
        const reconnectDelay = backoffSteps[idx];
        nextDelay = nextDelay === null ? reconnectDelay : Math.min(nextDelay, reconnectDelay);
      }

      if (nextDelay === null) return;

      this.retryTimer = window.setTimeout(() => {
        if (navigator.onLine) {
          void this.syncNow({ manual: false });
        }
      }, nextDelay);
    });
  }

  // Eliminación definitiva de animal: requiere conexión real y soporta flujo LINKS -> confirmLinks
  async deleteAnimalOnline(params: {
    animalId: string;
    ganaderiaId: 'george' | 'klas';
    baseVersion: number;
    confirmLinks?: string;
  }): Promise<
    | { status: 'deleted' }
    | { status: 'links_required'; details: LinksDetails; message: string }
    | { status: 'error'; error: BackendError }
  > {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        status: 'error',
        error: {
          code: 'NETWORK',
          message: 'La eliminación definitiva de animales requiere conexión con el servidor.',
        },
      };
    }

    // Verificar si el animal solo existe como pendiente local aún no sincronizado
    const confirmed = await localDb.ganado.get(params.animalId);
    if (!confirmed) {
      // Si nunca llegó al servidor, eliminar sus operaciones pendientes locales directamente
      const relatedOps = await localDb.pendingOperations
        .where('ganaderiaId')
        .equals(params.ganaderiaId)
        .toArray();
      const idsToDelete = relatedOps
        .filter(
          (o) =>
            o.recordId === params.animalId ||
            o.data.animalId === params.animalId
        )
        .map((o) => o.id);
      if (idsToDelete.length > 0) {
        await localDb.pendingOperations.bulkDelete(idsToDelete);
        dataCache.invalidateAll();
        await this.refreshCountsFromDb();
        return { status: 'deleted' };
      }
    }

    let opId = crypto.randomUUID();
    while (opId === params.animalId) {
      opId = crypto.randomUUID();
    }

    const res = await applyOperation({
      id: opId,
      recordId: params.animalId,
      ganaderiaId: params.ganaderiaId,
      table: 'Ganado',
      kind: 'delete',
      baseVersion: params.baseVersion,
      data: params.confirmLinks ? { confirmLinks: params.confirmLinks } : {},
    });

    if (res.ok) {
      await applyStandaloneChanges(res.data.changes);
      // Limpiar cualquier operación pendiente previa sobre ese animal ya eliminado en servidor
      const ops = await localDb.pendingOperations.toArray();
      const stale = ops
        .filter((o) => o.recordId === params.animalId || o.data.animalId === params.animalId)
        .map((o) => o.id);
      if (stale.length > 0) {
        await localDb.pendingOperations.bulkDelete(stale);
      }
      dataCache.invalidateAll();
      await this.refreshCountsFromDb();
      return { status: 'deleted' };
    }

    if (res.error.code === 'LINKS' && res.error.details && typeof res.error.details === 'object') {
      const details = res.error.details as LinksDetails;
      return {
        status: 'links_required',
        details,
        message: res.error.message,
      };
    }

    return { status: 'error', error: res.error };
  }
}

export const syncEngine = new SyncEngineService();
