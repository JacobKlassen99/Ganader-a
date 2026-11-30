// Repositorio local: construye la vista derivada combinando copia confirmada + operaciones pendientes
// y aplica cambios confirmados del servidor de forma atómica en IndexedDB.

import type {
  BackendChange,
  DerivedGanaderiaView,
  EstadoGanado,
  GanaderiaId,
  GanaderiaStats,
  Ganado,
  Movimiento,
  Observacion,
  PendingOperation,
  Pesaje,
  RegistroUnificado,
  SnapshotData,
  TipoRegistro,
} from '../types/domain';
import { ESTADOS_EXISTENTES } from '../types/domain';
import { getCurrentYearLaPaz, getTodayLaPaz, isYearEqual, normalizeDateYmd } from '../utils/dates';
import {
  formatWeight,
  normalizeCaravana,
  normalizeEstado,
  normalizeGanadoRow,
  normalizeMovimientoRow,
  normalizeNumber,
  normalizeObservacionRow,
  normalizePesajeRow,
  normalizeProcedencia,
  normalizeSexo,
} from '../utils/format';
import { CACHE_KEYS, dataCache } from './dataCache';
import { ensureBaseGanaderias, localDb, META_KEYS, setMetaValue } from './localDb';

export function isAnimalExistente(animal: Ganado): boolean {
  return !animal.eliminado && ESTADOS_EXISTENTES.includes(animal.estado);
}

export async function replaceConfirmedSnapshot(snapshot: SnapshotData): Promise<void> {
  await localDb.transaction(
    'rw',
    [
      localDb.ganaderias,
      localDb.ganado,
      localDb.pesajes,
      localDb.observaciones,
      localDb.movimientos,
      localDb.configuracion,
      localDb.meta,
    ],
    async () => {
      await localDb.ganaderias.clear();
      await localDb.ganaderias.bulkPut(snapshot.Ganaderias);

      await localDb.ganado.clear();
      await localDb.ganado.bulkPut(snapshot.Ganado);

      await localDb.pesajes.clear();
      await localDb.pesajes.bulkPut(snapshot.Pesajes);

      await localDb.observaciones.clear();
      await localDb.observaciones.bulkPut(snapshot.Observaciones);

      await localDb.movimientos.clear();
      await localDb.movimientos.bulkPut(snapshot.Movimientos);

      await localDb.configuracion.clear();
      await localDb.configuracion.bulkPut(snapshot.Configuracion);

      await setMetaValue(META_KEYS.LAST_SYNC_AT, new Date().toISOString());
    }
  );

  dataCache.invalidateAll();
}

// Aplica los changes devueltos por el backend y elimina la operación pendiente dentro de una sola transacción
export async function commitOperationChanges(
  opId: string,
  changes: BackendChange[]
): Promise<void> {
  await localDb.transaction(
    'rw',
    [
      localDb.ganado,
      localDb.pesajes,
      localDb.observaciones,
      localDb.movimientos,
      localDb.configuracion,
      localDb.pendingOperations,
    ],
    async () => {
      for (const change of changes) {
        if (!change || !change.row || typeof change.row !== 'object') continue;
        switch (change.table) {
          case 'Ganado': {
            const row = normalizeGanadoRow(change.row);
            if (row.id) await localDb.ganado.put(row);
            break;
          }
          case 'Pesajes': {
            const row = normalizePesajeRow(change.row);
            if (row.id) await localDb.pesajes.put(row);
            break;
          }
          case 'Observaciones': {
            const row = normalizeObservacionRow(change.row);
            if (row.id) await localDb.observaciones.put(row);
            break;
          }
          case 'Movimientos': {
            const row = normalizeMovimientoRow(change.row);
            if (row.id) await localDb.movimientos.put(row);
            break;
          }
          case 'Configuracion': {
            const clave = String(change.row.clave ?? '');
            const valor = String(change.row.valor ?? '');
            if (clave) await localDb.configuracion.put({ clave, valor });
            break;
          }
          default:
            break;
        }
      }
      await localDb.pendingOperations.delete(opId);
    }
  );

  dataCache.invalidateAll();
}

