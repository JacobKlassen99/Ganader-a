// Precarga al iniciar la aplicación:
// 1. Hidrata inmediatamente desde IndexedDB hacia la caché SWR.
// 2. Solicita almacenamiento persistente (navigator.storage.persist).
// 3. Inicia comprobación de disponibilidad y sincronización en segundo plano sin bloquear la UI.

import { CACHE_KEYS, dataCache } from './dataCache';
import { ensureBaseGanaderias, requestPersistentStorage } from './localDb';
import { buildDerivedGanaderiaView, getGanaderiasSummaryCounts } from './localRepository';
import { listPendingOperations } from './operationQueue';
import { syncEngine } from './syncEngine';

let started = false;

export async function preloadAppData(): Promise<void> {
  if (started) return;
  started = true;

  syncEngine.initBrowserListeners();

  try {
    await ensureBaseGanaderias();

    // Hidratar inmediatamente ambas ganaderías y cola pendiente en caché SWR
    const [georgeView, klasView, counts, pendingOps] = await Promise.all([
      buildDerivedGanaderiaView('george'),
      buildDerivedGanaderiaView('klas'),
      getGanaderiasSummaryCounts(),
      listPendingOperations(),
    ]);

    dataCache.set(CACHE_KEYS.ganaderiaView('george'), georgeView);
    dataCache.set(CACHE_KEYS.ganaderiaView('klas'), klasView);
    dataCache.set(CACHE_KEYS.ganaderiaCounts(), counts);
    dataCache.set(CACHE_KEYS.pendingOps(), pendingOps);

    await syncEngine.refreshCountsFromDb();
  } catch (err) {
    console.error('Error hidratando IndexedDB:', err);
  }

  // Solicitar almacenamiento persistente sin bloquear la interfaz
  void requestPersistentStorage().then(() => syncEngine.refreshCountsFromDb());

  // Sincronizar en segundo plano si hay conexión
  void syncEngine.syncNow({ manual: false });
}
