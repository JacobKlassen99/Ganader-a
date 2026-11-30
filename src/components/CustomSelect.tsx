// Selector desplegable personalizado con portal, posicionamiento inteligente, contraste alto y navegación por teclado

import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import type { IconComponent } from '../utils/theme';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  icon?: IconComponent;
  iconClassName?: string;
  textClassName?: string;
}

export interface CustomSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly CustomSelectOption<T>[];
  placeholder?: string;
  ariaLabel?: string;
  compact?: boolean;
  isHighlighted?: boolean;
  hasError?: boolean;
  disabled?: boolean;
  preserveSelectedColor?: boolean;
  minMenuWidth?: number;
  className?: string;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function CustomSelect<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  ariaLabel,
  compact = false,
  isHighlighted = false,
  hasError = false,
  disabled = false,
  preserveSelectedColor = false,
  minMenuWidth = 176,
  className = '',
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value]
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const computeCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;
    const gap = 5;

    const targetWidth = Math.min(Math.max(rect.width, minMenuWidth), vw - margin * 2);
    const left = Math.max(margin, Math.min(rect.left, vw - targetWidth - margin));

    const itemHeight = 42;
    const estimatedHeight = Math.min(options.length * itemHeight + 6, 268);

    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;

    const openUp = spaceBelow < Math.min(estimatedHeight, 180) && spaceAbove > spaceBelow;

    if (openUp) {
      setCoords({
        bottom: vh - rect.top + gap,
        left,
        width: targetWidth,
        maxHeight: Math.max(120, Math.min(268, spaceAbove)),
        placement: 'top',
      });
    } else {
      setCoords({
        top: rect.bottom + gap,
        left,
        width: targetWidth,
        maxHeight: Math.max(120, Math.min(268, spaceBelow)),
        placement: 'bottom',
      });
    }
  }, [minMenuWidth, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    computeCoords();
    setFocusedIndex(selectedIndex >= 0 ? selectedIndex : 0);
  }, [open, computeCoords, selectedIndex]);

  useEffect(() => {
    if (!open) return;

    const handlePointerOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1) % options.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 + options.length) % options.length);
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        setFocusedIndex(0);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        setFocusedIndex(options.length - 1);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const opt = options[focusedIndex];
        if (opt) {
          onChange(opt.value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    const handleScrollOrResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      computeCoords();
    };

    document.addEventListener('mousedown', handlePointerOutside, true);
    document.addEventListener('touchstart', handlePointerOutside, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerOutside, true);
      document.removeEventListener('touchstart', handlePointerOutside, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, options, focusedIndex, onChange, computeCoords]);

  const SelectedIcon = selectedOption?.icon;

  const triggerToneClasses = open
    ? 'border-[1.5px] border-[#166534] bg-[#D2EBD8] text-[#14532D]'
    : hasError
      ? 'border border-[#DC2626] bg-[#FEF2F2]/60 text-[#0F172A]'
      : isHighlighted
        ? 'border-[1.5px] border-[#166534] bg-[#EDF8F0] text-[#14532D]'
        : 'border border-[#D7DCE3] bg-white hover:border-[#94A3B8] text-[#0F172A]';

  const triggerTextColor =
    open
      ? 'text-[#14532D]'
      : preserveSelectedColor && selectedOption?.textClassName
        ? selectedOption.textClassName
        : isHighlighted
          ? 'text-[#14532D]'
          : selectedOption
            ? 'text-[#0F172A]'
            : 'text-[#94A3B8]';

  const triggerIconColor =
    preserveSelectedColor && selectedOption?.iconClassName
      ? selectedOption.iconClassName
      : open || isHighlighted
        ? 'text-[#14532D]'
        : selectedOption?.iconClassName || 'text-[#475569]';

  return (
    <div className={`relative w-full min-w-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`w-full ${
          compact ? 'h-[38px] px-2.5 text-xs' : 'min-h-[42px] px-3 text-[13px]'
        } rounded-xl font-semibold flex items-center justify-between gap-1.5 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus:outline-none ${triggerToneClasses}`}
      >
        <span className={`inline-flex items-center gap-1.5 min-w-0 truncate ${triggerTextColor}`}>
          {SelectedIcon && (
            <SelectedIcon
              className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 stroke-[2.2] ${triggerIconColor}`}
            />
          )}
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 transition-transform ${
            open ? 'rotate-180 text-[#14532D]' : isHighlighted ? 'text-[#14532D]' : 'text-[#64748B]'
          }`}
        />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
            }}
            onClick={(e) => e.stopPropagation()}
            className="z-[70] bg-white border-[1.5px] border-[#166534] rounded-xl shadow-[0_12px_30px_-6px_rgba(15,23,42,0.18),0_4px_12px_-4px_rgba(15,23,42,0.08)] overflow-y-auto overscroll-contain divide-y divide-[#E4E7EC]"
          >
            {options.map((opt, idx) => {
              const selected = opt.value === value;
              const isFocused = idx === focusedIndex;
              const OptIcon = opt.icon;

              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setFocusedIndex(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`w-full min-h-[40px] px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'bg-[#B9DFC3] text-[#14532D] font-semibold'
                      : isFocused
                        ? 'bg-[#F4FBF6] text-[#0F172A] font-medium'
                        : 'bg-white text-[#1E293B] font-medium hover:bg-[#F4FBF6]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    {OptIcon && (
                      <OptIcon
                        className={`w-4 h-4 shrink-0 stroke-[2.2] ${
                          opt.iconClassName
                            ? opt.iconClassName
                            : selected
                              ? 'text-[#14532D]'
                              : 'text-[#64748B]'
                        }`}
                      />
                    )}
                    <span
                      className={`text-[13px] leading-snug truncate ${
                        selected
                          ? 'text-[#14532D] font-semibold'
                          : opt.textClassName || 'text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </span>
                  {selected && (
                    <Check className="w-4 h-4 text-[#14532D] shrink-0 stroke-[2.6]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
