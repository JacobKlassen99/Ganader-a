// Ficha individual completa del animal: Información general, Pesajes, Observaciones, Movimientos y Relaciones familiares (al final)

import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ChevronRight,
  Edit3,
  GitFork,
  MessageSquare,
  Pencil,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import type {
  DerivedGanaderiaView,
  Ganado,
  LinksDetails,
  Movimiento,
  Observacion,
  Pesaje,
} from '../types/domain';
import { BovineIcon } from '../components/BovineIcon';
import { ConfirmModal } from '../components/ConfirmModal';
import {
  IconBox,
  UI_BTN_DANGER_SOFT,
  UI_BTN_PRIMARY,
  UI_BTN_SECONDARY,
  UI_CARD,
  UI_DIVIDER_LIST,
  UI_INPUT_BASE,
  UI_LABEL,
} from '../components/ui';
import { VoiceTextField } from '../components/VoiceTextField';
import { WeightChart } from '../components/WeightChart';
import {
  deleteObservacionLocally,
  deletePesajeLocally,
  updateMovimientoLocally,
} from '../hooks/useGanaderiaData';
import { syncEngine } from '../services/syncEngine';
import { formatAge, formatDateDisplay, isValidYmd } from '../utils/dates';
import {
  formatDailyGain,
  formatInteger,
  formatSignedWeight,
  formatWeight,
} from '../utils/format';
import { getFamilyRelations } from '../utils/lineage';
import { getEstadoStyle, getSexoStyle, getTipoRegistroStyle } from '../utils/theme';
import { computeWeightSummary } from '../utils/weightStats';
import { AnimalFormModal } from './AnimalFormModal';
import { AnimalObservationModal } from './AnimalObservationModal';
import { AnimalStatusModal } from './AnimalStatusModal';
import { AnimalWeighingModal } from './AnimalWeighingModal';

interface AnimalDetailViewProps {
  animalId: string;
  view: DerivedGanaderiaView;
  onBack: () => void;
  onSelectAnimal: (animalId: string) => void;
}

