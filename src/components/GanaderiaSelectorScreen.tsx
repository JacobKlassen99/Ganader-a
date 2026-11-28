// Pantalla inicial de selección entre las dos ganaderías fijas: George y Klas Rempel

import React from 'react';
import { ArrowRight, CloudOff, Wifi } from 'lucide-react';
import type { GanaderiaId, SyncStatusSnapshot } from '../types/domain';
import { GANADERIAS_FIJAS } from '../types/domain';
import { useGanaderiaCounts } from '../hooks/useGanaderiaData';
import { formatInteger } from '../utils/format';
import { BovineIcon } from './BovineIcon';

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
    <div className="min-h-dvh bg-[#F4F7F5] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-xl w-full mx-auto flex-1 flex flex-col justify-center">
        <div className="mb-6">
          <p className="text-xs font-bold text-[#268344] mb-1">
            Gestión y seguimiento bovino
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#194534]">
            Seleccionar ganadería
          </h1>
          <p className="text-sm text-[#3D4C44] mt-1.5">
            Cada ganadería mantiene su inventario, genealogía, pesajes, observaciones y reportes completamente separados.
          </p>
        </div>

        <div className="space-y-3">
          {GANADERIAS_FIJAS.map((g, idx) => {
            const c = counts?.[g.id];
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelect(g.id)}
                className="w-full p-4 rounded-lg border-2 border-[#BDD0C4] bg-white hover:border-[#194534] hover:bg-[#E6F1EA]/40 text-left flex items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <BovineIcon sexo={idx === 0 ? 'Macho' : 'Hembra'} size="md" />
                  <div className="min-w-0">
                    <div className="text-base font-bold text-[#111815] truncate">
                      {g.nombre}
                    </div>
                    <div className="text-xs font-medium text-[#3D4C44] mt-0.5 tabular-nums">
                      {c
                        ? `${formatInteger(c.existentes)} existentes · ${formatInteger(c.total)} en historial`
                        : 'Abrir registros locales'}
                    </div>
                  </div>
                </div>
                <div className="w-9 h-9 rounded-md bg-[#194534] text-white flex items-center justify-center shrink-0">
                  <ArrowRight className="w-5 h-5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-xl w-full mx-auto pt-5 flex items-center justify-between border-t border-[#C3D1C7] text-xs font-semibold">
        <button
          type="button"
          onClick={onOpenSync}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border min-h-[36px] ${
            isOnline
              ? 'border-[#9BD1AE] bg-[#E6F4EB] text-[#268344]'
              : 'border-[#E4C392] bg-[#FBF2E4] text-[#A66B20]'
          }`}
        >
          {isOnline ? (
            <Wifi className="w-3.5 h-3.5" />
          ) : (
            <CloudOff className="w-3.5 h-3.5" />
          )}
          <span>
            {syncStatus.isSyncing
              ? 'Sincronizando…'
              : isOnline
                ? 'En línea'
                : 'Sin conexión'}
            {syncStatus.pendingCount > 0 ? ` · ${syncStatus.pendingCount} pendientes` : ''}
          </span>
        </button>
        <span className="text-[#3D4C44]">Datos locales disponibles</span>
      </div>
    </div>
  );
};
