// Cola persistente de operaciones pendientes con ordenamiento por dependencias familiares y de registros

import type {
  BackendErrorCode,
  GanaderiaId,
  OperationKind,
  OperationPayload,
  PendingOperation,
  WritableTable,
} from '../types/domain';
import { getTodayLaPaz } from '../utils/dates';
import { CACHE_KEYS, dataCache } from './dataCache';
import { localDb } from './localDb';

export interface EnqueueOperationInput {
  recordId: string;
  ganaderiaId: GanaderiaId;
  table: WritableTable;
  kind: OperationKind;
  baseVersion?: number;
  data: Record<string, unknown>;
  summary: string;
  operationalDate?: string;
}

export async function enqueueOperation(
  input: EnqueueOperationInput
): Promise<PendingOperation> {
  // Garantizar que el ID de operación es siempre distinto al ID del registro
  let operationId = crypto.randomUUID();
  while (operationId === input.recordId) {
    operationId = crypto.randomUUID();
  }

  const pendingOp: PendingOperation = {
    id: operationId,
    recordId: input.recordId,
    ganaderiaId: input.ganaderiaId,
    table: input.table,
    kind: input.kind,
    baseVersion: input.baseVersion,
    data: { ...input.data },
    summary: input.summary,
    createdAt: new Date().toISOString(),
    operationalDate: input.operationalDate || getTodayLaPaz(),
    status: 'pending',
    attempts: 0,
  };

  await localDb.transaction('rw', localDb.pendingOperations, async () => {
    await localDb.pendingOperations.add(pendingOp);
  });

  dataCache.invalidate(CACHE_KEYS.ganaderiaView(input.ganaderiaId));
  dataCache.invalidate(CACHE_KEYS.ganaderiaCounts());
  dataCache.invalidate(CACHE_KEYS.pendingOps());

  return pendingOp;
}

export async function listPendingOperations(): Promise<PendingOperation[]> {
  return localDb.pendingOperations.orderBy('createdAt').toArray();
}

export async function markOperationInFlight(opId: string): Promise<void> {
  await localDb.pendingOperations.update(opId, {
    status: 'in_flight',
  });
  dataCache.invalidate(CACHE_KEYS.pendingOps());
}

export async function markOperationRetryLater(
  opId: string,
  attempts: number,
  errorCode: BackendErrorCode,
  errorMessage: string
): Promise<void> {
  // Retroceso progresivo controlado: 5s, 15s, 30s, 60s, máx 120s
  const delaysMs = [5000, 15000, 30000, 60000, 120000];
  const delay = delaysMs[Math.min(attempts, delaysMs.length - 1)];
  await localDb.pendingOperations.update(opId, {
    status: 'pending',
    attempts: attempts + 1,
    nextRetryAt: Date.now() + delay,
    lastErrorCode: errorCode,
    lastErrorMessage: errorMessage,
  });
  dataCache.invalidate(CACHE_KEYS.pendingOps());
}

export async function markOperationConflict(
  opId: string,
  errorCode: BackendErrorCode,
  errorMessage: string,
  conflictDetails: unknown
): Promise<void> {
  await localDb.pendingOperations.update(opId, {
    status: 'conflict',
    lastErrorCode: errorCode,
    lastErrorMessage: errorMessage,
    conflictDetails: conflictDetails ?? null,
    nextRetryAt: undefined,
  });
  dataCache.invalidate(CACHE_KEYS.pendingOps());
}

// Reemplaza una operación en conflicto con una nueva operación (nuevo UUID de operación)
// conservando la fecha operativa original y actualizando datos o flags (reuseCaravana, confirmDuplicate, baseVersion).
export async function replaceConflictedOperation(
  oldOpId: string,
  patch: {
    data?: Record<string, unknown>;
    baseVersion?: number;
    summary?: string;
  }
): Promise<PendingOperation | null> {
  const old = await localDb.pendingOperations.get(oldOpId);
  if (!old) return null;

  let newOpId = crypto.randomUUID();
  while (newOpId === old.recordId || newOpId === old.id) {
    newOpId = crypto.randomUUID();
  }

  const replacement: PendingOperation = {
    ...old,
    id: newOpId,
    data: patch.data ? { ...patch.data } : { ...old.data },
    baseVersion: patch.baseVersion !== undefined ? patch.baseVersion : old.baseVersion,
    summary: patch.summary ?? old.summary,
    status: 'pending',
    attempts: 0,
    nextRetryAt: undefined,
    lastErrorCode: undefined,
    lastErrorMessage: undefined,
    conflictDetails: undefined,
  };

  await localDb.transaction('rw', localDb.pendingOperations, async () => {
    await localDb.pendingOperations.delete(oldOpId);
    await localDb.pendingOperations.add(replacement);
  });

  dataCache.invalidate(CACHE_KEYS.ganaderiaView(old.ganaderiaId));
  dataCache.invalidate(CACHE_KEYS.ganaderiaCounts());
  dataCache.invalidate(CACHE_KEYS.pendingOps());

  return replacement;
}

