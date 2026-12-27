import { db, nowIso, transaction } from '../db';

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderRow {
  id: number;
  user_id: number;
  status: OrderStatus;
  subtotal_cents: number;
  discount_cents: number;
  shipping_cents: number;
  tax_cents: number;
  total_cents: number;
  currency: string;
  coupon_code: string | null;
  shipping_address: string;
  customer_email: string;
  customer_name: string;
  stripe_session_id: string | null;
  payment_intent_id: string | null;
  mock_token: string | null;
  created_at: string;
  paid_at: string | null;
  updated_at: string | null;
}

export interface OrderItemDTO {
  id: number;
  productId: number | null;
  name: string;
  slug: string | null;
  image: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface ShippingAddress {
  fullName: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface OrderDTO {
  id: number;
  number: string;
  status: OrderStatus;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  couponCode: string | null;
  shippingAddress: ShippingAddress;
  customerEmail: string;
  customerName: string;
  userId: number;
  createdAt: string;
  paidAt: string | null;
  paymentIntentId: string | null;
  items: OrderItemDTO[];
}

export const orderNumber = (id: number) => `EC-${String(id).padStart(6, '0')}`;

/** Allowed status transitions for admins. */
export const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['cancelled'],
  paid: ['shipped', 'delivered', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export function mapOrder(row: OrderRow, items: OrderItemDTO[]): OrderDTO {
  let address: ShippingAddress;
  try {
    address = JSON.parse(row.shipping_address) as ShippingAddress;
  } catch {
    address = { fullName: row.customer_name, line1: '', line2: '', city: '', state: '', postalCode: '', country: '', phone: '' };
  }
  return {
    id: row.id,
    number: orderNumber(row.id),
    status: row.status,
    subtotalCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    shippingCents: row.shipping_cents,
    taxCents: row.tax_cents,
    totalCents: row.total_cents,
    currency: row.currency,
    couponCode: row.coupon_code,
    shippingAddress: address,
    customerEmail: row.customer_email,
    customerName: row.customer_name,
    userId: row.user_id,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    paymentIntentId: row.payment_intent_id,
    items,
  };
}

interface RawOrderItemRow {
  id: number;
  order_id: number;
  product_id: number | null;
  name: string;
  slug: string | null;
  image: string | null;
  unit_price_cents: number;
  quantity: number;
  line_total_cents: number;
}

export function getOrderItems(orderIds: number[]): Map<number, OrderItemDTO[]> {
  const map = new Map<number, OrderItemDTO[]>();
  if (orderIds.length === 0) return map;
  const placeholders = orderIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`)
    .all(...orderIds) as unknown as RawOrderItemRow[];
  for (const row of rows) {
    const list = map.get(row.order_id) ?? [];
    list.push({
      id: row.id,
      productId: row.product_id,
      name: row.name,
      slug: row.slug,
      image: row.image,
      unitPriceCents: row.unit_price_cents,
      quantity: row.quantity,
      lineTotalCents: row.line_total_cents,
    });
    map.set(row.order_id, list);
  }
  return map;
}

export function getOrderById(id: number): OrderDTO | null {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as unknown as OrderRow | undefined;
  if (!row) return null;
  const items = getOrderItems([row.id]).get(row.id) ?? [];
  return mapOrder(row, items);
}

/**
 * Marks a pending order as paid: decrements stock, clears the buyer's cart.
 * Idempotent — safe to call from both the confirm endpoint and the Stripe webhook.
 */
export function finalizeOrder(orderId: number, paymentIntentId: string | null): void {
  transaction(() => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as unknown as OrderRow | undefined;
    if (!order || order.status !== 'pending') return;

    const items = db
      .prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?')
      .all(orderId) as unknown as { product_id: number | null; quantity: number }[];
    const decrement = db.prepare('UPDATE products SET stock = MAX(stock - ?, 0) WHERE id = ?');
    for (const item of items) {
      if (item.product_id != null) decrement.run(item.quantity, item.product_id);
    }

    const now = nowIso();
    db.prepare(
      `UPDATE orders SET status = 'paid', paid_at = ?, payment_intent_id = ?, updated_at = ?
       WHERE id = ? AND status = 'pending'`,
    ).run(now, paymentIntentId, now, orderId);
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(order.user_id);
  });
}
