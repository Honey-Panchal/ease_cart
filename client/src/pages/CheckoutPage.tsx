import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError, errorMessage } from '../lib/api';
import { formatMoney } from '../lib/format';
import type { CheckoutSessionResponse, PreviewResponse, ShippingAddress } from '../lib/types';
import { EmptyState } from '../components/EmptyState';
import { ProductImage } from '../components/ProductImage';
import { PageLoader, Spinner } from '../components/Spinner';

const EMPTY_ADDRESS: ShippingAddress = {
  fullName: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  phone: '',
};

export function CheckoutPage() {
  const { user } = useAuth();
  const { cart, cartLoading, refreshCart } = useShop();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cancelled = searchParams.get('cancelled') === '1';

  const [address, setAddress] = useState<ShippingAddress>(() => ({
    ...EMPTY_ADDRESS,
    fullName: user?.name ?? '',
    phone: user?.phone ?? '',
  }));

  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [promoInput, setPromoInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [applyingPromo, setApplyingPromo] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Recalculate totals whenever the cart or the applied code changes.
  useEffect(() => {
    let cancelledReq = false;
    setPreviewLoading(true);
    setPreviewError(null);
    api<PreviewResponse>('/cart/preview', {
      method: 'POST',
      body: { code: appliedCode || null },
    })
      .then((res) => {
        if (cancelledReq) return;
        setPreview(res);
        if (res.couponError) {
          // The applied code no longer qualifies (e.g. cart total dropped) — unapply it.
          setPromoError(res.couponError);
          setAppliedCode('');
        }
      })
      .catch((err) => {
        if (!cancelledReq) setPreviewError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelledReq) setPreviewLoading(false);
      });
    return () => {
      cancelledReq = true;
    };
  }, [appliedCode, cart.subtotalCents, cart.count]);

  const setField = (field: keyof ShippingAddress, value: string) => {
    setAddress((prev) => ({ ...prev, [field]: value }));
  };

  const applyPromo = async (event?: FormEvent) => {
    event?.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setApplyingPromo(true);
    setPromoError(null);
    try {
      const res = await api<PreviewResponse>('/cart/preview', { method: 'POST', body: { code } });
      if (res.couponError || !res.coupon) {
        setPromoError(res.couponError ?? 'That promo code is not valid.');
        return;
      }
      setAppliedCode(res.coupon.code);
      setPromoInput('');
      setPreview(res);
      toast.success(`Promo ${res.coupon.code} applied — ${res.coupon.percentOff}% off your order.`);
    } catch (err) {
      setPromoError(errorMessage(err));
    } finally {
      setApplyingPromo(false);
    }
  };

  const removePromo = () => {
    setAppliedCode('');
    setPromoError(null);
    toast.info('Promo code removed.');
  };

  const validateAddress = (): string | null => {
    if (address.fullName.trim().length < 2) return 'Enter the full name for delivery.';
    if (address.line1.trim().length < 3) return 'Enter a street address.';
    if (address.city.trim().length < 2) return 'Enter a city.';
    if (address.state.trim().length < 2) return 'Enter a state or region.';
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]*$/.test(address.postalCode.trim())) return 'Enter a valid postal code.';
    if (address.country.trim().length < 2) return 'Enter a country.';
    if (address.phone.trim() && !/^[0-9+().\-\s]*$/.test(address.phone.trim())) return 'Enter a valid phone number.';
    return null;
  };

  const handlePlaceOrder = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const problem = validateAddress();
    if (problem) {
      setFormError(problem);
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<CheckoutSessionResponse>('/checkout/session', {
        method: 'POST',
        body: {
          shippingAddress: {
            ...address,
            fullName: address.fullName.trim(),
            line1: address.line1.trim(),
            line2: address.line2.trim(),
            city: address.city.trim(),
            state: address.state.trim(),
            postalCode: address.postalCode.trim(),
            country: address.country.trim(),
            phone: address.phone.trim(),
          },
          promoCode: appliedCode || null,
        },
      });
      if (res.mode === 'stripe') {
        // Hosted Stripe Checkout page.
        window.location.assign(res.url);
        return;
      }
      // Mock payment: internal success page confirms the order.
      navigate(res.url);
    } catch (err) {
      const message = errorMessage(err);
      setFormError(message);
      toast.error(message);
      if (err instanceof ApiError && err.status === 409) {
        try {
          await refreshCart();
        } catch {
          /* ignore */
        }
      }
      setSubmitting(false);
    }
  };

  const itemCount = useMemo(() => cart.count, [cart.count]);

  if (cartLoading && cart.items.length === 0) return <PageLoader label="Loading checkout…" />;

  if (cart.items.length === 0) {
    return (
      <div className="container-page py-12 lg:py-16">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Checkout</h1>
        {cancelled && (
          <div className="alert-info mt-6">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Your payment was cancelled and you have not been charged. Your cart is saved below whenever you're ready.</span>
          </div>
        )}
        <EmptyState
          className="mt-8"
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Your cart is empty"
          description="Add a few gadgets to your cart before heading to checkout."
          action={
            <Link to="/shop" className="btn btn-primary">
              Browse products <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      </div>
    );
  }

  const totals = preview?.totals ?? null;

  return (
    <div className="container-page py-8 lg:py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">Secure checkout</p>
        <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Checkout</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          {itemCount} item{itemCount === 1 ? '' : 's'} · Paying as <span className="font-medium text-slate-700">{user?.email}</span>
        </p>
      </div>

      {cancelled && (
        <div className="alert-info mb-6">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Your payment was cancelled and you have not been charged. Your cart is still here whenever you're ready.</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} noValidate className="grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* Left column */}
        <div className="min-w-0 space-y-6">
          {/* Shipping address */}
          <section className="card p-5 sm:p-6" aria-labelledby="shipping-heading">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <MapPin className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 id="shipping-heading" className="text-base font-semibold text-slate-900">
                  Shipping address
                </h2>
                <p className="text-xs text-slate-500">Where should we send your order?</p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fullName" className="label">
                  Full name
                </label>
                <input
                  id="fullName"
                  value={address.fullName}
                  onChange={(e) => setField('fullName', e.target.value)}
                  autoComplete="name"
                  className="input"
                  placeholder="Aarav Mehta"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="line1" className="label">
                  Street address
                </label>
                <input
                  id="line1"
                  value={address.line1}
                  onChange={(e) => setField('line1', e.target.value)}
                  autoComplete="address-line1"
                  className="input"
                  placeholder="12, MG Road"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="line2" className="label">
                  Apartment, suite, etc. <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="line2"
                  value={address.line2}
                  onChange={(e) => setField('line2', e.target.value)}
                  autoComplete="address-line2"
                  className="input"
                  placeholder="Flat 4B"
                />
              </div>
              <div>
                <label htmlFor="city" className="label">
                  City
                </label>
                <input
                  id="city"
                  value={address.city}
                  onChange={(e) => setField('city', e.target.value)}
                  autoComplete="address-level2"
                  className="input"
                  placeholder="Mumbai"
                  required
                />
              </div>
              <div>
                <label htmlFor="state" className="label">
                  State / region
                </label>
                <input
                  id="state"
                  value={address.state}
                  onChange={(e) => setField('state', e.target.value)}
                  autoComplete="address-level1"
                  className="input"
                  placeholder="Maharashtra"
                  required
                />
              </div>
              <div>
                <label htmlFor="postalCode" className="label">
                  Postal code
                </label>
                <input
                  id="postalCode"
                  value={address.postalCode}
                  onChange={(e) => setField('postalCode', e.target.value)}
                  autoComplete="postal-code"
                  className="input"
                  placeholder="400001"
                  required
                />
              </div>
              <div>
                <label htmlFor="country" className="label">
                  Country
                </label>
                <input
                  id="country"
                  value={address.country}
                  onChange={(e) => setField('country', e.target.value)}
                  autoComplete="country-name"
                  className="input"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="phone" className="label">
                  Phone <span className="font-normal text-slate-400">(optional, for delivery updates)</span>
                </label>
                <input
                  id="phone"
                  value={address.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  autoComplete="tel"
                  className="input"
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>
          </section>

          {/* Promo code */}
          <section className="card p-5 sm:p-6" aria-labelledby="promo-heading">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <Tag className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 id="promo-heading" className="text-base font-semibold text-slate-900">
                  Promo code
                </h2>
                <p className="text-xs text-slate-500">Try SAVE10, WELCOME15 or EASE20.</p>
              </div>
            </div>

            {appliedCode && preview?.coupon ? (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Tag className="h-4 w-4 text-emerald-600" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-800">
                      {preview.coupon.code} applied · {preview.coupon.percentOff}% off
                    </p>
                    <p className="text-xs text-emerald-700">
                      You're saving {formatMoney(totals?.discountCents ?? 0)} on this order.
                    </p>
                  </div>
                </div>
                <button type="button" onClick={removePromo} className="btn btn-secondary btn-sm">
                  <X className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            ) : (
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <input
                  value={promoInput}
                  onChange={(e) => {
                    setPromoInput(e.target.value.toUpperCase());
                    if (promoError) setPromoError(null);
                  }}
                  placeholder="Enter promo code"
                  aria-label="Promo code"
                  maxLength={40}
                  className={`input flex-1 font-mono tracking-wide uppercase ${promoError ? 'input-error' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => void applyPromo()}
                  disabled={applyingPromo || !promoInput.trim()}
                  className="btn btn-secondary shrink-0"
                >
                  {applyingPromo ? <Spinner className="h-4 w-4" /> : null}
                  Apply code
                </button>
              </div>
            )}
            {promoError && (
              <p className="field-error" role="alert">
                {promoError}
              </p>
            )}
          </section>

          {/* Payment info */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <CreditCard className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Payment</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  When you place your order you'll be taken to a secure payment page to pay by card, UPI or net banking.
                  Every payment is encrypted and processed safely by Stripe.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Order summary */}
        <aside className="lg:sticky lg:top-28 lg:h-fit">
          <div className="card p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">Order summary</h2>

            <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <li key={item.productId} className="flex items-center gap-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-50 ring-1 ring-slate-200/70">
                    <ProductImage
                      src={item.product.image}
                      alt=""
                      slug={item.product.slug}
                      category={item.product.category.slug}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute -top-0 -right-0 grid h-5 min-w-5 place-items-center rounded-bl-lg bg-slate-900/85 px-1 text-[10px] font-bold text-white">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{item.product.name}</p>
                    <p className="text-xs text-slate-500">{formatMoney(item.product.priceCents)} each</p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">{formatMoney(item.lineTotalCents)}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 border-t border-slate-100 pt-4">
              {previewError ? (
                <div className="alert-error">
                  <span className="flex-1 text-xs">{previewError}</span>
                </div>
              ) : !totals ? (
                <div className="space-y-2.5" aria-label="Calculating totals">
                  {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="flex justify-between">
                      <div className="h-3.5 w-20 animate-pulse rounded bg-slate-100" />
                      <div className="h-3.5 w-16 animate-pulse rounded bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : (
                <dl className={`space-y-2.5 text-sm transition-opacity ${previewLoading ? 'opacity-50' : ''}`}>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">
                      Subtotal ({itemCount} item{itemCount === 1 ? '' : 's'})
                    </dt>
                    <dd className="font-medium text-slate-900">{formatMoney(totals.subtotalCents)}</dd>
                  </div>
                  {totals.discountCents > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Discount{appliedCode ? ` (${appliedCode})` : ''}</dt>
                      <dd className="font-medium">−{formatMoney(totals.discountCents)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Shipping</dt>
                    <dd className={`font-medium ${totals.shippingCents === 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                      {totals.shippingCents === 0 ? 'Free' : formatMoney(totals.shippingCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Taxes ({Math.round(totals.taxRate * 100)}%)</dt>
                    <dd className="font-medium text-slate-900">{formatMoney(totals.taxCents)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-3 text-lg">
                    <dt className="font-semibold text-slate-900">Total</dt>
                    <dd className="font-bold tracking-tight text-slate-900">{formatMoney(totals.totalCents)}</dd>
                  </div>
                </dl>
              )}
            </div>

            {formError && (
              <div className="alert-error mt-4" role="alert">
                <span className="text-xs">{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !totals || previewLoading}
              className="btn btn-primary btn-lg mt-5 w-full"
            >
              {submitting ? <Spinner className="h-4.5 w-4.5" /> : <Lock className="h-4.5 w-4.5" />}
              {submitting ? 'Starting secure payment…' : totals ? `Pay ${formatMoney(totals.totalCents)}` : 'Place order'}
            </button>

            <p className="mt-3 text-center text-xs leading-relaxed text-slate-500">
              By placing your order you agree to EaseCart's Terms of Service and Refund Policy.
            </p>

            <div className="mt-4 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Encrypted checkout · Powered by Stripe
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
