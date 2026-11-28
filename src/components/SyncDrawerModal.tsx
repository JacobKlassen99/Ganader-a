// Panel de estado de conexión, cola de operaciones pendientes y resolución de conflictos

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  RefreshCw,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import type { PendingOperation, SyncStatusSnapshot } from '../types/domain';
import { usePendingOperations } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import {
  discardPendingOperation,
  replaceConflictedOperation,
} from '../services/operationQueue';
import { syncEngine } from '../services/syncEngine';
import { formatDateDisplay, formatDateTimeDisplay } from '../utils/dates';
import { getGanaderiaNombre } from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface SyncDrawerModalProps {
  open: boolean;
  onClose: () => void;
  status: SyncStatusSnapshot;
}

const KIND_LABELS: Record<PendingOperation['kind'], string> = {
  create: 'Alta',
  update: 'Edición',
  delete: 'Eliminación',
};

export const SyncDrawerModal: React.FC<SyncDrawerModalProps> = ({
  open,
  onClose,
  status,
}) => {
  const { data: pendingOps = [] } = usePendingOperations();
  const [discardTarget, setDiscardTarget] = useState<PendingOperation | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  useBodyScrollLock(open);

  if (!open) return null;

  const handleSyncNow = async () => {
    await syncEngine.syncNow({ manual: true });
  };

  const handleConfirmFlagAndRetry = async (
    op: PendingOperation,
    flag: 'reuseCaravana' | 'confirmDuplicate'
  ) => {
    setResolvingId(op.id);
    try {
      await replaceConflictedOperation(op.id, {
        data: { ...op.data, [flag]: true },
      });
      await syncEngine.refreshCountsFromDb();
      await syncEngine.syncNow({ manual: true });
    } finally {
      setResolvingId(null);
    }
  };

  const handleRetryWithServerVersion = async (op: PendingOperation) => {
    const details = op.conflictDetails as Record<string, unknown> | null;
    const serverRow =
      details && typeof details === 'object' && details.serverRecord && typeof details.serverRecord === 'object'
        ? (details.serverRecord as Record<string, unknown>)
        : details;
    const serverVersion =
      serverRow && typeof serverRow.version === 'number'
        ? serverRow.version
        : serverRow && typeof serverRow.version === 'string' && Number(serverRow.version)
          ? Number(serverRow.version)
          : undefined;

    if (serverVersion === undefined) return;
    setResolvingId(op.id);
    try {
      await replaceConflictedOperation(op.id, {
        baseVersion: serverVersion,
      });
      await syncEngine.refreshCountsFromDb();
      await syncEngine.syncNow({ manual: true });
    } finally {
      setResolvingId(null);
    }
  };

  const handleConfirmDiscard = async () => {
    if (!discardTarget) return;
    await discardPendingOperation(discardTarget.id);
    await syncEngine.refreshCountsFromDb();
    setDiscardTarget(null);
  };

  const isOnline = status.backendReachable && status.browserOnline;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-xl sm:rounded-lg border border-[#BDD0C4] max-h-[85dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 py-3 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#194534] shrink-0" />
            <h2 className="text-sm font-bold text-[#194534]">Sincronización</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#194534] hover:bg-[#D5E7DC]"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Estado y Sincronizar ahora */}
        <div
          className={`shrink-0 px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${
            isOnline
              ? 'bg-[#E6F4EB] border-[#B7DEC4]'
              : 'bg-[#FBF2E4] border-[#E7C999]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-[#268344] shrink-0" />
            ) : (
              <CloudOff className="w-4 h-4 text-[#A66B20] shrink-0" />
            )}
            <div className="min-w-0">
              <div
                className={`text-xs font-bold ${
                  isOnline ? 'text-[#194534]' : 'text-[#A66B20]'
                }`}
              >
                {status.isSyncing
                  ? 'Sincronizando…'
                  : isOnline
                    ? 'En línea'
                    : 'Sin conexión'}
              </div>
              <div className="text-xs text-[#3D4C44] mt-0.5">
                Última sincronización:{' '}
                <span className="font-data font-semibold">
                  {status.lastSyncAt ? formatDateTimeDisplay(status.lastSyncAt) : 'Sin sincronización previa'}
                </span>
              </div>
              {!isOnline &&
                !status.isSyncing &&
                status.backendMessage &&
                status.backendMessage !== 'Sin conexión a Internet.' && (
                  <div className="text-[11px] font-medium text-[#8A5413] mt-1 break-words">
                    {status.backendMessage}
                  </div>
                )}
            </div>
          </div>

          <button
            type="button"
            disabled={status.isSyncing}
            onClick={handleSyncNow}
            className="min-h-[38px] px-3.5 py-1.5 rounded-md bg-[#194534] hover:bg-[#123326] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${status.isSyncing ? 'animate-spin' : ''}`} />
            Sincronizar ahora
          </button>
        </div>

        {/* Lista de operaciones pendientes y conflictos */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-[#CFDCD3]">
          {pendingOps.length === 0 ? (
            <div className="px-4 py-6 text-center space-y-1">
              <CheckCircle2 className="w-7 h-7 text-[#268344] mx-auto mb-1" />
              <p className="text-sm font-bold text-[#111815]">
                {status.lastSyncAt ? 'Todo sincronizado' : 'Sin sincronización previa confirmada'}
              </p>
              <p className="text-xs font-medium text-[#3D4C44]">0 pendientes</p>
            </div>
          ) : (
            pendingOps.map((op) => {
              const isConflict = op.status === 'conflict';
              const detailsObj =
                op.conflictDetails && typeof op.conflictDetails === 'object'
                  ? (op.conflictDetails as Record<string, unknown>)
                  : null;
              const serverRecord =
                detailsObj && detailsObj.serverRecord && typeof detailsObj.serverRecord === 'object'
                  ? (detailsObj.serverRecord as Record<string, unknown>)
                  : detailsObj;

              return (
                <div key={op.id} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs text-[#3D4C44] flex items-center flex-wrap gap-1.5">
                        <span className="font-bold text-[#194534]">
                          {getGanaderiaNombre(op.ganaderiaId)}
                        </span>
                        <span>·</span>
                        <span>{op.table}</span>
                        <span>·</span>
                        <span>{KIND_LABELS[op.kind]}</span>
                      </div>
                      <div className="text-sm font-semibold text-[#111815] mt-0.5">
                        {op.summary}
                      </div>
                    </div>

                    <span
                      className={`text-xs font-bold whitespace-nowrap shrink-0 ${
                        isConflict
                          ? 'text-[#B91C1C]'
                          : op.status === 'in_flight'
                            ? 'text-[#2563A6]'
                            : 'text-[#A66B20]'
                      }`}
                    >
                      {isConflict
                        ? `Conflicto (${op.lastErrorCode})`
                        : op.status === 'in_flight'
                          ? 'Enviando…'
                          : 'Pendiente'}
                    </span>
                  </div>

                  {op.lastErrorMessage && (
                    <div className="text-xs font-medium text-[#B91C1C] flex items-start gap-1.5 bg-[#FEF2F2] border border-[#F2B8B8] rounded-md px-2.5 py-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{op.lastErrorMessage}</span>
                    </div>
                  )}

                  {isConflict && (
                    <div className="text-xs bg-[#F4F7F5] border border-[#BDD0C4] rounded-md p-2.5 space-y-1.5">
                      <div className="font-bold text-[#1E2B24]">Datos pendientes:</div>
                      <div className="font-data text-[11px] text-[#3D4C44] break-all">
                        {JSON.stringify(op.data)}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {isConflict && op.lastErrorCode === 'REUSE' && (
                      <button
                        type="button"
                        disabled={resolvingId === op.id}
                        onClick={() => handleConfirmFlagAndRetry(op, 'reuseCaravana')}
                        className="px-3 py-1.5 text-xs font-bold bg-[#194534] text-white rounded-md hover:bg-[#123326]"
                      >
                        Confirmar reutilización de caravana
                      </button>
                    )}

                    {isConflict && op.lastErrorCode === 'DUPLICATE' && (
                      <button
                        type="button"
                        disabled={resolvingId === op.id}
                        onClick={() => handleConfirmFlagAndRetry(op, 'confirmDuplicate')}
                        className="px-3 py-1.5 text-xs font-bold bg-[#194534] text-white rounded-md hover:bg-[#123326]"
                      >
                        Confirmar pesaje duplicado
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDiscardTarget(op)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] bg-white border border-[#F2B8B8] rounded-md hover:bg-[#FEF2F2] inline-flex items-center gap-1 ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Descartar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <ConfirmModal
        open={!!discardTarget}
        title="Descartar operación pendiente"
        message={
          discardTarget
            ? `¿Desea eliminar permanentemente la operación local "${discardTarget.summary}"? Este cambio no se enviará al servidor.`
            : ''
        }
        confirmLabel="Descartar cambio"
        variant="danger"
        onConfirm={handleConfirmDiscard}
        onCancel={() => setDiscardTarget(null)}
      />
    </div>
  );
};
