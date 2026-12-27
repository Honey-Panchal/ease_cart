import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  IndianRupee,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { formatDate, formatMoney, pluralize } from '../lib/format';
import type { AdminStats } from '../lib/types';
import { ProductImage } from '../components/ProductImage';
import { StatusBadge } from '../components/StatusBadge';
import { PageLoader } from '../components/Spinner';

export function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setStats(await api<AdminStats>('/admin/stats'));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error && !stats) {
    return (
      <div className="alert-error items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={() => void load()} className="btn btn-secondary btn-sm">
          Try again
        </button>
      </div>
    );
  }

  if (!stats) return <PageLoader label="Loading dashboard…" />;

  const cards = [
    {
      label: 'Net revenue',
      value: formatMoney(stats.revenueCents),
      hint: `${formatMoney(stats.discountCents)} in discounts given`,
      icon: IndianRupee,
      tint: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Paid orders',
      value: String(stats.paidOrders),
      hint: `${stats.totalOrders} total non-pending order${stats.totalOrders === 1 ? '' : 's'}`,
      icon: ShoppingBag,
      tint: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Customers',
      value: String(stats.customers),
      hint: 'Registered customer accounts',
      icon: Users,
      tint: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Active products',
      value: String(stats.activeProducts),
      hint: `${stats.lowStock.length} low on stock`,
      icon: Boxes,
      tint: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="space-y-6">
      {error && (
        <div className="alert-error items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="btn btn-secondary btn-sm">
            Try again
          </button>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">{card.label}</p>
                <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{card.value}</p>
              </div>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${card.tint}`}>
                <card.icon className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        {/* Recent orders */}
        <section className="card min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Recent orders</h2>
            <Link to="/admin/orders" className="link inline-flex items-center gap-1 text-sm">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {stats.recentOrders.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No orders yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead className="bg-slate-50/70">
                  <tr>
                    <th className="table-th">Order</th>
                    <th className="table-th">Customer</th>
                    <th className="table-th">Date</th>
                    <th className="table-th">Status</th>
                    <th className="table-th text-right">Total</th>
                    <th className="table-th" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.recentOrders.map((order) => (
                    <tr key={order.id} className="transition hover:bg-slate-50/60">
                      <td className="table-td font-semibold text-slate-900">{order.number}</td>
                      <td className="table-td">
                        <p className="font-medium text-slate-800">{order.customerName}</p>
                        <p className="text-xs text-slate-500">{order.customerEmail}</p>
                      </td>
                      <td className="table-td whitespace-nowrap text-slate-500">{formatDate(order.createdAt)}</td>
                      <td className="table-td">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="table-td text-right font-semibold whitespace-nowrap text-slate-900">
                        {formatMoney(order.totalCents)}
                      </td>
                      <td className="table-td text-right">
                        <Link to={`/admin/orders/${order.id}`} className="link text-sm">
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Low stock */}
        <section className="card h-fit overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <AlertTriangle className="h-4.5 w-4.5 text-amber-500" />
              Low stock
            </h2>
            <Link to="/admin/products" className="link text-sm">
              Products
            </Link>
          </div>
          {stats.lowStock.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">All active products are well stocked.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.lowStock.map((product) => (
                <li key={product.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-50 ring-1 ring-slate-200/70">
                    <ProductImage src={product.image} alt="" slug={product.slug} className="h-full w-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/admin/products/${product.id}/edit`}
                      className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {product.name}
                    </Link>
                    <p className="text-xs text-slate-500">{formatMoney(product.priceCents)}</p>
                  </div>
                  <span
                    className={`badge ring-1 ring-inset ${
                      product.stock <= 0
                        ? 'bg-rose-50 text-rose-700 ring-rose-200'
                        : 'bg-amber-50 text-amber-800 ring-amber-200'
                    }`}
                  >
                    {product.stock <= 0 ? 'Out of stock' : `${product.stock} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Top products */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <TrendingUp className="h-4.5 w-4.5 text-indigo-600" />
            Best-selling products
          </h2>
          <span className="text-xs text-slate-500">By units sold in paid orders</span>
        </div>
        {stats.topProducts.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">No sales yet — top sellers will appear here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="table-th w-12">#</th>
                  <th className="table-th">Product</th>
                  <th className="table-th text-right">Units sold</th>
                  <th className="table-th text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.topProducts.map((product, index) => (
                  <tr key={`${product.name}-${index}`}>
                    <td className="table-td font-semibold text-slate-400">{index + 1}</td>
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-50 ring-1 ring-slate-200/70">
                          <ProductImage src={product.image} alt="" className="h-full w-full object-cover" />
                        </div>
                        <span className="font-medium text-slate-900">{product.name}</span>
                      </div>
                    </td>
                    <td className="table-td text-right font-semibold text-slate-900">{pluralize(product.units, 'unit')}</td>
                    <td className="table-td text-right font-semibold whitespace-nowrap text-slate-900">
                      {formatMoney(product.revenueCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <button type="button" onClick={() => void load()} className="btn btn-secondary btn-sm">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh stats
        </button>
      </div>
    </div>
  );
}