export const AnimalDetailView: React.FC<AnimalDetailViewProps> = ({
  animalId,
  view,
  onBack,
  onSelectAnimal,
}) => {
  const animal = useMemo(
    () => view.ganado.find((a) => a.id === animalId && !a.eliminado) ?? null,
    [view.ganado, animalId]
  );

  const [showEditModal, setShowEditModal] = useState(false);

  const [weighingModalOpen, setWeighingModalOpen] = useState(false);
  const [selectedPesajeForEdit, setSelectedPesajeForEdit] = useState<Pesaje | null>(null);
  const [deletePesajeTarget, setDeletePesajeTarget] = useState<Pesaje | null>(null);

  const [observationModalOpen, setObservationModalOpen] = useState(false);
  const [selectedObsForEdit, setSelectedObsForEdit] = useState<Observacion | null>(null);
  const [deleteObsTarget, setDeleteObsTarget] = useState<Observacion | null>(null);

  const [statusModalOpen, setStatusModalOpen] = useState(false);

  const [editingMov, setEditingMov] = useState<Movimiento | null>(null);
  const [movFecha, setMovFecha] = useState('');
  const [movObs, setMovObs] = useState('');
  const [movError, setMovError] = useState<string | null>(null);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [linksRequired, setLinksRequired] = useState<{
    details: LinksDetails;
    message: string;
  } | null>(null);

  const animalPesajes = useMemo(
    () => view.pesajes.filter((p) => p.animalId === animalId && !p.eliminado),
    [view.pesajes, animalId]
  );
  const weightSummary = useMemo(() => computeWeightSummary(animalPesajes), [animalPesajes]);

  const animalObs = useMemo(
    () =>
      view.observaciones
        .filter((o) => o.animalId === animalId && !o.eliminado)
        .sort(
          (a, b) =>
            b.fecha.localeCompare(a.fecha) ||
            (b.actualizado || '').localeCompare(a.actualizado || '')
        ),
    [view.observaciones, animalId]
  );

  const animalMovs = useMemo(
    () =>
      view.movimientos
        .filter((m) => m.animalId === animalId && !m.eliminado)
        .sort(
          (a, b) =>
            b.fecha.localeCompare(a.fecha) ||
            (b.actualizado || '').localeCompare(a.actualizado || '')
        ),
    [view.movimientos, animalId]
  );

  const family = useMemo(
    () => (animal ? getFamilyRelations(animal, view.ganado) : null),
    [animal, view.ganado]
  );

  if (!animal || !family) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={onBack} className={UI_BTN_SECONDARY}>
          <ArrowLeft className="w-4 h-4" />
          Volver
        </button>
        <div className={`${UI_CARD} p-8 text-center text-sm font-medium text-[#64748B]`}>
          No se encontró la ficha solicitada.
        </div>
      </div>
    );
  }

  const sexoStyle = getSexoStyle(animal.sexo);
  const SexoIcon = sexoStyle.Icon;
  const estadoStyle = getEstadoStyle(animal.estado);
  const EstadoIcon = estadoStyle.Icon;

  const diffColor =
    weightSummary.diferenciaKg === null
      ? 'text-[#0F172A]'
      : weightSummary.diferenciaKg > 0
        ? 'text-[#1F7A38]'
        : weightSummary.diferenciaKg < 0
          ? 'text-[#C81E1E]'
          : 'text-[#0F172A]';

  const gainColor =
    weightSummary.gananciaDiariaKg === null
      ? 'text-[#0F172A]'
      : weightSummary.gananciaDiariaKg > 0
        ? 'text-[#1F7A38]'
        : weightSummary.gananciaDiariaKg < 0
          ? 'text-[#C81E1E]'
          : 'text-[#0F172A]';

  const openEditMov = (m: Movimiento) => {
    setEditingMov(m);
    setMovFecha(m.fecha);
    setMovObs(m.observacion);
    setMovError(null);
  };

  const handleMovSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMov) return;
    if (!movFecha || !isValidYmd(movFecha)) {
      setMovError('Fecha inválida.');
      return;
    }
    await updateMovimientoLocally({
      movimiento: editingMov,
      caravana: animal.caravana,
      fecha: movFecha,
      observacion: movObs,
    });
    setEditingMov(null);
  };

  const handleStartDelete = async () => {
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      const res = await syncEngine.deleteAnimalOnline({
        animalId: animal.id,
        ganaderiaId: animal.ganaderiaId,
        baseVersion: animal.version,
      });
      if (res.status === 'deleted') {
        setDeleteConfirmOpen(false);
        onBack();
      } else if (res.status === 'links_required') {
        setDeleteConfirmOpen(false);
        setLinksRequired({ details: res.details, message: res.message });
      } else {
        setDeleteError(res.error.message);
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleConfirmDeleteWithLinks = async () => {
    if (!linksRequired?.details?.token) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      const res = await syncEngine.deleteAnimalOnline({
        animalId: animal.id,
        ganaderiaId: animal.ganaderiaId,
        baseVersion: animal.version,
        confirmLinks: linksRequired.details.token,
      });
      if (res.status === 'deleted') {
        setLinksRequired(null);
        onBack();
      } else {
        setDeleteError(
          res.status === 'error'
            ? res.error.message
            : 'El servidor solicitó una nueva confirmación.'
        );
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  // Requisito 6: Relaciones familiares compactas con filas limpias y sin grandes cajas grises
  const renderFamilyRow = (label: string, rel: Ganado | null, emptyText: string) => {
    if (!rel) {
      return (
        <div className="py-2.5 px-3 flex items-center justify-between text-xs font-medium text-[#64748B]">
          <span>{label}</span>
          <span className="font-semibold text-[#475569]">{emptyText}</span>
        </div>
      );
    }

    const relSexo = getSexoStyle(rel.sexo);
    const relEstado = getEstadoStyle(rel.estado);

    return (
      <button
        type="button"
        onClick={() => onSelectAnimal(rel.id)}
        className="w-full py-2.5 px-3 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <BovineIcon
            sexo={rel.sexo}
            estado={rel.estado}
            fechaNacimiento={rel.fechaNacimiento}
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <span className="font-data">#{rel.caravana}</span>
              <span className={relSexo.textClass}>· {rel.sexo}</span>
            </div>
            <div className="text-[11px] font-semibold text-[#64748B] truncate">
              <span className={relEstado.textClass}>{rel.estado}</span> ·{' '}
              {formatAge(rel.fechaNacimiento)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
          <span>{label}</span>
          <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Barra superior */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 rounded-xl border border-[#E4E7EC] bg-white hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1E293B] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#475569]" />
          Volver
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#1F7A38] hover:bg-[#17602B] text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Edit3 className="w-4 h-4" />
            Editar
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteConfirmOpen(true);
            }}
            className={`${UI_BTN_DANGER_SOFT} min-h-[40px] px-3 text-xs sm:text-sm`}
            aria-label="Eliminar animal"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Eliminar</span>
          </button>
        </div>
      </div>

      {/* 1. INFORMACIÓN GENERAL */}
      <section className={UI_CARD}>
        <div className="p-3.5 sm:p-4 flex items-start gap-3.5">
          <BovineIcon
            sexo={animal.sexo}
            estado={animal.estado}
            fechaNacimiento={animal.fechaNacimiento}
            size="lg"
          />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold font-data text-[#0F172A] leading-none">
                #{animal.caravana}
              </h1>
              {animal._pending && (
                <span className="text-xs font-semibold text-[#C26A0A]">
                  Pendiente de sincronizar
                </span>
              )}
            </div>

            <div className="flex items-center flex-wrap gap-x-4 gap-y-1 pt-0.5">
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-bold ${sexoStyle.textClass}`}
              >
                <SexoIcon className="w-4 h-4 shrink-0 stroke-[2.2]" />
                {animal.sexo}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-bold ${estadoStyle.textClass}`}
              >
                <EstadoIcon className="w-4 h-4 shrink-0 stroke-[2.2]" />
                {animal.estado}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-[#EDF0F4] divide-y sm:divide-y-0 divide-x divide-[#EDF0F4]">
          <div className="px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-[#64748B]">Edad</div>
            <div className="text-xs sm:text-sm font-semibold text-[#0F172A] mt-0.5">
              {formatAge(animal.fechaNacimiento)}
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-[#64748B]">Nacimiento</div>
            <div className="text-xs sm:text-sm font-data font-semibold text-[#0F172A] mt-0.5">
              {formatDateDisplay(animal.fechaNacimiento)}
              {animal.fechaAproximada ? (
                <span className="font-sans text-[11px] font-normal text-[#64748B]"> aprox.</span>
              ) : null}
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-[#64748B]">Procedencia</div>
            <div className="text-xs sm:text-sm font-semibold text-[#0F172A] mt-0.5">
              {animal.procedencia}
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-[#64748B]">Ingreso</div>
            <div className="text-xs sm:text-sm font-data font-semibold text-[#0F172A] mt-0.5">
              {formatDateDisplay(animal.fechaIngreso)}
            </div>
          </div>
        </div>

        {/* Botones de acciones con iconos claros (+ / lápiz) centrados encima del texto, mismo tamaño, sin recorte en 320 px */}
        <div className="p-2.5 sm:p-3 bg-[#F8FAFC] border-t border-[#EDF0F4] grid grid-cols-3 gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSelectedPesajeForEdit(null);
              setWeighingModalOpen(true);
            }}
            className="min-h-[58px] px-1 sm:px-2 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors text-center"
          >
            <span className="inline-flex items-center justify-center gap-0.5" aria-hidden="true">
              <Scale className="w-4 h-4 shrink-0" />
              <Plus className="w-3 h-3 shrink-0 stroke-[2.8]" />
            </span>
            <span className="leading-tight whitespace-nowrap">Pesaje</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedObsForEdit(null);
              setObservationModalOpen(true);
            }}
            className="min-h-[58px] px-1 sm:px-2 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#C81E1E] text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors text-center"
          >
            <span className="inline-flex items-center justify-center gap-0.5" aria-hidden="true">
              <MessageSquare className="w-4 h-4 shrink-0" />
              <Plus className="w-3 h-3 shrink-0 stroke-[2.8]" />
            </span>
            <span className="leading-tight whitespace-nowrap">Observación</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusModalOpen(true)}
            className="min-h-[58px] px-1 sm:px-2 py-2 rounded-xl bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] text-[#7C3AED] text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors text-center"
          >
            <span className="inline-flex items-center justify-center gap-0.5" aria-hidden="true">
              <Activity className="w-4 h-4 shrink-0" />
              <Pencil className="w-3 h-3 shrink-0 stroke-[2.3]" />
            </span>
            <span className="leading-tight whitespace-nowrap">Estado</span>
          </button>
        </div>
      </section>

      {/* Orden estricto: 2. Pesajes -> 3. Observaciones -> 4. Movimientos -> 5. Relaciones familiares */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* COLUMNA 1: 2. PESAJES y 3. OBSERVACIONES */}
        <div className="space-y-4">
          {/* 2. PESAJES */}
          <section className={UI_CARD}>
            <div className="px-4 py-3.5 border-b border-[#EDF0F4] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <IconBox icon={Scale} tone="blue" size="sm" />
                <h2 className="text-[15px] font-bold text-[#0F172A] truncate">
                  Pesajes ({formatInteger(weightSummary.sortedDesc.length)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPesajeForEdit(null);
                  setWeighingModalOpen(true);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#DBEAFE] text-[#2563EB] text-xs font-bold inline-flex items-center gap-1 transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                Agregar
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              {weightSummary.sortedDesc.length === 0 ? (
                <div className="py-6 text-center text-xs font-medium text-[#64748B] bg-[#F8FAFC] rounded-xl border border-[#E4E7EC]">
                  Todavía no hay pesajes registrados para este animal.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#EDF8F0] border border-[#D5EEDB]">
                      <div className="text-[11px] font-medium text-[#1F7A38]">Último</div>
                      <div className="font-data text-sm sm:text-[15px] font-bold text-[#1F7A38] mt-0.5">
                        {formatWeight(weightSummary.ultimo?.peso)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E4E7EC]">
                      <div className="text-[11px] font-medium text-[#64748B]">Anterior</div>
                      <div className="font-data text-sm sm:text-[15px] font-bold text-[#0F172A] mt-0.5">
                        {formatWeight(weightSummary.anterior?.peso)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E4E7EC]">
                      <div className="text-[11px] font-medium text-[#64748B]">Diferencia</div>
                      <div className={`font-data text-sm sm:text-[15px] font-bold mt-0.5 ${diffColor}`}>
                        {formatSignedWeight(weightSummary.diferenciaKg)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E4E7EC]">
                      <div className="text-[11px] font-medium text-[#64748B]">Días</div>
                      <div className="font-data text-sm sm:text-[15px] font-bold text-[#0F172A] mt-0.5">
                        {weightSummary.diasTranscurridos !== null
                          ? formatInteger(weightSummary.diasTranscurridos)
                          : '—'}
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E4E7EC]">
                      <div className="text-[11px] font-medium text-[#64748B]">Gan./día</div>
                      <div className={`font-data text-sm sm:text-[15px] font-bold mt-0.5 ${gainColor}`}>
                        {formatDailyGain(weightSummary.gananciaDiariaKg)}
                      </div>
                    </div>
                  </div>

                  {weightSummary.sortedAsc.length >= 2 && (
                    <WeightChart pesajesAsc={weightSummary.sortedAsc} />
                  )}
                </>
              )}

              {weightSummary.sortedDesc.length > 0 && (
                <div className={`${UI_DIVIDER_LIST} border-t border-[#EDF0F4]`}>
                  {weightSummary.sortedDesc.map((p) => (
                    <div
                      key={p.id}
                      className="py-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                          <span className="font-data text-sm font-bold text-[#0F172A]">
                            {formatWeight(p.peso)}
                          </span>
                          <span className="font-data font-medium text-[#64748B]">
                            {formatDateDisplay(p.fecha)}
                          </span>
                          {p._pending && (
                            <span className="text-[11px] font-semibold text-[#C26A0A]">
                              Pendiente
                            </span>
                          )}
                        </div>
                        {p.observacion && (
                          <div className="text-[#C81E1E] font-medium mt-0.5 break-words">
                            {p.observacion}
                          </div>
                        )}
                      </div>

                      {!p._projected && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPesajeForEdit(p);
                              setWeighingModalOpen(true);
                            }}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-[#EDF8F0] text-[#475569] hover:text-[#1F7A38] transition-colors"
                            aria-label="Editar pesaje"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletePesajeTarget(p)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-[#FEF2F2] text-[#64748B] hover:text-[#C81E1E] transition-colors"
                            aria-label="Eliminar pesaje"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 3. OBSERVACIONES */}
          <section className={UI_CARD}>
            <div className="px-4 py-3.5 border-b border-[#EDF0F4] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <IconBox icon={MessageSquare} tone="red" size="sm" />
                <h2 className="text-[15px] font-bold text-[#0F172A] truncate">
                  Observaciones ({formatInteger(animalObs.length)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedObsForEdit(null);
                  setObservationModalOpen(true);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#C81E1E] text-xs font-bold inline-flex items-center gap-1 transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                Agregar
              </button>
            </div>

            <div className="p-4">
              <div className={UI_DIVIDER_LIST}>
                {animalObs.length === 0 ? (
                  <p className="py-1 text-xs font-medium text-[#64748B]">
                    Sin observaciones registradas.
                  </p>
                ) : (
                  animalObs.map((o) => (
                    <div
                      key={o.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-data text-[11px] font-semibold text-[#64748B]">
                          {formatDateDisplay(o.fecha)}
                          {o._pending && (
                            <span className="ml-2 font-sans text-[#C26A0A]">Pendiente</span>
                          )}
                        </div>
                        <div className="text-[13px] text-[#C81E1E] font-medium mt-0.5 break-words leading-snug">
                          {o.texto}
                        </div>
                      </div>

                      {!o._projected && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedObsForEdit(o);
                              setObservationModalOpen(true);
                            }}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-[#EDF8F0] text-[#475569] hover:text-[#1F7A38] transition-colors"
                            aria-label="Editar observación"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteObsTarget(o)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-[#FEF2F2] text-[#64748B] hover:text-[#C81E1E] transition-colors"
                            aria-label="Eliminar observación"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>

        {/* COLUMNA 2: 4. MOVIMIENTOS y 5. RELACIONES FAMILIARES (AL FINAL) */}
        <div className="space-y-4">
          {/* 4. MOVIMIENTOS */}
          <section className={UI_CARD}>
            <div className="px-4 py-3.5 border-b border-[#EDF0F4] flex items-center gap-2.5">
              <IconBox icon={Activity} tone="violet" size="sm" />
              <h2 className="text-[15px] font-bold text-[#0F172A]">
                Movimientos ({formatInteger(animalMovs.length)})
              </h2>
            </div>

            <div className="p-4 space-y-3.5">
              {editingMov && (
                <form
                  onSubmit={handleMovSubmit}
                  className="p-3.5 rounded-xl border border-[#D5EEDB] bg-[#F4FBF6] space-y-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#1F7A38]">
                      Corregir movimiento ({editingMov.tipo})
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Solo se permite editar la fecha y observación del movimiento.
                    </p>
                  </div>
                  {movError && (
                    <div className="text-xs font-semibold text-[#C81E1E]">{movError}</div>
                  )}
                  <div>
                    <label className={UI_LABEL}>
                      Fecha <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="date"
                      value={movFecha}
                      onChange={(e) => setMovFecha(e.target.value)}
                      className={`${UI_INPUT_BASE} font-data border-[#D7DCE3]`}
                    />
                  </div>
                  <VoiceTextField
                    label="Observación"
                    value={movObs}
                    onChange={setMovObs}
                    rows={2}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingMov(null)}
                      className={`${UI_BTN_SECONDARY} min-h-[40px] text-xs`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className={`${UI_BTN_PRIMARY} min-h-[40px] text-xs`}
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              )}

              <div className={UI_DIVIDER_LIST}>
                {animalMovs.length === 0 ? (
                  <p className="py-1 text-xs font-medium text-[#64748B]">
                    Sin movimientos registrados.
                  </p>
                ) : (
                  animalMovs.map((m) => {
                    const movStyle = getTipoRegistroStyle(
                      m.estadoNuevo === 'Vendido'
                        ? 'Venta'
                        : m.estadoNuevo === 'Muerto'
                          ? 'Muerte'
                          : m.tipo
                    );

                    return (
                      <div
                        key={m.id}
                        className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-2.5 text-xs"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <IconBox
                            icon={movStyle.Icon}
                            tone={movStyle.tone}
                            size="xs"
                            className="mt-0.5"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className={`font-bold text-[13px] ${movStyle.textClass}`}>
                                {m.tipo}
                              </span>
                              <span className="font-data font-medium text-[#64748B] whitespace-nowrap">
                                {formatDateDisplay(m.fecha)}
                              </span>
                            </div>

                            {(m.estadoAnterior || m.estadoNuevo) && (
                              <div className="text-[13px] font-medium text-[#334155] mt-0.5">
                                {m.estadoAnterior
                                  ? `${m.estadoAnterior} → ${m.estadoNuevo}`
                                  : m.estadoNuevo}
                                {m._pending && (
                                  <span className="ml-2 text-[11px] font-semibold text-[#C26A0A]">
                                    Pendiente
                                  </span>
                                )}
                              </div>
                            )}

                            {m.observacion && (
                              <div className="text-[#C81E1E] font-medium mt-0.5 break-words">
                                {m.observacion}
                              </div>
                            )}
                          </div>
                        </div>

                        {!m._projected && (
                          <button
                            type="button"
                            onClick={() => openEditMov(m)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl hover:bg-[#EDF8F0] text-[#475569] hover:text-[#1F7A38] shrink-0 transition-colors"
                            aria-label="Editar movimiento"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          {/* 5. RELACIONES FAMILIARES (siempre al final, con filas compactas y sin cajas grises grandes) */}
          <section className={UI_CARD}>
            <div className="px-4 py-3.5 border-b border-[#EDF0F4] flex items-center gap-2.5">
              <IconBox icon={GitFork} tone="green" size="sm" />
              <h2 className="text-[15px] font-bold text-[#0F172A]">Relaciones familiares</h2>
            </div>

            <div className={UI_DIVIDER_LIST}>
              {renderFamilyRow('Madre', family.madre, 'Desconocida')}
              {renderFamilyRow('Padre', family.padre, 'Sin registrar')}

              <div className="p-3">
                <div className="text-xs font-semibold text-[#64748B] mb-2">
                  Crías ({formatInteger(family.crias.length)})
                </div>
                {family.crias.length === 0 ? (
                  <p className="text-xs font-medium text-[#64748B]">Sin crías registradas.</p>
                ) : (
                  <div className={UI_DIVIDER_LIST}>
                    {family.crias.map((c) => renderFamilyRow('Cría', c, ''))}
                  </div>
                )}
              </div>

              {family.hermanosMadre.length > 0 && (
                <div className="p-3">
                  <div className="text-xs font-semibold text-[#64748B] mb-2">
                    Hermanos por madre ({formatInteger(family.hermanosMadre.length)})
                  </div>
                  <div className={UI_DIVIDER_LIST}>
                    {family.hermanosMadre.map((h) => renderFamilyRow('Hermano/a', h, ''))}
                  </div>
                </div>
              )}

              {family.hermanosPadre.length > 0 && (
                <div className="p-3">
                  <div className="text-xs font-semibold text-[#64748B] mb-2">
                    Hermanos por padre ({formatInteger(family.hermanosPadre.length)})
                  </div>
                  <div className={UI_DIVIDER_LIST}>
                    {family.hermanosPadre.map((h) => renderFamilyRow('Hermano/a', h, ''))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Modales */}
      {showEditModal && (
        <AnimalFormModal
          open={showEditModal}
          ganaderiaId={animal.ganaderiaId}
          herd={view.ganado}
          editingAnimal={animal}
          onClose={() => setShowEditModal(false)}
        />
      )}

      <ConfirmModal
        open={Boolean(deletePesajeTarget)}
        title="Eliminar pesaje"
        variant="danger"
        message={
          deletePesajeTarget
            ? `¿Eliminar el pesaje de ${formatWeight(deletePesajeTarget.peso)} del ${formatDateDisplay(
                deletePesajeTarget.fecha
              )}? Las estadísticas se recalcularán automáticamente.`
            : ''
        }
        confirmLabel="Eliminar"
        onConfirm={async () => {
          if (!deletePesajeTarget) return;
          await deletePesajeLocally(deletePesajeTarget, animal.caravana);
          setDeletePesajeTarget(null);
        }}
        onCancel={() => setDeletePesajeTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteObsTarget)}
        title="Eliminar observación"
        variant="danger"
        message="¿Desea eliminar esta observación del historial del animal?"
        confirmLabel="Eliminar"
        onConfirm={async () => {
          if (!deleteObsTarget) return;
          await deleteObservacionLocally(deleteObsTarget, animal.caravana);
          setDeleteObsTarget(null);
        }}
        onCancel={() => setDeleteObsTarget(null)}
      />

      <ConfirmModal
        open={deleteConfirmOpen}
        title={`Eliminar animal #${animal.caravana}`}
        variant="danger"
        loading={deleteLoading}
        message="Esta acción está pensada únicamente para animales registrados por equivocación y requiere conexión con el servidor. Las crías vinculadas no serán eliminadas."
        details={
          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] text-xs font-semibold text-[#334155] grid grid-cols-2 gap-2">
              <span>Crías vinculadas: {formatInteger(family.crias.length)}</span>
              <span>Pesajes: {formatInteger(animalPesajes.length)}</span>
              <span>Observaciones: {formatInteger(animalObs.length)}</span>
              <span>Movimientos: {formatInteger(animalMovs.length)}</span>
            </div>
            {deleteError && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#C81E1E]">
                {deleteError}
              </div>
            )}
          </div>
        }
        confirmLabel="Continuar eliminación"
        onConfirm={handleStartDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />

      <ConfirmModal
        open={Boolean(linksRequired)}
        title="Confirmar desvinculación y eliminación"
        variant="danger"
        loading={deleteLoading}
        message={
          linksRequired?.message ||
          'El servidor detectó registros vinculados a este animal. Las crías serán desvinculadas (no eliminadas) y los registros propios se marcarán como eliminados.'
        }
        details={
          linksRequired && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#334155] grid grid-cols-2 gap-2">
                <span>
                  Crías:{' '}
                  <strong>
                    {formatInteger(
                      Number(linksRequired.details.crias ?? family.crias.length)
                    )}
                  </strong>
                </span>
                <span>
                  Pesajes:{' '}
                  <strong>
                    {formatInteger(
                      Number(linksRequired.details.pesajes ?? animalPesajes.length)
                    )}
                  </strong>
                </span>
                <span>
                  Observaciones:{' '}
                  <strong>
                    {formatInteger(
                      Number(linksRequired.details.observaciones ?? animalObs.length)
                    )}
                  </strong>
                </span>
                <span>
                  Movimientos:{' '}
                  <strong>
                    {formatInteger(
                      Number(linksRequired.details.movimientos ?? animalMovs.length)
                    )}
                  </strong>
                </span>
              </div>
              {deleteError && (
                <div className="p-2.5 rounded-xl bg-[#FEF2F2] text-xs font-semibold text-[#C81E1E]">
                  {deleteError}
                </div>
              )}
            </div>
          )
        }
        confirmLabel="Confirmar eliminación definitiva"
        onConfirm={handleConfirmDeleteWithLinks}
        onCancel={() => setLinksRequired(null)}
      />

      <AnimalWeighingModal
        open={weighingModalOpen}
        view={view}
        animalId={animal.id}
        caravana={animal.caravana}
        editingPesaje={selectedPesajeForEdit}
        existingPesajes={animalPesajes}
        onClose={() => setWeighingModalOpen(false)}
      />

      <AnimalObservationModal
        open={observationModalOpen}
        animalId={animal.id}
        caravana={animal.caravana}
        ganaderiaId={animal.ganaderiaId}
        editingObs={selectedObsForEdit}
        onClose={() => setObservationModalOpen(false)}
      />

      <AnimalStatusModal
        open={statusModalOpen}
        animal={animal}
        onClose={() => setStatusModalOpen(false)}
      />
    </div>
  );
};
