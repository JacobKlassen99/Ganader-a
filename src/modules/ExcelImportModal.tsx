// Modal de importación guiada desde Excel (.xlsx) con validación por fila, resolución familiar y sincronización secuencial

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type { DerivedGanaderiaView, SyncStatusSnapshot } from '../types/domain';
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

    // 1. Encolar primero todas las filas en IndexedDB con UUID permanentes para no perder nada si se corta la red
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

    // 2. Enviar secuencialmente respetando dependencias familiares (progenitores antes que crías)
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
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={() => !importing && onClose()}
    >
      <div
        className="w-full sm:max-w-2xl bg-white rounded-t-xl sm:rounded-lg border border-[#BDD0C4] max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 py-3 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-[#268344] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#194534] truncate">
              Importar ganado desde Excel
            </h2>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#194534] hover:bg-[#D5E7DC]"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4">
          {!isOnlineReady && (
            <div className="p-3 rounded-md border border-[#E7C999] bg-[#FBF2E4] text-xs font-medium text-[#A66B20] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                La importación requiere conexión activa con el backend. Puede descargar la plantilla y validar su archivo, pero solo podrá confirmar el guardado cuando esté en línea.
              </span>
            </div>
          )}

          {/* Paso 1 y 2 */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={downloadImportTemplate}
              className="min-h-[42px] px-3.5 py-2 rounded-md border border-[#8FA598] bg-white hover:bg-[#E6F1EA] text-xs font-semibold text-[#194534] inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-[#194534]" />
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
              className="min-h-[42px] px-3.5 py-2 rounded-md bg-[#2563A6] hover:bg-[#1D4F87] text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              {fileName ? `Archivo: ${fileName}` : 'Seleccionar archivo .xlsx'}
            </button>
          </div>

          {parseError && (
            <div className="p-2.5 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#F2B8B8] rounded-md">
              {parseError}
            </div>
          )}

          {validation && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4 text-xs px-3 py-2 bg-[#F4F7F5] border border-[#BDD0C4] rounded-md">
                <span className="text-[#1E2B24]">
                  Filas leídas:{' '}
                  <strong className="font-data text-[#111815]">{validation.rows.length}</strong>
                </span>
                <span className="text-[#268344] font-semibold">
                  Válidas: <strong className="font-data">{validation.validRows.length}</strong>
                </span>
                <span className="text-[#B91C1C] font-semibold">
                  Con errores:{' '}
                  <strong className="font-data">{validation.invalidRows.length}</strong>
                </span>
              </div>

              {/* Errores por número de fila */}
              {validation.invalidRows.length > 0 && (
                <div className="border border-[#F2B8B8] rounded-md bg-[#FEF2F2] p-3 space-y-1.5">
                  <div className="text-xs font-bold text-[#B91C1C]">
                    Filas con errores (no se importarán hasta corregirlas):
                  </div>
                  {validation.invalidRows.map((row) => (
                    <div key={row.rowNumber} className="text-xs text-[#1E2B24]">
                      <span className="font-data font-bold text-[#B91C1C]">
                        Fila {row.rowNumber}
                      </span>{' '}
                      ({row.caravana || 'sin caravana'}): {row.errors.join(' ')}
                    </div>
                  ))}
                </div>
              )}

              {/* Vista previa de filas válidas ordenadas */}
              {validation.orderedValidRows.length > 0 && (
                <div className="border border-[#BDD0C4] rounded-md overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#DCECE1] border-b-2 border-[#194534] text-[#194534]">
                        <th className="px-2.5 py-2 font-bold">Fila</th>
                        <th className="px-2.5 py-2 font-bold">Caravana</th>
                        <th className="px-2.5 py-2 font-bold">Sexo</th>
                        <th className="px-2.5 py-2 font-bold">Nacimiento</th>
                        <th className="px-2.5 py-2 font-bold">Madre</th>
                        <th className="px-2.5 py-2 font-bold">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#CFDCD3]">
                      {validation.orderedValidRows.map((row) => {
                        const sexoStyle = getSexoStyle(row.sexo);
                        const estadoStyle = getEstadoStyle(row.estado);
                        return (
                          <tr key={row.uuid} className="hover:bg-[#F4F8F5]">
                            <td className="px-2.5 py-1.5 font-data text-[#3D4C44]">
                              {row.rowNumber}
                            </td>
                            <td className="px-2.5 py-1.5 font-data font-bold text-[#111815]">
                              {row.caravana}
                              {row.warnings.length > 0 && (
                                <span className="block text-[10px] font-sans font-semibold text-[#A66B20]">
                                  {row.warnings.join(' ')}
                                </span>
                              )}
                            </td>
                            <td className={`px-2.5 py-1.5 font-semibold ${sexoStyle.textClass}`}>
                              {row.sexo}
                            </td>
                            <td className="px-2.5 py-1.5 font-data text-[#1E2B24]">
                              {row.fechaNacimiento}
                            </td>
                            <td className="px-2.5 py-1.5 text-[#1E2B24]">
                              {row.madreCaravana || 'Desconocida'}
                            </td>
                            <td className={`px-2.5 py-1.5 font-semibold ${estadoStyle.textClass}`}>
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

          {/* Progreso */}
          {(importing || importFinishedMsg) && (
            <div className="p-3 rounded-md border border-[#B7DEC4] bg-[#E6F4EB] space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#194534]">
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
              <div className="w-full h-2.5 rounded-full bg-[#C9DFD0] overflow-hidden">
                <div
                  className="h-full bg-[#268344] transition-all"
                  style={{
                    width:
                      progress.total > 0
                        ? `${Math.round((progress.done / progress.total) * 100)}%`
                        : '0%',
                  }}
                />
              </div>
              {importFinishedMsg && (
                <div className="text-xs font-medium text-[#111815] flex items-start gap-1.5 pt-1">
                  <CheckCircle2 className="w-4 h-4 text-[#268344] shrink-0 mt-0.5" />
                  <span>{importFinishedMsg}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-3 bg-[#EEF4F0] border-t border-[#C3D1C7] pb-safe flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={importing}
            onClick={onClose}
            className="min-h-[42px] px-4 text-xs font-semibold text-[#1E2B24] bg-white border border-[#8FA598] rounded-md hover:bg-[#E6F1EA]"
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
            className="min-h-[42px] px-4 text-xs font-bold text-white bg-[#194534] hover:bg-[#123326] rounded-md disabled:opacity-50"
          >
            {importing
              ? 'Importando...'
              : `Confirmar e importar (${validation?.orderedValidRows.length ?? 0})`}
          </button>
        </div>
      </div>
    </div>
  );
};
