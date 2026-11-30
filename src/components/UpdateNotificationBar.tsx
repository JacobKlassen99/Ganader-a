// Notificación superior de nueva versión disponible (amarillo dorado con botón de cierre solo para la sesión actual)

import React, { useEffect, useState } from 'react';
import { ArrowUpCircle, ChevronRight, RefreshCw, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

// Estado en memoria solo para la sesión actual (se restablece automáticamente al volver a abrir la app)
let dismissedInSession = false;
const sessionDismissListeners = new Set<() => void>();

function dismissUpdateNoticeForSession(): void {
  dismissedInSession = true;
  sessionDismissListeners.forEach((listener) => listener());
}

export const UpdateNotificationBar: React.FC = () => {
  const { needsRefresh, applySwUpdate } = usePWAInstall();
  const [updating, setUpdating] = useState(false);
  const [dismissed, setDismissed] = useState(dismissedInSession);

  useEffect(() => {
    const syncDismissed = () => setDismissed(dismissedInSession);
    sessionDismissListeners.add(syncDismissed);
    return () => {
      sessionDismissListeners.delete(syncDismissed);
    };
  }, []);

  if (!needsRefresh || dismissed) return null;

  const handleUpdateClick = async () => {
    setUpdating(true);
    try {
      await applySwUpdate();
    } catch {
      setUpdating(false);
    }
  };

  const handleDismiss = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    dismissUpdateNoticeForSession();
  };

  return (
    <div
      role="region"
      aria-label="Actualización disponible"
      className="w-full bg-[#FDE68A] border-b border-[#D4A017] flex items-stretch shadow-sm z-20 shrink-0"
    >
      <button
        type="button"
        onClick={() => void handleUpdateClick()}
        disabled={updating}
        className="flex-1 min-w-0 pl-3.5 pr-2 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#F7DC72] active:bg-[#F3D258] transition-colors cursor-pointer text-left disabled:opacity-80"
        aria-label="Nueva versión disponible. Presiona aquí para actualizar."
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {updating ? (
            <RefreshCw className="w-5 h-5 animate-spin shrink-0 text-[#854D0E]" />
          ) : (
            <ArrowUpCircle className="w-5 h-5 shrink-0 text-[#854D0E] stroke-[2.2]" />
          )}
          <div className="min-w-0 leading-tight">
            <div className="text-[13.5px] sm:text-[14px] font-bold tracking-tight text-[#713F12]">
              {updating ? 'Actualizando...' : '¡Nueva versión disponible!'}
            </div>
            <div className="text-[12px] font-medium text-[#854D0E] truncate">
              {updating ? 'Por favor espere un momento' : 'Presiona aquí para actualizar'}
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 shrink-0 text-[#854D0E] stroke-[2.4]" />
      </button>

      <button
        type="button"
        onClick={handleDismiss}
        disabled={updating}
        className="min-w-[44px] min-h-[44px] px-2.5 flex items-center justify-center border-l border-[#D4A017]/35 text-[#854D0E] hover:bg-[#F7DC72] active:bg-[#F3D258] transition-colors cursor-pointer shrink-0 disabled:opacity-40"
        aria-label="Cerrar notificación de actualización"
        title="Cerrar aviso"
      >
        <X className="w-4 h-4 stroke-[2.4]" />
      </button>
    </div>
  );
};
