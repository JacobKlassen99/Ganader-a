// Selector personalizado con buscador integrado y estilo limpio coherente

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { getInputBorderClass, ModalShell, UI_LABEL } from './ui';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  required?: boolean;
  emptyOptionLabel?: string;
  disabled?: boolean;
  compact?: boolean;
  error?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  searchPlaceholder = 'Buscar por caravana o detalle...',
  required = false,
  emptyOptionLabel,
  disabled = false,
  compact = false,
  error,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  useBodyScrollLock(open);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const isEmptyRequired = required && !value;

  return (
    <div className="min-w-0">
      <label
        className={
          compact ? 'block text-[12px] font-semibold text-[#334155] mb-1 truncate' : UI_LABEL
        }
      >
        {label}
        {required && <span className="text-[#DC2626] ml-0.5">*</span>}
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={`w-full ${
          compact ? 'h-[38px] px-2.5 text-xs' : 'min-h-[46px] px-3.5 py-2 text-sm'
        } text-left rounded-xl border flex items-center justify-between gap-1.5 transition-colors ${
          open
            ? 'border-[1.5px] border-[#166534] bg-[#D2EBD8] text-[#14532D]'
            : getInputBorderClass({
                hasError: Boolean(error),
                isRequiredEmpty: isEmptyRequired,
              })
        } ${disabled ? 'opacity-60 cursor-not-allowed' : 'hover:border-[#166534]'}`}
      >
        <span
          className={`truncate ${
            open
              ? 'text-[#14532D] font-semibold'
              : selected
                ? 'text-[#0F172A] font-semibold'
                : isEmptyRequired
                  ? 'text-[#1F7A38] font-medium'
                  : 'text-[#64748B] font-medium'
          }`}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 ${
            open ? 'text-[#14532D]' : isEmptyRequired ? 'text-[#1F7A38]' : 'text-[#64748B]'
          }`}
        />
      </button>

      {error && <p className="mt-1 text-[11px] font-medium text-[#C81E1E]">{error}</p>}

      <ModalShell
        open={open}
        title={label}
        maxWidthClass="sm:max-w-md"
        compact
        onClose={() => setOpen(false)}
      >
        <div className="shrink-0 p-3 bg-[#F8FAFC] border-b border-[#EDF0F4]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-[40px] pl-9 pr-3 py-1.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] border border-[#D7DCE3] rounded-xl bg-white focus:outline-none focus:border-[#166534] focus:ring-2 focus:ring-[#166534]/15"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-[#E4E7EC] pb-safe">
          {emptyOptionLabel && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className={`w-full min-h-[44px] px-4 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                value === '' ? 'bg-[#B9DFC3]' : 'bg-white hover:bg-[#F4FBF6]'
              }`}
            >
              <span
                className={`text-sm ${
                  value === '' ? 'font-semibold text-[#14532D]' : 'font-medium text-[#475569]'
                }`}
              >
                {emptyOptionLabel}
              </span>
              {value === '' && <Check className="w-4 h-4 text-[#14532D] shrink-0 stroke-[2.6]" />}
            </button>
          )}

          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs font-medium text-[#64748B]">
              No se encontraron coincidencias.
            </div>
          ) : (
            filtered.map((opt) => {
              const isSel = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[46px] px-4 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                    isSel ? 'bg-[#B9DFC3]' : 'bg-white hover:bg-[#F4FBF6]'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`text-sm truncate ${
                        isSel ? 'font-semibold text-[#14532D]' : 'font-semibold text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </div>
                    {opt.sublabel && (
                      <div
                        className={`text-xs truncate mt-0.5 ${
                          isSel ? 'text-[#14532D]/80' : 'text-[#64748B]'
                        }`}
                      >
                        {opt.sublabel}
                      </div>
                    )}
                  </div>
                  {isSel && <Check className="w-4 h-4 text-[#14532D] shrink-0 stroke-[2.6]" />}
                </button>
              );
            })
          )}
        </div>
      </ModalShell>
    </div>
  );
};
