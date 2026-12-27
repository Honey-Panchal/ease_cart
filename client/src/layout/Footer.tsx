import { Link } from 'react-router-dom';
import { CreditCard, ShieldCheck, Truck, Zap } from 'lucide-react';

const shopLinks = [
  { label: 'All products', to: '/shop' },
  { label: 'Audio', to: '/shop?category=audio' },
  { label: 'Phones', to: '/shop?category=phones' },
  { label: 'Computing', to: '/shop?category=computing' },
  { label: 'Wearables', to: '/shop?category=wearables' },
  { label: 'Accessories', to: '/shop?category=accessories' },
  { label: 'Smart Home', to: '/shop?category=smarthome' },
];

const accountLinks = [
  { label: 'My account', to: '/account' },
  { label: 'My orders', to: '/account/orders' },
  { label: 'Favourites', to: '/wishlist' },
  { label: 'Shopping cart', to: '/cart' },
];

export function Footer() {
  return (
    <footer className="mt-20 bg-slate-900 text-slate-300">
      <div className="container-page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link to="/" className="flex items-center gap-2" aria-label="EaseCart home">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white">
              <Zap className="h-5 w-5" fill="currentColor" strokeWidth={0} />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-white">
              Ease<span className="text-indigo-400">Cart</span>
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">
            Thoughtfully chosen electronics and gadgets for every part of your day — from audio and wearables to
            smart-home essentials. Genuine products, honest prices and delivery across India.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">Shop</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {shopLinks.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="text-slate-400 transition hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">Account</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {accountLinks.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="text-slate-400 transition hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">Why EaseCart</h3>
          <ul className="mt-4 space-y-3 text-sm text-slate-400">
            <li className="flex items-start gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
              <span>Free shipping on orders over ₹10,000.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
              <span>Secure, encrypted payments powered by Stripe.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
              <span>30-day easy returns and a one-year warranty on every product.</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} EaseCart. All rights reserved.</p>
          <p>Prices in INR (₹) · Secure payments by Stripe</p>
        </div>
      </div>
    </footer>
  );
}
