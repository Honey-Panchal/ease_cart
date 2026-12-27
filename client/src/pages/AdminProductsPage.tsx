import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatMoney } from '../lib/format';
import type { Product } from '../lib/types';
import { useToast } from '../context/ToastContext';
import { PageLoader, Spinner } from '../components/Spinner';
import { EmptyState } from '../components/EmptyState';
import { ProductImage } from '../components/ProductImage';

export function AdminProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api<{ products: Product[] }>('/admin/products');
      setProducts(data.products);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!products) return [];
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.category.name.toLowerCase().includes(q),
    );
  }, [products, search]);

  const handleDelete = async (product: Product) => {
    setDeletingId(product.id);
    try {
      await api(`/admin/products/${product.id}`, { method: 'DELETE' });
      toast.success(`Deleted ${product.name}. Past orders keep their item snapshots.`);
      setConfirmId(null);
      setProducts((current) => (current ? current.filter((p) => p.id !== product.id) : current));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  if (error && !products) {
    return (
      <div className="alert-error items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={() => void load()} className="btn btn-secondary btn-sm">
          Try again
        </button>
      </div>
    );
  }

  if (!products) return <PageLoader label="Loading products…" />;

  const activeCount = products.filter((p) => p.active).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Products</h2>
          <p className="mt-1 text-sm text-slate-500">
            {products.length} product{products.length === 1 ? '' : 's'} · {activeCount} active
          </p>
        </div>
        <Link to="/admin/products/new" className="btn btn-primary">
          <Plus className="h-4 w-4" /> New product
        </Link>
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by name, slug or category…"
          aria-label="Filter products"
          className="input pr-9 pl-10"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear filter"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {error && (
        <div className="alert-error">
          <span>{error}</span>
        </div>
      )}

      {products.length === 0 ? (
        <EmptyState
          icon={<Star className="h-6 w-6" />}
          title="No products yet"
          description="Create your first product to start selling."
          action={
            <Link to="/admin/products/new" className="btn btn-primary">
              <Plus className="h-4 w-4" /> New product
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching products"
          description={`Nothing matches “${search}”. Try a different name, slug or category.`}
          action={
            <button type="button" className="btn btn-secondary" onClick={() => setSearch('')}>
              Clear filter
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="table-th">Product</th>
                  <th className="table-th">Category</th>
                  <th className="table-th text-right">Price</th>
                  <th className="table-th text-right">Stock</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((product) => {
                  const confirming = confirmId === product.id;
                  const deleting = deletingId === product.id;
                  return (
                    <tr key={product.id} className={deleting ? 'opacity-50' : 'transition hover:bg-slate-50/60'}>
                      <td className="table-td">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-50 ring-1 ring-slate-200/70">
                            <ProductImage
                              src={product.image}
                              alt=""
                              slug={product.slug}
                              category={product.category.slug}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <Link
                              to={`/product/${product.slug}`}
                              className="block max-w-56 truncate font-semibold text-slate-900 hover:text-indigo-600"
                              title={product.name}
                            >
                              {product.name}
                            </Link>
                            <p className="max-w-56 truncate font-mono text-[11px] text-slate-400">{product.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-td whitespace-nowrap text-slate-600">{product.category.name}</td>
                      <td className="table-td text-right font-semibold whitespace-nowrap text-slate-900">
                        {formatMoney(product.priceCents)}
                      </td>
                      <td className="table-td text-right">
                        <span
                          className={`font-semibold ${
                            product.stock <= 0 ? 'text-rose-600' : product.stock <= 5 ? 'text-amber-600' : 'text-slate-800'
                          }`}
                        >
                          {product.stock}
                        </span>
                      </td>
                      <td className="table-td">
                        <div className="flex flex-wrap gap-1.5">
                          {product.active ? (
                            <span className="badge bg-emerald-50 text-emerald-700">Active</span>
                          ) : (
                            <span className="badge bg-slate-100 text-slate-500">Hidden</span>
                          )}
                          {product.featured && <span className="badge bg-indigo-50 text-indigo-700">Featured</span>}
                        </div>
                      </td>
                      <td className="table-td">
                        <div className="flex items-center justify-end gap-1.5">
                          {confirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleDelete(product)}
                                disabled={deleting}
                                className="btn btn-danger btn-sm"
                              >
                                {deleting ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmId(null)}
                                disabled={deleting}
                                className="btn btn-ghost btn-sm"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <Link to={`/admin/products/${product.id}/edit`} className="btn btn-secondary btn-sm">
                                <Pencil className="h-3.5 w-3.5" /> Edit
                              </Link>
                              <button
                                type="button"
                                onClick={() => setConfirmId(product.id)}
                                className="btn btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                aria-label={`Delete ${product.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