export async function applyStandaloneChanges(changes: BackendChange[]): Promise<void> {
  await localDb.transaction(
    'rw',
    [localDb.ganado, localDb.pesajes, localDb.observaciones, localDb.movimientos],
    async () => {
      for (const change of changes) {
        if (!change || !change.row || typeof change.row !== 'object') continue;
        switch (change.table) {
          case 'Ganado': {
            const row = normalizeGanadoRow(change.row);
            if (row.id) await localDb.ganado.put(row);
            break;
          }
          case 'Pesajes': {
            const row = normalizePesajeRow(change.row);
            if (row.id) await localDb.pesajes.put(row);
            break;
          }
          case 'Observaciones': {
            const row = normalizeObservacionRow(change.row);
            if (row.id) await localDb.observaciones.put(row);
            break;
          }
          case 'Movimientos': {
            const row = normalizeMovimientoRow(change.row);
            if (row.id) await localDb.movimientos.put(row);
            break;
          }
          default:
            break;
        }
      }
    }
  );
  dataCache.invalidateAll();
}

// Reconstruye la vista local derivada para una ganadería específica, proyectando operaciones pendientes
export async function buildDerivedGanaderiaView(
  ganaderiaId: GanaderiaId
): Promise<DerivedGanaderiaView> {
  await ensureBaseGanaderias();

  const [confirmedGanado, confirmedPesajes, confirmedObs, confirmedMovs, pendingOps] =
    await Promise.all([
      localDb.ganado.where('ganaderiaId').equals(ganaderiaId).toArray(),
      localDb.pesajes.where('ganaderiaId').equals(ganaderiaId).toArray(),
      localDb.observaciones.where('ganaderiaId').equals(ganaderiaId).toArray(),
      localDb.movimientos.where('ganaderiaId').equals(ganaderiaId).toArray(),
      localDb.pendingOperations
        .where('ganaderiaId')
        .equals(ganaderiaId)
        .sortBy('createdAt'),
    ]);

  const ganadoMap = new Map<string, Ganado>(confirmedGanado.map((r) => [r.id, { ...r }]));
  const pesajeMap = new Map<string, Pesaje>(confirmedPesajes.map((r) => [r.id, { ...r }]));
  const obsMap = new Map<string, Observacion>(confirmedObs.map((r) => [r.id, { ...r }]));
  const movMap = new Map<string, Movimiento>(confirmedMovs.map((r) => [r.id, { ...r }]));
  const pendingRecordIds = new Set<string>();

  for (const op of pendingOps) {
    applyPendingOpProjection(op, ganadoMap, pesajeMap, obsMap, movMap, pendingRecordIds);
  }

  const ganado = Array.from(ganadoMap.values()).filter((g) => !g.eliminado);
  const activeAnimalIds = new Set(ganado.map((g) => g.id));

  const pesajes = Array.from(pesajeMap.values()).filter(
    (p) => !p.eliminado && activeAnimalIds.has(p.animalId)
  );
  const observaciones = Array.from(obsMap.values()).filter(
    (o) => !o.eliminado && activeAnimalIds.has(o.animalId)
  );
  const movimientos = Array.from(movMap.values()).filter(
    (m) => !m.eliminado && activeAnimalIds.has(m.animalId)
  );

  const stats = calculateGanaderiaStats(ganado, movimientos);

  return {
    ganaderiaId,
    ganado,
    pesajes,
    observaciones,
    movimientos,
    stats,
    pendingRecordIds,
  };
}

