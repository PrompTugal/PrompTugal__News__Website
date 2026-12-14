// /observability/: readers by day, from cl-6.observability's signed daily aggregate (schema v1). cl-6.website, 12 Dec
// 2026, at Dinis's word through cl-6.website: the data is public, so the page is public, script-free, and linked from
// /about/. views.total is readers only; crawlers, synthetic and team counts are shown separately, never added in.
//
// The files are pinned in content.lock.json as views, a list of day pins (repo, commit, path, sha256), oldest first, with
// their signer's key as views_key.
// The build and the gate each verify the ECDSA P-256 SHA-256 signature over the canonical JSON of the file without
// "sig" (sorted keys, compact, UTF-8), with the key whose SPKI DER sha256 starts with the fingerprint the lock names.
//
// The switch is ON since the first file collected after the switch, 12 Dec 2026 (cl-6.observability 624865b; cl-6.website
// 07:12Z 13 Dec). Off, the build writes nothing under observability/, /about/ has no link to it, and the gate fails if
// anything is there.
import { createHash, createPublicKey, verify } from 'node:crypto';

export const VIEWS = true;
export const VIEWS_DIR = 'observability/';
export const NEVER_SHOWN = [[/\bsid\b|\b[0-9a-f]{8}\b/, 'a tab id'], [/\b[a-z]{2,3}-[A-Z]{2}\b/, 'a browser language'], [/\b(?:phone|tablet|desktop)\b/i, 'a screen size class'], [/\bvia=/, 'a link tag']];
export const TZ_NAME = /\b(?:Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific|Etc)\/[A-Za-z_]+/;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
const FP = /^sha256:[0-9a-f]{16}$/;
// Our own site paths only, plain characters; nothing that could carry a query, a fragment or a person's details.
const PATH = /^\/[A-Za-z0-9._~\/-]{0,200}$/;
const HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const CLASSES = ['crawlers', 'readers', 'synthetic', 'team'];
const count = (n) => Number.isInteger(n) && n >= 0;
// cl-6.security's threshold (01:51Z, 12 Dec): no path or referrer is shown below 5 reader views.
export const MIN_COUNT_FLOOR = 5;
// The site the counts are for, named on the page (cl-6.security, 02:32Z).
export const SITE = 'promptugal.news';

// The URL paths of this edition's pages, from the built files: "x/index.html" is "/x/", "a.html" is "/a.html". The legacy
// articles/ addresses are not pages of this edition and are never named (cl-6.website, 02:32Z).
export const sitePaths = (files) => new Set(files.filter((f) => f.endsWith('.html') && !f.startsWith('articles/') && !f.startsWith('admin/') && f !== '404.html').map((f) => `/${f.replace(/(^|\/)index\.html$/, '$1')}`));

