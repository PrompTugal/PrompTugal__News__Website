// The gate: node build/check.mjs [--out dist]. Run once after the build, the same locally and in CI.
// Fails (exit 1) on: a held story anywhere in the output; a broken internal link; a page without a title; a ready
// story without a References block holding a source link; an outbound link outside a References block; any
// third-party script, style, image or frame; a page more than two clicks from the home; a home over 100 KB;
// key material in the output; a build over two minutes. No dependencies.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mf = join(root, '.build', 'manifest.json');
if (!existsSync(mf)) { console.error('gate: no .build/manifest.json; run node build/build.mjs first'); process.exit(1); }
const m = JSON.parse(readFileSync(mf, 'utf8'));
const outArg = process.argv.indexOf('--out');
const out = resolve(root, outArg > 0 ? process.argv[outArg + 1] : m.out);
const basePath = new URL(m.base).pathname; // e.g. /PrompTugal__News__Website/
const fail = [];

const MAX_MS = 120_000, HOME_MAX = 100 * 1024;
if (!(m.duration_ms <= MAX_MS)) fail.push(`build took ${m.duration_ms} ms, over ${MAX_MS}`);
for (const [k, pin] of Object.entries(m.pins)) if (pin && typeof pin === 'object' && !Array.isArray(pin) && !/^[0-9a-f]{40}$/.test(pin.commit || '')) fail.push(`pin ${k} is not a full commit`);

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const all = walk(out).map((f) => f.slice(out.length + 1).split('\\').join('/'));
const text = new Map(all.map((f) => [f, readFileSync(join(out, f), 'utf8')]));
const htmlFiles = all.filter((f) => f.endsWith('.html'));

// Held stories: no page, no id path, no headline (raw or escaped) anywhere.
const escH = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
for (const h of m.held) {
  if (all.some((f) => f.startsWith(`stories/${h.id}/`))) fail.push(`held story ${h.id} has a page`);
  for (const [f, t] of text) {
    if (t.includes(`stories/${h.id}/`)) fail.push(`${f} links to held story ${h.id}`);
    if (h.headline && (t.includes(h.headline) || t.includes(escH(h.headline)) || t.includes(JSON.stringify(h.headline).slice(1, -1)))) fail.push(`${f} carries the headline of held story ${h.id}`);
  }
}
for (const id of m.ready) if (!text.has(`stories/${id}/index.html`)) fail.push(`ready story ${id} has no page`);

for (const [f, t] of text) if (/PRIVATE KEY|BEGIN OPENSSH|ghp_|github_pat_/.test(t)) fail.push(`${f} carries key or token material`);

// Resolve an href on page f to an output file, or null when it leaves the site.
const target = (f, href, baseHref) => {
  const h = href.split('#')[0].split('?')[0];
  if (!h) return f;
  let p;
  if (baseHref) { const u = new URL(h, new URL(baseHref)); if (u.origin !== new URL(m.base).origin || !u.pathname.startsWith(basePath)) return null; p = u.pathname.slice(basePath.length); }
  else p = posix.normalize(posix.join(posix.dirname(f), h));
  p = p.replace(/^\.\//, '');
  if (p === '.' || p === '') p = 'index.html';
  if (p.startsWith('..')) return undefined;
  if (p.endsWith('/')) p += 'index.html';
  else if (!posix.extname(p)) p += '/index.html';
  return p;
};
const isExternal = (h) => /^[a-z][a-z0-9+.-]*:/i.test(h) || h.startsWith('//');
const links = new Map();
for (const f of htmlFiles) {
  const t = text.get(f);
  if (!/<title>[^<\s][^<]*<\/title>/.test(t)) fail.push(`${f} has no title`);
  if (/<script\b/i.test(t)) fail.push(`${f} has a script`);
  if (/<iframe\b|<embed\b|<object\b/i.test(t)) fail.push(`${f} embeds a third party`);
  for (const [, tag, url] of t.matchAll(/<(img|link|source|video|audio)\b[^>]*?\b(?:src|href)="([^"]*)"/gi)) if (isExternal(url)) fail.push(`${f}: ${tag} loads ${url}`);
  if (/@import|url\(\s*['"]?(https?:)?\/\//i.test(t)) fail.push(`${f}: style loads from another host`);
  const baseHref = (/<base href="([^"]*)"/.exec(t) || [])[1];
  const outside = t.replace(/<section class="references"[\s\S]*?<\/section>/g, '');
  for (const [, h] of outside.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/gi)) {
    const href = h.replace(/&amp;/g, '&');
    if (isExternal(href) && !(baseHref && href.startsWith(m.base))) fail.push(`${f}: outbound link outside References: ${href}`);
  }
  const mine = [];
  for (const [, h] of t.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/gi)) {
    const href = h.replace(/&amp;/g, '&');
    if (isExternal(href) && !(baseHref && href.startsWith(m.base))) continue;
    const p = target(f, href, baseHref);
    if (p === undefined || p === null || !text.has(p)) fail.push(`${f}: broken internal link ${href}`);
    else mine.push(p);
  }
  for (const [, h] of t.matchAll(/<link\b[^>]*?\bhref="([^"]*)"/gi)) { const p = target(f, h, baseHref); if (!isExternal(h) && (p == null || !text.has(p))) fail.push(`${f}: broken link element ${h}`); }
  links.set(f, mine);
}

for (const id of m.ready) {
  const t = text.get(`stories/${id}/index.html`) || '';
  const refs = (/<section class="references"[\s\S]*?<\/section>/.exec(t) || [''])[0];
  if (!/<a\b[^>]*href="https?:\/\//.test(refs)) fail.push(`ready story ${id} has no References link`);
}

// Two clicks from the home at most, for every page but the 404.
const depth = new Map([['index.html', 0]]);
for (let q = ['index.html']; q.length;) {
  const f = q.shift();
  for (const p of links.get(f) || []) if (!depth.has(p)) { depth.set(p, depth.get(f) + 1); q.push(p); }
}
for (const f of htmlFiles) if (f !== '404.html' && !(depth.get(f) <= 2)) fail.push(`${f} is ${depth.has(f) ? depth.get(f) + ' clicks' : 'not reachable'} from the home`);

const home = statSync(join(out, 'index.html')).size;
if (home > HOME_MAX) fail.push(`home is ${home} bytes, over ${HOME_MAX}`);
try { JSON.parse(text.get('feed.json')); } catch { fail.push('feed.json is not JSON'); }

if (fail.length) { console.error(`gate: FAIL (${fail.length})\n  ` + [...new Set(fail)].join('\n  ')); process.exit(1); }
console.log(`gate: OK (${htmlFiles.length} pages, ${m.ready.length} ready, ${m.held.length} held left out, home ${home} bytes, build ${m.duration_ms} ms)`);
