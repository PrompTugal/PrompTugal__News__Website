// /observability/earlier-edition/: page views on the earlier edition, 6 November to 4 December 2026, one page per day, from
// cl-6.observability's signed daily files (schema v1, Observability ff2c5c5). cl-6.website, 12 Dec 2026, at Dinis's word
// through cl-6.website (03:17Z and 03:20Z): its own switch, separate from VIEWS; allowed by cl-6.security.
//
// Each file is pinned in content.lock.json under earlier (repo, commit, path, sha256, one per day), with its signer's key
// as earlier_key. The build and the gate each verify every signature (views.mjs checkViews).
//
// Words: the Editor's, passed by cl-6.rights and cl-6.security (Editor a25eee3, method line 181be2c,
// strategy/2026-12-12__observability-words.md). Rows are first sections only, without slashes; the root is "home page";
// no page address is shown. Nothing about location and no time-zone name; never "consent", "agreed" or "opted in" for
// that period (the old counter did not ask).
import { checkViews, viewsDay, TZ_NAME, NEVER_SHOWN, nOf, asReaders } from './views.mjs';

export const EARLIER = true;
export const EARLIER_DIR = 'observability/earlier-edition/';
export const EARLIER_FIRST = '2026-11-06', EARLIER_LAST = '2026-12-04';
export const EARLIER_HEADING = 'Earlier edition, 6 November to 4 December 2026';
export const EARLIER_METHOD = "These figures come from our earlier edition's counter. It counted page views, how long each page was open and how far it was scrolled, the site a reader came from (by name only) and a screen-size class. It did this automatically and did not ask readers first. It did not count browsers with Do Not Track or Global Privacy Control switched on, and readers could pause it on their device. Until 19 November, to find each visit's town, the reader's browser asked outside services (ipapi.co, then ipwho.is), which saw the reader's IP address. From the afternoon of 6 November the footer note said so; before that it did not. The counter kept the country, region, city and the town's position to about 10 km, but not the IP address. From 19 November it kept only a country, taken from the browser's time zone, with no outside lookup. It also kept, privately and not in anything published, the browser's language and time zone. It set no cookie; it kept a pause setting on the device until the reader resumed and, until the tab closed, a random tab id, the link's tag if it had one, and, until 19 November, the place it had looked up. We do not show location here.";
export const EARLIER_NEW_SITE = 'Figures for the current site will appear here once we start collecting them.';
// A section label: the root, or one plain lower-case segment. Anything else (a file at the root, odd characters) is not
// named and is counted in the other-addresses line instead. FOLD: probe-like sections, never named either (cl-6.website, 03:27Z).
const LABEL = /^[a-z0-9][a-z0-9-]{0,40}$/;
export const FOLD = new Set(['admin', 'login', 'account']);
const WORDS_NEVER = /\b(?:consent\w*|agreed|opted[ -]in)\b/i;

const fmt = (n) => n.toLocaleString('en-GB');

// One day's rows: views by first section, from the listed paths; the rest (paths below min_count, and any path whose section
// is not a plain label or is folded) in one count.
export function sections(doc) {
  const m = new Map();
  let otherViews = doc.views.other.path_views, otherPaths = doc.views.other.paths;
  for (const r of doc.views.by_path) {
    const seg = r.path === '/' ? '' : r.path.split('/')[1];
    if (r.path !== '/' && (!LABEL.test(seg) || FOLD.has(seg))) { otherViews += r.views; otherPaths += 1; continue; }
    const label = r.path === '/' ? 'home page' : seg;
    m.set(label, (m.get(label) || 0) + r.views);
  }
  const rows = [...m].map(([label, views]) => ({ label, views })).sort((a, b) => b.views - a.views || a.label.localeCompare(b.label));
  return { rows, otherViews, otherPaths };
}

export const dayHref = (day) => `${day}/`;
// The days by date alone (6 Nov ... 4 Dec), for /about/: no words beyond the dates.
const SHORT = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const earlierDayLinks = (up) => `<p class="meta obsdays">${earlierDays().map((d) => `<a href="${up}${dayHref(d)}"><time datetime="${d}">${SHORT(d)}</time></a>`).join(' · ')}</p>`;