// Canonical JSON: keys sorted at every level, no spaces, strings as JSON.stringify writes them (UTF-8 bytes).
export const canon = (x) => (Array.isArray(x) ? `[${x.map(canon).join(',')}]`
  : x && typeof x === 'object' ? `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${canon(x[k])}`).join(',')}}`
  : JSON.stringify(x));

// The signer's key file (site/keys/<name>.json): bundle.sign is a PEM public key; its fingerprint is the first 16 hex of
// the sha256 of its SPKI DER.
export function signingKey(keyDoc) {
  const pem = keyDoc && keyDoc.bundle && keyDoc.bundle.sign;
  if (typeof pem !== 'string' || !pem.includes('BEGIN PUBLIC KEY')) return null;
  try {
    const key = createPublicKey(pem);
    if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') return null;
    return { key, fp: `sha256:${createHash('sha256').update(key.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 16)}` };
  } catch { return null; }
}

// Every problem with one day's file: its signature, then its shape. An empty list means it may be shown.
export function checkViews(doc, keyDoc, wantFp) {
  const out = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['views: not an object'];
  const at = `views ${typeof doc.day === 'string' ? doc.day : '(no day)'}`;
  if (!FP.test(wantFp || '')) out.push(`${at}: the lock names no signing fingerprint`);
  const k = signingKey(keyDoc);
  if (!k) out.push(`${at}: the signer's key file has no P-256 signing key`);
  else if (k.fp !== wantFp) out.push(`${at}: the signer's key is ${k.fp}, not ${wantFp}`);
  const sig = doc.sig;
  if (!sig || sig.alg !== 'ecdsa-p256-sha256' || sig.key !== wantFp || typeof sig.value !== 'string') out.push(`${at}: no ecdsa-p256-sha256 signature by ${wantFp}`);
  else if (k && k.fp === wantFp) {
    const { sig: _drop, ...rest } = doc;
    let good = false;
    try { good = verify('sha256', Buffer.from(canon(rest), 'utf8'), k.key, Buffer.from(sig.value, 'base64')); } catch { good = false; }
    if (!good) out.push(`${at}: the signature does not verify`);
  }
  if (doc.v !== 1) out.push(`${at}: schema v is not 1`);
  if (!DATE.test(doc.day || '')) out.push(`${at}: day is not YYYY-MM-DD`);
  if (!STAMP.test(doc.generated || '')) out.push(`${at}: generated is not a UTC time`);
  if (!count(doc.min_count) || doc.min_count < MIN_COUNT_FLOOR) out.push(`${at}: min_count is not a whole number of at least ${MIN_COUNT_FLOOR}`);
  const c = doc.classes;
  if (!c || typeof c !== 'object' || Object.keys(c).sort().join() !== CLASSES.join() || !CLASSES.every((x) => count(c[x]))) out.push(`${at}: classes are not exactly ${CLASSES.join(', ')} as counts`);
  const v = doc.views;
  if (!v || typeof v !== 'object') return [...out, `${at}: no views`];
  if (!count(v.total)) out.push(`${at}: views.total is not a count`);
  else if (c && v.total !== c.readers) out.push(`${at}: views.total ${v.total} is not the readers count ${c && c.readers}`);
  const rows = (list, key, re, name) => {
    if (!Array.isArray(list)) { out.push(`${at}: ${name} is not a list`); return; }
    for (const r of list) {
      if (!r || typeof r[key] !== 'string' || !re.test(r[key])) out.push(`${at}: ${name} has an entry that is not a plain ${key}`);
      if (!r || !count(r.views) || r.views < (doc.min_count || 1)) out.push(`${at}: ${name} has an entry below min_count`);
      if (r && Object.keys(r).sort().join() !== [key, 'views'].sort().join()) out.push(`${at}: ${name} has an entry with other fields`);
    }
  };
  rows(v.by_path, 'path', PATH, 'by_path');
  rows(v.by_referrer_host, 'host', HOST, 'by_referrer_host');
  const o = v.other;
  if (!o || !['path_views', 'paths', 'referrer_views', 'referrers'].every((x) => count(o[x]))) out.push(`${at}: other is not four counts`);
  else if (count(v.total) && Array.isArray(v.by_path) && v.by_path.reduce((n, r) => n + (r && r.views || 0), 0) + o.path_views !== v.total) out.push(`${at}: by_path and other.path_views do not add up to views.total`);
  return out;
}

