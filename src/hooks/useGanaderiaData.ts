// Hook principal de datos ganaderos, estado de sincronización y mutaciones offline-first

import { useCallback, useEffect, useState } from 'react';
import type {
  DerivedGanaderiaView,
  EstadoGanado,
  GanaderiaId,
  Ganado,
  Movimiento,
  Observacion,
  PendingOperation,
  Pesaje,
  Procedencia,
  Sexo,
  SyncStatusSnapshot,
} from '../types/domain';
import { CACHE_KEYS } from '../services/dataCache';
import {
  buildDerivedGanaderiaView,
  getGanaderiasSummaryCounts,
} from '../services/localRepository';
import { enqueueOperation, listPendingOperations } from '../services/operationQueue';
import { syncEngine } from '../services/syncEngine';
import { getTodayLaPaz } from '../utils/dates';
import { formatWeight, normalizeCaravana } from '../utils/format';
import { useSwrQuery } from './useSwrQuery';

export function useSyncStatus(): SyncStatusSnapshot {
  const [status, setStatus] = useState<SyncStatusSnapshot>(() => syncEngine.getStatus());

  useEffect(() => {
    return syncEngine.subscribe(setStatus);
  }, []);

  return status;
}

export function usePendingOperations() {
  return useSwrQuery<PendingOperation[]>(CACHE_KEYS.pendingOps(), () =>
    listPendingOperations()
  );
}

export function useGanaderiaCounts() {
  return useSwrQuery<Record<GanaderiaId, { existentes: number; total: number }>>(
    CACHE_KEYS.ganaderiaCounts(),
    () => getGanaderiasSummaryCounts()
  );
}

export function useGanaderiaView(ganaderiaId: GanaderiaId | null) {
  const key = ganaderiaId ? CACHE_KEYS.ganaderiaView(ganaderiaId) : null;
  const fetcher = useCallback(async (): Promise<DerivedGanaderiaView> => {
    if (!ganaderiaId) {
      throw new Error('No hay ganadería seleccionada');
    }
    return buildDerivedGanaderiaView(ganaderiaId);
  }, [ganaderiaId]);

  return useSwrQuery<DerivedGanaderiaView>(key, fetcher);
}

export interface CreateAnimalInput {
  ganaderiaId: GanaderiaId;
  caravana: string;
  sexo: Sexo;
  fechaNacimiento: string;
  fechaAproximada: boolean;
  madreId: string;
  padreId: string;
  pesoNacimiento?: number | null;
  procedencia: Procedencia;
  fechaIngreso: string;
  estado: EstadoGanado;
  observacion?: string;
  reuseCaravana?: boolean;
  customRecordId?: string;
}

