import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import express, { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { PRODUCT_UPLOADS_DIR } from '../config';
import { requireAdmin, requireAuth } from '../auth';
import { ApiError, intParam, parseBody } from '../lib/http';
import { PRODUCT_SELECT, getProductRowById, mapProduct, type ProductRow } from '../lib/products';
import {
  ALLOWED_STATUS_TRANSITIONS,
  getOrderById,
  getOrderItems,
  mapOrder,
  type OrderRow,
  type OrderStatus,
} from '../lib/orders';

const router = Router();
router.use(requireAuth, requireAdmin);

const ORDER_STATUSES: OrderStatus[] = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];

// ---------- Dashboard ----------

router.get('/stats', (_req, res) => {
  const paid = db
    .prepare(
      `SELECT COALESCE(SUM(total_cents), 0) AS revenue, COUNT(*) AS orders, COALESCE(SUM(discount_cents), 0) AS discounts
       FROM orders WHERE status IN ('paid','shipped','delivered')`,
    )
    .get() as unknown as { revenue: number; orders: number; discounts: number };
  const totalOrders = (db.prepare(`SELECT COUNT(*) AS c FROM orders WHERE status != 'pending'`).get() as unknown as { c: number }).c;
  const customers = (db.prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'customer'`).get() as unknown as { c: number }).c;
  const activeProducts = (db.prepare(`SELECT COUNT(*) AS c FROM products WHERE active = 1`).get() as unknown as { c: number }).c;

  const lowStock = db
    .prepare(
      `SELECT id, name, slug, image, stock, price_cents, active FROM products
       WHERE active = 1 AND stock <= 5 ORDER BY stock ASC, id ASC LIMIT 8`,
    )
    .all() as unknown as { id: number; name: string; slug: string; image: string; stock: number; price_cents: number; active: number }[];

  const recentRows = db
    .prepare(`SELECT * FROM orders WHERE status != 'pending' ORDER BY id DESC LIMIT 6`)
    .all() as unknown as OrderRow[];
  const recentItems = getOrderItems(recentRows.map((r) => r.id));
  const recentOrders = recentRows.map((row) => mapOrder(row, recentItems.get(row.id) ?? []));

  const topProducts = db
    .prepare(
      `SELECT oi.name, oi.image, SUM(oi.quantity) AS units, SUM(oi.line_total_cents) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status IN ('paid','shipped','delivered')
       GROUP BY oi.name, oi.image
       ORDER BY units DESC, revenue DESC LIMIT 5`,
    )
    .all() as unknown as { name: string; image: string | null; units: number; revenue: number }[];

  res.json({
    revenueCents: paid.revenue,
    discountCents: paid.discounts,
    paidOrders: paid.orders,
    totalOrders,
    customers,
    activeProducts,
    lowStock: lowStock.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      image: p.image,
      stock: p.stock,
      priceCents: p.price_cents,
      active: !!p.active,
    })),
    recentOrders,
    topProducts: topProducts.map((p) => ({ name: p.name, image: p.image, units: p.units, revenueCents: p.revenue })),
  });
});

// ---------- Image uploads ----------

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const UPLOAD_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const UPLOADED_IMAGE_URL = /^\/api\/uploads\/products\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|jpg|webp|gif)$/i;

/** Validate that a product image URL points at one of our uploaded files. */
function uploadFilename(imageUrl: string): string | null {
  const match = UPLOADED_IMAGE_URL.exec(imageUrl);
  return match ? `${match[1].toLowerCase()}.${match[2].toLowerCase()}` : null;
}

function imageFileExists(imageUrl: string): boolean {
  const filename = uploadFilename(imageUrl);
  return !!filename && fs.existsSync(path.join(PRODUCT_UPLOADS_DIR, filename));
}

/** Detect the real image type from its magic bytes instead of trusting the upload header. */
function sniffImage(buffer: Buffer): 'png' | 'jpg' | 'webp' | 'gif' | null {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'png';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString('ascii');
    if (header === 'GIF87a' || header === 'GIF89a') return 'gif';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

/** Remove an uploaded image once no product or order snapshot references it. */
function deleteUploadIfUnused(imageUrl: string | null | undefined): void {
  if (!imageUrl) return;
  const filename = uploadFilename(imageUrl);
  if (!filename) return;
  const usedByProduct = db.prepare('SELECT 1 FROM products WHERE image = ? LIMIT 1').get(imageUrl);
  const usedByOrder = db.prepare('SELECT 1 FROM order_items WHERE image = ? LIMIT 1').get(imageUrl);
  if (usedByProduct || usedByOrder) return;
  try {
    fs.rmSync(path.join(PRODUCT_UPLOADS_DIR, filename), { force: true });
  } catch {
    /* best-effort cleanup */
  }
}

// POST /api/admin/uploads — accepts raw image bytes with an image/* Content-Type.
router.post(
  '/uploads',
  express.raw({ type: UPLOAD_MIME_TYPES, limit: MAX_IMAGE_BYTES }),
  (req, res) => {
    const body: unknown = req.body;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      throw new ApiError(400, 'Choose a PNG, JPG, WebP or GIF image to upload.');
    }
    const kind = sniffImage(body);
    if (!kind) throw new ApiError(400, 'Only PNG, JPG, WebP or GIF images are allowed.');

    fs.mkdirSync(PRODUCT_UPLOADS_DIR, { recursive: true });
    const filename = `${randomUUID()}.${kind}`;
    fs.writeFileSync(path.join(PRODUCT_UPLOADS_DIR, filename), body);
    res.status(201).json({ image: `/api/uploads/products/${filename}` });
  },
);

// ---------- Products ----------

const specSchema = z.object({
  key: z.string().trim().min(1, 'Spec name is required').max(50, 'Spec name is too long'),
  value: z.string().trim().min(1, 'Spec value is required').max(200, 'Spec value is too long'),
});

const productSchema = z.object({
  name: z.string().trim().min(3, 'Name must be at least 3 characters').max(120, 'Name is too long'),
  slug: z.string().trim().max(80, 'Slug is too long').optional().default(''),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(4000, 'Description is too long'),
  categoryId: z.coerce.number().int('Choose a category').positive('Choose a category'),
  priceCents: z.coerce.number().int('Price must be a valid amount').min(0, 'Price cannot be negative').max(100_000_000, 'Price is too high'),
  stock: z.coerce.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative').max(1_000_000, 'Stock is too high'),
  image: z
    .string()
    .trim()
    .max(300, 'Image URL is too long')
    .optional()
    .default('')
    .refine((value) => value === '' || uploadFilename(value) !== null, 'Upload a product image instead of linking an external one.'),
  specs: z.array(specSchema).max(20, 'Maximum 20 specs').optional().default([]),
  featured: z.boolean().optional().default(false),
  active: z.boolean().optional().default(true),
});

function assertImageExists(imageUrl: string): void {
  if (imageUrl && !imageFileExists(imageUrl)) {
    throw new ApiError(400, 'That uploaded image could not be found. Please upload it again.');
  }
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70) || 'product';

function slugTaken(slug: string, excludeId?: number): boolean {
  const row = db.prepare('SELECT id FROM products WHERE slug = ?').get(slug) as unknown as { id: number } | undefined;
  return !!row && row.id !== excludeId;
}

function uniqueSlug(base: string): string {
  let candidate = base;
  let n = 2;
  while (slugTaken(candidate)) {
    candidate = `${base.slice(0, 64)}-${n}`;
    n += 1;
  }
  return candidate;
}

function assertCategory(categoryId: number): void {
  const row = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!row) throw new ApiError(400, 'Selected category does not exist.');
}

router.get('/products', (_req, res) => {
  const rows = db.prepare(`${PRODUCT_SELECT} ORDER BY p.id DESC`).all() as unknown as ProductRow[];
  res.json({ products: rows.map(mapProduct) });
});

router.get('/products/:id', (req, res) => {
  const id = intParam(req.params.id, 'product id');
  const row = getProductRowById(id);
  if (!row) throw new ApiError(404, 'Product not found.');
  res.json({ product: mapProduct(row) });
});

router.post('/products', (req, res) => {
  const data = parseBody(productSchema, req.body);
  assertCategory(data.categoryId);
  assertImageExists(data.image);

  let slug: string;
  if (data.slug) {
    slug = slugify(data.slug);
    if (slugTaken(slug)) throw new ApiError(409, `The slug "${slug}" is already in use. Choose another one.`);
  } else {
    slug = uniqueSlug(slugify(data.name));
  }

  const info = db
    .prepare(
      `INSERT INTO products (name, slug, description, category_id, price_cents, stock, image, specs, featured, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      data.name,
      slug,
      data.description,
      data.categoryId,
      data.priceCents,
      data.stock,
      data.image,
      JSON.stringify(data.specs),
      data.featured ? 1 : 0,
      data.active ? 1 : 0,
    );
  const row = getProductRowById(Number(info.lastInsertRowid));
  res.status(201).json({ product: row ? mapProduct(row) : null });
});

router.patch('/products/:id', (req, res) => {
  const id = intParam(req.params.id, 'product id');
  const existing = db.prepare('SELECT id, slug, image FROM products WHERE id = ?').get(id) as unknown as
    | { id: number; slug: string; image: string }
    | undefined;
  if (!existing) throw new ApiError(404, 'Product not found.');

  const data = parseBody(productSchema, req.body);
  assertCategory(data.categoryId);
  assertImageExists(data.image);

  let slug = existing.slug;
  if (data.slug && slugify(data.slug) !== existing.slug) {
    slug = slugify(data.slug);
    if (slugTaken(slug, id)) throw new ApiError(409, `The slug "${slug}" is already in use. Choose another one.`);
  }

  db.prepare(
    `UPDATE products SET name = ?, slug = ?, description = ?, category_id = ?, price_cents = ?, stock = ?, image = ?,
       specs = ?, featured = ?, active = ? WHERE id = ?`,
  ).run(
    data.name,
    slug,
    data.description,
    data.categoryId,
    data.priceCents,
    data.stock,
    data.image,
    JSON.stringify(data.specs),
    data.featured ? 1 : 0,
    data.active ? 1 : 0,
    id,
  );
  if (existing.image !== data.image) deleteUploadIfUnused(existing.image);
  const row = getProductRowById(id);
  res.json({ product: row ? mapProduct(row) : null });
});

router.delete('/products/:id', (req, res) => {
  const id = intParam(req.params.id, 'product id');
  const existing = db.prepare('SELECT id, image FROM products WHERE id = ?').get(id) as unknown as
    | { id: number; image: string }
    | undefined;
  if (!existing) throw new ApiError(404, 'Product not found.');
  // Past orders keep their item snapshots (order_items.product_id becomes NULL).
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  deleteUploadIfUnused(existing.image);
  res.json({ ok: true });
});

// ---------- Orders ----------

router.get('/orders', (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
  const pageSize = 10;

  const where: string[] = [];
  const params: (string | number)[] = [];
  if (status && ORDER_STATUSES.includes(status as OrderStatus)) {
    where.push('o.status = ?');
    params.push(status);
  }
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    if (/^\d+$/.test(q)) {
      where.push("(o.id = ? OR o.customer_email LIKE ? ESCAPE '\\' OR o.customer_name LIKE ? ESCAPE '\\')");
      params.push(Number(q), like, like);
    } else {
      where.push("(o.customer_email LIKE ? ESCAPE '\\' OR o.customer_name LIKE ? ESCAPE '\\')");
      params.push(like, like);
    }
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = (db.prepare(`SELECT COUNT(*) AS c FROM orders o ${whereSql}`).get(...params) as unknown as { c: number }).c;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const rows = db
    .prepare(`SELECT o.* FROM orders o ${whereSql} ORDER BY o.id DESC LIMIT ? OFFSET ?`)
    .all(...params, pageSize, (safePage - 1) * pageSize) as unknown as OrderRow[];
  const itemsByOrder = getOrderItems(rows.map((r) => r.id));

  res.json({
    orders: rows.map((row) => mapOrder(row, itemsByOrder.get(row.id) ?? [])),
    total,
    page: safePage,
    pageSize,
    totalPages,
  });
});

router.get('/orders/:id', (req, res) => {
  const id = intParam(req.params.id, 'order id');
  const order = getOrderById(id);
  if (!order) throw new ApiError(404, 'Order not found.');
  res.json({ order, allowedTransitions: ALLOWED_STATUS_TRANSITIONS[order.status] });
});

router.patch('/orders/:id/status', (req, res) => {
  const id = intParam(req.params.id, 'order id');
  const { status } = parseBody(z.object({ status: z.enum(['pending', 'paid', 'shipped', 'delivered', 'cancelled']) }), req.body);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as unknown as OrderRow | undefined;
  if (!row) throw new ApiError(404, 'Order not found.');

  const allowed = ALLOWED_STATUS_TRANSITIONS[row.status];
  if (!allowed.includes(status)) {
    throw new ApiError(
      400,
      allowed.length === 0
        ? `An order that is ${row.status} can no longer change status.`
        : `An order that is ${row.status} can only change to: ${allowed.join(' or ')}.`,
      { allowed },
    );
  }

  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, new Date().toISOString(), id);
  const updated = getOrderById(id);
  res.json({ order: updated, allowedTransitions: updated ? ALLOWED_STATUS_TRANSITIONS[updated.status] : [] });
});

export default router;
