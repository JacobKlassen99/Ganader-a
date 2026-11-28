// Paleta semántica e iconos consistentes para toda la interfaz ganadera (sin lógica de negocio)

import type React from 'react';
import {
  AlertOctagon,
  ArrowLeftRight,
  Baby,
  CheckCircle2,
  Heart,
  Mars,
  MessageSquare,
  Scale,
  ShoppingCart,
  Tag,
  TrendingUp,
  Venus,
} from 'lucide-react';
import type { EstadoGanado, Sexo, TipoRegistro } from '../types/domain';

export type IconComponent = React.ComponentType<{ className?: string }>;

export function getSexoStyle(sexo: Sexo): {
  textClass: string;
  bgSoftClass: string;
  borderClass: string;
  Icon: IconComponent;
} {
  if (sexo === 'Macho') {
    return {
      textClass: 'text-[#2563A6]',
      bgSoftClass: 'bg-[#EAF2FB]',
      borderClass: 'border-[#B6D1EE]',
      Icon: Mars,
    };
  }
  return {
    textClass: 'text-[#A74777]',
    bgSoftClass: 'bg-[#F9ECF2]',
    borderClass: 'border-[#E2B7CC]',
    Icon: Venus,
  };
}

export function getEstadoStyle(estado: EstadoGanado): {
  textClass: string;
  bgSoftClass: string;
  borderClass: string;
  Icon: IconComponent;
} {
  switch (estado) {
    case 'Actual':
      return {
        textClass: 'text-[#268344]',
        bgSoftClass: 'bg-[#E6F4EB]',
        borderClass: 'border-[#9BD1AE]',
        Icon: CheckCircle2,
      };
    case 'Gestante':
      return {
        textClass: 'text-[#8C619E]',
        bgSoftClass: 'bg-[#F3EDF7]',
        borderClass: 'border-[#CEB8D9]',
        Icon: Heart,
      };
    case 'En engorde':
      return {
        textClass: 'text-[#A66B20]',
        bgSoftClass: 'bg-[#FBF2E4]',
        borderClass: 'border-[#E4C392]',
        Icon: TrendingUp,
      };
    case 'Vendido':
      return {
        textClass: 'text-[#8F5814]',
        bgSoftClass: 'bg-[#F7EBDA]',
        borderClass: 'border-[#DFBA85]',
        Icon: Tag,
      };
    case 'Muerto':
      return {
        textClass: 'text-[#B91C1C]',
        bgSoftClass: 'bg-[#FEF2F2]',
        borderClass: 'border-[#F2B8B8]',
        Icon: AlertOctagon,
      };
  }
}

export function getTipoRegistroStyle(tipo: TipoRegistro | string): {
  textClass: string;
  bgSoftClass: string;
  borderClass: string;
  Icon: IconComponent;
} {
  const lower = tipo.toLowerCase();
  if (lower.includes('nacimiento')) {
    return {
      textClass: 'text-[#268344]',
      bgSoftClass: 'bg-[#E6F4EB]',
      borderClass: 'border-[#9BD1AE]',
      Icon: Baby,
    };
  }
  if (lower.includes('compra')) {
    return {
      textClass: 'text-[#2563A6]',
      bgSoftClass: 'bg-[#EAF2FB]',
      borderClass: 'border-[#B6D1EE]',
      Icon: ShoppingCart,
    };
  }
  if (lower.includes('venta') || lower.includes('vendido')) {
    return {
      textClass: 'text-[#A66B20]',
      bgSoftClass: 'bg-[#FBF2E4]',
      borderClass: 'border-[#E4C392]',
      Icon: Tag,
    };
  }
  if (lower.includes('muerte') || lower.includes('muerto')) {
    return {
      textClass: 'text-[#B91C1C]',
      bgSoftClass: 'bg-[#FEF2F2]',
      borderClass: 'border-[#F2B8B8]',
      Icon: AlertOctagon,
    };
  }
  if (lower.includes('pesaje')) {
    return {
      textClass: 'text-[#2563A6]',
      bgSoftClass: 'bg-[#EAF2FB]',
      borderClass: 'border-[#B6D1EE]',
      Icon: Scale,
    };
  }
  if (lower.includes('observ')) {
    return {
      textClass: 'text-[#B91C1C]',
      bgSoftClass: 'bg-[#FEF2F2]',
      borderClass: 'border-[#F2B8B8]',
      Icon: MessageSquare,
    };
  }
  if (lower.includes('cambio') || lower.includes('estado')) {
    return {
      textClass: 'text-[#8C619E]',
      bgSoftClass: 'bg-[#F3EDF7]',
      borderClass: 'border-[#CEB8D9]',
      Icon: ArrowLeftRight,
    };
  }
  return {
    textClass: 'text-[#194534]',
    bgSoftClass: 'bg-[#E6F1EA]',
    borderClass: 'border-[#B6CDBE]',
    Icon: CheckCircle2,
  };
}
