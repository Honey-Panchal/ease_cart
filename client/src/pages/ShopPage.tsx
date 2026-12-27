import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatRupees } from '../lib/format';
import type { Category, ProductsResponse } from '../lib/types';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { Pagination } from '../components/Pagination';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../context/ToastContext';

const PAGE_SIZE = 9;

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
];

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const q = searchParams.get('q') ?? '';
  const category = searchParams.get('category') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';
  const min = searchParams.get('min') ?? '';
  const max = searchParams.get('max') ?? '';
  const page = Math.max(1, Math.floor(Number(searchParams.get('page') ?? '1')) || 1);
  const paramsKey = searchParams.toString();

  const [categories, setCategories] = useState<Category[]>([]);
  const [data, setData] = useState<ProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  const [minInput, setMinInput] = useState(min);
  const [maxInput, setMaxInput] = useState(max);

  useEffect(() => {
    setMinInput(min);
    setMaxInput(max);
  }, [min, max]);

  useEffect(() => {
    let cancelled = false;
    api<{ categories: Category[] }>('/categories')
      .then((res) => {
        if (!cancelled) setCategories(res.categories);
      })
      .catch(() => {
        /* filters degrade gracefully if categories fail */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (category) qs.set('category', category);
    if (min) qs.set('min', min);
    if (max) qs.set('max', max);
    qs.set('sort', sort);
    qs.set('page', String(page));
    qs.set('pageSize', String(PAGE_SIZE));

    api<ProductsResponse>(`/products?${qs.toString()}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(errorMessage(err));
          setData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [paramsKey, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(updates)) {
          if (value === null || value === '') next.delete(key);
          else next.set(key, value);
        }
        if (resetPage) next.delete('page');
        return next;
      },
      { replace: false },
    );
  };

  const clearAll = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams();
      const sortParam = prev.get('sort');
      if (sortParam) next.set('sort', sortParam);
      return next;
    });
  };

  const applyPrice = (event: FormEvent) => {
    event.preventDefault();
    const minVal = minInput.trim();
    const maxVal = maxInput.trim();
    const minNum = minVal === '' ? null : Number(minVal);
    const maxNum = maxVal === '' ? null : Number(maxVal);
    if ((minNum !== null && (!Number.isFinite(minNum) || minNum < 0)) || (maxNum !== null && (!Number.isFinite(maxNum) || maxNum < 0))) {
      toast.info('Enter price limits as positive numbers.');
      return;
    }
    if (minNum !== null && maxNum !== null && minNum > maxNum) {
      toast.info('Minimum price was higher than maximum — we swapped them for you.');
      updateParams({ min: maxVal, max: minVal });
      return;
    }
    updateParams({ min: minVal, max: maxVal });
  };

  const selectedCategory = categories.find((c) => c.slug === category);
  const totalCatalog = useMemo(() => categories.reduce((sum, c) => sum + c.productCount, 0), [categories]);
  const activeFilterCount = [q, category, min || max].filter(Boolean).length;

  const priceLabel = () => {
    if (min && max) return `${formatRupees(Number(min))} – ${formatRupees(Number(max))}`;
    if (min) return `From ${formatRupees(Number(min))}`;
    if (max) return `Up to ${formatRupees(Number(max))}`;
    return '';
  };

  const heading = q ? `Results for “${q}”` : selectedCategory ? selectedCategory.name : 'All products';

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Category</h3>
        <div className="mt-3 space-y-1">
          <button
            type="button"
            onClick={() => updateParams({ category: null })}
            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
              !category ? 'bg-indigo-50 font-semibold text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>All products</span>
            <span className="text-xs text-slate-400">{totalCatalog}</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParams({ category: cat.slug })}
              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
                category === cat.slug ? 'bg-indigo-50 font-semibold text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-xs text-slate-400">{cat.productCount}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-100 pt-5">
        <h3 className="text-sm font-semibold text-slate-900">Price range</h3>
        <form onSubmit={applyPrice} className="mt-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-slate-400">₹</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="1"
                value={minInput}
                onChange={(e) => setMinInput(e.target.value)}
                placeholder="Min"
                aria-label="Minimum price in rupees"
                className="input py-2 pr-2 pl-6 text-sm"
              />
            </div>
            <span className="text-slate-400">–</span>
            <div className="relative flex-1">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-slate-400">₹</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="1"
                value={maxInput}
                onChange={(e) => setMaxInput(e.target.value)}
                placeholder="Max"
                aria-label="Maximum price in rupees"
                className="input py-2 pr-2 pl-6 text-sm"
              />
            </div>
          </div>
          <button type="submit" className="btn btn-secondary btn-sm mt-3 w-full">
            Apply price
          </button>
        </form>
      </div>

      {activeFilterCount > 0 && (
        <div className="border-t border-slate-100 pt-5">
          <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm w-full text-rose-600 hover:bg-rose-50">
            <X className="h-3.5 w-3.5" />
            Clear all filters
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="container-page py-8 lg:py-10">
      {/* Page header */}
      <div className="mb-8">
        <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">Shop</p>
        <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{heading}</h1>
        {selectedCategory?.description && !q && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">{selectedCategory.description}</p>
        )}
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        {/* Desktop filters */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="card sticky top-28 p-5">{filterPanel}</div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowFilters((open) => !open)}
                className="btn btn-secondary btn-sm lg:hidden"
                aria-expanded={showFilters}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="grid h-4.5 min-w-4.5 place-items-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>
              <p className="text-sm text-slate-500">
                {loading
                  ? 'Loading products…'
                  : data
                    ? `${data.total} product${data.total === 1 ? '' : 's'}${data.total > 0 ? ` · page ${data.page} of ${data.totalPages}` : ''}`
                    : ''}
              </p>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <span className="flex items-center gap-1.5 text-slate-500">
                <ArrowUpDown className="h-4 w-4" />
                Sort
              </span>
              <select
                value={sort}
                onChange={(e) => updateParams({ sort: e.target.value === 'newest' ? null : e.target.value })}
                className="input w-auto cursor-pointer py-2 pr-8 text-sm font-medium"
                aria-label="Sort products"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Mobile filters */}
          {showFilters && (
            <div className="card mb-5 p-5 lg:hidden">{filterPanel}</div>
          )}

          {/* Active filter chips */}
          {activeFilterCount > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {q && (
                <button
                  type="button"
                  onClick={() => updateParams({ q: null })}
                  className="badge cursor-pointer bg-white text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-100"
                >
                  Search: “{q}” <X className="h-3.5 w-3.5" />
                </button>
              )}
              {category && (
                <button
                  type="button"
                  onClick={() => updateParams({ category: null })}
                  className="badge cursor-pointer bg-white text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-100"
                >
                  {selectedCategory?.name ?? category} <X className="h-3.5 w-3.5" />
                </button>
              )}
              {(min || max) && (
                <button
                  type="button"
                  onClick={() => updateParams({ min: null, max: null })}
                  className="badge cursor-pointer bg-white text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-100"
                >
                  Price: {priceLabel()} <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button type="button" onClick={clearAll} className="link ml-1 text-xs">
                Clear all
              </button>
            </div>
          )}

          {/* Results */}
          {error ? (
            <div className="alert-error items-center justify-between">
              <span>{error}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
                Try again
              </button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 9 }, (_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : data && data.items.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <div className="mt-10">
                <Pagination
                  page={data.page}
                  totalPages={data.totalPages}
                  onChange={(nextPage) => {
                    updateParams({ page: nextPage > 1 ? String(nextPage) : null }, false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </div>
            </>
          ) : (
            <EmptyState
              icon={<SearchX className="h-6 w-6" />}
              title="No products match your filters"
              description="Try a different search term, category or price range — or clear the filters to see everything."
              action={
                <button type="button" className="btn btn-primary" onClick={clearAll}>
                  Clear all filters
                </button>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
