// Estructura principal de navegación: encabezado blanco compacto, barra inferior fija y menú lateral en escritorio

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Check,
  ChevronDown,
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
import { UpdateNotificationBar } from './UpdateNotificationBar';
import maleImg from '../assets/images/bovine_male_3d_1795829033556.jpg';
import femaleImg from '../assets/images/bovine_female_3d_1795829034666.jpg';

interface AppShellProps {
  ganaderiaId: GanaderiaId;
  onChangeGanaderia: (id: GanaderiaId) => void;
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  syncStatus: SyncStatusSnapshot;
  onOpenSyncModal: () => void;
  sectionTitle?: string;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'inicio', label: 'Inicio', icon: Home },
  { id: 'ganado', label: 'Ganado', icon: List },
  { id: 'registros', label: 'Registros', icon: ClipboardList },
  { id: 'reportes', label: 'Reportes', icon: BarChart3 },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

const TAB_TITLES: Record<ActiveTab, string> = {
  inicio: 'Inicio',
  ganado: 'Ganado',
  registros: 'Registros',
  reportes: 'Reportes',
  ajustes: 'Ajustes',
};

export const AppShell: React.FC<AppShellProps> = ({
  ganaderiaId,
  onChangeGanaderia,
  activeTab,
  onChangeTab,
  syncStatus,
  onOpenSyncModal,
  sectionTitle,
  children,
}) => {
  const otherGanaderia = GANADERIAS_FIJAS.find((g) => g.id !== ganaderiaId)!;
  const isOnline = syncStatus.browserOnline && syncStatus.backendReachable;
  const currentTitle = sectionTitle || TAB_TITLES[activeTab];

  const [herdMenuOpen, setHerdMenuOpen] = useState(false);
  const [alignMenuRight, setAlignMenuRight] = useState(false);
  const herdMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHerdMenuOpen(false);
  }, [activeTab, ganaderiaId, sectionTitle]);

  useEffect(() => {
    if (!herdMenuOpen) return;

    const handlePointerOutside = (e: MouseEvent | TouchEvent) => {
      if (herdMenuRef.current && !herdMenuRef.current.contains(e.target as Node)) {
        setHerdMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHerdMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerOutside);
    document.addEventListener('touchstart', handlePointerOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerOutside);
      document.removeEventListener('touchstart', handlePointerOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [herdMenuOpen]);

  const toggleHerdMenu = () => {
    if (!herdMenuOpen && herdMenuRef.current) {
      const rect = herdMenuRef.current.getBoundingClientRect();
      setAlignMenuRight(rect.left + 216 > window.innerWidth - 12);
    }
    setHerdMenuOpen((prev) => !prev);
  };

  // Regla 10: Color del icono superior según estado exacto
  const renderSyncIcon = () => {
    if (syncStatus.isSyncing) {
      return <RefreshCw className="w-[18px] h-[18px] animate-spin text-[#2563EB]" />;
    }
    if (syncStatus.conflictCount > 0 || syncStatus.connectionState === 'error') {
      return <AlertTriangle className="w-[18px] h-[18px] text-[#C81E1E]" />;
    }
    if (!isOnline || !syncStatus.browserOnline) {
      return <CloudOff className="w-[18px] h-[18px] text-[#64748B]" />;
    }
    if (syncStatus.pendingCount > 0) {
      return <AlertTriangle className="w-[18px] h-[18px] text-[#C26A0A]" />;
    }
    return <Wifi className="w-[18px] h-[18px] text-[#1F7A38]" />;
  };

  const syncTooltip = syncStatus.isSyncing
    ? 'Sincronizando…'
    : syncStatus.conflictCount > 0
      ? `Conflictos: ${syncStatus.conflictCount}`
      : !isOnline
        ? 'Sin conexión a Internet'
        : syncStatus.pendingCount > 0
          ? `Pendientes: ${syncStatus.pendingCount}`
          : 'En línea / Sincronizado';

  const syncBtnTone =
    syncStatus.conflictCount > 0 || syncStatus.connectionState === 'error'
      ? 'border-[#FECACA] bg-[#FEF2F2] text-[#C81E1E]'
      : syncStatus.pendingCount > 0
        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#C26A0A]'
        : !isOnline
          ? 'border-[#E4E7EC] bg-[#F1F5F9] text-[#64748B]'
          : 'border-[#E4E7EC] bg-white text-[#1E293B] hover:bg-[#F8FAFC]';

  return (
    <div className="min-h-dvh bg-[#F6F7F9] text-[#0F172A] flex flex-col md:flex-row">
      {/* Navegación lateral limpia en escritorio */}
      <aside className="no-print hidden md:flex md:flex-col md:w-60 md:shrink-0 border-r border-[#E4E7EC] bg-white sticky top-0 h-dvh">
        <div className="h-[58px] px-4 border-b border-[#EDF0F4] flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#EDF8F0] border border-[#D5EEDB] flex items-center justify-center text-[#1F7A38] font-bold text-xs">
            G
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Ganadería
            </div>
            <div className="text-xs font-medium text-[#64748B] truncate">
              {getGanaderiaNombre(ganaderiaId)}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-sm flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EDF8F0] text-[#1F7A38] font-bold'
                    : 'text-[#475569] font-medium hover:bg-[#F6F7F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 ${
                    active ? 'stroke-[2.25] text-[#1F7A38]' : 'stroke-[1.85] text-[#64748B]'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#EDF0F4]">
          <button
            type="button"
            onClick={() => onChangeGanaderia(otherGanaderia.id)}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E4E7EC] bg-white hover:bg-[#F6F7F9] text-xs font-semibold text-[#1E293B] flex items-center justify-between gap-2 transition-colors"
          >
            <span className="truncate">Cambiar a {otherGanaderia.nombre}</span>
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0 text-[#1F7A38]" />
          </button>
        </div>
      </aside>

      {/* Columna principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Encabezado blanco limpio */}
        <header className="no-print sticky top-0 z-30 h-[58px] shrink-0 bg-white border-b border-[#E4E7EC] px-3 sm:px-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <h1 className="text-[17px] sm:text-[19px] font-bold tracking-tight text-[#0F172A] truncate">
              {currentTitle}
            </h1>

            {/* Selector personalizado de ganadería */}
            <div ref={herdMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={toggleHerdMenu}
                aria-haspopup="listbox"
                aria-expanded={herdMenuOpen}
                aria-label="Cambiar ganadería"
                className={`min-h-[36px] px-2.5 sm:px-3 py-1 text-xs sm:text-[13px] font-semibold rounded-xl focus:outline-none inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  herdMenuOpen
                    ? 'bg-[#D2EBD8] border-[1.5px] border-[#166534] text-[#14532D]'
                    : 'bg-[#EDF8F0] hover:bg-[#D2EBD8] border border-[#B9DFC3] text-[#14532D]'
                }`}
              >
                <span>{getGanaderiaNombre(ganaderiaId)}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#14532D] shrink-0 transition-transform ${
                    herdMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {herdMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Seleccionar ganadería"
                  className={`absolute ${
                    alignMenuRight ? 'right-0' : 'left-0'
                  } top-full mt-1.5 z-50 w-[212px] max-w-[calc(100vw-24px)] bg-white border-[1.5px] border-[#166534] rounded-xl shadow-[0_12px_30px_-6px_rgba(15,23,42,0.18),0_4px_12px_-4px_rgba(15,23,42,0.08)] overflow-hidden divide-y divide-[#E4E7EC]`}
                >
                  {GANADERIAS_FIJAS.map((g) => {
                    const selected = g.id === ganaderiaId;
                    const imgSrc = g.id === 'george' ? maleImg : femaleImg;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setHerdMenuOpen(false);
                          if (g.id !== ganaderiaId) {
                            onChangeGanaderia(g.id);
                          }
                        }}
                        className={`w-full min-h-[48px] px-3 py-2 text-left flex items-center justify-between gap-2.5 transition-colors ${
                          selected
                            ? 'bg-[#B9DFC3] text-[#14532D] font-semibold'
                            : 'bg-white text-[#0F172A] font-medium hover:bg-[#F4FBF6]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg border overflow-hidden shrink-0 flex items-center justify-center bg-white ${
                              selected ? 'border-[#166534]/40' : 'border-[#E4E7EC]'
                            }`}
                          >
                            <img
                              src={imgSrc}
                              alt={g.nombre}
                              className="w-full h-full object-cover"
                            />
                          </span>
                          <span className="text-[13px] truncate">{g.nombre}</span>
                        </span>
                        {selected && (
                          <Check className="w-4 h-4 text-[#14532D] shrink-0 stroke-[2.6]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Botón superior de estado de sincronización */}
          <button
            type="button"
            onClick={onOpenSyncModal}
            title={syncTooltip}
            aria-label={syncTooltip}
            className={`min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${syncBtnTone}`}
          >
            {renderSyncIcon()}
            <span className="hidden sm:inline tabular-nums">
              {syncStatus.isSyncing
                ? 'Sincronizando'
                : syncStatus.conflictCount > 0
                  ? 'Conflicto'
                  : !isOnline
                    ? 'Sin conexión'
                    : syncStatus.pendingCount > 0
                      ? `${syncStatus.pendingCount} pend.`
                      : 'En línea'}
            </span>
          </button>
        </header>

        {/* Notificación de actualización */}
        <UpdateNotificationBar />

        {/* Contenido principal */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-5 md:pt-6 pb-[calc(86px+env(safe-area-inset-bottom,0px))] md:pb-10 print-container">
          {children}
        </main>
      </div>

      {/* Barra de navegación inferior fija en móvil */}
      <nav
        aria-label="Navegación principal"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E4E7EC] pb-safe"
      >
        <div className="grid grid-cols-5 h-[62px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[54px] transition-colors ${
                  active
                    ? 'text-[#1F7A38] font-bold'
                    : 'text-[#64748B] font-medium hover:text-[#334155]'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 left-3 right-3 h-[2.5px] bg-[#1F7A38] rounded-b-full"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`w-[21px] h-[21px] ${
                    active ? 'stroke-[2.25] text-[#1F7A38]' : 'stroke-[1.75] text-[#64748B]'
                  }`}
                />
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
