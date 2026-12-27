import { db } from '../db';

export interface Spec {
  key: string;
  value: string;
}

/** SELECT fragment shared by every product query (expects `p` = products, `c` = categories). */
export const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name, c.slug AS category_slug,
    COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id), 0) AS avg_rating,
    (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
  FROM products p
  JOIN categories c ON c.id = p.category_id
`;

export interface ProductRow {
  id: number;
  name: string;
  slug: string;
  description: string;
  category_id: number;
  category_name: string;
  category_slug: string;
  price_cents: number;
  stock: number;
  image: string;
  specs: string;
  featured: number;
  active: number;
  created_at: string;
  avg_rating: number;
  review_count: number;
}

export function parseSpecs(raw: string | null | undefined): Spec[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => s && typeof s.key === 'string' && typeof s.value === 'string')
      .map((s) => ({ key: s.key, value: s.value }));
  } catch {
    return [];
  }
}

export interface ProductDTO {
  id: number;
  name: string;
  slug: string;
  description: string;
  category: { id: number; name: string; slug: string };
  priceCents: number;
  stock: number;
  image: string;
  specs: Spec[];
  featured: boolean;
  active: boolean;
  rating: { average: number; count: number };
  createdAt: string;
}

export function mapProduct(row: ProductRow): ProductDTO {
  const count = Number(row.review_count ?? 0);
  const avg = Number(row.avg_rating ?? 0);
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    category: { id: row.category_id, name: row.category_name, slug: row.category_slug },
    priceCents: row.price_cents,
    stock: row.stock,
    image: row.image,
    specs: parseSpecs(row.specs),
    featured: !!row.featured,
    active: !!row.active,
    rating: { average: count > 0 ? Math.round(avg * 10) / 10 : 0, count },
    createdAt: row.created_at,
  };
}

export function getProductRowById(id: number): ProductRow | undefined {
  return db.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(id) as unknown as ProductRow | undefined;
}