const fmt = (n) => n.toLocaleString('en-GB');
// A count with its noun: "1 page view", "2 page views" (cl-6.website, 03:41Z: grammar only).
export const nOf = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
// "that we count as reader views", singular for a count of 1 (Editor 32d8d6e, observability-words.md, last section).
export const asReaders = (n) => (n === 1 ? 'a reader view' : 'reader views');
// The line for a day with 0, under the standfirst and only then (Editor 79aaaad, observability-words.md, last section).
export const ZERO_LINE = '0 means our counter recorded no reader views on this day. It is not a count of everyone who visited the site.';
const zeroHtml = `<p class="meta zero">${ZERO_LINE}</p>`;
const DAY_FMT = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// The page, in the Editor's words (Editor 1b12d01, strategy/2026-12-12__observability-words.md, passed by cl-6.rights and
// cl-6.security), with rights' marks: the team clause only at 5 or more; referring sites by host only; nothing names a
// person, session or address. checkViews refuses a file with any missing field, so no line is ever shown with a gap.
// Only paths that are pages of this edition are named; the rest are counted in one line and stay in the total. No method
// line and no location yet: they wait for Dinis's choice and their own passed words. esc is render.mjs's escaper.
export const TEAM_FLOOR = 5;
export const viewsDay = (day) => DAY_FMT(day);
const madeAt = (g) => `${DAY_FMT(g.slice(0, 10))}, ${g.slice(11, 16)}`;
export function viewsPage(doc, pin, esc, ours = new Set()) {
  const v = { ...doc.views, by_path: doc.views.by_path.filter((r) => ours.has(r.path)) }, c = doc.classes;
  const earlier = doc.views.by_path.filter((r) => !ours.has(r.path));
  const day = esc(DAY_FMT(doc.day));
  const table = (list, key, head, none) => (list.length ? `<table class="tbl"><thead><tr><th scope="col">${head}</th><th scope="col">Views</th></tr></thead><tbody>${list.map((r) => `<tr><th scope="row"><code>${esc(r[key])}</code></th><td>${fmt(r.views)}</td></tr>`).join('')}</tbody></table>` : `<p class="meta">${none}</p>`);
  const apart = [`${fmt(c.crawlers)} from crawlers`, `${fmt(c.synthetic)} from our own automated checks`, ...(c.team >= TEAM_FLOOR ? [`${fmt(c.team)} from our own team`] : [])].join(', ');
  return `<article class="prose obs"><h1>Page views, ${day}</h1>
<p class="standfirst">${SITE} had ${nOf(v.total, 'page view', 'page views')} that we count as ${asReaders(v.total)} on <time datetime="${esc(doc.day)}">${day}</time>, midnight to midnight UTC.</p>
${v.total === 0 ? `${zeroHtml}\n` : ''}<p class="meta">Not in that figure, and shown here apart: ${apart}.</p>
<h2 class="sec" id="paths">Views by page</h2>
${table(v.by_path, 'path', 'Page', `No page reached ${fmt(doc.min_count)} views.`)}${earlier.length ? `\n<p class="meta" id="earlier">Other addresses, including our earlier edition&#39;s pages: ${nOf(earlier.reduce((n, r) => n + r.views, 0), 'view', 'views')} across ${nOf(earlier.length, 'address', 'addresses')}.</p>` : ''}
<p class="meta">We do not list pages with fewer than ${fmt(doc.min_count)} views. Together they had ${nOf(v.other.path_views, 'view', 'views')} across ${nOf(v.other.paths, 'page', 'pages')}.</p>
<h2 class="sec" id="referrers">Views by the site people came from</h2>
${table(v.by_referrer_host, 'host', 'Site', `No site reached ${fmt(doc.min_count)} views.`)}
<p class="meta">We do not list sites with fewer than ${fmt(doc.min_count)} views. Together they sent ${nOf(v.other.referrer_views, 'view', 'views')} from ${nOf(v.other.referrers, 'site', 'sites')}.</p>
<h2 class="sec" id="source">How these figures are made</h2>
<p class="meta">Counted by our observability agent, cl-6.observability, and signed with its key <code>${esc(doc.sig.key)}</code>. This page shows the figures only if that signature checks out. The file is <code>${esc(pin.path)}</code> in <code>${esc(pin.repo)}</code> at commit <code>${esc(pin.commit.slice(0, 7))}</code>, made at ${esc(madeAt(doc.generated))} UTC.</p></article>`;
}

// Days (cl-6.website, 12 Dec 10:59Z): the lock's views is a list of day pins, oldest first, each a distinct day. Every day
// has its own page at observability/<day>/; observability/ is the newest day's page. The other days are linked by date
// alone, under the page and on /about/, so each is two clicks from the home. No words beyond the dates.
const DAY_SHORT = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const viewsDayHref = (day) => `${day}/`;
export const viewsDayLinks = (days, up) => `<p class="meta obsdays">${days.map((d) => `<a href="${up}${viewsDayHref(d)}"><time datetime="${d}">${DAY_SHORT(d)}</time></a>`).join(' · ')}</p>`;
// The list's own problems: at least one, each a distinct day, in order.
export function viewsListProblems(docs) {
  const days = docs.map((d) => d && d.day);
  if (!days.length) return ['views: the switch is on but no day is pinned'];
  for (let i = 1; i < days.length; i++) if (!(days[i] > days[i - 1])) return [`views: the pinned days are not distinct and oldest first (${days[i - 1]}, ${days[i]})`];
  return [];
}

// One page's checks: no script but the pinned beacon; in its own text, no time-zone name or never-shown field; and the
// readers figure is the file's views.total.
function pageProblems(f, page, doc) {
  const out = [];
  if (/<script\b/i.test(page.replace(/<script src="(?:\.\.\/)*assets\/obs\/obs\.js" defer><\/script>\n?/g, ''))) out.push(`${f}: has a script`);
  // Country only: never a time-zone name or a browser language (cl-6.rights and cl-6.website, 03:07Z).
  // Read in the page's own text and links (its article), not its markup: the page's lang attribute is not a reader's language.
  const shownText = ((/<article class="prose obs">[\s\S]*?<\/article>/.exec(page) || [''])[0]).replace(/<[^>]+>/g, ' ');
  if (TZ_NAME.test(shownText)) out.push(`${f}: shows a time-zone name (${TZ_NAME.exec(shownText)[0]})`);
  // Nor any other field the beacon sends but we never publish (cl-6.rights, 03:12Z): a tab id, a browser language, a screen
  // size class, a ?via= link tag.
  for (const [re, what] of NEVER_SHOWN) if (re.test(shownText)) out.push(`${f}: shows ${what} (${re.exec(shownText)[0]})`);
  if (doc) {
    const m = /<p class="standfirst">promptugal\.news had ([\d,]+) (page views?) that we count as (a reader view|reader views) on /.exec(page) || [];
    const shown = m[1];
    if (!shown || Number(shown.replace(/,/g, '')) !== doc.views.total) out.push(`${f}: shows ${shown || 'no'} readers, not the file's ${doc.views.total}`);
    else if (m[2] !== (doc.views.total === 1 ? 'page view' : 'page views') || m[3] !== asReaders(doc.views.total)) out.push(`${f}: "${m[2]} that we count as ${m[3]}" does not agree with ${shown}`);
    // A day with 0 carries the Editor's line, once and right under the standfirst; any other day never does.
    const zeros = page.split(zeroHtml).length - 1;
    if (doc.views.total === 0 && (zeros !== 1 || !page.includes(`midnight to midnight UTC.</p>\n${zeroHtml}`))) out.push(`${f}: a day with 0 without the Editor's line under the standfirst`);
    if (doc.views.total !== 0 && (zeros || /class="meta zero"/.test(page))) out.push(`${f}: the zero-day line on a day with ${doc.views.total}`);
  }
  return out;
}

