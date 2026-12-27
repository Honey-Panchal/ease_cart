import { Router } from 'express';
import { db } from '../db';
import { requireAuth } from '../auth';
import { ApiError, intParam } from '../lib/http';
import { PRODUCT_SELECT, mapProduct, type ProductRow } from '../lib/products';

const router = Router();
router.use(requireAuth);

function getWishlist(userId: number) {
  const rows = db
    .prepare(
      `${PRODUCT_SELECT}
       JOIN wishlist_items w ON w.product_id = p.id
       WHERE w.user_id = ? AND p.active = 1
       ORDER BY w.created_at DESC, p.id DESC`,
    )
    .all(userId) as unknown as ProductRow[];
  const items = rows.map(mapProduct);
  return { ids: items.map((p) => p.id), items };
}

// GET /api/wishlist
router.get('/', (req, res) => {
  res.json(getWishlist(req.user!.id));
});

// POST /api/wishlist/:productId
router.post('/:productId', (req, res) => {
  const productId = intParam(req.params.productId, 'product id');
  const product = db.prepare('SELECT id FROM products WHERE id = ? AND active = 1').get(productId);
  if (!product) throw new ApiError(404, 'Product not found.');
  db.prepare('INSERT OR IGNORE INTO wishlist_items (user_id, product_id) VALUES (?, ?)').run(req.user!.id, productId);
  res.json({ ok: true, saved: true, ...getWishlist(req.user!.id) });
});

// DELETE /api/wishlist/:productId
router.delete('/:productId', (req, res) => {
  const productId = intParam(req.params.productId, 'product id');
  db.prepare('DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?').run(req.user!.id, productId);
  res.json({ ok: true, saved: false, ...getWishlist(req.user!.id) });
});

export default router;
