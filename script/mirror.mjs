// Static, JS-free mirror of an SPA.
// Usage: node mirror.mjs https://totheroot.io/ mirror
// Setup: npm i playwright cheerio && npx playwright install chromium
//   (if browser download is blocked: CHROME=1 node mirror.mjs ... uses installed Chrome)
// Resume: just re-run the same command. Progress is kept in <out>.state.json and
//   failures are logged to <out>.failed.log. FRESH=1 starts over, CONCURRENCY=N sets parallel pages.

import { chromium } from 'playwright';
import * as cheerio from 'cheerio';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const START = new URL(process.argv[2] ?? 'https://totheroot.io/');
const OUT = path.resolve(process.argv[3] ?? 'mirror');
const ORIGIN = START.origin;
const DELAY_MS = 500;
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 4);
// Resume support: state and failure log live NEXT TO the mirror folder (not inside it,
// so they never end up in your published repo). FRESH=1 ignores any saved state.
const STATE_FILE = `${OUT}.state.json`;
const FAILED_LOG = `${OUT}.failed.log`;
const FRESH = !!process.env.FRESH;
const MAX_CONSECUTIVE_FAILS = Number(process.env.MAX_FAILS ?? 5);

const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// URL -> absolute local path (starting with "/") inside the mirror
function localPath(u, isPage = false) {
  const url = new URL(u);
  let p = decodeURIComponent(url.pathname);
  if (isPage) {
    if (!p.endsWith('/') && path.extname(p) !== '.html') p += '/';
    if (p.endsWith('/')) p += 'index.html';
  } else if (p.endsWith('/')) p += 'index';
  if (url.search) {
    const e = path.extname(p);
    p = p.slice(0, p.length - e.length) + '~' + hash(url.search) + e;
  }
  const base = url.origin === ORIGIN ? '' : `_ext/${url.host}`;
  return path.posix.join('/', base, p);
}

const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to) || '.';

async function write(local, data) {
  const file = path.join(OUT, local);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
}

async function fetchAsset(abs) {
  if (saved.has(abs)) return true;
  try {
    const r = await context.request.get(abs);
    if (!r.ok()) return false;
    saved.add(abs);
    await write(localPath(abs), await r.body());
    written.add(abs);
    return true;
  } catch {
    return false;
  }
}

// Rewrite url(...) in CSS text, relative to the file that will contain it
function rewriteCss(css, baseUrl, fromLocal) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, ref) => {
    if (/^(data:|#|about:)/i.test(ref)) return m;
    try {
      const abs = new URL(ref, baseUrl).href;
      return `url(${q}${rel(fromLocal, localPath(abs))}${q})`;
    } catch {
      return m;
    }
  });
}

const saved = new Set();   // asset URLs saved or in flight
const written = new Set(); // asset URLs fully written to disk (persisted)
const seen = new Set();    // every page URL discovered (persisted)
const done = new Set();    // pages fully saved or permanently skipped, e.g. 404 (persisted)
const failed = new Map();  // url -> last error; these are retried on the next run
const queue = [];

if (!FRESH) {
  try {
    const s = JSON.parse(await fs.readFile(STATE_FILE, 'utf8'));
    if (s.origin === ORIGIN) {
      s.seen.forEach((u) => seen.add(u));
      s.done.forEach((u) => done.add(u));
      s.written.forEach((u) => { written.add(u); saved.add(u); });
      for (const u of seen) if (!done.has(u)) queue.push(u);
      console.log(`Resuming: ${done.size} pages done, ${queue.length} to go (${Object.keys(s.failed ?? {}).length} previously failed)`);
    }
  } catch {}
}

let saving = Promise.resolve();
function saveState() {
  saving = saving
    .then(async () => {
      const data = JSON.stringify({
        origin: ORIGIN,
        seen: [...seen],
        done: [...done],
        written: [...written],
        failed: Object.fromEntries(failed),
      });
      await fs.writeFile(STATE_FILE + '.tmp', data);
      await fs.rename(STATE_FILE + '.tmp', STATE_FILE); // atomic: never a half-written state file
    })
    .catch((e) => console.warn('could not save state:', e.message));
  return saving;
}

