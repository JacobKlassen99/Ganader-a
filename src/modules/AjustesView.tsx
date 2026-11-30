// Módulo Ajustes: diseño agrupado estilo Administración con tarjetas blancas, iconos suaves y divisores finos

import React from 'react';
import {
  Check,
  ChevronRight,
  Download,
  Upload,
} from 'lucide-react';
import type {
  DerivedGanaderiaView,
  GanaderiaId,
  SyncStatusSnapshot,
} from '../types/domain';
import { GANADERIAS_FIJAS } from '../types/domain';
import { SectionLabel, UI_CARD, UI_DIVIDER_LIST } from '../components/ui';
import { exportGanaderiaWorkbook } from '../utils/excel';
import { getGanaderiaNombre } from '../utils/format';
import maleImg from '../assets/images/bovine_male_3d_1795829033556.jpg';
import femaleImg from '../assets/images/bovine_female_3d_1795829034666.jpg';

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
  onChangeGanaderia,
  onOpenExcelImport,
}) => {
  return (
    <div className="space-y-5 max-w-2xl">
      {/* 1. Ganadería activa */}
      <section>
        <SectionLabel>Ganadería activa</SectionLabel>
        <div className={`${UI_CARD} ${UI_DIVIDER_LIST}`}>
          {GANADERIAS_FIJAS.map((g) => {
            const active = g.id === ganaderiaId;
            const imgSrc = g.id === 'george' ? maleImg : femaleImg;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onChangeGanaderia(g.id)}
                className="w-full min-h-[70px] px-4 py-3.5 text-left hover:bg-[#F8FAFC] flex items-center justify-between gap-3.5 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 overflow-hidden p-0.5 ${
                      active
                        ? 'bg-[#EDF8F0] border-[#CFEAD6]'
                        : 'bg-[#F8FAFC] border-[#E4E7EC]'
                    }`}
                  >
                    <img
                      src={imgSrc}
                      alt={g.nombre}
                      className="w-full h-full object-cover rounded-lg"
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-[#0F172A] leading-tight truncate">
                      {g.nombre}
                    </div>
                    <div
                      className={`text-xs mt-0.5 ${
                        active ? 'text-[#1F7A38] font-semibold' : 'text-[#64748B]'
                      }`}
                    >
                      {active ? 'Seleccionada actualmente' : 'Tocar para cambiar a esta ganadería'}
                    </div>
                  </div>
                </div>

                {active ? (
                  <span className="w-7 h-7 rounded-full bg-[#EDF8F0] text-[#1F7A38] flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </span>
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Datos en Excel */}
      <section>
        <SectionLabel>Importación y exportación Excel</SectionLabel>
        <div className={`${UI_CARD} ${UI_DIVIDER_LIST}`}>
          <button
            type="button"
            onClick={() => view && exportGanaderiaWorkbook(view)}
            disabled={!view}
            className="w-full min-h-[70px] px-4 py-3.5 text-left hover:bg-[#F8FAFC] flex items-center justify-between gap-3.5 transition-colors disabled:opacity-55"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl border border-[#D5EEDB] bg-[#EDF8F0] text-[#1F7A38] flex items-center justify-center shrink-0">
                <Download className="w-5 h-5 stroke-[2]" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-[#0F172A] leading-tight">
                  Exportar todo a Excel
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  Descargar archivo .xlsx de {getGanaderiaNombre(ganaderiaId)}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenExcelImport}
            className="w-full min-h-[70px] px-4 py-3.5 text-left hover:bg-[#F8FAFC] flex items-center justify-between gap-3.5 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <Upload className="w-5 h-5 stroke-[2]" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-[#0F172A] leading-tight">
                  Importar ganado desde Excel
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  Cargar animales desde plantilla .xlsx
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
          </button>
        </div>
      </section>
    </div>
  );
};
