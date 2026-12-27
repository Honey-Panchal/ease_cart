import { db } from '../db';
import { config } from '../config';

export interface CouponInfo {
  code: string;
  percentOff: number;
  minSubtotalCents: number;
}

interface CouponRow {
  id: number;
  code: string;
  percent_off: number;
  min_subtotal_cents: number;
  active: number;
  expires_at: string | null;
}

export interface Totals {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  couponCode: string | null;
  percentOff: number;
  freeShippingThresholdCents: number;
  shippingFlatCents: number;
  taxRate: number;
}

const money = (cents: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(cents / 100);

/**
 * Single source of truth for order math:
 *   discount = round(subtotal × percent)
 *   shipping = free when (subtotal − discount) ≥ threshold, else flat; 0 for empty carts
 *   tax      = round((subtotal − discount) × taxRate)
 *   total    = subtotal − discount + shipping + tax
 */
export function computeTotals(subtotalCents: number, coupon?: CouponInfo | null): Totals {
  const subtotal = Math.max(0, Math.round(subtotalCents));
  const discount = coupon ? Math.round((subtotal * coupon.percentOff) / 100) : 0;
  const discounted = subtotal - discount;
  const shipping =
    subtotal === 0 ? 0 : discounted >= config.freeShippingThresholdCents ? 0 : config.shippingFlatCents;
  const tax = Math.round(discounted * config.taxRate);
  const total = discounted + shipping + tax;

  return {
    subtotalCents: subtotal,
    discountCents: discount,
    shippingCents: shipping,
    taxCents: tax,
    totalCents: total,
    currency: config.currency,
    couponCode: coupon?.code ?? null,
    percentOff: coupon?.percentOff ?? 0,
    freeShippingThresholdCents: config.freeShippingThresholdCents,
    shippingFlatCents: config.shippingFlatCents,
    taxRate: config.taxRate,
  };
}

export function validateCoupon(
  code: string,
  subtotalCents: number,
): { coupon: CouponInfo | null; error: string | null } {
  const trimmed = code.trim();
  if (!trimmed) return { coupon: null, error: 'Enter a promo code.' };

  const row = db.prepare('SELECT * FROM coupons WHERE code = ?').get(trimmed) as unknown as CouponRow | undefined;
  if (!row || !row.active) return { coupon: null, error: 'That promo code is not valid.' };
  if (row.expires_at && row.expires_at <= new Date().toISOString()) {
    return { coupon: null, error: 'That promo code has expired.' };
  }
  if (subtotalCents < row.min_subtotal_cents) {
    return {
      coupon: null,
      error: `Code ${row.code} requires a minimum subtotal of ${money(row.min_subtotal_cents)}.`,
    };
  }
  return {
    coupon: { code: row.code, percentOff: row.percent_off, minSubtotalCents: row.min_subtotal_cents },
    error: null,
  };
}
