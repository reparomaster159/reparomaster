import { ChefHat, FlaskConical, ShieldCheck, Shirt, Wrench, type LucideIcon } from 'lucide-react';
import type { MaintenanceKind, ProductCategory } from '@/data/types';

interface Meta {
  label: string;
  hint: string;
  icon: LucideIcon;
  pill: string;
}

export const PRODUCT_CATEGORIES: ProductCategory[] = ['lavanderia', 'cozinha', 'diluidores'];

export const PRODUCT_META: Record<ProductCategory, Meta> = {
  lavanderia: {
    label: 'Lavanderia',
    hint: 'Produtos para lavanderia',
    icon: Shirt,
    pill: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/40',
  },
  cozinha: {
    label: 'Cozinha',
    hint: 'Produtos para cozinha',
    icon: ChefHat,
    pill: 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-400/40',
  },
  diluidores: {
    label: 'Diluidores',
    hint: 'Diluidores e dosadores',
    icon: FlaskConical,
    pill: 'bg-violet-400/15 text-violet-200 ring-1 ring-violet-400/40',
  },
};

export const MAINTENANCE_KINDS: MaintenanceKind[] = ['preventiva', 'corretiva'];

export const MAINTENANCE_META: Record<MaintenanceKind, Meta> = {
  preventiva: {
    label: 'Preventiva',
    hint: 'Manutenções programadas',
    icon: ShieldCheck,
    pill: 'bg-green-500/15 text-green-300 ring-1 ring-green-500/40',
  },
  corretiva: {
    label: 'Corretiva',
    hint: 'Reparos e correções',
    icon: Wrench,
    pill: 'bg-accent/15 text-accent ring-1 ring-accent/40',
  },
};

export const isProductCategory = (value: string | null): value is ProductCategory =>
  value !== null && (PRODUCT_CATEGORIES as string[]).includes(value);

export const isMaintenanceKind = (value: string | null): value is MaintenanceKind =>
  value !== null && (MAINTENANCE_KINDS as string[]).includes(value);
