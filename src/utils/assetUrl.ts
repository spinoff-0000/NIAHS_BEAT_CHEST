/**
 * Resolves a public/ asset path against Vite's configured `BASE_URL`
 * so assets load cleanly both locally and on GitHub Pages subpaths.
 */
export function assetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = relativePath.replace(/^\/+/, '');
  return `${cleanBase}${cleanPath}`;
}
