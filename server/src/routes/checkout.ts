import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type Stripe from 'stripe';
import { db, nowIso, transaction } from '../db';
import { config } from '../config';
import { requireAuth } from '../auth';
import { ApiError, intParam, parseBody } from '../lib/http';
import { getCartForUser } from '../lib/cart';
import { computeTotals, validateCoupon } from '../lib/totals';
import { clientOrigin, paymentsMode, stripe } from '../lib/stripe';
import { finalizeOrder, getOrderById, getOrderItems, mapOrder, type OrderRow } from '../lib/orders';

const router = Router();

const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(80, 'Full name is too long'),
  line1: z.string().trim().min(3, 'Street address is required').max(120, 'Address is too long'),
  line2: z.string().trim().max(120, 'Address line 2 is too long').optional().default(''),
  city: z.string().trim().min(2, 'City is required').max(60, 'City is too long'),
  state: z.string().trim().min(2, 'State / region is required').max(60, 'State / region is too long'),
  postalCode: z
    .string()
    .trim()
    .min(3, 'Postal code is required')
    .max(12, 'Postal code is too long')
    .regex(/^[A-Za-z0-9][A-Za-z0-9 \-]*$/, 'Enter a valid postal code'),
  country: z.string().trim().min(2, 'Country is required').max(56),
  phone: z
    .string()
    .trim()
    .max(30, 'Phone number is too long')
    .regex(/^[0-9+().\-\s]*$/, 'Enter a valid phone number')
    .optional()
    .default(''),
});

const sessionSchema = z.object({
  shippingAddress: addressSchema,
  promoCode: z.string().trim().max(40).optional().nullable(),
});

// POST /api/checkout/session — validate cart, create a pending order and start payment
router.post('/checkout/session', requireAuth, async (req, res) => {
  const mode = paymentsMode();
  if (mode === 'none') {
    throw new ApiError(
      503,
      'Payments are not configured yet. Add STRIPE_SECRET_KEY (test key) to server/.env or set MOCK_PAYMENT=true, then restart the server.',
    );
  }
  if (mode === 'stripe' && !stripe) throw new ApiError(503, 'Stripe is not configured on the server.');

  const { shippingAddress, promoCode } = parseBody(sessionSchema, req.body);
  const user = req.user!;
  const cart = getCartForUser(user.id);

  if (cart.items.length === 0) throw new ApiError(400, 'Your cart is empty.');

  for (const item of cart.items) {
    if (!item.product.active) throw new ApiError(409, `${item.product.name} is no longer available. Please remove it from your cart.`);
    if (item.quantity > item.product.stock) {
      throw new ApiError(
        409,
        `Only ${item.product.stock} of ${item.product.name} left in stock. Please update your cart.`,
        { productId: item.product.id, stock: item.product.stock },
      );
    }
  }

  let coupon = null;
  if (promoCode && promoCode.trim()) {
    const result = validateCoupon(promoCode, cart.subtotalCents);
    if (result.error || !result.coupon) throw new ApiError(400, result.error ?? 'That promo code is not valid.');
    coupon = result.coupon;
  }

  const totals = computeTotals(cart.subtotalCents, coupon);
  const now = nowIso();
  const mockToken = mode === 'mock' ? crypto.randomBytes(24).toString('base64url') : null;

  const orderId = transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO orders (user_id, status, subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents,
           currency, coupon_code, shipping_address, customer_email, customer_name, mock_token, created_at, updated_at)
         VALUES (?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        user.id,
        totals.subtotalCents,
        totals.discountCents,
        totals.shippingCents,
        totals.taxCents,
        totals.totalCents,
        totals.currency,
        coupon?.code ?? null,
        JSON.stringify(shippingAddress),
        user.email,
        user.name,
        mockToken,
        now,
        now,
      );
    const id = Number(info.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, name, slug, image, unit_price_cents, quantity, line_total_cents)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const item of cart.items) {
      insertItem.run(
        id,
        item.product.id,
        item.product.name,
        item.product.slug,
        item.product.image,
        item.product.priceCents,
        item.quantity,
        item.quantity * item.product.priceCents,
      );
    }
    return id;
  });

  if (mode === 'mock') {
    res.json({
      url: `/checkout/success?mock_order=${orderId}&token=${mockToken}`,
      orderId,
      mode: 'mock',
    });
    return;
  }

  // Stripe test mode — hosted Checkout Session
  try {
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = cart.items.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: totals.currency,
        unit_amount: item.product.priceCents,
        product_data: { name: item.product.name, description: `EaseCart · ${item.product.category.name}` },
      },
    }));
    if (totals.taxCents > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: totals.currency,
          unit_amount: totals.taxCents,
          product_data: { name: `Estimated taxes (${Math.round(totals.taxRate * 100)}%)` },
        },
      });
    }

    const base = clientOrigin(req);
    const params: Stripe.Checkout.SessionCreateParams = {
      mode: 'payment',
      line_items: lineItems,
      success_url: `${base}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/checkout?cancelled=1`,
      customer_email: user.email,
      client_reference_id: String(orderId),
      metadata: { orderId: String(orderId), userId: String(user.id) },
      payment_intent_data: { metadata: { orderId: String(orderId) } },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            display_name: totals.shippingCents === 0 ? 'Free standard shipping' : 'Standard shipping (3–5 business days)',
            fixed_amount: { amount: totals.shippingCents, currency: totals.currency },
            delivery_estimate: {
              minimum: { unit: 'business_day', value: 3 },
              maximum: { unit: 'business_day', value: 5 },
            },
          },
        },
      ],
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    };

    if (totals.discountCents > 0 && coupon) {
      const stripeCoupon = await stripe!.coupons.create({
        amount_off: totals.discountCents,
        currency: totals.currency,
        duration: 'once',
        name: `Promo ${coupon.code}`,
      });
      params.discounts = [{ coupon: stripeCoupon.id }];
    }

    const session = await stripe!.checkout.sessions.create(params);
    db.prepare('UPDATE orders SET stripe_session_id = ?, updated_at = ? WHERE id = ?').run(session.id, nowIso(), orderId);
    res.json({ url: session.url, orderId, mode: 'stripe' });
  } catch (err) {
    console.error('[stripe] Failed to create Checkout Session:', err);
    db.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
    const detail = err instanceof Error ? err.message : 'Unknown Stripe error';
    throw new ApiError(502, `Could not start Stripe Checkout: ${detail}`);
  }
});

