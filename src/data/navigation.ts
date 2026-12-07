import { platformComponents } from './products';

/** Shared by the site header, mobile drawer, and documentation shell. */
export const primaryNavigation = [
  { name: 'Products', href: '/products/', products: true },
  { name: 'Orchard', href: '/products/orchard/' },
  { name: 'Enterprise', href: '/enterprise/' },
  { name: 'Engineering', href: '/consulting/' },
  { name: 'Blog', href: '/blog/' },
  { name: 'Tutorials', href: '/tutorials/' },
];

export const companyNavigation = [
  { name: 'About', href: '/company/about/' },
  { name: 'Contact', href: '/company/contact/' },
  { name: 'Newsletter', href: '/company/newsletter/' },
];

export const contactNavigation = { name: 'Talk with us', href: '/company/schedule/' };

export function isWithinSection(path: string, href: string): boolean {
  const base = href.replace(/\/$/, '') || '/';
  const current = path.replace(/\/$/, '') || '/';
  return current === base || (base !== '/' && current.startsWith(base + '/'));
}

/** Prefer the most specific destination: Orchard does not also select Products. */
export function activePrimaryHref(path: string): string | undefined {
  const match = primaryNavigation
    .filter(link => isWithinSection(path, link.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.href ?? (platformComponents.some(product => isWithinSection(path, product.href)) ? '/products/' : undefined);
}
