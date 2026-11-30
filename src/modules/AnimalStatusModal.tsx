import React, { useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import type { EstadoGanado, Ganado } from '../types/domain';
import { TODOS_LOS_ESTADOS } from '../types/domain';
import { CustomSelect } from '../components/CustomSelect';
import {
  ModalShell,
  UI_BTN_PRIMARY,
  UI_BTN_SECONDARY,
  UI_INPUT_BASE,
  UI_LABEL,
} from '../components/ui';
import { VoiceTextField } from '../components/VoiceTextField';
import { updateAnimalLocally } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { getTodayLaPaz, isValidYmd } from '../utils/dates';
import { getEstadoSelectOption } from '../utils/theme';

interface AnimalStatusModalProps {
  open: boolean;
  animal: Ganado;
  onClose: () => void;
}

export const AnimalStatusModal: React.FC<AnimalStatusModalProps> = ({
  open,
  animal,
  onClose,
}) => {
  const today = getTodayLaPaz();
  const [estado, setEstado] = useState<EstadoGanado>(animal.estado);
  const [fechaMovimiento, setFechaMovimiento] = useState(today);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const availableEstados: EstadoGanado[] = useMemo(() => {
    return TODOS_LOS_ESTADOS.filter((st) => !(st === 'Gestante' && animal.sexo === 'Macho'));
  }, [animal.sexo]);

  const estadoOptions = useMemo(
    () => availableEstados.map((st) => getEstadoSelectOption(st)),
    [availableEstados]
  );

  useBodyScrollLock(open);

  if (!open) return null;

  const stateChanged = estado !== animal.estado;
  const requiresDetails = stateChanged && (estado === 'Vendido' || estado === 'Muerto');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (stateChanged) {
      if (!fechaMovimiento || !isValidYmd(fechaMovimiento)) {
        setError('Indique una fecha de movimiento válida.');
        return;
      }
      if (requiresDetails && !motivo.trim()) {
        setError(`Indique el motivo de ${estado === 'Vendido' ? 'la venta' : 'la muerte'}.`);
        return;
      }
    }

    setSaving(true);
    try {
      await updateAnimalLocally({
        animal,
        caravana: animal.caravana,
        sexo: animal.sexo,
        fechaNacimiento: animal.fechaNacimiento,
        fechaAproximada: animal.fechaAproximada,
        madreId: animal.madreId,
        padreId: animal.padreId,
        procedencia: animal.procedencia,
        fechaIngreso: animal.fechaIngreso,
        estado,
        fechaMovimiento: stateChanged ? fechaMovimiento : undefined,
        motivo: stateChanged ? motivo : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el estado.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title={`Cambiar estado #${animal.caravana}`}
      icon={Activity}
      iconTone="violet"
      maxWidthClass="sm:max-w-md"
      disabledClose={saving}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4">
          {error && (
            <div className="p-3 text-xs font-semibold text-[#C81E1E] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label className={UI_LABEL}>
              Nuevo estado <span className="text-[#DC2626]">*</span>
            </label>
            <CustomSelect
              value={estado}
              onChange={(next) => setEstado(next)}
              options={estadoOptions}
              ariaLabel="Nuevo estado"
              preserveSelectedColor
            />
          </div>

          {stateChanged && (
            <div className="p-3.5 rounded-xl border border-[#EDE9FE] bg-[#F5F3FF]/60 space-y-3">
              <div className="text-xs font-bold text-[#7C3AED]">
                Transición: {animal.estado} → {estado}
              </div>

              <div>
                <label className={UI_LABEL}>
                  Fecha del movimiento{' '}
                  {requiresDetails && <span className="text-[#DC2626]">*</span>}
                </label>
                <input
                  type="date"
                  value={fechaMovimiento}
                  onChange={(e) => setFechaMovimiento(e.target.value)}
                  className={`${UI_INPUT_BASE} font-data border-[#D7DCE3]`}
                />
              </div>

              <VoiceTextField
                label={
                  requiresDetails ? 'Motivo u observación' : 'Motivo u observación (opcional)'
                }
                required={requiresDetails}
                value={motivo}
                onChange={setMotivo}
                placeholder={
                  estado === 'Vendido'
                    ? 'Comprador, lote o detalle de venta...'
                    : estado === 'Muerto'
                      ? 'Causa probable...'
                      : 'Observación del cambio...'
                }
              />
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-3.5 bg-white border-t border-[#EDF0F4] pb-safe flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className={UI_BTN_SECONDARY}
          >
            Cancelar
          </button>
          <button type="submit" disabled={saving} className={UI_BTN_PRIMARY}>
            {saving ? 'Guardando...' : 'Aplicar cambio'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
