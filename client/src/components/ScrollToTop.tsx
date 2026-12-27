import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Scroll to the top whenever the route path changes (not on query-string updates like filters). */
export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}
