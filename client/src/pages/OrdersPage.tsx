import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Package, RefreshCw } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatMoney, pluralize } from '../lib/format';
import type { Order } from '../lib/types';
import { EmptyState } from '../components/EmptyState';
import { ProductImage } from '../components/ProductImage';
import { StatusBadge } from '../components/StatusBadge';
import { Spinner } from '../components/Spinner';

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setOrders(null);
    try {
      const data = await api<{ orders: Order[] }>('/orders');
      setOrders(data.orders);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Order history</h2>
          <p className="mt-1 text-sm text-slate-500">Track deliveries and revisit past purchases.</p>
        </div>
        <button type="button" onClick={() => void load()} className="btn btn-secondary btn-sm">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {error ? (
        <div className="alert-error items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="btn btn-secondary btn-sm">
            Try again
          </button>
        </div>
      ) : orders === null ? (
        <div className="card grid place-items-center py-16 text-slate-500">
          <Spinner className="h-6 w-6 text-indigo-600" />
          <p className="mt-3 text-sm">Loading your orders…</p>
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No orders yet"
          description="When you place an order it will show up here with live status updates."
          action={
            <Link to="/shop" className="btn btn-primary">
              Start shopping <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => {
            const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <li key={order.id} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="text-sm font-bold text-slate-900">{order.number}</span>
                    <span className="text-xs text-slate-500">
                      Placed {formatDate(order.createdAt)} · {pluralize(totalQty, 'item')}
                    </span>
                  </div>
                  <StatusBadge status={order.status} />
                </div>

                <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="flex -space-x-2.5">
                    {order.items.slice(0, 4).map((item) => (
                      <span
                        key={item.id}
                        className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl bg-slate-50 ring-2 ring-white"
                        title={item.name}
                      >
                        <ProductImage
                          src={item.image}
                          alt=""
                          slug={item.slug}
                          className="h-full w-full object-cover"
                        />
                      </span>
                    ))}
                    {order.items.length > 4 && (
                      <span className="grid h-12 w-12 place-items-center rounded-xl bg-slate-100 text-xs font-semibold text-slate-600 ring-2 ring-white">
                        +{order.items.length - 4}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm text-slate-700">
                      {order.items.map((item) => `${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1.5">
                    <span className="text-base font-bold text-slate-900">{formatMoney(order.totalCents)}</span>
                    <Link to={`/account/orders/${order.id}`} className="btn btn-secondary btn-sm">
                      View details <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