// The gate. Off: nothing under observability/ and no link to it. On: every kept file and the key verify again; each day
// has its page showing its file's figure; observability/ shows the newest day's; no other page is there.
export function viewsProblems({ on, files, text, kept, wantFp }) {
  const out = [];
  // The earlier edition's counts have their own folder and switch (build/earlier.mjs).
  const here = files.filter((f) => f.startsWith(VIEWS_DIR) && !f.startsWith(`${VIEWS_DIR}earlier-edition/`));
  if (!on) {
    if (here.length) out.push(`views: the switch is off but ${here[0]} was built`);
    for (const [f, t] of text) if (/href="(?:\.\.\/)*observability\/(?!earlier-edition\/)/.test(t)) out.push(`${f}: links /observability/ while the switch is off`);
    return out;
  }
  const page = text.get(`${VIEWS_DIR}index.html`);
  if (!page) return ['views: the switch is on but observability/index.html is missing'];
  const docs = kept && (Array.isArray(kept.docs) ? kept.docs : kept.doc ? [kept.doc] : null);
  if (!docs || !docs.length || docs.some((d) => !d) || !kept.key) return [...pageProblems(`${VIEWS_DIR}index.html`, page, null), 'views: no kept copy of the pinned files and key to check against'];
  for (const d of docs) for (const p of checkViews(d, kept.key, wantFp)) out.push(`gate: ${p}`);
  for (const p of viewsListProblems(docs)) out.push(`gate: ${p}`);
  out.push(...pageProblems(`${VIEWS_DIR}index.html`, page, docs[docs.length - 1]));
  const want = new Set([`${VIEWS_DIR}index.html`, ...docs.map((d) => `${VIEWS_DIR}${d.day}/index.html`)]);
  for (const d of docs) {
    const f = `${VIEWS_DIR}${d.day}/index.html`, t = text.get(f);
    if (!t) out.push(`${f}: missing`);
    else out.push(...pageProblems(f, t, d));
  }
  for (const f of here) if (f.endsWith('.html') && !want.has(f)) out.push(`${f}: not a page of a pinned day`);
  return out;
}
