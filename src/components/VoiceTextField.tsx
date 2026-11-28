// Campo de texto con dictado por voz en español (añade al contenido existente sin borrar)

import React from 'react';
import { Mic, Square } from 'lucide-react';
import { useVoiceDictation } from '../hooks/useVoiceDictation';

interface VoiceTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  error?: string;
}

export const VoiceTextField: React.FC<VoiceTextFieldProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Escribir o dictar...',
  rows = 2,
  required = false,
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
      <div className="flex items-center justify-between gap-2 mb-1">
        <label className="text-xs font-bold text-[#1E2B24]">
          {label}
          {required && <span className="text-[#194534] ml-0.5">*</span>}
        </label>

        {supported && (
          <button
            type="button"
            onClick={toggle}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isListening
                ? 'bg-[#B91C1C] text-white'
                : 'bg-[#E6F1EA] text-[#194534] border border-[#A9C2B2] hover:bg-[#D5E7DC]'
            }`}
          >
            {isListening ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                Detener dictado
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" />
                Dictar
              </>
            )}
          </button>
        )}
      </div>

      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 py-2 text-sm text-[#111815] placeholder:text-[#5A6B61] rounded-md border focus:outline-none focus:border-[#194534] focus:ring-1 focus:ring-[#194534]/20 resize-y ${
          error
            ? 'border-[#B91C1C] bg-[#FEF2F2]'
            : isEmptyRequired
              ? 'border-[#6EB586] bg-[#E6F4EB]'
              : 'border-[#9FB3A6] bg-white'
        }`}
      />

      {isListening && (
        <p className="mt-1 text-xs font-semibold text-[#268344]">
          Escuchando en español… el texto dictado se agregará al final.
        </p>
      )}
      {errorMsg && <p className="mt-1 text-xs font-medium text-[#B91C1C]">{errorMsg}</p>}
      {!supported && (
        <p className="mt-1 text-[11px] text-[#3D4C44]">
          {isIOS
            ? 'Para dictar en iPhone/iPad, toque el campo y pulse el micrófono del teclado.'
            : 'Puede dictar usando el micrófono del teclado de su dispositivo.'}
        </p>
      )}
      {error && <p className="mt-1 text-xs font-medium text-[#B91C1C]">{error}</p>}
    </div>
  );
};
