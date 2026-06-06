/**
 * Absolute URL for PHP scripts under /api/ (page_hits, menu_hits, …).
 */
export function getApiPhpUrl(scriptFile: string): string {
  if (typeof window === 'undefined') {
    return `/api/${scriptFile}`;
  }

  // Dev: always use same-origin /api so Vite proxies to XAMPP (see vite.config.ts).
  if (import.meta.env.DEV) {
    return `/api/${scriptFile}`;
  }

  const pageHitsOverride = import.meta.env.VITE_PAGE_HITS_API_URL as string | undefined;
  if (pageHitsOverride && String(pageHitsOverride).trim() !== '') {
    const base = String(pageHitsOverride).trim();
    return base.replace(/[^/]+\.php$/i, scriptFile);
  }

  let pathname = window.location.pathname;

  if (!pathname.endsWith('/')) {
    const lastSeg = pathname.split('/').pop() ?? '';
    if (lastSeg.includes('.')) {
      pathname = pathname.slice(0, pathname.lastIndexOf('/') + 1);
    } else {
      pathname += '/';
    }
  }

  if (/\/dist\/$/.test(pathname)) {
    pathname = pathname.replace(/\/?dist\/$/, '/');
  }

  const rel = `${pathname}api/${scriptFile}`.replace(/\/{2,}/g, '/');
  return `${window.location.origin}${rel}`;
}
