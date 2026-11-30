// Pantalla inicial de selección entre las dos ganaderías fijas: George y Klas Rempel

import React from 'react';
import { ChevronRight, CloudOff, RefreshCw, Wifi } from 'lucide-react';
import type { GanaderiaId, SyncStatusSnapshot } from '../types/domain';
import { GANADERIAS_FIJAS } from '../types/domain';
import { useGanaderiaCounts } from '../hooks/useGanaderiaData';
import { formatInteger } from '../utils/format';
import { UpdateNotificationBar } from './UpdateNotificationBar';
import maleImg from '../assets/images/bovine_male_3d_1795829033556.jpg';
import femaleImg from '../assets/images/bovine_female_3d_1795829034666.jpg';

interface GanaderiaSelectorScreenProps {
  onSelect: (id: GanaderiaId) => void;
  syncStatus: SyncStatusSnapshot;
  onOpenSync: () => void;
}

export const GanaderiaSelectorScreen: React.FC<GanaderiaSelectorScreenProps> = ({
  onSelect,
  syncStatus,
  onOpenSync,
}) => {
  const { data: counts } = useGanaderiaCounts();
  const isOnline = syncStatus.backendReachable && syncStatus.browserOnline;

  return (
    <div className="min-h-dvh bg-[#F6F7F9] flex flex-col">
      {/* Encabezado limpio estilo referencia */}
      <header className="h-[58px] bg-white border-b border-[#E4E7EC] px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon-192.png"
            alt="Ganadería"
            className="w-8 h-8 rounded-lg object-cover shrink-0"
          />
          <h1 className="text-[19px] font-bold tracking-tight text-[#0F172A]">Ganadería</h1>
        </div>

        <button
          type="button"
          onClick={onOpenSync}
          aria-label={isOnline ? 'En línea' : 'Sin conexión'}
          className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
            !isOnline
              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#C26A0A]'
              : 'border-[#E4E7EC] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
          }`}
        >
          {syncStatus.isSyncing ? (
            <RefreshCw className="w-4 h-4 animate-spin text-[#1F7A38]" />
          ) : isOnline ? (
            <Wifi className="w-4 h-4 text-[#1F7A38]" />
          ) : (
            <CloudOff className="w-4 h-4 text-[#C26A0A]" />
          )}
          <span className="hidden sm:inline">
            {syncStatus.isSyncing ? 'Sincronizando…' : isOnline ? 'En línea' : 'Sin conexión'}
          </span>
          {syncStatus.pendingCount > 0 && (
            <span className="font-data font-bold text-[#C26A0A]">{syncStatus.pendingCount}</span>
          )}
        </button>
      </header>

      {/* Notificación de nueva versión disponible */}
      <UpdateNotificationBar />

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-7 sm:py-12 flex flex-col justify-start">
        <div className="mb-5 px-1">
          <h2 className="text-lg font-bold text-[#0F172A]">Seleccionar ganadería</h2>
          <p className="text-sm text-[#64748B] mt-1">
            Cada ganadería mantiene su inventario, pesajes, observaciones y reportes separados.
          </p>
        </div>

        <div className="space-y-3.5">
          {GANADERIAS_FIJAS.map((g) => {
            const c = counts?.[g.id];
            const imgSrc = g.id === 'george' ? maleImg : femaleImg;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelect(g.id)}
                className="w-full p-4 sm:p-5 rounded-2xl border border-[#E4E7EC] bg-white hover:border-[#1F7A38]/45 text-left flex items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-[#EDF8F0] border border-[#D5EEDB] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                    <img
                      src={imgSrc}
                      alt={g.nombre}
                      className="w-full h-full object-cover rounded-xl"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[17px] font-bold text-[#0F172A] truncate">{g.nombre}</div>
                    <div className="text-[13px] text-[#64748B] mt-0.5 tabular-nums">
                      {c
                        ? `${formatInteger(c.existentes)} existentes, ${formatInteger(c.total)} en historial`
                        : 'Abrir registros locales'}
                    </div>
                  </div>
                </div>

                <span className="w-9 h-9 rounded-xl bg-[#F6F7F9] text-[#475569] flex items-center justify-center shrink-0">
                  <ChevronRight className="w-5 h-5" />
                </span>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};
