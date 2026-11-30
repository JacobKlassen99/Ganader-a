// Campo de texto con dictado por voz en español integrado dentro del campo (estilo limpio)

import React from 'react';
import { Mic, Square } from 'lucide-react';
import { useVoiceDictation } from '../hooks/useVoiceDictation';
import { getInputBorderClass, UI_LABEL } from './ui';

interface VoiceTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  compact?: boolean;
  error?: string;
}

export const VoiceTextField: React.FC<VoiceTextFieldProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Escribir o dictar...',
  rows = 3,
  required = false,
  compact = false,
  error,
}) => {
  const { supported, isIOS, isListening, errorMsg, toggle } = useVoiceDictation((chunk) => {
    const trimmedExisting = value.trimEnd();
    const next = trimmedExisting ? `${trimmedExisting} ${chunk}` : chunk;
    onChange(next);
  });

  const isEmptyRequired = required && !value.trim();

  return (
    <div>
      <label className={compact ? 'block text-[12px] font-semibold text-[#334155] mb-1' : UI_LABEL}>
        {label}
        {required && <span className="text-[#DC2626] ml-0.5">*</span>}
      </label>

      <div className="relative">
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full ${
            compact ? 'px-2.5 py-1.5 text-xs min-h-[42px]' : 'px-3.5 py-2.5 text-sm'
          } ${
            supported ? (compact ? 'pr-11' : 'pr-13') : ''
          } text-[#0F172A] placeholder:text-[#94A3B8] rounded-xl border focus:outline-none focus:border-[#166534] focus:ring-2 focus:ring-[#166534]/15 resize-y transition-colors ${getInputBorderClass(
            {
              hasError: Boolean(error),
              isRequiredEmpty: isEmptyRequired,
            }
          )}`}
        />

        {supported && (
          <button
            type="button"
            onClick={toggle}
            aria-label={isListening ? 'Detener dictado' : 'Dictar por voz'}
            title={isListening ? 'Detener dictado' : 'Dictar por voz'}
            className={`absolute ${
              compact ? 'right-1.5 bottom-2 w-8 h-8 rounded-lg' : 'right-2.5 bottom-2.5 w-9 h-9 rounded-xl'
            } border flex items-center justify-center transition-colors ${
              isListening
                ? 'bg-[#C81E1E] border-[#C81E1E] text-white'
                : 'bg-[#EDF8F0] border-[#D5EEDB] text-[#1F7A38] hover:bg-[#D2EBD8]'
            }`}
          >
            {isListening ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Mic className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            )}
          </button>
        )}
      </div>

      {isListening && (
        <p className="mt-1 text-xs font-semibold text-[#1F7A38]">
          Escuchando en español… el texto dictado se agregará al final.
        </p>
      )}
      {errorMsg && <p className="mt-1 text-xs font-medium text-[#C81E1E]">{errorMsg}</p>}
      {!supported && !compact && (
        <p className="mt-1 text-[11px] text-[#64748B]">
          {isIOS
            ? 'Para dictar en iPhone/iPad, toque el campo y pulse el micrófono del teclado.'
            : 'Puede dictar usando el micrófono del teclado de su dispositivo.'}
        </p>
      )}
      {error && <p className="mt-1 text-xs font-medium text-[#C81E1E]">{error}</p>}
    </div>
  );
};