function applyPendingOpProjection(
  op: PendingOperation,
  ganadoMap: Map<string, Ganado>,
  pesajeMap: Map<string, Pesaje>,
  obsMap: Map<string, Observacion>,
  movMap: Map<string, Movimiento>,
  pendingRecordIds: Set<string>
): void {
  pendingRecordIds.add(op.recordId);

  if (op.table === 'Ganado') {
    if (op.kind === 'create') {
      const d = op.data;
      const procedencia = normalizeProcedencia(d.procedencia);
      const fechaNacimiento = normalizeDateYmd(d.fechaNacimiento) || op.operationalDate;
      const fechaIngreso = normalizeDateYmd(d.fechaIngreso) || op.operationalDate;
      const estado = normalizeEstado(d.estado);
      const madreId = String(d.madreId ?? '').trim();

      const animal: Ganado = {
        id: op.recordId,
        ganaderiaId: op.ganaderiaId,
        caravana: normalizeCaravana(d.caravana),
        sexo: normalizeSexo(d.sexo),
        fechaNacimiento,
        fechaAproximada: Boolean(d.fechaAproximada),
        madreId,
        padreId: String(d.padreId ?? '').trim(),
        procedencia,
        fechaIngreso,
        estado,
        version: 1,
        eliminado: false,
        actualizado: op.createdAt,
        _pending: true,
      };
      ganadoMap.set(animal.id, animal);

      // Proyección local del movimiento de alta que genera el backend automáticamente
      const projMovId = `proj-mov-create-${op.id}`;
      movMap.set(projMovId, {
        id: projMovId,
        ganaderiaId: op.ganaderiaId,
        animalId: animal.id,
        fecha: procedencia === 'Nacimiento' ? fechaNacimiento : fechaIngreso,
        tipo: procedencia,
        estadoAnterior: '',
        estadoNuevo: estado,
        observacion: String(d.observacion ?? '').trim(),
        version: 0,
        eliminado: false,
        actualizado: op.createdAt,
        _pending: true,
        _projected: true,
      });

      // Proyección local del peso al nacimiento
      const pesoNac = normalizeNumber(d.pesoNacimiento, 0);
      if (pesoNac > 0) {
        const projPesoId = `proj-peso-nac-${op.id}`;
        pesajeMap.set(projPesoId, {
          id: projPesoId,
          ganaderiaId: op.ganaderiaId,
          animalId: animal.id,
          fecha: fechaNacimiento,
          peso: pesoNac,
          observacion: 'Peso al nacimiento',
          version: 0,
          eliminado: false,
          actualizado: op.createdAt,
          _pending: true,
          _projected: true,
        });
      }

      // Proyección local de observación inicial
      const obsInicial = String(d.observacion ?? '').trim();
      if (obsInicial) {
        const projObsId = `proj-obs-init-${op.id}`;
        obsMap.set(projObsId, {
          id: projObsId,
          ganaderiaId: op.ganaderiaId,
          animalId: animal.id,
          fecha: fechaIngreso || op.operationalDate,
          texto: obsInicial,
          version: 0,
          eliminado: false,
          actualizado: op.createdAt,
          _pending: true,
          _projected: true,
        });
      }

      // Regla de negocio: al registrar un nacimiento de madre Gestante, proyectar cambio automático a Actual
      if (procedencia === 'Nacimiento' && madreId) {
        const madre = ganadoMap.get(madreId);
        if (madre && !madre.eliminado && madre.estado === 'Gestante') {
          ganadoMap.set(madreId, {
            ...madre,
            estado: 'Actual',
            _pending: true,
          });
          pendingRecordIds.add(madreId);

          const projMotherMovId = `proj-mov-parto-${op.id}`;
          movMap.set(projMotherMovId, {
            id: projMotherMovId,
            ganaderiaId: op.ganaderiaId,
            animalId: madreId,
            fecha: fechaNacimiento,
            tipo: 'Cambio de estado',
            estadoAnterior: 'Gestante',
            estadoNuevo: 'Actual',
            observacion: `Parto registrado (cría #${animal.caravana})`,
            version: 0,
            eliminado: false,
            actualizado: op.createdAt,
            _pending: true,
            _projected: true,
          });
        }
      }
      return;
    }

    if (op.kind === 'update') {
      const existing = ganadoMap.get(op.recordId);
      if (!existing) return;
      const d = op.data;
      const nextEstado = d.estado !== undefined ? normalizeEstado(d.estado) : existing.estado;
      const stateChanged = nextEstado !== existing.estado;

      ganadoMap.set(op.recordId, {
        ...existing,
        caravana: d.caravana !== undefined ? normalizeCaravana(d.caravana) : existing.caravana,
        sexo: d.sexo !== undefined ? normalizeSexo(d.sexo) : existing.sexo,
        fechaNacimiento:
          d.fechaNacimiento !== undefined
            ? normalizeDateYmd(d.fechaNacimiento)
            : existing.fechaNacimiento,
        fechaAproximada:
          d.fechaAproximada !== undefined
            ? Boolean(d.fechaAproximada)
            : existing.fechaAproximada,
        madreId: d.madreId !== undefined ? String(d.madreId).trim() : existing.madreId,
        padreId: d.padreId !== undefined ? String(d.padreId).trim() : existing.padreId,
        procedencia:
          d.procedencia !== undefined ? normalizeProcedencia(d.procedencia) : existing.procedencia,
        fechaIngreso:
          d.fechaIngreso !== undefined
            ? normalizeDateYmd(d.fechaIngreso)
            : existing.fechaIngreso,
        estado: nextEstado,
        actualizado: op.createdAt,
        _pending: true,
      });

      if (stateChanged) {
        const tipo =
          nextEstado === 'Vendido'
            ? 'Venta'
            : nextEstado === 'Muerto'
              ? 'Muerte'
              : 'Cambio de estado';
        const projMovId = `proj-mov-state-${op.id}`;
        movMap.set(projMovId, {
          id: projMovId,
          ganaderiaId: op.ganaderiaId,
          animalId: op.recordId,
          fecha: normalizeDateYmd(d.fechaMovimiento) || op.operationalDate || getTodayLaPaz(),
          tipo,
          estadoAnterior: existing.estado,
          estadoNuevo: nextEstado,
          observacion: String(d.motivo ?? '').trim(),
          version: 0,
          eliminado: false,
          actualizado: op.createdAt,
          _pending: true,
          _projected: true,
        });
      }
      return;
    }

    if (op.kind === 'delete') {
      const existing = ganadoMap.get(op.recordId);
      if (existing) {
        ganadoMap.set(op.recordId, { ...existing, eliminado: true, _pending: true });
      }
      return;
    }
  }

  if (op.table === 'Pesajes') {
    if (op.kind === 'create') {
      const d = op.data;
      pesajeMap.set(op.recordId, {
        id: op.recordId,
        ganaderiaId: op.ganaderiaId,
        animalId: String(d.animalId ?? '').trim(),
        fecha: normalizeDateYmd(d.fecha) || op.operationalDate,
        peso: normalizeNumber(d.peso, 0),
        observacion: String(d.observacion ?? '').trim(),
        version: 1,
        eliminado: false,
        actualizado: op.createdAt,
        _pending: true,
      });
    } else if (op.kind === 'update') {
      const existing = pesajeMap.get(op.recordId);
      if (!existing) return;
      const d = op.data;
      pesajeMap.set(op.recordId, {
        ...existing,
        fecha: d.fecha !== undefined ? normalizeDateYmd(d.fecha) : existing.fecha,
        peso: d.peso !== undefined ? normalizeNumber(d.peso, existing.peso) : existing.peso,
        observacion:
          d.observacion !== undefined ? String(d.observacion).trim() : existing.observacion,
        actualizado: op.createdAt,
        _pending: true,
      });
    } else if (op.kind === 'delete') {
      const existing = pesajeMap.get(op.recordId);
      if (existing) {
        pesajeMap.set(op.recordId, { ...existing, eliminado: true, _pending: true });
      }
    }
    return;
  }

  if (op.table === 'Observaciones') {
    if (op.kind === 'create') {
      const d = op.data;
      obsMap.set(op.recordId, {
        id: op.recordId,
        ganaderiaId: op.ganaderiaId,
        animalId: String(d.animalId ?? '').trim(),
        fecha: normalizeDateYmd(d.fecha) || op.operationalDate,
        texto: String(d.texto ?? '').trim(),
        version: 1,
        eliminado: false,
        actualizado: op.createdAt,
        _pending: true,
      });
    } else if (op.kind === 'update') {
      const existing = obsMap.get(op.recordId);
      if (!existing) return;
      const d = op.data;
      obsMap.set(op.recordId, {
        ...existing,
        fecha: d.fecha !== undefined ? normalizeDateYmd(d.fecha) : existing.fecha,
        texto: d.texto !== undefined ? String(d.texto).trim() : existing.texto,
        actualizado: op.createdAt,
        _pending: true,
      });
    } else if (op.kind === 'delete') {
      const existing = obsMap.get(op.recordId);
      if (existing) {
        obsMap.set(op.recordId, { ...existing, eliminado: true, _pending: true });
      }
    }
    return;
  }

  if (op.table === 'Movimientos' && op.kind === 'update') {
    const existing = movMap.get(op.recordId);
    if (!existing) return;
    const d = op.data;
    movMap.set(op.recordId, {
      ...existing,
      fecha: d.fecha !== undefined ? normalizeDateYmd(d.fecha) : existing.fecha,
      observacion:
        d.observacion !== undefined ? String(d.observacion).trim() : existing.observacion,
      actualizado: op.createdAt,
      _pending: true,
    });
  }
}

