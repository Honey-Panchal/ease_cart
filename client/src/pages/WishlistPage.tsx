import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Heart } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { ProductCard } from '../components/ProductCard';
import { EmptyState } from '../components/EmptyState';
import { PageLoader } from '../components/Spinner';

export function WishlistPage() {
  const { wishlistItems, wishlistLoading, refreshWishlist } = useShop();

  // Always show fresh stock/price info when opening the page.
  useEffect(() => {
    void refreshWishlist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (wishlistLoading && wishlistItems.length === 0) return <PageLoader label="Loading your favourites…" />;

  return (
    <div className="container-page py-8 lg:py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">Saved for later</p>
        <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Your favourites</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          {wishlistItems.length > 0
            ? `${wishlistItems.length} saved item${wishlistItems.length === 1 ? '' : 's'} — tap the heart to remove, or add straight to your cart.`
            : 'Products you love, all in one place.'}
        </p>
      </div>

      {wishlistItems.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="No favourites yet"
          description="Tap the heart on any product to save it here for later. Your list stays with your account on every device."
          action={
            <Link to="/shop" className="btn btn-primary">
              Browse products <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {wishlistItems.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