const logLine = (u, kind, msg) =>
  fs.appendFile(FAILED_LOG, `${new Date().toISOString()}\t${kind}\t${u}\t${String(msg).split('\n')[0]}\n`).catch(() => {});

process.on('SIGINT', async () => {
  console.log('\nInterrupted; saving state. Re-run the same command to resume.');
  await saveState();
  process.exit(130);
});

function enqueue(u) {
  try {
    const url = new URL(u, START);
    if (url.origin !== ORIGIN) return;
    url.hash = '';
    if (/\.(pdf|zip|png|jpe?g|gif|svg|webp|mp4|mp3|xml|json|txt|ico|css|js)$/i.test(url.pathname)) return;
    if (!seen.has(url.href)) {
      seen.add(url.href);
      queue.push(url.href);
    }
  } catch {}
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      let y = 0;
      const t = setInterval(() => {
        window.scrollBy(0, 600);
        y += 600;
        if (y >= document.body.scrollHeight) {
          clearInterval(t);
          window.scrollTo(0, 0);
          resolve();
        }
      }, 150);
    });
  });
}

const browser = await chromium.launch({ channel: process.env.CHROME ? 'chrome' : undefined });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });

// Save assets as the browser loads them
context.on('response', async (r) => {
  try {
    const type = r.request().resourceType();
    if (!['stylesheet', 'image', 'font', 'media'].includes(type) || !r.ok()) return;
    const u = r.url();
    if (u.startsWith('data:') || saved.has(u)) return;
    saved.add(u);
    let body = await r.body();
    const local = localPath(u);
    if (type === 'stylesheet') body = Buffer.from(rewriteCss(body.toString('utf8'), u, local));
    await write(local, body);
    written.add(u);
  } catch {}
});

// Seed from sitemap if present
enqueue(START.href);
try {
  const res = await context.request.get(new URL('/sitemap.xml', ORIGIN).href);
  if (res.ok()) for (const m of (await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)) enqueue(m[1]);
} catch {}

let active = 0;
let aborting = false;
let consecutiveFails = 0;
const retried = new Set();

