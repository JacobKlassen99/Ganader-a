// Módulo Ajustes: ganadería activa, sincronización, importar/exportar Excel, instalación, actualizaciones y versión

import React, { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpCircle,
  CheckCircle2,
  CloudOff,
  Download,
  FileSpreadsheet,
  Info,
  RefreshCw,
  Settings,
  Smartphone,
  Upload,
  Wifi,
} from 'lucide-react';
import type {
  DerivedGanaderiaView,
  GanaderiaId,
  SyncStatusSnapshot,
} from '../types/domain';
import { GANADERIAS_FIJAS } from '../types/domain';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { syncEngine } from '../services/syncEngine';
import { formatDateTimeDisplay } from '../utils/dates';
import { exportGanaderiaWorkbook } from '../utils/excel';
import { formatInteger, getGanaderiaNombre } from '../utils/format';

interface AjustesViewProps {
  ganaderiaId: GanaderiaId;
  view: DerivedGanaderiaView | undefined;
  syncStatus: SyncStatusSnapshot;
  onChangeGanaderia: (id: GanaderiaId) => void;
  onOpenSyncModal: () => void;
  onOpenExcelImport: () => void;
}

export const AjustesView: React.FC<AjustesViewProps> = ({
  ganaderiaId,
  view,
  syncStatus,
  onChangeGanaderia,
  onOpenSyncModal,
  onOpenExcelImport,
}) => {
  const { isInstallable, isInstalled, isIOS, needsRefresh, install, applySwUpdate } =
    usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const isOnline = syncStatus.backendReachable && syncStatus.browserOnline;

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center gap-2">
        <Settings className="w-5 h-5 text-[#194534]" />
        <h1 className="text-lg font-bold text-[#194534]">Ajustes</h1>
      </div>

      {/* 1. Ganadería activa */}
      <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
        <div className="px-4 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-[#194534] shrink-0" />
          <h2 className="text-sm font-bold text-[#194534]">Ganadería activa</h2>
        </div>
        <div className="p-3.5 grid grid-cols-2 gap-2.5">
          {GANADERIAS_FIJAS.map((g) => {
            const active = g.id === ganaderiaId;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onChangeGanaderia(g.id)}
                className={`min-h-[54px] px-3.5 py-2.5 rounded-md border-2 text-left transition-colors flex items-center justify-between gap-2 ${
                  active
                    ? 'border-[#194534] bg-[#194534] text-white'
                    : 'border-[#BDD0C4] bg-white text-[#111815] hover:border-[#194534] hover:bg-[#E6F1EA]/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{g.nombre}</div>
                  <div className={`text-[11px] font-medium ${active ? 'text-[#D2E6DA]' : 'text-[#3D4C44]'}`}>
                    {active ? 'Seleccionada' : 'Cambiar a esta'}
                  </div>
                </div>
                {active && <CheckCircle2 className="w-4 h-4 text-[#8EE0A9] shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Sincronización */}
      <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
        <div className="px-4 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#194534] shrink-0" />
            <h2 className="text-sm font-bold text-[#194534]">Sincronización</h2>
          </div>
          <button
            type="button"
            onClick={onOpenSyncModal}
            className="text-xs font-bold text-[#194534] underline hover:text-[#123326]"
          >
            Ver detalle
          </button>
        </div>

        <div className="p-3.5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div
              className={`p-2.5 rounded-md border ${
                syncStatus.isSyncing
                  ? 'bg-[#E6F1EA] border-[#9AB5A4]'
                  : isOnline
                    ? 'bg-[#E6F4EB] border-[#9BD1AE]'
                    : 'bg-[#FBF2E4] border-[#E4C392]'
              }`}
            >
              <div className="font-semibold text-[#3D4C44]">Estado de conexión</div>
              <div
                className={`font-bold mt-1 flex items-center gap-1.5 text-sm ${
                  syncStatus.isSyncing
                    ? 'text-[#194534]'
                    : isOnline
                      ? 'text-[#268344]'
                      : 'text-[#A66B20]'
                }`}
              >
                {syncStatus.isSyncing ? (
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                ) : isOnline ? (
                  <Wifi className="w-4 h-4 shrink-0" />
                ) : (
                  <CloudOff className="w-4 h-4 shrink-0" />
                )}
                {syncStatus.isSyncing
                  ? 'Sincronizando…'
                  : isOnline
                    ? 'En línea'
                    : 'Sin conexión'}
              </div>
            </div>

            <div className="p-2.5 rounded-md bg-[#F4F7F5] border border-[#C3D1C7]">
              <div className="font-semibold text-[#3D4C44]">Última sincronización</div>
              <div className="font-data font-bold text-[#111815] mt-1">
                {formatDateTimeDisplay(syncStatus.lastSyncAt)}
              </div>
            </div>

            <div className="p-2.5 rounded-md bg-[#F4F7F5] border border-[#C3D1C7]">
              <div className="font-semibold text-[#3D4C44]">Pendientes</div>
              <div
                className={`font-data font-bold mt-1 ${
                  syncStatus.pendingCount > 0 ? 'text-[#A66B20]' : 'text-[#111815]'
                }`}
              >
                {formatInteger(syncStatus.pendingCount)} operaciones
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={syncStatus.isSyncing}
              onClick={() => void syncEngine.syncNow({ manual: true })}
              className="min-h-[42px] px-4 py-2 rounded-md bg-[#194534] hover:bg-[#123326] text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${syncStatus.isSyncing ? 'animate-spin' : ''}`} />
              Sincronizar ahora
            </button>
          </div>
        </div>
      </section>

      {/* 3. Importación y exportación Excel */}
      <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
        <div className="px-4 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-[#194534] shrink-0" />
          <h2 className="text-sm font-bold text-[#194534]">Importación y exportación Excel</h2>
        </div>

        <div className="p-3.5 space-y-3">
          <p className="text-xs font-medium text-[#2B3932]">
            Exporte o importe los registros de{' '}
            <strong className="text-[#111815]">{getGanaderiaNombre(ganaderiaId)}</strong> mediante
            archivos Excel (.xlsx).
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => view && exportGanaderiaWorkbook(view)}
              disabled={!view}
              className="min-h-[42px] px-4 py-2 rounded-md bg-[#268344] hover:bg-[#1E6B37] text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50 transition-colors"
            >
              <Download className="w-4 h-4" />
              Exportar todo a Excel
            </button>

            <button
              type="button"
              onClick={onOpenExcelImport}
              className="min-h-[42px] px-4 py-2 rounded-md bg-[#2563A6] hover:bg-[#1D4F87] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Importar ganado desde Excel
            </button>
          </div>
        </div>
      </section>

      {/* 5. Actualizaciones (solo cuando exista una nueva versión disponible) */}
      {needsRefresh && (
        <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
          <div className="px-4 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center gap-2">
            <ArrowUpCircle className="w-4 h-4 text-[#194534] shrink-0" />
            <h2 className="text-sm font-bold text-[#194534]">Actualizaciones</h2>
          </div>

          <div className="p-3.5">
            <div className="p-3 rounded-md border-2 border-[#268344] bg-[#E6F4EB] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#194534] font-bold">
                Hay una nueva versión disponible lista para instalar.
              </span>
              <button
                type="button"
                onClick={() => void applySwUpdate()}
                className="min-h-[40px] px-4 py-2 rounded-md bg-[#268344] hover:bg-[#1E6B37] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowUpCircle className="w-4 h-4" />
                Actualizar ahora
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
