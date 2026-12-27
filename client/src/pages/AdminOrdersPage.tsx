import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Eye, RefreshCw, Search, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import type { AdminOrdersResponse, OrderStatus } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';
import { Pagination } from '../components/Pagination';
import { EmptyState } from '../components/EmptyState';
import { PageLoader } from '../components/Spinner';

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Awaiting payment' },
  { value: 'paid', label: 'Paid' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function AdminOrdersPage() {
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<AdminOrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (search) qs.set('q', search);
    qs.set('page', String(page));

    api<AdminOrdersResponse>(`/admin/orders?${qs.toString()}`)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (res.page !== page) setPage(res.page);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, search, page, reloadKey]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const clearFilters = () => {
    setStatus('');
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  const hasFilters = Boolean(status || search);
  const orders = data?.orders ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Orders</h2>
          <p className="mt-1 text-sm text-slate-500">
            {data ? `${data.total} order${data.total === 1 ? '' : 's'}${hasFilters ? ' match your filters' : ''}` : 'Loading…'}
          </p>
        </div>
        <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn btn-secondary btn-sm">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <form onSubmit={submitSearch} className="flex flex-1 flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by customer email, name or order #"
              aria-label="Search orders"
              className="input pr-9 pl-10"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSearch('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button type="submit" className="btn btn-primary shrink-0">
            Search
          </button>
        </form>
        <div className="sm:w-52">
          <label htmlFor="status-filter" className="label">
            Status
          </label>
          <select
            id="status-filter"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="input cursor-pointer"
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {hasFilters && (
        <div className="flex flex-wrap items-center gap-2">
          {status && (
            <button
              type="button"
              onClick={() => {
                setStatus('');
                setPage(1);
              }}
              className="badge cursor-pointer bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
            >
              Status: {STATUS_FILTERS.find((f) => f.value === status)?.label ?? status} <X className="h-3.5 w-3.5" />
            </button>
          )}
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSearchInput('');
                setPage(1);
              }}
              className="badge cursor-pointer bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
            >
              Search: “{search}” <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button type="button" onClick={clearFilters} className="link ml-1 text-xs">
            Clear all
          </button>
        </div>
      )}

      {error && !data ? (
        <div className="alert-error items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn btn-secondary btn-sm">
            Try again
          </button>
        </div>
      ) : !data && loading ? (
        <PageLoader label="Loading orders…" />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title={hasFilters ? 'No orders match these filters' : 'No orders yet'}
          description={
            hasFilters
              ? 'Try a different status or search term, or clear the filters to see every order.'
              : 'Orders will appear here as soon as customers check out.'
          }
          action={
            hasFilters ? (
              <button type="button" className="btn btn-primary" onClick={clearFilters}>
                Clear all filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {error && (
            <div className="alert-error">
              <span>{error}</span>
            </div>
          )}
          <div className={`card overflow-hidden transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead className="bg-slate-50/70">
                  <tr>
                    <th className="table-th">Order</th>
                    <th className="table-th">Customer</th>
                    <th className="table-th">Placed</th>
                    <th className="table-th">Items</th>
                    <th className="table-th">Status</th>
                    <th className="table-th text-right">Total</th>
                    <th className="table-th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => (
                    <tr key={order.id} className="transition hover:bg-slate-50/60">
                      <td className="table-td font-semibold whitespace-nowrap text-slate-900">{order.number}</td>
                      <td className="table-td">
                        <p className="font-medium text-slate-800">{order.customerName}</p>
                        <p className="text-xs text-slate-500">{order.customerEmail}</p>
                      </td>
                      <td className="table-td whitespace-nowrap text-slate-500">{formatDate(order.createdAt)}</td>
                      <td className="table-td text-slate-600">
                        {order.items.reduce((sum, item) => sum + item.quantity, 0)}
                      </td>
                      <td className="table-td">
                        <StatusBadge status={order.status as OrderStatus} />
                      </td>
                      <td className="table-td text-right font-semibold whitespace-nowrap text-slate-900">
                        {formatMoney(order.totalCents)}
                      </td>
                      <td className="table-td text-right">
                        <Link to={`/admin/orders/${order.id}`} className="btn btn-secondary btn-sm">
                          <Eye className="h-3.5 w-3.5" /> Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {data && data.totalPages > 1 && (
            <div className="pt-2">
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                onChange={(next) => {
                  setPage(next);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
