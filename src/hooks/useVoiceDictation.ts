// Hook de dictado por voz en español compatible con SpeechRecognition / webkitSpeechRecognition
// En iOS Safari o navegadores sin soporte real, no muestra botones inoperantes y ofrece guía de teclado nativo.

import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}
interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function detectSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  // En iOS Safari/WebView webkitSpeechRecognition suele fallar o ser inconsistente en PWA;
  // en esos dispositivos el dictado nativo del teclado iOS es mucho más confiable.
  if (isIOS) return null;

  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useVoiceDictation(onTranscriptAppend: (text: string) => void) {
  const [supported] = useState<boolean>(() => detectSpeechCtor() !== null);
  const [isIOS] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
  });
  const [isListening, setIsListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const appendRef = useRef(onTranscriptAppend);
  appendRef.current = onTranscriptAppend;

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const start = useCallback(() => {
    const Ctor = detectSpeechCtor();
    if (!Ctor) return;

    setErrorMsg(null);
    try {
      const rec = new Ctor();
      rec.lang = 'es-BO';
      rec.continuous = false;
      rec.interimResults = false;

      rec.onresult = (event) => {
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal && result[0]?.transcript) {
            finalChunk += (finalChunk ? ' ' : '') + result[0].transcript.trim();
          }
        }
        if (finalChunk.trim()) {
          appendRef.current(finalChunk.trim());
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMsg('Permiso de micrófono denegado. Puede usar el dictado del teclado.');
        } else if (event.error === 'network') {
          setErrorMsg('El dictado de voz del navegador requiere conexión en este dispositivo.');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setErrorMsg('No se pudo reconocer el dictado. Intente de nuevo.');
        }
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setErrorMsg('No se pudo iniciar el reconocimiento de voz.');
      setIsListening(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggle = useCallback(() => {
    if (isListening) stop();
    else start();
  }, [isListening, start, stop]);

  return {
    supported,
    isIOS,
    isListening,
    errorMsg,
    toggle,
    stop,
  };
}
