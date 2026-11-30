// Módulo Ganado: listado vertical compacto en tarjetas blancas con alto contraste, buscador y filtros completos

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  CircleX,
  Filter,
  Layers,
  Mars,
  Plus,
  Search,
  Tag,
  Venus,
  X,
} from 'lucide-react';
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
import { CustomSelect, type CustomSelectOption } from '../components/CustomSelect';
import {
  ModalShell,
  UI_BTN_DANGER_SOFT,
  UI_BTN_PRIMARY,
  UI_CARD,
  UI_DIVIDER_LIST,
} from '../components/ui';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { formatAgeFull, getAgeInMonths } from '../utils/dates';
import { compareCaravanas, formatInteger } from '../utils/format';
import {
  getEstadoSelectOption,
  getProcedenciaSelectOption,
  SEXO_FILTER_OPTIONS,
} from '../utils/theme';

const SEXO_BADGE_CLASSES: Record<Sexo, string> = {
  Macho: 'text-[#2563EB] bg-[#E4EDFF] border-[#B0C8F5]',
  Hembra: 'text-[#BE185D] bg-[#FCE7F1] border-[#EFB4CF]',
};

const ESTADO_TEXT_CLASSES: Record<EstadoGanado, string> = {
  Actual: 'text-[#15803D]',
  Gestante: 'text-[#7C3AED]',
  'En engorde': 'text-[#D97706]',
  Vendido: 'text-[#9A4B0C]',
  Muerto: 'text-[#C81E1E]',
};

const ESTADO_FILTER_OPTIONS: readonly CustomSelectOption<'todos' | EstadoGanado>[] = [
  { value: 'todos', label: 'Todos' },
  ...TODOS_LOS_ESTADOS.map((st) => getEstadoSelectOption(st)),
];

const EDAD_FILTER_OPTIONS: readonly CustomSelectOption<EdadFilter>[] = [
  { value: 'todos', label: 'Todas' },
  { value: 'ternero', label: 'Menor a 1 año' },
  { value: 'joven', label: '1 a 2 años' },
  { value: 'adulto', label: '2 años o más' },
];

const PROCEDENCIA_FILTER_OPTIONS: readonly CustomSelectOption<'todos' | Procedencia>[] = [
  { value: 'todos', label: 'Todas' },
  ...PROCEDENCIAS.map((p) => getProcedenciaSelectOption(p)),
];

