import { Link, NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Package, ReceiptText, ShieldCheck, Store } from 'lucide-react';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

export function AdminLayout() {
  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            <ShieldCheck className="h-4 w-4" />
            Admin
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Store administration</h1>
        </div>
        <Link to="/" className="btn btn-secondary btn-sm">
          <Store className="h-4 w-4" />
          View store
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="card h-fit p-2 lg:sticky lg:top-28">
          <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Admin navigation">
            <NavLink to="/admin" end className={navClass}>
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </NavLink>
            <NavLink to="/admin/products" className={navClass}>
              <Package className="h-4 w-4" />
              Products
            </NavLink>
            <NavLink to="/admin/orders" className={navClass}>
              <ReceiptText className="h-4 w-4" />
              Orders
            </NavLink>
          </nav>
        </aside>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
