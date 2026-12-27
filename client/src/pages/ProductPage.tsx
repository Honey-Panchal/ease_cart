import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Heart,
  ImageOff,
  Package,
  Pencil,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatMoney, initials } from '../lib/format';
import type { Product, ProductDetail, ProductsResponse, Review } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { useToast } from '../context/ToastContext';
import { RatingStars } from '../components/RatingStars';
import { QuantityStepper } from '../components/QuantityStepper';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { PageLoader, Spinner } from '../components/Spinner';

export function ProductPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { addToCart, wishlistIds, toggleWishlist } = useShop();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  // Review form
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDetail(null);
    setRelated(null);
    setQuantity(1);

    api<ProductDetail>(`/products/${encodeURIComponent(slug)}`)
      .then(async (data) => {
        if (cancelled) return;
        setDetail(data);
        // Prefill the review form if the signed-in user already reviewed this product.
        const mine = data.reviews.find((r) => r.mine);
        if (mine) {
          setRating(mine.rating);
          setTitle(mine.title);
          setBody(mine.body);
        } else {
          setRating(5);
          setTitle('');
          setBody('');
        }
        try {
          const res = await api<ProductsResponse>(
            `/products?category=${encodeURIComponent(data.product.category.slug)}&pageSize=8`,
          );
          if (!cancelled) setRelated(res.items.filter((p) => p.id !== data.product.id).slice(0, 4));
        } catch {
          if (!cancelled) setRelated([]);
        }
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
  }, [slug, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    document.title = detail ? `${detail.product.name} — EaseCart` : 'EaseCart — Electronics & Gadgets';
    return () => {
      document.title = 'EaseCart — Electronics & Gadgets';
    };
  }, [detail]);

  const product = detail?.product ?? null;
  const reviews = detail?.reviews ?? [];
  const myReview = useMemo(() => reviews.find((r) => r.mine), [reviews]);
  const saved = product ? wishlistIds.includes(product.id) : false;

  const ratingSummary = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const r of reviews) counts[Math.min(5, Math.max(1, r.rating)) - 1] += 1;
    return counts;
  }, [reviews]);

  const handleAdd = async () => {
    if (!product) return;
    setAdding(true);
    const ok = await addToCart(product, quantity);
    setAdding(false);
    if (ok) setQuantity(1);
  };

  const handleReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!product) return;
    setReviewError(null);
    if (!title.trim() || title.trim().length < 3) {
      setReviewError('Give your review a short title (at least 3 characters).');
      return;
    }
    if (body.trim().length < 10) {
      setReviewError('Tell other shoppers a bit more — reviews need at least 10 characters.');
      return;
    }
    setSavingReview(true);
    try {
      const res = await api<{ message: string }>(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: { rating, title: title.trim(), body: body.trim() },
      });
      toast.success(res.message);
      reload();
    } catch (err) {
      setReviewError(errorMessage(err));
    } finally {
      setSavingReview(false);
    }
  };

  if (loading) return <PageLoader label="Loading product…" />;

  if (error || !product) {
    return (
      <div className="container-page py-16">
        <div className="card mx-auto max-w-lg p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <Package className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-xl font-bold text-slate-900">We couldn't load this product</h1>
          <p className="mt-2 text-sm text-slate-500">{error ?? 'This product may have been removed or is no longer available.'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={reload} className="btn btn-primary">
              Try again
            </button>
            <Link to="/shop" className="btn btn-secondary">
              Back to shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= 5;
  const loginNext = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;

  return (
    <div className="container-page py-6 lg:py-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-slate-500">
        <Link to="/" className="transition hover:text-indigo-600">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/shop" className="transition hover:text-indigo-600">
          Shop
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to={`/shop?category=${product.category.slug}`} className="transition hover:text-indigo-600">
          {product.category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="max-w-[14rem] truncate font-medium text-slate-800 sm:max-w-none">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Gallery */}
        <div>
          <div className="card overflow-hidden">
            <div className="relative aspect-square bg-gradient-to-br from-slate-50 to-indigo-50/50">
              <ProductImage
                src={product.image}
                alt={product.name}
                slug={product.slug}
                category={product.category.slug}
                className="h-full w-full object-cover"
              />
              {product.featured && (
                <span className="badge absolute top-4 left-4 bg-white/90 text-indigo-700 shadow-xs">Featured</span>
              )}
              {lowStock && (
                <span className="badge absolute top-4 right-4 bg-amber-100/95 text-amber-800 shadow-xs">
                  Only {product.stock} left
                </span>
              )}
              {outOfStock && (
                <span className="badge absolute top-4 right-4 bg-slate-900/85 text-white shadow-xs">Out of stock</span>
              )}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              { icon: Truck, title: 'Free shipping', text: 'On orders over ₹10,000' },
              { icon: RotateCcw, title: '30-day returns', text: 'No questions asked' },
              { icon: ShieldCheck, title: 'Secure checkout', text: 'Protected payments' },
            ].map((item) => (
              <div key={item.title} className="card flex flex-col items-center gap-1 p-3 text-center">
                <item.icon className="h-4.5 w-4.5 text-indigo-600" />
                <span className="text-xs font-semibold text-slate-800">{item.title}</span>
                <span className="text-[11px] leading-tight text-slate-500">{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Buy box */}
        <div>
          <Link
            to={`/shop?category=${product.category.slug}`}
            className="text-xs font-semibold tracking-wider text-indigo-600 uppercase hover:underline"
          >
            {product.category.name}
          </Link>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{product.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <RatingStars value={product.rating.average} count={product.rating.count} size="md" />
            <a href="#reviews" className="text-sm text-indigo-600 hover:underline">
              Read {product.rating.count === 1 ? 'the review' : `${product.rating.count} reviews`}
            </a>
          </div>

          <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900">{formatMoney(product.priceCents)}</p>
          <p className="mt-1 text-xs text-slate-500">Price shown in INR. Tax calculated at checkout.</p>

          <p className="mt-5 text-base leading-relaxed text-slate-600">{product.description}</p>

          {/* Stock */}
          <div className="mt-6">
            {outOfStock ? (
              <p className="inline-flex items-center gap-2 rounded-xl bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Out of stock
              </p>
            ) : lowStock ? (
              <p className="inline-flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-800 ring-1 ring-amber-200">
                <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" /> Only {product.stock} left — order soon
              </p>
            ) : (
              <p className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> In stock · {product.stock} available
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <QuantityStepper
              value={quantity}
              max={Math.max(1, Math.min(product.stock, 99))}
              onChange={setQuantity}
              disabled={outOfStock}
              label={`Quantity of ${product.name}`}
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={outOfStock || adding}
              className="btn btn-primary btn-lg min-w-44 flex-1 sm:flex-none"
            >
              {adding ? <Spinner className="h-4.5 w-4.5" /> : <ShoppingCart className="h-4.5 w-4.5" />}
              {outOfStock ? 'Sold out' : 'Add to cart'}
            </button>
            <button
              type="button"
              onClick={() => void toggleWishlist(product)}
              aria-pressed={saved}
              className={`btn btn-lg ${saved ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100' : 'btn-secondary'}`}
            >
              <Heart className={`h-4.5 w-4.5 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
              {saved ? 'Saved' : 'Save'}
            </button>
          </div>
          {!user && (
            <p className="mt-2.5 text-xs text-slate-500">
              You can add items to your cart as a guest —{' '}
              <Link to={loginNext} className="link">
                log in
              </Link>{' '}
              to save favourites and sync your cart.
            </p>
          )}

          {/* Specs */}
          {product.specs.length > 0 && (
            <div className="mt-8">
              <h2 className="text-sm font-semibold tracking-wider text-slate-900 uppercase">Specifications</h2>
              <dl className="mt-3 overflow-hidden rounded-2xl border border-slate-200">
                {product.specs.map((spec, index) => (
                  <div
                    key={`${spec.key}-${index}`}
                    className={`grid grid-cols-1 gap-0.5 px-4 py-2.5 text-sm sm:grid-cols-[160px_1fr] sm:gap-4 ${
                      index % 2 === 0 ? 'bg-slate-50/70' : 'bg-white'
                    }`}
                  >
                    <dt className="font-medium text-slate-500">{spec.key}</dt>
                    <dd className="text-slate-800">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Reviews */}
      <section id="reviews" aria-labelledby="reviews-heading" className="mt-16 scroll-mt-28">
        <h2 id="reviews-heading" className="section-title">
          Customer reviews
        </h2>

        <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* Summary + form */}
          <div className="space-y-6">
            <div className="card p-5">
              <div className="flex items-end gap-3">
                <span className="text-4xl leading-none font-extrabold tracking-tight text-slate-900">
                  {product.rating.count > 0 ? product.rating.average.toFixed(1) : '—'}
                </span>
                <div className="pb-0.5">
                  <RatingStars value={product.rating.average} count={product.rating.count} size="md" />
                  <p className="mt-1 text-xs text-slate-500">
                    Based on {product.rating.count} review{product.rating.count === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = ratingSummary[star - 1] ?? 0;
                  const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs text-slate-600">
                      <span className="flex w-8 items-center gap-0.5">
                        {star} <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-5 text-right tabular-nums text-slate-400">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card p-5">
              {user ? (
                <form onSubmit={handleReview}>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    {myReview ? <Pencil className="h-4 w-4 text-indigo-600" /> : <Star className="h-4 w-4 text-indigo-600" />}
                    {myReview ? 'Edit your review' : 'Write a review'}
                  </h3>
                  {myReview && (
                    <p className="mt-1 text-xs text-slate-500">
                      You reviewed this on {formatDate(myReview.createdAt)}
                      {myReview.edited ? ' · edited' : ''}. Saving replaces your existing review.
                    </p>
                  )}

                  <div className="mt-4">
                    <span className="label">Your rating</span>
                    <div className="flex items-center gap-1" role="radiogroup" aria-label="Your rating">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= (hoverRating || rating);
                        return (
                          <button
                            key={star}
                            type="button"
                            role="radio"
                            aria-checked={rating === star}
                            aria-label={`${star} star${star === 1 ? '' : 's'}`}
                            onClick={() => setRating(star)}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            className="cursor-pointer rounded-md p-0.5 transition hover:scale-110"
                          >
                            <Star
                              className={`h-6 w-6 ${active ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                              strokeWidth={1.5}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-3">
                    <label htmlFor="review-title" className="label">
                      Title
                    </label>
                    <input
                      id="review-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={80}
                      placeholder="Sum it up in a few words"
                      className="input"
                      required
                    />
                  </div>
                  <div className="mt-3">
                    <label htmlFor="review-body" className="label">
                      Review
                    </label>
                    <textarea
                      id="review-body"
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      maxLength={1000}
                      rows={4}
                      placeholder="What did you like or dislike? How are you using it?"
                      className="input resize-y"
                      required
                    />
                    <p className="field-hint">{body.trim().length}/1000 characters (minimum 10)</p>
                  </div>

                  {reviewError && <p className="field-error">{reviewError}</p>}

                  <button type="submit" disabled={savingReview} className="btn btn-primary mt-4 w-full">
                    {savingReview ? <Spinner className="h-4 w-4" /> : null}
                    {myReview ? 'Update review' : 'Post review'}
                  </button>
                </form>
              ) : (
                <div className="text-center">
                  <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Star className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">Bought this item?</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Log in to share your experience and help other shoppers decide.
                  </p>
                  <Link to={loginNext} className="btn btn-primary btn-sm mt-4 w-full">
                    Log in to review
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Review list */}
          <div>
            {reviews.length === 0 ? (
              <div className="card flex flex-col items-center px-6 py-14 text-center">
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-100 text-slate-500">
                  <Star className="h-5.5 w-5.5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">No reviews yet</h3>
                <p className="mt-1 text-sm text-slate-500">Be the first to share your thoughts on {product.name}.</p>
              </div>
            ) : (
              <ul className="space-y-4">
                {reviews.map((review: Review) => (
                  <li key={review.id} className="card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                          {initials(review.userName)}
                        </span>
                        <div>
                          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                            {review.userName}
                            {review.mine && <span className="badge bg-indigo-50 text-indigo-700">You</span>}
                            {review.verified && (
                              <span className="badge bg-emerald-50 text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Verified buyer
                              </span>
                            )}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2">
                            <RatingStars value={review.rating} size="sm" showValue={false} />
                            <span className="text-xs text-slate-400">
                              {formatDate(review.createdAt)}
                              {review.edited ? ' · edited' : ''}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <h4 className="mt-3.5 text-sm font-semibold text-slate-900">{review.title}</h4>
                    <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-slate-600">{review.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Related */}
      {(related === null || related.length > 0) && (
        <section aria-labelledby="related-heading" className="mt-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="related-heading" className="section-title">
                More in {product.category.name}
              </h2>
            </div>
            <Link
              to={`/shop?category=${product.category.slug}`}
              className="link hidden shrink-0 text-sm sm:inline-flex"
            >
              View category
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related === null
              ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)
              : related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {related && related.length === 0 && (
        <p className="mt-10 flex items-center justify-center gap-2 text-sm text-slate-400">
          <ImageOff className="h-4 w-4" /> No other products in this category yet.
        </p>
      )}

      <div className="mt-10">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="btn btn-ghost btn-sm"
        >
          ← Back
        </button>
      </div>
    </div>
  );
}