export async function discardPendingOperation(opId: string): Promise<void> {
  const old = await localDb.pendingOperations.get(opId);
  if (!old) return;
  await localDb.pendingOperations.delete(opId);
  dataCache.invalidate(CACHE_KEYS.ganaderiaView(old.ganaderiaId));
  dataCache.invalidate(CACHE_KEYS.ganaderiaCounts());
  dataCache.invalidate(CACHE_KEYS.pendingOps());
}

export function toOperationPayload(op: PendingOperation): OperationPayload {
  const payload: OperationPayload = {
    id: op.id,
    recordId: op.recordId,
    ganaderiaId: op.ganaderiaId,
    table: op.table,
    kind: op.kind,
    data: op.data,
  };
  if (op.kind !== 'create' && typeof op.baseVersion === 'number') {
    payload.baseVersion = op.baseVersion;
  }
  return payload;
}

// Ordena operaciones respetando estrictamente dependencias:
// 1) Ganado create (progenitores antes que crías)
// 2) Ganado update
// 3) Pesajes / Observaciones / Movimientos
// 4) Ganado delete
// Además excluye operaciones en conflicto y cualquier operación dependiente de un registro bloqueado por conflicto.
export function getOrderedRunnableOperations(
  allOps: PendingOperation[],
  ignoreBackoff = false
): PendingOperation[] {
  const now = Date.now();
  const blockedRecordIds = new Set<string>();

  for (const op of allOps) {
    if (op.status === 'conflict') {
      blockedRecordIds.add(op.recordId);
    }
  }

  // Propagar bloqueo a registros que dependan de un registro en conflicto
  let changed = true;
  while (changed) {
    changed = false;
    for (const op of allOps) {
      if (blockedRecordIds.has(op.recordId)) continue;
      const madreId = typeof op.data.madreId === 'string' ? op.data.madreId : '';
      const padreId = typeof op.data.padreId === 'string' ? op.data.padreId : '';
      const animalId = typeof op.data.animalId === 'string' ? op.data.animalId : '';

      if (
        (madreId && blockedRecordIds.has(madreId)) ||
        (padreId && blockedRecordIds.has(padreId)) ||
        (animalId && blockedRecordIds.has(animalId))
      ) {
        blockedRecordIds.add(op.recordId);
        changed = true;
      }
    }
  }

  const eligible = allOps.filter((op) => {
    if (op.status === 'conflict') return false;
    if (blockedRecordIds.has(op.recordId)) return false;
    const madreId = typeof op.data.madreId === 'string' ? op.data.madreId : '';
    const padreId = typeof op.data.padreId === 'string' ? op.data.padreId : '';
    const animalId = typeof op.data.animalId === 'string' ? op.data.animalId : '';
    if (
      (madreId && blockedRecordIds.has(madreId)) ||
      (padreId && blockedRecordIds.has(padreId)) ||
      (animalId && blockedRecordIds.has(animalId))
    ) {
      return false;
    }
    if (!ignoreBackoff && op.nextRetryAt && op.nextRetryAt > now) {
      return false;
    }
    return true;
  });

  // Separar por categoría para orden topológico limpio
  const ganadoCreates = eligible.filter((o) => o.table === 'Ganado' && o.kind === 'create');
  const ganadoUpdates = eligible.filter((o) => o.table === 'Ganado' && o.kind === 'update');
  const childOps = eligible.filter((o) => o.table !== 'Ganado');
  const ganadoDeletes = eligible.filter((o) => o.table === 'Ganado' && o.kind === 'delete');

  // Orden topológico de ganadoCreates: padres/madres creados offline antes que sus crías
  const pendingNewAnimalIds = new Set(ganadoCreates.map((o) => o.recordId));
  const orderedGanadoCreates: PendingOperation[] = [];
  const remaining = [...ganadoCreates].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const placed = new Set<string>();

  let safety = remaining.length * remaining.length + 1;
  while (remaining.length > 0 && safety-- > 0) {
    const idx = remaining.findIndex((op) => {
      const mId = typeof op.data.madreId === 'string' ? op.data.madreId : '';
      const pId = typeof op.data.padreId === 'string' ? op.data.padreId : '';
      const mReady = !mId || !pendingNewAnimalIds.has(mId) || placed.has(mId);
      const pReady = !pId || !pendingNewAnimalIds.has(pId) || placed.has(pId);
      return mReady && pReady;
    });

    if (idx === -1) {
      // Fallback en caso extremo para no quedar en bucle
      const next = remaining.shift()!;
      orderedGanadoCreates.push(next);
      placed.add(next.recordId);
    } else {
      const [next] = remaining.splice(idx, 1);
      orderedGanadoCreates.push(next);
      placed.add(next.recordId);
    }
  }

  // Asegurar orden cronológico en las demás categorías
  ganadoUpdates.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  childOps.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  ganadoDeletes.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return [...orderedGanadoCreates, ...ganadoUpdates, ...childOps, ...ganadoDeletes];
}
