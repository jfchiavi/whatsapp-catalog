import type { BadgeVariant } from '@/components/dashboard/ui/Badge';

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  contacted: 'Contactado',
  confirmed: 'Confirmado',
  completed: 'Completado',
  cancelled: 'Cancelado',
};

export const ORDER_STATUS_VARIANTS: Record<string, BadgeVariant> = {
  pending: 'warning',
  contacted: 'info',
  confirmed: 'success',
  completed: 'neutral',
  cancelled: 'danger',
};

export function orderStatusLabel(status: string) {
  return ORDER_STATUS_LABELS[status] ?? status;
}

export function orderStatusVariant(status: string): BadgeVariant {
  return ORDER_STATUS_VARIANTS[status] ?? 'neutral';
}
