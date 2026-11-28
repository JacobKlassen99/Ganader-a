// Módulo Inicio: accesos diferenciados, Total existente destacado y estadísticas compactas con iconos y color semántico

import React from 'react';
import {
  Activity,
  AlertOctagon,
  Baby,
  Heart,
  Layers,
  Mars,
  Plus,
  Scale,
  ShoppingCart,
  Tag,
  TrendingUp,
  Venus,
} from 'lucide-react';
import type {
  DerivedGanaderiaView,
  GanadoFilters,
  RegistrosFilters,
} from '../types/domain';
import { DEFAULT_GANADO_FILTERS, DEFAULT_REGISTROS_FILTERS } from '../types/domain';
import { formatInteger } from '../utils/format';

interface InicioViewProps {
  view: DerivedGanaderiaView | undefined;
  isLoading: boolean;
  onOpenNewAnimal: () => void;
  onOpenQuickWeighing: () => void;
  onNavigateGanado: (filters: Partial<GanadoFilters>) => void;
  onNavigateRegistros: (filters: Partial<RegistrosFilters>) => void;
}

export const InicioView: React.FC<InicioViewProps> = ({
  view,
  isLoading,
  onOpenNewAnimal,
  onOpenQuickWeighing,
  onNavigateGanado,
  onNavigateRegistros,
}) => {
  if (isLoading && !view) {
    return (
      <div className="space-y-3">
        <div className="h-12 rounded-lg bg-[#E6F1EA] animate-pulse" />
        <div className="h-36 rounded-lg bg-[#E6F1EA] animate-pulse" />
        <div className="h-28 rounded-lg bg-[#E6F1EA] animate-pulse" />
      </div>
    );
  }

  const stats = view?.stats;
  const anio = stats?.anio ?? new Date().getFullYear();
  const yearStart = `${anio}-01-01`;
  const yearEnd = `${anio}-12-31`;

  return (
    <div className="space-y-4">
      {/* Dos accesos principales con iconos grandes y colores sólidos diferenciados */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenNewAnimal}
          className="min-h-[48px] px-3.5 py-2.5 rounded-lg bg-[#194534] hover:bg-[#123326] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="w-5 h-5 shrink-0 stroke-[2.5]" />
          Registrar ganado
        </button>

        <button
          type="button"
          onClick={onOpenQuickWeighing}
          className="min-h-[48px] px-3.5 py-2.5 rounded-lg bg-[#2563A6] hover:bg-[#1D4F87] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Scale className="w-5 h-5 shrink-0 stroke-[2.25]" />
          Registrar pesaje
        </button>
      </div>

      {/* Ganado existente */}
      <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#194534] shrink-0" />
          <h2 className="text-sm font-bold text-[#194534]">Ganado existente</h2>
        </div>

        {/* Total existente destacado con fondo verde oscuro, texto blanco y cifra grande */}
        <button
          type="button"
          onClick={() =>
            onNavigateGanado({
              ...DEFAULT_GANADO_FILTERS,
              alcance: 'existentes',
            })
          }
          className="w-full px-4 py-3 bg-[#194534] hover:bg-[#123326] flex items-center justify-between text-left transition-colors border-b border-[#123326]"
        >
          <span className="text-sm font-bold text-white tracking-tight">Total existente</span>
          <span className="font-bold font-data text-2xl sm:text-3xl text-white leading-none">
            {formatInteger(stats?.totalExistente ?? 0)}
          </span>
        </button>

        {/* Machos, Hembras, Gestantes y En engorde en dos columnas compactas */}
        <div className="grid grid-cols-2 divide-x divide-[#D4DFD7]">
          <div className="divide-y divide-[#D4DFD7]">
            <button
              type="button"
              onClick={() =>
                onNavigateGanado({
                  ...DEFAULT_GANADO_FILTERS,
                  alcance: 'existentes',
                  sexo: 'Macho',
                })
              }
              className="w-full min-h-[46px] py-2.5 px-3 hover:bg-[#EAF2FB]/60 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Mars className="w-4 h-4 text-[#2563A6] shrink-0 stroke-[2.25]" />
                <span className="text-xs sm:text-sm font-semibold text-[#111815] truncate">
                  Machos
                </span>
              </span>
              <span className="font-bold font-data text-base sm:text-lg text-[#2563A6] shrink-0">
                {formatInteger(stats?.machos ?? 0)}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigateGanado({
                  ...DEFAULT_GANADO_FILTERS,
                  alcance: 'existentes',
                  sexo: 'Hembra',
                })
              }
              className="w-full min-h-[46px] py-2.5 px-3 hover:bg-[#F9ECF2]/60 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Venus className="w-4 h-4 text-[#A74777] shrink-0 stroke-[2.25]" />
                <span className="text-xs sm:text-sm font-semibold text-[#111815] truncate">
                  Hembras
                </span>
              </span>
              <span className="font-bold font-data text-base sm:text-lg text-[#A74777] shrink-0">
                {formatInteger(stats?.hembras ?? 0)}
              </span>
            </button>
          </div>

          <div className="divide-y divide-[#D4DFD7]">
            <button
              type="button"
              onClick={() =>
                onNavigateGanado({
                  ...DEFAULT_GANADO_FILTERS,
                  alcance: 'existentes',
                  estado: 'Gestante',
                })
              }
              className="w-full min-h-[46px] py-2.5 px-3 hover:bg-[#F3EDF7]/70 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Heart className="w-4 h-4 text-[#8C619E] shrink-0 stroke-[2.25]" />
                <span className="text-xs sm:text-sm font-semibold text-[#111815] truncate">
                  Gestantes
                </span>
              </span>
              <span className="font-bold font-data text-base sm:text-lg text-[#8C619E] shrink-0">
                {formatInteger(stats?.gestantes ?? 0)}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigateGanado({
                  ...DEFAULT_GANADO_FILTERS,
                  alcance: 'existentes',
                  estado: 'En engorde',
                })
              }
              className="w-full min-h-[46px] py-2.5 px-3 hover:bg-[#FBF2E4]/70 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <TrendingUp className="w-4 h-4 text-[#A66B20] shrink-0 stroke-[2.25]" />
                <span className="text-xs sm:text-sm font-semibold text-[#111815] truncate">
                  En engorde
                </span>
              </span>
              <span className="font-bold font-data text-base sm:text-lg text-[#A66B20] shrink-0">
                {formatInteger(stats?.enEngorde ?? 0)}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Movimientos del año */}
      <section className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#E6F1EA] border-b border-[#C3D1C7] flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#194534] shrink-0" />
          <h2 className="text-sm font-bold text-[#194534]">Movimientos del año {anio}</h2>
        </div>

        <div className="grid grid-cols-2 divide-x divide-[#D4DFD7]">
          <div className="divide-y divide-[#D4DFD7]">
            <button
              type="button"
              onClick={() =>
                onNavigateRegistros({
                  ...DEFAULT_REGISTROS_FILTERS,
                  tipo: 'Nacimiento',
                  fechaDesde: yearStart,
                  fechaHasta: yearEnd,
                })
              }
              className="w-full min-h-[46px] py-2.5 px-3 hover:bg-[#E6F4EB]/70 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Baby className="w-4 h-4 text-[#268344] shrink-0 stroke-[2.25]" />
                <span className="text-xs sm:text-sm font-semibold text-[#111815] truncate">
                  Nacimientos
                </span>
              </span>
              <span className="font-bold font-data text-base sm:text-lg text-[#268344] shrink-0">
                {formatInteger(stats?.nacimientosAnio ?? 0)}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigateRegistros({
                  ...DEFAULT_REGISTROS_FILTERS,
                  tipo: 'Compra',
                  fechaDesde: yearStart,
                  fechaHasta: yearEnd,
                })
              }
              className="w-full min-h-[46px] py-2.5 px-3 hover:bg-[#EAF2FB]/70 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <ShoppingCart className="w-4 h-4 text-[#2563A6] shrink-0 stroke-[2.25]" />
                <span className="text-xs sm:text-sm font-semibold text-[#111815] truncate">
                  Compras
                </span>
              </span>
              <span className="font-bold font-data text-base sm:text-lg text-[#2563A6] shrink-0">
                {formatInteger(stats?.comprasAnio ?? 0)}
              </span>
            </button>
          </div>

          <div className="divide-y divide-[#D4DFD7]">
            <button
              type="button"
              onClick={() =>
                onNavigateRegistros({
                  ...DEFAULT_REGISTROS_FILTERS,
                  tipo: 'Venta',
                  fechaDesde: yearStart,
                  fechaHasta: yearEnd,
                })
              }
              className="w-full min-h-[46px] py-2.5 px-3 hover:bg-[#FBF2E4]/70 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Tag className="w-4 h-4 text-[#A66B20] shrink-0 stroke-[2.25]" />
                <span className="text-xs sm:text-sm font-semibold text-[#111815] truncate">
                  Ventas
                </span>
              </span>
              <span className="font-bold font-data text-base sm:text-lg text-[#A66B20] shrink-0">
                {formatInteger(stats?.ventasAnio ?? 0)}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigateRegistros({
                  ...DEFAULT_REGISTROS_FILTERS,
                  tipo: 'Muerte',
                  fechaDesde: yearStart,
                  fechaHasta: yearEnd,
                })
              }
              className="w-full min-h-[46px] py-2.5 px-3 hover:bg-[#FEF2F2]/80 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <AlertOctagon className="w-4 h-4 text-[#B91C1C] shrink-0 stroke-[2.25]" />
                <span className="text-xs sm:text-sm font-semibold text-[#111815] truncate">
                  Muertes
                </span>
              </span>
              <span className="font-bold font-data text-base sm:text-lg text-[#B91C1C] shrink-0">
                {formatInteger(stats?.muertesAnio ?? 0)}
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
