// Módulo Registros: historial unificado limpio con botones Ordenar/Filtros colapsados inicialmente y ordenamiento real por fecha

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Check,
  ChevronRight,
  Edit3,
  Filter,
  Mars,
  Venus,
} from 'lucide-react';
import type {
  DerivedGanaderiaView,
  EstadoGanado,
  Movimiento,
  Observacion,
  Pesaje,
  RegistrosFilters,
  RegistroUnificado,
  Sexo,
  TipoRegistro,
} from '../types/domain';
import { DEFAULT_REGISTROS_FILTERS, TODOS_LOS_ESTADOS } from '../types/domain';
import { CustomSelect, type CustomSelectOption } from '../components/CustomSelect';
import {
  getInputBorderClass,
  IconBox,
  ModalShell,
  UI_BTN_DANGER_SOFT,
  UI_BTN_PRIMARY,
  UI_BTN_SECONDARY,
  UI_CARD,
  UI_DIVIDER_LIST,
  UI_INPUT_BASE,
  UI_LABEL,
} from '../components/ui';
import { VoiceTextField } from '../components/VoiceTextField';
import {
  updateMovimientoLocally,
  updateObservacionLocally,
  updatePesajeLocally,
} from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { buildRegistrosUnificados } from '../services/localRepository';
import { formatDateDisplay, isValidYmd } from '../utils/dates';
import { formatInteger, parseSpanishNumber } from '../utils/format';
import {
  getEstadoSelectOption,
  getTipoRegistroStyle,
  SEXO_FILTER_OPTIONS,
} from '../utils/theme';

const SEXO_BADGE_CLASSES: Record<Sexo, string> = {
  Macho: 'text-[#2563EB] bg-[#E4EDFF] border-[#B0C8F5]',
  Hembra: 'text-[#BE185D] bg-[#FCE7F1] border-[#EFB4CF]',
};

function formatRegistroConcepto(rec: RegistroUnificado): string {
  switch (rec.tipo) {
    case 'Existente':
      return 'Ganado existente';
    case 'Nacimiento':
      return 'Nacimiento';
    case 'Compra':
      return 'Compra';
    case 'Pesaje':
      return rec.detalle ? `Pesaje — ${rec.detalle}` : 'Pesaje';
    case 'Observación':
      return rec.observacion?.trim() || 'Observación';
    case 'Venta':
      return rec.detalle && rec.detalle !== 'Vendido' ? `Venta — ${rec.detalle}` : 'Venta';
    case 'Muerte':
      return rec.detalle && rec.detalle !== 'Muerto' ? `Muerte — ${rec.detalle}` : 'Muerte';
    case 'Cambio de estado':
      return rec.detalle ? `Cambio de estado — ${rec.detalle}` : 'Cambio de estado';
    default:
      return rec.detalle || rec.tipo;
  }
}

const TIPOS_REGISTRO: readonly TipoRegistro[] = [
  'Nacimiento',
  'Compra',
  'Existente',
  'Pesaje',
  'Observación',
  'Venta',
  'Muerte',
  'Cambio de estado',
] as const;

const TIPO_REGISTRO_OPTIONS: readonly CustomSelectOption<'todos' | TipoRegistro>[] = [
  { value: 'todos', label: 'Todos los tipos' },
  ...TIPOS_REGISTRO.map((t) => {
    const st = getTipoRegistroStyle(t);
    return {
      value: t,
      label: t,
      icon: st.Icon,
      iconClassName: st.textClass,
    };
  }),
];

const ESTADO_ANIMAL_OPTIONS: readonly CustomSelectOption<'todos' | EstadoGanado>[] = [
  { value: 'todos', label: 'Todos' },
  ...TODOS_LOS_ESTADOS.map((st) => getEstadoSelectOption(st)),
];

type SortOrder = 'recientes' | 'antiguos';

interface RegistrosViewProps {
  view: DerivedGanaderiaView | undefined;
  isLoading: boolean;
  filters: RegistrosFilters;
  onChangeFilters: (next: RegistrosFilters) => void;
  onSelectAnimal: (animalId: string) => void;
}

