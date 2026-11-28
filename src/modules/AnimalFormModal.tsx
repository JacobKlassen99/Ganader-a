// Formulario modal de registro y edición individual de ganado con validaciones completas

import React, { useMemo, useState } from 'react';
import { Mars, Pencil, PlusCircle, Venus, X } from 'lucide-react';
import type {
  EstadoGanado,
  GanaderiaId,
  Ganado,
  Procedencia,
  Sexo,
} from '../types/domain';
import {
  ESTADOS_EXISTENTES,
  PROCEDENCIAS,
  TODOS_LOS_ESTADOS,
} from '../types/domain';
import { ConfirmModal } from '../components/ConfirmModal';
import { SearchableSelect, type SelectOption } from '../components/SearchableSelect';
import { VoiceTextField } from '../components/VoiceTextField';
import { saveNewAnimalLocally, updateAnimalLocally } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { formatDateDisplay, getTodayLaPaz, isValidYmd } from '../utils/dates';
import { normalizeCaravana, parseSpanishNumber } from '../utils/format';
import { getEligibleFathers, getEligibleMothers } from '../utils/lineage';

const MOTHER_UNKNOWN = '__DESCONOCIDA__';

interface AnimalFormModalProps {
  open: boolean;
  ganaderiaId: GanaderiaId;
  herd: Ganado[];
  editingAnimal?: Ganado | null;
  onClose: () => void;
  onSaved?: (animalId: string) => void;
}