export function earlierIndex(docs, esc) {
  const total = docs.reduce((n, d) => n + d.views.total, 0);
  return `<article class="prose obs"><h1>${esc(EARLIER_HEADING)}</h1>
<p class="standfirst">Page views on our earlier edition, day by day: ${nOf(total, 'view', 'views')} that we count as ${asReaders(total)} over ${nOf(docs.length, 'day', 'days')}.</p>
<table class="tbl"><thead><tr><th scope="col">Day</th><th scope="col">Views</th></tr></thead><tbody>${docs.map((d) => `<tr><th scope="row"><a href="${dayHref(d.day)}"><time datetime="${esc(d.day)}">${esc(viewsDay(d.day))}</time></a></th><td>${fmt(d.views.total)}</td></tr>`).join('')}</tbody></table>
<h2 class="sec" id="source">How these figures are made</h2>
<p class="meta">${esc(EARLIER_METHOD)}</p>
<p class="meta">${esc(EARLIER_NEW_SITE)}</p></article>`;
}

const madeAt = (g) => `${viewsDay(g.slice(0, 10))}, ${g.slice(11, 16)}`;
export function earlierDay(doc, pin, esc) {
  const day = esc(viewsDay(doc.day));
  const { rows, otherViews, otherPaths } = sections(doc);
  const table = rows.length
    ? `<table class="tbl"><thead><tr><th scope="col">Section</th><th scope="col">Views</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th><td>${fmt(r.views)}</td></tr>`).join('')}</tbody></table>`
    : `<p class="meta">No section reached ${fmt(doc.min_count)} views.</p>`;
  return `<article class="prose obs"><h1>Earlier edition, ${day}</h1>
