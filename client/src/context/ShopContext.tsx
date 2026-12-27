import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { readGuestCart, writeGuestCart, type GuestCartEntry } from '../lib/guestCart';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import type { Cart, CartItem, Product } from '../lib/types';

const EMPTY_CART: Cart = { items: [], count: 0, subtotalCents: 0 };

interface ShopContextValue {
  cart: Cart;
  cartLoading: boolean;
  wishlistIds: number[];
  wishlistItems: Product[];
  wishlistLoading: boolean;
  addToCart: (product: Product, quantity?: number) => Promise<boolean>;
  updateQuantity: (productId: number, quantity: number) => Promise<void>;
  removeFromCart: (productId: number) => Promise<void>;
  refreshCart: () => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function useShop(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used inside ShopProvider');
  return ctx;
}

/** Resolve a guest cart (product ids + quantities in localStorage) into full cart items from fresh product data. */
async function loadGuestCart(): Promise<Cart> {
  const entries = readGuestCart();
  if (entries.length === 0) return EMPTY_CART;

  const data = await api<{ products: Product[] }>(`/products/by-ids?ids=${entries.map((e) => e.productId).join(',')}`);
  const byId = new Map(data.products.map((p) => [p.id, p]));
  const items: CartItem[] = [];
  for (const entry of entries) {
    const product = byId.get(entry.productId);
    if (!product) continue;
    const quantity = Math.min(entry.quantity, Math.max(product.stock, 0));
    if (quantity <= 0) continue;
    items.push({
      productId: product.id,
      quantity,
      lineTotalCents: product.priceCents * quantity,
      product,
    });
  }
  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents: items.reduce((sum, item) => sum + item.lineTotalCents, 0),
  };
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [cartLoading, setCartLoading] = useState(true);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [wishlistItems, setWishlistItems] = useState<Product[]>([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  // Latest cart for guest operations where we need stock limits without stale closures.
  const cartRef = useRef(cart);
  cartRef.current = cart;

  const refreshCart = useCallback(async () => {
    if (user) {
      const data = await api<Cart>('/cart');
      setCart(data);
    } else {
      const data = await loadGuestCart();
      setCart(data);
    }
  }, [user]);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlistIds([]);
      setWishlistItems([]);
      return;
    }
    setWishlistLoading(true);
    try {
      const data = await api<{ ids: number[]; items: Product[] }>('/wishlist');
      setWishlistIds(data.ids);
      setWishlistItems(data.items);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setWishlistLoading(false);
    }
  }, [user, toast]);

  // Load cart + wishlist whenever auth state changes (login, logout, initial restore).
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    setCartLoading(true);
    (async () => {
      try {
        if (user) {
          const [cartData, wishlistData] = await Promise.all([
            api<Cart>('/cart'),
            api<{ ids: number[]; items: Product[] }>('/wishlist'),
          ]);
          if (cancelled) return;
          setCart(cartData);
          setWishlistIds(wishlistData.ids);
          setWishlistItems(wishlistData.items);
        } else {
          const guestCart = await loadGuestCart();
          if (cancelled) return;
          setCart(guestCart);
          setWishlistIds([]);
          setWishlistItems([]);
        }
      } catch (err) {
        if (!cancelled) toast.error(errorMessage(err));
      } finally {
        if (!cancelled) setCartLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, toast]);

  const addToCart = useCallback(
    async (product: Product, quantity = 1): Promise<boolean> => {
      if (product.stock <= 0) {
        toast.error(`${product.name} is out of stock.`);
        return false;
      }
      if (user) {
        try {
          const data = await api<Cart>('/cart/items', {
            method: 'POST',
            body: { productId: product.id, quantity },
          });
          setCart(data);
          toast.success(`Added ${product.name} to your cart.`);
          return true;
        } catch (err) {
          toast.error(errorMessage(err));
          return false;
        }
      }

      // Guest cart (localStorage)
      const entries = readGuestCart();
      const existing = entries.find((e) => e.productId === product.id);
      const currentQty = existing?.quantity ?? 0;
      if (currentQty >= product.stock) {
        toast.error(
          currentQty > 0
            ? `Only ${product.stock} of ${product.name} left in stock — you already have ${currentQty} in your cart.`
            : `${product.name} is out of stock.`,
        );
        return false;
      }
      const nextQty = Math.min(product.stock, currentQty + quantity);
      const adjusted = nextQty < currentQty + quantity;
      const nextEntries: GuestCartEntry[] = existing
        ? entries.map((e) => (e.productId === product.id ? { ...e, quantity: nextQty } : e))
        : [...entries, { productId: product.id, quantity: nextQty }];
      try {
        writeGuestCart(nextEntries);
        setCart(await loadGuestCart());
      } catch (err) {
        toast.error(errorMessage(err));
        return false;
      }
      toast.success(
        adjusted
          ? `Only ${product.stock} of ${product.name} left — your cart was updated to the maximum.`
          : `Added ${product.name} to your cart.`,
      );
      return true;
    },
    [user, toast],
  );

  const updateQuantity = useCallback(
    async (productId: number, quantity: number): Promise<void> => {
      if (quantity <= 0) {
        await removeFromCartInternal(productId, user, setCart, toast);
        return;
      }
      if (user) {
        try {
          const data = await api<Cart>(`/cart/items/${productId}`, { method: 'PATCH', body: { quantity } });
          setCart(data);
        } catch (err) {
          toast.error(errorMessage(err));
          try {
            await refreshCart();
          } catch {
            /* ignore */
          }
        }
        return;
      }

      const entries = readGuestCart();
      const item = cartRef.current.items.find((i) => i.productId === productId);
      const max = item?.product.stock ?? quantity;
      const clamped = Math.min(quantity, max);
      if (clamped < quantity) toast.info(`Only ${max} of ${item?.product.name ?? 'this item'} left in stock.`);
      writeGuestCart(entries.map((e) => (e.productId === productId ? { ...e, quantity: clamped } : e)));
      setCart(await loadGuestCart());
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, toast, refreshCart],
  );

  const removeFromCart = useCallback(
    async (productId: number): Promise<void> => {
      await removeFromCartInternal(productId, user, setCart, toast);
    },
    [user, toast],
  );

  const toggleWishlist = useCallback(
    async (product: Product): Promise<void> => {
      if (!user) {
        toast.info('Log in to save your favourite items.');
        navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
        return;
      }
      const saved = wishlistIds.includes(product.id);
      try {
        if (saved) {
          const data = await api<{ ids: number[]; items: Product[] }>(`/wishlist/${product.id}`, { method: 'DELETE' });
          setWishlistIds(data.ids);
          setWishlistItems(data.items);
          toast.info(`Removed ${product.name} from your favourites.`);
        } else {
          const data = await api<{ ids: number[]; items: Product[] }>(`/wishlist/${product.id}`, { method: 'POST' });
          setWishlistIds(data.ids);
          setWishlistItems(data.items);
          toast.success(`Saved ${product.name} to your favourites.`);
        }
      } catch (err) {
        toast.error(errorMessage(err));
      }
    },
    [user, wishlistIds, navigate, location.pathname, location.search, toast],
  );

  const value = useMemo<ShopContextValue>(
    () => ({
      cart,
      cartLoading,
      wishlistIds,
      wishlistItems,
      wishlistLoading,
      addToCart,
      updateQuantity,
      removeFromCart,
      refreshCart,
      toggleWishlist,
      refreshWishlist,
    }),
    [
      cart,
      cartLoading,
      wishlistIds,
      wishlistItems,
      wishlistLoading,
      addToCart,
      updateQuantity,
      removeFromCart,
      refreshCart,
      toggleWishlist,
      refreshWishlist,
    ],
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

async function removeFromCartInternal(
  productId: number,
  user: unknown,
  setCart: (cart: Cart) => void,
  toast: { success: (message: string) => void; error: (message: string) => void },
): Promise<void> {
  if (user) {
    try {
      const data = await api<Cart>(`/cart/items/${productId}`, { method: 'DELETE' });
      setCart(data);
      toast.success('Item removed from your cart.');
    } catch (err) {
      toast.error(errorMessage(err));
    }
    return;
  }
  const entries = readGuestCart().filter((e) => e.productId !== productId);
  writeGuestCart(entries);
  setCart(await loadGuestCart());
  toast.success('Item removed from your cart.');
}
