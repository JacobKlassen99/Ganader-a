// Paleta semántica e iconos consistentes para toda la interfaz ganadera (sin lógica de negocio)

import type React from 'react';
import {
  ArrowLeftRight,
  Baby,
  CheckCircle2,
  CircleAlert,
  Heart,
  Layers,
  Mars,
  MessageSquare,
  Scale,
  ShoppingCart,
  Tag,
  TrendingUp,
  Venus,
} from 'lucide-react';
import type { EstadoGanado, Procedencia, Sexo, TipoRegistro } from '../types/domain';
import type { CustomSelectOption } from '../components/CustomSelect';

export type IconComponent = React.ComponentType<{ className?: string }>;

export type SemanticTone = 'green' | 'blue' | 'rose' | 'violet' | 'amber' | 'red' | 'slate';

export const TONE_STYLES: Record<
  SemanticTone,
  {
    textClass: string;
    bgSoftClass: string;
    borderClass: string;
  }
> = {
  green: {
    textClass: 'text-[#1F7A38]',
    bgSoftClass: 'bg-[#EDF8F0]',
    borderClass: 'border-[#D5EEDB]',
  },
  blue: {
    textClass: 'text-[#2563EB]',
    bgSoftClass: 'bg-[#EFF6FF]',
    borderClass: 'border-[#DBEAFE]',
  },
  rose: {
    textClass: 'text-[#BE185D]',
    bgSoftClass: 'bg-[#FDF2F8]',
    borderClass: 'border-[#FCE7F3]',
  },
  violet: {
    textClass: 'text-[#7C3AED]',
    bgSoftClass: 'bg-[#F5F3FF]',
    borderClass: 'border-[#EDE9FE]',
  },
  amber: {
    textClass: 'text-[#C26A0A]',
    bgSoftClass: 'bg-[#FFFBEB]',
    borderClass: 'border-[#FDE68A]',
  },
  red: {
    textClass: 'text-[#C81E1E]',
    bgSoftClass: 'bg-[#FEF2F2]',
    borderClass: 'border-[#FECACA]',
  },
  slate: {
    textClass: 'text-[#475569]',
    bgSoftClass: 'bg-[#F1F5F9]',
    borderClass: 'border-[#E2E8F0]',
  },
};

export interface SemanticStyle {
  tone: SemanticTone;
  textClass: string;
  bgSoftClass: string;
  borderClass: string;
  Icon: IconComponent;
}

export function getSexoStyle(sexo: Sexo): SemanticStyle {
  if (sexo === 'Macho') {
    return {
      tone: 'blue',
      ...TONE_STYLES.blue,
      Icon: Mars,
    };
  }
  return {
    tone: 'rose',
    ...TONE_STYLES.rose,
    Icon: Venus,
  };
}

export function getEstadoStyle(estado: EstadoGanado): SemanticStyle {
  switch (estado) {
    case 'Actual':
      return {
        tone: 'green',
        ...TONE_STYLES.green,
        Icon: CheckCircle2,
      };
    case 'Gestante':
      return {
        tone: 'violet',
        ...TONE_STYLES.violet,
        Icon: Heart,
      };
    case 'En engorde':
      return {
        tone: 'amber',
        textClass: 'text-[#D97706]',
        bgSoftClass: 'bg-[#FFFBEB]',
        borderClass: 'border-[#FDE68A]',
        Icon: TrendingUp,
      };
    case 'Vendido':
      return {
        tone: 'amber',
        textClass: 'text-[#A65A17]',
        bgSoftClass: 'bg-[#FFFBEB]',
        borderClass: 'border-[#FDE68A]',
        Icon: Tag,
      };
    case 'Muerto':
      return {
        tone: 'red',
        ...TONE_STYLES.red,
        Icon: CircleAlert,
      };
  }
}

export function getEstadoSelectOption(estado: EstadoGanado): CustomSelectOption<EstadoGanado> {
  const st = getEstadoStyle(estado);
  return {
    value: estado,
    label: estado,
    icon: st.Icon,
    iconClassName: st.textClass,
    textClassName: st.textClass,
  };
}

export function getProcedenciaSelectOption(
  procedencia: Procedencia
): CustomSelectOption<Procedencia> {
  switch (procedencia) {
    case 'Nacimiento':
      return {
        value: 'Nacimiento',
        label: 'Nacimiento',
        icon: Baby,
        iconClassName: 'text-[#1F7A38]',
      };
    case 'Compra':
      return {
        value: 'Compra',
        label: 'Compra',
        icon: ShoppingCart,
        iconClassName: 'text-[#2563EB]',
      };
    case 'Existente':
      return {
        value: 'Existente',
        label: 'Existente',
        icon: Layers,
        iconClassName: 'text-[#475569]',
      };
  }
}

export const SEXO_FILTER_OPTIONS: readonly CustomSelectOption<'todos' | Sexo>[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'Macho', label: 'Macho', icon: Mars, iconClassName: 'text-[#2563EB]' },
  { value: 'Hembra', label: 'Hembra', icon: Venus, iconClassName: 'text-[#BE185D]' },
];

export function getTipoRegistroStyle(tipo: TipoRegistro | string): SemanticStyle {
  const lower = tipo.toLowerCase();
  if (lower.includes('nacimiento')) {
    return {
      tone: 'green',
      ...TONE_STYLES.green,
      Icon: Baby,
    };
  }
  if (lower.includes('compra')) {
    return {
      tone: 'blue',
      ...TONE_STYLES.blue,
      Icon: ShoppingCart,
    };
  }
  if (lower.includes('venta') || lower.includes('vendido')) {
    return {
      tone: 'amber',
      ...TONE_STYLES.amber,
      Icon: Tag,
    };
  }
  if (lower.includes('muerte') || lower.includes('muerto')) {
    return {
      tone: 'red',
      ...TONE_STYLES.red,
      Icon: CircleAlert,
    };
  }
  if (lower.includes('pesaje')) {
    return {
      tone: 'blue',
      ...TONE_STYLES.blue,
      Icon: Scale,
    };
  }
  if (lower.includes('observ')) {
    return {
      tone: 'red',
      ...TONE_STYLES.red,
      Icon: MessageSquare,
    };
  }
  if (lower.includes('cambio') || lower.includes('estado')) {
    return {
      tone: 'violet',
      ...TONE_STYLES.violet,
      Icon: ArrowLeftRight,
    };
  }
  return {
    tone: 'green',
    ...TONE_STYLES.green,
    Icon: CheckCircle2,
  };
}
