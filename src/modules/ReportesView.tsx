// Módulo Reportes: menú agrupado estilo tarjetas blancas limpias + vista detallada filtrable, imprimible y exportable a Excel

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  Baby,
  ChevronDown,
  ChevronRight,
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
import { CustomSelect, type CustomSelectOption } from '../components/CustomSelect';
import {
  getInputBorderClass,
  IconBox,
  SectionLabel,
  UI_CARD,
  UI_DIVIDER_LIST,
} from '../components/ui';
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
import {
  getEstadoSelectOption,
  SEXO_FILTER_OPTIONS,
  TONE_STYLES,
  type IconComponent,
  type SemanticTone,
} from '../utils/theme';
import { computeWeightSummary } from '../utils/weightStats';

interface ReportMeta {
  id: ReportType;
  group: 'inventario' | 'seguimiento';
  label: string;
  description: string;
  tone: SemanticTone;
  Icon: IconComponent;
}

const REPORT_TYPES: ReportMeta[] = [
  {
    id: 'inventario',
    group: 'inventario',
    label: 'Inventario de ganado',
    description: 'Listado general con sexo, edad, estado y último peso',
    tone: 'green',
    Icon: Layers,
  },
  {
    id: 'nacimientos',
    group: 'inventario',
    label: 'Nacimientos',
    description: 'Crías nacidas en el período con madre y padre',
    tone: 'green',
    Icon: Baby,
  },
  {
    id: 'compras',
    group: 'inventario',
    label: 'Compras',
    description: 'Animales incorporados por compra según fecha de ingreso',
    tone: 'blue',
    Icon: ShoppingCart,
  },
  {
    id: 'ventas',
    group: 'inventario',
    label: 'Ventas',
    description: 'Bajas por venta con fecha, estado anterior y detalle',
    tone: 'amber',
    Icon: Tag,
  },
  {
    id: 'muertes',
    group: 'inventario',
    label: 'Muertes',
    description: 'Registro de muertes ocurridas en el período',
    tone: 'red',
    Icon: AlertOctagon,
  },
  {
    id: 'pesajes',
    group: 'seguimiento',
    label: 'Pesajes',
    description: 'Controles de peso registrados y promedio del período',
    tone: 'blue',
    Icon: Scale,
  },
  {
    id: 'ganancia',
    group: 'seguimiento',
    label: 'Ganancia de peso',
    description: 'Diferencia entre pesajes y ganancia diaria promedio',
    tone: 'green',
    Icon: TrendingUp,
  },
  {
    id: 'observaciones',
    group: 'seguimiento',
    label: 'Observaciones',
    description: 'Notas sanitarias, tratamientos y comentarios registrados',
    tone: 'red',
    Icon: MessageSquare,
  },
  {
    id: 'reproduccion',
    group: 'seguimiento',
    label: 'Reproducción y crías por madre',
    description: 'Hembras gestantes y total de crías por madre',
    tone: 'violet',
    Icon: Heart,
  },
];

interface ReportesViewProps {
  view: DerivedGanaderiaView | undefined;
  onSelectAnimal: (animalId: string) => void;
}

