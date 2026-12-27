import { Router } from 'express';
import { z } from 'zod';
import { db, nowIso } from '../db';
import { requireAuth } from '../auth';
import { ApiError, intParam, parseBody } from '../lib/http';
import { PRODUCT_SELECT, mapProduct, type ProductRow } from '../lib/products';

const router = Router();

const SORTS: Record<string, string> = {
  newest: 'p.created_at DESC, p.id DESC',
  'price-asc': 'p.price_cents ASC, p.id ASC',
  'price-desc': 'p.price_cents DESC, p.id DESC',
  rating: 'avg_rating DESC, review_count DESC, p.id ASC',
  featured: 'p.featured DESC, p.id ASC',
};

// GET /api/categories
router.get('/categories', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description,
        (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.active = 1) AS product_count,
        (SELECT NULLIF(p.image, '') FROM products p WHERE p.category_id = c.id AND p.active = 1
          ORDER BY p.featured DESC, p.id ASC LIMIT 1) AS image
       FROM categories c ORDER BY c.id ASC`,
    )
    .all() as unknown as {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    product_count: number;
    image: string | null;
  }[];
  res.json({
    categories: rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      description: r.description,
      productCount: r.product_count,
      image: r.image,
    })),
  });
});

// GET /api/products/by-ids?ids=1,2,3 — used to resolve guest carts
router.get('/products/by-ids', (req, res) => {
  const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
  const ids = [...new Set(raw.split(',').map((v) => Number(v.trim())).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 50);
  if (ids.length === 0) {
    res.json({ products: [] });
    return;
  }
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(`${PRODUCT_SELECT} WHERE p.active = 1 AND p.id IN (${placeholders})`)
    .all(...ids) as unknown as ProductRow[];
  res.json({ products: rows.map(mapProduct) });
});

// GET /api/products — catalog with search, filters, sorting, pagination
router.get('/products', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 60) : '';
  const sort = typeof req.query.sort === 'string' && SORTS[req.query.sort] ? req.query.sort : 'newest';
  const min = req.query.min !== undefined && req.query.min !== '' ? Number(req.query.min) : NaN;
  const max = req.query.max !== undefined && req.query.max !== '' ? Number(req.query.max) : NaN;
  const featured = req.query.featured === '1' || req.query.featured === 'true';
  const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
  const pageSize = Math.min(24, Math.max(1, Math.floor(Number(req.query.pageSize) || 9)));

  const where: string[] = ['p.active = 1'];
  const params: (string | number)[] = [];

  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    where.push("(p.name LIKE ? ESCAPE '\\' OR p.description LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')");
    params.push(like, like, like);
  }
  if (category) {
    where.push('c.slug = ?');
    params.push(category);
  }
  if (Number.isFinite(min) && min >= 0) {
    where.push('p.price_cents >= ?');
    params.push(Math.round(min * 100));
  }
  if (Number.isFinite(max) && max >= 0) {
    where.push('p.price_cents <= ?');
    params.push(Math.round(max * 100));
  }
  if (featured) where.push('p.featured = 1');

  const whereSql = `WHERE ${where.join(' AND ')}`;

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS total FROM products p JOIN categories c ON c.id = p.category_id ${whereSql}`)
    .get(...params) as unknown as { total: number };
  const total = totalRow.total;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  const rows = db
    .prepare(`${PRODUCT_SELECT} ${whereSql} ORDER BY ${SORTS[sort]} LIMIT ? OFFSET ?`)
    .all(...params, pageSize, offset) as unknown as ProductRow[];

  res.json({
    items: rows.map(mapProduct),
    total,
    page: safePage,
    pageSize,
    totalPages,
    sort,
  });
});

// GET /api/products/:slug — detail with reviews
router.get('/products/:slug', (req, res) => {
  const slug = String(req.params.slug);
  const row = db.prepare(`${PRODUCT_SELECT} WHERE p.slug = ?`).get(slug) as unknown as ProductRow | undefined;
  if (!row || (!row.active && req.user?.role !== 'admin')) {
    throw new ApiError(404, 'Product not found.');
  }

  const reviews = db
    .prepare(
      `SELECT r.id, r.rating, r.title, r.body, r.created_at AS createdAt, r.user_id AS userId,
        CASE WHEN r.updated_at IS NOT NULL THEN 1 ELSE 0 END AS edited,
        u.name AS userName,
        EXISTS (
          SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id
          WHERE o.user_id = r.user_id AND oi.product_id = r.product_id
            AND o.status IN ('paid','shipped','delivered')
        ) AS verified
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC, r.id DESC`,
    )
    .all(row.id) as unknown as {
    id: number;
    rating: number;
    title: string;
    body: string;
    createdAt: string;
    edited: number;
    userName: string;
    verified: number;
    userId: number;
  }[];

  res.json({
    product: mapProduct(row),
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      createdAt: r.createdAt,
      edited: !!r.edited,
      userName: r.userName,
      verified: !!r.verified,
      mine: !!req.user && r.userId === req.user.id,
    })),
  });
});

// POST /api/products/:id/reviews — create or update the signed-in user's review
router.post('/products/:id/reviews', requireAuth, (req, res) => {
  const productId = intParam(req.params.id, 'product id');
  const { rating, title, body } = parseBody(
    z.object({
      rating: z.coerce.number().int('Rating must be a whole number').min(1, 'Choose a rating from 1 to 5').max(5, 'Choose a rating from 1 to 5'),
      title: z.string().trim().min(3, 'Title must be at least 3 characters').max(80, 'Title is too long'),
      body: z.string().trim().min(10, 'Review must be at least 10 characters').max(1000, 'Review is too long'),
    }),
    req.body,
  );

  const product = db.prepare('SELECT id FROM products WHERE id = ? AND active = 1').get(productId) as unknown as
    | { id: number }
    | undefined;
  if (!product) throw new ApiError(404, 'Product not found.');

  const existing = db
    .prepare('SELECT id FROM reviews WHERE product_id = ? AND user_id = ?')
    .get(productId, req.user!.id) as unknown as { id: number } | undefined;

  if (existing) {
    db.prepare('UPDATE reviews SET rating = ?, title = ?, body = ?, updated_at = ? WHERE id = ?').run(
      rating,
      title,
      body,
      nowIso(),
      existing.id,
    );
    res.json({ ok: true, updated: true, message: 'Your review has been updated.' });
    return;
  }

  db.prepare('INSERT INTO reviews (product_id, user_id, rating, title, body) VALUES (?, ?, ?, ?, ?)').run(
    productId,
    req.user!.id,
    rating,
    title,
    body,
  );
  res.status(201).json({ ok: true, updated: false, message: 'Thanks! Your review has been posted.' });
});

export default router;
