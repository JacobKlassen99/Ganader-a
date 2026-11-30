import React, { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import type { GanaderiaId, Observacion } from '../types/domain';
import {
  getInputBorderClass,
  ModalShell,
  UI_BTN_PRIMARY,
  UI_BTN_SECONDARY,
  UI_INPUT_BASE,
  UI_LABEL,
} from '../components/ui';
import { VoiceTextField } from '../components/VoiceTextField';
import { createObservacionLocally, updateObservacionLocally } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { getTodayLaPaz, isValidYmd } from '../utils/dates';

interface AnimalObservationModalProps {
  open: boolean;
  animalId: string;
  caravana: string;
  ganaderiaId: GanaderiaId;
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
          ganaderiaId,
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
    <ModalShell
      open={open}
      title={editingObs ? `Editar observación #${caravana}` : `Nueva observación #${caravana}`}
      icon={MessageSquare}
      iconTone="red"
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
              Fecha <span className="text-[#DC2626]">*</span>
            </label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className={`${UI_INPUT_BASE} font-data ${getInputBorderClass({
                isRequiredEmpty: !fecha,
              })}`}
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
            {saving ? 'Guardando...' : 'Guardar observación'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
