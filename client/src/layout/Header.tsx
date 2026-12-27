import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { useToast } from '../context/ToastContext';
import { initials } from '../lib/format';

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -top-0.5 -right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-indigo-600 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-white">
      {count > 99 ? '99+' : count}
    </span>
  );
}

function HeaderLink({ to, children }: { to: string; children: ReactNode }) {
  const location = useLocation();
  const target = new URL(to, 'http://local');
  const active = location.pathname === target.pathname && location.search === target.search;
  return (
    <Link
      to={to}
      className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
        active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      {children}
    </Link>
  );
}

function MobileLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100">
      {children}
    </Link>
  );
}

function MenuLink({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link
      to={to}
      role="menuitem"
      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
    >
      {icon}
      {children}
    </Link>
  );
}

export function Header() {
  const { user, logout } = useAuth();
  const { cart, wishlistIds } = useShop();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Keep the search box in sync with the shop page's ?q= parameter.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQuery(location.pathname === '/shop' ? (params.get('q') ?? '') : '');
  }, [location.pathname, location.search]);

  // Close menus whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname, location.search]);

  // Close the account dropdown on outside click / Escape.
  useEffect(() => {
    if (!userMenuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) setUserMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [userMenuOpen]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    setMenuOpen(false);
    await logout();
    toast.info('You have been signed out.');
    navigate('/');
  };

  const isAccountPath = ['/wishlist', '/checkout', '/account', '/admin'].some((prefix) =>
    location.pathname.startsWith(prefix),
  );
  const nextSuffix = isAccountPath ? `?next=${encodeURIComponent(location.pathname + location.search)}` : '';

  const searchForm = (
    <form onSubmit={submitSearch} className="relative w-full" role="search">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search headphones, laptops, watches…"
        aria-label="Search products"
        className="w-full rounded-full border-0 bg-slate-100 py-2 pr-9 pl-10 text-sm text-slate-900 ring-1 ring-transparent transition ring-inset placeholder:text-slate-400 focus:bg-white focus:ring-indigo-500 focus:outline-none"
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery('')}
          aria-label="Clear search"
          className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-600"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </form>
  );

  return (
    <header className="sticky top-0 z-40">
      {/* Main bar */}
      <div className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="container-page flex h-16 items-center gap-3 lg:gap-6">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="EaseCart home">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/30">
              <Zap className="h-5 w-5" fill="currentColor" strokeWidth={0} />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              Ease<span className="text-indigo-600">Cart</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main navigation">
            <HeaderLink to="/shop">Shop all</HeaderLink>
            <HeaderLink to="/shop?sort=newest">New arrivals</HeaderLink>
            <HeaderLink to="/shop?max=5000">Under ₹5,000</HeaderLink>
            <HeaderLink to="/shop?category=computing">Computing</HeaderLink>
          </nav>

          <div className="ml-auto hidden w-full max-w-xs md:block lg:max-w-sm">{searchForm}</div>

          <div className="ml-auto flex items-center gap-0.5 md:ml-0 sm:gap-1.5">
            <Link
              to="/wishlist"
              className="relative hidden h-10 w-10 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:grid"
              aria-label={`Favourites${wishlistIds.length ? ` (${wishlistIds.length})` : ''}`}
            >
              <Heart className="h-5 w-5" />
              <CountBadge count={wishlistIds.length} />
            </Link>

            <Link
              to="/cart"
              className="relative grid h-10 w-10 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label={`Cart (${cart.count} item${cart.count === 1 ? '' : 's'})`}
            >
              <ShoppingBag className="h-5 w-5" />
              <CountBadge count={cart.count} />
            </Link>

            {user ? (
              <div className="relative hidden sm:block" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((open) => !open)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  className="flex cursor-pointer items-center gap-2 rounded-xl py-1.5 pr-2 pl-1.5 transition hover:bg-slate-100"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                    {initials(user.name)}
                  </span>
                  <span className="hidden max-w-24 truncate text-sm font-semibold text-slate-800 xl:block">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition ${userMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {userMenuOpen && (
                  <div
                    className="card absolute right-0 mt-2 w-60 p-1.5 shadow-lg shadow-slate-900/10"
                    role="menu"
                    aria-label="Account menu"
                  >
                    <div className="border-b border-slate-100 px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                    <div className="py-1">
                      <MenuLink to="/account" icon={<UserIcon className="h-4 w-4" />}>
                        My account
                      </MenuLink>
                      <MenuLink to="/account/orders" icon={<Package className="h-4 w-4" />}>
                        My orders
                      </MenuLink>
                      <MenuLink to="/wishlist" icon={<Heart className="h-4 w-4" />}>
                        Favourites
                      </MenuLink>
                    </div>
                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-rose-50 hover:text-rose-700"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Link to={`/login${nextSuffix}`} className="btn btn-ghost btn-sm">
                  Log in
                </Link>
                <Link to={`/register${nextSuffix}`} className="btn btn-primary btn-sm">
                  Sign up
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile / tablet menu */}
      {menuOpen && (
        <div className="absolute inset-x-0 top-full max-h-[calc(100vh-4rem)] overflow-y-auto border-b border-slate-200 bg-white shadow-xl shadow-slate-900/10 lg:hidden">
          <div className="container-page space-y-4 py-4">
            {searchForm}

            <nav className="grid gap-0.5" aria-label="Mobile navigation">
              <MobileLink to="/shop">Shop all</MobileLink>
              <MobileLink to="/shop?sort=newest">New arrivals</MobileLink>
              <MobileLink to="/shop?max=5000">Under ₹5,000</MobileLink>
              <MobileLink to="/shop?category=computing">Computing</MobileLink>
              <MobileLink to="/wishlist">
                Favourites{wishlistIds.length > 0 ? ` (${wishlistIds.length})` : ''}
              </MobileLink>
            </nav>

            <div className="border-t border-slate-100 pt-4">
              {user ? (
                <div className="space-y-0.5">
                  <div className="flex items-center gap-3 px-2 pb-3">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                      {initials(user.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>
                  <MobileLink to="/account">My account</MobileLink>
                  <MobileLink to="/account/orders">My orders</MobileLink>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to={`/login${nextSuffix}`} className="btn btn-secondary">
                    Log in
                  </Link>
                  <Link to={`/register${nextSuffix}`} className="btn btn-primary">
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
