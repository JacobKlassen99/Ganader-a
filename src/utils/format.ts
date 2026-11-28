// Formato numérico español, preservación de caravanas y normalización de filas desde Google Sheets

import type {
  Configuracion,
  EstadoGanado,
  Ganaderia,
  GanaderiaId,
  Ganado,
  Movimiento,
  Observacion,
  Pesaje,
  Procedencia,
  Sexo,
  SnapshotData,
} from '../types/domain';
import { GANADERIAS_FIJAS } from '../types/domain';
import { normalizeDateYmd } from './dates';

const intFormatter = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: 0,
});

const weightFormatter = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const dailyGainFormatter = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInteger(value: number): string {
  return intFormatter.format(value);
}

export function formatWeight(value: number | null | undefined, withUnit = true): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const formatted = weightFormatter.format(value);
  return withUnit ? `${formatted} kg` : formatted;
}

export function formatSignedWeight(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${weightFormatter.format(value)} kg`;
}

export function formatDailyGain(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${dailyGainFormatter.format(value)} kg/día`;
}

export function parseSpanishNumber(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;
  // Aceptar coma o punto decimal sin destruir decimales
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  let normalized = cleaned;
  if (hasComma && hasDot) {
    // Si tiene ambos, asumir punto como miles y coma como decimal (formato español)
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    normalized = cleaned.replace(',', '.');
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

// Conservar caravana estrictamente como texto incluyendo ceros iniciales
export function normalizeCaravana(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export function normalizeBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    return v === 'true' || v === '1' || v === 'sí' || v === 'si' || v === 'yes';
  }
  return false;
}

export function normalizeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = parseSpanishNumber(String(value ?? ''));
  return parsed !== null ? parsed : fallback;
}

export function normalizeGanaderiaId(value: unknown): GanaderiaId {
  const s = String(value ?? '').trim().toLowerCase();
  return s === 'klas' ? 'klas' : 'george';
}

export function normalizeSexo(value: unknown): Sexo {
  const s = String(value ?? '').trim().toLowerCase();
  if (s === 'macho' || s === 'm') return 'Macho';
  return 'Hembra';
}

export function normalizeProcedencia(value: unknown): Procedencia {
  const s = String(value ?? '').trim().toLowerCase();
  if (s === 'nacimiento') return 'Nacimiento';
  if (s === 'compra') return 'Compra';
  return 'Existente';
}

export function normalizeEstado(value: unknown): EstadoGanado {
  const s = String(value ?? '').trim().toLowerCase();
  if (s === 'gestante') return 'Gestante';
  if (s === 'en engorde' || s === 'engorde') return 'En engorde';
  if (s === 'vendido') return 'Vendido';
  if (s === 'muerto') return 'Muerto';
  return 'Actual';
}

export function normalizeGanadoRow(raw: Record<string, unknown>): Ganado {
  return {
    id: String(raw.id ?? ''),
    ganaderiaId: normalizeGanaderiaId(raw.ganaderiaId),
    caravana: normalizeCaravana(raw.caravana),
    sexo: normalizeSexo(raw.sexo),
    fechaNacimiento: normalizeDateYmd(raw.fechaNacimiento),
    fechaAproximada: normalizeBoolean(raw.fechaAproximada),
    madreId: String(raw.madreId ?? '').trim(),
    padreId: String(raw.padreId ?? '').trim(),
    procedencia: normalizeProcedencia(raw.procedencia),
    fechaIngreso: normalizeDateYmd(raw.fechaIngreso),
    estado: normalizeEstado(raw.estado),
    version: normalizeNumber(raw.version, 1),
    eliminado: normalizeBoolean(raw.eliminado),
    actualizado: String(raw.actualizado ?? ''),
  };
}

export function normalizePesajeRow(raw: Record<string, unknown>): Pesaje {
  return {
    id: String(raw.id ?? ''),
    ganaderiaId: normalizeGanaderiaId(raw.ganaderiaId),
    animalId: String(raw.animalId ?? '').trim(),
    fecha: normalizeDateYmd(raw.fecha),
    peso: normalizeNumber(raw.peso, 0),
    observacion: String(raw.observacion ?? '').trim(),
    version: normalizeNumber(raw.version, 1),
    eliminado: normalizeBoolean(raw.eliminado),
    actualizado: String(raw.actualizado ?? ''),
  };
}

