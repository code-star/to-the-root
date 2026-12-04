// Post-processes the static mirror in place: removes UI that needs the original JS app,
// fixes malformed links and injects mirror-overrides.css. Safe to run repeatedly.
// Usage: node run.mjs [--dry-run] [--only=remove-auth,unlink-tags] [--root=../..]
import * as cheerio from 'cheerio';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import transforms from './transforms/index.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }),
);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(args.root ?? path.join(here, '../..'));
const DRY = !!args['dry-run'];
const only = args.only ? new Set(String(args.only).split(',')) : null;
const SKIP_DIRS = new Set(['.git', '_ext', '_nuxt', 'script', 'node_modules']);

const unknown = only && [...only].filter((n) => !transforms.some((t) => t.name === n));
if (unknown?.length) {
  console.error(`Unknown transform(s): ${unknown.join(', ')}. Available: ${transforms.map((t) => t.name).join(', ')}`);
  process.exit(1);
}
const active = transforms.filter((t) => !only || only.has(t.name));

async function* walk(dir) {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name.endsWith('.html')) yield p;
  }
}

const totals = Object.fromEntries(active.map((t) => [t.name, 0]));
let files = 0;
let changedFiles = 0;

for await (const file of walk(ROOT)) {
  files++;
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const ctx = { rel, section: rel.includes('/') ? rel.split('/')[0] : '' };
  const src = await fs.readFile(file, 'utf8');
  const $ = cheerio.load(src);
  for (const t of active) totals[t.name] += t.run($, ctx) || 0;
  const out = $.html();
  if (out !== src) {
    changedFiles++;
    if (!DRY) await fs.writeFile(file, out);
  }
}

console.log(`${DRY ? '[dry-run] ' : ''}${changedFiles}/${files} files changed in ${ROOT}`);
for (const [name, n] of Object.entries(totals)) console.log(`  ${name.padEnd(22)} ${n}`);