const PESAJES_FILTER_OPTIONS: readonly CustomSelectOption<'todos' | 'con' | 'sin'>[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'con', label: 'Con pesajes' },
  { value: 'sin', label: 'Sin pesajes' },
];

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
  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const [draftFilters, setDraftFilters] = useState<GanadoFilters>(filters);

  useBodyScrollLock(showFiltersModal);

  const openFiltersModal = () => {
    setDraftFilters(filters);
    setShowFiltersModal(true);
  };

  const closeFiltersModalDiscard = () => {
    setShowFiltersModal(false);
  };

  const handleApplyFilters = () => {
    onChangeFilters({
      ...draftFilters,
      alcance: filters.alcance,
      busqueda: filters.busqueda,
    });
    setShowFiltersModal(false);
  };

  const handleClearDraftFilters = () => {
    const cleared: GanadoFilters = {
      ...DEFAULT_GANADO_FILTERS,
      alcance: filters.alcance,
      busqueda: filters.busqueda,
    };
    setDraftFilters(cleared);
  };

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
    <div className="space-y-3.5">
      {/* Barra superior: búsqueda + filtros + nuevo */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.busqueda}
            onChange={(e) => onChangeFilters({ ...filters, busqueda: e.target.value })}
            placeholder="Buscar ganado"
            className="w-full min-h-[44px] pl-10 pr-9 py-2 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8] border border-[#E4E7EC] rounded-xl bg-white focus:outline-none focus:border-[#1F7A38] focus:ring-2 focus:ring-[#1F7A38]/15 transition-colors"
          />
          {filters.busqueda && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, busqueda: '' })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A]"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={openFiltersModal}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
            showFiltersModal || activeFilterCount > 0
              ? 'border-[1.5px] border-[#166534] bg-[#D2EBD8] text-[#14532D]'
              : 'border border-[#E4E7EC] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </button>

        <button
          type="button"
          onClick={onOpenNewAnimal}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F7A38] hover:bg-[#17602B] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          aria-label="Registrar ganado"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span className="hidden sm:inline">Registrar</span>
        </button>
      </div>

      {/* Control segmentado compacto a todo el ancho: Existentes / Vendidos / Muertos / Todos */}
      <div className="space-y-2">
        <div
          role="tablist"
          aria-label="Filtrar por estado general"
          className="w-full grid grid-cols-4 gap-0.5 sm:gap-1 p-1 rounded-xl bg-[#E9EEEB] border border-[#CDD8D0]"
        >
          {(
            [
              { id: 'existentes', label: 'Existentes', Icon: CheckCircle2 },
              { id: 'vendidos', label: 'Vendidos', Icon: Tag },
              { id: 'muertos', label: 'Muertos', Icon: CircleX },
              { id: 'todos', label: 'Todos', Icon: Layers },
            ] as const
          ).map((tab) => {
            const active = filters.alcance === tab.id;
            const TabIcon = tab.Icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setAlcance(tab.id)}
                className={`w-full min-h-[36px] px-0.5 min-[360px]:px-1 sm:px-2 py-1.5 rounded-lg inline-flex items-center justify-center gap-0.5 min-[360px]:gap-1 sm:gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#21835B] text-white font-semibold'
                    : 'bg-transparent text-[#334155] font-medium hover:bg-white/50 hover:text-[#0F172A]'
                }`}
              >
                <TabIcon
                  className={`w-2.5 h-2.5 min-[360px]:w-3 min-[360px]:h-3 sm:w-3.5 sm:h-3.5 shrink-0 stroke-[2.2] ${
                    active ? 'text-white' : 'text-[#475569]'
                  }`}
                />
                <span className="text-[10px] min-[360px]:text-[11px] sm:text-xs leading-none">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-semibold text-[#64748B] tabular-nums">
            {formatInteger(filteredAnimals.length)}{' '}
            {filteredAnimals.length === 1 ? 'animal' : 'animales'}
          </span>
        </div>
      </div>

      {/* Ventana modal independiente de filtros de ganado */}
      <ModalShell
        open={showFiltersModal}
        title="Filtrar ganado"
        icon={Filter}
        iconTone="green"
        maxWidthClass="sm:max-w-md"
        compact
        onClose={closeFiltersModalDiscard}
      >
        <div className="p-3.5 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2.5">
          {/* Fila 1: Sexo y Estado */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">Sexo</label>
              <CustomSelect
                value={draftFilters.sexo}
                onChange={(next) => setDraftFilters((prev) => ({ ...prev, sexo: next }))}
                options={SEXO_FILTER_OPTIONS}
                ariaLabel="Sexo"
                compact
                isHighlighted={draftFilters.sexo !== 'todos'}
                minMenuWidth={150}
              />
            </div>

            <div className="min-w-0">
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">Estado</label>
              <CustomSelect
                value={draftFilters.estado}
                onChange={(next) => setDraftFilters((prev) => ({ ...prev, estado: next }))}
                options={ESTADO_FILTER_OPTIONS}
                ariaLabel="Estado"
                compact
                isHighlighted={draftFilters.estado !== 'todos'}
                preserveSelectedColor={draftFilters.estado !== 'todos'}
                minMenuWidth={172}
              />
            </div>
          </div>

          {/* Fila 2: Edad y Procedencia */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">Edad</label>
              <CustomSelect
                value={draftFilters.edad}
                onChange={(next) => setDraftFilters((prev) => ({ ...prev, edad: next }))}
                options={EDAD_FILTER_OPTIONS}
                ariaLabel="Edad"
                compact
                isHighlighted={draftFilters.edad !== 'todos'}
                minMenuWidth={160}
              />
            </div>

            <div className="min-w-0">
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Procedencia
              </label>
              <CustomSelect
                value={draftFilters.procedencia}
                onChange={(next) => setDraftFilters((prev) => ({ ...prev, procedencia: next }))}
                options={PROCEDENCIA_FILTER_OPTIONS}
                ariaLabel="Procedencia"
                compact
                isHighlighted={draftFilters.procedencia !== 'todos'}
                minMenuWidth={160}
              />
            </div>
          </div>

          {/* Fila 3: Pesajes y casilla Con observaciones */}
          <div className="grid grid-cols-2 gap-2.5 items-end">
            <div className="min-w-0">
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">Pesajes</label>
              <CustomSelect
                value={draftFilters.filtroPesajes}
                onChange={(next) =>
                  setDraftFilters((prev) => ({ ...prev, filtroPesajes: next }))
                }
                options={PESAJES_FILTER_OPTIONS}
                ariaLabel="Pesajes"
                compact
                isHighlighted={draftFilters.filtroPesajes !== 'todos'}
                minMenuWidth={154}
              />
            </div>

            <div className="min-w-0">
              <label
                className={`w-full min-h-[38px] px-2 py-1 rounded-xl border flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none transition-colors ${
                  draftFilters.soloConObservaciones
                    ? 'border-[#1F7A38] bg-[#F4FBF6] text-[#1F7A38]'
                    : 'border-[#D7DCE3] bg-white text-[#1E293B]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={draftFilters.soloConObservaciones}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      soloConObservaciones: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#1F7A38] rounded shrink-0"
                />
                <span className="leading-tight">Con observaciones</span>
              </label>
            </div>
          </div>
        </div>

        {/* Última fila: Limpiar filtros y Aplicar filtros */}
        <div className="shrink-0 px-3.5 py-2.5 bg-white border-t border-[#EDF0F4] pb-safe grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleClearDraftFilters}
            className={`${UI_BTN_DANGER_SOFT} min-h-[40px] px-3 text-xs font-bold`}
          >
            Limpiar filtros
          </button>

          <button
            type="button"
            onClick={handleApplyFilters}
            className={`${UI_BTN_PRIMARY} min-h-[40px] px-3 text-xs font-bold`}
          >
            Aplicar filtros
          </button>
        </div>
      </ModalShell>

      {/* Listado vertical compacto */}
      {isLoading && !view ? (
        <div className={`${UI_CARD} ${UI_DIVIDER_LIST}`}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[62px] px-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EDF0F4] animate-pulse" />
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-32 rounded bg-[#EDF0F4] animate-pulse" />
                <div className="h-3 w-48 rounded bg-[#EDF0F4] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredAnimals.length === 0 ? (
        <div className={`${UI_CARD} px-4 py-10 text-center text-sm font-medium text-[#64748B]`}>
          No se encontraron animales con los criterios actuales.
        </div>
      ) : (
        <div className={`${UI_CARD} divide-y divide-[#E4E7EC]`}>
          {filteredAnimals.map((animal, idx) => {
            const lastObs = latestObsByAnimal.get(animal.id);
            const SexoIcon = animal.sexo === 'Macho' ? Mars : Venus;
            const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F8F9]';

            return (
              <button
                key={animal.id}
                type="button"
                onClick={() => onSelectAnimal(animal.id)}
                className={`w-full min-h-[56px] px-2.5 sm:px-3.5 py-2.5 text-left ${rowBg} hover:bg-[#EDF8F0]/55 active:bg-[#EDF8F0]/80 flex items-center gap-2.5 sm:gap-3 transition-colors`}
              >
                <BovineIcon
                  sexo={animal.sexo}
                  estado={animal.estado}
                  fechaNacimiento={animal.fechaNacimiento}
                  size="sm"
                />

                <div className="min-w-0 flex-1">
                  {/* Primera línea: Caravana, Sexo enmarcado, Edad completa en negrita + Estado alineado a la derecha */}
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center flex-wrap gap-x-1.5 gap-y-1 min-w-0">
                      <span className="font-data text-[15px] sm:text-[16px] font-bold text-[#0F172A] leading-tight shrink-0">
                        #{animal.caravana}
                      </span>

                      <span
                        className={`inline-flex items-center gap-0.5 h-[22px] px-1.5 rounded-md border text-[11px] font-semibold leading-none whitespace-nowrap shrink-0 ${SEXO_BADGE_CLASSES[animal.sexo]}`}
                      >
                        <SexoIcon className="w-3 h-3 shrink-0 stroke-[2.3]" />
                        {animal.sexo}
                      </span>

                      <span className="text-[12px] font-bold text-[#334155] leading-none whitespace-nowrap tabular-nums">
                        {formatAgeFull(animal.fechaNacimiento)}
                      </span>

                      {animal._pending && (
                        <span className="text-[10.5px] font-semibold text-[#C26A0A] whitespace-nowrap leading-none">
                          Pendiente
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-[12px] sm:text-[12.5px] font-bold leading-none whitespace-nowrap shrink-0 text-right ${ESTADO_TEXT_CLASSES[animal.estado]}`}
                    >
                      {animal.estado}
                    </span>
                  </div>

                  {/* Segunda línea: Observación en rojo y negrita ocupando todo el ancho únicamente si existe */}
                  {lastObs && (
                    <div className="mt-1 text-[12px] font-bold text-[#DC2626] truncate leading-snug">
                      {lastObs.texto}
                    </div>
                  )}
                </div>

                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
