import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { orchardArt } from '../../../data/orchard-tutorial-art';
import { tutorialCategoryLabel } from '../../../data/tutorial-taxonomy';
import { COLORS, renderToPng, wordmark } from '../../../../scripts/og-images/render.mjs';

export const getStaticPaths: GetStaticPaths = async () => {
  const includeDrafts = import.meta.env.DEV || process.env.INCLUDE_DRAFTS === 'true';
  const tutorials = await getCollection('tutorials');
  return tutorials
    .filter(({ id, data }) => orchardArt.has(id) && (includeDrafts || !data.draft))
    .map(({ id, data }) => ({ params: { slug: id }, props: { title: data.title, category: data.category } }));
};

export const GET: APIRoute = async ({ params, props }) => {
  const { drawing, capturedAt } = orchardArt.get(params.slug!)!;
  // Render embedded SVG labels with the site's bundled fonts on every build host.
  const scene = new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="540" viewBox="0 0 360 180" font-family="Noto Sans" fill="none">${drawing}</svg>`,
    {
      font: { loadSystemFonts: false, fontDirs: ['scripts/og-images/fonts'] },
    },
  )
    .render()
    .asPng();
  const png = await renderToPng({
    type: 'div',
    props: {
      style: {
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        padding: '52px 60px',
        background: COLORS.soilPaper,
        color: COLORS.soil900,
        fontFamily: 'Noto Sans',
        justifyContent: 'space-between',
      },
      children: [
        wordmark(),
        {
          type: 'div',
          props: {
            style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    width: 504,
                    fontFamily: 'Petrona',
                    fontWeight: 600,
                    fontSize: 54,
                    lineHeight: 1.08,
                    letterSpacing: '-1.3px',
                  },
                  children: props.title,
                },
              },
              {
                type: 'div',
                props: {
                  style: { display: 'flex', background: '#eee7d7', padding: '34px 12px', borderRadius: 28 },
                  children: {
                    type: 'img',
                    props: { width: 530, height: 265, src: 'data:image/png;base64,' + scene.toString('base64') },
                  },
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: { display: 'flex', color: '#45632f', fontSize: 24, fontWeight: 600 },
            children:
              'Orchard tutorials   /   ' +
              tutorialCategoryLabel(props.category) +
              (capturedAt ? '' : '   /   Example data'),
          },
        },
      ],
    },
  });
  const jpg = await sharp(png).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
