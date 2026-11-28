// Módulo Ganado: listado vertical compacto, alto contraste exterior, buscador instantáneo local y filtros completos

import React, { useMemo, useState } from 'react';
import { ChevronRight, Filter, Plus, Scale, Search, X } from 'lucide-react';
import type {
  DerivedGanaderiaView,
  EdadFilter,
  EstadoGanado,
  GanadoFilters,
  Procedencia,
  Sexo,
} from '../types/domain';
import {
  DEFAULT_GANADO_FILTERS,
  ESTADOS_EXISTENTES,
  PROCEDENCIAS,
  TODOS_LOS_ESTADOS,
} from '../types/domain';
import { BovineIcon } from '../components/BovineIcon';
import { formatAge, getAgeInMonths } from '../utils/dates';
import { compareCaravanas, formatInteger, formatWeight } from '../utils/format';
import { getEstadoStyle, getSexoStyle } from '../utils/theme';

interface GanadoListViewProps {
  view: DerivedGanaderiaView | undefined;
  isLoading: boolean;
  filters: GanadoFilters;
  onChangeFilters: (next: GanadoFilters) => void;
  onSelectAnimal: (animalId: string) => void;
  onOpenNewAnimal: () => void;
}

export const GanadoListView: React.FC<GanadoListViewProps> = ({
  view,
  isLoading,
  filters,
  onChangeFilters,
  onSelectAnimal,
  onOpenNewAnimal,
}) => {
  const [showFilters, setShowFilters] = useState(false);

  // Índices locales rápidos de último peso y última observación por animal
  const { latestWeightByAnimal, latestObsByAnimal, allObsTextByAnimal } = useMemo(() => {
    const wMap = new Map<string, { peso: number; fecha: string }>();
    const oMap = new Map<string, { texto: string; fecha: string }>();
    const oSearchMap = new Map<string, string>();

    if (view) {
      for (const p of view.pesajes) {
        if (p.eliminado || p.peso <= 0) continue;
        const curr = wMap.get(p.animalId);
        if (!curr || p.fecha >= curr.fecha) {
          wMap.set(p.animalId, { peso: p.peso, fecha: p.fecha });
        }
      }
      for (const o of view.observaciones) {
        if (o.eliminado || !o.texto) continue;
        const curr = oMap.get(o.animalId);
        if (!curr || o.fecha >= curr.fecha) {
          oMap.set(o.animalId, { texto: o.texto, fecha: o.fecha });
        }
        const prevSearch = oSearchMap.get(o.animalId) || '';
        oSearchMap.set(o.animalId, `${prevSearch} ${o.texto.toLowerCase()}`);
      }
    }

    return {
      latestWeightByAnimal: wMap,
      latestObsByAnimal: oMap,
      allObsTextByAnimal: oSearchMap,
    };
  }, [view]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.sexo !== 'todos') n++;
    if (filters.estado !== 'todos') n++;
    if (filters.edad !== 'todos') n++;
    if (filters.procedencia !== 'todos') n++;
    if (filters.soloConObservaciones) n++;
    if (filters.filtroPesajes !== 'todos') n++;
    return n;
  }, [filters]);

  const filteredAnimals = useMemo(() => {
    if (!view) return [];
    const q = filters.busqueda.trim().toLowerCase();

    return view.ganado
      .filter((a) => {
        if (a.eliminado) return false;

        // Alcance (por defecto ganado existente)
        if (filters.alcance === 'existentes' && !ESTADOS_EXISTENTES.includes(a.estado)) {
          return false;
        }
        if (filters.alcance === 'vendidos' && a.estado !== 'Vendido') {
          return false;
        }
        if (filters.alcance === 'muertos' && a.estado !== 'Muerto') {
          return false;
        }

        if (filters.sexo !== 'todos' && a.sexo !== filters.sexo) return false;
        if (filters.estado !== 'todos' && a.estado !== filters.estado) return false;
        if (filters.procedencia !== 'todos' && a.procedencia !== filters.procedencia) {
          return false;
        }

        if (filters.edad !== 'todos') {
          const months = getAgeInMonths(a.fechaNacimiento);
          if (months === null) return false;
          if (filters.edad === 'ternero' && months >= 12) return false;
          if (filters.edad === 'joven' && (months < 12 || months >= 24)) return false;
          if (filters.edad === 'adulto' && months < 24) return false;
        }

        const hasObs = latestObsByAnimal.has(a.id);
        if (filters.soloConObservaciones && !hasObs) return false;

        const hasWeight = latestWeightByAnimal.has(a.id);
        if (filters.filtroPesajes === 'con' && !hasWeight) return false;
        if (filters.filtroPesajes === 'sin' && hasWeight) return false;

        if (q) {
          const matchCaravana = a.caravana.toLowerCase().includes(q);
          const matchObs = (allObsTextByAnimal.get(a.id) || '').includes(q);
          if (!matchCaravana && !matchObs) return false;
        }

        return true;
      })
      .sort((a, b) => compareCaravanas(a.caravana, b.caravana));
  }, [view, filters, latestObsByAnimal, latestWeightByAnimal, allObsTextByAnimal]);

  const setAlcance = (alcance: GanadoFilters['alcance']) => {
    onChangeFilters({
      ...filters,
      alcance,
      estado: 'todos',
    });
  };

  return (
    <div className="space-y-3">
      {/* Barra superior: búsqueda + filtros + nuevo */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#3D4C44] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.busqueda}
            onChange={(e) => onChangeFilters({ ...filters, busqueda: e.target.value })}
            placeholder="Buscar ganado"
            className="w-full min-h-[44px] pl-9 pr-8 py-1.5 text-sm font-medium text-[#111815] placeholder:text-[#4F5E56] border border-[#9FB3A6] rounded-md bg-white focus:outline-none focus:border-[#194534]"
          />
          {filters.busqueda && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, busqueda: '' })}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#3D4C44] hover:text-[#111815]"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          className={`min-h-[44px] px-3 py-1.5 rounded-md border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
            showFilters || activeFilterCount > 0
              ? 'border-[#194534] bg-[#E6F1EA] text-[#194534]'
              : 'border-[#9FB3A6] bg-white text-[#1E2B24] hover:bg-[#E6F1EA]'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </button>

        <button
          type="button"
          onClick={onOpenNewAnimal}
          className="min-h-[44px] px-3.5 py-1.5 rounded-md bg-[#194534] hover:bg-[#123326] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          aria-label="Registrar ganado"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span className="hidden sm:inline">Registrar</span>
        </button>
      </div>

      {/* Selector de alcance (Existentes por defecto / Vendidos / Muertos / Todos) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex items-center p-1 bg-[#E6F1EA] border border-[#BDD0C4] rounded-md gap-0.5">
          {(
            [
              { id: 'existentes', label: 'Existentes' },
              { id: 'vendidos', label: 'Vendidos' },
              { id: 'muertos', label: 'Muertos' },
              { id: 'todos', label: 'Todos' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAlcance(tab.id)}
              className={`min-h-[34px] px-2.5 py-1 text-xs font-bold rounded transition-colors whitespace-nowrap ${
                filters.alcance === tab.id
                  ? 'bg-[#194534] text-white'
                  : 'text-[#26332D] hover:bg-white/70 hover:text-[#194534]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs font-bold text-[#26332D] tabular-nums">
          {formatInteger(filteredAnimals.length)}{' '}
          {filteredAnimals.length === 1 ? 'animal' : 'animales'}
        </span>
      </div>

      {/* Panel desplegable de filtros */}
      {showFilters && (
        <div className="rounded-lg border border-[#BDD0C4] bg-white overflow-hidden">
          <div className="px-3.5 py-2 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#194534] inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5" />
              Filtros de ganado
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...DEFAULT_GANADO_FILTERS,
                    alcance: filters.alcance,
                    busqueda: filters.busqueda,
                  })
                }
                className="text-xs font-bold text-[#B91C1C] hover:underline"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Sexo</label>
              <select
                value={filters.sexo}
                onChange={(e) =>
                  onChangeFilters({ ...filters, sexo: e.target.value as 'todos' | Sexo })
                }
                className={`w-full min-h-[38px] px-2 text-xs font-semibold rounded-md border focus:outline-none focus:border-[#194534] ${
                  filters.sexo !== 'todos'
                    ? 'border-[#194534] bg-[#E6F1EA] text-[#194534]'
                    : 'border-[#9FB3A6] bg-white text-[#111815]'
                }`}
              >
                <option value="todos">Todos</option>
                <option value="Macho">Macho</option>
                <option value="Hembra">Hembra</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Estado</label>
              <select
                value={filters.estado}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    estado: e.target.value as 'todos' | EstadoGanado,
                  })
                }
                className={`w-full min-h-[38px] px-2 text-xs font-semibold rounded-md border focus:outline-none focus:border-[#194534] ${
                  filters.estado !== 'todos'
                    ? 'border-[#194534] bg-[#E6F1EA] text-[#194534]'
                    : 'border-[#9FB3A6] bg-white text-[#111815]'
                }`}
              >
                <option value="todos">Todos</option>
                {TODOS_LOS_ESTADOS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Edad</label>
              <select
                value={filters.edad}
                onChange={(e) =>
                  onChangeFilters({ ...filters, edad: e.target.value as EdadFilter })
                }
                className={`w-full min-h-[38px] px-2 text-xs font-semibold rounded-md border focus:outline-none focus:border-[#194534] ${
                  filters.edad !== 'todos'
                    ? 'border-[#194534] bg-[#E6F1EA] text-[#194534]'
                    : 'border-[#9FB3A6] bg-white text-[#111815]'
                }`}
              >
                <option value="todos">Todas</option>
                <option value="ternero">Menor a 1 año</option>
                <option value="joven">1 a 2 años</option>
                <option value="adulto">2 años o más</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E2B24] mb-1">
                Procedencia
              </label>
              <select
                value={filters.procedencia}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    procedencia: e.target.value as 'todos' | Procedencia,
                  })
                }
                className={`w-full min-h-[38px] px-2 text-xs font-semibold rounded-md border focus:outline-none focus:border-[#194534] ${
                  filters.procedencia !== 'todos'
                    ? 'border-[#194534] bg-[#E6F1EA] text-[#194534]'
                    : 'border-[#9FB3A6] bg-white text-[#111815]'
                }`}
              >
                <option value="todos">Todas</option>
                {PROCEDENCIAS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Pesajes</label>
              <select
                value={filters.filtroPesajes}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    filtroPesajes: e.target.value as 'todos' | 'con' | 'sin',
                  })
                }
                className={`w-full min-h-[38px] px-2 text-xs font-semibold rounded-md border focus:outline-none focus:border-[#194534] ${
                  filters.filtroPesajes !== 'todos'
                    ? 'border-[#194534] bg-[#E6F1EA] text-[#194534]'
                    : 'border-[#9FB3A6] bg-white text-[#111815]'
                }`}
              >
                <option value="todos">Todos</option>
                <option value="con">Con pesajes</option>
                <option value="sin">Sin pesajes</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="inline-flex items-center gap-2 min-h-[38px] text-xs font-semibold text-[#1E2B24] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filters.soloConObservaciones}
                  onChange={(e) =>
                    onChangeFilters({
                      ...filters,
                      soloConObservaciones: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#194534]"
                />
                Con observaciones
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Listado vertical compacto con separadores definidos */}
      {isLoading && !view ? (
        <div className="border border-[#BDD0C4] rounded-lg bg-white divide-y divide-[#CFDCD3]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[52px] px-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded bg-[#E6F1EA] animate-pulse" />
              <div className="h-4 w-48 rounded bg-[#E6F1EA] animate-pulse" />
            </div>
          ))}
        </div>
      ) : filteredAnimals.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs font-semibold text-[#3D4C44] border border-[#BDD0C4] rounded-lg bg-white">
          No se encontraron animales registrados.
        </div>
      ) : (
        <div className="border border-[#BDD0C4] rounded-lg bg-white divide-y divide-[#CFDCD3] overflow-hidden">
          {filteredAnimals.map((animal) => {
            const lastW = latestWeightByAnimal.get(animal.id);
            const lastObs = latestObsByAnimal.get(animal.id);
            const sexoStyle = getSexoStyle(animal.sexo);
            const estadoStyle = getEstadoStyle(animal.estado);
            const EstadoIcon = estadoStyle.Icon;

            return (
              <button
                key={animal.id}
                type="button"
                onClick={() => onSelectAnimal(animal.id)}
                className="w-full min-h-[54px] px-2.5 sm:px-3.5 py-2 text-left hover:bg-[#E6F1EA]/55 flex items-center gap-2.5 sm:gap-3 transition-colors"
              >
                <BovineIcon
                  sexo={animal.sexo}
                  estado={animal.estado}
                  fechaNacimiento={animal.fechaNacimiento}
                  size="sm"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-x-1.5 gap-y-0.5 min-w-0 flex-wrap">
                      <span className="font-data text-[15px] sm:text-base font-bold text-[#111815]">
                        #{animal.caravana}
                      </span>
                      <span className={`text-xs font-bold whitespace-nowrap ${sexoStyle.textClass}`}>
                        {animal.sexo}
                      </span>
                      <span className="text-xs text-[#617268]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-medium text-[#2B3932] tabular-nums whitespace-nowrap">
                        {formatAge(animal.fechaNacimiento)}
                      </span>
                      <span className="text-xs text-[#617268]" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${estadoStyle.textClass}`}
                      >
                        <EstadoIcon className="w-3 h-3 shrink-0 stroke-[2.3]" />
                        {animal.estado}
                      </span>
                      {animal._pending && (
                        <span className="text-[11px] font-semibold text-[#A66B20] whitespace-nowrap">
                          · Pendiente
                        </span>
                      )}
                    </div>

                    {lastW && (
                      <span className="inline-flex items-center gap-1 font-data text-xs sm:text-sm font-bold text-[#194534] bg-[#E6F1EA] border border-[#BDD0C4] px-2 py-0.5 rounded whitespace-nowrap shrink-0">
                        <Scale className="w-3 h-3 text-[#268344] shrink-0" />
                        {formatWeight(lastW.peso)}
                      </span>
                    )}
                  </div>

                  {/* Última observación en rojo oscuro con alta legibilidad */}
                  {lastObs && (
                    <div className="text-xs font-semibold text-[#B91C1C] truncate mt-0.5 leading-snug">
                      {lastObs.texto}
                    </div>
                  )}
                </div>

                <ChevronRight className="w-4 h-4 text-[#3D4C44] shrink-0" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
