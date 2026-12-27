import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Mail,
  MapPin,
  Package,
  ReceiptText,
  Truck,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useToast } from '../context/ToastContext';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import type { Order } from '../lib/types';
import { ProductImage } from '../components/ProductImage';
import { PageLoader, Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';

function addBusinessDays(iso: string, days: number): string {
  const date = new Date(iso);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    const dow = date.getDay();
    if (dow !== 0 && dow !== 6) added += 1;
  }
  return date.toISOString();
}

export function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const { refreshCart } = useShop();
  const toast = useToast();

  const sessionId = searchParams.get('session_id');
  const mockOrder = searchParams.get('mock_order');
  const mockToken = searchParams.get('token');

  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(() =>
    sessionId || (mockOrder && mockToken) ? 'loading' : 'error',
  );
  const startedRef = useRef(false);

  const confirm = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      let res: { order: Order };
      if (sessionId) {
        res = await api<{ order: Order }>('/checkout/confirm', { method: 'POST', body: { sessionId } });
      } else if (mockOrder && mockToken) {
        res = await api<{ order: Order }>('/checkout/confirm', {
          method: 'POST',
          body: { mockOrderId: Number(mockOrder), mockToken },
        });
      } else {
        throw new Error('Missing payment reference. Return to your cart and try checking out again.');
      }
      setOrder(res.order);
      setStatus('ready');
      // The server clears the cart when payment is finalized.
      try {
        await refreshCart();
      } catch {
        /* the confirmation is what matters */
      }
    } catch (err) {
      setError(errorMessage(err));
      setStatus('error');
    }
  }, [sessionId, mockOrder, mockToken, refreshCart]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (!sessionId && !(mockOrder && mockToken)) {
      setError('Missing payment reference. Return to your cart and try checking out again.');
      setStatus('error');
      return;
    }
    void confirm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = async () => {
    await confirm();
    if (order) toast.success('Payment confirmed.');
  };

  if (status === 'loading') {
    return (
      <div className="container-page py-20">
        <PageLoader label="Confirming your payment and finalizing your order…" />
      </div>
    );
  }

  if (status === 'error' || !order) {
    return (
      <div className="container-page py-12 lg:py-16">
        <div className="card mx-auto max-w-lg p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">We couldn't confirm your payment</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {error ?? 'Something went wrong while confirming your order.'}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            If you were charged, don't worry — confirming again is safe and won't create a duplicate order.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => void retry()} className="btn btn-primary">
              Try confirming again
            </button>
            <Link to="/account/orders" className="btn btn-secondary">
              View my orders
            </Link>
            <Link to="/cart" className="btn btn-ghost">
              Back to cart
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const address = order.shippingAddress;
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const isMockPayment = order.paymentIntentId?.startsWith('mock_') ?? false;
  const eta = addBusinessDays(order.createdAt, 5);

  return (
    <div className="container-page py-10 lg:py-14">
      {/* Hero */}
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <p className="mt-5 text-xs font-semibold tracking-wider text-emerald-600 uppercase">Payment received</p>
        <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Thank you, {order.customerName.split(' ')[0]}! Your order is confirmed.
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Order <span className="font-semibold text-slate-900">{order.number}</span> is being prepared. A confirmation
          was sent to <span className="font-medium text-slate-800">{order.customerEmail}</span>.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <StatusBadge status={order.status} />
          <span className="badge bg-slate-100 text-slate-600">Placed {formatDate(order.createdAt)}</span>
        </div>
      </div>

      <div className="mx-auto mt-10 grid max-w-5xl gap-6 lg:grid-cols-[1fr_320px]">
        {/* Items + totals */}
        <section className="card overflow-hidden" aria-labelledby="confirmed-items">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 id="confirmed-items" className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Package className="h-4.5 w-4.5 text-indigo-600" />
              Your items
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
              <dt className="font-semibold text-slate-900">Total paid</dt>
              <dd className="font-bold text-slate-900">{formatMoney(order.totalCents)}</dd>
            </div>
          </dl>
        </section>

        {/* Side info */}
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Truck className="h-4.5 w-4.5 text-indigo-600" />
              Delivery
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Estimated delivery{' '}
              <span className="font-semibold text-slate-900">{formatDate(eta)}</span> · standard shipping (3–5 business
              days).
            </p>
            <div className="mt-4 flex items-start gap-2.5 border-t border-slate-100 pt-4 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <address className="leading-relaxed text-slate-600 not-italic">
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
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <CreditCard className="h-4.5 w-4.5 text-indigo-600" />
              Payment
            </h2>
            <p className="mt-3 text-sm text-slate-600">
              {isMockPayment ? 'Payment received. Your order is confirmed.' : 'Payment confirmed securely via Stripe.'}
            </p>
            {order.paymentIntentId && !isMockPayment && (
              <p className="mt-1 truncate font-mono text-xs text-slate-400" title={order.paymentIntentId}>
                {order.paymentIntentId}
              </p>
            )}
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
              <Mail className="h-3.5 w-3.5" /> Order confirmation for {order.customerEmail}
            </p>
          </section>

          <div className="flex flex-col gap-2.5">
            <Link to={`/account/orders/${order.id}`} className="btn btn-primary w-full">
              <ReceiptText className="h-4 w-4" />
              View order details
            </Link>
            <Link to="/shop" className="btn btn-secondary w-full">
              Continue shopping <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
