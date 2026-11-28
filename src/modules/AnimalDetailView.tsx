// Ficha individual completa del animal: Información general, Pesajes, Observaciones, Movimientos y Relaciones familiares (al final)

import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ChevronRight,
  Edit3,
  GitFork,
  Info,
  MessageSquare,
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
import { VoiceTextField } from '../components/VoiceTextField';
import { WeightChart } from '../components/WeightChart';
import {
  deleteObservacionLocally,
  deletePesajeLocally,
  updateMovimientoLocally,
} from '../hooks/useGanaderiaData';
import { syncEngine } from '../services/syncEngine';
import { formatAge, formatDateDisplay, getTodayLaPaz, isValidYmd } from '../utils/dates';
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

  // Estados para modales independientes
  const [weighingModalOpen, setWeighingModalOpen] = useState(false);
  const [selectedPesajeForEdit, setSelectedPesajeForEdit] = useState<Pesaje | null>(null);
  const [deletePesajeTarget, setDeletePesajeTarget] = useState<Pesaje | null>(null);

  const [observationModalOpen, setObservationModalOpen] = useState(false);
  const [selectedObsForEdit, setSelectedObsForEdit] = useState<Observacion | null>(null);
  const [deleteObsTarget, setDeleteObsTarget] = useState<Observacion | null>(null);

  const [statusModalOpen, setStatusModalOpen] = useState(false);

  // Estado edición Movimiento
  const [editingMov, setEditingMov] = useState<Movimiento | null>(null);
  const [movFecha, setMovFecha] = useState('');
  const [movObs, setMovObs] = useState('');
  const [movError, setMovError] = useState<string | null>(null);

  // Estado eliminación animal con LINKS del backend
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
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#194534] hover:underline min-h-[38px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver
        </button>
        <div className="p-6 text-center border border-[#BDD0C4] rounded-lg bg-white text-sm font-semibold text-[#3D4C44]">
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
      ? 'text-[#111815]'
      : weightSummary.diferenciaKg > 0
        ? 'text-[#268344]'
        : weightSummary.diferenciaKg < 0
          ? 'text-[#B91C1C]'
          : 'text-[#111815]';

  const gainColor =
    weightSummary.gananciaDiariaKg === null
      ? 'text-[#111815]'
      : weightSummary.gananciaDiariaKg > 0
        ? 'text-[#268344]'
        : weightSummary.gananciaDiariaKg < 0
          ? 'text-[#B91C1C]'
          : 'text-[#111815]';

  // --- Handlers Pesajes y Observaciones (Modales independientes) ---
  const openNewPesaje = () => {
    setSelectedPesajeForEdit(null);
    setWeighingModalOpen(true);
  };

  const openEditPesaje = (p: Pesaje) => {
    setSelectedPesajeForEdit(p);
    setWeighingModalOpen(true);
  };

  const openNewObs = () => {
    setSelectedObsForEdit(null);
    setObservationModalOpen(true);
  };

  const openEditObs = (o: Observacion) => {
    setSelectedObsForEdit(o);
    setObservationModalOpen(true);
  };

  // --- Handler Edición Movimiento ---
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

  // --- Handler Eliminación definitiva (online + LINKS) ---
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

  const renderRelatedLink = (rel: Ganado) => {
    const relSexo = getSexoStyle(rel.sexo);
    const relEstado = getEstadoStyle(rel.estado);
    return (
      <button
        key={rel.id}
        type="button"
        onClick={() => onSelectAnimal(rel.id)}
        className="w-full min-h-[46px] px-2.5 py-2 rounded-md border border-[#BDD0C4] bg-white hover:border-[#194534] hover:bg-[#E6F1EA]/50 flex items-center justify-between gap-2 text-left transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <BovineIcon
            sexo={rel.sexo}
            estado={rel.estado}
            fechaNacimiento={rel.fechaNacimiento}
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111815] flex items-center gap-1.5">
              <span className="font-data">#{rel.caravana}</span>
              <span className={relSexo.textClass}>· {rel.sexo}</span>
            </div>
            <div className="text-[11px] font-semibold text-[#3D4C44] truncate">
              <span className={relEstado.textClass}>{rel.estado}</span> ·{' '}
              {formatAge(rel.fechaNacimiento)}
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#3D4C44] shrink-0" />
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Barra superior de ficha */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3 rounded-md border border-[#BDD0C4] bg-white hover:bg-[#E6F1EA] inline-flex items-center gap-1.5 text-xs font-bold text-[#194534] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al listado
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-md bg-[#194534] hover:bg-[#123326] text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Editar
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteConfirmOpen(true);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-md border border-[#F2B8B8] bg-[#FEF2F2] hover:bg-[#B91C1C] text-xs font-bold text-[#B91C1C] hover:text-white inline-flex items-center gap-1.5 transition-colors"
            aria-label="Eliminar animal"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Eliminar</span>
          </button>
        </div>
      </div>

      {/* 1. INFORMACIÓN GENERAL */}
      <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#194534] shrink-0" />
            <h2 className="text-sm font-bold text-[#194534]">Información general</h2>
          </div>
          <div className="flex items-center gap-2">
            {animal._pending && (
              <span className="text-xs font-bold text-[#A66B20]">Pendiente de sincronizar</span>
            )}
            <button
              type="button"
              onClick={() => setStatusModalOpen(true)}
              className="min-h-[34px] px-3 py-1 rounded-md bg-[#194534] hover:bg-[#123326] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors"
            >
              <Activity className="w-3.5 h-3.5" />
              Cambiar estado
            </button>
          </div>
        </div>

        <div className="p-3.5 sm:p-4 flex items-start gap-3.5">
          <BovineIcon
            sexo={animal.sexo}
            estado={animal.estado}
            fechaNacimiento={animal.fechaNacimiento}
            size="lg"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold font-data text-[#111815] leading-none">
                #{animal.caravana}
              </h1>
              <span
                className={`inline-flex items-center gap-1 text-sm font-bold ${estadoStyle.textClass}`}
              >
                <EstadoIcon className="w-4 h-4 shrink-0 stroke-[2.25]" />
                {animal.estado}
              </span>
            </div>

            <div className="text-xs sm:text-sm font-semibold text-[#2B3932] flex items-center flex-wrap gap-x-2 gap-y-1">
              <span className={`inline-flex items-center gap-1 font-bold ${sexoStyle.textClass}`}>
                <SexoIcon className="w-3.5 h-3.5 shrink-0 stroke-[2.25]" />
                {animal.sexo}
              </span>
              <span className="text-[#617268]" aria-hidden="true">
                ·
              </span>
              <span>Edad: {formatAge(animal.fechaNacimiento)}</span>
              <span className="text-[#617268]" aria-hidden="true">
                ·
              </span>
              <span>
                Nac.:{' '}
                <span className="font-data text-[#111815]">
                  {formatDateDisplay(animal.fechaNacimiento)}
                </span>
                {animal.fechaAproximada ? ' (aprox.)' : ''}
              </span>
            </div>

            <div className="text-xs font-medium text-[#3D4C44] flex items-center flex-wrap gap-x-2 gap-y-1">
              <span>
                Procedencia: <strong className="text-[#111815]">{animal.procedencia}</strong>
              </span>
              <span className="text-[#617268]" aria-hidden="true">
                ·
              </span>
              <span>
                Ingreso:{' '}
                <strong className="font-data text-[#111815]">
                  {formatDateDisplay(animal.fechaIngreso)}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Layout en 2 columnas en escritorio; en móvil mantiene el orden estricto 2->3->4->5 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* COLUMNA 1: 2. PESAJES y 3. OBSERVACIONES */}
        <div className="space-y-4">
          {/* 2. PESAJES */}
          <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#194534] shrink-0" />
                <h2 className="text-sm font-bold text-[#194534]">
                  Pesajes ({formatInteger(weightSummary.sortedDesc.length)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPesajeForEdit(null);
                  setWeighingModalOpen(true);
                }}
                className="min-h-[36px] px-3 py-1 rounded-md bg-[#194534] hover:bg-[#123326] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                Agregar pesaje
              </button>
            </div>

            <div className="p-3.5 space-y-3">
              {/* Indicadores de peso resaltados con verde positivo / rojo negativo */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                <div className="p-2.5 rounded-md bg-[#E6F1EA] border border-[#9AB5A4]">
                  <div className="text-[11px] font-bold text-[#194534]">Último</div>
                  <div className="font-data text-sm sm:text-base font-bold text-[#194534] mt-0.5">
                    {formatWeight(weightSummary.ultimo?.peso)}
                  </div>
                </div>
                <div className="p-2.5 rounded-md bg-[#F4F7F5] border border-[#C3D1C7]">
                  <div className="text-[11px] font-semibold text-[#3D4C44]">Anterior</div>
                  <div className="font-data text-sm sm:text-base font-bold text-[#111815] mt-0.5">
                    {formatWeight(weightSummary.anterior?.peso)}
                  </div>
                </div>
                <div className="p-2.5 rounded-md bg-[#F4F7F5] border border-[#C3D1C7]">
                  <div className="text-[11px] font-semibold text-[#3D4C44]">Diferencia</div>
                  <div className={`font-data text-sm sm:text-base font-bold mt-0.5 ${diffColor}`}>
                    {formatSignedWeight(weightSummary.diferenciaKg)}
                  </div>
                </div>
                <div className="p-2.5 rounded-md bg-[#F4F7F5] border border-[#C3D1C7]">
                  <div className="text-[11px] font-semibold text-[#3D4C44]">Días</div>
                  <div className="font-data text-sm sm:text-base font-bold text-[#111815] mt-0.5">
                    {weightSummary.diasTranscurridos !== null
                      ? formatInteger(weightSummary.diasTranscurridos)
                      : '—'}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 p-2.5 rounded-md bg-[#F4F7F5] border border-[#C3D1C7]">
                  <div className="text-[11px] font-semibold text-[#3D4C44]">Ganancia/día</div>
                  <div className={`font-data text-sm sm:text-base font-bold mt-0.5 ${gainColor}`}>
                    {formatDailyGain(weightSummary.gananciaDiariaKg)}
                  </div>
                </div>
              </div>

              {/* Gráfico de evolución */}
              {weightSummary.sortedAsc.length >= 2 && (
                <WeightChart pesajesAsc={weightSummary.sortedAsc} />
              )}

              {/* Historial completo de pesajes */}
              <div className="divide-y divide-[#CFDCD3] border-t border-[#C3D1C7]">
                {weightSummary.sortedDesc.length === 0 ? (
                  <p className="py-3 text-xs font-medium text-[#3D4C44]">
                    Sin pesajes registrados.
                  </p>
                ) : (
                  weightSummary.sortedDesc.map((p) => (
                    <div
                      key={p.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-data font-semibold text-[#3D4C44]">
                            {formatDateDisplay(p.fecha)}
                          </span>
                          <span className="font-data text-sm font-bold text-[#111815]">
                            {formatWeight(p.peso)}
                          </span>
                          {p._pending && (
                            <span className="text-[11px] font-bold text-[#A66B20]">Pendiente</span>
                          )}
                        </div>
                        {p.observacion && (
                          <div className="text-[#B91C1C] font-semibold mt-0.5 break-words">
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
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md hover:bg-[#E6F1EA] text-[#194534]"
                            aria-label="Editar pesaje"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletePesajeTarget(p)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md hover:bg-[#FEF2F2] text-[#B91C1C]"
                            aria-label="Eliminar pesaje"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* 3. OBSERVACIONES */}
          <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#B91C1C] shrink-0" />
                <h2 className="text-sm font-bold text-[#194534]">
                  Observaciones ({formatInteger(animalObs.length)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedObsForEdit(null);
                  setObservationModalOpen(true);
                }}
                className="min-h-[36px] px-3.5 py-1 rounded-md bg-[#194534] hover:bg-[#123326] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                Agregar
              </button>
            </div>

            <div className="p-3.5 space-y-3">
              <div className="divide-y divide-[#CFDCD3]">
                {animalObs.length === 0 ? (
                  <p className="py-2 text-xs font-medium text-[#3D4C44]">
                    Sin observaciones registradas.
                  </p>
                ) : (
                  animalObs.map((o) => (
                    <div
                      key={o.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2.5 text-xs"
                    >
                      <span className="font-data font-bold text-[#3D4C44] whitespace-nowrap pt-0.5 shrink-0">
                        {formatDateDisplay(o.fecha)}
                      </span>
                      <div className="flex-1 min-w-0 text-[#B91C1C] font-semibold break-words leading-snug">
                        {o.texto}
                        {o._pending && (
                          <span className="ml-1.5 text-[11px] text-[#A66B20] font-bold">
                            (Pendiente)
                          </span>
                        )}
                      </div>
                      {!o._projected && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedObsForEdit(o);
                              setObservationModalOpen(true);
                            }}
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md hover:bg-[#E6F1EA] text-[#194534]"
                            aria-label="Editar observación"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteObsTarget(o)}
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md hover:bg-[#FEF2F2] text-[#B91C1C]"
                            aria-label="Eliminar observación"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
          <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#194534] shrink-0" />
              <h2 className="text-sm font-bold text-[#194534]">
                Movimientos ({formatInteger(animalMovs.length)})
              </h2>
            </div>

            <div className="p-3.5 space-y-3">
              {editingMov && (
                <form
                  onSubmit={handleMovSubmit}
                  className="p-3 rounded-md border-2 border-[#194534]/40 bg-[#F4F8F5] space-y-2.5"
                >
                  <div className="text-xs font-bold text-[#194534]">
                    Corregir movimiento ({editingMov.tipo})
                  </div>
                  <p className="text-xs font-medium text-[#3D4C44]">
                    Solo se permite editar la fecha y observación del movimiento.
                  </p>
                  {movError && (
                    <div className="text-xs font-semibold text-[#B91C1C]">{movError}</div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-[#1E2B24] mb-1">
                      Fecha *
                    </label>
                    <input
                      type="date"
                      value={movFecha}
                      onChange={(e) => setMovFecha(e.target.value)}
                      className="w-full min-h-[42px] px-2.5 text-sm font-data font-medium text-[#111815] rounded-md border border-[#9FB3A6] bg-white focus:outline-none focus:border-[#194534]"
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
                      className="min-h-[38px] px-3.5 text-xs font-bold text-[#1E2B24] bg-white border border-[#8FA598] rounded-md hover:bg-[#E6F1EA]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 text-xs font-bold text-white bg-[#194534] hover:bg-[#123326] rounded-md"
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#CFDCD3]">
                {animalMovs.length === 0 ? (
                  <p className="py-2 text-xs font-medium text-[#3D4C44]">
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
                    const MovIcon = movStyle.Icon;

                    return (
                      <div
                        key={m.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2.5 text-xs"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className={`mt-0.5 w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${movStyle.bgSoftClass} ${movStyle.borderClass} ${movStyle.textClass}`}
                          >
                            <MovIcon className="w-3.5 h-3.5 stroke-[2.25]" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`font-bold ${movStyle.textClass}`}>{m.tipo}</span>
                              <span className="text-[#617268]" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-data font-semibold text-[#3D4C44]">
                                {formatDateDisplay(m.fecha)}
                              </span>
                              {(m.estadoAnterior || m.estadoNuevo) && (
                                <>
                                  <span className="text-[#617268]" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-semibold text-[#111815]">
                                    {m.estadoAnterior
                                      ? `${m.estadoAnterior} → ${m.estadoNuevo}`
                                      : m.estadoNuevo}
                                  </span>
                                </>
                              )}
                              {m._pending && (
                                <span className="text-[11px] font-bold text-[#A66B20]">
                                  · Pendiente
                                </span>
                              )}
                            </div>
                            {m.observacion && (
                              <div className="text-[#B91C1C] font-semibold mt-0.5 break-words">
                                {m.observacion}
                              </div>
                            )}
                          </div>
                        </div>

                        {!m._projected && (
                          <button
                            type="button"
                            onClick={() => openEditMov(m)}
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md hover:bg-[#E6F1EA] text-[#194534] shrink-0"
                            aria-label="Editar movimiento"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          {/* 5. RELACIONES FAMILIARES (siempre al final) */}
          <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center gap-2">
              <GitFork className="w-4 h-4 text-[#194534] shrink-0" />
              <h2 className="text-sm font-bold text-[#194534]">Relaciones familiares</h2>
            </div>

            <div className="p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <div className="text-xs font-bold text-[#3D4C44] mb-1">Madre</div>
                  {family.madre ? (
                    renderRelatedLink(family.madre)
                  ) : (
                    <div className="min-h-[44px] px-3 py-2 rounded-md border border-[#C3D1C7] bg-[#F4F7F5] text-xs font-semibold text-[#3D4C44] flex items-center">
                      Desconocida
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-xs font-bold text-[#3D4C44] mb-1">Padre</div>
                  {family.padre ? (
                    renderRelatedLink(family.padre)
                  ) : (
                    <div className="min-h-[44px] px-3 py-2 rounded-md border border-[#C3D1C7] bg-[#F4F7F5] text-xs font-semibold text-[#3D4C44] flex items-center">
                      Sin registrar
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#3D4C44] mb-1.5">
                  Crías ({formatInteger(family.crias.length)})
                </div>
                {family.crias.length === 0 ? (
                  <p className="text-xs font-medium text-[#3D4C44]">Sin crías registradas.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {family.crias.map(renderRelatedLink)}
                  </div>
                )}
              </div>

              {family.hermanosMadre.length > 0 && (
                <div>
                  <div className="text-xs font-bold text-[#3D4C44] mb-1.5">
                    Hermanos por madre ({formatInteger(family.hermanosMadre.length)})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {family.hermanosMadre.map(renderRelatedLink)}
                  </div>
                </div>
              )}

              {family.hermanosPadre.length > 0 && (
                <div>
                  <div className="text-xs font-bold text-[#3D4C44] mb-1.5">
                    Hermanos por padre ({formatInteger(family.hermanosPadre.length)})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {family.hermanosPadre.map(renderRelatedLink)}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Modal edición animal */}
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

      {/* Paso 1: Solicitud inicial de eliminación (requiere conexión al backend) */}
      <ConfirmModal
        open={deleteConfirmOpen}
        title={`Eliminar animal #${animal.caravana}`}
        variant="danger"
        loading={deleteLoading}
        message="Esta acción está pensada únicamente para animales registrados por equivocación y requiere conexión con el servidor. Las crías vinculadas no serán eliminadas."
        details={
          <div className="space-y-2">
            <div className="p-2.5 rounded-md bg-[#F4F7F5] border border-[#C3D1C7] text-xs font-semibold text-[#1E2B24] grid grid-cols-2 gap-1.5">
              <span>Crías vinculadas: {formatInteger(family.crias.length)}</span>
              <span>Pesajes: {formatInteger(animalPesajes.length)}</span>
              <span>Observaciones: {formatInteger(animalObs.length)}</span>
              <span>Movimientos: {formatInteger(animalMovs.length)}</span>
            </div>
            {deleteError && (
              <div className="p-2.5 rounded-md bg-[#FEF2F2] border border-[#F2B8B8] text-xs font-semibold text-[#B91C1C]">
                {deleteError}
              </div>
            )}
          </div>
        }
        confirmLabel="Continuar eliminación"
        onConfirm={handleStartDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />

      {/* Paso 2: Confirmación de vinculaciones LINKS devueltas por Google Apps Script */}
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
            <div className="space-y-2">
              <div className="p-2.5 rounded-md bg-[#FEF2F2] border border-[#F2B8B8] text-xs font-semibold text-[#1E2B24] grid grid-cols-2 gap-1.5">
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
                <div className="p-2 rounded bg-[#FEF2F2] text-xs font-semibold text-[#B91C1C]">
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
