import { ORDER_STATUS_LABELS } from '../lib/format';
import type { OrderStatus } from '../lib/types';

const STYLES: Record<OrderStatus, { classes: string; dot: string }> = {
  pending: { classes: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
  paid: { classes: 'bg-indigo-50 text-indigo-700 ring-indigo-200', dot: 'bg-indigo-500' },
  shipped: { classes: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-500' },
  delivered: { classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  cancelled: { classes: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
};

export function StatusBadge({ status, label }: { status: OrderStatus; label?: string }) {
  const style = STYLES[status] ?? STYLES.pending;
  return (
    <span className={`badge ring-1 ring-inset ${style.classes}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {label ?? ORDER_STATUS_LABELS[status] ?? status}
    </span>
  );
}
