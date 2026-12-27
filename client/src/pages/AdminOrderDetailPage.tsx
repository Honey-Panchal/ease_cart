import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  PackageCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDateTime } from '../lib/format';
import type { AdminOrderDetail, OrderStatus } from '../lib/types';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';
import { PageLoader, Spinner } from '../components/Spinner';
import { OrderDetails } from './OrderDetailPage';
import { ORDER_STATUS_LABELS } from '../lib/format';

interface TransitionMeta {
  label: string;
  description: string;
  icon: typeof Truck;
  className: string;
}

const TRANSITIONS: Partial<Record<OrderStatus, TransitionMeta>> = {
  paid: {
    label: 'Mark as paid',
    description: 'Record payment for this order.',
    icon: CheckCircle2,
    className: 'btn btn-primary',
  },
  shipped: {
    label: 'Mark as shipped',
    description: 'Let the customer know their order is on the way.',
    icon: Truck,
    className: 'btn btn-primary',
  },
  delivered: {
    label: 'Mark as delivered',
    description: 'Close out the order as successfully delivered.',
    icon: PackageCheck,
    className: 'btn btn-primary',
  },
  cancelled: {
    label: 'Cancel order',
    description: 'Cancel this order. Stock is not automatically returned.',
    icon: Ban,
    className: 'btn btn-danger',
  },
};

export function AdminOrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const toast = useToast();
  const [data, setData] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState<OrderStatus | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(id)}`));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeStatus = async (next: OrderStatus) => {
    if (!data) return;
    if (next === 'cancelled' && !window.confirm(`Cancel order ${data.order.number}? The customer will see it as cancelled.`)) {
      return;
    }
    setUpdating(next);
    try {
      const res = await api<AdminOrderDetail>(`/admin/orders/${data.order.id}/status`, {
        method: 'PATCH',
        body: { status: next },
      });
      setData(res);
      toast.success(`Order ${res.order.number} is now ${ORDER_STATUS_LABELS[next]?.toLowerCase() ?? next}.`);
    } catch (err) {
      toast.error(errorMessage(err));
      try {
        await load();
      } catch {
        /* ignore */
      }
    } finally {
      setUpdating(null);
    }
  };

  if (loading) return <PageLoader label="Loading order…" />;

  if (error || !data) {
    return (
      <div className="card p-8 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-rose-50 text-rose-600">
          <XCircle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">Couldn't load this order</h2>
        <p className="mt-1.5 text-sm text-slate-500">{error ?? 'Order not found.'}</p>
        <Link to="/admin/orders" className="btn btn-primary mt-5">
          Back to orders
        </Link>
      </div>
    );
  }

  const { order, allowedTransitions } = data;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/admin/orders" className="link inline-flex items-center gap-1.5 text-sm">
          <ArrowLeft className="h-3.5 w-3.5" /> All orders
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex flex-wrap items-center gap-3 text-xl font-bold tracking-tight text-slate-900">
              Order {order.number}
              <StatusBadge status={order.status} />
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Placed {formatDateTime(order.createdAt)} by {order.customerName} · {order.customerEmail}
            </p>
          </div>
        </div>
      </div>

      {/* Status management */}
      <section className="card p-5 sm:p-6" aria-labelledby="status-heading">
        <h3 id="status-heading" className="text-base font-semibold text-slate-900">
          Update order status
        </h3>
        {allowedTransitions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            This order is <span className="font-semibold text-slate-700">{ORDER_STATUS_LABELS[order.status]?.toLowerCase() ?? order.status}</span>{' '}
            and can no longer change status.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-500">
              Choose the next step for this order. Only valid transitions are shown.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {allowedTransitions.map((next) => {
                const meta = TRANSITIONS[next] ?? {
                  label: `Mark as ${next}`,
                  description: '',
                  icon: CheckCircle2,
                  className: 'btn btn-primary',
                };
                const Icon = meta.icon;
                const busy = updating === next;
                const disabled = updating !== null;
                return (
                  <div key={next} className="flex min-w-56 flex-1 flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-none">
                    <p className="text-sm font-semibold text-slate-900">{ORDER_STATUS_LABELS[next] ?? next}</p>
                    <p className="text-xs leading-relaxed text-slate-500">{meta.description}</p>
                    <button
                      type="button"
                      onClick={() => void changeStatus(next)}
                      disabled={disabled}
                      className={`${meta.className} btn-sm mt-auto self-start`}
                    >
                      {busy ? <Spinner className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                      {meta.label}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <OrderDetails order={order} />
    </div>
  );
}
