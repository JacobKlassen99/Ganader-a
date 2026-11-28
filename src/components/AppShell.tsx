// Estructura principal de navegación: encabezado compacto + barra inferior fija en móvil + menú lateral en escritorio

import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  ClipboardList,
  CloudOff,
  Home,
  List,
  RefreshCw,
  Settings,
  Wifi,
} from 'lucide-react';
import type { ActiveTab, GanaderiaId, SyncStatusSnapshot } from '../types/domain';
import { GANADERIAS_FIJAS } from '../types/domain';
import { getGanaderiaNombre } from '../utils/format';

interface AppShellProps {
  ganaderiaId: GanaderiaId;
  onChangeGanaderia: (id: GanaderiaId) => void;
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  syncStatus: SyncStatusSnapshot;
  onOpenSyncModal: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'inicio', label: 'Inicio', icon: Home },
  { id: 'ganado', label: 'Ganado', icon: List },
  { id: 'registros', label: 'Registros', icon: ClipboardList },
  { id: 'reportes', label: 'Reportes', icon: BarChart3 },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  ganaderiaId,
  onChangeGanaderia,
  activeTab,
  onChangeTab,
  syncStatus,
  onOpenSyncModal,
  children,
}) => {
  const otherGanaderia = GANADERIAS_FIJAS.find((g) => g.id !== ganaderiaId)!;
  const isOnline = syncStatus.browserOnline && syncStatus.backendReachable;

  const renderSyncLabel = () => {
    if (syncStatus.isSyncing) {
      return syncStatus.pendingCount > 0
        ? `Sincronizando · ${syncStatus.pendingCount}`
        : 'Sincronizando';
    }
    if (syncStatus.conflictCount > 0) {
      return `Conflicto · ${syncStatus.conflictCount}`;
    }
    if (!isOnline) {
      return syncStatus.pendingCount > 0
        ? `Sin conexión · ${syncStatus.pendingCount}`
        : 'Sin conexión';
    }
    return syncStatus.pendingCount > 0
      ? `En línea · ${syncStatus.pendingCount} pend.`
      : 'En línea';
  };

  const renderSyncIcon = () => {
    if (syncStatus.isSyncing) {
      return <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#194534]" />;
    }
    if (syncStatus.conflictCount > 0) {
      return <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C]" />;
    }
    if (!isOnline) {
      return <CloudOff className="w-3.5 h-3.5 text-[#A66B20]" />;
    }
    return <Wifi className="w-3.5 h-3.5 text-[#268344]" />;
  };

  const syncButtonClasses = syncStatus.conflictCount > 0
    ? 'border-[#F2B8B8] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
    : syncStatus.isSyncing
      ? 'border-[#9AB5A4] bg-[#E6F1EA] text-[#194534]'
      : !isOnline
        ? 'border-[#E4C392] bg-[#FBF2E4] text-[#A66B20] hover:bg-[#F6E6CE]'
        : 'border-[#9BD1AE] bg-[#E6F4EB] text-[#268344] hover:bg-[#D5ECDD]';

  return (
    <div className="min-h-dvh bg-[#F4F7F5] text-[#111815] flex flex-col md:flex-row">
      {/* Navegación lateral en escritorio */}
      <aside className="no-print hidden md:flex md:flex-col md:w-56 md:shrink-0 border-r border-[#C3D1C7] bg-white sticky top-0 h-dvh">
        <div className="h-[52px] px-4 bg-[#194534] border-b border-[#123326] flex items-center justify-between gap-2">
          <span className="text-sm font-bold tracking-tight text-white whitespace-nowrap">
            Ganadería
          </span>
          <span className="text-xs font-medium text-[#D2E6DA] truncate max-w-[110px]">
            {getGanaderiaNombre(ganaderiaId)}
          </span>
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`w-full min-h-[42px] px-3 py-2 rounded-md text-sm flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#194534] text-white font-bold'
                    : 'text-[#1E2B24] font-medium hover:bg-[#E6F1EA] hover:text-[#194534]'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'stroke-[2.25]' : 'stroke-[1.9]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#C3D1C7] bg-[#F4F7F5]">
          <button
            type="button"
            onClick={() => onChangeGanaderia(otherGanaderia.id)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-md border border-[#9AB5A4] bg-white hover:bg-[#E6F1EA] text-xs font-semibold text-[#194534] flex items-center justify-between gap-2 transition-colors"
          >
            <span className="truncate">Cambiar a {otherGanaderia.nombre}</span>
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0 text-[#194534]" />
          </button>
        </div>
      </aside>

      {/* Columna principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Encabezado compacto (<= 52px) */}
        <header className="no-print fixed top-0 left-0 right-0 md:sticky md:top-0 z-30 h-[52px] shrink-0 bg-white border-b border-[#BACBC0] px-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <select
              aria-label="Cambiar ganadería"
              value={ganaderiaId}
              onChange={(e) => onChangeGanaderia(e.target.value as GanaderiaId)}
              className="min-h-[38px] w-44 sm:w-52 pl-3 pr-8 py-1 text-sm sm:text-base font-bold text-[#194534] bg-[#E6F1EA] border border-[#9AB5A4] rounded-md focus:outline-none focus:border-[#194534] cursor-pointer"
            >
              {GANADERIAS_FIJAS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Indicador de conexión y sincronización con color semántico */}
          <button
            type="button"
            onClick={onOpenSyncModal}
            className={`min-h-[36px] px-2.5 py-1 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${syncButtonClasses}`}
          >
            {renderSyncIcon()}
            <span className="tabular-nums">{renderSyncLabel()}</span>
          </button>
        </header>

        {/* Contenido principal con espacio garantizado bajo encabezado fijo y sobre navegación inferior */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 pt-[64px] md:pt-5 pb-[calc(82px+env(safe-area-inset-bottom,0px))] md:pb-8 print-container">
          {children}
        </main>
      </div>

      {/* Navegación inferior fija en móvil */}
      <nav
        aria-label="Navegación principal"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t-2 border-[#C3D1C7] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px] px-1 py-1 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-md min-h-[48px] transition-colors ${
                  active
                    ? 'bg-[#E2F0E6] text-[#194534] font-bold'
                    : 'text-[#3D4C44] font-medium hover:bg-[#F4F7F5]'
                }`}
              >
                <Icon className={`w-[22px] h-[22px] ${active ? 'stroke-[2.35]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] leading-tight whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