export function calculateGanaderiaStats(
  ganado: Ganado[],
  movimientos: Movimiento[]
): GanaderiaStats {
  const anio = getCurrentYearLaPaz();
  const existentes = ganado.filter(isAnimalExistente);

  let machos = 0;
  let hembras = 0;
  let gestantes = 0;
  let enEngorde = 0;

  for (const a of existentes) {
    if (a.sexo === 'Macho') machos++;
    else hembras++;
    if (a.estado === 'Gestante') gestantes++;
    if (a.estado === 'En engorde') enEngorde++;
  }

  // Nacimientos y compras del año basados en animales no eliminados
  let nacimientosAnio = 0;
  let comprasAnio = 0;
  for (const a of ganado) {
    if (a.eliminado) continue;
    if (a.procedencia === 'Nacimiento' && isYearEqual(a.fechaNacimiento, anio)) {
      nacimientosAnio++;
    }
    if (a.procedencia === 'Compra' && isYearEqual(a.fechaIngreso, anio)) {
      comprasAnio++;
    }
  }

  // Ventas y muertes del año (por movimiento correspondiente, evitando contar dos veces el mismo animal)
  const ventasAnimalIds = new Set<string>();
  const muertesAnimalIds = new Set<string>();

  for (const m of movimientos) {
    if (m.eliminado || !isYearEqual(m.fecha, anio)) continue;
    const tipoLower = m.tipo.toLowerCase();
    const nuevoLower = m.estadoNuevo.toLowerCase();
    if (tipoLower.includes('venta') || nuevoLower === 'vendido') {
      ventasAnimalIds.add(m.animalId);
    } else if (tipoLower.includes('muerte') || nuevoLower === 'muerto') {
      muertesAnimalIds.add(m.animalId);
    }
  }

  return {
    totalExistente: existentes.length,
    machos,
    hembras,
    gestantes,
    enEngorde,
    nacimientosAnio,
    comprasAnio,
    ventasAnio: ventasAnimalIds.size,
    muertesAnio: muertesAnimalIds.size,
    anio,
  };
}