// POST /api/checkout/confirm — verify payment and finalize the order (idempotent)
router.post('/checkout/confirm', requireAuth, async (req, res) => {
  const { sessionId, mockOrderId, mockToken } = parseBody(
    z.object({
      sessionId: z.string().trim().min(5).max(200).optional(),
      mockOrderId: z.coerce.number().int().positive().optional(),
      mockToken: z.string().trim().min(10).max(200).optional(),
    }),
    req.body,
  );
  const user = req.user!;

  if (sessionId) {
    if (!stripe) throw new ApiError(503, 'Stripe is not configured on the server.');
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const orderId = Number(session.metadata?.orderId);
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as unknown as OrderRow | undefined;
    if (!order || order.user_id !== user.id) throw new ApiError(404, 'Order not found.');

    if (session.payment_status !== 'paid') {
      throw new ApiError(409, 'Payment has not been completed yet. If you just paid, wait a moment and try again.', {
        paymentStatus: session.payment_status,
      });
    }
    if (session.amount_total !== order.total_cents) {
      throw new ApiError(409, 'The paid amount does not match this order. Please contact support.');
    }

    const paymentIntent =
      typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);
    finalizeOrder(order.id, paymentIntent);
    res.json({ order: getOrderById(order.id) });
    return;
  }

  if (mockOrderId && mockToken) {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(mockOrderId) as unknown as OrderRow | undefined;
    if (!order || order.user_id !== user.id) throw new ApiError(404, 'Order not found.');
    if (order.status === 'pending') {
      if (!order.mock_token || order.mock_token !== mockToken) throw new ApiError(400, 'Invalid payment confirmation.');
      finalizeOrder(order.id, `mock_pi_${order.id}`);
    }
    res.json({ order: getOrderById(order.id) });
    return;
  }

  throw new ApiError(400, 'Missing payment reference.');
});

// GET /api/orders — the signed-in customer's order history (pending/abandoned checkouts hidden)
router.get('/orders', requireAuth, (req, res) => {
  const rows = db
    .prepare(`SELECT * FROM orders WHERE user_id = ? AND status != 'pending' ORDER BY id DESC`)
    .all(req.user!.id) as unknown as OrderRow[];
  const itemsByOrder = getOrderItems(rows.map((r) => r.id));
  res.json({ orders: rows.map((row) => mapOrder(row, itemsByOrder.get(row.id) ?? [])) });
});

// GET /api/orders/:id — owner or admin
router.get('/orders/:id', requireAuth, (req, res) => {
  const id = intParam(req.params.id, 'order id');
  const order = getOrderById(id);
  if (!order) throw new ApiError(404, 'Order not found.');
  if (order.userId !== req.user!.id && req.user!.role !== 'admin') throw new ApiError(404, 'Order not found.');
  res.json({ order });
});

export default router;
