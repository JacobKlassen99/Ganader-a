// Módulo Reportes: selector desplegable con diferenciación visual, filtros resaltados, tabla definida y vista móvil compacta

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Baby,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Eye,
  FileSpreadsheet,
  Heart,
  Layers,
  MessageSquare,
  Printer,
  Scale,
  ShoppingCart,
  Tag,
  TrendingUp,
} from 'lucide-react';
import type {
  DerivedGanaderiaView,
  EstadoGanado,
  ReportType,
  Sexo,
} from '../types/domain';
import { ESTADOS_EXISTENTES, TODOS_LOS_ESTADOS } from '../types/domain';
import { formatAge, formatDateDisplay, getCurrentYearLaPaz, getTodayLaPaz } from '../utils/dates';
import { exportReportToExcel } from '../utils/excel';
import {
  compareCaravanas,
  formatDailyGain,
  formatInteger,
  formatSignedWeight,
  formatWeight,
  getGanaderiaNombre,
} from '../utils/format';
import type { IconComponent } from '../utils/theme';
import { computeWeightSummary } from '../utils/weightStats';

const REPORT_TYPES: {
  id: ReportType;
  label: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
  Icon: IconComponent;
}[] = [
  {
    id: 'inventario',
    label: 'Inventario de ganado',
    accentText: 'text-[#194534]',
    accentBg: 'bg-[#E6F1EA]',
    accentBorder: 'border-[#9AB5A4]',
    Icon: Layers,
  },
  {
    id: 'nacimientos',
    label: 'Nacimientos',
    accentText: 'text-[#268344]',
    accentBg: 'bg-[#E6F4EB]',
    accentBorder: 'border-[#9BD1AE]',
    Icon: Baby,
  },
  {
    id: 'compras',
    label: 'Compras',
    accentText: 'text-[#2563A6]',
    accentBg: 'bg-[#EAF2FB]',
    accentBorder: 'border-[#B6D1EE]',
    Icon: ShoppingCart,
  },
  {
    id: 'ventas',
    label: 'Ventas',
    accentText: 'text-[#A66B20]',
    accentBg: 'bg-[#FBF2E4]',
    accentBorder: 'border-[#E4C392]',
    Icon: Tag,
  },
  {
    id: 'muertes',
    label: 'Muertes',
    accentText: 'text-[#B91C1C]',
    accentBg: 'bg-[#FEF2F2]',
    accentBorder: 'border-[#F2B8B8]',
    Icon: AlertOctagon,
  },
  {
    id: 'pesajes',
    label: 'Pesajes',
    accentText: 'text-[#2563A6]',
    accentBg: 'bg-[#EAF2FB]',
    accentBorder: 'border-[#B6D1EE]',
    Icon: Scale,
  },
  {
    id: 'ganancia',
    label: 'Ganancia de peso',
    accentText: 'text-[#268344]',
    accentBg: 'bg-[#E6F4EB]',
    accentBorder: 'border-[#9BD1AE]',
    Icon: TrendingUp,
  },
  {
    id: 'observaciones',
    label: 'Observaciones',
    accentText: 'text-[#B91C1C]',
    accentBg: 'bg-[#FEF2F2]',
    accentBorder: 'border-[#F2B8B8]',
    Icon: MessageSquare,
  },
  {
    id: 'reproduccion',
    label: 'Reproducción y crías por madre',
    accentText: 'text-[#8C619E]',
    accentBg: 'bg-[#F3EDF7]',
    accentBorder: 'border-[#CEB8D9]',
    Icon: Heart,
  },
];

interface ReportesViewProps {
  view: DerivedGanaderiaView | undefined;
  onSelectAnimal: (animalId: string) => void;
}

