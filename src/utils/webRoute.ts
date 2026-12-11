import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Checks whether a pathname belongs to the Desktop Web experience (/web/*).
 */
export function isWebRoutePath(pathname: string): boolean {
  return pathname === '/web' || pathname.startsWith('/web/');
}

/**
 * Resolves an internal app path so users browsing inside /web/* stay inside /web/*.
 * External URLs, /web/* paths, and admin/operator standalone routes are preserved as-is.
 */
export function toAppPath(targetPath: string, currentPathname: string): string {
  if (!targetPath) return isWebRoutePath(currentPathname) ? '/web' : '/';
  if (
    targetPath.startsWith('http://') ||
    targetPath.startsWith('https://') ||
    targetPath.startsWith('ketabgap://')
  ) {
    return targetPath;
  }

  if (!isWebRoutePath(currentPathname)) {
    return targetPath;
  }

  if (targetPath === '/web' || targetPath.startsWith('/web/')) {
    return targetPath;
  }

  if (
    targetPath.startsWith('/admin') ||
    targetPath.startsWith('/monetization/operator') ||
    targetPath.startsWith('/monetization/admin')
  ) {
    return targetPath;
  }

  if (targetPath === '/' || targetPath === '/home') {
    return '/web';
  }

  const normalized = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  return `/web${normalized}`;
}

/**
 * React hook returning whether the current route is in /web/* mode
 * and a helper to prefix navigation targets cleanly.
 */
export function useWebRoute() {
  const { pathname } = useLocation();
  const isWebMode = isWebRoutePath(pathname);

  const webPath = useCallback(
    (targetPath: string) => toAppPath(targetPath, pathname),
    [pathname]
  );

  return { isWebMode, webPath };
}
