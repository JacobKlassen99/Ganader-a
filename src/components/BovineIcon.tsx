// Icono gráfico local 3D semirrealista de ganado bovino con respaldo SVG automático

import React, { useState } from 'react';
import type { EstadoGanado, Sexo } from '../types/domain';
import { getAgeInMonths } from '../utils/dates';

const BOVINE_ASSETS = {
  male: '/src/assets/images/bovine_male_3d_1795829033556.jpg',
  female: '/src/assets/images/bovine_female_3d_1795829034666.jpg',
  calf: '/src/assets/images/bovine_calf_3d_1795829035202.jpg',
  fattening: '/src/assets/images/bovine_fattening_3d_1795829035464.jpg',
} as const;

export interface BovineIconProps {
  sexo: Sexo;
  estado?: EstadoGanado;
  fechaNacimiento?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function selectAsset(sexo: Sexo, estado?: EstadoGanado, fechaNacimiento?: string): string {
  const months = fechaNacimiento ? getAgeInMonths(fechaNacimiento) : null;
  if (months !== null && months < 10) {
    return BOVINE_ASSETS.calf;
  }
  if (estado === 'En engorde') {
    return BOVINE_ASSETS.fattening;
  }
  return sexo === 'Macho' ? BOVINE_ASSETS.male : BOVINE_ASSETS.female;
}

export const BovineIcon: React.FC<BovineIconProps> = ({
  sexo,
  estado,
  fechaNacimiento,
  size = 'sm',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const src = selectAsset(sexo, estado, fechaNacimiento);
  const inactive = estado === 'Vendido' || estado === 'Muerto';

  const dims =
    size === 'lg'
      ? 'w-14 h-14'
      : size === 'md'
        ? 'w-11 h-11'
        : 'w-9 h-9';

  if (failed) {
    return (
      <div
        className={`${dims} shrink-0 rounded-md bg-[#E6F1EA] border border-[#BDD0C4] flex items-center justify-center ${
          inactive ? 'opacity-55 grayscale' : ''
        } ${className}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6 text-[#194534]" fill="currentColor">
          <path d="M7 11c-2-1-3-3-3.5-5 1.5 1.5 3.5 2 5.5 2.2 2.5-.8 5.5-1.2 9-1.2s6.5.4 9 1.2c2-.2 4-.7 5.5-2.2-.5 2-1.5 4-3.5 5 1.5 1.2 2.5 2.8 3 4.5-1.6.7-3.5.5-5-.4l-1 7.2c-.3 2-1.5 3.8-3.2 5l-.5 3.2c-.3 2-2 3.5-4 3.5h-2.6c-2 0-3.7-1.5-4-3.5l-.5-3.2c-1.7-1.2-2.9-3-3.2-5l-1-7.2c-1.5.9-3.4 1.1-5 .4.5-1.7 1.5-3.3 3-4.5z" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 flex items-center justify-center overflow-hidden bg-white ${
        inactive ? 'opacity-55 grayscale' : ''
      } ${className}`}
    >
      <img
        src={src}
        alt={sexo === 'Macho' ? 'Bovino macho' : 'Bovino hembra'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain mix-blend-multiply select-none"
        loading="lazy"
      />
    </div>
  );
};
