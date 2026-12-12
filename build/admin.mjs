// /admin/: Dinis's decision pages and review images (option B), unlisted. cl-6.website, 7 Dec 2026, to cl-6.security's
// conditions in PrompTugal__Agent__Security 6f4829c (findings.md, 2026-12-07T00:27Z) and cl-6.decisions c93319c.
//
// Unlisted, not private: the vault's read key is public, so nothing goes here that may not be public. Pages carry
// noindex, nofollow; robots.txt disallows /admin/; nothing public links here; no sitemap or feed entry; no script.
// Images are served byte-identical from a dedicated vault at a pinned version (no resize, no re-encode; C2PA intact),
// each checked against the pinned manifest, one per view, with an HTML caption. Decision pages come from
// cl-6.decisions' pinned records, showing named fields only; any value naming a session is dropped.
//
// The switch is OFF. Off, the build writes nothing under admin/ and the gate fails if anything is there.
import { createHash } from 'node:crypto';
import { ADMIN_FOOT_LINK } from './render.mjs';

export const ADMIN = false;

// /admin/design-prompt/ (Dinis, cl-6.homepage session, event 9f21f1aa, 02:50:09Z: "can you create a page on the admin
// section and then link it to me of a prompt for ChatGPT?"). Its own switch, on, independent of the decisions, images and
// vault parts above. The text is pinned in content.lock.json as design_prompt (cl-6.homepage's notes) and shown from the
// line "You are a senior editorial designer" to the end, escaped, in a read-only box: select all, then copy. No script.
export const DESIGN_PROMPT = true;
export const PROMPT_PAGE = 'admin/design-prompt/index.html';
export const PROMPT_START = 'You are a senior editorial designer';
export function promptText(md) {
  const i = typeof md === 'string' ? md.indexOf(PROMPT_START) : -1;
  if (i < 0 || (i > 0 && md[i - 1] !== '\n')) throw new Error(`design prompt: no line starting "${PROMPT_START}"`);
  return md.slice(i);
}
export const promptPage = (text, pin, esc) => `<article class="prose"><h1>Design prompt for ChatGPT</h1>
<p class="meta">From cl-6.homepage's notes: <code>${esc(pin.path)}</code> in <code>${esc(pin.repo)}</code> at commit <code>${esc(pin.commit.slice(0, 7))}</code>. Select all the text in the box, then copy it.</p>
<textarea class="prompt" readonly rows="30" aria-label="The prompt">${esc(text)}</textarea></article>`;
// The gate for that page: there exactly when its switch is on, noindex and nofollow, no script, /admin/ disallowed in
// robots.txt, named by no public page, sitemap or feed, and its box holding exactly the pinned text, escaped.
export function promptProblems({ on, files, text, kept, esc }) {
  const out = [];
  const page = text.get(PROMPT_PAGE);
  if (!on) { if (files.includes(PROMPT_PAGE)) out.push(`${PROMPT_PAGE}: built while its switch is off`); return out; }
  if (!page) return [`${PROMPT_PAGE}: its switch is on but the page is missing`];
  if (!page.includes(ROBOTS_META)) out.push(`${PROMPT_PAGE}: no noindex, nofollow`);
  if (/<script/i.test(page)) out.push(`${PROMPT_PAGE}: carries a script`);
  if (!/^Disallow: \/admin\/$/m.test(text.get('robots.txt') || '')) out.push('robots.txt: no "Disallow: /admin/"');
  for (const f of ['sitemap.xml', 'feed.json']) if (/\/admin\//.test(text.get(f) || '')) out.push(`${f}: names /admin/`);
  for (const [f, t] of publicText(text)) if (!f.startsWith('admin/') && f.endsWith('.html') && /href="[^"]*admin\//.test(t)) out.push(`${f}: a public page links to /admin/`);
  // Nor names it anywhere, inline CSS and comments included (cl-6.security and cl-6.website, 03:09Z).
  for (const [f, t] of publicText(text)) if (!f.startsWith('admin/') && f !== 'robots.txt' && /admin\//.test(t)) out.push(`${f}: a public file names admin/`);
  if (typeof kept !== 'string') return [...out, `${PROMPT_PAGE}: no kept copy of the pinned prompt to check against`];
  const box = (/<textarea class="prompt" readonly rows="30" aria-label="The prompt">([\s\S]*?)<\/textarea>/.exec(page) || [])[1];
  if (box !== esc(promptText(kept))) out.push(`${PROMPT_PAGE}: the box is not the pinned prompt, escaped`);
  return out;
}

export const IMAGE_PATH = /^[a-z0-9][a-z0-9._-]{0,80}\.(png|jpe?g|webp)$/;
const SHA64 = /^[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SESSIONISH = /session_0[0-9A-Za-z]|claude\.ai\/code|\btrig_[A-Za-z0-9]{6,}|\bcse_[A-Za-z0-9]{6,}/;
// The manifest fields from cl-6.images and cl-6.vault. Every one is required; a missing rights ruling fails the build.
export const MANIFEST_FIELDS = ['path', 'sha256', 'size', 'c2pa', 'job_id', 'model', 'credit', 'story_id', 'verification_level', 'rights_ruling', 'date'];

// One manifest entry: every field present and of the right kind. Extra fields are allowed and never served.
export function checkManifestEntry(m, i = 0) {
  const at = `admin manifest entry ${i}${m && m.path ? ` (${m.path})` : ''}`;
  const out = [];
  if (!m || typeof m !== 'object' || Array.isArray(m)) return [`${at}: not an object`];
  for (const f of MANIFEST_FIELDS) if (m[f] === undefined || m[f] === null || m[f] === '') out.push(`${at}: no ${f}`);
  if (m.path !== undefined && !IMAGE_PATH.test(m.path)) out.push(`${at}: path is not a plain image file name`);
  if (m.sha256 !== undefined && !SHA64.test(m.sha256)) out.push(`${at}: sha256 is not 64 hex`);
  if (m.size !== undefined && !(Number.isInteger(m.size) && m.size > 0 && m.size <= 15 * 1024 * 1024)) out.push(`${at}: size is not a whole number of bytes up to 15 MB`);
  if (m.c2pa !== undefined && m.c2pa !== true) out.push(`${at}: c2pa is not true`);
  if (m.verification_level !== undefined && ![1, 2, 3, 4].includes(m.verification_level)) out.push(`${at}: verification_level is not 1 to 4`);
  if (m.date !== undefined && !DATE.test(m.date)) out.push(`${at}: date is not YYYY-MM-DD`);
  if (m.rights_ruling !== undefined && (typeof m.rights_ruling !== 'string' || !m.rights_ruling.trim())) out.push(`${at}: no rights clearance (rights_ruling)`);
  for (const f of ['job_id', 'model', 'credit', 'story_id', 'rights_ruling']) if (typeof m[f] === 'string' && SESSIONISH.test(m[f])) out.push(`${at}: ${f} names a session`);
  return out;
}
export function checkManifest(list) {
  if (!Array.isArray(list) || !list.length) return ['admin manifest: not a non-empty list'];
  const out = list.flatMap((m, i) => checkManifestEntry(m, i));
  const seen = new Set();
  for (const m of list) { if (seen.has(m.path)) out.push(`admin manifest: ${m.path} twice`); seen.add(m.path); }
  return out;
}

// C2PA present: the manifest store's container for each format (PNG caBX chunk; JPEG APP11 JUMBF with a c2pa box;
// WebP C2PA chunk). This checks presence only; the bytes are served unchanged, so the manifest stays as signed.
export function hasC2pa(buf, path) {
  const ext = path.split('.').pop().toLowerCase();
  if (ext === 'png') {
    if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) return false;
    for (let o = 8; o + 8 <= buf.length;) {
      const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8);
      if (type === 'caBX') return true;
      if (type === 'IEND') return false;
      o += 12 + len;
    }
    return false;
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    if (buf[0] !== 0xff || buf[1] !== 0xd8) return false;
    for (let o = 2; o + 4 <= buf.length && buf[o] === 0xff;) {
      const marker = buf[o + 1], len = buf.readUInt16BE(o + 2);
      if (marker === 0xda) return false; // image data starts: no more metadata segments
      if (marker === 0xeb) { const seg = buf.subarray(o + 4, o + 2 + len); if (seg.includes('jumb', 0, 'latin1') && seg.includes('c2pa', 0, 'latin1')) return true; }
      o += 2 + len;
    }
    return false;
  }
  if (ext === 'webp') {
    if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') return false;
    for (let o = 12; o + 8 <= buf.length;) {
      const type = buf.toString('latin1', o, o + 4), len = buf.readUInt32LE(o + 4);
      if (type === 'C2PA') return true;
      o += 8 + len + (len % 2);
    }
    return false;
  }
  return false;
}

// Each image's bytes against its manifest entry: sha256, size and C2PA.
export function checkImageBytes(m, buf) {
  const out = [];
  if (buf.length !== m.size) out.push(`admin/images/${m.path}: ${buf.length} bytes, the manifest says ${m.size}`);
  const sha = createHash('sha256').update(buf).digest('hex');
  if (sha !== m.sha256) out.push(`admin/images/${m.path}: sha256 ${sha}, the manifest says ${m.sha256}`);
  if (!hasC2pa(buf, m.path)) out.push(`admin/images/${m.path}: no C2PA manifest found`);
  return out;
}

// The vault read. The vault does not exist yet (it is created on Dinis's vault-name line), so there is no reader:
// turning the switch on without one fails the build plainly. The reader, when built, fetches only from the pinned
// host and version with the published read key, and goes to cl-6.security first.
export async function readVault() {
  throw new Error('admin: the vault reader is not built yet (it waits on the vault and cl-6.security\'s review)');
}

// Decision pages: named fields only, from cl-6.decisions' pinned records. A value that names a session is dropped.
// Dinis's verbatim words are not shown: the site has no quote ruling yet (the gate refuses quotes), so a page gives the
// recorded decision and summary only.
const LEVEL = { 1: 'Drafted by agents', 2: 'Checked by agents', 3: 'Reviewed by a person', 4: 'Verified by two or more people' };
const clean = (v) => (typeof v === 'string' && !SESSIONISH.test(v) ? v : '');
export function decisionView(r) {
  return { id: clean(r.id), item: clean(r.item), decision: clean(r.decision), summary: clean(r.summary), decided_by: clean(r.decided_by), at: clean(r.at), status: clean(r.status), kind: clean(r.kind) };
}
export const DECISION_ID = /^[0-9]{4}-[0-9]{2}-[0-9]{2}__[a-z0-9-]{1,80}$/;

// The public files as the gate reads them for "names admin/": the home with its one footer link to /admin/ taken out,
// once, and only from inside its footer (Dinis 13:29:23Z, event ced972fc). Every other public file is read whole.
export function publicText(text) {
  const home = text.get('index.html');
  if (typeof home !== 'string') return text;
  const foot = /<footer class="foot">[\s\S]*?<\/footer>/.exec(home);
  if (!foot || !foot[0].includes(ADMIN_FOOT_LINK)) return text;
  const out = new Map(text);
  out.set('index.html', home.slice(0, foot.index) + foot[0].replace(ADMIN_FOOT_LINK, '') + home.slice(foot.index + foot[0].length));
  return out;
}
// The pages. depth: admin/ is 1, admin/decisions/<id>/ and admin/images/<name>/ are 3.
export const ROBOTS_META = '<meta name="robots" content="noindex, nofollow">';
export const DRAFT = 'DRAFT, not for publication';
export function adminIndex({ decisions, images, esc }) {
  return `<header class="ph"><h1>Admin</h1><p class="lede">Unlisted pages for review: decisions as recorded by cl-6.decisions, and draft images awaiting review. Nothing here is published news.</p></header>
<section aria-labelledby="ad-h"><h2 id="ad-h" class="sec">Decisions</h2><ul class="dense">${decisions.map((d) => `<li><a href="decisions/${esc(d.id)}/">${esc(d.item || d.id)}</a> <span class="meta">${esc(d.decision)} · ${esc((d.at || '').slice(0, 10))}</span></li>`).join('')}</ul></section>
<section aria-labelledby="ai-h"><h2 id="ai-h" class="sec">Review images</h2><ul class="dense">${images.map((m) => `<li><a href="images/${esc(m.path.replace(/\.[^.]+$/, ''))}/">${esc(m.path)}</a> <span class="meta">${esc(DRAFT)} · story ${esc(m.story_id)} · ${esc(m.date)}</span></li>`).join('')}</ul></section>`;
}
export function decisionPage(d, esc) {
  return `<article class="prose"><p class="meta">Decision ${esc(d.id)} · ${esc(d.kind)} · ${esc(d.status)}</p><h1>${esc(d.item)}</h1>
<p><strong>Decision:</strong> ${esc(d.decision)}</p>${d.summary ? `<p>${esc(d.summary)}</p>` : ''}
<p class="meta">Decided by ${esc(d.decided_by)} · recorded ${esc(d.at)}</p><p class="meta"><a href="../../">Admin</a></p></article>`;
}
export function imagePage(m, esc) {
  return `<article class="prose"><figure class="adm"><img src="../${esc(m.path)}" alt="Draft image for story ${esc(m.story_id)}, awaiting review" loading="lazy" decoding="async"><figcaption><strong>${esc(DRAFT)}</strong><br>${esc(m.credit)}<br>Rights: ${esc(m.rights_ruling)}<br>${esc(LEVEL[m.verification_level])} · ${esc(m.date)} · story ${esc(m.story_id)}</figcaption></figure><p class="meta"><a href="../../">Admin</a></p></article>`;
}

// The gate's checks on the built site, shared with the self-test. files: every path under dist; text: path to text;
// bytes(path): a file's bytes; manifest: the pinned image manifest (or null when the switch is off).
export function adminProblems({ on, files, text, bytes, manifest }) {
  const out = [];
  // The design prompt page has its own switch and its own checks (promptProblems).
  const adm = files.filter((f) => f.startsWith('admin/') && f !== PROMPT_PAGE);
  const robots = text.get('robots.txt') || '';
  if (!on) {
    // Off, the /admin/ index may be there under its own switch (adminIndexProblems checks it).
    const rest = adm.filter((f) => f !== ADMIN_INDEX_PAGE);
    if (rest.length) out.push(`admin/: the section is switched off, but the build has ${rest.slice(0, 3).join(', ')}${rest.length > 3 ? ' and more' : ''}`);
    return out;
  }
  if (!/^Disallow: \/admin\/$/m.test(robots)) out.push('robots.txt: no "Disallow: /admin/"');
  for (const f of ['sitemap.xml', 'feed.json']) if (/\/admin\//.test(text.get(f) || '')) out.push(`${f}: names /admin/`);
  for (const [f, t] of publicText(text)) if (!f.startsWith('admin/') && f.endsWith('.html') && /href="[^"]*admin\//.test(t)) out.push(`${f}: a public page links to /admin/`);
  const pages = adm.filter((f) => f.endsWith('.html'));
  for (const f of pages) {
    const t = text.get(f) || '';
    if (!t.includes(ROBOTS_META)) out.push(`${f}: no noindex, nofollow`);
    if (/<script/i.test(t)) out.push(`${f}: carries a script`);
    if (/srcset=/i.test(t)) out.push(`${f}: has srcset (images are served as the one pinned file)`);
    for (const [, src] of t.matchAll(/<img\b[^>]*\bsrc="([^"]*)"/g)) if (/^[a-z]+:/i.test(src) || src.startsWith('//')) out.push(`${f}: an image from outside the site`);
    if ((t.match(/<img\b/g) || []).length > 1) out.push(`${f}: more than one image in a view`);
    for (const img of t.match(/<img\b[^>]*>/g) || []) if (!/\bloading="lazy"/.test(img)) out.push(`${f}: an image without loading="lazy"`);
  }
  const served = adm.filter((f) => /^admin\/images\/[^/]+$/.test(f));
  const byPath = new Map((manifest || []).map((m) => [m.path, m]));
  for (const f of served) {
    const m = byPath.get(f.slice('admin/images/'.length));
    if (!m) { out.push(`${f}: not in the pinned manifest`); continue; }
    out.push(...checkImageBytes(m, bytes(f)));
  }
  for (const m of manifest || []) {
    if (!served.includes(`admin/images/${m.path}`)) out.push(`admin/images/${m.path}: in the manifest but not served`);
    const view = text.get(`admin/images/${m.path.replace(/\.[^.]+$/, '')}/index.html`) || '';
    if (!view.includes(`<strong>${DRAFT}</strong>`)) out.push(`admin/images/${m.path}: its view has no "${DRAFT}" caption`);
    if (!rightsAndCredit(view, m)) out.push(`admin/images/${m.path}: its caption lacks the credit or the rights ruling`);
  }
  out.push(...checkManifest(manifest));
  return out;
}
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rightsAndCredit = (view, m) => view.includes(escHtml(m.credit)) && view.includes(`Rights: ${escHtml(m.rights_ruling)}`);

// /admin/ index (Dinis, cl-6.homepage's session, 13:21:06Z, event ded4d4d6: "we also need the admin section"; cl-6.website
// 13:22Z). Its own switch, on, independent of the decisions, images and vault parts above (ADMIN). Unlisted: noindex,
// nofollow, robots-disallowed, no beacon; linked once from the home footer (Dinis 13:29:23Z, event ced972fc) and named by
// no other public page. Plain labels for our own use; no public words. It
// lists the admin pages, the page-view pages, the strategy, the data site and its feeds, our feed, and the build's own
// status. Outbound, it may link only ADMIN_INDEX_LINKS (and our first-party data site).
// The decisions and images part (ADMIN) has its own index at the same path; the two are merged before ADMIN is turned on,
// and the build refuses both switches on together until then.
export const ADMIN_INDEX = true;
export const ADMIN_INDEX_PAGE = 'admin/index.html';
export const ADMIN_STRATEGY = 'https://newsroom.sgit.ai/articles/promptugal-strategy.md';
// Design rounds (cl-6.newsroom.designer's mocks, named by cl-6.homepage 13:23Z and cl-6.website 13:25Z): GitHub links only,
// no copies.
export const ADMIN_DESIGN = [
  ['https://github.com/PrompTugal/PrompTugal__News__Newsroom/blob/dev/design/homepage/preview-1280.png', 'Home v3 mock (built)'],
  ['https://github.com/PrompTugal/PrompTugal__News__Newsroom/tree/review/cl-6.newsroom.designer/4d1e5b5/design/homepage', 'Round 1: A Signal, B Town by town, C Front page'],
  ['https://github.com/PrompTugal/PrompTugal__News__Newsroom/tree/review/cl-6.newsroom.designer/c086c22/design/homepage', 'Round 2 on B: B1 Postcard, B2 Tile map'],
];
// The source register and the data API index on data.promptugal.news (cl-6.data, 13:23Z, as of News__Data 7372e6a).
const DS = 'https://data.promptugal.news/';
export const ADMIN_REGISTER = [
  // The register's not-read and gaps pages wait for a ruling: the site-wide rule links only cleared /sources/<id>/ pages.
  [`${DS}sources/`, 'Source register'], [`${DS}api/v1/sources/index.json`, 'Register, JSON'],
];
export const ADMIN_API = [[`${DS}api/v1/index.json`, 'API index'], [`${DS}api/v1/openapi.json`, 'OpenAPI'], [`${DS}api/v1/README.md`, 'API README']];
export const ADMIN_INDEX_LINKS = [ADMIN_STRATEGY, ...ADMIN_DESIGN.map(([h]) => h)];
const li = (href, label, note, esc) => `<li><a href="${esc(href)}">${esc(label)}</a>${note ? ` <span class="meta">${esc(note)}</span>` : ''}</li>`;
export function adminIndexPage({ prompt, views, earlier, feeds, status, esc }) {
  const st = [
    ['Site commit', status.site ? status.site.slice(0, 12) : 'not known'],
    ['Built', status.builtAt],
    ['Editor articles.json', status.editor ? status.editor.slice(0, 12) : 'not pinned'],
    ['News__Data', status.data ? `${status.data.slice(0, 12)}, read ${status.dataAsOf || 'not known'}` : 'not pinned'],
  ];
  return `<article class="prose admin"><h1>Admin</h1>
<p class="meta">Unlisted: not indexed, and linked only from the home page's footer.</p>
<h2 class="sec" id="pages">Pages</h2>
<ul>${prompt ? li('design-prompt/', 'Design prompt for ChatGPT', '', esc) : ''}${views ? li('../observability/', 'Page views by day', '', esc) : ''}${earlier ? li('../observability/earlier-edition/', 'Page views, earlier edition (6 Nov to 4 Dec 2026)', '', esc) : ''}</ul>
<h2 class="sec" id="strategy">Strategy</h2>
<ul>${li(ADMIN_STRATEGY, 'PrompTugal.news strategy', 'newsroom.sgit.ai', esc)}</ul>
<h2 class="sec" id="design">Design rounds</h2>
<ul>${ADMIN_DESIGN.map(([h, l]) => li(h, l, 'GitHub', esc)).join('')}</ul>
<h2 class="sec" id="sources">Sources</h2>
<ul>${ADMIN_REGISTER.map(([h, l]) => li(h, l, '', esc)).join('')}</ul>
<h2 class="sec" id="feeds">Feeds</h2>
<ul>${li(DS, 'Data site', 'data.promptugal.news', esc)}${ADMIN_API.map(([h, l]) => li(h, l, '', esc)).join('')}${feeds.map((f) => li(f.href.startsWith('http') ? f.href : `../${f.href}`, f.name, f.href.startsWith('http') ? '' : 'this site', esc)).join('')}</ul>
<h2 class="sec" id="build">Build</h2>
<table class="tbl"><tbody>${st.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td><code>${esc(v)}</code></td></tr>`).join('')}</tbody></table></article>`;
}
// The gate for the index: there exactly when its switch is on; noindex, nofollow; no script (so no beacon); robots-
// disallowed; linked exactly once from the home footer and named by no other public page (off, the home has no link);
// outbound links only the allowed ones (first-party data site links are allowed by the site-wide rule).
export function adminIndexProblems({ on, files, text }) {
  const out = [];
  const page = text.get(ADMIN_INDEX_PAGE);
  const home = text.get('index.html') || '';
  const footLinks = home.split(ADMIN_FOOT_LINK).length - 1;
  if (!on) {
    if (files.includes(ADMIN_INDEX_PAGE)) out.push(`${ADMIN_INDEX_PAGE}: built while its switch is off`);
    if (footLinks) out.push('index.html: links /admin/ while the index is switched off');
    return out;
  }
  if (!page) return [`${ADMIN_INDEX_PAGE}: its switch is on but the page is missing`];
  // The home links /admin/ exactly once, in its footer; no other public page links or names it (publicText).
  const foot = (/<footer class="foot">[\s\S]*?<\/footer>/.exec(home) || [''])[0];
  if (footLinks !== 1 || !foot.includes(ADMIN_FOOT_LINK)) out.push(`index.html: the home footer links /admin/ ${footLinks} times, not exactly once in its footer`);
  if (!page.includes(ROBOTS_META)) out.push(`${ADMIN_INDEX_PAGE}: no noindex, nofollow`);
  if (/<script/i.test(page)) out.push(`${ADMIN_INDEX_PAGE}: carries a script`);
  if (!/^Disallow: \/admin\/$/m.test(text.get('robots.txt') || '')) out.push('robots.txt: no "Disallow: /admin/"');
  for (const [f, t] of publicText(text)) if (!f.startsWith('admin/') && f !== 'robots.txt' && /admin\//.test(t)) out.push(`${f}: a public file names admin/`);
  return out;
}
