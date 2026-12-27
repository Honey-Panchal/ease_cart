import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth } from '../auth';
import { ApiError, intParam, parseBody } from '../lib/http';
import { getCartForUser } from '../lib/cart';
import { computeTotals, validateCoupon } from '../lib/totals';

const router = Router();
router.use(requireAuth);

interface ProductLite {
  id: number;
  name: string;
  stock: number;
  active: number;
}

function getProductLite(productId: number): ProductLite {
  const product = db.prepare('SELECT id, name, stock, active FROM products WHERE id = ?').get(productId) as unknown as
    | ProductLite
    | undefined;
  if (!product || !product.active) throw new ApiError(404, 'This product is no longer available.');
  return product;
}

function getExistingQuantity(userId: number, productId: number): number {
  const row = db.prepare('SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?').get(userId, productId) as unknown as
    | { quantity: number }
    | undefined;
  return row?.quantity ?? 0;
}

// GET /api/cart
router.get('/', (req, res) => {
  res.json(getCartForUser(req.user!.id));
});

// POST /api/cart/items — add a product (or increase its quantity)
router.post('/items', (req, res) => {
  const { productId, quantity } = parseBody(
    z.object({
      productId: z.coerce.number().int('Invalid product').positive('Invalid product'),
      quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(99, 'Maximum 99 per item').default(1),
    }),
    req.body,
  );
  const userId = req.user!.id;
  const product = getProductLite(productId);
  if (product.stock <= 0) throw new ApiError(409, `${product.name} is out of stock.`);

  const existing = getExistingQuantity(userId, productId);
  const next = existing + quantity;
  if (next > product.stock) {
    throw new ApiError(
      409,
      existing > 0
        ? `Only ${product.stock} of ${product.name} left in stock — you already have ${existing} in your cart.`
        : `Only ${product.stock} of ${product.name} left in stock.`,
      { stock: product.stock, inCart: existing },
    );
  }

  db.prepare(
    `INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)
     ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = excluded.quantity`,
  ).run(userId, productId, next);
  res.json(getCartForUser(userId));
});

// PATCH /api/cart/items/:productId — set an exact quantity (0 removes)
router.patch('/items/:productId', (req, res) => {
  const productId = intParam(req.params.productId, 'product id');
  const { quantity } = parseBody(
    z.object({ quantity: z.coerce.number().int('Quantity must be a whole number').min(0).max(99) }),
    req.body,
  );
  const userId = req.user!.id;
  const product = getProductLite(productId);

  if (quantity === 0) {
    db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?').run(userId, productId);
    res.json(getCartForUser(userId));
    return;
  }
  if (quantity > product.stock) {
    throw new ApiError(409, `Only ${product.stock} of ${product.name} left in stock.`, { stock: product.stock });
  }

  db.prepare(
    `INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)
     ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = excluded.quantity`,
  ).run(userId, productId, quantity);
  res.json(getCartForUser(userId));
});

// DELETE /api/cart/items/:productId
router.delete('/items/:productId', (req, res) => {
  const productId = intParam(req.params.productId, 'product id');
  db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?').run(req.user!.id, productId);
  res.json(getCartForUser(req.user!.id));
});

// DELETE /api/cart — empty the cart
router.delete('/', (req, res) => {
  db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user!.id);
  res.json(getCartForUser(req.user!.id));
});

// POST /api/cart/merge — merge a guest (localStorage) cart into the account cart after login
router.post('/merge', (req, res) => {
  const { items } = parseBody(
    z.object({
      items: z
        .array(
          z.object({
            productId: z.coerce.number().int().positive(),
            quantity: z.coerce.number().int().min(1).max(99),
          }),
        )
        .max(50),
    }),
    req.body,
  );
  const userId = req.user!.id;

  for (const item of items) {
    const product = db.prepare('SELECT id, stock, active FROM products WHERE id = ?').get(item.productId) as unknown as
      | { id: number; stock: number; active: number }
      | undefined;
    if (!product || !product.active || product.stock <= 0) continue;
    const existing = getExistingQuantity(userId, product.id);
    const next = Math.min(product.stock, existing + item.quantity);
    if (next <= 0) continue;
    db.prepare(
      `INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)
       ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = excluded.quantity`,
    ).run(userId, product.id, next);
  }

  res.json(getCartForUser(userId));
});

// POST /api/cart/preview — server-computed totals with an optional promo code
router.post('/preview', (req, res) => {
  const { code } = parseBody(z.object({ code: z.string().trim().max(40).optional().nullable() }), req.body);
  const cart = getCartForUser(req.user!.id);

  let coupon = null;
  let couponError: string | null = null;
  if (code) {
    const result = validateCoupon(code, cart.subtotalCents);
    coupon = result.coupon;
    couponError = result.error;
  }
  const totals = computeTotals(cart.subtotalCents, coupon);
  res.json({
    totals,
    coupon: coupon && !couponError ? coupon : null,
    couponError,
    cart: { count: cart.count, subtotalCents: cart.subtotalCents },
  });
});

export default router;