export async function saveNewAnimalLocally(input: CreateAnimalInput): Promise<string> {
  const recordId = input.customRecordId || crypto.randomUUID();
  const caravana = normalizeCaravana(input.caravana);

  const data: Record<string, unknown> = {
    caravana,
    sexo: input.sexo,
    fechaNacimiento: input.fechaNacimiento,
    fechaAproximada: input.fechaAproximada,
    madreId: input.madreId || '',
    padreId: input.padreId || '',
    procedencia: input.procedencia,
    fechaIngreso: input.fechaIngreso || getTodayLaPaz(),
    estado: input.estado,
  };

  if (input.pesoNacimiento && input.pesoNacimiento > 0) {
    data.pesoNacimiento = input.pesoNacimiento;
  }
  if (input.observacion && input.observacion.trim()) {
    data.observacion = input.observacion.trim();
  }
  if (input.reuseCaravana) {
    data.reuseCaravana = true;
  }

  await enqueueOperation({
    recordId,
    ganaderiaId: input.ganaderiaId,
    table: 'Ganado',
    kind: 'create',
    data,
    summary: `Registrar #${caravana} (${input.procedencia})`,
    operationalDate:
      input.procedencia === 'Nacimiento' ? input.fechaNacimiento : input.fechaIngreso,
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
  return recordId;
}

export interface UpdateAnimalInput {
  animal: Ganado;
  caravana: string;
  sexo: Sexo;
  fechaNacimiento: string;
  fechaAproximada: boolean;
  madreId: string;
  padreId: string;
  procedencia: Procedencia;
  fechaIngreso: string;
  estado: EstadoGanado;
  fechaMovimiento?: string;
  motivo?: string;
  reuseCaravana?: boolean;
}

export async function updateAnimalLocally(input: UpdateAnimalInput): Promise<void> {
  const caravana = normalizeCaravana(input.caravana);
  const stateChanged = input.estado !== input.animal.estado;

  const data: Record<string, unknown> = {
    caravana,
    sexo: input.sexo,
    fechaNacimiento: input.fechaNacimiento,
    fechaAproximada: input.fechaAproximada,
    madreId: input.madreId || '',
    padreId: input.padreId || '',
    procedencia: input.procedencia,
    fechaIngreso: input.fechaIngreso,
    estado: input.estado,
  };

  if (stateChanged) {
    data.fechaMovimiento = input.fechaMovimiento || getTodayLaPaz();
    if (input.motivo && input.motivo.trim()) {
      data.motivo = input.motivo.trim();
    }
  }
  if (input.reuseCaravana) {
    data.reuseCaravana = true;
  }

  await enqueueOperation({
    recordId: input.animal.id,
    ganaderiaId: input.animal.ganaderiaId,
    table: 'Ganado',
    kind: 'update',
    baseVersion: input.animal.version,
    data,
    summary: stateChanged
      ? `Estado #${caravana}: ${input.animal.estado} → ${input.estado}`
      : `Editar animal #${caravana}`,
    operationalDate: stateChanged
      ? input.fechaMovimiento || getTodayLaPaz()
      : getTodayLaPaz(),
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
}

export async function createPesajeLocally(input: {
  ganaderiaId: GanaderiaId;
  animalId: string;
  caravana: string;
  fecha: string;
  peso: number;
  observacion?: string;
  confirmDuplicate?: boolean;
}): Promise<string> {
  const recordId = crypto.randomUUID();
  const data: Record<string, unknown> = {
    animalId: input.animalId,
    fecha: input.fecha,
    peso: input.peso,
    observacion: (input.observacion || '').trim(),
  };
  if (input.confirmDuplicate) {
    data.confirmDuplicate = true;
  }

  await enqueueOperation({
    recordId,
    ganaderiaId: input.ganaderiaId,
    table: 'Pesajes',
    kind: 'create',
    data,
    summary: `Pesaje #${input.caravana}: ${formatWeight(input.peso)}`,
    operationalDate: input.fecha,
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
  return recordId;
}

export async function updatePesajeLocally(input: {
  pesaje: Pesaje;
  caravana: string;
  fecha: string;
  peso: number;
  observacion: string;
  confirmDuplicate?: boolean;
}): Promise<void> {
  const data: Record<string, unknown> = {
    animalId: input.pesaje.animalId,
    fecha: input.fecha,
    peso: input.peso,
    observacion: input.observacion.trim(),
  };
  if (input.confirmDuplicate) {
    data.confirmDuplicate = true;
  }

  await enqueueOperation({
    recordId: input.pesaje.id,
    ganaderiaId: input.pesaje.ganaderiaId,
    table: 'Pesajes',
    kind: 'update',
    baseVersion: input.pesaje.version,
    data,
    summary: `Editar pesaje #${input.caravana}: ${formatWeight(input.peso)}`,
    operationalDate: input.fecha,
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
}

export async function deletePesajeLocally(pesaje: Pesaje, caravana: string): Promise<void> {
  await enqueueOperation({
    recordId: pesaje.id,
    ganaderiaId: pesaje.ganaderiaId,
    table: 'Pesajes',
    kind: 'delete',
    baseVersion: pesaje.version,
    data: { animalId: pesaje.animalId },
    summary: `Eliminar pesaje #${caravana} (${formatWeight(pesaje.peso)})`,
    operationalDate: pesaje.fecha,
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
}

export async function createObservacionLocally(input: {
  ganaderiaId: GanaderiaId;
  animalId: string;
  caravana: string;
  fecha: string;
  texto: string;
}): Promise<string> {
  const recordId = crypto.randomUUID();
  await enqueueOperation({
    recordId,
    ganaderiaId: input.ganaderiaId,
    table: 'Observaciones',
    kind: 'create',
    data: {
      animalId: input.animalId,
      fecha: input.fecha,
      texto: input.texto.trim(),
    },
    summary: `Observación #${input.caravana}`,
    operationalDate: input.fecha,
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
  return recordId;
}

export async function updateObservacionLocally(input: {
  observacion: Observacion;
  caravana: string;
  fecha: string;
  texto: string;
}): Promise<void> {
  await enqueueOperation({
    recordId: input.observacion.id,
    ganaderiaId: input.observacion.ganaderiaId,
    table: 'Observaciones',
    kind: 'update',
    baseVersion: input.observacion.version,
    data: {
      animalId: input.observacion.animalId,
      fecha: input.fecha,
      texto: input.texto.trim(),
    },
    summary: `Editar observación #${input.caravana}`,
    operationalDate: input.fecha,
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
}

export async function deleteObservacionLocally(
  observacion: Observacion,
  caravana: string
): Promise<void> {
  await enqueueOperation({
    recordId: observacion.id,
    ganaderiaId: observacion.ganaderiaId,
    table: 'Observaciones',
    kind: 'delete',
    baseVersion: observacion.version,
    data: { animalId: observacion.animalId },
    summary: `Eliminar observación #${caravana}`,
    operationalDate: observacion.fecha,
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
}

export async function updateMovimientoLocally(input: {
  movimiento: Movimiento;
  caravana: string;
  fecha: string;
  observacion: string;
}): Promise<void> {
  // Respetando el backend: los movimientos solo permiten corregir fecha y observación
  await enqueueOperation({
    recordId: input.movimiento.id,
    ganaderiaId: input.movimiento.ganaderiaId,
    table: 'Movimientos',
    kind: 'update',
    baseVersion: input.movimiento.version,
    data: {
      animalId: input.movimiento.animalId,
      fecha: input.fecha,
      observacion: input.observacion.trim(),
    },
    summary: `Editar movimiento #${input.caravana}`,
    operationalDate: input.fecha,
  });

  await syncEngine.refreshCountsFromDb();
  if (navigator.onLine) {
    void syncEngine.syncNow({ manual: false });
  }
}
