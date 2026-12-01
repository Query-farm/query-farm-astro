/** Shared by HTML catalog rows and the search index linking to them. */
export const anchorFor = (schema: string, name: string) =>
  `obj-${schema}-${name}`.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
