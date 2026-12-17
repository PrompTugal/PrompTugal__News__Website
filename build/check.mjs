// The gate: node build/check.mjs [--out dist]. Run once after the build, the same locally and in CI.
// Fails (exit 1) on: a reference without both dates, a link in a body, a facts_only, open_data or our_record reference
// with text beyond its name, link and dates, a reference use the site does not know, any quote;
// a content read not at a full 40-hex commit with the sha256 cl-6.security passed; a held story anywhere in the output; a broken internal link; a page without a title; a ready
// story without a References block holding a source link; an outbound link outside a References block; any
// third-party script, style, image or frame (save the showreel's one pinned tap handler on the home); a page without
// a Content-Security-Policy; a page more than two clicks from the home; a home over 100 KB; key material in the
// output; a build over two minutes. No dependencies.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { DATA_REPO, DATA_PINS, shapeDiffers } from './data.mjs';
import { KEYS_LIST, readEntry, checkList, keyList, lockHistoryProblems } from './keys.mjs';
import { OBS_READER_EN, OBS_READER_PT } from './render.mjs';
import { esc, homeProblems, EXPLORE, EXPLORE_DATA, EXPLORE_HELD, chipFor, chipHtml, feedMeta, HOME_OUTBOUND, CONTACT_EMAIL, FEEDS, V3, STRATEGY_URL, JOURNALISTS_URL } from './render.mjs';
import { BASE_TERMS, LAGOS_PAGE, cardFileAt, staleness, eventsStaleProblems, lagosStaleAt, CARD_ALWAYS } from './data.mjs';
import { ADMIN, adminProblems, DESIGN_PROMPT, promptProblems, ADMIN_INDEX, ADMIN_INDEX_PAGE, ADMIN_INDEX_LINKS, adminIndexProblems } from './admin.mjs';
import { VIEWS, viewsProblems } from './views.mjs';
import { authorProblems, authorPieces } from './authors.mjs';
import { bylineHtml, authorPage, whoWrites, NEVER_TEXT, NEVER_LINE, neverNoteProblems } from './render.mjs';
import { editorSignOff } from './content.mjs';
import { claimsProblems, claimsPageProblems, MARKER_RE } from './claims.mjs';
import { EARLIER, earlierProblems } from './earlier.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// The licence chips allowed on the home (designer fcccfbd, part 2), rebuilt here from the pinned bytes: each data card
// and each own-count card carries exactly its chip, and these chips are the only links in <p class="lic">.
const HOME_CHIPS = /<p class="lic"><a class="chip (?:ours|other|facts)" rel="(?:license noopener|noopener)" href="[^"]*">[^<]*<\/a><\/p>/g;
const mf = join(root, '.build', 'manifest.json');
if (!existsSync(mf)) { console.error('gate: no .build/manifest.json; run node build/build.mjs first'); process.exit(1); }
const m = JSON.parse(readFileSync(mf, 'utf8'));
const outArg = process.argv.indexOf('--out');
const out = resolve(root, outArg > 0 ? process.argv[outArg + 1] : m.out);
const basePath = new URL(m.base).pathname; // e.g. /PrompTugal__News__Website/
const fail = [];

const MAX_MS = 120_000, HOME_MAX = 100 * 1024;
// The one exception to "no script, no third party": the showreel on the home (Dinis, via cl-6.homepage, 3 Dec).
// Exactly this inline script (by sha256), exactly this frame origin, exactly this outbound link, on index.html only.
const OBS_JS_SHA256 = '7c105b5a9d6643346a9f07ca6a8f8a34d0c4001fc5402d38f563bd89fd0c302a';   // build/assets/obs/obs.js, byte for byte (cl-6.observability, 12 Dec 2026)
const OBS_JSON_SHA256 = 'b149e12f313519c51b28c5c6c32c52067f0bab15b4b75683517515d19799f3fb';   // build/assets/obs/obs.json: the vault host, vault id and recipient key; no lookup host (cl-6.security, 12 Dec 2026)
const OBS_TAG = /<script src="(?:\.\/|(?:\.\.\/)*)assets\/obs\/obs\.js" defer><\/script>\n?/g;
const SHOWREEL_SCRIPT_SHA256 = 'f3ef3d336f8f058f778832b0cc1e6e33ec730bf07f01a722da5aaff1bf7f9da6';
const SHOWREEL_FRAME = 'https://www.youtube-nocookie.com/embed/7il8pK2gzaw?rel=0';
const SHOWREEL_LINK = 'https://www.youtube.com/watch?v=7il8pK2gzaw';
// The other: the reader's issue tracker, on /about/reader/ only (P62; repository public with issues on, per cl-6.reader).
const READER_LINK = 'https://github.com/PrompTugal/PrompTugal__Agent__Reader/issues';
// And cl-6.data's source map, on /sources/ only, exactly once (Dinis via cl-6.website, 4 Dec 2026; security cleared 15:44Z).
const DATA_SOURCE_MAP = 'https://data.promptugal.news/sources/map/';
// First-party links (cl-6.decisions, home v2 record r3, on cl-6.security's conditions of 4 Dec 2026 21:46Z): an https
// link to exactly one of these four hosts is allowed anywhere, parsed with URL (no endsWith or substring test), with
// no user, password or port, and no tracking parameter. Every other host keeps the rules below.
const FIRST_PARTY = new Set(['data.promptugal.news', 'weather.promptugal.news', 'videos.promptugal.news', 'civic.promptugal.news']);
const TRACKING = /^(utm_.*|via|ref|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|_ga|igshid|yclid|source)$/i;
const firstParty = (href) => {
  let u; try { u = new URL(href); } catch { return null; }
  if (!FIRST_PARTY.has(u.hostname)) return null;
  const why = [];
  if (u.protocol !== 'https:') why.push('not https');
  if (u.username || u.password) why.push('carries a user or password');
  if (u.port) why.push('names a port');
  for (const k of u.searchParams.keys()) if (TRACKING.test(k)) why.push(`tracking parameter ${k}`);
  return why;
};
// The PrompTugal.news sites bar (Dinis, 3 Dec 2026 12:16Z, via cl-6.homepage and cl-6.website): exactly one
// <nav class="ptsb"> on every page, whose outbound links are exactly these four, in this order; allowed nowhere else.
const SITES_LINKS = ['https://data.promptugal.news/', 'https://weather.promptugal.news/', 'https://videos.promptugal.news/', 'https://civic.promptugal.news/'];
const SITES_BAR = /<nav class="ptsb"[^>]*>[\s\S]*?<\/nav>/g;
if (!(m.duration_ms <= MAX_MS)) fail.push(`build took ${m.duration_ms} ms, over ${MAX_MS}`);
// Content: every pin, and every read the build made, is at a full 40-hex commit with the sha256 cl-6.security passed.
const HEX40 = /^[0-9a-f]{40}$/, HEX64 = /^[0-9a-f]{64}$/;
for (const [k, pin] of Object.entries(m.pins)) {
  if (!pin || typeof pin !== 'object' || Array.isArray(pin)) continue;
  // /admin/ holds a list of decision record pins (and, later, the vault pin), each checked like any pin.
  if (k === 'admin') { for (const [i, p] of (Array.isArray(pin.decisions) ? pin.decisions : []).entries()) { if (!HEX40.test(p.commit || '')) fail.push(`pin admin.decisions[${i}] is not a full 40-hex commit`); if (!HEX64.test(p.sha256 || '')) fail.push(`pin admin.decisions[${i}] has no passed sha256`); } continue; }
  if (!HEX40.test(pin.commit || '')) fail.push(`pin ${k} is not a full 40-hex commit`);
  if (!HEX64.test(pin.sha256 || '')) fail.push(`pin ${k} has no passed sha256`);
}
const KEY_SOURCES = new Set(KEYS_LIST && Array.isArray(m.pins.keys) ? m.pins.keys.flatMap((h) => ['site/keys', 'site/keys/superseded'].map((d) => `https://github.com/${h.repo}/tree/${h.commit}/${d}`)) : []);
if (!Array.isArray(m.reads) || !m.reads.length) fail.push('the manifest lists no content reads');
for (const r of m.reads || []) {
  if (!HEX40.test(r.commit || '')) fail.push(`content read ${r.path} is not at a full 40-hex commit`);
  if (!HEX64.test(r.passed_sha256 || '') || r.sha256 !== r.passed_sha256) fail.push(`content read ${r.path} at ${String(r.commit).slice(0, 7)} is not the sha256 security passed`);
  const keyPin = KEYS_LIST && Array.isArray(m.pins.keys) && m.pins.keys.some((h) => h.repo === r.repo && h.commit === r.commit && (h.files || []).some((f) => f.path === r.path));
  const adminPin = ADMIN && m.pins.admin && Array.isArray(m.pins.admin.decisions) && m.pins.admin.decisions.some((p) => p.repo === r.repo && p.commit === r.commit && p.path === r.path);
  const earlierPin = EARLIER && Array.isArray(m.pins.earlier) && m.pins.earlier.some((p) => p.repo === r.repo && p.commit === r.commit && p.path === r.path);
  const viewsPin = VIEWS && Array.isArray(m.pins.views) && m.pins.views.some((p) => p.repo === r.repo && p.commit === r.commit && p.path === r.path);
  if (!keyPin && !adminPin && !earlierPin && !viewsPin && !Object.values(m.pins).some((p) => p && p.repo === r.repo && p.commit === r.commit && p.path === r.path)) fail.push(`content read ${r.path} is not in content.lock.json`);
}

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
// Independently of the build's split (cl-6.website, 12 Dec): every story in the pinned articles.json without publish ===
// true must be held, never ready, so a story marked ready with publish false can never reach a page, feed or count.
{
  const sp = m.pins.stories, sf = sp && join(root, '.build', 'content', `${sp.sha256}.json`);
  if (sp && sp.shape === 'articles' && existsSync(sf)) {
    const arts = JSON.parse(readFileSync(sf, 'utf8')).articles || [];
    for (const a of arts) if (a.publish !== true) {
      if (m.ready.includes(a.id)) fail.push(`story ${a.id} has publish ${JSON.stringify(a.publish)} but is ready`);
      if (!m.held.some((h) => h.id === a.id)) fail.push(`story ${a.id} has publish ${JSON.stringify(a.publish)} but is not held`);
    }
    // charge "never" (cl-6.rights 90240c9, 0e1a00a): every ready story the Editor marks never-charged carries the flag.
    for (const a of arts) if (a.publish === true && a.charge === 'never' && !/<article class="story"[^>]*data-charge="never"/.test(text.get(`stories/${a.id}/index.html`) || '')) fail.push(`story ${a.id} has charge never but its page lacks the flag`);
    // beta (the Editor, 12 Dec): a ready story's page carries the Beta tag exactly when its record says beta: true, and its
    // beta line is the record's beta_note, escaped, or absent. No page shows the tag when no ready story is beta.
    for (const a of arts) if (a.publish === true) {
      const pg = text.get(`stories/${a.id}/index.html`) || '';
      if (pg.includes('<span class="beta">Beta</span>') !== (a.beta === true)) fail.push(`story ${a.id}: the Beta tag does not follow its record (beta ${JSON.stringify(a.beta)})`);
      const line = (/<p class="betanote">([^<]*)<\/p>/.exec(pg) || [])[1];
      const want = a.beta === true && typeof a.beta_note === 'string' && a.beta_note.trim() ? escH(a.beta_note) : undefined;
      if (line !== want) fail.push(`story ${a.id}: the beta line is not the record's beta_note`);
    }
    // And on every card (cl-6.security's nit, 02:36Z): a card's kicker carries the tag exactly when its story is beta, and
    // no tag stands anywhere but on a card or a beta story's own page.
    const betaIds = new Set(arts.filter((a) => a.publish === true && a.beta === true).map((a) => a.id));
    const CARD = /<(?:p class="meta kick"|span class="where")>[^<]*( <span class="beta">Beta<\/span>)?<\/(?:p|span)>( <span class="beta">Beta<\/span>)?\s*<h[234]><a href="(?:\.\.\/)*stories\/([a-z0-9-]+)\/"/g;
    for (const [f, t] of text) if (f.endsWith('.html')) {
      let onCards = 0;
      for (const [, in1, in2, id] of t.matchAll(CARD)) {
        const tagged = !!(in1 || in2);
        if (tagged) onCards++;
        if (tagged !== betaIds.has(id)) fail.push(`${f}: the card for ${id} ${tagged ? 'carries' : 'lacks'} the Beta tag against its record`);
      }
      const own = f.startsWith('stories/') && betaIds.has(f.split('/')[1]) ? 1 : 0;
      const all = t.split('<span class="beta">Beta</span>').length - 1;
      if (all !== onCards + own) fail.push(`${f}: a Beta tag that is not on a card or a beta story's own page`);
      if (t.includes('<p class="betanote">') && !own) fail.push(`${f}: a beta line off a beta story's own page`);
    }
    if (!arts.some((a) => a.publish === true && a.beta === true)) for (const [f, t] of text) if (t.includes('<span class="beta">Beta</span>') || t.includes('<p class="betanote">')) fail.push(`${f}: a Beta tag or line with no ready beta story`);
    // Bylines and author pages (Editor, 12 Dec 09:24Z; cl-6.website 09:21Z): a ready story's byline line is built from its
    // record only, exactly once, and no other story shows one; /authors/<id>/ exists exactly for an author with a ready
    // piece, and is exactly the name, role, the record's line and that author's pieces. No empty author page, no index.
    {
      const ap = m.pins.authors, af = ap && join(root, '.build', 'content', `${ap.sha256}.json`);
      const authors = ap && existsSync(af) ? (JSON.parse(readFileSync(af, 'utf8')).authors || []) : [];
      if (ap && !existsSync(af)) fail.push('no kept copy of the pinned authors.json');
      for (const p of authorProblems(authors)) fail.push(`authors.json: ${p}`);
      const pub = arts.filter((a) => a.publish === true).map((a) => ({ ...a, date: a.latest_source_date }));
      for (const a of pub) {
        const pg = text.get(`stories/${a.id}/index.html`) || '';
        const n = pg.split('<p class="by">').length - 1;
        if (Array.isArray(a.byline) && a.byline.length) {
          for (const b of a.byline) if (!authors.some((x) => x.author_id === b.author_id)) fail.push(`story ${a.id}: byline author ${b.author_id} has no entry in authors.json`);
          if (n !== 1 || !pg.includes(bylineHtml(a.byline, '../../'))) fail.push(`story ${a.id}: the byline line is not its record's, once`);
        } else if (n) fail.push(`story ${a.id}: a byline line without a byline in its record`);
      }
      const want = new Map(authors.map((x) => [x.author_id, authorPieces(x.author_id, pub)]).filter(([, l]) => l.length));
      for (const f of htmlFiles) if (f.startsWith('authors/')) {
        const id = (/^authors\/([a-z0-9-]+)\/index\.html$/.exec(f) || [])[1];
        if (!id || !want.has(id)) { fail.push(`${f}: not the page of an author with a published piece`); continue; }
        const t = text.get(f);
        if (!t.includes(authorPage(authors.find((x) => x.author_id === id), want.get(id)))) fail.push(`${f}: not exactly the author's name, role, line and published pieces`);
        if (/<img\b|mailto:|tel:/i.test(t.replace(/<footer[\s\S]*<\/footer>/, ''))) fail.push(`${f}: an image or contact on an author page`);
      }
      for (const id of want.keys()) if (!text.has(`authors/${id}/index.html`)) fail.push(`author ${id} has a published piece but no page`);
      const who = whoWrites(authors.filter((x) => want.has(x.author_id)), '../');
      const ab = text.get('about/index.html') || '';
      if (who ? !ab.includes(who) : ab.includes('Who writes here')) fail.push('about/index.html: "Who writes here" is not exactly the authors with pages');
      for (const [f, t] of text) if (f !== 'about/index.html' && f.endsWith('.html') && /<section class="who">/.test(t)) fail.push(`${f}: a "Who writes here" section off /about/`);
    }
    if (m.ready.length !== arts.filter((a) => a.publish === true).length) fail.push(`ready count ${m.ready.length} is not the ${arts.filter((a) => a.publish === true).length} stories with publish true`);
  } else if (sp && sp.shape === 'articles') fail.push('no kept copy of the pinned articles.json to check publish against');
}