export const ReportesView: React.FC<ReportesViewProps> = ({ view, onSelectAnimal }) => {
  const anioActual = getCurrentYearLaPaz();
  const [reportType, setReportType] = useState<ReportType>('inventario');
  const [fechaDesde, setFechaDesde] = useState(`${anioActual}-01-01`);
  const [fechaHasta, setFechaHasta] = useState(getTodayLaPaz());
  const [sexoFilter, setSexoFilter] = useState<'todos' | Sexo>('todos');
  const [estadoFilter, setEstadoFilter] = useState<'existentes' | 'todos' | EstadoGanado>(
    'existentes'
  );
  const [expandedCardKey, setExpandedCardKey] = useState<string | null>(null);

  const reportData = useMemo(() => {
    if (!view) {
      return {
        columns: [] as string[],
        rows: [] as {
          key: string;
          animalId?: string;
          cells: (string | number)[];
          excel: Record<string, string | number>;
        }[],
        summaryLines: [] as string[],
      };
    }

    const byId = new Map(view.ganado.map((a) => [a.id, a]));
    const inPeriod = (ymd: string) => {
      if (fechaDesde && ymd < fechaDesde) return false;
      if (fechaHasta && ymd > fechaHasta) return false;
      return true;
    };

    const latestWeightMap = new Map<string, { peso: number; fecha: string }>();
    for (const p of view.pesajes) {
      if (p.eliminado || p.peso <= 0) continue;
      const curr = latestWeightMap.get(p.animalId);
      if (!curr || p.fecha >= curr.fecha) {
        latestWeightMap.set(p.animalId, { peso: p.peso, fecha: p.fecha });
      }
    }

    if (reportType === 'inventario') {
      const list = view.ganado
        .filter((a) => {
          if (a.eliminado) return false;
          if (estadoFilter === 'existentes' && !ESTADOS_EXISTENTES.includes(a.estado)) return false;
          if (estadoFilter !== 'existentes' && estadoFilter !== 'todos' && a.estado !== estadoFilter)
            return false;
          if (sexoFilter !== 'todos' && a.sexo !== sexoFilter) return false;
          return true;
        })
        .sort((a, b) => compareCaravanas(a.caravana, b.caravana));

      const machos = list.filter((a) => a.sexo === 'Macho').length;
      const hembras = list.filter((a) => a.sexo === 'Hembra').length;

      return {
        columns: ['Caravana', 'Sexo', 'Nacimiento', 'Edad', 'Estado', 'Procedencia', 'Madre', 'Últ. peso'],
        rows: list.map((a) => {
          const madreCar = a.madreId ? byId.get(a.madreId)?.caravana || '—' : 'Desconocida';
          const ultW = latestWeightMap.get(a.id)?.peso;
          return {
            key: a.id,
            animalId: a.id,
            cells: [
              a.caravana,
              a.sexo,
              `${formatDateDisplay(a.fechaNacimiento)}${a.fechaAproximada ? ' (ap.)' : ''}`,
              formatAge(a.fechaNacimiento),
              a.estado,
              a.procedencia,
              madreCar,
              ultW ? formatWeight(ultW) : '—',
            ],
            excel: {
              Caravana: a.caravana,
              Sexo: a.sexo,
              FechaNacimiento: a.fechaNacimiento,
              Edad: formatAge(a.fechaNacimiento),
              Estado: a.estado,
              Procedencia: a.procedencia,
              Madre: madreCar,
              UltimoPesoKg: ultW ?? '',
            },
          };
        }),
        summaryLines: [
          `Total: ${formatInteger(list.length)}`,
          `Machos: ${formatInteger(machos)}`,
          `Hembras: ${formatInteger(hembras)}`,
        ],
      };
    }

    if (reportType === 'nacimientos') {
      const list = view.ganado
        .filter(
          (a) =>
            !a.eliminado &&
            a.procedencia === 'Nacimiento' &&
            inPeriod(a.fechaNacimiento) &&
            (sexoFilter === 'todos' || a.sexo === sexoFilter)
        )
        .sort((a, b) => b.fechaNacimiento.localeCompare(a.fechaNacimiento));

      return {
        columns: ['Fecha nac.', 'Caravana', 'Sexo', 'Madre', 'Padre', 'Estado actual'],
        rows: list.map((a) => {
          const mCar = a.madreId ? byId.get(a.madreId)?.caravana || '—' : 'Desconocida';
          const pCar = a.padreId ? byId.get(a.padreId)?.caravana || '—' : '—';
          return {
            key: a.id,
            animalId: a.id,
            cells: [
              formatDateDisplay(a.fechaNacimiento),
              a.caravana,
              a.sexo,
              mCar,
              pCar,
              a.estado,
            ],
            excel: {
              FechaNacimiento: a.fechaNacimiento,
              Caravana: a.caravana,
              Sexo: a.sexo,
              Madre: mCar,
              Padre: pCar,
              Estado: a.estado,
            },
          };
        }),
        summaryLines: [
          `Total nacimientos: ${formatInteger(list.length)}`,
          `Machos: ${formatInteger(list.filter((x) => x.sexo === 'Macho').length)}`,
          `Hembras: ${formatInteger(list.filter((x) => x.sexo === 'Hembra').length)}`,
        ],
      };
    }

    if (reportType === 'compras') {
      const list = view.ganado
        .filter(
          (a) =>
            !a.eliminado &&
            a.procedencia === 'Compra' &&
            inPeriod(a.fechaIngreso) &&
            (sexoFilter === 'todos' || a.sexo === sexoFilter)
        )
        .sort((a, b) => b.fechaIngreso.localeCompare(a.fechaIngreso));

      return {
        columns: ['Fecha ingreso', 'Caravana', 'Sexo', 'Nacimiento', 'Estado actual'],
        rows: list.map((a) => ({
          key: a.id,
          animalId: a.id,
          cells: [
            formatDateDisplay(a.fechaIngreso),
            a.caravana,
            a.sexo,
            formatDateDisplay(a.fechaNacimiento),
            a.estado,
          ],
          excel: {
            FechaIngreso: a.fechaIngreso,
            Caravana: a.caravana,
            Sexo: a.sexo,
            FechaNacimiento: a.fechaNacimiento,
            Estado: a.estado,
          },
        })),
        summaryLines: [`Total compras: ${formatInteger(list.length)}`],
      };
    }

    if (reportType === 'ventas' || reportType === 'muertes') {
      const isVenta = reportType === 'ventas';
      const list = view.movimientos
        .filter((m) => {
          if (m.eliminado || !inPeriod(m.fecha)) return false;
          const t = m.tipo.toLowerCase();
          const n = m.estadoNuevo.toLowerCase();
          const matches = isVenta
            ? t.includes('venta') || n === 'vendido'
            : t.includes('muerte') || n === 'muerto';
          if (!matches) return false;
          const a = byId.get(m.animalId);
          if (!a) return false;
          if (sexoFilter !== 'todos' && a.sexo !== sexoFilter) return false;
          return true;
        })
        .sort((a, b) => b.fecha.localeCompare(a.fecha));

      return {
        columns: ['Fecha', 'Caravana', 'Sexo', 'Estado anterior', 'Motivo / Observación'],
        rows: list.map((m) => {
          const a = byId.get(m.animalId)!;
          return {
            key: m.id,
            animalId: m.animalId,
            cells: [
              formatDateDisplay(m.fecha),
              a.caravana,
              a.sexo,
              m.estadoAnterior || '—',
              m.observacion || '—',
            ],
            excel: {
              Fecha: m.fecha,
              Caravana: a.caravana,
              Sexo: a.sexo,
              EstadoAnterior: m.estadoAnterior,
              Observacion: m.observacion,
            },
          };
        }),
        summaryLines: [
          `Total ${isVenta ? 'ventas' : 'muertes'}: ${formatInteger(list.length)}`,
        ],
      };
    }

    if (reportType === 'pesajes') {
      const list = view.pesajes
        .filter((p) => {
          if (p.eliminado || !inPeriod(p.fecha)) return false;
          const a = byId.get(p.animalId);
          if (!a) return false;
          if (sexoFilter !== 'todos' && a.sexo !== sexoFilter) return false;
          return true;
        })
        .sort((a, b) => b.fecha.localeCompare(a.fecha));

      const avg =
        list.length > 0
          ? list.reduce((acc, p) => acc + p.peso, 0) / list.length
          : null;

      return {
        columns: ['Fecha', 'Caravana', 'Sexo', 'Peso (kg)', 'Observación'],
        rows: list.map((p) => {
          const a = byId.get(p.animalId)!;
          return {
            key: p.id,
            animalId: p.animalId,
            cells: [
              formatDateDisplay(p.fecha),
              a.caravana,
              a.sexo,
              formatWeight(p.peso),
              p.observacion || '—',
            ],
            excel: {
              Fecha: p.fecha,
              Caravana: a.caravana,
              Sexo: a.sexo,
              PesoKg: p.peso,
              Observacion: p.observacion,
            },
          };
        }),
        summaryLines: [
          `Total pesajes: ${formatInteger(list.length)}`,
          ...(avg !== null ? [`Peso promedio: ${formatWeight(avg)}`] : []),
        ],
      };
    }

    if (reportType === 'ganancia') {
      const byAnimal = new Map<string, typeof view.pesajes>();
      for (const p of view.pesajes) {
        if (p.eliminado) continue;
        const arr = byAnimal.get(p.animalId) || [];
        arr.push(p);
        byAnimal.set(p.animalId, arr);
      }

      const rows = view.ganado
        .filter((a) => {
          if (a.eliminado) return false;
          if (estadoFilter === 'existentes' && !ESTADOS_EXISTENTES.includes(a.estado)) return false;
          if (estadoFilter !== 'existentes' && estadoFilter !== 'todos' && a.estado !== estadoFilter)
            return false;
          if (sexoFilter !== 'todos' && a.sexo !== sexoFilter) return false;
          return (byAnimal.get(a.id)?.length ?? 0) >= 2;
        })
        .map((a) => {
          const sum = computeWeightSummary(byAnimal.get(a.id) || []);
          return { animal: a, sum };
        })
        .filter((x) => x.sum.gananciaDiariaKg !== null)
        .sort((a, b) => (b.sum.gananciaDiariaKg ?? -999) - (a.sum.gananciaDiariaKg ?? -999));

      const avgGain =
        rows.length > 0
          ? rows.reduce((acc, r) => acc + (r.sum.gananciaDiariaKg ?? 0), 0) / rows.length
          : null;

      return {
        columns: ['Caravana', 'Sexo', 'Anterior', 'Último', 'Dif.', 'Días', 'Gan./día'],
        rows: rows.map(({ animal: a, sum }) => ({
          key: a.id,
          animalId: a.id,
          cells: [
            a.caravana,
            a.sexo,
            `${formatWeight(sum.anterior?.peso)} (${formatDateDisplay(sum.anterior?.fecha)})`,
            `${formatWeight(sum.ultimo?.peso)} (${formatDateDisplay(sum.ultimo?.fecha)})`,
            formatSignedWeight(sum.diferenciaKg),
            sum.diasTranscurridos !== null ? formatInteger(sum.diasTranscurridos) : '—',
            formatDailyGain(sum.gananciaDiariaKg),
          ],
          excel: {
            Caravana: a.caravana,
            Sexo: a.sexo,
            PesoAnteriorKg: sum.anterior?.peso ?? '',
            FechaAnterior: sum.anterior?.fecha ?? '',
            UltimoPesoKg: sum.ultimo?.peso ?? '',
            FechaUltimo: sum.ultimo?.fecha ?? '',
            DiferenciaKg: sum.diferenciaKg ?? '',
            Dias: sum.diasTranscurridos ?? '',
            GananciaDiariaKg: sum.gananciaDiariaKg ?? '',
          },
        })),
        summaryLines: [
          `Animales evaluados: ${formatInteger(rows.length)}`,
          ...(avgGain !== null ? [`Ganancia promedio diaria: ${formatDailyGain(avgGain)}`] : []),
        ],
      };
    }

    if (reportType === 'observaciones') {
      const list = view.observaciones
        .filter((o) => {
          if (o.eliminado || !inPeriod(o.fecha)) return false;
          const a = byId.get(o.animalId);
          if (!a) return false;
          if (sexoFilter !== 'todos' && a.sexo !== sexoFilter) return false;
          return true;
        })
        .sort((a, b) => b.fecha.localeCompare(a.fecha));

      return {
        columns: ['Fecha', 'Caravana', 'Sexo', 'Estado', 'Observación'],
        rows: list.map((o) => {
          const a = byId.get(o.animalId)!;
          return {
            key: o.id,
            animalId: o.animalId,
            cells: [formatDateDisplay(o.fecha), a.caravana, a.sexo, a.estado, o.texto],
            excel: {
              Fecha: o.fecha,
              Caravana: a.caravana,
              Sexo: a.sexo,
              Estado: a.estado,
              Observacion: o.texto,
            },
          };
        }),
        summaryLines: [`Total observaciones: ${formatInteger(list.length)}`],
      };
    }

    // Reproducción y cantidad de crías por madre
    const criasByMother = new Map<string, typeof view.ganado>();
    for (const a of view.ganado) {
      if (a.eliminado || !a.madreId) continue;
      const arr = criasByMother.get(a.madreId) || [];
      arr.push(a);
      criasByMother.set(a.madreId, arr);
    }

    const mothers = view.ganado
      .filter((a) => !a.eliminado && a.sexo === 'Hembra')
      .map((m) => {
        const crias = (criasByMother.get(m.id) || []).sort((x, y) =>
          y.fechaNacimiento.localeCompare(x.fechaNacimiento)
        );
        return { mother: m, crias };
      })
      .filter((item) => item.crias.length > 0 || item.mother.estado === 'Gestante')
      .sort(
        (a, b) =>
          b.crias.length - a.crias.length || compareCaravanas(a.mother.caravana, b.mother.caravana)
      );

    const totalCrias = mothers.reduce((acc, m) => acc + m.crias.length, 0);

    return {
      columns: ['Madre', 'Estado', 'Total crías', 'Último parto', 'Caravanas de crías'],
      rows: mothers.map(({ mother, crias }) => ({
        key: mother.id,
        animalId: mother.id,
        cells: [
          mother.caravana,
          mother.estado,
          formatInteger(crias.length),
          crias[0] ? formatDateDisplay(crias[0].fechaNacimiento) : '—',
          crias.map((c) => `#${c.caravana}`).join(', ') || '—',
        ],
        excel: {
          MadreCaravana: mother.caravana,
          Estado: mother.estado,
          TotalCrias: crias.length,
          UltimoParto: crias[0]?.fechaNacimiento ?? '',
          Crias: crias.map((c) => c.caravana).join(', '),
        },
      })),
      summaryLines: [
        `Madres con crías o gestantes: ${formatInteger(mothers.length)}`,
        `Total crías vinculadas: ${formatInteger(totalCrias)}`,
      ],
    };
  }, [view, reportType, fechaDesde, fechaHasta, sexoFilter, estadoFilter]);

  const currentReportMeta =
    REPORT_TYPES.find((r) => r.id === reportType) ?? REPORT_TYPES[0];
  const ReportIcon = currentReportMeta.Icon;

  const usesPeriodFilter = !['inventario', 'ganancia', 'reproduccion'].includes(reportType);
  const usesEstadoFilter = ['inventario', 'ganancia'].includes(reportType);
  const usesSexoFilter = reportType !== 'reproduccion';

  const handleExportExcel = () => {
    if (!view) return;
    exportReportToExcel(
      currentReportMeta.label,
      `Reporte_${reportType}`,
      view.ganaderiaId,
      reportData.rows.map((r) => r.excel)
    );
  };

  const getCellStyle = (cell: string | number, idx: number): string => {
    const val = String(cell);
    if (reportType === 'observaciones' && idx === 4) {
      return 'text-[#B91C1C] font-semibold';
    }
    if (reportType === 'ganancia' && (idx === 4 || idx === 6)) {
      if (val.startsWith('+')) return 'font-data font-bold text-[#268344]';
      if (val.startsWith('-')) return 'font-data font-bold text-[#B91C1C]';
      return 'font-data font-bold text-[#111815]';
    }
    if (val === 'Macho') return 'font-bold text-[#2563A6]';
    if (val === 'Hembra') return 'font-bold text-[#A74777]';
    if (val === 'Actual') return 'font-bold text-[#268344]';
    if (val === 'Gestante') return 'font-bold text-[#8C619E]';
    if (val === 'En engorde' || val === 'Vendido') return 'font-bold text-[#A66B20]';
    if (val === 'Muerto') return 'font-bold text-[#B91C1C]';
    if (idx === 0) return 'font-data font-bold text-[#111815]';
    return 'text-[#1E2B24] font-medium';
  };

  return (
    <div className="space-y-4">
      {/* Controles no imprimibles */}
      <div className="no-print space-y-3">
        <div className="rounded-lg border border-[#BDD0C4] bg-[#E6F1EA] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#194534] shrink-0" />
            <h1 className="text-base font-bold text-[#194534]">Reportes</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] px-3.5 py-1.5 rounded-md bg-[#194534] hover:bg-[#123326] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!view || reportData.rows.length === 0}
              className="min-h-[40px] px-3.5 py-1.5 rounded-md bg-[#268344] hover:bg-[#1E6B37] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Exportar Excel
            </button>
          </div>
        </div>

        {/* Selector de tipo de reporte y filtros contextuales */}
        <div className="rounded-lg border border-[#BDD0C4] bg-white p-3.5 space-y-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1E2B24]">Tipo de reporte</label>
            <div className="flex items-center gap-2.5">
              <span
                className={`w-10 h-10 rounded-md border flex items-center justify-center shrink-0 ${currentReportMeta.accentBg} ${currentReportMeta.accentBorder} ${currentReportMeta.accentText}`}
              >
                <ReportIcon className="w-5 h-5 stroke-[2.25]" />
              </span>
              <select
                value={reportType}
                onChange={(e) => {
                  setReportType(e.target.value as ReportType);
                  setExpandedCardKey(null);
                }}
                className="flex-1 min-w-0 sm:max-w-md min-h-[42px] px-3 text-sm font-bold border-2 border-[#9AB5A4] rounded-md bg-white text-[#111815] focus:outline-none focus:border-[#194534]"
              >
                {REPORT_TYPES.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(usesPeriodFilter || usesEstadoFilter || usesSexoFilter) && (
            <div className="pt-3 border-t border-[#D4DFD7] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {usesPeriodFilter && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E2B24] mb-1">
                      Desde
                    </label>
                    <input
                      type="date"
                      value={fechaDesde}
                      onChange={(e) => setFechaDesde(e.target.value)}
                      className={`w-full min-h-[40px] px-2.5 text-xs font-data font-bold rounded-md border focus:outline-none focus:border-[#194534] ${
                        fechaDesde
                          ? 'border-[#194534] bg-[#E6F1EA]/60 text-[#194534]'
                          : 'border-[#9FB3A6] bg-white text-[#111815]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E2B24] mb-1">
                      Hasta
                    </label>
                    <input
                      type="date"
                      value={fechaHasta}
                      onChange={(e) => setFechaHasta(e.target.value)}
                      className={`w-full min-h-[40px] px-2.5 text-xs font-data font-bold rounded-md border focus:outline-none focus:border-[#194534] ${
                        fechaHasta
                          ? 'border-[#194534] bg-[#E6F1EA]/60 text-[#194534]'
                          : 'border-[#9FB3A6] bg-white text-[#111815]'
                      }`}
                    />
                  </div>
                </>
              )}

              {usesEstadoFilter && (
                <div>
                  <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Estado</label>
                  <select
                    value={estadoFilter}
                    onChange={(e) =>
                      setEstadoFilter(e.target.value as 'existentes' | 'todos' | EstadoGanado)
                    }
                    className={`w-full min-h-[40px] px-2.5 text-xs font-bold rounded-md border focus:outline-none focus:border-[#194534] ${
                      estadoFilter !== 'todos'
                        ? 'border-[#194534] bg-[#E6F1EA]/60 text-[#194534]'
                        : 'border-[#9FB3A6] bg-white text-[#111815]'
                    }`}
                  >
                    <option value="existentes">Existentes (Actual, Gestante, Engorde)</option>
                    <option value="todos">Todos los estados</option>
                    {TODOS_LOS_ESTADOS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {usesSexoFilter && (
                <div>
                  <label className="block text-xs font-semibold text-[#1E2B24] mb-1">Sexo</label>
                  <select
                    value={sexoFilter}
                    onChange={(e) => setSexoFilter(e.target.value as 'todos' | Sexo)}
                    className={`w-full min-h-[40px] px-2.5 text-xs font-bold rounded-md border focus:outline-none focus:border-[#194534] ${
                      sexoFilter !== 'todos'
                        ? 'border-[#194534] bg-[#E6F1EA]/60 text-[#194534]'
                        : 'border-[#9FB3A6] bg-white text-[#111815]'
                    }`}
                  >
                    <option value="todos">Todos</option>
                    <option value="Macho">Macho</option>
                    <option value="Hembra">Hembra</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Área imprimible del reporte */}
      <div className="border border-[#BDD0C4] rounded-lg bg-white overflow-hidden print-container">
        <div className="px-4 py-3 bg-[#E6F1EA] border-b border-[#BDD0C4] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <ReportIcon className={`w-5 h-5 shrink-0 no-print ${currentReportMeta.accentText}`} />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#111815]">
                {currentReportMeta.label} — {view ? getGanaderiaNombre(view.ganaderiaId) : ''}
              </h2>
              <p className="text-xs font-semibold text-[#3D4C44] mt-0.5">
                {usesPeriodFilter
                  ? `Período: ${formatDateDisplay(fechaDesde)} al ${formatDateDisplay(fechaHasta)}`
                  : `Emitido el ${formatDateDisplay(getTodayLaPaz())}`}
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {reportData.summaryLines.map((line) => (
              <span
                key={line}
                className="px-2.5 py-1 rounded-md bg-white border border-[#9AB5A4] text-xs font-bold text-[#194534] tabular-nums"
              >
                {line}
              </span>
            ))}
          </div>
        </div>

        {/* Vista Móvil: Filas compactas con información principal y botón de detalle */}
        <div className="block sm:hidden divide-y divide-[#CFDCD3] no-print">
          {reportData.rows.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs font-semibold text-[#3D4C44]">
              No hay datos disponibles para este reporte con los filtros actuales.
            </div>
          ) : (
            reportData.rows.map((row) => {
              const isExpanded = expandedCardKey === row.key;
              return (
                <div key={row.key} className="p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => row.animalId && onSelectAnimal(row.animalId)}
                      className={`font-data font-bold text-sm text-left ${
                        row.animalId ? 'text-[#194534] underline' : 'text-[#111815]'
                      }`}
                    >
                      {row.cells[0]}
                    </button>

                    <div className="flex items-center gap-2">
                      <span className={`text-xs ${getCellStyle(row.cells[1], 1)}`}>
                        {row.cells[1]}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedCardKey(isExpanded ? null : row.key)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md border border-[#BDD0C4] bg-[#F4F7F5] text-[#194534]"
                        aria-label="Ver detalles"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-[#2B3932] flex flex-wrap gap-x-4 gap-y-1">
                    {reportData.columns[2] && row.cells[2] !== undefined && (
                      <div>
                        <span className="font-semibold text-[#3D4C44]">
                          {reportData.columns[2]}:{' '}
                        </span>
                        <span className={getCellStyle(row.cells[2], 2)}>{row.cells[2]}</span>
                      </div>
                    )}
                    {reportData.columns[3] && row.cells[3] !== undefined && (
                      <div>
                        <span className="font-semibold text-[#3D4C44]">
                          {reportData.columns[3]}:{' '}
                        </span>
                        <span className={getCellStyle(row.cells[3], 3)}>{row.cells[3]}</span>
                      </div>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="pt-2.5 mt-2 border-t border-[#CFDCD3] text-xs space-y-1.5 bg-[#F4F7F5] p-2.5 rounded-md">
                      {reportData.columns.map((col, idx) => {
                        if (idx < 2) return null;
                        return (
                          <div key={col} className="flex justify-between gap-2">
                            <span className="font-semibold text-[#3D4C44]">{col}:</span>
                            <span className={`text-right ${getCellStyle(row.cells[idx], idx)}`}>
                              {row.cells[idx]}
                            </span>
                          </div>
                        );
                      })}
                      {row.animalId && (
                        <div className="pt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => onSelectAnimal(row.animalId!)}
                            className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#194534] text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Ver ficha del animal
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Vista Computadora e Impresión: Tabla completa */}
        <div className="hidden sm:block print-only overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#DCECE1] border-b-2 border-[#194534] text-[#194534]">
                {reportData.columns.map((col) => (
                  <th key={col} className="px-3 py-2.5 font-bold whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CFDCD3]">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, reportData.columns.length)}
                    className="px-4 py-8 text-center font-semibold text-[#3D4C44]"
                  >
                    No hay datos disponibles para este reporte con los filtros actuales.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row) => (
                  <tr
                    key={row.key}
                    onClick={() => row.animalId && onSelectAnimal(row.animalId)}
                    className={
                      row.animalId
                        ? 'hover:bg-[#E6F1EA]/55 cursor-pointer transition-colors'
                        : ''
                    }
                  >
                    {row.cells.map((cell, idx) => (
                      <td
                        key={idx}
                        className={`px-3 py-2.5 align-top ${getCellStyle(cell, idx)} ${
                          idx < 3 ? 'whitespace-nowrap' : ''
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
