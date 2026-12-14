import type { PlaceCategory } from '../types';

export interface CategoryStyle {
  label: string;
  color: string;
  bgTint: string;
  textColor: string;
  borderColor: string;
}

export const CATEGORY_STYLES: Record<PlaceCategory, CategoryStyle> = {
  nature: {
    label: 'Nature & Swim',
    color: '#2D6A4F',
    bgTint: 'bg-[#2D6A4F]/10',
    textColor: 'text-[#1B4332]',
    borderColor: 'border-[#2D6A4F]/30',
  },
  adventure: {
    label: 'Adventure',
    color: '#2D6A4F',
    bgTint: 'bg-[#2D6A4F]/10',
    textColor: 'text-[#1B4332]',
    borderColor: 'border-[#2D6A4F]/30',
  },
  food: {
    label: 'Food & Bakery',
    color: '#C85A32',
    bgTint: 'bg-[#C85A32]/10',
    textColor: 'text-[#9F3F1E]',
    borderColor: 'border-[#C85A32]/30',
  },
  bar: {
    label: 'Bars & Rum',
    color: '#B54824',
    bgTint: 'bg-[#C85A32]/10',
    textColor: 'text-[#9F3F1E]',
    borderColor: 'border-[#C85A32]/30',
  },
  history: {
    label: 'Forts & Art',
    color: '#9A6B2F',
    bgTint: 'bg-[#9A6B2F]/12',
    textColor: 'text-[#744D1D]',
    borderColor: 'border-[#9A6B2F]/35',
  },
  stay: {
    label: 'Stays',
    color: '#1F4E5F',
    bgTint: 'bg-[#1F4E5F]/10',
    textColor: 'text-[#163A47]',
    borderColor: 'border-[#1F4E5F]/30',
  },
  beach: {
    label: 'Beach & Reef',
    color: '#1F4E5F',
    bgTint: 'bg-[#1F4E5F]/10',
    textColor: 'text-[#163A47]',
    borderColor: 'border-[#1F4E5F]/30',
  },
  logistics: {
    label: 'Car & Transit',
    color: '#525E58',
    bgTint: 'bg-[#141E1A]/8',
    textColor: 'text-[#39453F]',
    borderColor: 'border-[#141E1A]/20',
  },
};

export function getStatusBadgeClass(status?: string): string {
  const s = (status ?? '').toLowerCase();
  if (s.includes('cancel')) {
    return 'bg-[#C85A32]/15 text-[#9F3F1E] border-[#C85A32]/40';
  }
  if (s.includes('to book') || s.includes('to do')) {
    return 'bg-[#FFCC00]/28 text-[#574200] border-[#D1A700]/45';
  }
  if (s.includes('confirm')) {
    return 'bg-[#9A6B2F]/15 text-[#6F4B1C] border-[#9A6B2F]/35';
  }
  if (s.includes('booked') || s.includes('done') || s.includes('covered')) {
    return 'bg-[#2D6A4F]/14 text-[#163326] border-[#2D6A4F]/35';
  }
  if (s.includes('free') || s.includes('walk-in') || s.includes('pay at gate')) {
    return 'bg-[#1F4E5F]/12 text-[#163A47] border-[#1F4E5F]/30';
  }
  return 'bg-[#141E1A]/8 text-[#39453F] border-[#141E1A]/15';
}