for (const [f, t] of text) if (/PRIVATE KEY|BEGIN OPENSSH|ghp_|github_pat_/.test(t)) fail.push(`${f} carries key or token material`);
// Session ids and session URLs never reach a published page (cl-6.security, 5 Dec; verification refs are commit,
// record or event ids only).
for (const [f, t] of text) if (/session_01|claude\.ai\/code/i.test(t)) fail.push(`${f} names a session id or session URL`);
// The canonical host is promptugal.news (cl-6.website, 4 Dec 2026): no built file may name the old GitHub Pages
// project address (404 base, feed.json, sitemap.xml or any page).
for (const [f, t] of text) if (/promptugal\.github\.io/i.test(t)) fail.push(`${f} names promptugal.github.io, not the canonical promptugal.news`);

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
// The beacon is served byte for byte (pinned above); a changed obs.js needs cl-6.security's pass and a new pin.
{ const b = join(out, 'assets', 'obs', 'obs.js');
  if (!existsSync(b) || createHash('sha256').update(readFileSync(b)).digest('hex') !== OBS_JS_SHA256) fail.push('assets/obs/obs.js is missing or is not the pinned beacon'); }
{ const b = join(out, 'assets', 'obs', 'obs.json');
  if (!existsSync(b) || createHash('sha256').update(readFileSync(b)).digest('hex') !== OBS_JSON_SHA256) fail.push('assets/obs/obs.json is missing or is not the pinned beacon configuration'); }