export const ReportesView: React.FC<ReportesViewProps> = ({ view, onSelectAnimal }) => {
  const anioActual = getCurrentYearLaPaz();
  const [activeReport, setActiveReport] = useState<ReportType | null>(null);
  const [fechaDesde, setFechaDesde] = useState(`${anioActual}-01-01`);
  const [fechaHasta, setFechaHasta] = useState(getTodayLaPaz());
  const [sexoFilter, setSexoFilter] = useState<'todos' | Sexo>('todos');
  const [estadoFilter, setEstadoFilter] = useState<'existentes' | 'todos' | EstadoGanado>(
    'existentes'
  );
  const [expandedCardKey, setExpandedCardKey] = useState<string | null>(null);

  const reportType: ReportType = activeReport ?? 'inventario';

  const reportData = useMemo(() => {
    if (!view || !activeReport) {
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
        list.length > 0 ? list.reduce((acc, p) => acc + p.peso, 0) / list.length : null;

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
          ...(avg !== null ? [`Promedio: ${formatWeight(avg)}`] : []),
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
          `Evaluados: ${formatInteger(rows.length)}`,
          ...(avgGain !== null ? [`Ganancia promedio: ${formatDailyGain(avgGain)}`] : []),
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

    // Reproducción y crías por madre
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
        `Madres: ${formatInteger(mothers.length)}`,
        `Crías vinculadas: ${formatInteger(totalCrias)}`,
      ],
    };
  }, [view, activeReport, reportType, fechaDesde, fechaHasta, sexoFilter, estadoFilter]);

  const currentReportMeta =
    REPORT_TYPES.find((r) => r.id === reportType) ?? REPORT_TYPES[0];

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
      return 'text-[#C81E1E] font-medium';
    }
    if (reportType === 'ganancia' && (idx === 4 || idx === 6)) {
      if (val.startsWith('+')) return 'font-data font-bold text-[#1F7A38]';
      if (val.startsWith('-')) return 'font-data font-bold text-[#C81E1E]';
      return 'font-data font-bold text-[#0F172A]';
    }
    if (val === 'Macho') return 'font-semibold text-[#2563EB]';
    if (val === 'Hembra') return 'font-semibold text-[#BE185D]';
    if (val === 'Actual') return 'font-semibold text-[#1F7A38]';
    if (val === 'Gestante') return 'font-semibold text-[#7C3AED]';
    if (val === 'En engorde' || val === 'Vendido') return 'font-semibold text-[#C26A0A]';
    if (val === 'Muerto') return 'font-semibold text-[#C81E1E]';
    if (idx === 0) return 'font-data font-bold text-[#0F172A]';
    return 'text-[#334155] font-medium';
  };

  // Vista catálogo agrupado (estilo Administración de las capturas de referencia)
  if (!activeReport) {
    const groupInventario = REPORT_TYPES.filter((r) => r.group === 'inventario');
    const groupSeguimiento = REPORT_TYPES.filter((r) => r.group === 'seguimiento');

    return (
      <div className="space-y-5 max-w-3xl">
        <section>
          <SectionLabel>Inventario y movimientos</SectionLabel>
          <div className={`${UI_CARD} ${UI_DIVIDER_LIST}`}>
            {groupInventario.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveReport(item.id);
                  setExpandedCardKey(null);
                }}
                className="w-full min-h-[70px] px-4 py-3.5 text-left hover:bg-[#F8FAFC] flex items-center justify-between gap-3.5 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <IconBox icon={item.Icon} tone={item.tone} size="md" />
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-[#0F172A] leading-tight truncate">
                      {item.label}
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5 truncate">
                      {item.description}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>
            ))}
          </div>
        </section>

        <section>
          <SectionLabel>Seguimiento y producción</SectionLabel>
          <div className={`${UI_CARD} ${UI_DIVIDER_LIST}`}>
            {groupSeguimiento.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveReport(item.id);
                  setExpandedCardKey(null);
                }}
                className="w-full min-h-[70px] px-4 py-3.5 text-left hover:bg-[#F8FAFC] flex items-center justify-between gap-3.5 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <IconBox icon={item.Icon} tone={item.tone} size="md" />
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-[#0F172A] leading-tight truncate">
                      {item.label}
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5 truncate">
                      {item.description}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // Vista del reporte seleccionado
  return (
    <div className="space-y-4">
      {/* Barra superior no imprimible */}
      <div className="no-print space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setActiveReport(null)}
            className="min-h-[42px] px-3.5 rounded-xl border border-[#E4E7EC] bg-white hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1E293B] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#475569]" />
            Todos los reportes
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E4E7EC] bg-white hover:bg-[#F8FAFC] text-[#1E293B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Printer className="w-4 h-4 text-[#475569]" />
              Imprimir / PDF
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!view || reportData.rows.length === 0}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1F7A38] hover:bg-[#17602B] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Exportar Excel
            </button>
          </div>
        </div>

        {/* Selector rápido y filtros contextuales */}
        <div className={`${UI_CARD} p-4 space-y-3.5`}>
          <div className="flex items-center gap-3">
            <IconBox
              icon={currentReportMeta.Icon}
              tone={currentReportMeta.tone}
              size="md"
            />
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                Tipo de reporte
              </label>
              <div className="w-full sm:max-w-md">
                <CustomSelect
                  value={reportType}
                  onChange={(next) => {
                    setActiveReport(next);
                    setExpandedCardKey(null);
                  }}
                  options={REPORT_TYPES.map((rt) => ({
                    value: rt.id,
                    label: rt.label,
                    icon: rt.Icon,
                    iconClassName: TONE_STYLES[rt.tone].textClass,
                  }))}
                  ariaLabel="Tipo de reporte"
                  minMenuWidth={240}
                />
              </div>
            </div>
          </div>

          {(usesPeriodFilter || usesEstadoFilter || usesSexoFilter) && (
            <div className="pt-3.5 border-t border-[#EDF0F4] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {usesPeriodFilter && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1">
                      Desde
                    </label>
                    <input
                      type="date"
                      value={fechaDesde}
                      onChange={(e) => setFechaDesde(e.target.value)}
                      className={`w-full min-h-[42px] px-3 text-xs font-data font-semibold rounded-xl border focus:outline-none focus:border-[#166534] ${getInputBorderClass(
                        { isHighlighted: Boolean(fechaDesde) }
                      )}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1">
                      Hasta
                    </label>
                    <input
                      type="date"
                      value={fechaHasta}
                      onChange={(e) => setFechaHasta(e.target.value)}
                      className={`w-full min-h-[42px] px-3 text-xs font-data font-semibold rounded-xl border focus:outline-none focus:border-[#166534] ${getInputBorderClass(
                        { isHighlighted: Boolean(fechaHasta) }
                      )}`}
                    />
                  </div>
                </>
              )}

              {usesEstadoFilter && (
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">Estado</label>
                  <CustomSelect
                    value={estadoFilter}
                    onChange={(next) => setEstadoFilter(next)}
                    options={
                      [
                        {
                          value: 'existentes',
                          label: 'Existentes (Actual, Gestante, Engorde)',
                          icon: Layers,
                          iconClassName: 'text-[#1F7A38]',
                        },
                        { value: 'todos', label: 'Todos los estados' },
                        ...TODOS_LOS_ESTADOS.map((st) => getEstadoSelectOption(st)),
                      ] as readonly CustomSelectOption<'existentes' | 'todos' | EstadoGanado>[]
                    }
                    ariaLabel="Estado"
                    isHighlighted={estadoFilter !== 'todos'}
                    preserveSelectedColor={
                      estadoFilter !== 'todos' && estadoFilter !== 'existentes'
                    }
                    minMenuWidth={240}
                  />
                </div>
              )}

              {usesSexoFilter && (
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">Sexo</label>
                  <CustomSelect
                    value={sexoFilter}
                    onChange={(next) => setSexoFilter(next)}
                    options={SEXO_FILTER_OPTIONS}
                    ariaLabel="Sexo"
                    isHighlighted={sexoFilter !== 'todos'}
                    minMenuWidth={160}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Área imprimible del reporte */}
      <div className={`${UI_CARD} print-container`}>
        <div className="px-4 py-3.5 bg-white border-b border-[#EDF0F4] flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-[15px] sm:text-base font-bold text-[#0F172A]">
              {currentReportMeta.label} — {view ? getGanaderiaNombre(view.ganaderiaId) : ''}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {usesPeriodFilter
                ? `Período: ${formatDateDisplay(fechaDesde)} al ${formatDateDisplay(fechaHasta)}`
                : `Emitido el ${formatDateDisplay(getTodayLaPaz())}`}
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-3 text-xs font-bold text-[#1F7A38] tabular-nums">
            {reportData.summaryLines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
        </div>

        {/* Vista móvil compacta */}
        <div className={`block sm:hidden ${UI_DIVIDER_LIST} no-print`}>
          {reportData.rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm font-medium text-[#64748B]">
              No hay datos disponibles para este reporte con los filtros actuales.
            </div>
          ) : (
            reportData.rows.map((row) => {
              const isExpanded = expandedCardKey === row.key;
              return (
                <div key={row.key} className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => row.animalId && onSelectAnimal(row.animalId)}
                      className={`font-data font-bold text-sm text-left ${
                        row.animalId ? 'text-[#1F7A38] hover:underline' : 'text-[#0F172A]'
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
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] text-[#475569]"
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

                  <div className="text-xs text-[#475569] flex flex-wrap gap-x-4 gap-y-1">
                    {reportData.columns[2] && row.cells[2] !== undefined && (
                      <div>
                        <span className="text-[#64748B]">{reportData.columns[2]}: </span>
                        <span className={getCellStyle(row.cells[2], 2)}>{row.cells[2]}</span>
                      </div>
                    )}
                    {reportData.columns[3] && row.cells[3] !== undefined && (
                      <div>
                        <span className="text-[#64748B]">{reportData.columns[3]}: </span>
                        <span className={getCellStyle(row.cells[3], 3)}>{row.cells[3]}</span>
                      </div>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="pt-2.5 mt-2 border-t border-[#EDF0F4] text-xs space-y-1.5 bg-[#F8FAFC] p-3 rounded-xl">
                      {reportData.columns.map((col, idx) => {
                        if (idx < 2) return null;
                        return (
                          <div key={col} className="flex justify-between gap-2">
                            <span className="text-[#64748B]">{col}:</span>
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
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1F7A38] text-white text-xs font-bold inline-flex items-center gap-1.5"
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

        {/* Vista escritorio e impresión: tabla limpia */}
        <div className="hidden sm:block print-only overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E4E7EC] text-[#475569]">
                {reportData.columns.map((col) => (
                  <th key={col} className="px-3.5 py-3 font-semibold whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF0F4]">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, reportData.columns.length)}
                    className="px-4 py-10 text-center font-medium text-[#64748B]"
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
                        ? 'hover:bg-[#F8FAFC] cursor-pointer transition-colors'
                        : ''
                    }
                  >
                    {row.cells.map((cell, idx) => (
                      <td
                        key={idx}
                        className={`px-3.5 py-3 align-top ${getCellStyle(cell, idx)} ${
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