export const AnimalFormModal: React.FC<AnimalFormModalProps> = ({
  open,
  ganaderiaId,
  herd,
  editingAnimal,
  onClose,
  onSaved,
}) => {
  const isEdit = Boolean(editingAnimal);
  const today = getTodayLaPaz();

  const [caravana, setCaravana] = useState(editingAnimal?.caravana ?? '');
  const [sexo, setSexo] = useState<Sexo | ''>(editingAnimal?.sexo ?? '');
  const [fechaNacimiento, setFechaNacimiento] = useState(
    editingAnimal?.fechaNacimiento ?? ''
  );
  const [fechaAproximada, setFechaAproximada] = useState(
    editingAnimal?.fechaAproximada ?? false
  );
  const [madreSelection, setMadreSelection] = useState<string>(
    editingAnimal ? (editingAnimal.madreId ? editingAnimal.madreId : MOTHER_UNKNOWN) : ''
  );
  const [padreId, setPadreId] = useState(editingAnimal?.padreId ?? '');
  const [pesoNacimientoStr, setPesoNacimientoStr] = useState('');
  const [procedencia, setProcedencia] = useState<Procedencia>(
    editingAnimal?.procedencia ?? 'Nacimiento'
  );
  const [fechaIngreso, setFechaIngreso] = useState(
    editingAnimal?.fechaIngreso ?? today
  );
  const [estado, setEstado] = useState<EstadoGanado>(
    editingAnimal?.estado ?? 'Actual'
  );
  const [observacionInicial, setObservacionInicial] = useState('');

  // Campos de cambio de estado al editar
  const [fechaMovimiento, setFechaMovimiento] = useState(today);
  const [motivoEstado, setMotivoEstado] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [reuseTarget, setReuseTarget] = useState<Ganado | null>(null);

  const motherOptions: SelectOption[] = useMemo(() => {
    const eligible = getEligibleMothers(herd, editingAnimal?.id);
    return [
      { value: MOTHER_UNKNOWN, label: 'Desconocida', sublabel: 'Sin madre registrada' },
      ...eligible.map((m) => ({
        value: m.id,
        label: `Caravana ${m.caravana}`,
        sublabel: `${m.estado} · Nac. ${formatDateDisplay(m.fechaNacimiento)}`,
      })),
    ];
  }, [herd, editingAnimal?.id]);

  const fatherOptions: SelectOption[] = useMemo(() => {
    const eligible = getEligibleFathers(herd, editingAnimal?.id);
    return eligible.map((f) => ({
      value: f.id,
      label: `Caravana ${f.caravana}`,
      sublabel: `${f.estado} · Nac. ${formatDateDisplay(f.fechaNacimiento)}`,
    }));
  }, [herd, editingAnimal?.id]);

  const availableEstados: EstadoGanado[] = useMemo(() => {
    return TODOS_LOS_ESTADOS.filter((st) => !(st === 'Gestante' && sexo === 'Macho'));
  }, [sexo]);

  useBodyScrollLock(open);

  if (!open) return null;

  const stateChangedOnEdit = Boolean(
    isEdit && editingAnimal && estado !== editingAnimal.estado
  );
  const requiresMovementDetails = Boolean(
    stateChangedOnEdit && (estado === 'Vendido' || estado === 'Muerto')
  );

  const handleSexoChange = (nextSexo: Sexo) => {
    setSexo(nextSexo);
    if (nextSexo === 'Macho' && estado === 'Gestante') {
      setEstado('Actual');
    }
  };

  const validate = (): {
    valid: boolean;
    needsReuseConfirm: Ganado | null;
    parsedPesoNac: number | null;
  } => {
    const nextErrors: Record<string, string> = {};
    const normCaravana = normalizeCaravana(caravana);

    if (!normCaravana) {
      nextErrors.caravana = 'El número de caravana es obligatorio.';
    }
    if (!sexo) {
      nextErrors.sexo = 'Seleccione Macho o Hembra.';
    }
    if (!fechaNacimiento || !isValidYmd(fechaNacimiento)) {
      nextErrors.fechaNacimiento = 'Ingrese una fecha de nacimiento válida.';
    }
    if (!madreSelection) {
      nextErrors.madre = 'Seleccione la madre o indique Desconocida.';
    }
    if (estado === 'Gestante' && sexo !== 'Hembra') {
      nextErrors.estado = 'Gestante solamente es válido para hembras.';
    }
    if (fechaIngreso && !isValidYmd(fechaIngreso)) {
      nextErrors.fechaIngreso = 'Fecha de ingreso inválida.';
    }

    let parsedPesoNac: number | null = null;
    if (!isEdit && pesoNacimientoStr.trim()) {
      const p = parseSpanishNumber(pesoNacimientoStr);
      if (p === null || p <= 0) {
        nextErrors.pesoNacimiento = 'Ingrese un peso mayor a 0 kg (no usar 0 para desconocido).';
      } else {
        parsedPesoNac = p;
      }
    }

    if (requiresMovementDetails) {
      if (!fechaMovimiento || !isValidYmd(fechaMovimiento)) {
        nextErrors.fechaMovimiento = 'Indique la fecha del movimiento.';
      }
      if (!motivoEstado.trim()) {
        nextErrors.motivoEstado = `Indique el motivo u observación de ${
          estado === 'Vendido' ? 'la venta' : 'la muerte'
        }.`;
      }
    }

    // Validación de caravanas duplicadas dentro de la misma ganadería
    let needsReuseConfirm: Ganado | null = null;
    if (normCaravana) {
      const isTargetExisting = ESTADOS_EXISTENTES.includes(estado);
      const conflictExisting = herd.find(
        (a) =>
          !a.eliminado &&
          a.id !== editingAnimal?.id &&
          a.caravana === normCaravana &&
          ESTADOS_EXISTENTES.includes(a.estado)
      );
      if (isTargetExisting && conflictExisting) {
        nextErrors.caravana = `La caravana "${normCaravana}" ya pertenece a un animal existente en esta ganadería.`;
      } else {
        const prevInactive = herd.find(
          (a) =>
            !a.eliminado &&
            a.id !== editingAnimal?.id &&
            a.caravana === normCaravana &&
            (a.estado === 'Vendido' || a.estado === 'Muerto')
        );
        if (prevInactive && (!isEdit || editingAnimal?.caravana !== normCaravana)) {
          needsReuseConfirm = prevInactive;
        }
      }
    }

    setErrors(nextErrors);
    return {
      valid: Object.keys(nextErrors).length === 0,
      needsReuseConfirm,
      parsedPesoNac,
    };
  };

  const executeSave = async (confirmReuse: boolean, parsedPesoNac: number | null) => {
    setSaving(true);
    try {
      const madreId = madreSelection === MOTHER_UNKNOWN ? '' : madreSelection;
      const finalFechaIngreso =
        fechaIngreso || (procedencia === 'Nacimiento' ? fechaNacimiento : today);

      if (isEdit && editingAnimal) {
        await updateAnimalLocally({
          animal: editingAnimal,
          caravana,
          sexo: sexo as Sexo,
          fechaNacimiento,
          fechaAproximada,
          madreId,
          padreId,
          procedencia,
          fechaIngreso: finalFechaIngreso,
          estado,
          fechaMovimiento: stateChangedOnEdit ? fechaMovimiento : undefined,
          motivo: stateChangedOnEdit ? motivoEstado : undefined,
          reuseCaravana: confirmReuse,
        });
        onSaved?.(editingAnimal.id);
      } else {
        const newId = await saveNewAnimalLocally({
          ganaderiaId,
          caravana,
          sexo: sexo as Sexo,
          fechaNacimiento,
          fechaAproximada,
          madreId,
          padreId,
          pesoNacimiento: parsedPesoNac,
          procedencia,
          fechaIngreso: finalFechaIngreso,
          estado,
          observacion: observacionInicial,
          reuseCaravana: confirmReuse,
        });
        onSaved?.(newId);
      }
      onClose();
    } catch (err) {
      setErrors({
        general:
          err instanceof Error
            ? err.message
            : 'No se pudo guardar localmente. Revise los datos.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { valid, needsReuseConfirm, parsedPesoNac } = validate();
    if (!valid) return;

    if (needsReuseConfirm) {
      setReuseTarget(needsReuseConfirm);
      return;
    }

    await executeSave(false, parsedPesoNac);
  };

  const handleConfirmReuse = async () => {
    const parsedPesoNac =
      !isEdit && pesoNacimientoStr.trim() ? parseSpanishNumber(pesoNacimientoStr) : null;
    setReuseTarget(null);
    await executeSave(true, parsedPesoNac);
  };

  // Estilo de campos obligatorios: verde suave si vacío, blanco con borde definido si completo
  const requiredBg = (filled: boolean, hasError?: boolean) =>
    hasError
      ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#111815]'
      : filled
        ? 'border-[#9FB3A6] bg-white text-[#111815]'
        : 'border-[#6EB586] bg-[#E6F4EB] text-[#111815]';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-xl sm:rounded-lg border border-[#BDD0C4] max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 py-3 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isEdit ? (
              <Pencil className="w-4 h-4 text-[#194534] shrink-0" />
            ) : (
              <PlusCircle className="w-4 h-4 text-[#194534] shrink-0" />
            )}
            <h2 className="text-sm sm:text-base font-bold text-[#194534] truncate">
              {isEdit ? `Editar ganado #${editingAnimal?.caravana}` : 'Registrar ganado'}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#194534] hover:bg-[#D5E7DC]"
            aria-label="Cerrar formulario"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3.5">
            {errors.general && (
              <div className="p-2.5 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#F2B8B8] rounded-md">
                {errors.general}
              </div>
            )}

            {/* 1. Número de caravana y 2. Sexo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                  Número de caravana <span className="text-[#194534]">*</span>
                </label>
                <input
                  type="text"
                  value={caravana}
                  onChange={(e) => setCaravana(e.target.value)}
                  placeholder="Ej. 00125"
                  autoComplete="off"
                  className={`w-full min-h-[44px] px-3 py-2 text-sm font-data font-semibold rounded-md border placeholder:text-[#5A6B61] placeholder:font-normal focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20 ${requiredBg(
                    Boolean(caravana.trim()),
                    Boolean(errors.caravana)
                  )}`}
                />
                {errors.caravana && (
                  <p className="mt-1 text-xs font-medium text-[#B91C1C]">{errors.caravana}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                  Sexo <span className="text-[#194534]">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Hembra', 'Macho'] as const).map((opt) => {
                    const isSelected = sexo === opt;
                    const activeClasses =
                      opt === 'Hembra'
                        ? 'border-[#A74777] bg-[#A74777] text-white font-bold'
                        : 'border-[#2563A6] bg-[#2563A6] text-white font-bold';
                    const idleClasses = !sexo
                      ? 'border-[#6EB586] bg-[#E6F4EB] text-[#1E2B24] font-semibold hover:border-[#194534]'
                      : opt === 'Hembra'
                        ? 'border-[#9FB3A6] bg-white text-[#1E2B24] font-medium hover:border-[#A74777] hover:bg-[#F9ECF2]'
                        : 'border-[#9FB3A6] bg-white text-[#1E2B24] font-medium hover:border-[#2563A6] hover:bg-[#EAF2FB]';

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSexoChange(opt)}
                        className={`min-h-[44px] px-2.5 rounded-md border text-sm inline-flex items-center justify-center gap-1.5 transition-colors ${
                          isSelected ? activeClasses : idleClasses
                        }`}
                      >
                        {opt === 'Hembra' ? (
                          <Venus
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-white' : 'text-[#A74777]'
                            }`}
                          />
                        ) : (
                          <Mars
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-white' : 'text-[#2563A6]'
                            }`}
                          />
                        )}
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {errors.sexo && (
                  <p className="mt-1 text-xs font-medium text-[#B91C1C]">{errors.sexo}</p>
                )}
              </div>
            </div>

            {/* 3. Estado (inmediatamente debajo de Sexo) */}
            <div>
              <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                Estado <span className="text-[#194534]">*</span>
              </label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value as EstadoGanado)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-semibold text-[#111815] rounded-md border border-[#9FB3A6] bg-white focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20"
              >
                {availableEstados.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              {errors.estado && (
                <p className="mt-1 text-xs font-medium text-[#B91C1C]">{errors.estado}</p>
              )}
            </div>

            {/* Si al editar cambia el estado, solicitar fecha y motivo del movimiento */}
            {stateChangedOnEdit && (
              <div className="p-3 rounded-md border border-[#A9C2B2] bg-[#EDF5F0] space-y-3">
                <div className="text-xs font-bold text-[#194534]">
                  Cambio de estado: {editingAnimal?.estado} → {estado}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                    Fecha del movimiento {requiresMovementDetails && '*'}
                  </label>
                  <input
                    type="date"
                    value={fechaMovimiento}
                    onChange={(e) => setFechaMovimiento(e.target.value)}
                    className={`w-full min-h-[42px] px-3 py-1.5 text-sm font-data rounded-md border focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20 ${requiredBg(
                      Boolean(fechaMovimiento),
                      Boolean(errors.fechaMovimiento)
                    )}`}
                  />
                  {errors.fechaMovimiento && (
                    <p className="mt-1 text-xs font-medium text-[#B91C1C]">
                      {errors.fechaMovimiento}
                    </p>
                  )}
                </div>

                <VoiceTextField
                  label={
                    requiresMovementDetails
                      ? 'Motivo u observación'
                      : 'Motivo u observación (opcional)'
                  }
                  required={requiresMovementDetails}
                  value={motivoEstado}
                  onChange={setMotivoEstado}
                  placeholder={
                    estado === 'Vendido'
                      ? 'Comprador, lote o detalle de la venta...'
                      : estado === 'Muerto'
                        ? 'Causa probable o detalle...'
                        : 'Observación del cambio de estado...'
                  }
                  error={errors.motivoEstado}
                />
              </div>
            )}

            {/* 4. Fecha de nacimiento y 5. Fecha aproximada */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                  Fecha de nacimiento <span className="text-[#194534]">*</span>
                </label>
                <input
                  type="date"
                  value={fechaNacimiento}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFechaNacimiento(val);
                    if (!isEdit && procedencia === 'Nacimiento' && val) {
                      setFechaIngreso(val);
                    }
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 text-sm font-data rounded-md border focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20 ${requiredBg(
                    Boolean(fechaNacimiento),
                    Boolean(errors.fechaNacimiento)
                  )}`}
                />
                {errors.fechaNacimiento && (
                  <p className="mt-1 text-xs font-medium text-[#B91C1C]">
                    {errors.fechaNacimiento}
                  </p>
                )}
              </div>

              <label
                className={`inline-flex items-center gap-2.5 min-h-[44px] px-3 rounded-md border text-sm cursor-pointer select-none transition-colors ${
                  fechaAproximada
                    ? 'border-[#194534] bg-[#E6F1EA] text-[#194534] font-semibold'
                    : 'border-[#9FB3A6] bg-white text-[#1E2B24] font-medium hover:border-[#194534]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={fechaAproximada}
                  onChange={(e) => setFechaAproximada(e.target.checked)}
                  className="w-4 h-4 accent-[#194534]"
                />
                Fecha aproximada
              </label>
            </div>

            {/* 6. Madre (obligatoria) y 7. Padre (opcional) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SearchableSelect
                label="Madre"
                required
                value={madreSelection}
                onChange={setMadreSelection}
                options={motherOptions}
                placeholder="Elegir madre o Desconocida..."
                searchPlaceholder="Buscar caravana de madre..."
                error={errors.madre}
              />

              <SearchableSelect
                label="Padre (opcional)"
                value={padreId}
                onChange={setPadreId}
                options={fatherOptions}
                emptyOptionLabel="Sin padre registrado"
                placeholder="Sin asignar"
                searchPlaceholder="Buscar caravana de padre..."
              />
            </div>

            {/* 8. Procedencia y 9. Fecha de ingreso */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                  Procedencia
                </label>
                <select
                  value={procedencia}
                  onChange={(e) => {
                    const nextProc = e.target.value as Procedencia;
                    setProcedencia(nextProc);
                    if (!isEdit && nextProc === 'Nacimiento' && fechaNacimiento) {
                      setFechaIngreso(fechaNacimiento);
                    }
                  }}
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-medium text-[#111815] rounded-md border border-[#9FB3A6] bg-white focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20"
                >
                  {PROCEDENCIAS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                  Fecha de ingreso
                </label>
                <input
                  type="date"
                  value={fechaIngreso}
                  onChange={(e) => setFechaIngreso(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-data text-[#111815] rounded-md border border-[#9FB3A6] bg-white focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20"
                />
                {errors.fechaIngreso && (
                  <p className="mt-1 text-xs font-medium text-[#B91C1C]">
                    {errors.fechaIngreso}
                  </p>
                )}
              </div>
            </div>

            {/* 10. Demás campos existentes (solo al crear): Peso al nacimiento y Observación inicial */}
            {!isEdit && (
              <div>
                <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                  Peso al nacimiento en kg (opcional)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={pesoNacimientoStr}
                  onChange={(e) => setPesoNacimientoStr(e.target.value)}
                  placeholder="Ej. 35,5"
                  className={`w-full min-h-[44px] px-3 py-2 text-sm font-data text-[#111815] placeholder:text-[#5A6B61] rounded-md border focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20 ${
                    errors.pesoNacimiento
                      ? 'border-[#B91C1C] bg-[#FEF2F2]'
                      : 'border-[#9FB3A6] bg-white'
                  }`}
                />
                {errors.pesoNacimiento && (
                  <p className="mt-1 text-xs font-medium text-[#B91C1C]">
                    {errors.pesoNacimiento}
                  </p>
                )}
              </div>
            )}

            {!isEdit && (
              <VoiceTextField
                label="Observación inicial (opcional)"
                value={observacionInicial}
                onChange={setObservacionInicial}
                placeholder="Tratamientos, vacunas, estado sanitario u otros detalles..."
                rows={2}
              />
            )}
          </div>

          <div className="shrink-0 px-4 py-3 bg-[#EEF4F0] border-t border-[#C3D1C7] pb-safe flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#1E2B24] bg-white border border-[#8FA598] rounded-md hover:bg-[#E6F1EA]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#194534] hover:bg-[#123326] rounded-md disabled:opacity-60"
            >
              {saving ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Guardar ganado'}
            </button>
          </div>
        </form>
      </div>

      <ConfirmModal
        open={Boolean(reuseTarget)}
        title="Reutilizar número de caravana"
        variant="warning"
        message={
          reuseTarget
            ? `La caravana "${reuseTarget.caravana}" perteneció anteriormente a un animal en estado ${reuseTarget.estado} (nacido el ${formatDateDisplay(
                reuseTarget.fechaNacimiento
              )}). Sus historiales se conservarán completamente separados. ¿Desea reutilizar este número?`
            : ''
        }
        confirmLabel="Sí, reutilizar caravana"
        onConfirm={handleConfirmReuse}
        onCancel={() => setReuseTarget(null)}
      />
    </div>
  );
};
