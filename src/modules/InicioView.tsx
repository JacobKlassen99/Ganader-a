// Módulo Inicio: acciones rápidas, Ganado existente y Movimientos del año con diseño limpio en tarjetas blancas

import React from 'react';
import {
  AlertOctagon,
  Baby,
  ChevronRight,
  Heart,
  Layers,
  Mars,
  PlusCircle,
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
import { IconBox, SectionLabel, UI_CARD } from '../components/ui';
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
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="h-[80px] sm:h-[84px] rounded-[24px] bg-[#E9EDF2] animate-pulse" />
          <div className="h-[80px] sm:h-[84px] rounded-[24px] bg-[#E9EDF2] animate-pulse" />
        </div>
        <div className="h-44 rounded-2xl bg-white border border-[#E4E7EC] animate-pulse" />
        <div className="h-32 rounded-2xl bg-white border border-[#E4E7EC] animate-pulse" />
      </div>
    );
  }

  const stats = view?.stats;
  const anio = stats?.anio ?? new Date().getFullYear();
  const yearStart = `${anio}-01-01`;
  const yearEnd = `${anio}-12-31`;

  return (
    <div className="space-y-5">
      {/* Acciones rápidas principales */}
      <section>
        <SectionLabel>Registrar</SectionLabel>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenNewAnimal}
            className="btn-ios-squircle w-full h-[80px] sm:h-[84px] px-2.5 py-3 bg-[#1F7A38] hover:bg-[#196B30] border-[#155C2A] text-white flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
          >
            <PlusCircle className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 stroke-[2.1]" />
            <span className="text-[14px] sm:text-[15px] font-bold leading-tight whitespace-nowrap">
              Nuevo animal
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenQuickWeighing}
            className="btn-ios-squircle w-full h-[80px] sm:h-[84px] px-2.5 py-3 bg-[#2563EB] hover:bg-[#1D54D4] border-[#1949BD] text-white flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
          >
            <Scale className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 stroke-[2.1]" />
            <span className="text-[14px] sm:text-[15px] font-bold leading-tight whitespace-nowrap">
              Nuevo pesaje
            </span>
          </button>
        </div>
      </section>

      {/* Ganado existente */}
      <section>
        <SectionLabel>Ganado existente</SectionLabel>
        <div className={UI_CARD}>
          {/* Total existente destacado con jerarquía limpia */}
          <button
            type="button"
            onClick={() =>
              onNavigateGanado({
                ...DEFAULT_GANADO_FILTERS,
                alcance: 'existentes',
              })
            }
            className="w-full px-4 py-3.5 bg-white hover:bg-[#F8FAFC] flex items-center justify-between gap-3 text-left transition-colors border-b border-[#EDF0F4]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <IconBox icon={Layers} tone="green" size="md" />
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-[#0F172A] leading-tight">
                  Total existente
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  Activos en la ganadería
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-bold font-data text-2xl sm:text-[28px] text-[#1F7A38] leading-none">
                {formatInteger(stats?.totalExistente ?? 0)}
              </span>
              <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
            </div>
          </button>

          {/* Machos, Hembras, Gestantes y En engorde en 2 columnas */}
          <div className="grid grid-cols-2 divide-x divide-[#EDF0F4]">
            <div className="divide-y divide-[#EDF0F4]">
              <button
                type="button"
                onClick={() =>
                  onNavigateGanado({
                    ...DEFAULT_GANADO_FILTERS,
                    alcance: 'existentes',
                    sexo: 'Macho',
                  })
                }
                className="w-full min-h-[58px] px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <IconBox icon={Mars} tone="blue" size="sm" />
                  <span className="text-[13px] sm:text-sm font-semibold text-[#1E293B] truncate">
                    Machos
                  </span>
                </span>
                <span className="font-bold font-data text-lg text-[#2563EB] shrink-0">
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
                className="w-full min-h-[58px] px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <IconBox icon={Venus} tone="rose" size="sm" />
                  <span className="text-[13px] sm:text-sm font-semibold text-[#1E293B] truncate">
                    Hembras
                  </span>
                </span>
                <span className="font-bold font-data text-lg text-[#BE185D] shrink-0">
                  {formatInteger(stats?.hembras ?? 0)}
                </span>
              </button>
            </div>

            <div className="divide-y divide-[#EDF0F4]">
              <button
                type="button"
                onClick={() =>
                  onNavigateGanado({
                    ...DEFAULT_GANADO_FILTERS,
                    alcance: 'existentes',
                    estado: 'Gestante',
                  })
                }
                className="w-full min-h-[58px] px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <IconBox icon={Heart} tone="violet" size="sm" />
                  <span className="text-[13px] sm:text-sm font-semibold text-[#1E293B] truncate">
                    Gestantes
                  </span>
                </span>
                <span className="font-bold font-data text-lg text-[#7C3AED] shrink-0">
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
                className="w-full min-h-[58px] px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <IconBox icon={TrendingUp} tone="amber" size="sm" />
                  <span className="text-[13px] sm:text-sm font-semibold text-[#1E293B] truncate">
                    En engorde
                  </span>
                </span>
                <span className="font-bold font-data text-lg text-[#C26A0A] shrink-0">
                  {formatInteger(stats?.enEngorde ?? 0)}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Movimientos del año */}
      <section>
        <SectionLabel>Movimientos del año {anio}</SectionLabel>
        <div className={UI_CARD}>
          <div className="grid grid-cols-2 divide-x divide-[#EDF0F4]">
            <div className="divide-y divide-[#EDF0F4]">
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
                className="w-full min-h-[58px] px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <IconBox icon={Baby} tone="green" size="sm" />
                  <span className="text-[13px] sm:text-sm font-semibold text-[#1E293B] truncate">
                    Nacimientos
                  </span>
                </span>
                <span className="font-bold font-data text-lg text-[#1F7A38] shrink-0">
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
                className="w-full min-h-[58px] px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <IconBox icon={ShoppingCart} tone="blue" size="sm" />
                  <span className="text-[13px] sm:text-sm font-semibold text-[#1E293B] truncate">
                    Compras
                  </span>
                </span>
                <span className="font-bold font-data text-lg text-[#2563EB] shrink-0">
                  {formatInteger(stats?.comprasAnio ?? 0)}
                </span>
              </button>
            </div>

            <div className="divide-y divide-[#EDF0F4]">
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
                className="w-full min-h-[58px] px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <IconBox icon={Tag} tone="amber" size="sm" />
                  <span className="text-[13px] sm:text-sm font-semibold text-[#1E293B] truncate">
                    Ventas
                  </span>
                </span>
                <span className="font-bold font-data text-lg text-[#C26A0A] shrink-0">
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
                className="w-full min-h-[58px] px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <IconBox icon={AlertOctagon} tone="red" size="sm" />
                  <span className="text-[13px] sm:text-sm font-semibold text-[#1E293B] truncate">
                    Muertes
                  </span>
                </span>
                <span className="font-bold font-data text-lg text-[#C81E1E] shrink-0">
                  {formatInteger(stats?.muertesAnio ?? 0)}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
