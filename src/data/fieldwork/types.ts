export interface FieldworkLink { label: string; href: string }
export interface FieldworkOption {
  slug: string;
  name: string;
  angle: string;
  audience: string;
  eyebrow: string;
  headline: string[];
  lede: string;
  description: string;
  primary: FieldworkLink;
  secondary: FieldworkLink;
  caption: string;
  theme: 'rust' | 'olive' | 'paper';
  composition: 'split' | 'panorama' | 'editorial';
  order: 'products-first' | 'service-first' | 'engineering-first';
  opening: { title: string; body: string };
  paths: Array<{ kicker: string; title: string; body: string; link: FieldworkLink }>;
  feature: {
    kind: 'orchard' | 'vgi' | 'extensions' | 'platform' | 'hosting';
    eyebrow: string;
    title: string;
    body: string;
    points: string[];
    link: FieldworkLink;
  };
  closing: { title: string; body: string; link: FieldworkLink };
  seoTerms: string[];
  sources: string[];
}
