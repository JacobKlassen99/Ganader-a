// Gráfico SVG compacto de evolución histórica de peso, limpio y legible al aire libre

import React, { useState } from 'react';
import type { Pesaje } from '../types/domain';
import { formatDateDisplay, parseYmdToUtcMs } from '../utils/dates';
import { formatWeight } from '../utils/format';

interface WeightChartProps {
  pesajesAsc: Pesaje[];
}

export const WeightChart: React.FC<WeightChartProps> = ({ pesajesAsc }) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (pesajesAsc.length < 2) {
    return (
      <div className="py-4 text-xs font-medium text-[#64748B] text-center border border-[#E4E7EC] rounded-xl bg-[#F8FAFC]">
        Registre al menos dos pesajes para visualizar la evolución histórica.
      </div>
    );
  }

  const width = 560;
  const height = 188;
  const padLeft = 48;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const times = pesajesAsc.map((p, idx) => parseYmdToUtcMs(p.fecha) ?? idx * 86400000);
  const minT = Math.min(...times);
  const maxT = Math.max(...times);
  const tSpan = maxT - minT;

  const weights = pesajesAsc.map((p) => p.peso);
  const rawMinW = Math.min(...weights);
  const rawMaxW = Math.max(...weights);
  const wPad = Math.max(5, (rawMaxW - rawMinW) * 0.12);
  const minW = Math.max(0, Math.floor((rawMinW - wPad) / 5) * 5);
  const maxW = Math.ceil((rawMaxW + wPad) / 5) * 5;
  const wSpan = Math.max(1, maxW - minW);

  const points = pesajesAsc.map((p, i) => {
    const xRatio = tSpan > 0 ? (times[i] - minT) / tSpan : i / (pesajesAsc.length - 1);
    const yRatio = (p.peso - minW) / wSpan;
    return {
      x: padLeft + xRatio * innerW,
      y: padTop + innerH - yRatio * innerH,
      pesaje: p,
    };
  });

  const polyline = points.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  const yTicks = [minW, Math.round((minW + maxW) / 2), maxW];
  const activePoint = activeIdx !== null ? points[activeIdx] : points[points.length - 1];

  return (
    <div className="border border-[#E4E7EC] rounded-xl bg-[#F8FAFC] p-3">
      <div className="flex items-center justify-between gap-2 text-xs mb-2 px-0.5">
        <span className="font-semibold text-[#334155]">Evolución de peso</span>
        {activePoint && (
          <span className="font-data text-[#0F172A] font-bold">
            {formatDateDisplay(activePoint.pesaje.fecha)}{' '}
            <span className="text-[#1F7A38] ml-1.5">{formatWeight(activePoint.pesaje.peso)}</span>
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label="Gráfico de evolución de peso"
      >
        {yTicks.map((tick) => {
          const y = padTop + innerH - ((tick - minW) / wSpan) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth="1.2"
                strokeDasharray={tick === minW ? undefined : '4 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fontWeight="600"
                fill="#475569"
                className="font-data"
              >
                {tick}
              </text>
            </g>
          );
        })}

        <polyline
          fill="none"
          stroke="#1F7A38"
          strokeWidth="2.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />

        {points.map((pt, i) => {
          const isSelected = activeIdx === i || (activeIdx === null && i === points.length - 1);
          return (
            <g
              key={pt.pesaje.id}
              onClick={() => setActiveIdx(i)}
              onMouseEnter={() => setActiveIdx(i)}
              className="cursor-pointer"
            >
              <circle cx={pt.x} cy={pt.y} r="13" fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? '5.5' : '4'}
                fill={isSelected ? '#1F7A38' : '#FFFFFF'}
                stroke="#1F7A38"
                strokeWidth="2.4"
              />
            </g>
          );
        })}

        <text
          x={padLeft}
          y={height - 6}
          textAnchor="start"
          fontSize="11"
          fontWeight="600"
          fill="#64748B"
          className="font-data"
        >
          {formatDateDisplay(pesajesAsc[0].fecha)}
        </text>
        <text
          x={width - padRight}
          y={height - 6}
          textAnchor="end"
          fontSize="11"
          fontWeight="600"
          fill="#64748B"
          className="font-data"
        >
          {formatDateDisplay(pesajesAsc[pesajesAsc.length - 1].fecha)}
        </text>
      </svg>
    </div>
  );
};
