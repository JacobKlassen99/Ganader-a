// Modal de importación guiada desde Excel (.xlsx) con validación por fila, resolución familiar y sincronización secuencial

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import type { DerivedGanaderiaView, SyncStatusSnapshot } from '../types/domain';
import {
  ModalShell,
  UI_BTN_PRIMARY,
  UI_BTN_SECONDARY,
} from '../components/ui';
import { applyOperation } from '../services/backend';
import { commitOperationChanges } from '../services/localRepository';
import { enqueueOperation } from '../services/operationQueue';
import { syncEngine } from '../services/syncEngine';
import {
  downloadImportTemplate,
  parseAndValidateExcelImport,
  type ImportValidationResult,
} from '../utils/excel';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { formatInteger } from '../utils/format';
import { getEstadoStyle, getSexoStyle } from '../utils/theme';

interface ExcelImportModalProps {
  open: boolean;
  view: DerivedGanaderiaView | undefined;
  syncStatus: SyncStatusSnapshot;
  onClose: () => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  open,
  view,
  syncStatus,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);

  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, synced: 0, pending: 0 });
  const [importFinishedMsg, setImportFinishedMsg] = useState<string | null>(null);

  useBodyScrollLock(open && Boolean(view));

  if (!open || !view) return null;

  const isOnlineReady = syncStatus.browserOnline && syncStatus.backendReachable;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setImportFinishedMsg(null);
    setFileName(file.name);
    try {
      const result = await parseAndValidateExcelImport(file, view.ganado);
      if (result.rows.length === 0) {
        setParseError('El archivo no contiene filas de datos.');
        setValidation(null);
      } else {
        setValidation(result);
      }
    } catch {
      setParseError('No se pudo leer el archivo Excel. Verifique que tenga formato .xlsx válido.');
      setValidation(null);
    }
  };

  const handleConfirmImport = async () => {
    if (!validation || validation.orderedValidRows.length === 0) return;
    if (!isOnlineReady) {
      setParseError(
        'La importación desde Excel requiere conexión activa con el servidor de Google Apps Script.'
      );
      return;
    }

    const rowsToImport = validation.orderedValidRows;
    setImporting(true);
    setImportFinishedMsg(null);
    setProgress({ done: 0, total: rowsToImport.length, synced: 0, pending: 0 });

    let synced = 0;
    let pending = 0;

    const queuedOps = [];
    for (const row of rowsToImport) {
      const data: Record<string, unknown> = {
        caravana: row.caravana,
        sexo: row.sexo,
        fechaNacimiento: row.fechaNacimiento,
        fechaAproximada: row.fechaAproximada,
        madreId: row.madreId,
        padreId: row.padreId,
        procedencia: row.procedencia,
        fechaIngreso: row.fechaIngreso,
        estado: row.estado,
      };
      if (row.pesoNacimiento && row.pesoNacimiento > 0) {
        data.pesoNacimiento = row.pesoNacimiento;
      }
      if (row.observacion) {
        data.observacion = row.observacion;
      }
      if (row.reuseCaravana) {
        data.reuseCaravana = true;
      }

      const op = await enqueueOperation({
        recordId: row.uuid,
        ganaderiaId: view.ganaderiaId,
        table: 'Ganado',
        kind: 'create',
        data,
        summary: `Importar #${row.caravana} (${row.procedencia})`,
        operationalDate:
          row.procedencia === 'Nacimiento' ? row.fechaNacimiento : row.fechaIngreso,
      });
      queuedOps.push(op);
    }

    let connectionInterrupted = false;
    for (let i = 0; i < queuedOps.length; i++) {
      const op = queuedOps[i];
      if (!connectionInterrupted && navigator.onLine) {
        const res = await applyOperation({
          id: op.id,
          recordId: op.recordId,
          ganaderiaId: op.ganaderiaId,
          table: op.table,
          kind: op.kind,
          data: op.data,
        });

        if (res.ok) {
          await commitOperationChanges(op.id, res.data.changes);
          synced++;
        } else {
          pending++;
          if (res.error.code === 'NETWORK' || res.error.code === 'SERVER') {
            connectionInterrupted = true;
          }
        }
      } else {
        pending++;
      }

      setProgress({
        done: i + 1,
        total: queuedOps.length,
        synced,
        pending,
      });

      if (!connectionInterrupted) {
        await new Promise((r) => window.setTimeout(r, 150));
      }
    }

    await syncEngine.refreshCountsFromDb();
    setImporting(false);
    setImportFinishedMsg(
      pending === 0
        ? `Importación completada: ${formatInteger(synced)} animales sincronizados en Google Sheets.`
        : `Se sincronizaron ${formatInteger(synced)} animales y ${formatInteger(
            pending
          )} quedaron guardados localmente en cola pendiente para reanudar cuando vuelva la conexión.`
    );
  };

  return (
    <ModalShell
      open={open}
      title="Importar ganado desde Excel"
      icon={FileSpreadsheet}
      iconTone="green"
      maxWidthClass="sm:max-w-2xl"
      disabledClose={importing}
      onClose={onClose}
    >
      <div className="p-4 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4">
        {!isOnlineReady && (
          <div className="p-3.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] text-xs font-medium text-[#C26A0A] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              La importación requiere conexión activa con el servidor. Puede descargar la plantilla y validar su archivo, pero solo podrá confirmar el guardado cuando esté en línea.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={downloadImportTemplate}
            className={`${UI_BTN_SECONDARY} text-xs`}
          >
            <Download className="w-4 h-4 text-[#1F7A38]" />
            Descargar plantilla Excel
          </button>

          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-bold text-white inline-flex items-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Upload className="w-4 h-4" />
            {fileName ? `Archivo: ${fileName}` : 'Seleccionar archivo .xlsx'}
          </button>
        </div>

        {parseError && (
          <div className="p-3 text-xs font-semibold text-[#C81E1E] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
            {parseError}
          </div>
        )}

        {validation && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-4 text-xs px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E4E7EC] rounded-xl">
              <span className="text-[#475569]">
                Filas leídas:{' '}
                <strong className="font-data text-[#0F172A]">{validation.rows.length}</strong>
              </span>
              <span className="text-[#1F7A38] font-semibold">
                Válidas: <strong className="font-data">{validation.validRows.length}</strong>
              </span>
              <span className="text-[#C81E1E] font-semibold">
                Con errores:{' '}
                <strong className="font-data">{validation.invalidRows.length}</strong>
              </span>
            </div>

            {validation.invalidRows.length > 0 && (
              <div className="border border-[#FECACA] rounded-xl bg-[#FEF2F2] p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-[#C81E1E]">
                  Filas con errores (no se importarán hasta corregirlas):
                </div>
                {validation.invalidRows.map((row) => (
                  <div key={row.rowNumber} className="text-xs text-[#334155]">
                    <span className="font-data font-bold text-[#C81E1E]">
                      Fila {row.rowNumber}
                    </span>{' '}
                    ({row.caravana || 'sin caravana'}): {row.errors.join(' ')}
                  </div>
                ))}
              </div>
            )}

            {validation.orderedValidRows.length > 0 && (
              <div className="border border-[#E4E7EC] rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E4E7EC] text-[#475569]">
                      <th className="px-3 py-2.5 font-semibold">Fila</th>
                      <th className="px-3 py-2.5 font-semibold">Caravana</th>
                      <th className="px-3 py-2.5 font-semibold">Sexo</th>
                      <th className="px-3 py-2.5 font-semibold">Nacimiento</th>
                      <th className="px-3 py-2.5 font-semibold">Madre</th>
                      <th className="px-3 py-2.5 font-semibold">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF0F4]">
                    {validation.orderedValidRows.map((row) => {
                      const sexoStyle = getSexoStyle(row.sexo);
                      const estadoStyle = getEstadoStyle(row.estado);
                      return (
                        <tr key={row.uuid} className="hover:bg-[#F8FAFC]">
                          <td className="px-3 py-2 font-data text-[#64748B]">{row.rowNumber}</td>
                          <td className="px-3 py-2 font-data font-bold text-[#0F172A]">
                            {row.caravana}
                            {row.warnings.length > 0 && (
                              <span className="block text-[10px] font-sans font-semibold text-[#C26A0A]">
                                {row.warnings.join(' ')}
                              </span>
                            )}
                          </td>
                          <td className={`px-3 py-2 font-semibold ${sexoStyle.textClass}`}>
                            {row.sexo}
                          </td>
                          <td className="px-3 py-2 font-data text-[#334155]">
                            {row.fechaNacimiento}
                          </td>
                          <td className="px-3 py-2 text-[#334155]">
                            {row.madreCaravana || 'Desconocida'}
                          </td>
                          <td className={`px-3 py-2 font-semibold ${estadoStyle.textClass}`}>
                            {row.estado}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {(importing || importFinishedMsg) && (
          <div className="p-3.5 rounded-xl border border-[#D5EEDB] bg-[#EDF8F0] space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#1F7A38]">
              <span>
                {importing
                  ? `Sincronizando ${progress.done} de ${progress.total}…`
                  : 'Resultado de importación'}
              </span>
              <span className="font-data">
                {progress.total > 0
                  ? `${Math.round((progress.done / progress.total) * 100)}%`
                  : '0%'}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#D5EEDB] overflow-hidden">
              <div
                className="h-full bg-[#1F7A38] transition-all"
                style={{
                  width:
                    progress.total > 0
                      ? `${Math.round((progress.done / progress.total) * 100)}%`
                      : '0%',
                }}
              />
            </div>
            {importFinishedMsg && (
              <div className="text-xs font-medium text-[#0F172A] flex items-start gap-2 pt-1">
                <CheckCircle2 className="w-4 h-4 text-[#1F7A38] shrink-0 mt-0.5" />
                <span>{importFinishedMsg}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="shrink-0 px-4 py-3.5 bg-white border-t border-[#EDF0F4] pb-safe flex items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={importing}
          onClick={onClose}
          className={UI_BTN_SECONDARY}
        >
          Cerrar
        </button>
        <button
          type="button"
          disabled={
            importing ||
            !isOnlineReady ||
            !validation ||
            validation.orderedValidRows.length === 0
          }
          onClick={handleConfirmImport}
          className={UI_BTN_PRIMARY}
        >
          {importing
            ? 'Importando...'
            : `Confirmar e importar (${validation?.orderedValidRows.length ?? 0})`}
        </button>
      </div>
    </ModalShell>
  );
};
