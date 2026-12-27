import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { useToast } from '../context/ToastContext';
import { api, errorMessage } from '../lib/api';
import { formatMoney } from '../lib/format';
import { writeGuestCart } from '../lib/guestCart';
import { EmptyState } from '../components/EmptyState';
import { ProductImage } from '../components/ProductImage';
import { QuantityStepper } from '../components/QuantityStepper';
import { PageLoader } from '../components/Spinner';

const FREE_SHIPPING_THRESHOLD = 1000000;
const FLAT_SHIPPING = 9900;

export function CartPage() {
  const { user } = useAuth();
  const { cart, cartLoading, updateQuantity, removeFromCart, refreshCart } = useShop();
  const toast = useToast();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  if (cartLoading) return <PageLoader label="Loading your cart…" />;

  if (cart.items.length === 0) {
    return (
      <div className="container-page py-12 lg:py-16">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Your cart</h1>
        <EmptyState
          className="mt-8"
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Your cart is empty"
          description="Looks like you haven't added any gadgets yet. Explore the shop and find something you'll love."
          action={
            <Link to="/shop" className="btn btn-primary">
              Start shopping <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      </div>
    );
  }

  const itemCount = cart.count;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - cart.subtotalCents);
  const shippingEstimate = cart.subtotalCents >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING;
  const progress = Math.min(100, Math.round((cart.subtotalCents / FREE_SHIPPING_THRESHOLD) * 100));
  const hasStockIssue = cart.items.some((item) => item.quantity > item.product.stock);

  const setQty = async (productId: number, quantity: number) => {
    setBusyId(productId);
    try {
      await updateQuantity(productId, quantity);
    } finally {
      setBusyId(null);
    }
  };

  const removeItem = async (productId: number) => {
    setBusyId(productId);
    try {
      await removeFromCart(productId);
    } finally {
      setBusyId(null);
    }
  };

  const clearCart = async () => {
    setClearing(true);
    try {
      if (user) {
        await api('/cart', { method: 'DELETE' });
        await refreshCart();
      } else {
        writeGuestCart([]);
        await refreshCart();
      }
      toast.info('Your cart is now empty.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setClearing(false);
    }
  };

  const checkoutHref = user ? '/checkout' : `/login?next=${encodeURIComponent('/checkout')}`;

  return (
    <div className="container-page py-8 lg:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">Shopping cart</p>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Your cart</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {itemCount} item{itemCount === 1 ? '' : 's'} in your cart
          </p>
        </div>
        <button type="button" onClick={clearCart} disabled={clearing} className="btn btn-ghost btn-sm text-rose-600 hover:bg-rose-50">
          <Trash2 className="h-3.5 w-3.5" />
          {clearing ? 'Clearing…' : 'Clear cart'}
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Items */}
        <div className="min-w-0 space-y-4">
          {/* Free shipping progress */}
          <div className="card p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <Truck className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                {remainingForFree > 0 ? (
                  <p className="text-sm text-slate-700">
                    You're{' '}
                    <span className="font-semibold text-slate-900">{formatMoney(remainingForFree)}</span> away from{' '}
                    <span className="font-semibold text-slate-900">free shipping</span>.
                  </p>
                ) : (
                  <p className="text-sm font-semibold text-emerald-700">
                    Nice! You've unlocked free shipping on this order.
                  </p>
                )}
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${remainingForFree > 0 ? 'bg-indigo-500' : 'bg-emerald-500'}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                  <span>₹0</span>
                  <span>Free shipping at ₹10,000</span>
                </div>
              </div>
            </div>
          </div>

          {hasStockIssue && (
            <div className="alert-error">
              <span>
                Some items in your cart exceed the available stock. Reduce the quantity highlighted below before checking out.
              </span>
            </div>
          )}

          <ul className="space-y-4">
            {cart.items.map((item) => {
              const { product, quantity, lineTotalCents, productId } = item;
              const busy = busyId === productId;
              const overStock = quantity > product.stock;
              return (
                <li
                  key={productId}
                  className={`card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5 ${busy ? 'opacity-60' : ''}`}
                >
                  <Link
                    to={`/product/${product.slug}`}
                    className="block h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-50 sm:h-28 sm:w-28"
                  >
                    <ProductImage
                      src={product.image}
                      alt={product.name}
                      slug={product.slug}
                      category={product.category.slug}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                      {product.category.name}
                    </span>
                    <Link
                      to={`/product/${product.slug}`}
                      className="mt-0.5 block text-base font-semibold text-slate-900 transition hover:text-indigo-600"
                    >
                      {product.name}
                    </Link>
                    <p className="mt-1 text-sm text-slate-500">{formatMoney(product.priceCents)} each</p>
                    {overStock ? (
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium text-rose-600">
                        Only {product.stock} left in stock.
                        <button
                          type="button"
                          onClick={() => void setQty(productId, product.stock)}
                          disabled={busy || product.stock <= 0}
                          className="link text-xs"
                        >
                          {product.stock > 0 ? `Reduce to ${product.stock}` : 'Remove item'}
                        </button>
                      </p>
                    ) : product.stock <= 5 ? (
                      <p className="mt-2 text-xs font-medium text-amber-700">Only {product.stock} left in stock</p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-center sm:gap-3">
                    <div className="flex items-center gap-3">
                      <QuantityStepper
                        value={Math.min(quantity, Math.max(product.stock, 1))}
                        max={Math.max(1, Math.min(product.stock, 99))}
                        onChange={(next) => void setQty(productId, next)}
                        disabled={busy}
                        label={`Quantity of ${product.name}`}
                      />
                      <button
                        type="button"
                        onClick={() => void removeItem(productId)}
                        disabled={busy}
                        className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        aria-label={`Remove ${product.name} from cart`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="text-base font-bold tracking-tight text-slate-900">
                      {formatMoney(overStock ? product.priceCents * product.stock : lineTotalCents)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          <Link to="/shop" className="link inline-flex items-center gap-1.5 text-sm">
            ← Continue shopping
          </Link>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-28 lg:h-fit">
          <div className="card space-y-4 p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">Order summary</h2>

            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">
                  Subtotal ({itemCount} item{itemCount === 1 ? '' : 's'})
                </dt>
                <dd className="font-medium text-slate-900">{formatMoney(cart.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Shipping (estimate)</dt>
                <dd className={`font-medium ${shippingEstimate === 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                  {shippingEstimate === 0 ? 'Free' : formatMoney(shippingEstimate)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Taxes</dt>
                <dd className="text-slate-500">Calculated at checkout</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base">
                <dt className="font-semibold text-slate-900">Estimated total</dt>
                <dd className="font-bold text-slate-900">{formatMoney(cart.subtotalCents + shippingEstimate)}</dd>
              </div>
            </dl>

            <p className="text-xs leading-relaxed text-slate-500">
              Promo codes and final tax are applied at checkout. Free shipping on orders of ₹10,000 or more.
            </p>

            <Link to={checkoutHref} className="btn btn-primary btn-lg w-full">
              {user ? 'Proceed to checkout' : 'Log in to check out'}
              <ArrowRight className="h-4.5 w-4.5" />
            </Link>

            {!user && (
              <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Your cart is saved on this device and will move into your account once you log in or sign up — no
                account yet?{' '}
                <Link to={`/register?next=${encodeURIComponent('/checkout')}`} className="link">
                  Create one
                </Link>
                .
              </p>
            )}

            <div className="flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Secure checkout · 30-day easy returns
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
