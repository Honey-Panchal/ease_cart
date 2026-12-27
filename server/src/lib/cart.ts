import { db } from '../db';
import { mapProduct, type ProductDTO, type ProductRow } from './products';

export interface CartItemDTO {
  productId: number;
  quantity: number;
  lineTotalCents: number;
  product: ProductDTO;
}

export interface CartDTO {
  items: CartItemDTO[];
  count: number;
  subtotalCents: number;
}

/** Load a user's cart, dropping rows whose product is no longer available. */
export function getCartForUser(userId: number): CartDTO {
  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug, ci.quantity AS cart_quantity,
        (SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id) AS avg_rating,
        (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE ci.user_id = ?
       ORDER BY ci.id ASC`,
    )
    .all(userId) as unknown as (ProductRow & { cart_quantity: number })[];

  const items: CartItemDTO[] = [];
  for (const row of rows) {
    if (!row.active) continue; // stale item — leave it out of the cart view
    const product = mapProduct(row);
    items.push({
      productId: product.id,
      quantity: row.cart_quantity,
      lineTotalCents: product.priceCents * row.cart_quantity,
      product,
    });
  }

  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents: items.reduce((sum, item) => sum + item.lineTotalCents, 0),
  };
}
