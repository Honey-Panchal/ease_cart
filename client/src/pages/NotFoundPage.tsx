import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Home, SearchX } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="container-page flex flex-col items-center py-20 text-center sm:py-28">
      <p className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-7xl font-extrabold tracking-tight text-transparent sm:text-8xl">
        404
      </p>
      <div className="mt-4 grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
        <SearchX className="h-7 w-7" />
      </div>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">This page took a wrong turn</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
        The page you're looking for doesn't exist, may have moved, or the product was removed from the store.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn-primary">
          <Home className="h-4 w-4" /> Back to home
        </Link>
        <Link to="/shop" className="btn btn-secondary">
          <Compass className="h-4 w-4" /> Browse the shop <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
