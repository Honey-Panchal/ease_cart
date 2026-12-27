/**
 * Curated stock photos bundled for the seeded catalog. They act as the default
 * product photo whenever an admin hasn't uploaded a custom image yet.
 *
 * Files live in `client/public/images/products/<slug>.webp` (Pexels stock photos).
 */
const STOCK_SLUGS = [
  'aurora-pro-anc-headphones',
  'pulse-buds-wireless-earbuds',
  'boombox-mini-bluetooth-speaker',
  'studiocast-usb-microphone',
  'nova-x5-smartphone',
  'nova-lite-4-smartphone',
  'orbit-foldable-phone',
  'volt-rugged-phone',
  'slate-book-14-laptop',
  'k87-mechanical-keyboard',
  'glide-wireless-mouse',
  'vista-27-4k-monitor',
  'portable-ssd-1tb',
  'pulse-watch-s2',
  'trail-fit-band',
  'aura-sleep-ring',
  'lumen-ar-glasses',
  'volt-65w-gan-charger',
  'powercore-20k-power-bank',
  'braided-usb-c-cable',
  'shield-phone-case',
  'halo-smart-speaker',
  'glow-smart-bulb-pack',
  'guardcam-indoor-camera',
  'smart-plug-mini',
] as const;

const STOCK_SLUG_SET = new Set<string>(STOCK_SLUGS);

/** A representative stock photo per category, used on category tiles. */
export const CATEGORY_STOCK_SLUG: Record<string, string> = {
  audio: 'aurora-pro-anc-headphones',
  phones: 'nova-x5-smartphone',
  computing: 'slate-book-14-laptop',
  wearables: 'pulse-watch-s2',
  accessories: 'volt-65w-gan-charger',
  smarthome: 'halo-smart-speaker',
};

/** Stock photo URL for a seeded product slug, or null when none exists. */
export function stockImageFor(slug?: string | null): string | null {
  if (!slug || !STOCK_SLUG_SET.has(slug)) return null;
  return `/images/products/${slug}.webp`;
}

/** Stock photo URL representing a category (for category cards). */
export function categoryStockImage(category?: string | null): string | null {
  const slug = category ? CATEGORY_STOCK_SLUG[category] : undefined;
  return slug ? stockImageFor(slug) : null;
}