export function normalizeObservacionRow(raw: Record<string, unknown>): Observacion {
  return {
    id: String(raw.id ?? ''),
    ganaderiaId: normalizeGanaderiaId(raw.ganaderiaId),
    animalId: String(raw.animalId ?? '').trim(),
    fecha: normalizeDateYmd(raw.fecha),
    texto: String(raw.texto ?? '').trim(),
    version: normalizeNumber(raw.version, 1),
    eliminado: normalizeBoolean(raw.eliminado),
    actualizado: String(raw.actualizado ?? ''),
  };
}

export function normalizeMovimientoRow(raw: Record<string, unknown>): Movimiento {
  return {
    id: String(raw.id ?? ''),
    ganaderiaId: normalizeGanaderiaId(raw.ganaderiaId),
    animalId: String(raw.animalId ?? '').trim(),
    fecha: normalizeDateYmd(raw.fecha),
    tipo: String(raw.tipo ?? '').trim(),
    estadoAnterior: String(raw.estadoAnterior ?? '').trim(),
    estadoNuevo: String(raw.estadoNuevo ?? '').trim(),
    observacion: String(raw.observacion ?? '').trim(),
    version: normalizeNumber(raw.version, 1),
    eliminado: normalizeBoolean(raw.eliminado),
    actualizado: String(raw.actualizado ?? ''),
  };
}

export function normalizeSnapshotData(raw: Record<string, unknown>): SnapshotData {
  const ganaderiasRaw = Array.isArray(raw.Ganaderias) ? raw.Ganaderias : [];
  const ganaderiasMap = new Map<GanaderiaId, Ganaderia>();
  for (const fixed of GANADERIAS_FIJAS) {
    ganaderiasMap.set(fixed.id, fixed);
  }
  for (const item of ganaderiasRaw) {
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const id = String(obj.id ?? '').trim().toLowerCase();
      if (id === 'george' || id === 'klas') {
        ganaderiasMap.set(id, {
          id,
          nombre: String(obj.nombre ?? ganaderiasMap.get(id)?.nombre ?? id),
        });
      }
    }
  }

  const ganadoRaw = Array.isArray(raw.Ganado) ? raw.Ganado : [];
  const pesajesRaw = Array.isArray(raw.Pesajes) ? raw.Pesajes : [];
  const obsRaw = Array.isArray(raw.Observaciones) ? raw.Observaciones : [];
  const movRaw = Array.isArray(raw.Movimientos) ? raw.Movimientos : [];
  const cfgRaw = Array.isArray(raw.Configuracion) ? raw.Configuracion : [];

  const configuracion: Configuracion[] = cfgRaw
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .map((r) => ({
      clave: String(r.clave ?? ''),
      valor: String(r.valor ?? ''),
    }));

  return {
    Ganaderias: Array.from(ganaderiasMap.values()),
    Ganado: ganadoRaw
      .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && !!r.id)
      .map(normalizeGanadoRow),
    Pesajes: pesajesRaw
      .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && !!r.id)
      .map(normalizePesajeRow),
    Observaciones: obsRaw
      .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && !!r.id)
      .map(normalizeObservacionRow),
    Movimientos: movRaw
      .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && !!r.id)
      .map(normalizeMovimientoRow),
    Configuracion: configuracion,
  };
}

export function getGanaderiaNombre(id: GanaderiaId): string {
  return id === 'klas' ? 'Klas Rempel' : 'George';
}

export function compareCaravanas(a: string, b: string): number {
  const numA = /^\d+$/.test(a) ? Number(a) : null;
  const numB = /^\d+$/.test(b) ? Number(b) : null;
  if (numA !== null && numB !== null && numA !== numB) {
    return numA - numB;
  }
  return a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
}
