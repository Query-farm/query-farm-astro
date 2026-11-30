// og:image:alt / twitter:image:alt text for the shared social cards. Keyed by the
// image path a page passes as `ogImage`, so the alt always follows the picture:
// a page that switches cards picks up the right description without its own prop.
// A page can still pass `ogImageAlt` (per-connector cards do).

export const DEFAULT_OG_IMAGE = '/og-image.jpg';

export const OG_IMAGE_ALTS: Record<string, string> = {
  [DEFAULT_OG_IMAGE]:
    "Query.Farm card: the headline 'Make anything queryable from anywhere.' beside a diagram of apps, services, files and databases wired together through layers of connectors.",
  '/og/orchard.jpg':
    "Orchard card: an illustrated fruit tree whose branches carry data down to crates and a farmhouse, beside the headline 'Query any service, file format or model in SQL.'",
};

/** The alt for `image`: explicit, else a known card, else a generic one naming the page. */
export function ogImageAltFor(image: string, explicit: string | undefined, pageTitle: string): string {
  return explicit ?? OG_IMAGE_ALTS[image] ?? `Query.Farm card for ${pageTitle}`;
}

/** Alt for an Orchard category card (src/pages/og/categories/[category].jpg.ts): the category and the connectors it names. */
export function categoryOgImageAlt(categoryName: string, connectorNames: string[]): string {
  return `${categoryName} connectors card for Orchard${connectorNames.length ? `: ${connectorNames.join(', ')}` : ''}`;
}
