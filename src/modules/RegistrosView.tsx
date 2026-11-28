// Módulo Registros: historial unificado compacto con diferenciación visual por tipo e iconos, filtros en modal

import React, { useMemo, useState } from 'react';
import { ChevronRight, ClipboardList, Edit3, Filter, X } from 'lucide-react';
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
import { VoiceTextField } from '../components/VoiceTextField';
import {
  updateMovimientoLocally,
  updateObservacionLocally,
  updatePesajeLocally,
} from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { buildRegistrosUnificados } from '../services/localRepository';
import { formatDateDisplay, isValidYmd } from '../utils/dates';
import { compareCaravanas, formatInteger, parseSpanishNumber } from '../utils/format';
import { getTipoRegistroStyle } from '../utils/theme';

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
  const [showFiltersModal, setShowFiltersModal] = useState(false);

  // Edición rápida de pesaje / observación / movimiento
  const [editPesaje, setEditPesaje] = useState<{ item: Pesaje; caravana: string } | null>(null);
  const [editObs, setEditObs] = useState<{ item: Observacion; caravana: string } | null>(null);
  const [editMov, setEditMov] = useState<{ item: Movimiento; caravana: string } | null>(null);

  const [editFecha, setEditFecha] = useState('');
  const [editPesoStr, setEditPesoStr] = useState('');
  const [editText, setEditText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  useBodyScrollLock(showFiltersModal || Boolean(editPesaje || editObs || editMov));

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

  const sortedFiltered = useMemo(() => {
    const list = [...filtered];
    const sortBy = filters.sortBy || 'recientes';

    if (sortBy === 'recientes') {
      return list.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));
    }
    if (sortBy === 'antiguos') {
      return list.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
    }
    if (sortBy === 'caravana_asc' || sortBy === 'caravana_desc') {
      return list.sort((a, b) => {
        const cmpCaravana = compareCaravanas(a.caravana, b.caravana);
        if (cmpCaravana !== 0) {
          return sortBy === 'caravana_asc' ? cmpCaravana : -cmpCaravana;
        }
        return b.fecha.localeCompare(a.fecha);
      });
    }
    return list;
  }, [filtered, filters.sortBy]);

  return (
    <div className="space-y-3">
      {/* Encabezado de sección con orden y filtros */}
      <div className="rounded-lg border-[1.5px] border-[#BDD0C4] bg-[#E6F1EA] px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardList className="w-5 h-5 text-[#194534] shrink-0" />
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#194534] leading-tight">Registros</h1>
            <p className="text-xs font-semibold text-[#3D4C44] tabular-nums">
              {formatInteger(sortedFiltered.length)}{' '}
              {sortedFiltered.length === 1 ? 'registro encontrado' : 'registros encontrados'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-bold text-[#1E2B24] whitespace-nowrap">Ordenar:</label>
            <select
              value={filters.sortBy || 'recientes'}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  sortBy: e.target.value as RegistrosFilters['sortBy'],
                })
              }
              className="min-h-[38px] px-2.5 py-1 text-xs font-bold text-[#194534] bg-white border border-[#9AB5A4] rounded-md focus:outline-none focus:border-[#194534]"
            >
              <option value="recientes">Más recientes primero</option>
              <option value="antiguos">Más antiguos primero</option>
              <option value="caravana_asc">Caravana (menor a mayor)</option>
              <option value="caravana_desc">Caravana (mayor a menor)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowFiltersModal(true)}
            className={`min-h-[38px] px-3.5 py-1 rounded-md border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeFilterCount > 0
                ? 'border-[#194534] bg-[#194534] text-white'
                : 'border-[#9AB5A4] bg-white text-[#194534] hover:bg-[#F4F7F5]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>
      </div>

      {/* Modal de filtros adaptado a celulares */}
      {showFiltersModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
          onClick={() => setShowFiltersModal(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white rounded-t-xl sm:rounded-lg border border-[#BDD0C4] max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-4 py-3 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#194534] inline-flex items-center gap-2">
                <Filter className="w-4 h-4" />
                Filtrar registros
              </h3>
              <button
                type="button"
                onClick={() => setShowFiltersModal(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#194534] hover:bg-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Desde</label>
                  <input
                    type="date"
                    value={filters.fechaDesde}
                    onChange={(e) => onChangeFilters({ ...filters, fechaDesde: e.target.value })}
                    className={`w-full min-h-[42px] px-3 text-xs font-data font-medium border rounded-md focus:outline-none focus:border-[#194534] ${
                      filters.fechaDesde
                        ? 'border-[#194534] bg-[#E6F1EA]/50 text-[#111815]'
                        : 'border-[#9FB3A6] bg-white text-[#111815]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Hasta</label>
                  <input
                    type="date"
                    value={filters.fechaHasta}
                    onChange={(e) => onChangeFilters({ ...filters, fechaHasta: e.target.value })}
                    className={`w-full min-h-[42px] px-3 text-xs font-data font-medium border rounded-md focus:outline-none focus:border-[#194534] ${
                      filters.fechaHasta
                        ? 'border-[#194534] bg-[#E6F1EA]/50 text-[#111815]'
                        : 'border-[#9FB3A6] bg-white text-[#111815]'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E2B24] mb-1">
                  Tipo de registro
                </label>
                <select
                  value={filters.tipo}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, tipo: e.target.value as 'todos' | TipoRegistro })
                  }
                  className={`w-full min-h-[42px] px-3 text-xs font-semibold border rounded-md focus:outline-none focus:border-[#194534] ${
                    filters.tipo !== 'todos'
                      ? 'border-[#194534] bg-[#E6F1EA]/50 text-[#194534]'
                      : 'border-[#9FB3A6] bg-white text-[#111815]'
                  }`}
                >
                  <option value="todos">Todos los tipos</option>
                  {TIPOS_REGISTRO.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Caravana</label>
                <input
                  type="text"
                  value={filters.caravana}
                  onChange={(e) => onChangeFilters({ ...filters, caravana: e.target.value })}
                  placeholder="Ej. 125"
                  className={`w-full min-h-[42px] px-3 text-xs font-data font-medium border rounded-md focus:outline-none focus:border-[#194534] ${
                    filters.caravana.trim()
                      ? 'border-[#194534] bg-[#E6F1EA]/50 text-[#111815]'
                      : 'border-[#9FB3A6] bg-white text-[#111815]'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Sexo</label>
                  <select
                    value={filters.sexo}
                    onChange={(e) =>
                      onChangeFilters({ ...filters, sexo: e.target.value as 'todos' | Sexo })
                    }
                    className={`w-full min-h-[42px] px-3 text-xs font-semibold border rounded-md focus:outline-none focus:border-[#194534] ${
                      filters.sexo !== 'todos'
                        ? 'border-[#194534] bg-[#E6F1EA]/50 text-[#194534]'
                        : 'border-[#9FB3A6] bg-white text-[#111815]'
                    }`}
                  >
                    <option value="todos">Todos</option>
                    <option value="Macho">Macho</option>
                    <option value="Hembra">Hembra</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E2B24] mb-1">
                    Estado animal
                  </label>
                  <select
                    value={filters.estado}
                    onChange={(e) =>
                      onChangeFilters({
                        ...filters,
                        estado: e.target.value as 'todos' | EstadoGanado,
                      })
                    }
                    className={`w-full min-h-[42px] px-3 text-xs font-semibold border rounded-md focus:outline-none focus:border-[#194534] ${
                      filters.estado !== 'todos'
                        ? 'border-[#194534] bg-[#E6F1EA]/50 text-[#194534]'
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
              </div>

              <div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E2B24] cursor-pointer select-none min-h-[40px]">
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
                  Solo registros con observaciones
                </label>
              </div>
            </div>

            <div className="shrink-0 px-4 py-3 bg-[#F4F7F5] border-t border-[#C3D1C7] pb-safe flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onChangeFilters(DEFAULT_REGISTROS_FILTERS)}
                className="min-h-[42px] px-3.5 text-xs font-bold text-[#B91C1C] bg-white border border-[#F2B8B8] rounded-md hover:bg-[#FEF2F2]"
              >
                Limpiar filtros
              </button>

              <button
                type="button"
                onClick={() => setShowFiltersModal(false)}
                className="min-h-[42px] px-5 text-xs font-bold text-white bg-[#194534] hover:bg-[#123326] rounded-md"
              >
                Aplicar filtros
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Listado compacto diferenciado por iconos y colores */}
      {isLoading && !view ? (
        <div className="h-32 rounded-lg bg-[#E6F1EA] animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs font-semibold text-[#3D4C44] border border-[#BDD0C4] rounded-lg bg-white">
          No hay registros que coincidan con los filtros seleccionados.
        </div>
      ) : (
        <div className="border border-[#BDD0C4] rounded-lg bg-white divide-y divide-[#CFDCD3] overflow-hidden">
          {filtered.map((rec) => {
            const typeStyle = getTipoRegistroStyle(rec.tipo);
            const TypeIcon = typeStyle.Icon;

            return (
              <div
                key={rec.id}
                className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-[#E6F1EA]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectAnimal(rec.animalId)}
                  className="min-w-0 flex-1 text-left flex items-start gap-2.5"
                >
                  <span
                    className={`mt-0.5 w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${typeStyle.bgSoftClass} ${typeStyle.borderClass} ${typeStyle.textClass}`}
                  >
                    <TypeIcon className="w-3.5 h-3.5 stroke-[2.25]" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-x-1.5 gap-y-0.5 text-xs flex-wrap">
                      <span className={`font-bold ${typeStyle.textClass}`}>{rec.tipo}</span>
                      <span className="text-[#617268]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-data text-sm font-bold text-[#111815]">
                        #{rec.caravana}
                      </span>
                      <span className="text-[#617268]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-data font-semibold text-[#3D4C44]">
                        {formatDateDisplay(rec.fecha)}
                      </span>
                      {rec.detalle && (
                        <>
                          <span className="text-[#617268]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-[#26332D]">{rec.detalle}</span>
                        </>
                      )}
                      {rec.pending && (
                        <span className="text-[11px] font-bold text-[#A66B20]">· Pendiente</span>
                      )}
                    </div>
                    {rec.observacion && (
                      <div className="text-xs font-semibold text-[#B91C1C] mt-0.5 break-words">
                        {rec.observacion}
                      </div>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {!rec.projected && (
                    <button
                      type="button"
                      onClick={() => openQuickEdit(rec)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md hover:bg-[#E6F1EA] text-[#194534]"
                      aria-label="Editar registro"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectAnimal(rec.animalId)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md hover:bg-[#E6F1EA] text-[#3D4C44]"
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
      {(editPesaje || editObs || editMov) && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
          onClick={closeQuickEdit}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-xl sm:rounded-lg border border-[#BDD0C4] max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-4 py-3 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#194534]">
                {editPesaje
                  ? `Editar pesaje #${editPesaje.caravana}`
                  : editObs
                    ? `Editar observación #${editObs.caravana}`
                    : `Editar movimiento #${editMov?.caravana}`}
              </h3>
              <button
                type="button"
                onClick={closeQuickEdit}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#194534] hover:bg-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3">
                {editError && (
                  <div className="p-2.5 rounded-md bg-[#FEF2F2] border border-[#F2B8B8] text-xs font-semibold text-[#B91C1C]">
                    {editError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Fecha *</label>
                  <input
                    type="date"
                    value={editFecha}
                    onChange={(e) => setEditFecha(e.target.value)}
                    className="w-full min-h-[42px] px-3 text-sm font-data font-medium border border-[#9FB3A6] rounded-md bg-white text-[#111815] focus:outline-none focus:border-[#194534]"
                  />
                </div>

                {editPesaje && (
                  <div>
                    <label className="block text-xs font-semibold text-[#1E2B24] mb-1">
                      Peso (kg) *
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={editPesoStr}
                      onChange={(e) => setEditPesoStr(e.target.value)}
                      className="w-full min-h-[42px] px-3 text-sm font-data font-medium border border-[#9FB3A6] rounded-md bg-white text-[#111815] focus:outline-none focus:border-[#194534]"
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

              <div className="shrink-0 px-4 py-3 bg-[#F4F7F5] border-t border-[#C3D1C7] pb-safe flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeQuickEdit}
                  className="min-h-[42px] px-4 text-xs font-bold text-[#1E2B24] bg-white border border-[#8FA598] rounded-md hover:bg-[#E6F1EA]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 text-xs font-bold text-white bg-[#194534] hover:bg-[#123326] rounded-md"
                >
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
