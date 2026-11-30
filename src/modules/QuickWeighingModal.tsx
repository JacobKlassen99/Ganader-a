// Modal rápido para registrar un pesaje individual desde Inicio

import React, { useMemo, useState } from 'react';
import { Scale } from 'lucide-react';
import type { DerivedGanaderiaView } from '../types/domain';
import { ESTADOS_EXISTENTES } from '../types/domain';
import { ConfirmModal } from '../components/ConfirmModal';
import { SearchableSelect, type SelectOption } from '../components/SearchableSelect';
import {
  getInputBorderClass,
  ModalShell,
  UI_BTN_PRIMARY,
  UI_BTN_SECONDARY,
  UI_INPUT_BASE,
  UI_LABEL,
} from '../components/ui';
import { VoiceTextField } from '../components/VoiceTextField';
import { createPesajeLocally } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { formatDateDisplay, getTodayLaPaz, isValidYmd } from '../utils/dates';
import { compareCaravanas, formatWeight, parseSpanishNumber } from '../utils/format';
import { findPotentialDuplicateWeighing } from '../utils/weightStats';

interface QuickWeighingModalProps {
  open: boolean;
  view: DerivedGanaderiaView | undefined;
  onClose: () => void;
}

export const QuickWeighingModal: React.FC<QuickWeighingModalProps> = ({
  open,
  view,
  onClose,
}) => {
  const [animalId, setAnimalId] = useState('');
  const [fecha, setFecha] = useState(getTodayLaPaz());
  const [pesoStr, setPesoStr] = useState('');
  const [observacion, setObservacion] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dupWarning, setDupWarning] = useState<{ fecha: string; peso: number } | null>(null);

  const animalOptions: SelectOption[] = useMemo(() => {
    if (!view) return [];
    return [...view.ganado]
      .filter((a) => !a.eliminado)
      .sort((a, b) => {
        const aEx = ESTADOS_EXISTENTES.includes(a.estado) ? 0 : 1;
        const bEx = ESTADOS_EXISTENTES.includes(b.estado) ? 0 : 1;
        if (aEx !== bEx) return aEx - bEx;
        return compareCaravanas(a.caravana, b.caravana);
      })
      .map((a) => ({
        value: a.id,
        label: `Caravana ${a.caravana}`,
        sublabel: `${a.sexo} · ${a.estado}`,
      }));
  }, [view]);

  useBodyScrollLock(open && Boolean(view));

  if (!open || !view) return null;

  const selectedAnimal = view.ganado.find((a) => a.id === animalId) || null;

  const persistWeighing = async (confirmDuplicate: boolean) => {
    if (!selectedAnimal) return;
    const peso = parseSpanishNumber(pesoStr);
    if (peso === null || peso <= 0) return;

    setSaving(true);
    try {
      await createPesajeLocally({
        ganaderiaId: view.ganaderiaId,
        animalId: selectedAnimal.id,
        caravana: selectedAnimal.caravana,
        fecha,
        peso,
        observacion,
        confirmDuplicate,
      });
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

    if (!selectedAnimal) {
      setError('Seleccione un animal.');
      return;
    }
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
      view.pesajes,
      selectedAnimal.id,
      fecha,
      peso
    );
    if (potentialDup) {
      setDupWarning({ fecha: potentialDup.fecha, peso: potentialDup.peso });
      return;
    }

    await persistWeighing(false);
  };

  return (
    <>
      <ModalShell
        open={open}
        title="Registrar pesaje"
        icon={Scale}
        iconTone="blue"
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

            <SearchableSelect
              label="Animal"
              required
              value={animalId}
              onChange={setAnimalId}
              options={animalOptions}
              placeholder="Seleccionar caravana..."
              searchPlaceholder="Buscar por número de caravana..."
            />

            <div className="grid grid-cols-2 gap-3">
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

              <div>
                <label className={UI_LABEL}>
                  Peso (kg) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={pesoStr}
                  onChange={(e) => setPesoStr(e.target.value)}
                  placeholder="Ej. 385,5"
                  className={`${UI_INPUT_BASE} font-data font-semibold ${getInputBorderClass({
                    isRequiredEmpty: !pesoStr.trim(),
                  })}`}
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
              {saving ? 'Guardando...' : 'Guardar pesaje'}
            </button>
          </div>
        </form>
      </ModalShell>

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
    </>
  );
};