async function worker() {
  while (!aborting && (queue.length || active)) {
  const u = queue.shift();
  if (!u) { await sleep(200); continue; }
  if (done.has(u)) continue;
  active++;
  const page = await context.newPage();
  try {
    const resp = await page.goto(u, { waitUntil: 'networkidle', timeout: 60000 });
    const status = resp?.status();
    if (!resp || status >= 500 || status === 429) throw new Error(`HTTP ${status ?? 'no response'}`); // transient: retry later
    if (!resp.ok()) {
      // permanent (404, 403, ...): log it, mark done, don't retry
      console.warn('skip', status, u);
      await logLine(u, 'SKIPPED', `HTTP ${status}`);
      done.add(u);
      await saveState();
      continue;
    }
    await autoScroll(page);
    await page.waitForLoadState('networkidle');

    // Freeze lazy/responsive images to the one the browser actually picked
    const issues = await page.evaluate(() => {
      document.querySelectorAll('img').forEach((img) => {
        if (img.currentSrc) img.src = img.currentSrc;
        img.removeAttribute('srcset');
        img.removeAttribute('loading');
      });
      document.querySelectorAll('picture source').forEach((s) => s.remove());

      // Nested <a> (a link inside a link) can exist in a JS-built DOM but not in HTML:
      // the parser splits them on reload and the layout/styles change. Turn the
      // inner link into a <span> with the same attributes; the outer link stays clickable.
      const nested = document.querySelectorAll('a a');
      nested.forEach((inner) => {
        const span = document.createElement('span');
        for (const { name, value } of inner.attributes) if (name !== 'href') span.setAttribute(name, value);
        span.append(...inner.childNodes);
        inner.replaceWith(span);
      });

      // Other structures the HTML parser would also rearrange (report only)
      const other = document.querySelectorAll(
        'button button, p div, p ul, p ol, p table, p h1, p h2, p h3, p h4, form form'
      ).length;
      return { nested: nested.length, other };
    });
    if (issues.nested) console.log(`  flattened ${issues.nested} nested <a> on ${u}`);
    if (issues.other) console.warn(`  WARNING: ${issues.other} elements the HTML parser may rearrange on ${u}`);

    const finalUrl = page.url();
    const html = await page.content();
    const from = localPath(u, true);
    const $ = cheerio.load(html);

    // Remove everything JS-related
    $('script, noscript').remove();
    $('link[rel~="modulepreload"], link[rel~="preload"], link[rel~="prefetch"], link[rel~="preconnect"], link[rel~="dns-prefetch"]').remove();
    $('*').each((_, el) => {
      for (const a of Object.keys(el.attribs || {})) if (/^on/i.test(a)) $(el).removeAttr(a);
    });

    // Discover links + rewrite to relative paths
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (/^(mailto:|tel:|javascript:|#)/i.test(href)) return;
      let abs;
      try { abs = new URL(href, finalUrl); } catch { return; }
      if (abs.origin !== ORIGIN) return;
      const hashPart = abs.hash;
      abs.hash = '';
      enqueue(abs.href);
      const isFile = /\.(pdf|zip|png|jpe?g|gif|svg|webp|mp4|mp3)$/i.test(abs.pathname);
      $(el).attr('href', rel(from, localPath(abs.href, !isFile)) + hashPart);
    });

    const iconUrls = $('link[rel~="icon"], link[rel="apple-touch-icon"]')
      .map((_, el) => { try { return new URL($(el).attr('href'), finalUrl).href; } catch { return null; } })
      .get()
      .filter(Boolean);
    for (const i of iconUrls) await fetchAsset(i);

    if (!$('link[rel~="icon"]').length) {
      const fav = new URL('/favicon.ico', ORIGIN).href;
      if (await fetchAsset(fav)) $('head').append(`<link rel="icon" href="${rel(from, localPath(fav))}">`);
    }

    const assetAttrs = [['img', 'src'], ['source', 'src'], ['video', 'src'], ['video', 'poster'], ['audio', 'src'], ['link[rel~="stylesheet"], link[rel~="icon"], link[rel="apple-touch-icon"]', 'href']];
    for (const [sel, attr] of assetAttrs) {
      $(sel).each((_, el) => {
        const v = $(el).attr(attr);
        if (!v || v.startsWith('data:')) return;
        try {
          const abs = new URL(v, finalUrl).href;
          if (saved.has(abs)) $(el).attr(attr, rel(from, localPath(abs)));
        } catch {}
      });
    }

    $('style').each((_, el) => { $(el).text(rewriteCss($(el).text(), finalUrl, from)); });
    $('[style]').each((_, el) => { $(el).attr('style', rewriteCss($(el).attr('style'), finalUrl, from)); });

    await write(from, $.html());
    console.log('saved', u, '->', from);
    done.add(u);
    failed.delete(u);
    consecutiveFails = 0;
    await saveState();
  } catch (e) {
    const msg = String(e.message).split('\n')[0];
    console.warn('fail', u, msg);
    failed.set(u, msg);
    await logLine(u, 'FAILED', msg);
    if (!retried.has(u)) { retried.add(u); queue.push(u); } // one automatic retry at the end of this run
    if (++consecutiveFails >= MAX_CONSECUTIVE_FAILS) {
      aborting = true; // network is probably down: stop instead of failing every page
      console.error(`\n${consecutiveFails} failures in a row; stopping. Re-run the same command to resume.`);
    }
    await saveState();
  } finally {
    await page.close();
    active--;
    await sleep(DELAY_MS);
  }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));
await saveState();
await browser.close();

const pending = [...seen].filter((u) => !done.has(u)).length;
if (pending) {
  console.log(`Stopped with ${pending} pages left (${failed.size} failed, see ${FAILED_LOG}). Re-run the same command to resume.`);
  process.exitCode = 1;
} else {
  console.log(`Done: ${done.size} pages, ${written.size} assets in ${OUT}`);
}