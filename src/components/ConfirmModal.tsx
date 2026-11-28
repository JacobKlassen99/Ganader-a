// Modal de confirmación personalizado (reemplaza completamente window.confirm y window.alert)

import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  details?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'warning' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  details,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'default',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  useBodyScrollLock(open);

  if (!open) return null;

  const confirmStyle =
    variant === 'danger'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
      : variant === 'warning'
        ? 'bg-[#A66B20] hover:bg-[#8A5618] text-white'
        : 'bg-[#194534] hover:bg-[#123326] text-white';

  const headerStyle =
    variant === 'danger'
      ? 'bg-[#FEF2F2] border-b border-[#F2B8B8]'
      : variant === 'warning'
        ? 'bg-[#FBF2E4] border-b border-[#E7C999]'
        : 'bg-[#E6F1EA] border-b border-[#C3D1C7]';

  const titleStyle =
    variant === 'danger'
      ? 'text-[#B91C1C]'
      : variant === 'warning'
        ? 'text-[#A66B20]'
        : 'text-[#194534]';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overscroll-contain"
      onClick={() => !loading && onCancel()}
    >
      <div
        className="w-full max-w-md bg-white rounded-lg border border-[#BDD0C4] max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`shrink-0 px-4 py-3 flex items-center justify-between gap-2 ${headerStyle}`}>
          <div className="flex items-center gap-2 min-w-0">
            {variant !== 'default' && (
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${
                  variant === 'danger' ? 'text-[#B91C1C]' : 'text-[#A66B20]'
                }`}
              />
            )}
            <h3 className={`text-sm font-bold truncate ${titleStyle}`}>{title}</h3>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#1E2B24] hover:bg-black/5"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3">
          <p className="text-sm text-[#1E2B24] leading-relaxed">{message}</p>
          {details}
        </div>

        <div className="shrink-0 px-4 py-3 bg-[#EEF4F0] border-t border-[#C3D1C7] flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold text-[#1E2B24] bg-white border border-[#8FA598] rounded-md hover:bg-[#E6F1EA] whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`min-h-[42px] px-4 py-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap disabled:opacity-60 ${confirmStyle}`}
          >
            {loading ? 'Procesando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