<p class="standfirst">Our earlier edition had ${nOf(doc.views.total, 'page view', 'page views')} that we count as ${asReaders(doc.views.total)} on <time datetime="${esc(doc.day)}">${day}</time>, midnight to midnight UTC.</p>
${table}${otherViews ? `\n<p class="meta" id="other">Other addresses, including our earlier edition&#39;s pages: ${nOf(otherViews, 'view', 'views')} across ${nOf(otherPaths, 'address', 'addresses')}.</p>` : ''}
<h2 class="sec" id="source">How these figures are made</h2>
<p class="meta">Counted by our observability agent, cl-6.observability, and signed with its key <code>${esc(doc.sig.key)}</code>. This page shows the figures only if that signature checks out. The file is <code>${esc(pin.path)}</code> in <code>${esc(pin.repo)}</code> at commit <code>${esc(pin.commit.slice(0, 7))}</code>, made at ${esc(madeAt(doc.generated))} UTC.</p>
<p class="meta"><a href="../">${esc(EARLIER_HEADING)}</a></p></article>`;
}

// Every day from the first to the last, once each, in order.
export function earlierDays() {
  const out = [];
  for (let t = Date.parse(`${EARLIER_FIRST}T00:00:00Z`); t <= Date.parse(`${EARLIER_LAST}T00:00:00Z`); t += 864e5) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

// The build's check of the pins and files before anything is written.
export function earlierFileProblems(docs, keyDoc, wantFp) {
  const out = [];
  const want = earlierDays();
  if (docs.length !== want.length || docs.some((d, i) => !d || d.day !== want[i])) out.push(`earlier: the files are not exactly one per day from ${EARLIER_FIRST} to ${EARLIER_LAST}`);
  for (const d of docs) for (const p of checkViews(d, keyDoc, wantFp)) out.push(`earlier: ${p}`);
  return out;
}

const BEACON = /<script src="(?:\.\.\/)*assets\/obs\/obs\.js" defer><\/script>\n?/g;
const articleText = (page) => ((/<article class="prose obs">[\s\S]*?<\/article>/.exec(page) || [''])[0]).replace(/<[^>]+>/g, ' ');

// The gate. Off: nothing under the folder and no link to it. On: every kept file verifies again; the index and each day
// page show the files' figures; no page address, time-zone name, never-shown field or consent word appears.
export function earlierProblems({ on, files, text, kept, wantFp }) {
  const out = [];
  const here = files.filter((f) => f.startsWith(EARLIER_DIR));
  if (!on) {
    if (here.length) out.push(`earlier: the switch is off but ${here[0]} was built`);
    for (const [f, t] of text) if (/href="(?:\.\.\/)*observability\/earlier-edition\//.test(t)) out.push(`${f}: links /observability/earlier-edition/ while the switch is off`);
    return out;
  }
  if (!kept || !kept.key || !Array.isArray(kept.docs)) return ['earlier: no kept copy of the pinned files and key to check against'];
  for (const p of earlierFileProblems(kept.docs, kept.key, wantFp)) out.push(`gate: ${p}`);
  const want = [`${EARLIER_DIR}index.html`, ...kept.docs.map((d) => `${EARLIER_DIR}${d.day}/index.html`)];
  for (const f of here) if (f.endsWith('.html') && !want.includes(f)) out.push(`${f}: not a page of the earlier-edition counts`);
  const oldPaths = new Set(kept.docs.flatMap((d) => d.views.by_path.map((r) => r.path)).filter((p) => p !== '/'));
  for (const f of want) {
    const page = text.get(f);
    if (!page) { out.push(`${f}: missing`); continue; }
    if (/<script\b/i.test(page.replace(BEACON, ''))) out.push(`${f}: has a script`);
    const shown = articleText(page);
    if (WORDS_NEVER.test(shown)) out.push(`${f}: says "${WORDS_NEVER.exec(shown)[0]}" of a counter that never asked`);
    if (TZ_NAME.test(shown)) out.push(`${f}: shows a time-zone name (${TZ_NAME.exec(shown)[0]})`);
    for (const [re, what] of NEVER_SHOWN) if (re.test(shown)) out.push(`${f}: shows ${what} (${re.exec(shown)[0]})`);
    for (const p of oldPaths) if (shown.includes(p)) out.push(`${f}: names the old address ${p}`);
    for (const [, cell] of page.matchAll(/<tr><th scope="row">([^<]*)<\/th>/g)) if (cell.includes('/') || /\s/.test(cell.trim()) && cell !== 'home page') out.push(`${f}: a section row that is not one plain section (${cell})`);
  }
  const index = text.get(`${EARLIER_DIR}index.html`) || '';
  const total = kept.docs.reduce((n, d) => n + d.views.total, 0);
  if (!index.includes(`day by day: ${nOf(total, 'view', 'views')} that we count as ${asReaders(total)} over ${nOf(kept.docs.length, 'day', 'days')}.`)) out.push(`${EARLIER_DIR}index.html: does not show the files' ${fmt(total)} views over ${kept.docs.length} days`);
  for (const d of kept.docs) {
    const page = text.get(`${EARLIER_DIR}${d.day}/index.html`) || '';
    const n = (/<p class="standfirst">Our earlier edition had ([\d,]+) page views? /.exec(page) || [])[1];
    if (!n || Number(n.replace(/,/g, '')) !== d.views.total) out.push(`${EARLIER_DIR}${d.day}/index.html: shows ${n || 'no'} views, not the file's ${d.views.total}`);
    const { rows, otherViews } = sections(d);
    const sum = [...page.matchAll(/<tr><th scope="row">[^<]*<\/th><td>([\d,]+)<\/td><\/tr>/g)].reduce((a, [, v]) => a + Number(v.replace(/,/g, '')), 0);
    const other = Number((/Other addresses, including our earlier edition&#39;s pages: ([\d,]+) views? /.exec(page) || [0, '0'])[1].replace(/,/g, ''));
    if (sum + other !== d.views.total || sum !== rows.reduce((a, r) => a + r.views, 0) || other !== otherViews) out.push(`${EARLIER_DIR}${d.day}/index.html: its rows and other line do not add up to the file's ${d.views.total}`);
  }
  return out;
}
