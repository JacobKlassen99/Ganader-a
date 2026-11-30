// Primitivas visuales centralizadas para mantener coherencia en toda la aplicación Ganadería

import React from 'react';
import { X } from 'lucide-react';
import { TONE_STYLES, type IconComponent, type SemanticTone } from '../utils/theme';

export const UI_CARD =
  'bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden';

export const UI_DIVIDER_LIST = 'divide-y divide-[#EDF0F4]';

export const UI_LABEL =
  'block text-[13px] font-semibold text-[#1E293B] mb-1.5';

export const UI_INPUT_BASE =
  'w-full min-h-[46px] px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] rounded-xl border bg-white focus:outline-none focus:border-[#1F7A38] focus:ring-2 focus:ring-[#1F7A38]/15 transition-colors';

export function getInputBorderClass(options?: {
  hasError?: boolean;
  isRequiredEmpty?: boolean;
  isHighlighted?: boolean;
}): string {
  if (options?.hasError) {
    return 'border-[#DC2626] bg-[#FEF2F2]/60';
  }
  if (options?.isRequiredEmpty) {
    return 'border-[#86D29E] bg-[#F4FBF6]';
  }
  if (options?.isHighlighted) {
    return 'border-[#1F7A38] bg-[#F4FBF6] text-[#1F7A38]';
  }
  return 'border-[#D7DCE3] bg-white';
}

export const UI_BTN_PRIMARY =
  'min-h-[44px] px-5 py-2 rounded-xl bg-[#1F7A38] hover:bg-[#17602B] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-55 whitespace-nowrap';

export const UI_BTN_SECONDARY =
  'min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#F8FAFC] text-[#1E293B] border border-[#D7DCE3] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-55 whitespace-nowrap';

export const UI_BTN_DANGER =
  'min-h-[44px] px-4 py-2 rounded-xl bg-[#C81E1E] hover:bg-[#A61818] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-55 whitespace-nowrap';

export const UI_BTN_DANGER_SOFT =
  'min-h-[44px] px-4 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#C81E1E] border border-[#FECACA] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-55 whitespace-nowrap';

interface IconBoxProps {
  icon: IconComponent;
  tone?: SemanticTone;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const IconBox: React.FC<IconBoxProps> = ({
  icon: Icon,
  tone = 'green',
  size = 'md',
  className = '',
}) => {
  const palette = TONE_STYLES[tone];
  const dims =
    size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : size === 'md'
        ? 'w-10 h-10 rounded-xl'
        : size === 'sm'
          ? 'w-8 h-8 rounded-lg'
          : 'w-7 h-7 rounded-lg';

  const iconSize =
    size === 'lg'
      ? 'w-6 h-6'
      : size === 'md'
        ? 'w-5 h-5'
        : size === 'sm'
          ? 'w-4 h-4'
          : 'w-3.5 h-3.5';

  return (
    <span
      className={`${dims} border flex items-center justify-center shrink-0 ${palette.bgSoftClass} ${palette.borderClass} ${palette.textClass} ${className}`}
    >
      <Icon className={`${iconSize} stroke-[2]`} />
    </span>
  );
};

interface SectionLabelProps {
  children: React.ReactNode;
  right?: React.ReactNode;
}

export const SectionLabel: React.FC<SectionLabelProps> = ({ children, right }) => (
  <div className="flex items-center justify-between gap-2 px-1 mb-2">
    <h2 className="text-[13px] font-semibold text-[#475569]">{children}</h2>
    {right}
  </div>
);

interface ModalShellProps {
  open: boolean;
  title: string;
  subtitle?: string;
  icon?: IconComponent;
  iconTone?: SemanticTone;
  maxWidthClass?: string;
  compact?: boolean;
  disabledClose?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  open,
  title,
  subtitle,
  icon,
  iconTone = 'green',
  maxWidthClass = 'sm:max-w-lg',
  compact = false,
  disabledClose = false,
  onClose,
  children,
}) => {
  React.useEffect(() => {
    if (!open || disabledClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, disabledClose, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={() => !disabledClose && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidthClass} bg-white rounded-t-2xl sm:rounded-2xl border border-[#E4E7EC] max-h-[92dvh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`shrink-0 bg-white border-b border-[#EDF0F4] flex items-center justify-between gap-2.5 ${
            compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && <IconBox icon={icon} tone={iconTone} size={compact ? 'xs' : 'sm'} />}
            <div className="min-w-0">
              <h2
                className={`${
                  compact ? 'text-[15px]' : 'text-[15px] sm:text-base'
                } font-bold text-[#0F172A] truncate leading-tight`}
              >
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-[#64748B] truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={disabledClose}
            onClick={onClose}
            className={`${
              compact ? 'min-h-[34px] min-w-[34px]' : 'min-h-[38px] min-w-[38px]'
            } flex items-center justify-center rounded-xl border border-[#E4E7EC] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors shrink-0`}
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
};
