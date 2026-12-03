import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

// Prepare web-sized versions of the original editorial illustrations.
// Generation prompts and originals live in design/aws-reinvent-2026/.
// The official event logo remains separate and unaltered in the page component.
const slug = 'aws-reinvent-2026-duckdb';
const sources = new URL('../design/aws-reinvent-2026/', import.meta.url);
const output = new URL(`../public/blog/${slug}/`, import.meta.url);
const social = new URL(`../public/media/posts/${slug}/`, import.meta.url);
mkdirSync(output, { recursive: true });
mkdirSync(social, { recursive: true });

for (const name of ['wider-world', 'open-workshop']) {
  await sharp(readFileSync(new URL(`${name}.png`, sources)))
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 88 })
    .toFile(new URL(`${name}.webp`, output).pathname);
}

await sharp(readFileSync(new URL('wider-world.png', sources)))
  .resize(1200, 630, { fit: 'contain', background: '#f7f1df' })
  .png()
  .toFile(new URL('social.png', social).pathname);

writeFileSync(new URL('sources.json', output), JSON.stringify({
  retrieved: '2026-12-03',
  eventLogo: {
    sourcePage: 'https://aws.amazon.com/events/reinvent/',
    asset: 'https://d1.awsstatic.com/onedam/marketing-channels/website/aws/en_US/events/approved/reinvent26/home/2026-aws-reInvent-logo-rgb-white.f8909be2cf0a289db78085fd5bd004dabaa06865.png',
    localFile: 'aws-reinvent-logo.png',
    note: 'Official AWS re:Invent mark, unaltered, reproduced to identify the event in editorial coverage.',
  },
  illustrations: {
    method: 'Built-in image_gen, with a woodcut editorial art direction.',
    originals: 'design/aws-reinvent-2026/',
    prompts: 'design/aws-reinvent-2026/prompts.json',
    files: ['wider-world.webp', 'open-workshop.webp'],
  },
  regenerateWebAssets: 'node scripts/generate-reinvent-2026-blog-images.mjs',
}, null, 2) + '\n');

console.log('Prepared two editorial illustrations and a social sharing image.');
