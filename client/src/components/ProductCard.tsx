import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatMoney } from '../lib/format';
import type { Product } from '../lib/types';
import { ProductImage } from './ProductImage';
import { RatingStars } from './RatingStars';
import { Spinner } from './Spinner';

export function ProductCard({ product }: { product: Product }) {
  const { wishlistIds, toggleWishlist, addToCart } = useShop();
  const [adding, setAdding] = useState(false);
  const saved = wishlistIds.includes(product.id);
  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= 5;

  const handleAdd = async () => {
    setAdding(true);
    await addToCart(product, 1);
    setAdding(false);
  };

  return (
    <article className="group card flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-900/5">
      <div className="relative">
        <Link to={`/product/${product.slug}`} className="block aspect-square overflow-hidden bg-slate-50">
          <ProductImage
            src={product.image}
            alt={product.name}
            slug={product.slug}
            category={product.category.slug}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
          />
        </Link>

        {(lowStock || outOfStock || product.featured) && (
          <span
            className={`badge absolute top-3 left-3 shadow-xs backdrop-blur ${
              outOfStock
                ? 'bg-slate-900/85 text-white'
                : lowStock
                  ? 'bg-amber-100/95 text-amber-800'
                  : 'bg-white/90 text-indigo-700'
            }`}
          >
            {outOfStock ? 'Out of stock' : lowStock ? `Only ${product.stock} left` : 'Featured'}
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={saved ? `Remove ${product.name} from favourites` : `Save ${product.name} to favourites`}
          aria-pressed={saved}
          className="absolute top-3 right-3 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/95 shadow-xs ring-1 ring-slate-200 transition hover:scale-105 active:scale-95"
        >
          <Heart className={`h-4 w-4 transition ${saved ? 'fill-rose-500 text-rose-500' : 'text-slate-500'}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{product.category.name}</span>
        <Link
          to={`/product/${product.slug}`}
          className="mt-1 line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition hover:text-indigo-600"
        >
          {product.name}
        </Link>
        <div className="mt-2">
          <RatingStars value={product.rating.average} count={product.rating.count} />
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="text-lg font-bold tracking-tight text-slate-900">{formatMoney(product.priceCents)}</span>
          <button
            type="button"
            disabled={outOfStock || adding}
            onClick={handleAdd}
            className="btn btn-primary btn-sm"
            aria-label={`Add ${product.name} to cart`}
          >
            {adding ? <Spinner className="h-3.5 w-3.5" /> : <ShoppingCart className="h-3.5 w-3.5" />}
            {outOfStock ? 'Sold out' : 'Add to cart'}
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="card animate-pulse overflow-hidden">
      <div className="aspect-square bg-slate-100" />
      <div className="space-y-2.5 p-4">
        <div className="h-2.5 w-16 rounded bg-slate-100" />
        <div className="h-4 w-3/4 rounded bg-slate-100" />
        <div className="h-3 w-1/2 rounded bg-slate-100" />
        <div className="flex items-center justify-between pt-2">
          <div className="h-5 w-20 rounded bg-slate-100" />
          <div className="h-7 w-24 rounded-lg bg-slate-100" />
        </div>
      </div>
    </div>
  );
}