export const RegistrosView: React.FC<RegistrosViewProps> = ({
  view,
  isLoading,
  filters,
  onChangeFilters,
  onSelectAnimal,
}) => {
  // Al entrar al módulo siempre inicia en "Más recientes primero" sin recordar selecciones previas
  const [sortOrder, setSortOrder] = useState<SortOrder>('recientes');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const [draftFilters, setDraftFilters] = useState<RegistrosFilters>(filters);

  // Edición rápida de pesaje / observación / movimiento
  const [editPesaje, setEditPesaje] = useState<{ item: Pesaje; caravana: string } | null>(null);
  const [editObs, setEditObs] = useState<{ item: Observacion; caravana: string } | null>(null);
  const [editMov, setEditMov] = useState<{ item: Movimiento; caravana: string } | null>(null);

  const [editFecha, setEditFecha] = useState('');
  const [editPesoStr, setEditPesoStr] = useState('');
  const [editText, setEditText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  useBodyScrollLock(showFiltersModal || Boolean(editPesaje || editObs || editMov));

  // Cerrar menú flotante Ordenar al pulsar fuera o presionar Escape
  useEffect(() => {
    if (!showSortMenu) return;

    const handlePointerOutside = (e: MouseEvent | TouchEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setShowSortMenu(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSortMenu(false);
      }
    };

    document.addEventListener('mousedown', handlePointerOutside);
    document.addEventListener('touchstart', handlePointerOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerOutside);
      document.removeEventListener('touchstart', handlePointerOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSortMenu]);

  const openFiltersModal = () => {
    setShowSortMenu(false);
    setDraftFilters(filters);
    setShowFiltersModal(true);
  };

  const handleApplyFilters = () => {
    onChangeFilters(draftFilters);
    setShowFiltersModal(false);
  };

  const handleClearDraftFilters = () => {
    setDraftFilters(DEFAULT_REGISTROS_FILTERS);
  };

  const allRegistros = useMemo(() => {
    if (!view) return [];
    return buildRegistrosUnificados(view);
  }, [view]);

  const filtered = useMemo(() => {
    const qCaravana = filters.caravana.trim().toLowerCase();
    return allRegistros.filter((r) => {
      if (filters.fechaDesde && r.fecha < filters.fechaDesde) return false;
      if (filters.fechaHasta && r.fecha > filters.fechaHasta) return false;
      if (filters.tipo !== 'todos' && r.tipo !== filters.tipo) return false;
      if (qCaravana && !r.caravana.toLowerCase().includes(qCaravana)) return false;
      if (filters.sexo !== 'todos' && r.sexo !== filters.sexo) return false;
      if (filters.estado !== 'todos' && r.estadoAnimal !== filters.estado) return false;
      if (filters.soloConObservaciones && !r.observacion.trim()) return false;
      return true;
    });
  }, [allRegistros, filters]);

  // Ordenamiento real por fecha (YYYY-MM-DD) y desempate por marca temporal de creación/actualización
  const sortedFiltered = useMemo(() => {
    const list = [...filtered];
    const dir = sortOrder === 'recientes' ? -1 : 1;

    return list.sort((a, b) => {
      const dateCmp = (a.fecha || '').localeCompare(b.fecha || '');
      if (dateCmp !== 0) return dateCmp * dir;

      const tsCmp = (a.timestamp || '').localeCompare(b.timestamp || '');
      if (tsCmp !== 0) return tsCmp * dir;

      return a.id.localeCompare(b.id) * dir;
    });
  }, [filtered, sortOrder]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.fechaDesde) n++;
    if (filters.fechaHasta) n++;
    if (filters.tipo !== 'todos') n++;
    if (filters.caravana.trim()) n++;
    if (filters.sexo !== 'todos') n++;
    if (filters.estado !== 'todos') n++;
    if (filters.soloConObservaciones) n++;
    return n;
  }, [filters]);

  const openQuickEdit = (rec: RegistroUnificado) => {
    if (!view || rec.projected) return;
    setEditError(null);
    if (rec.sourceTable === 'Pesajes') {
      const p = view.pesajes.find((x) => x.id === rec.sourceId);
      if (!p) return;
      setEditObs(null);
      setEditMov(null);
      setEditPesaje({ item: p, caravana: rec.caravana });
      setEditFecha(p.fecha);
      setEditPesoStr(String(p.peso).replace('.', ','));
      setEditText(p.observacion);
    } else if (rec.sourceTable === 'Observaciones') {
      const o = view.observaciones.find((x) => x.id === rec.sourceId);
      if (!o) return;
      setEditPesaje(null);
      setEditMov(null);
      setEditObs({ item: o, caravana: rec.caravana });
      setEditFecha(o.fecha);
      setEditText(o.texto);
    } else if (rec.sourceTable === 'Movimientos') {
      const m = view.movimientos.find((x) => x.id === rec.sourceId);
      if (!m) return;
      setEditPesaje(null);
      setEditObs(null);
      setEditMov({ item: m, caravana: rec.caravana });
      setEditFecha(m.fecha);
      setEditText(m.observacion);
    }
  };

  const closeQuickEdit = () => {
    setEditPesaje(null);
    setEditObs(null);
    setEditMov(null);
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    if (!editFecha || !isValidYmd(editFecha)) {
      setEditError('Fecha inválida.');
      return;
    }

    if (editPesaje) {
      const peso = parseSpanishNumber(editPesoStr);
      if (peso === null || peso <= 0) {
        setEditError('Ingrese un peso mayor a 0 kg.');
        return;
      }
      await updatePesajeLocally({
        pesaje: editPesaje.item,
        caravana: editPesaje.caravana,
        fecha: editFecha,
        peso,
        observacion: editText,
      });
      closeQuickEdit();
    } else if (editObs) {
      if (!editText.trim()) {
        setEditError('El texto de la observación es obligatorio.');
        return;
      }
      await updateObservacionLocally({
        observacion: editObs.item,
        caravana: editObs.caravana,
        fecha: editFecha,
        texto: editText,
      });
      closeQuickEdit();
    } else if (editMov) {
      await updateMovimientoLocally({
        movimiento: editMov.item,
        caravana: editMov.caravana,
        fecha: editFecha,
        observacion: editText,
      });
      closeQuickEdit();
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Conteo de registros + barra Ordenar (menú flotante) y Filtros en una misma línea */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-[#64748B] tabular-nums px-0.5">
          {formatInteger(sortedFiltered.length)}{' '}
          {sortedFiltered.length === 1 ? 'registro encontrado' : 'registros encontrados'}
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <div ref={sortMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowSortMenu((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={showSortMenu}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                showSortMenu || sortOrder === 'antiguos'
                  ? 'border-[1.5px] border-[#166534] bg-[#D2EBD8] text-[#14532D]'
                  : 'border border-[#E4E7EC] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
              }`}
            >
              <ArrowDownUp className="w-4 h-4 shrink-0" />
              Ordenar
            </button>

            {/* Menú flotante superpuesto sin desplazar el listado */}
            {showSortMenu && (
              <div
                role="menu"
                aria-label="Ordenar registros"
                className="absolute left-0 top-full mt-1.5 z-40 w-[232px] max-w-[calc(100vw-28px)] bg-white border-[1.5px] border-[#166534] rounded-xl shadow-[0_12px_30px_-6px_rgba(15,23,42,0.18),0_4px_12px_-4px_rgba(15,23,42,0.08)] overflow-hidden divide-y divide-[#E4E7EC]"
              >
                {(
                  [
                    {
                      id: 'recientes',
                      label: 'Más recientes primero',
                      Icon: ArrowDownWideNarrow,
                    },
                    {
                      id: 'antiguos',
                      label: 'Más antiguos primero',
                      Icon: ArrowUpNarrowWide,
                    },
                  ] as const
                ).map((opt) => {
                  const selected = sortOrder === opt.id;
                  const OptIcon = opt.Icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        setSortOrder(opt.id);
                        setShowSortMenu(false);
                      }}
                      className={`w-full min-h-[44px] px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-[#B9DFC3] text-[#14532D] font-semibold'
                          : 'bg-white text-[#1E293B] font-medium hover:bg-[#F4FBF6]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <OptIcon
                          className={`w-4 h-4 shrink-0 ${
                            selected ? 'text-[#14532D]' : 'text-[#64748B]'
                          }`}
                        />
                        <span className="text-[13px] whitespace-nowrap">{opt.label}</span>
                      </span>
                      {selected && (
                        <Check className="w-4 h-4 text-[#14532D] shrink-0 stroke-[2.6]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={openFiltersModal}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              activeFilterCount > 0
                ? 'border-[1.5px] border-[#166534] bg-[#D2EBD8] text-[#14532D]'
                : 'border border-[#E4E7EC] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
            }`}
          >
            <Filter className="w-4 h-4 shrink-0" />
            Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>
      </div>

      {/* Modal compacto de filtros en cuadrícula de dos columnas también en móvil */}
      <ModalShell
        open={showFiltersModal}
        title="Filtrar registros"
        icon={Filter}
        iconTone="green"
        maxWidthClass="sm:max-w-md"
        compact
        onClose={() => setShowFiltersModal(false)}
      >
        <div className="p-3 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2">
          {/* Fila 1: Desde y Hasta (siempre 2 columnas) */}
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">Desde</label>
              <input
                type="date"
                value={draftFilters.fechaDesde}
                onChange={(e) =>
                  setDraftFilters((prev) => ({ ...prev, fechaDesde: e.target.value }))
                }
                className={`w-full min-w-0 h-[38px] px-2 text-xs font-data rounded-xl border focus:outline-none focus:border-[#1F7A38] ${getInputBorderClass(
                  { isHighlighted: Boolean(draftFilters.fechaDesde) }
                )}`}
              />
            </div>

            <div className="min-w-0">
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">Hasta</label>
              <input
                type="date"
                value={draftFilters.fechaHasta}
                onChange={(e) =>
                  setDraftFilters((prev) => ({ ...prev, fechaHasta: e.target.value }))
                }
                className={`w-full min-w-0 h-[38px] px-2 text-xs font-data rounded-xl border focus:outline-none focus:border-[#1F7A38] ${getInputBorderClass(
                  { isHighlighted: Boolean(draftFilters.fechaHasta) }
                )}`}
              />
            </div>
          </div>

          {/* Fila 2: Tipo de registro (ancho completo) */}
          <div>
            <label className="block text-[12px] font-semibold text-[#334155] mb-1">
              Tipo de registro
            </label>
            <CustomSelect
              value={draftFilters.tipo}
              onChange={(next) => setDraftFilters((prev) => ({ ...prev, tipo: next }))}
              options={TIPO_REGISTRO_OPTIONS}
              ariaLabel="Tipo de registro"
              compact
              isHighlighted={draftFilters.tipo !== 'todos'}
              minMenuWidth={220}
            />
          </div>

          {/* Fila 3: Caravana (ancho completo) */}
          <div>
            <label className="block text-[12px] font-semibold text-[#334155] mb-1">Caravana</label>
            <input
              type="text"
              value={draftFilters.caravana}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, caravana: e.target.value }))
              }
              placeholder="Ej. 125"
              className={`w-full h-[38px] px-2.5 text-xs font-data rounded-xl border placeholder:text-[#94A3B8] focus:outline-none focus:border-[#166534] ${getInputBorderClass(
                { isHighlighted: Boolean(draftFilters.caravana.trim()) }
              )}`}
            />
          </div>

          {/* Fila 4: Sexo y Estado animal (siempre 2 columnas) */}
          <div className="grid grid-cols-2 gap-2">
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
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Estado animal
              </label>
              <CustomSelect
                value={draftFilters.estado}
                onChange={(next) => setDraftFilters((prev) => ({ ...prev, estado: next }))}
                options={ESTADO_ANIMAL_OPTIONS}
                ariaLabel="Estado animal"
                compact
                isHighlighted={draftFilters.estado !== 'todos'}
                preserveSelectedColor={draftFilters.estado !== 'todos'}
                minMenuWidth={172}
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E293B] cursor-pointer select-none min-h-[28px] pt-0.5">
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
            Solo registros con observaciones
          </label>
        </div>

        {/* Fila 5: Limpiar filtros y Aplicar filtros */}
        <div className="shrink-0 px-3 py-2.5 bg-white border-t border-[#EDF0F4] pb-safe grid grid-cols-2 gap-2">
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

      {/* Listado compacto ordenado correctamente */}
      {isLoading && !view ? (
        <div className={`${UI_CARD} ${UI_DIVIDER_LIST}`}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[64px] px-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EDF0F4] animate-pulse" />
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-40 rounded bg-[#EDF0F4] animate-pulse" />
                <div className="h-3 w-52 rounded bg-[#EDF0F4] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : sortedFiltered.length === 0 ? (
        <div className={`${UI_CARD} px-4 py-10 text-center text-sm font-medium text-[#64748B]`}>
          No hay registros que coincidan con los filtros seleccionados.
        </div>
      ) : (
        <div className={`${UI_CARD} divide-y divide-[#E4E7EC]`}>
          {sortedFiltered.map((rec, idx) => {
            const typeStyle = getTipoRegistroStyle(rec.tipo);
            const SexoIcon = rec.sexo === 'Macho' ? Mars : rec.sexo === 'Hembra' ? Venus : null;
            const concepto = formatRegistroConcepto(rec);
            const isObservacion = rec.tipo === 'Observación';
            const extraObservacion = !isObservacion && rec.observacion ? rec.observacion : '';
            const conceptoColorClass = isObservacion ? 'text-[#DC2626]' : typeStyle.textClass;
            const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F8F9]';

            return (
              <div
                key={rec.id}
                className={`px-2.5 sm:px-3.5 py-2.5 flex items-start justify-between gap-1 sm:gap-2 ${rowBg} hover:bg-[#EDF8F0]/55 transition-colors`}
              >
                <button
                  type="button"
                  onClick={() => onSelectAnimal(rec.animalId)}
                  className="min-w-0 flex-1 text-left flex items-start gap-2 sm:gap-3"
                >
                  <IconBox
                    icon={typeStyle.Icon}
                    tone={typeStyle.tone}
                    size="sm"
                    className="mt-0.5"
                  />

                  <div className="min-w-0 flex-1">
                    {/* Primera línea: Caravana en negrita, Sexo enmarcado, Fecha alineada a la derecha */}
                    <div className="flex items-start justify-between gap-1.5 min-w-0">
                      <div className="flex items-center flex-wrap gap-x-1.5 gap-y-1 min-w-0">
                        <span className="font-data text-[15px] font-bold text-[#0F172A] leading-tight shrink-0">
                          #{rec.caravana}
                        </span>

                        {rec.sexo && SexoIcon && (
                          <span
                            className={`inline-flex items-center gap-0.5 h-[22px] px-1.5 rounded-md border text-[11px] font-semibold leading-none whitespace-nowrap shrink-0 ${SEXO_BADGE_CLASSES[rec.sexo]}`}
                          >
                            <SexoIcon className="w-3 h-3 shrink-0 stroke-[2.3]" />
                            {rec.sexo}
                          </span>
                        )}

                        {rec.pending && (
                          <span className="text-[10.5px] font-semibold text-[#C26A0A] whitespace-nowrap shrink-0 leading-none">
                            Pendiente
                          </span>
                        )}
                      </div>

                      <span className="font-data text-[11px] sm:text-[12px] font-semibold text-[#64748B] whitespace-nowrap shrink-0 tabular-nums text-right leading-[22px]">
                        {formatDateDisplay(rec.fecha)}
                      </span>
                    </div>

                    {/* Segunda línea: Exclusivamente concepto o contenido completo del registro en negrita y color */}
                    <div
                      className={`mt-1 text-[12.5px] font-bold leading-snug whitespace-pre-wrap break-words ${conceptoColorClass}`}
                    >
                      {concepto}
                    </div>

                    {extraObservacion && (
                      <div className="mt-1 text-[12.5px] font-bold text-[#DC2626] leading-snug whitespace-pre-wrap break-words">
                        {extraObservacion}
                      </div>
                    )}
                  </div>
                </button>

                <div className="flex items-start gap-0 sm:gap-0.5 shrink-0 -mt-0.5">
                  {!rec.projected && (
                    <button
                      type="button"
                      onClick={() => openQuickEdit(rec)}
                      className="min-h-[34px] min-w-[30px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-[#EDF8F0] hover:text-[#1F7A38] transition-colors"
                      aria-label="Editar registro"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectAnimal(rec.animalId)}
                    className="min-h-[34px] min-w-[26px] sm:min-h-[36px] sm:min-w-[34px] flex items-center justify-center rounded-xl text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#475569] transition-colors"
                    aria-label="Abrir ficha"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal edición rápida */}
      <ModalShell
        open={Boolean(editPesaje || editObs || editMov)}
        title={
          editPesaje
            ? `Editar pesaje #${editPesaje.caravana}`
            : editObs
              ? `Editar observación #${editObs.caravana}`
              : `Editar movimiento #${editMov?.caravana}`
        }
        icon={Edit3}
        iconTone="green"
        maxWidthClass="sm:max-w-md"
        onClose={closeQuickEdit}
      >
        <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3.5">
            {editError && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#C81E1E]">
                {editError}
              </div>
            )}

            <div>
              <label className={UI_LABEL}>
                Fecha <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="date"
                value={editFecha}
                onChange={(e) => setEditFecha(e.target.value)}
                className={`${UI_INPUT_BASE} font-data border-[#D7DCE3]`}
              />
            </div>

            {editPesaje && (
              <div>
                <label className={UI_LABEL}>
                  Peso (kg) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editPesoStr}
                  onChange={(e) => setEditPesoStr(e.target.value)}
                  className={`${UI_INPUT_BASE} font-data font-semibold border-[#D7DCE3]`}
                />
              </div>
            )}

            <VoiceTextField
              label={editObs ? 'Texto de la observación' : 'Observación'}
              required={Boolean(editObs)}
              value={editText}
              onChange={setEditText}
              rows={3}
            />
          </div>

          <div className="shrink-0 px-4 py-3.5 bg-white border-t border-[#EDF0F4] pb-safe flex justify-end gap-2.5">
            <button type="button" onClick={closeQuickEdit} className={UI_BTN_SECONDARY}>
              Cancelar
            </button>
            <button type="submit" className={UI_BTN_PRIMARY}>
              Guardar cambios
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
