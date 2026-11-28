import React, { useMemo, useState } from 'react';
import { Activity, X } from 'lucide-react';
import type { EstadoGanado, Ganado } from '../types/domain';
import { TODOS_LOS_ESTADOS } from '../types/domain';
import { VoiceTextField } from '../components/VoiceTextField';
import { updateAnimalLocally } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { getTodayLaPaz, isValidYmd } from '../utils/dates';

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

  useBodyScrollLock(open);

  if (!open) return null;

  const availableEstados: EstadoGanado[] = useMemo(() => {
    return TODOS_LOS_ESTADOS.filter((st) => !(st === 'Gestante' && animal.sexo === 'Macho'));
  }, [animal.sexo]);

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
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-xl sm:rounded-lg border border-[#BDD0C4] max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 py-3 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-[#194534] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#194534] truncate">
              Cambiar estado animal #{animal.caravana}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#194534] hover:bg-[#D5E7DC]"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3.5">
            {error && (
              <div className="p-2.5 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#F2B8B8] rounded-md">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                Nuevo estado <span className="text-[#194534]">*</span>
              </label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value as EstadoGanado)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-semibold text-[#111815] rounded-md border border-[#9FB3A6] bg-white focus:outline-none focus:border-[#194534]"
              >
                {availableEstados.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {stateChanged && (
              <div className="p-3 rounded-md border border-[#A9C2B2] bg-[#EDF5F0] space-y-3">
                <div className="text-xs font-bold text-[#194534]">
                  Transición: {animal.estado} → {estado}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                    Fecha del movimiento {requiresDetails && '*'}
                  </label>
                  <input
                    type="date"
                    value={fechaMovimiento}
                    onChange={(e) => setFechaMovimiento(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 text-sm font-data rounded-md border border-[#9FB3A6] bg-white focus:outline-none focus:border-[#194534]"
                  />
                </div>

                <VoiceTextField
                  label={requiresDetails ? 'Motivo u observación' : 'Motivo u observación (opcional)'}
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
              {saving ? 'Guardando...' : 'Aplicar cambio de estado'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
