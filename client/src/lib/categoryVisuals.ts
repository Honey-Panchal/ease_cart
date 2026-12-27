import {
  Cable,
  Headphones,
  Laptop,
  Lightbulb,
  Package,
  Smartphone,
  Watch,
  type LucideIcon,
} from 'lucide-react';

export interface CategoryVisual {
  /** Tailwind gradient stops used on the placeholder tile. */
  gradient: string;
  icon: LucideIcon;
}

const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  audio: { gradient: 'from-indigo-500 via-violet-500 to-purple-600', icon: Headphones },
  phones: { gradient: 'from-sky-500 via-blue-500 to-indigo-600', icon: Smartphone },
  computing: { gradient: 'from-emerald-500 via-teal-500 to-cyan-600', icon: Laptop },
  wearables: { gradient: 'from-rose-500 via-pink-500 to-fuchsia-600', icon: Watch },
  accessories: { gradient: 'from-amber-500 via-orange-500 to-rose-500', icon: Cable },
  smarthome: { gradient: 'from-cyan-500 via-sky-500 to-indigo-500', icon: Lightbulb },
};

const DEFAULT_VISUAL: CategoryVisual = {
  gradient: 'from-slate-500 via-indigo-500 to-violet-600',
  icon: Package,
};

export function getCategoryVisual(slug?: string | null): CategoryVisual {
  return (slug && CATEGORY_VISUALS[slug]) || DEFAULT_VISUAL;
}
