// Utilidades de genealogía y prevención de relaciones circulares dentro de la misma ganadería

import type { Ganado } from '../types/domain';
import { compareCaravanas } from './format';

export interface FamilyRelations {
  madre: Ganado | null;
  padre: Ganado | null;
  crias: Ganado[];
  hermanosMadre: Ganado[];
  hermanosPadre: Ganado[];
}

export function getFamilyRelations(animal: Ganado, herd: Ganado[]): FamilyRelations {
  const byId = new Map(herd.map((a) => [a.id, a]));
  const madre = animal.madreId ? byId.get(animal.madreId) ?? null : null;
  const padre = animal.padreId ? byId.get(animal.padreId) ?? null : null;

  const crias = herd
    .filter((a) => !a.eliminado && a.id !== animal.id && (a.madreId === animal.id || a.padreId === animal.id))
    .sort((a, b) => b.fechaNacimiento.localeCompare(a.fechaNacimiento) || compareCaravanas(a.caravana, b.caravana));

  const hermanosMadre = animal.madreId
    ? herd
        .filter((a) => !a.eliminado && a.id !== animal.id && a.madreId === animal.madreId)
        .sort((a, b) => b.fechaNacimiento.localeCompare(a.fechaNacimiento) || compareCaravanas(a.caravana, b.caravana))
    : [];

  const hermanosPadre = animal.padreId
    ? herd
        .filter((a) => !a.eliminado && a.id !== animal.id && a.padreId === animal.padreId)
        .sort((a, b) => b.fechaNacimiento.localeCompare(a.fechaNacimiento) || compareCaravanas(a.caravana, b.caravana))
    : [];

  return {
    madre,
    padre,
    crias,
    hermanosMadre,
    hermanosPadre,
  };
}

// Verifica si asignar candidateParentId como progenitor de childId crearía un ciclo
export function wouldCreateCycle(
  childId: string | undefined,
  candidateParentId: string,
  herd: Ganado[]
): boolean {
  if (!childId || !candidateParentId) return false;
  if (childId === candidateParentId) return true;

  const byId = new Map(herd.map((a) => [a.id, a]));
  const visited = new Set<string>();
  const stack: string[] = [candidateParentId];

  while (stack.length > 0) {
    const currentId = stack.pop()!;
    if (currentId === childId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const node = byId.get(currentId);
    if (!node) continue;
    if (node.madreId) stack.push(node.madreId);
    if (node.padreId) stack.push(node.padreId);
  }
  return false;
}

export function getEligibleMothers(herd: Ganado[], editingAnimalId?: string): Ganado[] {
  return herd
    .filter((a) => {
      if (a.eliminado) return false;
      if (a.sexo !== 'Hembra') return false;
      if (editingAnimalId && wouldCreateCycle(editingAnimalId, a.id, herd)) return false;
      return true;
    })
    .sort((a, b) => compareCaravanas(a.caravana, b.caravana));
}

export function getEligibleFathers(herd: Ganado[], editingAnimalId?: string): Ganado[] {
  return herd
    .filter((a) => {
      if (a.eliminado) return false;
      if (a.sexo !== 'Macho') return false;
      if (editingAnimalId && wouldCreateCycle(editingAnimalId, a.id, herd)) return false;
      return true;
    })
    .sort((a, b) => compareCaravanas(a.caravana, b.caravana));
}
