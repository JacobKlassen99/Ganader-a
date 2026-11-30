// Formulario modal de registro y edición individual de ganado con validaciones completas

import React, { useMemo, useState } from 'react';
import { Check, Mars, Pencil, PlusCircle, Venus } from 'lucide-react';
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
import { CustomSelect } from '../components/CustomSelect';
import { SearchableSelect, type SelectOption } from '../components/SearchableSelect';
import {
  getInputBorderClass,
  ModalShell,
  UI_BTN_PRIMARY,
  UI_BTN_SECONDARY,
} from '../components/ui';
import { VoiceTextField } from '../components/VoiceTextField';
import { saveNewAnimalLocally, updateAnimalLocally } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { formatDateDisplay, getTodayLaPaz, isValidYmd } from '../utils/dates';
import { normalizeCaravana, parseSpanishNumber } from '../utils/format';
import { getEligibleFathers, getEligibleMothers } from '../utils/lineage';
import { getEstadoSelectOption, getProcedenciaSelectOption } from '../utils/theme';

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

  const estadoOptions = useMemo(
    () => availableEstados.map((st) => getEstadoSelectOption(st)),
    [availableEstados]
  );

  const procedenciaOptions = useMemo(
    () => PROCEDENCIAS.map((p) => getProcedenciaSelectOption(p)),
    []
  );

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

  return (
    <>
      <ModalShell
        open={open}
        title={isEdit ? `Editar ganado #${editingAnimal?.caravana}` : 'Registrar ganado'}
        icon={isEdit ? Pencil : PlusCircle}
        iconTone="green"
        maxWidthClass="sm:max-w-lg"
        compact
        disabledClose={saving}
        onClose={onClose}
      >
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-3.5 space-y-2.5">
            {errors.general && (
              <div className="p-2.5 text-xs font-semibold text-[#C81E1E] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
                {errors.general}
              </div>
            )}

            {/* Fila 1: Número de caravana (izquierda) y Estado (derecha) */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <label className="block text-[12px] font-semibold text-[#334155] mb-1 truncate">
                  Número de caravana <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  value={caravana}
                  onChange={(e) => setCaravana(e.target.value)}
                  placeholder="Ej. 00125"
                  autoComplete="off"
                  className={`w-full h-[38px] px-2.5 text-xs sm:text-[13px] font-data font-semibold text-[#0F172A] placeholder:text-[#94A3B8] rounded-xl border focus:outline-none focus:border-[#166534] focus:ring-2 focus:ring-[#166534]/15 transition-colors ${getInputBorderClass(
                    {
                      hasError: Boolean(errors.caravana),
                      isRequiredEmpty: !caravana.trim(),
                    }
                  )}`}
                />
                {errors.caravana && (
                  <p className="mt-1 text-[11px] font-medium text-[#C81E1E]">{errors.caravana}</p>
                )}
              </div>

              <div className="min-w-0">
                <label className="block text-[12px] font-semibold text-[#334155] mb-1 truncate">
                  Estado <span className="text-[#DC2626]">*</span>
                </label>
                <CustomSelect
                  value={estado}
                  onChange={(next) => setEstado(next)}
                  options={estadoOptions}
                  ariaLabel="Estado"
                  compact
                  preserveSelectedColor
                  hasError={Boolean(errors.estado)}
                  minMenuWidth={172}
                />
                {errors.estado && (
                  <p className="mt-1 text-[11px] font-medium text-[#C81E1E]">{errors.estado}</p>
                )}
              </div>
            </div>

            {/* Si al editar cambia el estado */}
            {stateChangedOnEdit && (
              <div className="p-2.5 rounded-xl border border-[#B9DFC3] bg-[#F4FBF6] space-y-2">
                <div className="text-xs font-bold text-[#14532D]">
                  Cambio de estado: {editingAnimal?.estado} → {estado}
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Fecha del movimiento{' '}
                    {requiresMovementDetails && <span className="text-[#DC2626]">*</span>}
                  </label>
                  <input
                    type="date"
                    value={fechaMovimiento}
                    onChange={(e) => setFechaMovimiento(e.target.value)}
                    className={`w-full h-[38px] px-2.5 text-xs font-data rounded-xl border focus:outline-none focus:border-[#166534] ${getInputBorderClass(
                      {
                        hasError: Boolean(errors.fechaMovimiento),
                        isRequiredEmpty: !fechaMovimiento,
                      }
                    )}`}
                  />
                  {errors.fechaMovimiento && (
                    <p className="mt-1 text-[11px] font-medium text-[#C81E1E]">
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
                  rows={2}
                  compact
                  error={errors.motivoEstado}
                />
              </div>
            )}

            {/* Fila 2: Sexo (ancho completo, dos botones iguales Hembra / Macho) */}
            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Sexo <span className="text-[#DC2626]">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(['Hembra', 'Macho'] as const).map((opt) => {
                  const isSelected = sexo === opt;
                  const isFemale = opt === 'Hembra';
                  const activeClasses = isFemale
                    ? 'border-[1.5px] border-[#BE185D] bg-[#FCE7F3] text-[#9D174D] font-bold shadow-[inset_0_0_0_1px_rgba(190,24,93,0.1)]'
                    : 'border-[1.5px] border-[#2563EB] bg-[#DBEAFE] text-[#1D4ED8] font-bold shadow-[inset_0_0_0_1px_rgba(37,99,235,0.1)]';
                  const idleClasses = isFemale
                    ? 'border border-[#F3D1E2] bg-[#FDF2F8]/65 text-[#475569] font-semibold hover:border-[#BE185D] hover:bg-[#FDF2F8]'
                    : 'border border-[#CFE0FB] bg-[#EFF6FF]/65 text-[#475569] font-semibold hover:border-[#2563EB] hover:bg-[#EFF6FF]';

                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSexoChange(opt)}
                      aria-pressed={isSelected}
                      className={`h-[38px] px-2.5 rounded-xl text-xs sm:text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors ${
                        isSelected ? activeClasses : idleClasses
                      }`}
                    >
                      {isFemale ? (
                        <Venus className="w-4 h-4 shrink-0 text-[#BE185D] stroke-[2.2]" />
                      ) : (
                        <Mars className="w-4 h-4 shrink-0 text-[#2563EB] stroke-[2.2]" />
                      )}
                      <span>{opt}</span>
                      {isSelected && (
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 stroke-[2.8] ${
                            isFemale ? 'text-[#BE185D]' : 'text-[#2563EB]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              {errors.sexo && (
                <p className="mt-1 text-[11px] font-medium text-[#C81E1E]">{errors.sexo}</p>
              )}
            </div>

            {/* Fila 3: Fecha de nacimiento (izquierda) y Fecha de ingreso (derecha) */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <label className="block text-[12px] font-semibold text-[#334155] mb-1 truncate">
                  Fecha de nacimiento <span className="text-[#DC2626]">*</span>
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
                  className={`w-full min-w-0 h-[38px] px-2 text-xs font-data rounded-xl border focus:outline-none focus:border-[#166534] ${getInputBorderClass(
                    {
                      hasError: Boolean(errors.fechaNacimiento),
                      isRequiredEmpty: !fechaNacimiento,
                    }
                  )}`}
                />
                {errors.fechaNacimiento && (
                  <p className="mt-1 text-[11px] font-medium text-[#C81E1E]">
                    {errors.fechaNacimiento}
                  </p>
                )}
              </div>

              <div className="min-w-0">
                <label className="block text-[12px] font-semibold text-[#334155] mb-1 truncate">
                  Fecha de ingreso
                </label>
                <input
                  type="date"
                  value={fechaIngreso}
                  onChange={(e) => setFechaIngreso(e.target.value)}
                  className={`w-full min-w-0 h-[38px] px-2 text-xs font-data rounded-xl border focus:outline-none focus:border-[#166534] ${getInputBorderClass(
                    { hasError: Boolean(errors.fechaIngreso) }
                  )}`}
                />
                {errors.fechaIngreso && (
                  <p className="mt-1 text-[11px] font-medium text-[#C81E1E]">
                    {errors.fechaIngreso}
                  </p>
                )}
              </div>
            </div>

            {/* Fila 4: Casilla sencilla Fecha de nacimiento aproximada */}
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer select-none py-0.5">
              <input
                type="checkbox"
                checked={fechaAproximada}
                onChange={(e) => setFechaAproximada(e.target.checked)}
                className="w-4 h-4 accent-[#1F7A38] rounded shrink-0"
              />
              Fecha de nacimiento aproximada
            </label>

            {/* Fila 5: Madre (izquierda) y Padre (opcional) (derecha) */}
            <div className="grid grid-cols-2 gap-2.5">
              <SearchableSelect
                label="Madre"
                required
                compact
                value={madreSelection}
                onChange={setMadreSelection}
                options={motherOptions}
                placeholder="Desconocida..."
                searchPlaceholder="Buscar caravana de madre..."
                error={errors.madre}
              />

              <SearchableSelect
                label="Padre (opcional)"
                compact
                value={padreId}
                onChange={setPadreId}
                options={fatherOptions}
                emptyOptionLabel="Sin asignar"
                placeholder="Sin asignar"
                searchPlaceholder="Buscar caravana de padre..."
              />
            </div>

            {/* Fila 6: Procedencia (izquierda) y Peso al nacer (kg) (derecha, solo al registrar) */}
            <div className={isEdit ? '' : 'grid grid-cols-2 gap-2.5'}>
              <div className="min-w-0">
                <label className="block text-[12px] font-semibold text-[#334155] mb-1 truncate">
                  Procedencia
                </label>
                <CustomSelect
                  value={procedencia}
                  onChange={(nextProc) => {
                    setProcedencia(nextProc);
                    if (!isEdit && nextProc === 'Nacimiento' && fechaNacimiento) {
                      setFechaIngreso(fechaNacimiento);
                    }
                  }}
                  options={procedenciaOptions}
                  ariaLabel="Procedencia"
                  compact
                  minMenuWidth={168}
                />
              </div>

              {!isEdit && (
                <div className="min-w-0">
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1 truncate">
                    Peso al nacer (kg)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={pesoNacimientoStr}
                    onChange={(e) => setPesoNacimientoStr(e.target.value)}
                    placeholder="Opcional (ej. 35,5)"
                    className={`w-full h-[38px] px-2.5 text-xs font-data text-[#0F172A] placeholder:text-[#94A3B8] rounded-xl border focus:outline-none focus:border-[#166534] ${getInputBorderClass(
                      {
                        hasError: Boolean(errors.pesoNacimiento),
                      }
                    )}`}
                  />
                  {errors.pesoNacimiento && (
                    <p className="mt-1 text-[11px] font-medium text-[#C81E1E]">
                      {errors.pesoNacimiento}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Fila 7: Observación inicial (opcional, ancho completo, compacta y ampliable con voz) */}
            {!isEdit && (
              <VoiceTextField
                label="Observación inicial (opcional)"
                value={observacionInicial}
                onChange={setObservacionInicial}
                placeholder="Tratamientos, vacunas, detalles..."
                rows={2}
                compact
              />
            )}
          </div>

          {/* Última fila: Cancelar y Guardar ganado */}
          <div className="shrink-0 px-3 sm:px-3.5 py-2.5 bg-white border-t border-[#EDF0F4] pb-safe grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className={`${UI_BTN_SECONDARY} min-h-[40px] px-3 text-xs sm:text-sm`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`${UI_BTN_PRIMARY} min-h-[40px] px-3 text-xs sm:text-sm`}
            >
              {saving ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Guardar ganado'}
            </button>
          </div>
        </form>
      </ModalShell>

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
    </>
  );
};
