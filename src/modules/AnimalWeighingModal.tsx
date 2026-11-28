import React, { useState } from 'react';
import { Scale, X } from 'lucide-react';
import type { DerivedGanaderiaView, Pesaje } from '../types/domain';
import { ConfirmModal } from '../components/ConfirmModal';
import { VoiceTextField } from '../components/VoiceTextField';
import { createPesajeLocally, updatePesajeLocally } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { formatDateDisplay, getTodayLaPaz, isValidYmd } from '../utils/dates';
import { formatWeight, parseSpanishNumber } from '../utils/format';
import { findPotentialDuplicateWeighing } from '../utils/weightStats';

interface AnimalWeighingModalProps {
  open: boolean;
  view: DerivedGanaderiaView;
  animalId: string;
  caravana: string;
  editingPesaje?: Pesaje | null;
  existingPesajes?: Pesaje[];
  onClose: () => void;
}

export const AnimalWeighingModal: React.FC<AnimalWeighingModalProps> = ({
  open,
  view,
  animalId,
  caravana,
  editingPesaje,
  existingPesajes = [],
  onClose,
}) => {
  const [fecha, setFecha] = useState(editingPesaje?.fecha ?? getTodayLaPaz());
  const [pesoStr, setPesoStr] = useState(
    editingPesaje ? String(editingPesaje.peso).replace('.', ',') : ''
  );
  const [observacion, setObservacion] = useState(editingPesaje?.observacion ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dupWarning, setDupWarning] = useState<{ fecha: string; peso: number } | null>(null);

  useBodyScrollLock(open);

  if (!open) return null;

  const persistWeighing = async (confirmDuplicate: boolean) => {
    const peso = parseSpanishNumber(pesoStr);
    if (peso === null || peso <= 0) return;

    setSaving(true);
    try {
      if (editingPesaje) {
        await updatePesajeLocally({
          pesaje: editingPesaje,
          caravana,
          fecha,
          peso,
          observacion,
          confirmDuplicate,
        });
      } else {
        await createPesajeLocally({
          ganaderiaId: view.ganaderiaId,
          animalId,
          caravana,
          fecha,
          peso,
          observacion,
          confirmDuplicate,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el pesaje.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fecha || !isValidYmd(fecha)) {
      setError('Ingrese una fecha válida.');
      return;
    }
    const peso = parseSpanishNumber(pesoStr);
    if (peso === null || peso <= 0) {
      setError('Ingrese un peso válido mayor a 0 kg.');
      return;
    }

    const potentialDup = findPotentialDuplicateWeighing(
      existingPesajes,
      animalId,
      fecha,
      peso,
      editingPesaje?.id
    );
    if (potentialDup) {
      setDupWarning({ fecha: potentialDup.fecha, peso: potentialDup.peso });
      return;
    }

    await persistWeighing(false);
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
            <Scale className="w-4 h-4 text-[#2563A6] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#194534] truncate">
              {editingPesaje ? `Editar pesaje #${caravana}` : `Registrar pesaje #${caravana}`}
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

            <div className="grid grid-cols-2 gap-3">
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

              <div>
                <label className="block text-xs font-bold text-[#1E2B24] mb-1">
                  Peso (kg) <span className="text-[#194534]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={pesoStr}
                  onChange={(e) => setPesoStr(e.target.value)}
                  placeholder="Ej. 385,5"
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-data font-semibold text-[#111815] placeholder:text-[#5A6B61] placeholder:font-normal rounded-md border border-[#9FB3A6] bg-white focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20"
                />
              </div>
            </div>

            <VoiceTextField
              label="Observación (opcional)"
              value={observacion}
              onChange={setObservacion}
              placeholder="Condición corporal, lote, destete..."
              rows={2}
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
              {saving ? 'Guardando...' : 'Guardar pesaje'}
            </button>
          </div>
        </form>
      </div>

      <ConfirmModal
        open={Boolean(dupWarning)}
        title="Posible pesaje duplicado"
        variant="warning"
        message={
          dupWarning
            ? `Este animal ya tiene un pesaje registrado el ${formatDateDisplay(
                dupWarning.fecha
              )} con ${formatWeight(dupWarning.peso)}. ¿Desea guardar este pesaje de todos modos?`
            : ''
        }
        confirmLabel="Guardar pesaje"
        onConfirm={async () => {
          setDupWarning(null);
          await persistWeighing(true);
        }}
        onCancel={() => setDupWarning(null)}
      />
    </div>
  );
};
