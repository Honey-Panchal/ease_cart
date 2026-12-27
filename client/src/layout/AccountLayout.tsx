import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Heart, LogOut, Package, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

export function AccountLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    toast.info('You have been signed out.');
    navigate('/');
  };

  return (
    <div className="container-page py-8 lg:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">My account</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Hi, {user.name.split(' ')[0]}
          </h1>
        </div>
        {user.role === 'admin' && (
          <Link to="/admin" className="btn btn-primary">
            <ShieldCheck className="h-4 w-4" />
            Admin panel
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
        <aside className="card h-fit p-2 lg:sticky lg:top-28">
          <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Account navigation">
            <NavLink to="/account" end className={navClass}>
              <UserIcon className="h-4 w-4" />
              Profile
            </NavLink>
            <NavLink to="/account/orders" className={navClass}>
              <Package className="h-4 w-4" />
              Orders
            </NavLink>
            <NavLink to="/wishlist" className={navClass}>
              <Heart className="h-4 w-4" />
              Favourites
            </NavLink>
            <button
              type="button"
              onClick={handleLogout}
              className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </nav>
        </aside>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