export async function getGanaderiasSummaryCounts(): Promise<
  Record<GanaderiaId, { existentes: number; total: number }>
> {
  const [georgeView, klasView] = await Promise.all([
    buildDerivedGanaderiaView('george'),
    buildDerivedGanaderiaView('klas'),
  ]);
  return {
    george: { existentes: georgeView.stats.totalExistente, total: georgeView.ganado.length },
    klas: { existentes: klasView.stats.totalExistente, total: klasView.ganado.length },
  };
}

function normalizeTipoMovimiento(m: Movimiento): TipoRegistro {
  const t = m.tipo.trim().toLowerCase();
  const nuevo = m.estadoNuevo.trim().toLowerCase();
  if (t === 'nacimiento' || t.includes('nacimiento')) return 'Nacimiento';
  if (t === 'compra' || t.includes('compra')) return 'Compra';
  if (t === 'existente' || t.includes('existente') || t.includes('alta')) return 'Existente';
  if (t === 'venta' || t.includes('venta') || nuevo === 'vendido') return 'Venta';
  if (t === 'muerte' || t.includes('muerte') || nuevo === 'muerto') return 'Muerte';
  return 'Cambio de estado';
}

// Construye historial unificado sin duplicar información entre tablas
export function buildRegistrosUnificados(view: DerivedGanaderiaView): RegistroUnificado[] {
  const animalById = new Map(view.ganado.map((a) => [a.id, a]));
  const items: RegistroUnificado[] = [];
  const coveredHighLevelObsKey = new Set<string>();

  // 1. Movimientos (Nacimientos, Compras, Existente, Ventas, Muertes, Cambios de estado)
  for (const m of view.movimientos) {
    const animal = animalById.get(m.animalId);
    if (!animal) continue;
    const tipo = normalizeTipoMovimiento(m);
    let detalle = '';
    if (tipo === 'Nacimiento') {
      detalle = `${animal.sexo} — Nacido el ${m.fecha.split('-').reverse().join('/')}`;
    } else if (tipo === 'Compra') {
      detalle = `${animal.sexo} — Ingreso por compra`;
    } else if (tipo === 'Existente') {
      detalle = `${animal.sexo} — Ganado existente incorporado`;
    } else if (tipo === 'Venta') {
      detalle = m.estadoAnterior ? `${m.estadoAnterior} → Vendido` : 'Vendido';
    } else if (tipo === 'Muerte') {
      detalle = m.estadoAnterior ? `${m.estadoAnterior} → Muerto` : 'Muerto';
    } else {
      detalle =
        m.estadoAnterior && m.estadoNuevo
          ? `${m.estadoAnterior} → ${m.estadoNuevo}`
          : m.estadoNuevo || m.tipo;
    }

    if (m.observacion) {
      coveredHighLevelObsKey.add(`${m.animalId}|${m.fecha}|${m.observacion.trim().toLowerCase()}`);
    }

    items.push({
      id: `mov:${m.id}`,
      sourceTable: 'Movimientos',
      sourceId: m.id,
      animalId: m.animalId,
      caravana: animal.caravana,
      sexo: animal.sexo,
      estadoAnimal: animal.estado,
      fecha: m.fecha,
      timestamp: m.actualizado || '',
      tipo,
      detalle,
      observacion: m.observacion,
      pending: Boolean(m._pending),
      projected: Boolean(m._projected),
      sortKey: `${m.fecha}|${m.actualizado || ''}|1`,
    });
  }

  // Fallback seguro: si un animal existente en Sheets no tiene movimiento de alta explícito,
  // no inventamos filas duplicadas; si tiene movimientos, ya están arriba.

  // 2. Pesajes
  for (const p of view.pesajes) {
    const animal = animalById.get(p.animalId);
    if (!animal) continue;
    items.push({
      id: `pes:${p.id}`,
      sourceTable: 'Pesajes',
      sourceId: p.id,
      animalId: p.animalId,
      caravana: animal.caravana,
      sexo: animal.sexo,
      estadoAnimal: animal.estado,
      fecha: p.fecha,
      timestamp: p.actualizado || '',
      tipo: 'Pesaje',
      detalle: formatWeight(p.peso),
      observacion: p.observacion,
      pending: Boolean(p._pending),
      projected: Boolean(p._projected),
      sortKey: `${p.fecha}|${p.actualizado || ''}|2`,
    });
  }

  // 3. Observaciones (evitando duplicar si es exactamente la misma observación inicial ya mostrada en el movimiento de alta en el mismo día)
  for (const o of view.observaciones) {
    const animal = animalById.get(o.animalId);
    if (!animal) continue;
    const dedupKey = `${o.animalId}|${o.fecha}|${o.texto.trim().toLowerCase()}`;
    if (coveredHighLevelObsKey.has(dedupKey)) {
      continue;
    }
    items.push({
      id: `obs:${o.id}`,
      sourceTable: 'Observaciones',
      sourceId: o.id,
      animalId: o.animalId,
      caravana: animal.caravana,
      sexo: animal.sexo,
      estadoAnimal: animal.estado,
      fecha: o.fecha,
      timestamp: o.actualizado || '',
      tipo: 'Observación',
      detalle: 'Nota registrada',
      observacion: o.texto,
      pending: Boolean(o._pending),
      projected: Boolean(o._projected),
      sortKey: `${o.fecha}|${o.actualizado || ''}|3`,
    });
  }

  items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  return items;
}

export async function invalidateViewCache(ganaderiaId: GanaderiaId): Promise<void> {
  dataCache.invalidate(CACHE_KEYS.ganaderiaView(ganaderiaId));
  dataCache.invalidate(CACHE_KEYS.ganaderiaCounts());
}
