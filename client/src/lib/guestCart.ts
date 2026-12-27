import { api } from './api';

export interface GuestCartEntry {
  productId: number;
  quantity: number;
}

const GUEST_CART_KEY = 'easecart_guest_cart_v1';

export function readGuestCart(): GuestCartEntry[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => entry as Partial<GuestCartEntry>)
      .filter(
        (entry): entry is GuestCartEntry =>
          typeof entry.productId === 'number' && Number.isInteger(entry.productId) && entry.productId > 0 &&
          typeof entry.quantity === 'number' && Number.isInteger(entry.quantity) && entry.quantity > 0,
      )
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function writeGuestCart(entries: GuestCartEntry[]): void {
  try {
    if (entries.length === 0) localStorage.removeItem(GUEST_CART_KEY);
    else localStorage.setItem(GUEST_CART_KEY, JSON.stringify(entries));
  } catch {
    /* storage might be unavailable (private mode) — the cart simply won't persist */
  }
}

/**
 * Called right after a successful login/register, before the user state updates:
 * pushes any guest cart in localStorage into the account cart and clears the local copy.
 */
export async function mergeGuestCartIntoAccount(): Promise<void> {
  const guest = readGuestCart();
  if (guest.length === 0) return;
  try {
    await api('/cart/merge', { method: 'POST', body: { items: guest } });
    writeGuestCart([]);
  } catch {
    // Keep the guest cart if the merge failed; it can be retried on a later login.
  }
}
