/** VGI reference pages use the public-site grid, with a 220px TOC rail. */

/** The section measure. Matches /vgi and the product pages. */
export const WRAP = 'qf-container';

/**
 * Two columns, not three. The left rail used to carry "In this section" — a
 * second copy of the subnav's own tabs and panels — with the page TOC squeezed
 * into a 200px rail on the right. Every VGI route is reachable from the subnav,
 * so the duplicate list is gone and the rail now carries the TOC, which both
 * removes the duplication and gives the prose the third column's width back.
 *
 * Rail 220px, gap 2.75rem (`lg:gap-11`) — HEAD_CONTAINER's indent must match.
 */
export const GRID =
  'qf-container grid gap-10 py-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-11';

/**
 * Container for `PageHead` on these pages, passed as its `container` override.
 *
 * Indents the hero to the prose column's left edge at `lg`, so the page title
 * sits directly above the text it introduces rather than out over the rail.
 * Below `lg` the rail is hidden and this collapses back to the plain measure.
 *
 * The indent is (rail 220px + gap 2.75rem) and must
 * track `GRID` above.
 */
export const HEAD_CONTAINER =
  'qf-container qf-doc-heading';

/** Sticky "On this page" rail, first column of `GRID`. */
export const TOC_ASIDE =
  'hidden lg:block lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto';
