// Selector personalizado con buscador integrado y resaltado verde suave para campos obligatorios vacíos

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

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
    <div>
      <label className="block text-xs font-bold text-[#1E2B24] mb-1">
        {label}
        {required && <span className="text-[#194534] ml-0.5">*</span>}
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={`w-full min-h-[44px] px-3 py-2 text-left text-sm rounded-md border flex items-center justify-between gap-2 transition-colors ${
          error
            ? 'border-[#B91C1C] bg-[#FEF2F2]'
            : isEmptyRequired
              ? 'border-[#6EB586] bg-[#E6F4EB] text-[#111815]'
              : 'border-[#9FB3A6] bg-white text-[#111815]'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : 'hover:border-[#194534]'}`}
      >
        <span className={`truncate ${selected ? 'text-[#111815] font-semibold' : 'text-[#4A5A51]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-[#3D4C44] shrink-0" />
      </button>

      {error && <p className="mt-1 text-xs font-medium text-[#B91C1C]">{error}</p>}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-xl sm:rounded-lg border border-[#BDD0C4] max-h-[82dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-4 py-3 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#194534] truncate">{label}</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#194534] hover:bg-[#D5E7DC]"
                aria-label="Cerrar selector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="shrink-0 p-3 bg-[#F4F7F5] border-b border-[#C3D1C7]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#3D4C44] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full min-h-[42px] pl-9 pr-3 py-1.5 text-sm text-[#111815] placeholder:text-[#5A6B61] border border-[#9FB3A6] rounded-md bg-white focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-[#CFDCD3] pb-safe">
              {emptyOptionLabel && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className={`w-full min-h-[46px] px-4 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[#F2F7F4] ${
                    value === '' ? 'bg-[#E6F1EA]' : ''
                  }`}
                >
                  <span
                    className={`text-sm ${
                      value === '' ? 'font-bold text-[#194534]' : 'font-medium text-[#3D4C44]'
                    }`}
                  >
                    {emptyOptionLabel}
                  </span>
                  {value === '' && <Check className="w-4 h-4 text-[#194534] shrink-0" />}
                </button>
              )}

              {filtered.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs font-medium text-[#3D4C44]">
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
                      className={`w-full min-h-[46px] px-4 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[#F2F7F4] ${
                        isSel ? 'bg-[#E6F1EA]' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-sm truncate ${
                            isSel ? 'font-bold text-[#194534]' : 'font-semibold text-[#111815]'
                          }`}
                        >
                          {opt.label}
                        </div>
                        {opt.sublabel && (
                          <div className="text-xs text-[#3D4C44] truncate">{opt.sublabel}</div>
                        )}
                      </div>
                      {isSel && <Check className="w-4 h-4 text-[#194534] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
