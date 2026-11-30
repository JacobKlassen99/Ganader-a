// Panel de estado de conexión, cola de operaciones pendientes y resolución de conflictos

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  RefreshCw,
  Trash2,
  Wifi,
} from 'lucide-react';
import type { PendingOperation, SyncStatusSnapshot } from '../types/domain';
import { usePendingOperations } from '../hooks/useGanaderiaData';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import {
  discardPendingOperation,
  replaceConflictedOperation,
} from '../services/operationQueue';
import { syncEngine } from '../services/syncEngine';
import { formatDateTimeDisplay } from '../utils/dates';
import { getGanaderiaNombre } from '../utils/format';
import { ConfirmModal } from './ConfirmModal';
import { IconBox, ModalShell, UI_BTN_DANGER_SOFT, UI_BTN_PRIMARY } from './ui';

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

  const handleConfirmDiscard = async () => {
    if (!discardTarget) return;
    await discardPendingOperation(discardTarget.id);
    await syncEngine.refreshCountsFromDb();
    setDiscardTarget(null);
  };

  const isOnline = status.backendReachable && status.browserOnline;

  return (
    <>
      <ModalShell
        open={open}
        title="Sincronización"
        icon={RefreshCw}
        iconTone={isOnline ? 'green' : 'amber'}
        maxWidthClass="sm:max-w-lg"
        onClose={onClose}
      >
        {/* Estado actual y acción manual */}
        <div className="shrink-0 px-4 py-3 bg-[#F8FAFC] border-b border-[#EDF0F4] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <IconBox
              icon={isOnline ? Wifi : CloudOff}
              tone={isOnline ? 'green' : 'amber'}
              size="sm"
            />
            <div className="min-w-0">
              <div
                className={`text-sm font-bold ${
                  isOnline ? 'text-[#1F7A38]' : 'text-[#C26A0A]'
                }`}
              >
                {status.isSyncing
                  ? 'Sincronizando…'
                  : isOnline
                    ? 'En línea'
                    : 'Sin conexión'}
              </div>
              <div className="text-xs text-[#64748B] mt-0.5">
                Última sincronización:{' '}
                <span className="font-data font-medium text-[#334155]">
                  {status.lastSyncAt
                    ? formatDateTimeDisplay(status.lastSyncAt)
                    : 'Sin sincronización previa'}
                </span>
              </div>
              {!isOnline &&
                !status.isSyncing &&
                status.backendMessage &&
                status.backendMessage !== 'Sin conexión a Internet.' && (
                  <div className="text-xs text-[#C81E1E] mt-1 break-words font-medium">
                    {status.backendMessage}
                  </div>
                )}
            </div>
          </div>

          <button
            type="button"
            disabled={status.isSyncing}
            onClick={handleSyncNow}
            className={`${UI_BTN_PRIMARY} min-h-[40px] px-4 text-xs`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${status.isSyncing ? 'animate-spin' : ''}`} />
            Sincronizar ahora
          </button>
        </div>

        {/* Lista de operaciones pendientes y conflictos */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-[#EDF0F4] pb-safe">
          {pendingOps.length === 0 ? (
            <div className="px-4 py-6 text-center space-y-1">
              <div className="flex justify-center mb-1">
                <IconBox icon={CheckCircle2} tone="green" size="sm" />
              </div>
              <p className="text-sm font-bold text-[#0F172A]">Todo sincronizado</p>
            </div>
          ) : (
            pendingOps.map((op) => {
              const isConflict = op.status === 'conflict';

              return (
                <div key={op.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs text-[#64748B] flex items-center flex-wrap gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-[#1F7A38]">
                          {getGanaderiaNombre(op.ganaderiaId)}
                        </span>
                        <span>{op.table}</span>
                        <span>{KIND_LABELS[op.kind]}</span>
                      </div>
                      <div className="text-sm font-semibold text-[#0F172A] mt-0.5">
                        {op.summary}
                      </div>
                    </div>

                    <span
                      className={`text-xs font-bold whitespace-nowrap shrink-0 ${
                        isConflict
                          ? 'text-[#C81E1E]'
                          : op.status === 'in_flight'
                            ? 'text-[#2563EB]'
                            : 'text-[#C26A0A]'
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
                    <div className="text-xs font-medium text-[#C81E1E] flex items-start gap-2 bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{op.lastErrorMessage}</span>
                    </div>
                  )}

                  {isConflict && (
                    <div className="text-xs bg-[#F8FAFC] border border-[#E4E7EC] rounded-xl p-3 space-y-1">
                      <div className="font-semibold text-[#334155]">Datos pendientes:</div>
                      <div className="font-data text-[11px] text-[#64748B] break-all">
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
                        className={`${UI_BTN_PRIMARY} min-h-[38px] px-3.5 text-xs`}
                      >
                        Confirmar reutilización de caravana
                      </button>
                    )}

                    {isConflict && op.lastErrorCode === 'DUPLICATE' && (
                      <button
                        type="button"
                        disabled={resolvingId === op.id}
                        onClick={() => handleConfirmFlagAndRetry(op, 'confirmDuplicate')}
                        className={`${UI_BTN_PRIMARY} min-h-[38px] px-3.5 text-xs`}
                      >
                        Confirmar pesaje duplicado
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDiscardTarget(op)}
                      className={`${UI_BTN_DANGER_SOFT} min-h-[38px] px-3 text-xs ml-auto`}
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
      </ModalShell>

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
    </>
  );
};
