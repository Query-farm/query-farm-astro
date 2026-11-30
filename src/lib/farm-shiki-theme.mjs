// The site's Shiki theme. Shared by astro.config.mjs (Markdown, Expressive Code)
// and components that highlight at build time with astro:components <Code>.

// Shiki theme, retuned for the Strata Sun palette (see DESIGN_BRIEF.md).
// Ground is rock-900 (#1a1512) — the same surface every code block uses.
// The old theme sat on a dark green that no longer exists in the palette,
// and its hues lost separation against warm grounds.
/** @type {import('shiki').ThemeRegistration} */
export const farmTheme = {
  name: 'farm-theme',
  type: 'dark',
  colors: {
    'editor.background': '#1a1512',
    'editor.foreground': '#e9e1d3',
  },
  tokenColors: [
    {
      // #6d6357 measures 3.1:1 on rock-900 — below AA and genuinely hard to
      // read. #8a7f70 is the lightest value that still reads as chrome while
      // clearing 4.5:1, and matches the REPL's dim-text slot so a static code
      // block and a live query result are the same system.
      scope: ['comment', 'punctuation.definition.comment'],
      settings: { foreground: '#8a7f70', fontStyle: 'italic' }
    },
    {
      scope: ['string', 'string.quoted'],
      settings: { foreground: '#9fc48c' }
    },
    {
      scope: ['keyword', 'storage.type', 'storage.modifier'],
      settings: { foreground: '#d9a441', fontStyle: 'bold' }
    },
    {
      scope: ['entity.name.function', 'support.function'],
      settings: { foreground: '#d3a6e0' }
    },
    {
      scope: ['constant.numeric', 'constant.language'],
      settings: { foreground: '#e0a44f' }
    },
    {
      scope: ['variable', 'entity.name'],
      settings: { foreground: '#8fc7d8' }
    },
    {
      scope: ['punctuation'],
      settings: { foreground: '#a2988a' }
    },
    {
      scope: ['constant.other', 'support.type'],
      settings: { foreground: '#f0c877' }
    },
    {
      scope: ['keyword.operator'],
      settings: { foreground: '#e9e1d3' }
    }
  ]
};