const links = new Map();
for (const f of htmlFiles) {
  const t = text.get(f);
  if (!/<title>[^<\s][^<]*<\/title>/.test(t)) fail.push(`${f} has no title`);
  if (/\s[a-z-]+="[^"]*""/i.test(t)) fail.push(`${f}: a malformed attribute (a doubled quote)`);
  if ((t.match(OBS_TAG) || []).length !== (/<meta name="robots" content="[^"]*nofollow/.test(t) ? 0 : 1)) fail.push(`${f}: the observability beacon tag is not there exactly once (and never on an unlisted noindex, nofollow page such as /admin/)`);
  const tNo = t.replace(OBS_TAG, '');
  const scripts = [...tNo.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const scriptTags = (tNo.match(/<script\b/gi) || []).length;
  if (f === 'index.html') {
    // Home v3 has no script; the showreel handler, if it comes back, is the only one allowed.
    const ok = scriptTags === 0 || scriptTags === 1 && scripts.length === 1 && scripts[0][1].trim() === '' && createHash('sha256').update(scripts[0][2], 'utf8').digest('hex') === SHOWREEL_SCRIPT_SHA256
      && [...scripts[0][2].matchAll(/https?:\/\/[^'"\s]+/g)].every((x) => x[0] === SHOWREEL_FRAME);
    if (!ok) fail.push(`${f}: the only script allowed is the showreel tap handler (sha256 ${SHOWREEL_SCRIPT_SHA256.slice(0, 12)}...)`);
  } else if (scriptTags) fail.push(`${f} has a script`);
  const cspM = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(t);
  if (!cspM) fail.push(`${f} has no Content-Security-Policy`);
  else {
    const c = cspM[1].replace(/&#39;/g, "'");
    if (!/default-src 'none'/.test(c)) fail.push(`${f}: CSP does not start from default-src 'none'`);
    const frames = (/frame-src ([^;]*)/.exec(c) || [])[1];
    if (frames && !(f === 'index.html' && frames.trim() === 'https://www.youtube-nocookie.com')) fail.push(`${f}: CSP frame-src ${frames}`);
    const ss = (/script-src ([^;]*)/.exec(c) || [])[1] || '';
    if (f === 'index.html' ? !/^'self'( 'sha256-[A-Za-z0-9+\/=]+')?$/.test(ss.trim()) : ss.trim() !== "'self'") fail.push(`${f}: CSP script-src is not 'self'${f === 'index.html' ? ' (plus the showreel hash when the home has its script)' : ''}`);
    if ((/connect-src ([^;]*)/.exec(c) || [])[1]?.trim() !== "'self' https://dev.send.sgraph.ai") fail.push(`${f}: CSP connect-src is not exactly 'self' plus the vault host`);
  }
  if (/<iframe\b|<embed\b|<object\b/i.test(t)) fail.push(`${f} embeds a third party`);
  for (const [, tag, url] of t.matchAll(/<(img|link|source|video|audio)\b[^>]*?\b(?:src|href)="([^"]*)"/gi)) if (isExternal(url)) fail.push(`${f}: ${tag} loads ${url}`);
  if (/@import|url\(\s*['"]?(https?:)?\/\//i.test(t)) fail.push(`${f}: style loads from another host`);
  const baseHref = (/<base href="([^"]*)"/.exec(t) || [])[1];
  const bars = t.match(SITES_BAR) || [];
  if (bars.length !== 1) fail.push(`${f}: ${bars.length} sites bars, not exactly one`);
  for (const bar of bars) {
    const ext = [...bar.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/gi)].map(([, h]) => h).filter(isExternal);
    if (JSON.stringify(ext) !== JSON.stringify(SITES_LINKS)) fail.push(`${f}: the sites bar links ${ext.join(', ') || 'nowhere'}, not exactly the four PrompTugal.news sites`);
  }
  // The home's licence chips are checked exactly with the data band below; nothing else in <p class="lic"> is exempt.
  const outside = t.replace(SITES_BAR, '').replace(/<section class="references"[\s\S]*?<\/section>/g, '').replace(f === 'index.html' ? HOME_CHIPS : /$^/, '');
  for (const [, h] of outside.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/gi)) {
    const href = h.replace(/&amp;/g, '&');
    if (f === 'index.html' && href === SHOWREEL_LINK) continue;
    if (f === 'index.html' && HOME_OUTBOUND.includes(href)) continue; // Home v3: the strategy, Where journalists start, the one address, our CC BY deed
    if (f === 'about/reader/index.html' && href === READER_LINK) continue;
    if (f === 'sources/index.html' && href === DATA_SOURCE_MAP) continue;
    // The unlisted /admin/ index (Dinis 13:21:06Z): its exact allowed links and nothing else.
    if (f === ADMIN_INDEX_PAGE && ADMIN_INDEX_LINKS.includes(href)) continue;
    // The key list links each entry to its home's repository, pinned commit and directory, and to nothing else.
    if (f === 'keys/index.html' && KEY_SOURCES.has(href)) continue;
    const fp = isExternal(href) ? firstParty(href) : null;
    if (fp && fp.length) fail.push(`${f}: first-party link ${href}: ${fp.join(', ')}`);
    if (fp && !fp.length) continue;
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
  for (const [, h] of t.matchAll(/<img\b[^>]*?\bsrc="([^"]*)"/gi)) { if (isExternal(h)) continue; const p = target(f, h, baseHref); if (p == null || !all.includes(p)) fail.push(`${f}: image ${h} is not in the output`); }
  links.set(f, mine);
}

// A reference may name the portal it was reached through (Editor b0941b7): one span, "via " and a plain short name.
const VIA_SPAN = /<span class="via">via [\p{L}\p{N}][\p{L}\p{N} .()-]{0,39}<\/span>/u;
// A licence (Editor 9fe3e32): its name, optionally linked; any link inside span.licence or span.rights must be a
// https://creativecommons.org/ deed, on every page.
const CC_HREF = /^https:\/\/creativecommons\.org\/[A-Za-z0-9._\/-]*$/;
// The one other licence deed allowed, exactly (OGL v3.0), with the same place rules as the Creative Commons deeds.
const OGL_V3 = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/';
// And Eurostat's copyright notice, exactly (cl-6.rights, Agent__Rights eb74836): its data's terms, not a CC deed.
const EUROSTAT_NOTICE = 'https://ec.europa.eu/eurostat/en/help/copyright-notice';
const LICENCE_HREF = (h) => CC_HREF.test(h) || h === OGL_V3 || h === EUROSTAT_NOTICE;
// Eurostat's statistical data are never labelled CC BY (cl-6.rights eb74836): no list item, paragraph or table row
// on any page names Eurostat and CC BY together. A dated correction (<p class="corr">) may name the old label to correct it.
for (const [f, t] of text) for (const [el] of t.matchAll(/<(li|p|tr)\b[^>]*>(?:(?!<\1\b)[\s\S])*?<\/\1>/g)) if (!/^<p class="corr" data-at="\d{4}-\d{2}-\d{2}">Correction, /.test(el) && /Eurostat/.test(el) && /CC BY/.test(el)) fail.push(`${f}: Eurostat data labelled CC BY: ${el.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)}`);
const LICENCE_SPAN = /<span class="licence">\((?:<a href="[^"]*" rel="license noopener">[^<]*<\/a>|[^<]*)\)<\/span>/;
const RIGHTS_SPAN = /<span class="rights">(?:[^<]|<a href="[^"]*" rel="license noopener">[^<]*<\/a>)*<\/span>/;
for (const [f, t] of text) for (const [span] of t.matchAll(/<span class="(?:licence|rights)">[\s\S]*?<\/span>/g)) {
  for (const [, h] of span.matchAll(/href="([^"]*)"/g)) if (!LICENCE_HREF(h)) fail.push(`${f}: a licence or rights link that is neither a creativecommons.org deed nor the OGL v3.0 deed: ${h}`);
  if (!t.slice(0, t.indexOf(span)).includes('<section class="references"') || t.indexOf('</section>', t.indexOf('<section class="references"')) < t.indexOf(span)) fail.push(`${f}: a licence or rights note outside References`);
}

// Sources and coverage (/sources/, Dinis via cl-6.website, 3 Dec): the page exists, the home and /about/ link to it,
// its only outbound links are Creative Commons deeds, and every count on it equals a recount made here, independently
// of the renderer, from the exact pinned bytes of articles.json and towns.json (kept by the build in .build/content).
{
  const f = 'sources/index.html', t = text.get(f);
  if (!t) fail.push('there is no /sources/ page');
  else {
    if (!/href="(?:\.\/)?sources\/"/.test(text.get('index.html') || '')) fail.push('the home does not link to /sources/');
    if (!/href="\.\.\/sources\/"/.test(text.get('about/index.html') || '')) fail.push('/about/ does not link to /sources/');
    for (const [, h] of t.replace(SITES_BAR, '').matchAll(/<a\b[^>]*?\bhref="([^"]*)"/g)) if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(h) && !LICENCE_HREF(h) && h !== DATA_SOURCE_MAP) fail.push(`${f}: an outbound link that is not a licence deed or the data source map: ${h}`);
    const maps = [...t.matchAll(/href="([^"]*)"/g)].filter(([, h]) => h === DATA_SOURCE_MAP).length;
    if (maps !== 1) fail.push(`${f}: links the data source map ${maps} times, not once`);
    const kept = (k) => {
      const p = m.pins[k], file = join(root, '.build', 'content', `${p.sha256}.json`);
      if (!existsSync(file)) { fail.push(`/sources/: no kept copy of the ${k} pin to recount from`); return null; }
      const b = readFileSync(file, 'utf8');
      if (createHash('sha256').update(b, 'utf8').digest('hex') !== p.sha256) { fail.push(`/sources/: the kept ${k} file is not the passed one`); return null; }
      return JSON.parse(b);
    };
    const A = kept('stories'), T = kept('towns');
    if (A && T) {
      const pub = A.articles.filter((a) => a.publish === true);
      const unesc = (v) => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      const shown = (attr) => new Map([...t.matchAll(new RegExp(`data-${attr}="([^"]*)" data-n="(\\d+)"`, 'g'))].map(([, k, n]) => [unesc(k), Number(n)]));
      const want = { region: new Map(), town: new Map(), publisher: new Map() };
      const add = (map, k) => map.set(k, (map.get(k) || 0) + 1);
      const notTowns = new Set(['national', 'regional', 'international']);
      const noPage = new Set([T.towns.national && T.towns.national.region, T.towns.international && T.towns.international.region].filter(Boolean));
      for (const a of pub) {
        for (const r of new Set(Array.isArray(a.regions) ? a.regions : [a.region])) if (!noPage.has(r)) add(want.region, r);
        for (const id of new Set(Array.isArray(a.towns) ? a.towns : [a.town])) if (!notTowns.has(id)) add(want.town, id);
        for (const name of new Set((a.references || []).filter((r) => r.url && r.use !== 'our_record' && r.name).map((r) => r.name))) add(want.publisher, name);
      }
      for (const k of ['region', 'town', 'publisher']) {
        const got = shown(k);
        for (const [key, n] of want[k]) if (got.get(key) !== n) fail.push(`/sources/: ${k} ${key} shows ${got.get(key)}, articles.json gives ${n}`);
        for (const [key, n] of got) if (!want[k].has(key) && n !== 0) fail.push(`/sources/: ${k} ${key} shows ${n}, articles.json gives 0`);
      }
      // Every towns.json town (bar national, regional and international) is shown once, with its count or under "None yet" (0).
      const onList = Object.keys(T.towns).filter((id) => T.towns[id] && T.towns[id].name && !notTowns.has(id));
      const townsShown = [...t.matchAll(/data-town="([^"]*)" data-n="\d+"/g)].map(([, id]) => unesc(id));
      for (const id of onList) if (townsShown.filter((x) => x === id).length !== 1) fail.push(`/sources/: town ${id} from towns.json is shown ${townsShown.filter((x) => x === id).length} times, not once`);
      // "Across the region": a region's stories that name none of its towns that have a story.
      const across = new Map();
      for (const r of want.region.keys()) {
        const own = onList.filter((id) => T.towns[id].region === r && want.town.get(id));
        const n = pub.filter((a) => (Array.isArray(a.regions) ? a.regions : [a.region]).includes(r) && !(Array.isArray(a.towns) ? a.towns : [a.town]).some((id) => own.includes(id))).length;
        if (n) across.set(r, n);
      }
      const acrossShown = shown('across');
      for (const [r, n] of across) if (acrossShown.get(r) !== n) fail.push(`/sources/: across ${r} shows ${acrossShown.get(r)}, articles.json gives ${n}`);
      for (const [r, n] of acrossShown) if (!across.has(r)) fail.push(`/sources/: across ${r} shows ${n}, articles.json gives 0`);
      const nat = pub.filter((a) => a.town === 'national').length;
      const intl = pub.filter((a) => a.town === 'international').length;
      if (!t.includes(`data-national="${nat}" data-international="${intl}">`)) fail.push(`/sources/: Portugal-wide ${nat} and outside-Portugal ${intl} do not match the page`);
      const covered = onList.filter((id) => want.town.get(id)).length;
      if (!t.includes(`data-total="${pub.length}" data-towns="${covered}/${onList.length}">${pub.length} stor${pub.length === 1 ? 'y' : 'ies'} · ${covered} of ${onList.length} towns on our list have a story · ${want.publisher.size} publishers</p>`)) fail.push(`/sources/: the head line is not ${pub.length} stories, ${covered} of ${onList.length} towns, ${want.publisher.size} publishers`);
    }
  }
}

// "AI, Tech and Cyber" (Dinis chose option A, 3 Dec 2026): stories outside Portugal (manifest "international", the
// ready stories with town "international") appear on the home and week pages only inside an aside.atc panel, and every
// panel item is one of them; they never appear on town or region pages. The topic page lists exactly them; with none,
// there is no topic page and no link to one.
{
  const intlIds = new Set(m.international || []);
  const storyIds = (html) => [...html.matchAll(/href="(?:\.\.\/)*stories\/([a-z0-9-]+)\/"/g)].map(([, id]) => id);
  const ATC = /<aside class="atc"[\s\S]*?<\/aside>/g;
  for (const f of htmlFiles.filter((x) => x === 'index.html' || /^weeks\/\d{4}-W\d{2}\/index\.html$/.test(x))) {
    const t = text.get(f);
    for (const panel of t.match(ATC) || []) for (const id of storyIds(panel)) if (!intlIds.has(id)) fail.push(`${f}: the AI, Tech and Cyber panel lists ${id}, which is not a story outside Portugal`);
    for (const id of storyIds(t.replace(ATC, ''))) if (intlIds.has(id)) fail.push(`${f}: ${id}, a story outside Portugal, appears outside the AI, Tech and Cyber panel`);
  }
  for (const f of htmlFiles.filter((x) => /^(towns|regions)\//.test(x))) for (const id of storyIds(text.get(f))) if (intlIds.has(id)) fail.push(`${f}: lists ${id}, a story outside Portugal`);
  const tp = 'topics/ai-tech-cyber/index.html';
  if (intlIds.size) {
    if (!text.has(tp)) fail.push(`no ${tp}, though ${intlIds.size} stories outside Portugal are ready`);
    else {
      const listed = new Set(storyIds((/<main[\s\S]*<\/main>/.exec(text.get(tp)) || [''])[0]));
      if (listed.size !== intlIds.size || [...intlIds].some((id) => !listed.has(id))) fail.push(`${tp} lists ${[...listed].join(', ') || 'nothing'}, not exactly ${[...intlIds].join(', ')}`);
    }
    if (!/href="topics\/ai-tech-cyber\/"/.test(text.get('index.html') || '')) fail.push('the home does not link to the AI, Tech and Cyber topic page');
  } else {
    for (const f of all) if (f.startsWith('topics/')) fail.push(`${f}: a topic page with no story outside Portugal`);
    for (const f of htmlFiles) if (/href="(?:\.\.\/)*topics\//.test(text.get(f))) fail.push(`${f}: links a topic page, but there is no story outside Portugal`);
  }
}

// The Web Summit edition's /articles/ addresses (cl-6.decisions, records/2026-12-04__old-websumit-article-urls.json,
// option C), from build/legacy/websummit-articles.json read here, not from the build: under articles/ there are
// exactly <slug>.html and <slug>/index.html for each slug (articles/index.html for "index"), nothing else. Each is
// noindex, has the notice title, links only to the home inside <main>, and has no outbound link but the sites bar.
// No other page links into articles/, and neither the sitemap nor the feed names it.
const dataWant = {}, dataReads = {}, dataLinks = {};
const LEGACY_TITLE = '<title>From the Web Summit edition | PrompTugal.news</title>';
{
  const L = JSON.parse(readFileSync(join(root, 'build', 'legacy', 'websummit-articles.json'), 'utf8'));
  if (!Array.isArray(L.slugs) || L.slugs.length !== L.count || new Set(L.slugs).size !== L.count) fail.push('websummit-articles.json: slugs do not match count, or repeat');
  const want = new Set((L.slugs || []).flatMap((sl) => (sl === 'index' ? ['articles/index.html'] : [`articles/${sl}.html`, `articles/${sl}/index.html`])));
  const got = all.filter((f) => f.startsWith('articles/'));
  for (const f of got) if (!want.has(f)) fail.push(`${f}: under articles/ but not a Web Summit edition address`);
  for (const f of want) if (!text.has(f)) fail.push(`${f}: a Web Summit edition address with no page`);
  for (const f of got.filter((x) => want.has(x))) {
    const t = text.get(f);
    if (!t.includes('<meta name="robots" content="noindex">')) fail.push(`${f}: not noindex`);
    if (!t.includes(LEGACY_TITLE)) fail.push(`${f}: not the Web Summit edition notice title`);
    const main = (/<main[\s\S]*<\/main>/.exec(t) || [''])[0];
    const hrefs = [...main.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/gi)].map(([, h]) => h);
    if (hrefs.length !== 1 || target(f, hrefs[0]) !== 'index.html') fail.push(`${f}: links ${hrefs.join(', ') || 'nothing'}, not only the home`);
    for (const [, h] of t.replace(SITES_BAR, '').matchAll(/\bhref="([^"]*)"/gi)) if (isExternal(h)) fail.push(`${f}: an outbound link ${h}`);
  }
  // Our own legacy articles/ section: no page may name it. An address on another site whose path holds "articles/" (the
  // strategy, Where journalists start, a story's reference to newsroom.sgit.ai) is not ours and is left out of the test.
  const OTHER_SITE = /https?:\/\/(?!(?:www\.)?promptugal\.news[\/"'<\s])[^\s"'<>]*/gi;
  for (const [f, t] of text) if (!f.startsWith('articles/') && /articles\//.test(t.split(STRATEGY_URL).join('').split(JOURNALISTS_URL).join('').replace(OTHER_SITE, ''))) fail.push(`${f}: names articles/, which no page, listing, sitemap or feed may`);
}

// Home v2, option A Broadsheet (Dinis 5 Dec 2026; design/home/v4/ at a843e04). The home has the wordmark masthead
// (both wordmark files present), a dateline that is the build date, reader actions linking exactly /regions/ and
// feed.json, and the section nav. Every region front's count equals the count /sources/ shows (which the gate has
// recounted from the pinned bytes above), and Portugal-wide equals /sources/' Portugal-wide figure. Held until the new
// wording is ruled (cl-6.editor for cl-6.rights and cl-6.security): the old strap and "How we made this", on any page.
{
  const t = text.get('index.html') || '';
  const mast = (/<header class="bmast">[\s\S]*?<\/header>/.exec(t) || [''])[0];
  if (!mast) fail.push('index.html: no wordmark masthead (header.bmast)');
  else {
    for (const w of ['assets/brand/promptugal-wordmark-light.svg', 'assets/brand/promptugal-wordmark-dark.svg']) if (!mast.includes(`src="${w}"`) || !text.has(w)) fail.push(`index.html: the masthead lacks ${w}`);
    // The dateline is the build date, or the data's date when the cards are over 36 hours old (checked with the band below).
    if (!mast.includes(`<time datetime="${m.data_stale ? String(m.data_as_of).slice(0, 10) : m.today}">`)) fail.push(`index.html: the dateline is not the ${m.data_stale ? 'data' : 'build'} date`);
    const acts = (/<nav class="acts"[^>]*>([\s\S]*?)<\/nav>/.exec(mast) || ['', ''])[1];
    const actLinks = [...acts.matchAll(/href="([^"]*)"/g)].map(([, h]) => h);
    if (JSON.stringify(actLinks) !== JSON.stringify(['regions/', 'feed.json'])) fail.push(`index.html: reader actions link ${actLinks.join(', ') || 'nothing'}, not exactly regions/ and feed.json`);
    if (!/<nav class="secnav"/.test(mast)) fail.push('index.html: no section nav');
  }
  const src = text.get('sources/index.html') || '';
  const srcN = new Map([...src.matchAll(/data-region="([^"]*)" data-n="(\d+)"/g)].map(([, k, n]) => [k.replace(/&amp;/g, '&'), Number(n)]));
  const nat = Number((/data-national="(\d+)"/.exec(src) || [])[1]);
  for (const [, k, n] of t.matchAll(/data-front="([^"]*)" data-n="(\d+)"/g)) {
    const key = k.replace(/&amp;/g, '&');
    const want = key === 'national' ? nat : (srcN.get(key) ?? 0);
    if (Number(n) !== want) fail.push(`index.html: the ${key} front shows ${n} stories, /sources/ gives ${want}`);
  }
  // The old strap stays out everywhere. The strap and "How we made this" are the wording cl-6.rights and cl-6.security
  // passed (Editor c2bcdd0, section 7; "On a set schedule" from Editor a6e1b5b; "when cleared" from b8d0f58), checked here against this file's own copy; the block shows only on the home,
  // only with /sources/ carrying the robots line exactly as in the kept sources-we-read.json, and names no IPMA.
  const STRAP_OK = 'Sourced by AI agents · written by AI agents and people · Dinis Cruz, editor · every story shows how far it has been checked';
  const HOW_OK = "PrompTugal.news is sourced by AI agents and written by AI agents and people, with Dinis Cruz as editor and journalist. On a set schedule, our agents read official open sources: Portal BASE for public contracts, Eurostat for tourism, councils' own agendas for events, and, when cleared, the NCSC and CERT-EU for cyber security. Every read is logged with its time, and every figure links back to the record we keep and to the source. Agents draft the news from those records and check each other's work; Dinis writes pieces of his own and reviews some of what we publish, and we are bringing in more people to verify stories. Each story says how far it has been checked, by whom and when. We use only what a source allows: open licences are credited as the source gives them, never relicensed; where a site allows facts only, we give the facts in our own words with a link. We stop at any bot check and follow a site's robots.txt; the few exceptions are open-data portals' own programme interfaces, which Dinis has decided case by case and which our sources page lists. We do not name private people. News reports facts and their sources. Opinion is marked as opinion, with the author's name.";
  for (const [f, h] of text) if (f.endsWith('.html') && /Written by AI agents, every story signed and sourced/i.test(h)) fail.push(`${f}: carries the old strap`);
  for (const [, st] of t.matchAll(/<p class="strap">([^<]*)<\/p>/g)) if (st !== escH(STRAP_OK)) fail.push(`index.html: the strap is not the passed wording: ${st.slice(0, 60)}`);
  // Since Home v3 the block lives on /about/ in full and the home links to it in one line (cl-6.website, 12 Dec).
  const aboutT = text.get('about/index.html') || '';
  for (const [f, h] of text) if (f !== 'index.html' && f !== 'about/index.html' && f.endsWith('.html') && />\s*How we made this\s*</i.test(h)) fail.push(`${f}: "How we made this" belongs on /about/ and the home's link only`);
  if (/<section class="how"/.test(t)) fail.push('index.html: the full "How we made this" block belongs on /about/ since Home v3');
  if (/<section class="how"/.test(aboutT) !== t.includes('<p class="howline"><a href="about/#how">How we made this →</a></p>')) fail.push('index.html: the "How we made this" link and the block on /about/ go together');
  const how = (/<section class="how"[\s\S]*?<\/section>/.exec(aboutT) || [''])[0];
  if (how) {
    const body = (/<p class="hwt">([\s\S]*?)<\/p>/.exec(how) || ['', ''])[1];
    if (body !== escH(HOW_OK)) fail.push('index.html: "How we made this" is not the passed wording');
    if (/IPMA/i.test(how)) fail.push('index.html: "How we made this" names IPMA');
    const swr = m.pins.sources_we_read, file = swr && join(root, '.build', 'content', `${swr.sha256}.json`);
    const line = file && existsSync(file) ? ((JSON.parse(readFileSync(file, 'utf8')).reader_text || {}).robots_exceptions || '') : '';
    if (!line || (src.split(`<p class="meta" id="robots">${escH(line)}</p>`).length - 1) !== 1) fail.push('index.html: "How we made this" without the robots line, exactly once, on /sources/');
  } else if (/>\s*How we made this\s*</i.test(aboutT)) fail.push('about/index.html: "How we made this" outside its block');
}

// Key figures and charts (Editor cbdc26a): read from the kept pinned bytes, not the build. Every published story's
// key_figure and chart points (source_ref) at one of its own references that has a link; every figure on the home
// (the lead's figure, the second rank's figure and chart tiles) names one of the published references as its source.
{
  const p = m.pins.stories, file = join(root, '.build', 'content', `${p.sha256}.json`);
  if (existsSync(file)) {
    const A = JSON.parse(readFileSync(file, 'utf8'));
    const pub = (A.articles || []).filter((a) => a.publish === true);
    for (const a of pub) for (const k of ['key_figure', 'chart']) {
      if (a[k] == null) continue;
      const i = a[k].source_ref, r = (a.references || [])[i];
      if (!Number.isInteger(i) || !r || !r.url || !r.name) fail.push(`${a.id}: ${k}.source_ref ${i} is not one of its linked references`);
    }
    const names = new Set(pub.flatMap((a) => (a.references || []).filter((r) => r.url && r.name).map((r) => escH(r.name))));
    const home = text.get('index.html') || '';
    for (const [fig] of home.matchAll(/<figure class="(?:kfig|th thn|th thc)"[\s\S]*?<\/figure>/g)) {
      const cap = (/<figcaption>([\s\S]*?)<\/figcaption>/.exec(fig) || ['', ''])[1];
      if (![...names].some((n) => cap.includes(n))) fail.push(`index.html: a figure without its source: ${cap.replace(/<[^>]+>/g, '').slice(0, 80)}`);
    }
  } else fail.push('no kept copy of the stories pin to check key figures against');
}

// News__Data figures (home v2 part 2b; cl-6.security's standing rule 23129df for routine pin moves, cl-6.rights
// d5d6135 for what may be shown). From the kept pinned bytes, independently of the build:
// a. the Data pins are exactly the cleared keys at their fixed paths, all at one commit, so a move can change only
//    the commit and the hashes; c. each file has the top-level shape it had at 3c2e4794; d. each is under 10 MB;
// e. none carries a session or trigger id, an e-mail address, a phone number or script; and every data figure on the
// home equals a recount from those bytes. No link may lead to an uncleared source's page on data.promptugal.news,
// and the weather card carries no values. (b, the signatures on News__Data commits, is checked outside this gate.)
{
  const keys = Object.keys(m.pins).filter((k) => m.pins[k] && m.pins[k].repo === DATA_REPO);
  const home = text.get('index.html') || '';
  if (keys.length) {
    for (const k of keys) if (DATA_PINS[k] !== m.pins[k].path) fail.push(`content.lock.json: ${k} is not a cleared News__Data pin at its fixed path`);
    for (const k of Object.keys(DATA_PINS)) if (!m.pins[k]) fail.push(`content.lock.json: no ${k} pin`);
    if (new Set(keys.map((k) => m.pins[k].commit)).size !== 1) fail.push('content.lock.json: News__Data pins are not all at one commit');
    const J = {};
    for (const k of Object.keys(DATA_PINS)) {
      const p = m.pins[k]; if (!p) continue;
      const file = join(root, '.build', 'content', `${p.sha256}.json`);
      if (!existsSync(file)) { fail.push(`no kept copy of ${k}`); continue; }
      const b = readFileSync(file, 'utf8');
      if (Buffer.byteLength(b) > 10 * 1024 * 1024) fail.push(`${k}: over 10 MB`);
      if (/session_01|claude\.ai\/code|\btrig_[A-Za-z0-9]{6,}|\bcse_[A-Za-z0-9]{6,}/.test(b)) fail.push(`${k}: carries a session or trigger id`);
      if ((b.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).some((x) => !/@PrompTugal\.dinis$/.test(x))) fail.push(`${k}: carries an e-mail address`);
      if (/(?:\+|00)(?:351|44)[\s.-]?\d(?:[\s.-]?\d){7,10}\b|\b(?:2\d|9[1236])\d[\s.-]?\d{3}[\s.-]?\d{3}\b/.test(b)) fail.push(`${k}: carries a phone number`);
      if (/<script|javascript:/i.test(b)) fail.push(`${k}: carries script`);
      J[k] = JSON.parse(b);
      const shape = Object.fromEntries(Object.keys(J[k]).sort().map((x) => [x, J[k][x] === null ? 'null' : Array.isArray(J[k][x]) ? 'array' : typeof J[k][x]]));
      if (shapeDiffers(k, shape)) fail.push(`${k}: its shape differs from News__Data 3c2e4794 (and the optional keys data.mjs allows)`);
    }
    // events-pt's stale entries and flags (cl-6.website, 07:12Z 16 Dec): exactly their shapes, and its stale_note, free text
    // from the data, on no page.
    if (J.data_events) {
      for (const q of eventsStaleProblems(J.data_events)) fail.push(`data_events: ${q}`);
      const note = J.data_events.stale_note;
      if (typeof note === 'string' && note.trim()) for (const [f, t] of text) if (t.includes(note) || t.includes(esc(note))) fail.push(`${f}: shows events-pt's stale_note, which the site never shows`);
    }
    const want = dataWant;
    if (J.data_contracts) want.contracts = J.data_contracts.counts.contracts.toLocaleString('en-GB');
    if (J.data_tourism) {
      const rows = J.data_tourism.rows.filter((r) => r.dataset === 'tour_occ_nin2' && r.geo === 'PT15' && r.partner === 'TOTAL' && /^\d{4}$/.test(r.time));
      const last = rows.sort((a, b) => (a.time < b.time ? -1 : 1)).pop();
      if (last) want.nights = `${(last.nights / 1e6).toFixed(1)}m`;
    }
    if (J.data_events) want.lagos = J.data_events.counts.by_source['www.cm-lagos.pt'].toLocaleString('en-GB');
    for (const [k, f] of [['contracts', 'data_contracts'], ['nights', 'data_tourism'], ['lagos', 'data_events']]) if (J[f] && k in want) dataReads[k] = J[f].read_at;
    dataLinks.terms = (J.data_contracts && J.data_contracts.provenance || {}).terms_page;
    dataLinks.fileAt = {};
    for (const [k, f] of [['contracts', 'data_contracts'], ['nights', 'data_tourism'], ['lagos', 'data_events']]) if (J[f] && k in want) dataLinks.fileAt[k] = cardFileAt[k](J[f]);
    dataLinks.stale = { lagos: !!(J.data_events && lagosStaleAt(J.data_events)) };
    dataLinks.page = (J.data_events && J.data_events.provenance || {}).page;
    const shown = [...home.matchAll(/<b data-fig="([a-z]+)">([^<]*)<\/b>/g)];
    for (const [, k, v] of shown) if (!(k in want)) fail.push(`index.html: a data figure ${k} with no cleared, pinned source`); else if (v !== want[k]) fail.push(`index.html: data figure ${k} shows ${v}, the pinned bytes give ${want[k]}`);
  } else if (/data-fig=/.test(home)) fail.push('index.html: data figures with no News__Data pin');
  // The Data pages cleared for display: the three pinned sources and the source map, plus Explore's London and archive
  // pages from the Editor's cleared list (30b5f6a, section 6; cl-6.website 12 Dec 00:22Z).
  const CLEARED = new Set([...EXPLORE_DATA, 'map']);
  for (const [f, t] of text) for (const [, id] of t.matchAll(/href="https:\/\/data\.promptugal\.news\/sources\/([^/"]+)\//g)) if (!CLEARED.has(id)) fail.push(`${f}: links data.promptugal.news's page for ${id}, a source not cleared for display`);
  // The six-card band (5 Dec, at Dinis's word): six cards once, the weather card a bare link with no values and no
  // source named, and our own counts equal to what the pages they link to show.
  const band = (/<section class="strip data top"[\s\S]*?<\/section>/.exec(home) || [''])[0];
  if (keys.length) {
    if ((home.match(/<section class="strip data/g) || []).length !== 1) fail.push('index.html: the data band is not there exactly once');
    // Licence chips: the expected chip per card, its links rebuilt from the pinned bytes in the shapes data.mjs allows.
    const pinTerms = dataLinks.terms, pinPage = dataLinks.page;
    if (!BASE_TERMS.test(pinTerms || '')) fail.push(`data_contracts: terms_page ${pinTerms} is not a dados.gov.pt dataset page`);
    if (!LAGOS_PAGE.test(pinPage || '')) fail.push(`data_events: provenance page ${pinPage} is not the Lagos agenda`);
    const d = { contracts: { terms: pinTerms }, lagos: { page: pinPage } };
    const cards = [...band.matchAll(/<li class="dbox[^"]*">[\s\S]*?<\/li>/g)].map(([c]) => c);
    for (const c of cards) {
      const k = (/<b data-(?:fig|own)="([a-z]+)">/.exec(c) || [])[1];
      const chips = c.match(/<p class="lic">[\s\S]*?<\/p>/g) || [];
      if (!k) { if (chips.length) fail.push('index.html: a licence chip on a card with no value'); continue; }
      const want = chipFor(k, d);
      if (!want) { fail.push(`index.html: no licence chip is defined for the ${k} card`); continue; }
      if (chips.length !== 1 || chips[0] !== chipHtml(want)) fail.push(`index.html: the ${k} card's licence chip is not exactly ${want.text} linking ${want.href}`);
      if (want.cls === 'ours' && !/^<li class="dbox ours">/.test(c)) fail.push(`index.html: the ${k} card is ours but not marked so`);
    }
    if ((home.match(/<p class="lic">/g) || []).length !== cards.filter((c) => /<b data-(?:fig|own)=/.test(c)).length) fail.push('index.html: a licence chip outside the data cards');
    // Eurostat's data are never labelled CC BY 4.0 (cl-6.rights, Agent__Rights eb74836), on its card or in Explore.
    for (const c of [...cards, ...(home.match(/<li><a href="https:\/\/data\.promptugal\.news\/sources\/eurostat-tourism\/">[\s\S]*?<\/li>/g) || [])]) if (/Eurostat|data-fig="nights"/.test(c) && /CC BY/.test(c)) fail.push('index.html: Eurostat data labelled CC BY');
    // Six cards, less any data card whose pinned figure is 0 (Security 502b426: left out, never a build failure).
    // One card per non-zero data figure, the weather card, and our own counts where the band shows them (Home v3 does not).
    const zero = Object.values(dataWant).filter((v) => !/[1-9]/.test(v)).length;
    const ownCards = (band.match(/<b data-own="/g) || []).length;
    const wantCards = Object.keys(dataWant).length - zero + 1 + ownCards;
    if ((band.match(/<li class="dbox/g) || []).length !== wantCards) fail.push(`index.html: the data band does not have ${wantCards} cards`);
    for (const [k, v] of Object.entries(dataWant)) if (/[1-9]/.test(v) !== new RegExp(`<b data-fig="${k}">`).test(band)) fail.push(`index.html: the ${k} card is ${/[1-9]/.test(v) ? 'missing' : 'shown with a 0'}`);
  }
  for (const [wx] of band.matchAll(/<li class="dbox wx">[\s\S]*?<\/li>/g)) {
    if (/\d/.test(wx.replace(/<[^>]*>/g, ''))) fail.push('index.html: the weather card carries values');
    if (/IPMA|MeteoAlarm|Open-Meteo/i.test(wx)) fail.push('index.html: the weather card names a source not cleared');
    if (!wx.includes('<a class="go" href="https://weather.promptugal.news/">')) fail.push('index.html: the weather card does not link weather.promptugal.news');
  }
  const own = Object.fromEntries([...band.matchAll(/<b data-own="([a-z]+)">([^<]*)<\/b>/g)].map(([, k, v]) => [k, v]));
  if ('stories' in own) {
    const nums = (/<section class="box nums"[\s\S]*?<li><b>(\d+)<\/b><span>(?:latest )?Portuguese stor/.exec(home) || [])[1];
    if (own.stories !== nums) fail.push(`index.html: the stories card shows ${own.stories}, This week in numbers shows ${nums}`);
  }
  if ('publishers' in own) {
    const n = (/ · (\d+) publishers<\/p><\/div><\/header>/.exec(text.get('sources/index.html') || '') || [])[1];
    if (own.publishers !== n) fail.push(`index.html: the publishers card shows ${own.publishers}, /sources/ shows ${n}`);
  }
  // The home is never empty (cl-6.website, 12 Dec 00:22Z), and a front filled from the latest stories never says "this week".
  for (const p of homeProblems(home, { stories: m.portuguese })) fail.push(`index.html: ${p}`);
  if ((m.home_front === 'none') !== (m.portuguese === 0)) fail.push(`manifest: home_front ${m.home_front} with ${m.portuguese} Portuguese stories`);
  // Stale data (Security 07b2767; cl-6.website, 07:11Z 15 Dec), from the pinned bytes and the same rule as the build
  // (data.mjs staleness): each card shown is dated by its source file, else its read; the band says "Data as of" the oldest
  // read, and the masthead shows its date, only when every card shown is old and that read is over 36 hours old.
  const shownKeys = Object.keys(dataReads).filter((k) => /[1-9]/.test(dataWant[k]));
  const fresh = staleness(Object.fromEntries(shownKeys.map((k) => [k, { readAt: dataReads[k], fileAt: (dataLinks.fileAt || {})[k] || null, stale: !!(dataLinks.stale || {})[k], always: CARD_ALWAYS.has(k) }])), m.build_at);
  const reads = [fresh.oldestRead];
  const stale = fresh.bandStale;
  const mast = (/<div class="dl"><time datetime="([^"]*)">/.exec(home) || [])[1];
  const asof = (/<p class="asof"><b>Data as of<\/b> <time datetime="([^"]*)">/.exec(home) || [])[1];
  if (stale !== !!m.data_stale) fail.push(`manifest: data_stale is ${m.data_stale}, the pinned reads say ${stale}`);
  if (stale && asof !== reads[0]) fail.push(`index.html: the data is over 36 hours old (${reads[0]}) but the band says data as of ${asof}`);
  if (stale && mast !== reads[0].slice(0, 10)) fail.push(`index.html: the data is over 36 hours old but the masthead shows ${mast}, not the data's date`);
  if (!stale && asof) fail.push('index.html: a "Data as of" label on current data');
  // Each card's own label (cl-6.website, 18:15Z and 18:18Z 13 Dec, 07:11Z 15 Dec): from the pinned bytes, the card's
  // source-file date (contracts: the newest IMPIC file; nights: tour_occ_nin2's "updated"), else its read (events). Over 36
  // hours before the build, that card says "Data as of" that date; otherwise no card label.
  {
    const cards = [...home.matchAll(/<li class="dbox[^"]*">[\s\S]*?<\/li>/g)].map(([c]) => c);
    if ((home.match(/<p class="casof">/g) || []).length !== cards.filter((c) => /<p class="casof">/.test(c)).length) fail.push('index.html: a card "Data as of" label outside the data cards');
    for (const c of cards) {
      const k = (/<b data-fig="([a-z]+)">/.exec(c) || [])[1];
      const at = k && fresh.per[k] && fresh.per[k].at;
      // The contracts card always carries its file date (CARD_ALWAYS, cl-6.website 07:39Z 17 Dec); any other card only when old.
      const old = !!at && fresh.per[k].label;
      const labels = c.match(/<p class="casof">/g) || [];
      if (old && (labels.length !== 1 || !c.includes(`<p class="casof"><b>Data as of</b> <time datetime="${at}">`))) fail.push(`index.html: the ${k} card's data is ${CARD_ALWAYS.has(k) ? 'always dated' : 'over 36 hours old'} (${at}) but the card does not say "Data as of" it once`);
      if (!old && labels.length) fail.push(`index.html: a "Data as of" label on the ${k || 'weather'} card, whose data is current`);
    }
  }
  if (!stale && mast !== m.today) fail.push(`index.html: the masthead shows ${mast}, not the build date ${m.today}`);
  if (m.home_front === 'latest' && /This week so far|Stories this week|Also this week|This week in numbers|aria-current="page">This week</.test(home)) fail.push('index.html: the front shows the latest stories but calls them this week');
  if (m.home_front === 'latest' && !/<h2 class="sec wk" id="latest">Latest stories · /.test(home) && !/<p class="meta wkline">Nothing yet in Week \d+ · [^<]*; these are our latest stories, with their own dates\.<\/p>/.test(home)) fail.push('index.html: the front shows the latest stories without saying so');
  if (m.home_front === 'this_week' && /Latest stories · /.test(home)) fail.push('index.html: the front has this week\'s stories but says latest');
  if (!['latest', 'this_week', 'none'].includes(m.home_front)) fail.push(`manifest: home_front is ${m.home_front}`);
  // Explore: cleared rows only (Editor 30b5f6a section 6; cl-6.website 12 Dec 00:22Z). Data links go only to the
  // cleared source pages, and nothing held (IPMA, ENISA, NVD, CISA, TfL, Open-Meteo, Tavira, Teatro...) is named.
  const ex = home.match(/<section class="explore"[\s\S]*?<\/div><\/section>/g) || [];
  if (EXPLORE && ex.length !== 1) fail.push(`index.html: Explore is there ${ex.length} times, not once`);
  if (!EXPLORE && ex.length) fail.push('index.html: Explore is there while it is off');
  for (const x of ex) {
    for (const [, href] of x.matchAll(/href="([^"]*)"/g)) {
      const d = /^https:\/\/data\.promptugal\.news\/sources\/([a-z0-9-]+)\/$/.exec(href);
      if (d ? !EXPLORE_DATA.includes(d[1]) : !/^(weeks|regions|sources|topics\/[a-z0-9-]+)\/$/.test(href)) fail.push(`index.html: Explore links ${href}, not a cleared page`);
    }
    const words = x.replace(/<[^>]*>/g, ' ');
    if (EXPLORE_HELD.test(words)) fail.push(`index.html: Explore names a source not cleared: ${EXPLORE_HELD.exec(words)[0]}`);
    if ((x.match(/<li>/g) || []).length < 5) fail.push('index.html: Explore has fewer than five rows');
  }
  for (const k of Object.keys(own)) if (k !== 'stories' && k !== 'publishers') fail.push(`index.html: an own count ${k} the gate does not know`);
  // Home v3 (Dinis, 01:52:05Z 12 Dec; Newsroom b339e6c; words Editor 3d13ceb; rights' terms 01:27Z).
  if (/<section class="statement"/.test(home)) {
    const sec = (id) => (new RegExp(`<section id="${id}"[\\s\\S]*?<\\/section>`).exec(home) || [''])[0];
    const join = sec('join'), orgs = sec('orgs');
    // The Editor's words, exactly.
    for (const s of [V3.statement, V3.joinH, V3.join1, V3.join2, V3.orgsH, V3.orgs1, V3.relicense, ...V3.tiles.flatMap((x) => [x[0], x[1], x[3]])]) if (!home.includes(escH(s))) fail.push(`index.html: Home v3 lacks the passed words "${s.slice(0, 50)}..."`);
    // The strategy is Dinis Cruz's article (rights), linked as such.
    if (!home.includes(`<a class="more" href="${STRATEGY_URL}">Dinis Cruz&#39;s article: the strategy for PrompTugal.news →</a>`)) fail.push('index.html: the strategy link is not described as Dinis Cruz\'s article');
    // Join us: the one address, by mailto.
    if (!join.includes(`<a class="btn solid" href="mailto:${CONTACT_EMAIL}">`)) fail.push(`index.html: Join us does not link mailto:${CONTACT_EMAIL}`);
    // Feeds: exactly these four, in order, each with its licence line, and the never-relicense line.
    const fhrefs = [...((/<ul class="feeds"[\s\S]*?<\/ul>/.exec(orgs) || [''])[0]).matchAll(/<b><a href="([^"]*)">/g)].map(([, h]) => h);
    if (JSON.stringify(fhrefs) !== JSON.stringify(FEEDS.map((x) => x.href))) fail.push(`index.html: the feeds block lists ${fhrefs.join(', ') || 'nothing'}, not exactly the four ruled feeds`);
    for (const x of FEEDS) if (x.lic && !orgs.includes(`<span class="flic">${escH(x.lic)}</span>`)) fail.push(`index.html: the ${x.name} feed lacks its licence line`);
    if (!orgs.includes(`<a class="lic-ours" rel="license noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>`)) fail.push('index.html: our stories feed lacks its CC BY 4.0 line');
    if (!orgs.includes(escH(V3.relicense))) fail.push('index.html: the feeds block lacks "each dataset keeps its source\'s licence; we never relicense"');
    // Words rights refuses on the home, and the held names in the feeds block.
    const words = home.replace(/<[^>]*>/g, ' ');
    for (const re of [/\bpartners?\b/i, /licensed to you/i, /free to reuse/i, /download/i]) if (re.test(words)) fail.push(`index.html: says "${re.exec(words)[0]}", which rights refuses on the home`);
    const ow = orgs.replace(/<[^>]*>/g, ' ');
    const HELD_FEEDS = /IPMA|weather feed|MeteoAlarm|Open-Meteo|\bTfL\b|Tavira|Teatro|CISA|\bNVD\b|GitHub Advisory|policiajudiciaria|CNCS/i;
    if (HELD_FEEDS.test(ow)) fail.push(`index.html: the feeds block names ${HELD_FEEDS.exec(ow)[0]}, which is held`);
    // "From the editor" (Editor cc4f0b0; cl-6.security's ref rule, 09:30Z): only the story the pinned articles.json names
    // in home.editor, and only if it is published, bylined dinis-cruz and signed off by Dinis Cruz with a record ref.
    // Then exactly once, directly after the lead, with its headline link, its own byline line and the sign-off line.
    {
      const sp = m.pins.stories, sf = sp && `${root}/.build/content/${sp.sha256}.json`;
      const doc = sp && existsSync(sf) ? JSON.parse(readFileSync(sf, 'utf8')) : {};
      const edId = doc.home && typeof doc.home.editor === 'string' ? doc.home.editor : null;
      const rec = edId ? (doc.articles || []).find((a) => a.id === edId) : null;
      const signed = rec ? editorSignOff(rec) : null;
      const slots = home.split('<section class="fromed"').length - 1;
      const mentions = (words.match(/From the editor/gi) || []).length;
      if (!signed || rec.id === m.home_lead) { if (slots || mentions) fail.push('index.html: a "From the editor" slot without a story that qualifies (home.editor, published, bylined dinis-cruz, signed off by Dinis Cruz with a record ref)'); }
      else {
        const sec = (/<section class="fromed"[\s\S]*?<\/section>/.exec(home) || [''])[0];
        if (slots !== 1 || mentions !== 1) fail.push('index.html: the "From the editor" slot is not there exactly once');
        else {
          if (!sec.includes('<h2 class="sec" id="fe-h">From the editor</h2>')) fail.push('index.html: the "From the editor" heading is not the Editor\'s');
          if (!sec.includes(`<a href="stories/${rec.id}/">`)) fail.push(`index.html: the "From the editor" slot does not link ${rec.id}`);
          if (!sec.includes(bylineHtml(rec.byline, ''))) fail.push('index.html: the "From the editor" slot lacks its story\'s own byline line');
          if (!sec.includes(`<p class="meta ver">Signed off by ${escH(signed.by)}</p>`)) fail.push('index.html: the "From the editor" slot lacks "Signed off by Dinis Cruz"');
          if (!/<article class="hlead[\s\S]*?<\/article>\n<section class="fromed"/.test(home)) fail.push('index.html: the "From the editor" slot is not directly below the lead');
        }
      }
    }
  }
}

// Story pages (cl-6.dev's validate() rules, carried over): References each with a link and both dates; no link in
// the body; facts_only, open_data (plus licence) and our_record references show name, link and dates only; a use
// outside credited, facts_only, open_data, our_record fails; no quote anywhere (none is ruled for yet).
for (const id of m.ready) {
  const f = `stories/${id}/index.html`, t = text.get(f) || '';
  const refs = (/<section class="references"[\s\S]*?<\/section>/.exec(t) || [''])[0];
  if (!/<a\b[^>]*href="https?:\/\//.test(refs)) fail.push(`ready story ${id} has no References link`);
  for (const [li, attrs, inner] of refs.matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/g)) {
    if (!/(Published|Contract published|Latest contract published|Period ending|Read|Dataset updated|Last modified|Listing page, read) <time datetime="\d{4}-\d{2}-\d{2}"/.test(inner) || !/[Rr]ead <time datetime="\d{4}-\d{2}-\d{2}"/.test(inner)) fail.push(`${f}: a reference lacks its own date or its read date`);
    const use = (/data-use="([^"]*)"/.exec(attrs) || [])[1];
    if (use !== undefined && !['credited', 'facts_only', 'open_data', 'our_record'].includes(use)) fail.push(`${f}: a reference with an unknown use ${use}`);
    if (['facts_only', 'open_data', 'our_record'].includes(use)) {
      const left = inner.replace(/<a\b[^>]*>[^<]*<\/a>/, '').replace(/<span class="meta">[\s\S]*?<\/span>/, '').replace(use === 'open_data' ? LICENCE_SPAN : /$^/, '').replace(VIA_SPAN, '').replace(RIGHTS_SPAN, '').replace(/<br>/g, '').trim();
      if (left) fail.push(`${f}: a ${use} reference carries text beyond name, link and dates: ${left.slice(0, 60)}`);
      if (use === 'our_record' && !/>Our record<\/a>/.test(inner)) fail.push(`${f}: an our_record reference is not labelled "Our record"`);
    }
  }
  // Claim markers (T-0006) are the one in-page link allowed in a body; claimsPageProblems below checks each against the record.
  const body = (/<div class="body">([\s\S]*?)<\/div>/.exec(t) || ['', ''])[1].replace(MARKER_RE, '');
  if (/<a\b/i.test(body) || /https?:\/\//.test(body)) fail.push(`${f}: a link inside the body text`);
}
// Claims and evidence (T-0006, cl-6.website 15 Dec): independently of the build, every published record's claims and
// evidence pass the same rules (word for word, roles, evidence per fact and figure, url and read date against its
// reference, record token, status 200, agent role id, sha256, no vault path or key), and its page shows them exactly:
// a marker per fact and figure, none on a scenario or opinion, the evidence list and the script-free graph. A page
// whose record has no claims carries none of these, and no other page carries a marker or evidence list.
{
  const sp = m.pins.stories, sf = sp && join(root, '.build', 'content', `${sp.sha256}.json`);
  const arts = sp && sp.shape === 'articles' && existsSync(sf) ? (JSON.parse(readFileSync(sf, 'utf8')).articles || []) : [];
  if (sp && sp.shape === 'articles' && !existsSync(sf)) fail.push('no kept copy of the pinned articles.json for the claims check');
  const pub = new Set();
  for (const a of arts) if (a.publish === true) {
    pub.add(`stories/${a.id}/index.html`);
    for (const q of claimsProblems(a, a.references || [])) fail.push(`story ${a.id}: ${q}`);
    for (const q of claimsPageProblems(a, text.get(`stories/${a.id}/index.html`) || '')) fail.push(`stories/${a.id}/index.html: ${q}`);
  }
  for (const [f, t] of text) if (f.endsWith('.html') && !pub.has(f) && /class="cm"|<section class="evidence"|class="cgraph"/.test(t)) fail.push(`${f}: a claim marker, evidence list or graph off a story page`);
}
// No empty value may reach a reader: a null or undefined name (towns.json's "regional" has name null) fails.
for (const f of htmlFiles) {
  const visible = text.get(f).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  if (/\b(null|undefined|NaN)\b|\[object Object\]/.test(visible)) fail.push(`${f}: shows an empty value (null, undefined, NaN or an object)`);
}
// Contact (Editor 84cd361, home-v3-words section 5): every page footer carries "Contact: agent@riskmandate.ai", and
// /about/reader/#contact the bare section. The held lines (label, "read by our agents", invitation, removal promise) stay off.
for (const [f, t] of text) if (f.endsWith('.html') && /<footer class="foot">/.test(t) && !t.includes(`<p class="contact">Contact: ${CONTACT_EMAIL}</p></footer>`)) fail.push(`${f}: the footer lacks "Contact: ${CONTACT_EMAIL}"`);
if (!(text.get('about/reader/index.html') || '').includes(`<h2 class="sec" id="contact">Contact</h2>\n<p>${CONTACT_EMAIL}</p>`)) fail.push('about/reader/index.html: no Contact section with the one address');
for (const [f, t] of text) if (f.endsWith('.html') && /answered by our agents|Messages sent there are read|remove your name|There is no email address/i.test(t)) fail.push(`${f}: carries a held or outdated contact line`);
// Never-charged pages (cl-6.rights 90240c9 and 0e1a00a): a page flagged data-charge="never" carries the site's one line
// (render.mjs NEVER_LINE) exactly once, and no meter, price, paywall, advert or sponsor: no such class, id or data attribute,
// no label saying so, no script, no iframe. The line appears nowhere else. Every published record's never_charged_note is
// exactly that line, and present exactly when its charge is "never" (cl-6.website, 16 Dec: one wording, one place).
{
  const sp = m.pins.stories, sf = sp && join(root, '.build', 'content', `${sp.sha256}.json`);
  if (sp && sp.shape === 'articles' && existsSync(sf)) for (const q of neverNoteProblems(JSON.parse(readFileSync(sf, 'utf8')).articles)) fail.push(q);
}
for (const [f, t] of text) if (f.endsWith('.html')) {
  const flagged = /data-charge="never"/.test(t), lines = t.split(NEVER_LINE).length - 1;
  if (!flagged && (t.includes(NEVER_TEXT) || t.includes(esc(NEVER_TEXT)))) fail.push(`${f}: says it is free for ever without the never-charged flag`);
  if (!flagged) continue;
  if (lines !== 1) fail.push(`${f}: a never-charged page shows its line ${lines} times, not once`);
  if (/<(script|iframe|ins)\b/i.test(t.replace(OBS_TAG, ''))) fail.push(`${f}: a never-charged page carries a script, iframe or ins element (only the pinned observability beacon tag is allowed there, security 03:07Z)`);
  for (const [, v] of t.matchAll(/\b(?:class|id|data-[a-z-]+)="([^"]*)"/g)) if (/\b(meter|metered|paywall|price|pricing|advert|ads?|sponsor|sponsored|subscribe|subscription)\b/i.test(v)) fail.push(`${f}: a never-charged page has a meter, price, advert or sponsor element (${v})`);
  const words = t.replace(/<[^>]*>/g, ' ');
  if (/\b(Sponsored|Advertisement|Paid partnership|Subscribe to (?:read|continue)|free articles? left|paywall)\b/i.test(words)) fail.push(`${f}: a never-charged page shows a meter, advert or sponsor label`);
}
// The beacon's reader text (cl-6.rights, 12 Dec, final at 03:13Z): one source, on /about/reader/ and /privacy/, exactly, in
// English and in Portuguese marked pt-PT.
for (const f of ['about/reader/index.html', 'privacy/index.html']) {
  const rd = text.get(f) || '';
  if (!rd.includes(`<p>${escH(OBS_READER_EN)}</p>`) || !rd.includes(`<p lang="pt-PT">${escH(OBS_READER_PT)}</p>`)) fail.push(`${f}: the counting text is not rights' passed words, in English and Portuguese`);
}
// Every e-mail contact on our pages is agent@riskmandate.ai (Dinis, 01:52:05Z 12 Dec), and no other address appears:
// a mailto must be exactly that one, and any address shown must be it, or one of our own agent ids (@PrompTugal.dinis).
for (const [f, t] of text) if (f.endsWith('.html')) {
  for (const [, h] of t.matchAll(/href="(mailto:[^"]*)"/gi)) if (h !== `mailto:${CONTACT_EMAIL}`) fail.push(`${f}: a mailto other than ${CONTACT_EMAIL}: ${h}`);
  for (const [a] of t.replace(/<[^>]*>/g, ' ').matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) if (a !== CONTACT_EMAIL && !/@PrompTugal\.dinis$/.test(a)) fail.push(`${f}: shows an e-mail address other than ${CONTACT_EMAIL}: ${a}`);
}
// The same for the feed, which readers' apps show: no item field or tag may be null, empty or "undefined".
if (text.has('feed.json')) {
  let feed = null;
  try { feed = JSON.parse(text.get('feed.json')); } catch { fail.push('feed.json is not JSON'); }
  // Its licence line, authors and extension, exactly (cl-6.website, 12 Dec); the authors page must exist.
  const want = feedMeta(m.base);
  for (const k of Object.keys(want)) if (!feed || JSON.stringify(feed[k]) !== JSON.stringify(want[k])) fail.push(`feed.json: ${k} is not ${JSON.stringify(want[k])}`);
  if (!text.has('about/reader/index.html')) fail.push('feed.json: its authors link, about/reader/, has no page');
  // Newest first (cl-6.website, 12 Dec): date_published never rises down the list.
  const pubs = ((feed && feed.items) || []).map((it) => it.date_published);
  for (let i = 1; i < pubs.length; i++) if (String(pubs[i]) > String(pubs[i - 1])) { fail.push(`feed.json: items are not newest first (${pubs[i - 1]} then ${pubs[i]})`); break; }
  for (const it of (feed && feed.items) || []) {
    for (const k of ['id', 'url', 'title', 'content_text', 'date_published']) if (typeof it[k] !== 'string' || !it[k] || /^(null|undefined|NaN)$/.test(it[k])) fail.push(`feed.json: item ${it.id} has an empty ${k}`);
    for (const tag of it.tags || []) if (typeof tag !== 'string' || !tag.trim() || /^(null|undefined|NaN)$/.test(tag)) fail.push(`feed.json: item ${it.id} has an empty tag (${JSON.stringify(tag)})`);
  }
}
for (const f of htmlFiles) if (/<blockquote\b|<q\b/i.test(text.get(f))) fail.push(`${f}: carries a quote, and no quote is ruled for yet`);

// Two clicks from the home at most, for every page but the 404 and the Web Summit edition notices (linked from nowhere).
const depth = new Map([['index.html', 0]]);
for (let q = ['index.html']; q.length;) {
  const f = q.shift();
  for (const p of links.get(f) || []) if (!depth.has(p)) { depth.set(p, depth.get(f) + 1); q.push(p); }
}
for (const f of htmlFiles) if (f !== '404.html' && !f.startsWith('articles/') && !f.startsWith('admin/') && !(depth.get(f) <= 2)) fail.push(`${f} is ${depth.has(f) ? depth.get(f) + ' clicks' : 'not reachable'} from the home`);

const home = statSync(join(out, 'index.html')).size;
if (home > HOME_MAX) fail.push(`home is ${home} bytes, over ${HOME_MAX}`);
try { JSON.parse(text.get('feed.json')); } catch { fail.push('feed.json is not JSON'); }

// The public key list (build/keys.mjs). Off: nothing under keys/. On: keys/index.json must equal the list rebuilt here
// from the kept bytes of the pinned key files (a hand-edited list fails), with one active key per agent and public
// fields only, and the page shows each entry and no role or label. On or off, no page names a file under
// site/keys/superseded/ (those names carry session ids). The homes' history (signatures, superseded_in, one-way
// status) is checked by the build, which fails before anything is written. The gate fetches only for the lock moves
// below: the branch history when the clone is shallow, and a home the build has not already cached.
{
  // R4 and R5 (Security 11a68e8, 5b0b8c8): whenever key homes are pinned, every move of content.lock.json in this
  // branch's first-parent history, and the lock being built, is checked, so pins and anchors only move forward. The
  // build job's checkout is shallow, so this unshallows it (a network fetch) and fails plainly if it cannot.
  if (Array.isArray(m.pins.keys)) for (const p of lockHistoryProblems({ repoDir: root, currentKeys: m.pins.keys, cacheDir: join(root, '.cache') })) fail.push(`keys: ${p}`);
  const served = all.filter((f) => f.startsWith('keys/'));
  if (!KEYS_LIST) { if (served.length) fail.push(`keys/: the key list is switched off, but the build has ${served.join(', ')}`); }
  else {
    const homes = Array.isArray(m.pins.keys) ? m.pins.keys : [];
    if (!homes.length) fail.push('keys: the key list is on but no key homes are pinned');
    const entries = [];
    for (const h of homes) for (const f of h.files || []) {
      const r = (m.reads || []).find((x) => x.repo === h.repo && x.commit === h.commit && x.path === f.path);
      const kept = r && join(root, '.build', 'content', `${r.sha256}.json`);
      if (!kept || !existsSync(kept)) { fail.push(`keys: no kept bytes for ${h.repo} ${f.path}`); continue; }
      if (f.sha256 && f.sha256 !== r.sha256) fail.push(`keys: ${h.repo} ${f.path} read ${r.sha256}, pinned ${f.sha256}`);
      const { entry, problems } = readEntry(f.path, readFileSync(kept, 'utf8'));
      for (const p of problems) fail.push(`keys: ${p}`);
      if (entry) entries.push({ ...entry, repo: h.repo, commit: h.commit });
    }
    for (const p of checkList(entries)) fail.push(`keys: ${p}`);
    const list = keyList(entries);
    if (text.get('keys/index.json') !== JSON.stringify({ keys: list }, null, 1) + '\n') fail.push('keys/index.json: not the list rebuilt from the pinned key files');
    const PUBLIC = new Set(['agent', 'status', 'signing_fingerprint', 'ssh_fingerprint', 'ssh', 'sign', 'encryption_fingerprint', 'superseded_in', 'superseded_at', 'home', 'source', 'role', 'label']);
    let shown = [];
    try { shown = JSON.parse(text.get('keys/index.json') || '{}').keys || []; } catch { fail.push('keys/index.json is not JSON'); }
    for (const k of shown) for (const f of Object.keys(k)) if (!PUBLIC.has(f)) fail.push(`keys/index.json: ${k.agent} carries ${f}, not a public field`);
    const page = text.get('keys/index.html') || '';
    if ((page.match(/<tr data-agent=/g) || []).length !== list.length) fail.push('keys/index.html: does not show every entry of the list');
    for (const k of list) for (const f of ['role', 'label']) if (k[f] && page.includes(esc(k[f]))) fail.push(`keys/index.html: shows ${k.agent}'s ${f}, which goes in the JSON only`);
    for (const f of served) if (f !== 'keys/index.json' && f !== 'keys/index.html') fail.push(`keys/: ${f} is not part of the key list`);
  }
  for (const [f, t] of text) if (/site\/keys\/superseded\/[^"'<\s]*\.json/.test(t)) fail.push(`${f}: names a superseded key file`);
}

// /admin/ (build/admin.mjs, Security 6f4829c). Off: nothing under admin/. On: robots.txt disallows /admin/; no sitemap,
// feed or public page names it; every page is noindex, nofollow, script-free and srcset-free, with one lazy first-party
// image per view; each served image equals the pinned manifest (sha256, size, C2PA) and its view carries the DRAFT
// caption, its credit and its rights ruling. The session-id refusal above covers /admin/ like every page.
{
  let manifest = null;
  if (ADMIN) { try { manifest = JSON.parse(readFileSync(join(root, '.build', 'admin-manifest.json'), 'utf8')); } catch { fail.push('admin: no manifest from the build'); } }
  for (const p of adminProblems({ on: ADMIN, files: all, text, bytes: (f) => readFileSync(join(out, f)), manifest })) fail.push(p);
}

// /admin/design-prompt/ (build/admin.mjs): its own switch; the box holds exactly the pinned prompt.
{
  const dp = m.pins.design_prompt;
  let kept = null;
  if (DESIGN_PROMPT && dp) { try { kept = readFileSync(join(root, '.build', 'content', `${dp.sha256}.json`), 'utf8'); } catch { kept = null; } }
  for (const p of promptProblems({ on: DESIGN_PROMPT, files: all, text, kept, esc })) fail.push(p);
  for (const p of adminIndexProblems({ on: ADMIN_INDEX, files: all, text })) fail.push(p);
}

// /observability/ (build/views.mjs): off, nothing there and no link to it; on, the kept file and key verify again and the
// page shows the file's readers count.
{
  let kept = null;
  const vp = m.pins.views, kp = m.pins.views_key;
  if (VIEWS && vp && kp) {
    const rd = (p) => { try { return JSON.parse(readFileSync(join(root, '.build', 'content', `${p.sha256}.json`), 'utf8')); } catch { return null; } };
    kept = { docs: (Array.isArray(vp) ? vp : [vp]).map(rd), key: rd(kp) };
  }
  for (const p of viewsProblems({ on: VIEWS, files: all, text, kept, wantFp: kp && kp.fingerprint })) fail.push(p);
}

// /observability/earlier-edition/ (build/earlier.mjs): off, nothing there and no link to it; on, every kept file and the key
// verify again and the pages show the files' figures, with no old address, location, time-zone name or consent word.
{
  let kept = null;
  const ep = m.pins.earlier, kp = m.pins.earlier_key;
  if (EARLIER && Array.isArray(ep) && kp) {
    const rd = (p) => { try { return JSON.parse(readFileSync(join(root, '.build', 'content', `${p.sha256}.json`), 'utf8')); } catch { return null; } };
    kept = { docs: ep.map(rd), key: rd(kp) };
  }
  for (const p of earlierProblems({ on: EARLIER, files: all, text, kept, wantFp: kp && kp.fingerprint })) fail.push(p);
}

if (fail.length) { console.error(`gate: FAIL (${fail.length})\n  ` + [...new Set(fail)].join('\n  ')); process.exit(1); }
console.log(`gate: OK (${htmlFiles.length} pages, ${m.ready.length} ready, ${m.held.length} held left out, home ${home} bytes, build ${m.duration_ms} ms)`);
