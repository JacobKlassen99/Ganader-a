import React, { useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
import type { Observacion } from '../types/domain';
import { VoiceTextField } from '../components/VoiceTextField';
import { createObservacionLocally, updateObservacionLocally } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { getTodayLaPaz, isValidYmd } from '../utils/dates';

interface AnimalObservationModalProps {
  open: boolean;
  animalId: string;
  caravana: string;
  ganaderiaId: string;
  editingObs?: Observacion | null;
  onClose: () => void;
}

export const AnimalObservationModal: React.FC<AnimalObservationModalProps> = ({
  open,
  animalId,
  caravana,
  ganaderiaId,
  editingObs,
  onClose,
}) => {
  const [fecha, setFecha] = useState(editingObs?.fecha ?? getTodayLaPaz());
  const [texto, setTexto] = useState(editingObs?.texto ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useBodyScrollLock(open);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fecha || !isValidYmd(fecha)) {
      setError('Fecha inválida.');
      return;
    }
    if (!texto.trim()) {
      setError('Escriba o dicte la observación.');
      return;
    }

    setSaving(true);
    try {
      if (editingObs) {
        await updateObservacionLocally({
          observacion: editingObs,
          caravana,
          fecha,
          texto,
        });
      } else {
        await createObservacionLocally({
          ganaderiaId: ganaderiaId as any,
          animalId,
          caravana,
          fecha,
          texto,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la observación.');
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
            <MessageSquare className="w-4 h-4 text-[#B91C1C] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#194534] truncate">
              {editingObs ? `Editar observación #${caravana}` : `Nueva observación #${caravana}`}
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
                Fecha <span className="text-[#194534]">*</span>
              </label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-data text-[#111815] rounded-md border border-[#9FB3A6] bg-white focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20"
              />
            </div>

            <VoiceTextField
              label="Observación (tratamientos, vacunas, lesiones...)"
              required
              value={texto}
              onChange={setTexto}
              rows={3}
            />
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
              {saving ? 'Guardando...' : 'Guardar observación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
