// Almacenamiento persistente local con IndexedDB mediante Dexie.
// No utiliza localStorage para datos ganaderos ni operaciones pendientes.

import Dexie, { type Table } from 'dexie';
import type {
  Configuracion,
  Ganaderia,
  GanaderiaId,
  Ganado,
  Movimiento,
  Observacion,
  PendingOperation,
  Pesaje,
} from '../types/domain';
import { GANADERIAS_FIJAS } from '../types/domain';

export interface MetaEntry {
  key: string;
  value: string;
}

class GanaderiaDatabase extends Dexie {
  ganaderias!: Table<Ganaderia, GanaderiaId>;
  ganado!: Table<Ganado, string>;
  pesajes!: Table<Pesaje, string>;
  observaciones!: Table<Observacion, string>;
  movimientos!: Table<Movimiento, string>;
  configuracion!: Table<Configuracion, string>;
  pendingOperations!: Table<PendingOperation, string>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super('GanaderiaBovinaDB');
    this.version(1).stores({
      ganaderias: 'id',
      ganado: 'id, ganaderiaId, caravana, estado, madreId, padreId, [ganaderiaId+estado]',
      pesajes: 'id, ganaderiaId, animalId, fecha, [ganaderiaId+animalId]',
      observaciones: 'id, ganaderiaId, animalId, fecha, [ganaderiaId+animalId]',
      movimientos: 'id, ganaderiaId, animalId, fecha, tipo, [ganaderiaId+animalId]',
      configuracion: 'clave',
      pendingOperations: 'id, recordId, ganaderiaId, table, status, createdAt',
      meta: 'key',
    });
  }
}

export const localDb = new GanaderiaDatabase();

export const META_KEYS = {
  LAST_SYNC_AT: 'lastSyncAt',
  SELECTED_GANADERIA: 'selectedGanaderiaId',
  STORAGE_PERSISTED: 'storagePersisted',
} as const;

export async function ensureBaseGanaderias(): Promise<void> {
  const count = await localDb.ganaderias.count();
  if (count === 0) {
    await localDb.ganaderias.bulkPut([...GANADERIAS_FIJAS]);
  }
}

export async function getMetaValue(key: string): Promise<string | null> {
  const row = await localDb.meta.get(key);
  return row ? row.value : null;
}

export async function setMetaValue(key: string, value: string): Promise<void> {
  await localDb.meta.put({ key, value });
}

export async function deleteMetaValue(key: string): Promise<void> {
  await localDb.meta.delete(key);
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      const persisted = already || (await navigator.storage.persist());
      await setMetaValue(META_KEYS.STORAGE_PERSISTED, persisted ? 'true' : 'false');
      return persisted;
    }
  } catch {
    // Algunos navegadores restringen storage.persist en iframes
  }
  return false;
}

export async function getSelectedGanaderiaId(): Promise<GanaderiaId | null> {
  const val = await getMetaValue(META_KEYS.SELECTED_GANADERIA);
  if (val === 'george' || val === 'klas') return val;
  return null;
}

export async function saveSelectedGanaderiaId(id: GanaderiaId): Promise<void> {
  await setMetaValue(META_KEYS.SELECTED_GANADERIA, id);
}
