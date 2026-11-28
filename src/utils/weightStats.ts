// Cálculos de evolución de peso y detección de posibles pesajes duplicados

import type { Pesaje } from '../types/domain';
import { diffDays } from './dates';

export interface WeightSummary {
  sortedAsc: Pesaje[];
  sortedDesc: Pesaje[];
  ultimo: Pesaje | null;
  anterior: Pesaje | null;
  diferenciaKg: number | null;
  diasTranscurridos: number | null;
  gananciaDiariaKg: number | null; // null si faltan datos o misma fecha
  gananciaTotalKg: number | null;
  diasTotales: number | null;
  gananciaDiariaTotalKg: number | null;
}

export function sortPesajesAsc(pesajes: Pesaje[]): Pesaje[] {
  return [...pesajes]
    .filter((p) => !p.eliminado && p.peso > 0)
    .sort((a, b) => {
      const dateCmp = a.fecha.localeCompare(b.fecha);
      if (dateCmp !== 0) return dateCmp;
      return (a.actualizado || '').localeCompare(b.actualizado || '');
    });
}

export function computeWeightSummary(pesajes: Pesaje[]): WeightSummary {
  const sortedAsc = sortPesajesAsc(pesajes);
  const sortedDesc = [...sortedAsc].reverse();

  if (sortedAsc.length === 0) {
    return {
      sortedAsc,
      sortedDesc,
      ultimo: null,
      anterior: null,
      diferenciaKg: null,
      diasTranscurridos: null,
      gananciaDiariaKg: null,
      gananciaTotalKg: null,
      diasTotales: null,
      gananciaDiariaTotalKg: null,
    };
  }

  const ultimo = sortedAsc[sortedAsc.length - 1];
  const anterior = sortedAsc.length >= 2 ? sortedAsc[sortedAsc.length - 2] : null;
  const primero = sortedAsc[0];

  let diferenciaKg: number | null = null;
  let diasTranscurridos: number | null = null;
  let gananciaDiariaKg: number | null = null;

  if (anterior) {
    diferenciaKg = Number((ultimo.peso - anterior.peso).toFixed(2));
    const days = diffDays(anterior.fecha, ultimo.fecha);
    if (days !== null && days > 0) {
      diasTranscurridos = days;
      gananciaDiariaKg = Number((diferenciaKg / days).toFixed(3));
    } else if (days === 0) {
      diasTranscurridos = 0;
      gananciaDiariaKg = null; // No mostrar ganancia diaria inválida en misma fecha
    }
  }

  let gananciaTotalKg: number | null = null;
  let diasTotales: number | null = null;
  let gananciaDiariaTotalKg: number | null = null;

  if (sortedAsc.length >= 2) {
    gananciaTotalKg = Number((ultimo.peso - primero.peso).toFixed(2));
    const totalDays = diffDays(primero.fecha, ultimo.fecha);
    if (totalDays !== null && totalDays > 0) {
      diasTotales = totalDays;
      gananciaDiariaTotalKg = Number((gananciaTotalKg / totalDays).toFixed(3));
    }
  }

  return {
    sortedAsc,
    sortedDesc,
    ultimo,
    anterior,
    diferenciaKg,
    diasTranscurridos,
    gananciaDiariaKg,
    gananciaTotalKg,
    diasTotales,
    gananciaDiariaTotalKg,
  };
}

export function findPotentialDuplicateWeighing(
  existing: Pesaje[],
  animalId: string,
  fecha: string,
  peso: number,
  ignorePesajeId?: string
): Pesaje | null {
  return (
    existing.find((p) => {
      if (p.eliminado) return false;
      if (ignorePesajeId && p.id === ignorePesajeId) return false;
      if (p.animalId !== animalId) return false;
      if (p.fecha === fecha) return true;
      const days = diffDays(p.fecha, fecha);
      if (days !== null && Math.abs(days) <= 2 && Math.abs(p.peso - peso) < 0.01) {
        return true;
      }
      return false;
    }) ?? null
  );
}
