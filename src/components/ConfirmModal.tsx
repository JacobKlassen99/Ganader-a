// Modal de confirmación personalizado (reemplaza completamente window.confirm y window.alert)

import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { ModalShell, UI_BTN_DANGER, UI_BTN_PRIMARY, UI_BTN_SECONDARY } from './ui';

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

  const confirmClass =
    variant === 'danger'
      ? UI_BTN_DANGER
      : variant === 'warning'
        ? 'min-h-[44px] px-5 py-2 rounded-xl bg-[#C26A0A] hover:bg-[#9E5608] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-55 whitespace-nowrap'
        : UI_BTN_PRIMARY;

  return (
    <ModalShell
      open={open}
      title={title}
      icon={variant === 'default' ? CheckCircle2 : AlertTriangle}
      iconTone={variant === 'danger' ? 'red' : variant === 'warning' ? 'amber' : 'green'}
      maxWidthClass="sm:max-w-md"
      disabledClose={loading}
      onClose={onCancel}
    >
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3">
        <p className="text-sm text-[#334155] leading-relaxed">{message}</p>
        {details}
      </div>

      <div className="shrink-0 px-4 py-3.5 bg-white border-t border-[#EDF0F4] pb-safe flex items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          className={UI_BTN_SECONDARY}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={confirmClass}
        >
          {loading ? 'Procesando...' : confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
};
