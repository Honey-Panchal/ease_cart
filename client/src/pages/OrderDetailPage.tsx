import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CreditCard,
  MapPin,
  Package,
  ReceiptText,
  Truck,
  XCircle,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatDateTime, formatMoney } from '../lib/format';
import type { Order } from '../lib/types';
import { ProductImage } from '../components/ProductImage';
import { PageLoader } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';

const PROGRESS_STEPS = [
  { key: 'placed', label: 'Order placed', icon: ReceiptText },
  { key: 'paid', label: 'Payment confirmed', icon: CreditCard },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: Package },
];

/** Shared order detail body used by the customer and admin order pages. */
export function OrderDetails({ order }: { order: Order }) {
  const address = order.shippingAddress;
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const cancelled = order.status === 'cancelled';
  const currentStep =
    order.status === 'delivered' ? 3 : order.status === 'shipped' ? 2 : order.status === 'paid' ? 1 : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6">
        {/* Progress / timeline */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900">Order progress</h2>
          {cancelled ? (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
              <div>
                <p className="font-semibold">This order was cancelled</p>
                <p className="mt-0.5 text-xs leading-relaxed text-rose-700">
                  No payment was taken. If you still want these items, you can add them to your cart again.
                </p>
              </div>
            </div>
          ) : (
            <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-2">
              {PROGRESS_STEPS.map((step, index) => {
                const done = index <= currentStep;
                const current = index === currentStep;
                const Icon = step.icon;
                return (
                  <li key={step.key} className="relative flex flex-col items-center text-center">
                    {index > 0 && (
                      <span
                        className={`absolute top-4 -left-1/2 hidden h-0.5 w-full sm:block ${done ? 'bg-indigo-500' : 'bg-slate-200'}`}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`relative z-10 grid h-8 w-8 place-items-center rounded-full ring-4 ring-white transition ${
                        done ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'
                      } ${current ? 'shadow-md shadow-indigo-600/30' : ''}`}
                    >
                      {done && index < currentStep ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </span>
                    <span className={`mt-2 text-xs font-semibold ${done ? 'text-slate-900' : 'text-slate-400'}`}>
                      {step.label}
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-400">
                      {step.key === 'placed'
                        ? formatDate(order.createdAt)
                        : step.key === 'paid' && order.paidAt
                          ? formatDate(order.paidAt)
                          : done
                            ? 'Completed'
                            : 'Pending'}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Items */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Package className="h-4.5 w-4.5 text-indigo-600" />
              Items in this order
            </h2>
            <span className="text-sm text-slate-500">
              {itemCount} item{itemCount === 1 ? '' : 's'}
            </span>
          </div>
          <ul className="divide-y divide-slate-100">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-4 px-5 py-4 sm:px-6">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-50 ring-1 ring-slate-200/70">
                  <ProductImage
                    src={item.image}
                    alt=""
                    slug={item.slug}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  {item.slug ? (
                    <Link
                      to={`/product/${item.slug}`}
                      className="block truncate text-sm font-semibold text-slate-900 transition hover:text-indigo-600"
                    >
                      {item.name}
                    </Link>
                  ) : (
                    <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                  )}
                  <p className="mt-0.5 text-xs text-slate-500">
                    Qty {item.quantity} × {formatMoney(item.unitPriceCents)}
                  </p>
                </div>
                <span className="text-sm font-semibold text-slate-900">{formatMoney(item.lineTotalCents)}</span>
              </li>
            ))}
          </ul>

          <dl className="space-y-2.5 border-t border-slate-100 bg-slate-50/60 px-5 py-5 text-sm sm:px-6">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-medium text-slate-900">{formatMoney(order.subtotalCents)}</dd>
            </div>
            {order.discountCents > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
                <dd className="font-medium">−{formatMoney(order.discountCents)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-slate-500">Shipping</dt>
              <dd className={`font-medium ${order.shippingCents === 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                {order.shippingCents === 0 ? 'Free' : formatMoney(order.shippingCents)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Taxes</dt>
              <dd className="font-medium text-slate-900">{formatMoney(order.taxCents)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base">
              <dt className="font-semibold text-slate-900">Total</dt>
              <dd className="font-bold text-slate-900">{formatMoney(order.totalCents)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <aside className="space-y-6">
        <section className="card p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-indigo-600" /> Shipping address
          </h2>
          <address className="mt-3 text-sm leading-relaxed text-slate-600 not-italic">
            <span className="font-semibold text-slate-900">{address.fullName}</span>
            <br />
            {address.line1}
            {address.line2 ? (
              <>
                <br />
                {address.line2}
              </>
            ) : null}
            <br />
            {address.city}, {address.state} {address.postalCode}
            <br />
            {address.country}
            {address.phone ? (
              <>
                <br />
                {address.phone}
              </>
            ) : null}
          </address>
        </section>

        <section className="card p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <CreditCard className="h-4 w-4 text-indigo-600" /> Payment & details
          </h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div>
              <dt className="text-xs text-slate-400">Customer</dt>
              <dd className="text-slate-800">{order.customerName}</dd>
              <dd className="text-xs break-all text-slate-500">{order.customerEmail}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Ordered</dt>
              <dd className="text-slate-800">{formatDateTime(order.createdAt)}</dd>
            </div>
            {order.paidAt && (
              <div>
                <dt className="text-xs text-slate-400">Paid</dt>
                <dd className="text-slate-800">{formatDateTime(order.paidAt)}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-slate-400">Payment reference</dt>
              <dd className="font-mono text-xs break-all text-slate-600">
                {order.paymentIntentId ?? (cancelled ? 'Not charged' : 'Pending')}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Order number</dt>
              <dd className="font-semibold text-slate-800">{order.number}</dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  );
}

export function OrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ order: Order }>(`/orders/${encodeURIComponent(id)}`);
      setOrder(data.order);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <PageLoader label="Loading order…" />;

  if (error || !order) {
    return (
      <div className="card p-8 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Order not found</h2>
        <p className="mt-1.5 text-sm text-slate-500">{error ?? "We couldn't find that order on your account."}</p>
        <Link to="/account/orders" className="btn btn-primary mt-5">
          Back to my orders
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/account/orders" className="link inline-flex items-center gap-1.5 text-sm">
          <ArrowLeft className="h-3.5 w-3.5" /> All orders
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">Order {order.number}</h2>
            <p className="mt-1 text-sm text-slate-500">Placed on {formatDateTime(order.createdAt)}</p>
          </div>
          <StatusBadge status={order.status} />
        </div>
      </div>

      <OrderDetails order={order} />
    </div>
  );
}
