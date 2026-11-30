// Componente de icono con imágenes 3D de bovinos para George, Klas y listados de ganado

import React from 'react';
import type { EstadoGanado, GanaderiaId, Sexo } from '../types/domain';
import maleImg from '../assets/images/bovine_male_3d_1795829033556.jpg';
import femaleImg from '../assets/images/bovine_female_3d_1795829034666.jpg';
import calfImg from '../assets/images/bovine_calf_3d_1795829035202.jpg';
import fatteningImg from '../assets/images/bovine_fattening_3d_1795829035464.jpg';

export interface BovineIconProps {
  sexo?: Sexo;
  estado?: EstadoGanado;
  fechaNacimiento?: string;
  ganaderiaId?: GanaderiaId;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BovineIcon: React.FC<BovineIconProps> = ({
  sexo,
  estado,
  ganaderiaId,
  size = 'sm',
  className = '',
}) => {
  const inactive = estado === 'Vendido' || estado === 'Muerto';

  const dims =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : size === 'md'
        ? 'w-11 h-11 rounded-xl'
        : 'w-9 h-9 rounded-xl';

  let imgSrc = femaleImg;
  if (ganaderiaId === 'george') {
    imgSrc = maleImg;
  } else if (ganaderiaId === 'klas') {
    imgSrc = femaleImg;
  } else if (estado === 'En engorde') {
    imgSrc = fatteningImg;
  } else if (sexo === 'Macho') {
    imgSrc = maleImg;
  } else if (sexo === 'Hembra') {
    imgSrc = femaleImg;
  }

  return (
    <div
      className={`${dims} shrink-0 border border-[#E4E7EC] flex items-center justify-center overflow-hidden bg-white ${
        inactive ? 'opacity-55 grayscale' : ''
      } ${className}`}
      aria-hidden="true"
    >
      <img src={imgSrc} alt="Bovino" className="w-full h-full object-cover" />
    </div>
  );
};
