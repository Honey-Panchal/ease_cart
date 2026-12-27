import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatMoney, pluralize } from '../lib/format';
import type { Category, Product, ProductsResponse } from '../lib/types';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';

const VALUE_PROPS = [
  { icon: Truck, title: 'Free shipping over ₹10,000', text: 'Fast 3–5 day delivery on every order above ₹10,000.' },
  { icon: RotateCcw, title: '30-day returns', text: 'Changed your mind? Send it back within 30 days.' },
  { icon: ShieldCheck, title: 'Secure checkout', text: 'Payments are encrypted and processed safely via Stripe.' },
  { icon: Headphones, title: 'Friendly support', text: 'Questions about a gadget? We are here 7 days a week.' },
];

export function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [newest, setNewest] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      api<{ categories: Category[] }>('/categories'),
      api<ProductsResponse>('/products?featured=1&sort=featured&pageSize=8'),
      api<ProductsResponse>('/products?sort=newest&pageSize=4'),
    ])
      .then(([cats, feat, fresh]) => {
        if (cancelled) return;
        setCategories(cats.categories);
        setFeatured(feat.items);
        setNewest(fresh.items);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const heroMain = featured[0];
  const heroTop = featured[1];
  const heroBottom = featured[2];
  const mainCardClass =
    'absolute top-1/2 left-1/2 w-56 -rotate-3 overflow-hidden rounded-3xl bg-white shadow-2xl shadow-indigo-900/25 sm:w-64';

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-br from-indigo-50 via-white to-violet-100">
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-violet-200/40 blur-3xl" />

        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-2 lg:gap-8 lg:py-20">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              New season · gadgets that feel effortless
            </span>
            <h1 className="mt-5 text-4xl leading-[1.08] font-extrabold tracking-tight text-slate-900 sm:text-5xl xl:text-6xl">
              Tech that makes every day{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">easier.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Headphones, phones, laptops and smart-home gear — picked for quality, priced for real life. Free shipping
              over ₹10,000 and a checkout that takes seconds.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/shop" className="btn btn-primary btn-lg">
                Shop all products
                <ArrowRight className="h-4.5 w-4.5" />
              </Link>
              <Link to="/shop?category=audio" className="btn btn-secondary btn-lg">
                Explore audio
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Free shipping over ₹10,000
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                30-day returns
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Secure encrypted checkout
              </li>
            </ul>
          </div>

          {/* Hero visual — uses the first featured products (with their admin-uploaded photos) */}
          <div className="relative mx-auto h-[350px] w-full max-w-[440px] sm:h-[430px]">
            <div aria-hidden="true" className="absolute inset-8 rotate-3 rounded-[3rem] bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 shadow-2xl shadow-indigo-600/25" />
            <div aria-hidden="true" className="absolute inset-8 -rotate-2 rounded-[3rem] bg-white/10 ring-1 ring-white/30" />

            {heroMain ? (
              <Link
                to={`/product/${heroMain.slug}`}
                className={`${mainCardClass} transition duration-200 hover:scale-[1.03]`}
                style={{ translate: '-50% calc(-50% - 26px)' }}
              >
                <ProductImage
                  src={heroMain.image}
                  alt=""
                  slug={heroMain.slug}
                  category={heroMain.category.slug}
                  className="aspect-square w-full object-cover"
                />
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">{heroMain.name}</p>
                    <p className="text-[11px] text-slate-500">{formatMoney(heroMain.priceCents)}</p>
                  </div>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-600 text-white">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            ) : (
              <div className={mainCardClass} style={{ translate: '-50% calc(-50% - 26px)' }}>
                <ProductImage src="" alt="" category="audio" className="aspect-square w-full object-cover" />
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">Fresh gadgets, fair prices</p>
                    <p className="text-[11px] text-slate-500">New arrivals every week</p>
                  </div>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-600 text-white">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            )}

            {heroTop ? (
              <Link
                to={`/product/${heroTop.slug}`}
                className="absolute top-2 right-0 block w-32 rotate-6 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl shadow-indigo-900/15 transition duration-200 hover:scale-105 sm:w-36"
              >
                <ProductImage
                  src={heroTop.image}
                  alt=""
                  slug={heroTop.slug}
                  category={heroTop.category.slug}
                  className="aspect-square w-full rounded-xl object-cover"
                />
              </Link>
            ) : (
              <div className="absolute top-2 right-0 w-32 rotate-6 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl shadow-indigo-900/15 sm:w-36">
                <ProductImage src="" alt="" category="wearables" className="aspect-square w-full rounded-xl object-cover" />
              </div>
            )}
            {heroBottom ? (
              <Link
                to={`/product/${heroBottom.slug}`}
                className="absolute bottom-1 -left-3 block w-28 -rotate-6 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl shadow-indigo-900/15 transition duration-200 hover:scale-105 sm:-left-4 sm:w-32"
              >
                <ProductImage
                  src={heroBottom.image}
                  alt=""
                  slug={heroBottom.slug}
                  category={heroBottom.category.slug}
                  className="aspect-square w-full rounded-xl object-cover"
                />
              </Link>
            ) : (
              <div className="absolute bottom-1 -left-3 w-28 -rotate-6 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl shadow-indigo-900/15 sm:-left-4 sm:w-32">
                <ProductImage src="" alt="" category="phones" className="aspect-square w-full rounded-xl object-cover" />
              </div>
            )}

            <div aria-hidden="true" className="absolute top-9 left-0 flex -rotate-3 items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow-lg shadow-indigo-900/10">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                <Truck className="h-4 w-4" />
              </span>
              <span className="text-xs leading-tight font-semibold text-slate-800">
                Free shipping
                <br />
                <span className="font-normal text-slate-500">over ₹10,000</span>
              </span>
            </div>
            <div aria-hidden="true" className="absolute right-0 bottom-10 flex rotate-3 items-center gap-1.5 rounded-2xl bg-white px-3 py-2 shadow-lg shadow-indigo-900/10">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="text-xs font-semibold text-slate-800">Rated 4.6/5 by our customers</span>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page space-y-16 py-14 sm:space-y-20">
        {error && (
          <div className="alert-error items-center justify-between">
            <span>{error}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </button>
          </div>
        )}

        {/* Categories */}
        <section aria-labelledby="categories-heading">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="categories-heading" className="section-title">
                Shop by category
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">Find the right gadget for every corner of your life.</p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {loading
              ? Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="card animate-pulse p-3">
                    <div className="aspect-square rounded-xl bg-slate-100" />
                    <div className="mt-3 h-4 w-2/3 rounded bg-slate-100" />
                    <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
                  </div>
                ))
              : categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/shop?category=${cat.slug}`}
                    className="group card overflow-hidden p-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-2 hover:ring-indigo-500/40"
                  >
                    <div className="overflow-hidden rounded-xl bg-slate-50">
                      <ProductImage
                        src={cat.image}
                        alt=""
                        category={cat.slug}
                        className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-900 group-hover:text-indigo-600">{cat.name}</p>
                    <p className="text-xs text-slate-500">{pluralize(cat.productCount, 'product')}</p>
                  </Link>
                ))}
          </div>
        </section>

        {/* Featured */}
        <section aria-labelledby="featured-heading">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="featured-heading" className="section-title">
                Featured picks
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">Our most-loved gadgets, hand-picked by the EaseCart team.</p>
            </div>
            <Link to="/shop?sort=featured" className="link hidden shrink-0 items-center gap-1 text-sm sm:inline-flex">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)
              : featured.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
          <div className="mt-6 text-center sm:hidden">
            <Link to="/shop?sort=featured" className="btn btn-secondary">
              View all featured <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Value props */}
        <section aria-label="Why shop with EaseCart" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {VALUE_PROPS.map((prop) => (
            <div key={prop.title} className="card flex items-start gap-4 p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <prop.icon className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{prop.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{prop.text}</p>
              </div>
            </div>
          ))}
        </section>

        {/* New arrivals */}
        <section aria-labelledby="new-heading">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="new-heading" className="section-title">
                New arrivals
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">Fresh gear, straight off the truck.</p>
            </div>
            <Link to="/shop?sort=newest" className="link hidden shrink-0 items-center gap-1 text-sm sm:inline-flex">
              See what's new <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)
              : newest.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </section>

        {/* Promo banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 px-6 py-10 text-white shadow-xl shadow-indigo-600/20 sm:px-10 sm:py-12">
          <div className="pointer-events-none absolute -top-20 -right-10 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-fuchsia-400/20 blur-2xl" />
          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div>
              <span className="badge bg-white/15 text-white">First order offer</span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Take 10% off your first order.</h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-indigo-100 sm:text-base">
                Add a few gadgets to your cart and enter{' '}
                <code className="rounded-lg bg-white/20 px-2 py-1 font-semibold text-white">SAVE10</code> at checkout.
                Spend ₹15,000 or more and unlock an extra 20% with{' '}
                <code className="rounded-lg bg-white/20 px-2 py-1 font-semibold text-white">EASE20</code>.
              </p>
            </div>
            <Link to="/shop" className="btn btn-lg shrink-0 bg-white text-indigo-700 shadow-sm hover:bg-indigo-50">
              Start shopping <ArrowRight className="h-4.5 w-4.5" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
