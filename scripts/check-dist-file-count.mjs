#!/usr/bin/env node
// Cloudflare Pages rejects a deployment with more than 20,000 files, even on
// Workers Paid. Fail the build well before that, and say where the files are,
// so a new worker or page family can't quietly break the deploy.
// Usage: node scripts/check-dist-file-count.mjs [distDir]   (env DIST_FILE_LIMIT overrides)
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const PAGES_LIMIT = 20000;
const limit = Number(process.env.DIST_FILE_LIMIT ?? 19000);
const dist = process.argv[2] ?? 'dist';

const byTop = new Map();
let total = 0;
function walk(dir, top) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, top ?? e.name);
    else {
      total++;
      const key = top ?? '(root)';
      byTop.set(key, (byTop.get(key) ?? 0) + 1);
    }
  }
}
walk(dist, null);

// Second-level breakdown for the largest trees, which is where growth shows up.
const largest = [...byTop].sort((a, b) => b[1] - a[1]).slice(0, 8);
const summary = largest.map(([k, n]) => `  ${String(n).padStart(6)}  ${k}/`).join('\n');
if (total > limit) {
  console.error(`dist has ${total} files: over the ${limit} guard (Cloudflare Pages limit ${PAGES_LIMIT}).\nLargest top-level trees:\n${summary}`);
  process.exit(1);
}
console.log(`dist file count ${total} / guard ${limit} (Pages limit ${PAGES_LIMIT})`);
