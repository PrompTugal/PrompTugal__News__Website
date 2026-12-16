// Page templates: plain functions that return HTML strings. Every internal link is relative, so the site works
// under any base path (GitHub Pages' project address today, the domain later). The only JavaScript is VIDEO_SCRIPT.
import { createHash } from 'node:crypto';
import { DATE_LABELS } from './content.mjs';
import { claimsBody, claimsEvidence } from './claims.mjs';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Town display names come only from the Editor's pinned lets/towns.json (the build fails on a town missing there).
let TOWNS = {};
export const setTowns = (t) => { TOWNS = t; };
export const townName = (id) => TOWNS[id].name;
const fmtDate = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
  if (!m) return esc(d);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
};
// What a reference's date is, by its date_kind, in the Editor's words (the table lives in content.mjs).
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmtMonth = (ym) => { const m = /^(\d{4})-(\d{2})$/.exec(ym || ''); return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : esc(ym); };
const time = (d) => `<time datetime="${esc(d)}">${fmtDate(d)}</time>`;
const paras = (t) => String(t || '').split(/\n\s*\n/).map((p) => `<p>${esc(p.trim())}</p>`).join('\n');

// The showreel (Dinis, via cl-6.homepage): nothing loads from YouTube until the reader taps; then this one inline
// script makes a sandboxed youtube-nocookie iframe. The gate pins this script's sha256; changing it means changing the gate.
export const VIDEO_ID = '7il8pK2gzaw';
export const VIDEO_SCRIPT = `document.getElementById('showreel-play').addEventListener('click',function(){var f=document.createElement('iframe');f.src='https://www.youtube-nocookie.com/embed/${VIDEO_ID}?rel=0';f.title='PrompTugal showreel';f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation allow-popups');f.setAttribute('allow','encrypted-media; picture-in-picture; fullscreen');f.setAttribute('referrerpolicy','strict-origin-when-cross-origin');f.setAttribute('allowfullscreen','');this.replaceWith(f);});`;
const b64sha = (t) => createHash('sha256').update(t, 'utf8').digest('base64');

// Content Security Policy as a meta tag: nothing from another host, except the showreel frame on the home.
const csp = ({ script, base }) => [
  "default-src 'none'", "img-src 'self'", "style-src 'unsafe-inline'", "form-action 'none'",
  `base-uri ${base ? new URL(base).origin : "'none'"}`,
  `script-src 'self'${script ? ` 'sha256-${b64sha(script)}'` : ''}`, "connect-src 'self' https://dev.send.sgraph.ai",
  ...(script ? ['frame-src https://www.youtube-nocookie.com'] : []),
].join('; ');

// Page frame (design v3.4, design/pages): the same masthead and footer on every page. The nav marks the current
// section with aria-current; the home passes the "layout" grid, story pages their own column.
const NAV = [['', 'This week', 'home'], ['regions/', 'Regions', 'regions'], ['weeks/', 'Weeks', 'weeks'], ['about/', 'About', 'about']];
// The PrompTugal.news sites bar (Dinis, 3 Dec 2026 12:16Z; design/sitesbar/ptsb.html, cl-6.website.designer 30b3a51):
// first in the body after the skip link, on every page. News is this site (relative home; aria-current marks the
// site, not the page); the other four are fixed links the gate allows only here. Plain links: no script, no previews.
const SITES = [['https://data.promptugal.news/', 'Data'], ['https://weather.promptugal.news/', 'Weather'], ['https://videos.promptugal.news/', 'Videos'], ['https://civic.promptugal.news/', 'Civic']];
const sitesBar = (up) => `<nav class="ptsb" aria-label="The PrompTugal.news sites"><div class="in"><span class="wm">Promp<b>T</b><i>ugal</i>.news <span>sites</span></span><ul><li><a href="${up || './'}" aria-current="true">News</a></li>${SITES.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ul></div></nav>`;
// The home footer's one link to /admin/ (Dinis, cl-6.homepage's session, 13:29:23Z, event ced972fc: "admin linked from the
// home page"). Only the home (depth 0) may carry it; the gate (build/admin.mjs) allows it there exactly once and nowhere else.
export const ADMIN_FOOT_LINK = ' · <a href="admin/">Admin</a>';
export function page({ title, depth, body, css, desc = '', base = '', script = '', mainClass = '', section = '', noindex = false, mast = '', adminLink = false }) {
  const up = '../'.repeat(depth);
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${esc(csp({ script, base }))}">
${base ? `<base href="${esc(base)}">\n` : ''}<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">\n` : ''}${noindex ? `<meta name="robots" content="${noindex === true ? 'noindex' : esc(noindex)}">\n` : ''}<link rel="alternate" type="application/feed+json" href="${up}feed.json" title="PrompTugal.news">
<style>${css}</style>
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
${sitesBar(up)}
<div class="w">
${mast || `<header class="mast"><a class="brand" href="${up || './'}">PrompTugal.news</a>
<nav aria-label="Site">${NAV.map(([href, label, key]) => `<a href="${up}${href || (up ? '' : './')}"${key === section ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav></header>`}
<main id="main"${mainClass ? ` class="${esc(mainClass)}"` : ''}>
${body}
</main>
<footer class="foot"><p>PrompTugal.news writes every story in its own words from official sources; each story ends with its references.</p>
<div class="row"><p class="small"><a href="${up}about/">About</a> · <a href="${up}sources/">Sources and coverage</a> · <a href="${up}privacy/">Privacy</a> · <a href="${up}feed.json">Feed</a>${adminLink && depth === 0 ? ADMIN_FOOT_LINK : ''}</p></div>
${CONTACT_FOOT}</footer>
</div>
${(typeof noindex === 'string' && /nofollow/.test(noindex)) ? '' : `<script src="${up}assets/obs/obs.js" defer></script>\n`}${script ? `<script>${script}</script>\n` : ''}</body>
</html>
`;
}

const storyLink = (s, up) => `${up}stories/${s.id}/`;
const townLink = (t, up) => `${up}towns/${t}/`;
const regionLink = (r, up) => `${up}regions/${slug(r)}/`;
let NO_PAGE_REGIONS = [];
// Regions that have a page (they have stories); a town page links its region only if it has one.
let REGION_PAGES = new Set();
export const setRegionPages = (names) => { REGION_PAGES = new Set(names); };
export const setNoPageRegions = (list) => { NO_PAGE_REGIONS = list; };
// A regional story is labelled by all its regions joined with " · " (s32 "Lisboa e Vale do Tejo · Algarve").
const regionLinks = (s, up) => (s.regions || [s.region]).map((r) => (NO_PAGE_REGIONS.includes(r) ? esc(r) : `<a href="${regionLink(r, up)}">${esc(r)}</a>`)).join(s.town === 'regional' ? ' · ' : ', ');
// The date a story is shown by: when the news broke. A data story whose news_date is not a publication date says
// what it is ("dataset updated 29 November 2026", "first read by us 2 December 2026").
const NEWS_KIND_WORDS = { 'first read': 'first read by us' };
const storyDate = (s) => (s.news_date ? `${s.news_date_kind && s.news_date_kind !== 'published' ? `${esc(NEWS_KIND_WORDS[s.news_date_kind] || s.news_date_kind)} ` : ''}${time(s.news_date)}` : time(s.date));
// "Faro · Évora": every town a story is about, each linked to its page; "national" reads "Portugal" and has no page.
// A regional story (town "regional") is shown by its region's name, which the region links that follow carry.
const townLinks = (s, up) => (s.town === 'regional' ? '' : (s.towns || [s.town]).map((t) => (t === 'national' ? esc(townName(t)) : `<a href="${townLink(t, up)}">${esc(townName(t))}</a>`)).join(' · ') + ' · ');

// Cards and labels (design v3.4). Region colours come from build/map/places.json (checked as #rrggbb hex).
let COLOURS = {};
export const setColours = (c) => { COLOURS = c; };
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtShort = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${Number(m[3])} ${SHORT[Number(m[2]) - 1]} ${m[1]}` : esc(d); };
const timeShort = (d) => `<time datetime="${esc(d)}">${fmtShort(d)}</time>`;
const cardDate = (s) => (s.news_date ? `${s.news_date_kind && s.news_date_kind !== 'published' ? `${esc(NEWS_KIND_WORDS[s.news_date_kind] || s.news_date_kind)} ` : ''}${timeShort(s.news_date)}` : timeShort(s.date));
// "AI, Tech and Cyber" (Dinis chose option A, 3 Dec 2026; design/topics/, cl-6.website.designer 392cf30): stories
// outside Portugal carry a neutral slate bar, not a region colour, and the kicker "International · <body>", where the
// body is the bracketed short name of the first credited (else first linked) reference, or its whole name.
export const TOPIC = { slug: 'ai-tech-cyber', name: 'AI, Tech and Cyber', colour: '#3d4452' };
const isIntl = (s) => s.town === 'international';
const intlBody = (s) => {
  const refs = (s.sources || []).filter((x) => x.url && x.name && x.use !== 'our_record');
  const r = refs.find((x) => x.use === 'credited') || refs[0];
  if (!r) return '';
  const m = /\(([^()]{1,30})\)\s*$/.exec(r.name);
  return m ? m[1] : r.name;
};
const intlLabel = (s) => { const b = intlBody(s); return `${esc(s.region)}${b ? ` · ${esc(b)}` : ''}`; };
const colourOf = (s) => (isIntl(s) ? TOPIC.colour : COLOURS[(s.regions || [s.region])[0]] || '');
const cvar = (s) => (colourOf(s) ? ` style="--c:${colourOf(s)}"` : '');
// "Region · Town"; a story over several regions, or a regional one, is labelled by its regions; national is Portugal.
// An opinion piece (Editor c2bcdd0, section 7) carries "Opinion · <author>" in place of its place, everywhere.
const opinionKicker = (s) => (s.kind === 'opinion' && s.author ? `Opinion · ${esc(s.author)}` : '');
// Analysis and report (Editor, 12 Dec 09:24Z): "Analysis · <byline names>" and "Report"; the label sits in place of the
// place, as an opinion's does.
const kindKicker = (s) => opinionKicker(s) || (s.kind === 'analysis' && Array.isArray(s.byline) && s.byline.length ? `Analysis · ${esc(bylineNames(s.byline))}` : s.kind === 'report' ? 'Report' : '');
// Names joined as the Editor gave them: "A", "A and B", "A, B and C".
export const bylineNames = (list) => { const n = list.map((b) => b.name); return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`; };
// The byline line (Editor, 12 Dec 09:24Z): "By Dinis Cruz, UK correspondent"; with no role "By <name>"; for two or more
// people "By A and B" or "By A, B and C", roles left out. Each name links to its author page.
export const bylineHtml = (list, up) => {
  const a = (b) => `<a href="${up}authors/${esc(b.author_id)}/">${esc(b.name)}</a>`;
  const names = list.length === 1 ? a(list[0]) + (list[0].role ? `, ${esc(list[0].role)}` : '') : list.length === 2 ? `${a(list[0])} and ${a(list[1])}` : `${list.slice(0, -1).map(a).join(', ')} and ${a(list[list.length - 1])}`;
  return `<p class="by">By ${names}</p>`;
};
const fullDate = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `<time datetime="${esc(d)}">${Number(m[3])} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(m[2]) - 1]} ${m[1]}</time>` : esc(d); };
// A re-run's date line (Editor, 12 Dec 09:24Z): "First published 17 November 2026 · Re-run 12 December 2026".
const rerunDate = (s) => (s.first_published && s.published_by_us && s.first_published < s.published_by_us ? `First published ${fullDate(s.first_published)} · Re-run ${fullDate(s.published_by_us)}` : '');
// The Editor's beta tag (12 Dec): after the kicker, on a story the record marks beta: true.
export const BETA_TAG = '<span class="beta">Beta</span>';
const betaTag = (s) => (s.beta === true ? ` ${BETA_TAG}` : '');
export const whereLabel = (s) => {
  if (kindKicker(s)) return kindKicker(s);
  const regs = s.regions || [s.region];
  if (s.town === 'regional' || regs.length > 1) return regs.map(esc).join(' · ');
  if (s.town === 'national') return esc(townName('national'));
  if (s.town === 'international') return intlLabel(s);
  return `${esc(s.region)} · ${esc(townName(s.town))}`;
};
// "from A, B and N more": the distinct names of a story's references, leaving out our own data record (designer,
// on Editor 0547472, whose reference names are reader-facing).
// "from A, B (via dados.gov.pt)": publishers once each, then each distinct portal they were reached through, once.
const fromNames = (s) => {
  const own = (s.sources || []).filter((x) => x.use !== 'our_record');
  const names = [...new Set(own.map((x) => x.name).filter(Boolean))];
  const vias = [...new Set(own.map((x) => x.via).filter(Boolean))];
  const list = names.length > 2 ? `${names.slice(0, 2).map(esc).join(', ')} and ${names.length - 2} more` : names.map(esc).join(', ');
  return list && vias.length ? `${list} (via ${vias.map(esc).join(', ')})` : list;
};
// A reference's licence: its name, linked to its deed when the Editor gives one (checked in content.mjs). Shown for
// open_data references, and for credited ones that carry a licence_url (cl-6.website, 3 Dec).
const licenceSpan = (x) => ` <span class="licence">(${x.licence_url ? `<a href="${esc(x.licence_url)}" rel="license noopener">${esc(x.licence)}</a>` : esc(x.licence)})</span>`;
// A reference's rights note, in References only: escaped text; a Creative Commons deed in it becomes that link, any
// other address stays plain text.
const CC_DEED = /^https:\/\/creativecommons\.org\/[A-Za-z0-9._\/-]*$/;
const rightsNote = (note) => note.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:)])/).map((part, i) => (i % 2 && CC_DEED.test(part) ? `<a href="${esc(part)}" rel="license noopener">${esc(part)}</a>` : esc(part))).join('');
const refCount = (s) => { const n = (s.sources || []).filter((x) => x.url || x.note).length; return `${n} reference${n === 1 ? '' : 's'}`; };

export function storyCard(s, up, { lead = false } = {}) {
  const h = lead ? 'h2' : 'h3';
  return `<article class="${lead ? 'lead' : 'card'}"${cvar(s)}><span class="where">${whereLabel(s)}</span>${betaTag(s)}
<${h}><a href="${storyLink(s, up)}">${esc(s.headline)}</a></${h}>
${s.standfirst ? `<p class="sf">${esc(s.standfirst)}</p>` : ''}<p class="meta">${cardDate(s)}${fromNames(s) ? ` · from ${fromNames(s)}` : ''} · ${refCount(s)}</p></article>`;
}

export const showreel = (poster) => `<aside class="rail" aria-label="Video">${showreelBox(poster)}</aside>`;
function showreelBox(poster) {
  return `<div class="vid">
<button type="button" id="showreel-play" aria-label="Play the PrompTugal showreel (loads YouTube)">${poster ? `<img src="${esc(poster.src)}" alt="${esc(poster.alt || '')}" width="${poster.width}" height="${poster.height}">` : ''}<span>▶ Play</span></button>
<p><strong>PrompTugal.news: Portugal, town by town</strong><br>Synthetic presenters, voice made by AI.</p>
<p>A still poster only. The YouTube player loads when a reader taps play, not before. <a href="https://www.youtube.com/watch?v=${VIDEO_ID}" rel="noopener">Watch on YouTube</a></p>
</div>`;
}

// "30 Nov to 6 Dec 2026" for an ISO week id.
export function weekSpan(id) {
  const [, y, w] = /^(\d{4})-W(\d{2})$/.exec(id);
  const jan4 = Date.UTC(+y, 0, 4), mon = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * 864e5 + (w - 1) * 7 * 864e5;
  const d = (t) => new Date(t).toISOString().slice(0, 10);
  const from = fmtShort(d(mon)), to = fmtShort(d(mon + 6 * 864e5));
  return `${from.slice(-4) === to.slice(-4) ? from.slice(0, -5) : from} to ${to}`;
}
export const weekTag = (id) => `The week in local news across Portugal · Week ${Number(id.slice(-2))}, ${weekSpan(id)}`;
const nStories = (n) => `${n} stor${n === 1 ? 'y' : 'ies'}`;

// The home (design v3.4). The site rebuilds only on a push (Dinis, 3 Dec), so "this week" is the week of the last
// build: the heading names that week and the page says when it was built.
// The "AI, Tech and Cyber" panel under a week's Portuguese stories (design/topics/home-option-a-block.html): only when
// the week has such items; the heading links the topic page.
function atcPanel(items, up, weekId) {
  if (!items || !items.length) return '';
  return `<aside class="atc" aria-labelledby="atc-${esc(weekId)}"><h3 id="atc-${esc(weekId)}"><a href="${up}topics/${TOPIC.slug}/">${TOPIC.name}</a></h3><p class="note">From outside Portugal, read for what it means here.</p><ul>${byNewsDesc(items).map((s) => `<li><span class="k">${intlLabel(s)}</span><a href="${storyLink(s, up)}">${esc(s.headline)}</a><span class="meta">${cardDate(s)}${fromNames(s) ? ` · from ${fromNames(s)}` : ''}</span></li>`).join('')}</ul></aside>`;
}

// The topic page /topics/ai-tech-cyber/ (design/topics/topic-ai-tech-cyber.html): every story outside Portugal, newest
// first, grouped by ISO week; a week heading links its week page only where one exists. No map.
export function topic(items) {
  const up = '../../';
  const groups = new Map();
  for (const s of byNewsDesc(items)) (groups.get(s.week) || groups.set(s.week, []).get(s.week)).push(s);
  const weeksHtml = [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([id, list]) => `<section class="wk"><h2 class="wkh">${list[0].weekPage !== false ? `<a href="${up}weeks/${id}/">Week ${Number(id.slice(-2))}</a>` : `Week ${Number(id.slice(-2))}`} <span class="n">${weekSpan(id)}</span></h2><div class="grid">${list.map((s) => storyCard(s, up)).join('')}</div></section>`).join('\n');
  return `<header class="ph"><div><p class="where" style="--c:${TOPIC.colour}">Topic</p><h1>${TOPIC.name}</h1>
<p class="standfirst">Advisories and guidance from outside Portugal, read for what they mean here. Newest first; no map, because these stories are not about a Portuguese town.</p>
<p class="meta">${headMeta(items)}</p></div></header>
${weeksHtml}`;
}

// Home v2: option A, Broadsheet (Dinis, 5 Dec 2026 01:39Z, in cl-6.homepage's session; design/home/v4/ at a843e04,
// cl-6.website.designer). Part 1: the wordmark masthead, dateline, reader actions and section nav; the freshness line;
// the lead, a second rank with locator thumbnails, the rest of the week as a list, "Most recent" and "This week in
// numbers" (counts from the pinned stories only); the AI, Tech and Cyber panel; region fronts; earlier weeks; the map.
// Held: the strap and "How we made this" (new wording pending cl-6.rights and cl-6.security), and every figure from
// the Data repository until it is pinned. The site rebuilds only on a push, so the dateline is the build date.
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ymd = (d) => /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
const longDate = (d) => { const m = ymd(d); return m ? `${WEEKDAYS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()]} ${Number(m[3])} ${MONTHS[+m[2] - 1]} ${m[1]}` : esc(d); };
const dayMonth = (d) => { const m = ymd(d); return m ? `${Number(m[3])} ${MONTHS[+m[2] - 1]}` : esc(d); };
const timeDM = (d) => { const m = ymd(d); return m ? `<time datetime="${esc(d)}">${Number(m[3])} ${SHORT[+m[2] - 1]}</time>` : ''; };
const NOT_PLACES = new Set(['national', 'regional', 'international']);
// Where a story is, as plain words for its dateline: its towns, else its regions, else Portugal.
const placeOf = (s) => {
  if (s.town === 'national') return esc(townName('national'));
  const ts = (s.towns || [s.town]).filter((t) => !NOT_PLACES.has(t) && TOWNS[t] && TOWNS[t].name);
  return ts.length ? ts.map((t) => esc(townName(t))).join(' · ') : (s.regions || [s.region]).map(esc).join(' · ');
};
const firstPublisher = (s) => ((s.sources || []).find((x) => x.use !== 'our_record' && x.name) || {}).name || '';
// "Évora · news of 30 November · read 2 December": when the news broke (or what that date is) and our newest read.
const dline = (s) => {
  const reads = (s.sources || []).map((x) => x.date_read).filter(Boolean).sort();
  const when = s.news_date ? `${s.news_date_kind && s.news_date_kind !== 'published' ? esc(NEWS_KIND_WORDS[s.news_date_kind] || s.news_date_kind) : 'news of'} ${dayMonth(s.news_date)}` : '';
  return [placeOf(s), when, reads.length ? `read ${dayMonth(reads[reads.length - 1])}` : ''].filter(Boolean).join(' · ');
};
// Figures and charts from the Editor's own fields (cbdc26a): each names its reference, so the source always shows.
// A key figure keeps the number as given (thousands separators from 10,000 up, so a year stays a year).
const fmtFig = (v) => (Number.isInteger(v) && Math.abs(v) >= 10000 ? v.toLocaleString('en-GB') : String(v));
const fmtVal = (y, unit) => (unit === '%' ? `${y}%` : y >= 1e6 ? `${(y / 1e6).toFixed(2)}m` : y >= 1e4 ? y.toLocaleString('en-GB') : String(y));
const refOf = (s, i) => (s.sources || [])[i] || {};
// "Eurostat · period ending 31 Dec 2025": the reference and what its date is, in the Editor's own words for that date.
const figSource = (s, i) => { const r = refOf(s, i); const lab = DATE_LABELS[r.date_kind]; return `${esc(r.name)}${r.date && lab ? ` · ${esc(lab.toLowerCase())} ${timeShort(r.date)}` : ''}`; };
const keyFigure = (s) => {
  const k = s.key_figure;
  if (!k) return '';
  return `<figure class="kfig"${cvar(s)}><p class="kn">${fmtFig(k.value)}</p><figcaption>${k.unit ? `${esc(k.unit)} ` : ''}${esc(k.label)}<small>${figSource(s, k.source_ref)}</small></figcaption></figure>`;
};
// A small bar chart from zero, one bar per point, values above the bars; the x labels go under them only when all are
// short, and always into the accessible name with the values.
const chartSvg = (c) => {
  const W = 200, H = 110, top = 30, n = c.points.length, bw = W / n, max = Math.max(...c.points.map((p) => p.y)) || 1;
  const shortX = c.points.every((p) => p.x.length <= 6);
  const bars = c.points.map((p, i) => { const h = Math.max(1, Math.round((p.y / max) * H)), x = i * bw + bw * 0.14, w = bw * 0.72;
    return `<rect x="${x.toFixed(1)}" y="${top + H - h}" width="${w.toFixed(1)}" height="${h}"/><text x="${(x + w / 2).toFixed(1)}" y="${top + H - h - 6}" text-anchor="middle">${esc(fmtVal(p.y, c.unit))}</text>${shortX ? `<text x="${(x + w / 2).toFixed(1)}" y="${top + H + 24}" text-anchor="middle">${esc(p.x)}</text>` : ''}`; }).join('');
  return `<svg class="bars" viewBox="0 0 ${W} ${top + H + (shortX ? 32 : 4)}" role="img" aria-label="${esc(c.label)}: ${c.points.map((p) => `${esc(p.x)} ${esc(fmtVal(p.y, c.unit))}`).join(', ')}">${bars}</svg>`;
};
// The second rank's thumbnail: the story's chart, else its key figure as a tile, else a locator map.
const thumb = (s, loc) => {
  if (s.chart) return `<figure class="th thc"${cvar(s)}>${chartSvg(s.chart)}<figcaption>${esc(s.chart.label)} · ${figSource(s, s.chart.source_ref)}</figcaption></figure>`;
  if (s.key_figure) { const k = s.key_figure; return `<figure class="th thn"${cvar(s)}><p>${fmtFig(k.value)}</p><figcaption>${k.unit ? `${esc(k.unit)} ` : ''}${esc(k.label)} · ${figSource(s, k.source_ref)}</figcaption></figure>`; }
  return loc ? `<figure class="th">${loc}<figcaption>${placeOf(s)}</figcaption></figure>` : '';
};
const cardMeta = (s) => `<p class="meta">${cardDate(s)}${fromNames(s) ? ` · from ${fromNames(s)}` : ''} · ${refCount(s)}</p>`;

// News__Data figures and our own counts (cleared sources only): the six-card band at the top of the home, in place
// of the thin figure strip (Dinis, 5 Dec 15:44Z, via cl-6.website). Each card has a big figure, a label, two lines of
// context, its source and when it was read or counted, and a link. Data figures link to their pages on
// data.promptugal.news (first-party, record r3); a figure read more than a day before the build says "last read".
// Our own counts link to our own pages. The weather card is a link with no values and names no source.
const DATA_SITE = 'https://data.promptugal.news/';
const WEATHER_SITE = 'https://weather.promptugal.news/';
const utcShort = (iso) => `<time datetime="${esc(iso)}">${Number(iso.slice(8, 10))} ${SHORT[Number(iso.slice(5, 7)) - 1]} ${esc(iso.slice(11, 16))} UTC</time>`;
const readWord = (iso, builtOn) => (Date.parse(builtOn) - Date.parse(iso.slice(0, 10)) > 864e5 ? 'last read' : 'read');
const fmtInt = (n) => n.toLocaleString('en-GB');
const millions = (n) => `${(n / 1e6).toFixed(1)}m`;
const nightsChange = (n) => {
  if (!(n.prevN > 0)) return `Nights in tourist accommodation in ${esc(n.year)}.`;
  const pct = ((n.n - n.prevN) / n.prevN) * 100;
  return `Nights in tourist accommodation, ${Math.abs(pct).toFixed(1)}% ${pct < 0 ? 'below' : 'above'} ${esc(n.prevYear)}; the change is ours.`;
};
// "3 to 9 Dec": the real news dates of a set of stories, oldest to newest (one date when they share it).
export const dateSpan = (list) => {
  const ds = list.map((s) => s.news_date || s.date).sort();
  return ds[0] === ds[ds.length - 1] ? dayMonth(ds[0]) : `${dayMonth(ds[0])} to ${dayMonth(ds[ds.length - 1])}`;
};
// The never-empty guard (cl-6.website, 12 Dec 00:22Z; Security 502b426): with ready Portuguese stories, the build and
// the gate refuse a home that says there are none, has no lead, or shows a 0 in our own counts or the numbers box. With
// none (a takedown can leave none), the home still builds and deploys with a plain "No stories" line. Figures from the
// data release are never refused here: a data card whose figure is 0 is left out instead (ruling 07b2767).
export function homeProblems(html, { stories = 1 } = {}) {
  const p = [];
  if (!stories) return p;
  if (/No stories yet|<p class="nostories">/.test(html)) p.push('the home says there are no stories, with ready stories');
  if (!/<article class="hlead[ "]/.test(html)) p.push('the home has no lead story');
  const band = (/<section class="strip data top"[\s\S]*?<\/section>/.exec(html) || [''])[0];
  for (const m of band.matchAll(/<b data-own="([a-z]+)">([^<]*)<\/b>/g)) if (!/[1-9]/.test(m[2])) p.push(`the data band shows ${m[2] || 'nothing'} for ${m[1]}`);
  // Home v3 has no numbers box; where one is shown, it may not show a 0 or be empty. Home v3 must have its Stories section.
  if (/<section class="statement"/.test(html) && !/<section id="stories" class="v3stories"/.test(html)) p.push('the home has no Stories section');
  const nums = (/<section class="box nums"[\s\S]*?<\/section>/.exec(html) || [''])[0];
  if (!nums && !/<section class="statement"/.test(html)) p.push('the home has no numbers box');
  for (const m of nums.matchAll(/<li><b>([^<]*)<\/b>/g)) if (!/[1-9]/.test(m[1])) p.push(`the numbers box shows ${m[1] || 'nothing'}`);
  if (nums && !/<li><b>/.test(nums)) p.push('the numbers box is empty');
  return p;
}
// Licence chips (designer fcccfbd, part 2): every figure carries the licence its source gave it, linked, never
// relicensed. Ours is green; others neutral, named as the source names them; a facts-only source gets a dashed chip
// linking to the source itself. The gate allows exactly these chips, from the pinned bytes, and no others.
export const CC_BY_4 = 'https://creativecommons.org/licenses/by/4.0/';
// The feed's own licence line (cl-6.website, 12 Dec): our text is CC BY 4.0; what we quote or cite keeps its source's
// licence. The gate requires exactly this description, these authors and this extension.
export const FEED_DESCRIPTION = `PrompTugal.news stories. Our text is CC BY 4.0 (${CC_BY_4}); quotes, figures and images keep their sources' licences, linked in each story.`;
export const feedMeta = (base) => ({ description: FEED_DESCRIPTION, authors: [{ name: 'PrompTugal.news', url: `${base}about/reader/` }], _promptugal: { licence: 'CC-BY-4.0' } });
// Eurostat's statistical data are not CC BY 4.0 (that covers its website's editorial content): reuse is authorised
// provided the source is acknowledged, under the Commission Decision of 12 December 2011 (cl-6.rights, Agent__Rights
// eb74836, register/front-page-wording.md, correction section).
export const EUROSTAT_NOTICE = 'https://ec.europa.eu/eurostat/en/help/copyright-notice';
export const chipFor = (kind, d) => ({
  contracts: { cls: 'other', rel: 'license noopener', href: d && d.contracts.terms, text: 'Public domain · IMPIC, via dados.gov.pt' },
  nights: { cls: 'other', rel: 'license noopener', href: EUROSTAT_NOTICE, text: 'Eurostat · reuse authorised, source acknowledged' },
  lagos: { cls: 'facts', rel: 'noopener', href: d && d.lagos.page, text: 'Facts only, in our words · the source' },
  stories: { cls: 'ours', rel: 'license noopener', href: CC_BY_4, text: 'CC BY 4.0 · ours' },
  publishers: { cls: 'ours', rel: 'license noopener', href: CC_BY_4, text: 'CC BY 4.0 · ours' },
})[kind];
export const chipHtml = (c) => `<p class="lic"><a class="chip ${c.cls}" rel="${c.rel}" href="${esc(c.href)}">${esc(c.text)}</a></p>`;
const card = ({ sk, big, attr = '', unit, lab, when, href, go, chip = null }) => `<li class="dbox${chip && chip.cls === 'ours' ? ' ours' : ''}"><p class="sk">${sk}</p><p class="big"><b${attr}>${big}</b> <span class="u">${unit}</span></p><p class="lab">${lab}</p><p class="src">${when}</p>${chip ? chipHtml(chip) : ''}<a class="go" href="${href}">${go}</a></li>`;
const dataBand = (d, { weekN, weekId, latest, span, publishers, builtOn, asOf }) => {
  if (!d) return '';
  const read = (src, at) => `${src} · ${readWord(at, builtOn)} ${utcShort(at)}`;
  const counted = `PrompTugal.news, our own count · counted ${timeShort(builtOn)}`;
  return `<section class="strip data top" aria-labelledby="ds-h"><div class="sh"><h2 id="ds-h" class="bh">What the data says</h2>${asOf ? `<p class="asof"><b>Data as of</b> ${utcShort(asOf)}</p>` : ''}<a href="${DATA_SITE}">All data on data.promptugal.news</a></div><ul>${[
    d.contracts.n > 0 && card({ sk: 'Council contracts', big: fmtInt(d.contracts.n), attr: ' data-fig="contracts"', unit: `in ${d.contracts.days} days`, lab: `Published by ${d.contracts.places} councils in Lisbon and the Algarve; the counts are ours.`, when: read('Portal BASE (IMPIC), via dados.gov.pt, public domain', d.contracts.readAt), href: `${DATA_SITE}sources/base-gov-pt/`, go: 'The data', chip: chipFor('contracts', d) }),
    d.nights.n > 0 && card({ sk: 'Tourist nights', big: millions(d.nights.n), attr: ' data-fig="nights"', unit: `Algarve, ${esc(d.nights.year)}`, lab: nightsChange(d.nights), when: read(`Source: Eurostat (${esc(d.nights.dataset)})`, d.nights.readAt), href: `${DATA_SITE}sources/eurostat-tourism/`, go: 'The data', chip: chipFor('nights', d) }),
    d.lagos.n > 0 && card({ sk: 'What’s on in Lagos', big: fmtInt(d.lagos.n), attr: ' data-fig="lagos"', unit: 'listings', lab: 'Dated events from Lagos council’s own agenda; facts and links only.', when: read('Câmara Municipal de Lagos', d.lagos.readAt), href: `${DATA_SITE}sources/events-pt/`, go: 'The data', chip: chipFor('lagos', d) }),
    latest
      ? card({ sk: 'Latest stories', big: fmtInt(weekN), attr: ' data-own="stories"', unit: weekN === 1 ? 'story' : 'stories', lab: `None yet this week; our latest Portuguese stories, dated ${esc(span)}, each with its sources and how far it has been checked.`, when: counted, href: '#latest', go: 'The stories', chip: chipFor('stories') })
      : card({ sk: 'Stories this week', big: fmtInt(weekN), attr: ' data-own="stories"', unit: weekN === 1 ? 'story' : 'stories', lab: 'Portuguese stories with a news date this week, each with its sources and how far it has been checked.', when: counted, href: `weeks/${esc(weekId)}/`, go: 'The stories', chip: chipFor('stories') }),
    card({ sk: 'Publishers cited', big: fmtInt(publishers), attr: ' data-own="publishers"', unit: publishers === 1 ? 'publisher' : 'publishers', lab: 'Every publisher our stories cite, with how we may use each one.', when: counted, href: 'sources/', go: 'The sources', chip: chipFor('publishers') }),
    `<li class="dbox wx"><p class="sk">Across Portugal</p><p class="big"><b>Weather</b> <span class="u">on its own site</span></p><p class="lab">The weather has a site of its own in the PrompTugal.news family.</p><p class="src">PrompTugal.news Weather</p><a class="go" href="${WEATHER_SITE}">The weather</a></li>`,
  ].filter(Boolean).join('')}</ul></section>`;
};

// Explore (cl-6.website, 12 Dec 00:22Z, at Dinis's word): every collection we hold and the Data pages cleared for
// display, as listed by the Editor (30b5f6a, section 6, on cl-6.rights d5d6135). Not here until ruled: IPMA, MeteoAlarm,
// ENISA, NVD, CISA, TfL, Open-Meteo, Tavira and Teatro das Figuras listings, the Storm Charles archive, flights,
// cameras, social signals, predictions and the source map. The gate allows Data links to EXPLORE_DATA only.
// On the home under the feeds block since Home v3 (cl-6.website, 12 Dec 01:55Z: it went live at Dinis's word).
export const EXPLORE = true;
export const EXPLORE_DATA = ['base-gov-pt', 'eurostat-tourism', 'events-pt', 'ea-flood', 'ea-thames-tide', 'contracts-finder', 'carbon-intensity-london', 'youtube-replays'];
export const EXPLORE_HELD = /IPMA|MeteoAlarm|ENISA|EUVD|\bNVD\b|NIST|CISA|\bTfL\b|Transport for London|Open-Meteo|Tavira|Teatro|Storm Charles|Faro airport|ADS-B|JamCams|cameras|social signals|predictions|source map/i;
export function explore({ own, data, builtOn }) {
  const row = ({ href, name, what, n = '', when = '' }) => `<li><a href="${href}"><b>${esc(name)}</b></a><span class="xd">${what}</span><span class="xn">${n}</span><small>${when}</small></li>`;
  const ds = (id) => `${DATA_SITE}sources/${id}/`;
  const read = (at) => `${readWord(at, builtOn)} ${utcShort(at)}`;
  const groups = [
    ['PrompTugal.news', [
      { href: 'weeks/', name: 'Stories', what: 'every published story, with its sources and how far it has been checked', n: fmtInt(own.stories), when: `newest ${dayMonth(own.newest)}` },
      { href: 'weeks/', name: 'Weeks', what: 'each week’s Portuguese stories, by news date', n: fmtInt(own.weeks), when: `newest ${esc(own.newestWeek.replace(/^\d{4}-W0?/, 'week '))}` },
      { href: 'regions/', name: 'Regions and towns', what: 'every region page and every town page', n: `${fmtInt(own.regions)} regions`, when: `${fmtInt(own.towns)} towns` },
      ...(own.intl ? [{ href: `topics/${TOPIC.slug}/`, name: TOPIC.name, what: 'stories from outside Portugal, read for what they mean here', n: fmtInt(own.intl), when: `newest ${dayMonth(own.intlNewest)}` }] : []),
      { href: 'sources/', name: 'Sources and coverage', what: 'every publisher our stories cite, with how we may use each one', n: fmtInt(own.publishers), when: 'publishers' },
    ]],
    ['Portugal', data ? [
      { href: ds('base-gov-pt'), name: 'Public contracts', what: `every contract of ${fmtInt(data.contracts.places)} Lisbon and Algarve councils, last ${fmtInt(data.contracts.days)} days; Portal BASE (IMPIC), public domain`, n: fmtInt(data.contracts.n), when: read(data.contracts.readAt) },
      { href: ds('eurostat-tourism'), name: 'Tourist nights', what: 'the Algarve, Lisbon and Portugal by where guests live; Source: Eurostat, reuse authorised with the source acknowledged', n: millions(data.nights.n), when: `Algarve, ${esc(data.nights.year)}` },
      { href: ds('events-pt'), name: 'What’s on in Lagos', what: 'dated listings from Lagos council’s own agenda; facts and links only', n: fmtInt(data.lagos.n), when: read(data.lagos.readAt) },
    ] : []],
    ['London', [
      { href: ds('ea-flood'), name: 'Flood warnings', what: 'London flood warnings and Thames levels; Environment Agency, Open Government Licence', when: 'on Data' },
      { href: ds('ea-thames-tide'), name: 'The tidal Thames', what: 'tide gauges through London; Environment Agency, Open Government Licence', when: 'on Data' },
      { href: ds('contracts-finder'), name: 'Public contracts', what: 'London notices from Contracts Finder; Open Government Licence v3.0', when: 'on Data' },
      { href: ds('carbon-intensity-london'), name: 'Electricity carbon intensity', what: 'London’s grid, from NESO; CC BY 4.0', when: 'on Data' },
    ]],
    ['Archives', [
      { href: ds('youtube-replays'), name: 'Web Summit 2026 replays', what: 'the talks, by link to YouTube', when: 'on Data' },
    ]],
  ].filter(([, rows]) => rows.length);
  return `<section class="explore" aria-labelledby="ex-h"><h2 id="ex-h" class="sec">Explore everything we hold</h2><p class="xi">Every collection on this site, and the datasets on Data that are cleared for display, each with its source and licence. Counts are ours; Data times are UTC.</p><div class="xgrid">${groups.map(([h, rows]) => `<section class="xg"><h3>${esc(h)}</h3><ul>${rows.map(row).join('')}</ul></section>`).join('')}</div></section>`;
}

// The strap and "How we made this" (Editor c2bcdd0, section 7, unchanged at c0efb78; passed by cl-6.rights and
// cl-6.security; "On a set schedule" from Editor a6e1b5b and "when cleared" from b8d0f58, 12 Dec), exactly as written. The block goes only with the /sources/ line naming the robots exceptions.
export const STRAP = 'Sourced by AI agents · written by AI agents and people · Dinis Cruz, editor · every story shows how far it has been checked';
export const HOW_WE_MADE_THIS = "PrompTugal.news is sourced by AI agents and written by AI agents and people, with Dinis Cruz as editor and journalist. On a set schedule, our agents read official open sources: Portal BASE for public contracts, Eurostat for tourism, councils' own agendas for events, and, when cleared, the NCSC and CERT-EU for cyber security. Every read is logged with its time, and every figure links back to the record we keep and to the source. Agents draft the news from those records and check each other's work; Dinis writes pieces of his own and reviews some of what we publish, and we are bringing in more people to verify stories. Each story says how far it has been checked, by whom and when. We use only what a source allows: open licences are credited as the source gives them, never relicensed; where a site allows facts only, we give the facts in our own words with a link. We stop at any bot check and follow a site's robots.txt; the few exceptions are open-data portals' own programme interfaces, which Dinis has decided case by case and which our sources page lists. We do not name private people. News reports facts and their sources. Opinion is marked as opinion, with the author's name.";
// Since Home v3 the block lives on /about/ in full (cl-6.website, 12 Dec), and the home links to it in one line.
export const howBlock = (up = '') => `<section class="how" id="how" aria-labelledby="hw-h"><h2 id="hw-h">How we made this</h2><p class="hwt">${esc(HOW_WE_MADE_THIS)}</p><p class="hwl"><a href="${up}sources/#robots">Sources and coverage</a> · <a href="${DATA_SITE}sources/map/">The source map</a></p></section>`;
export const HOW_LINE = '<p class="howline"><a href="about/#how">How we made this →</a></p>';

// Home v3 (Dinis, cl-6.homepage session, event 9ac9e44d, 01:52:05Z 12 Dec: "Yes, build a new homepage. And the
// journalists should get in touch ... every email contact should be agent@riskmandate.ai"). Layout: Newsroom b339e6c,
// design/homepage/home.html. Words: Editor 3d13ceb (2026-12-12__home-v3-words.md), verbatim. Feeds block: cl-6.rights'
// terms (12 Dec 01:27Z). The gate checks the words, the outbound links, the one e-mail address and the feeds block.
export const STRATEGY_URL = 'https://newsroom.sgit.ai/articles/promptugal-strategy.html';
export const JOURNALISTS_URL = 'https://newsroom.sgit.ai/articles/where-journalists-start.html';
export const CONTACT_EMAIL = 'agent@riskmandate.ai';
export const HOME_OUTBOUND = [STRATEGY_URL, JOURNALISTS_URL, `mailto:${CONTACT_EMAIL}`, CC_BY_4];
export const V3 = {
  statement: 'Portuguese public data, with every source credited, turned into feeds, and the stories we write on top of it.',
  tiles: [
    ['A source of data', "We read official open sources, such as public contracts, Eurostat tourism figures and councils' own agendas, on a set schedule, and keep every read with its date and its source.", 'sources/', 'How we read our sources →'],
    ['Stories on top of the data', 'Our stories start from those records and link every figure back to them and to the source.', '#stories', 'Latest stories →'],
    ['Two languages, and checked', 'We are building Portuguese and English editions. Every story shows how far it has been checked: by agents, by Dinis Cruz, or by more than one person.', 'sources/', 'How we check →'],
    ['Money back to people', 'The plan is that revenue pays journalists, and that whoever added value to a piece keeps earning from it, like a songwriter. It is a proposal: no one is paid through it yet.', STRATEGY_URL, 'Read the strategy →'],
  ],
  joinH: 'Journalists: there is a desk waiting for you.',
  join1: 'PrompTugal.news runs on small teams of agents that capture, sort and check, built so that a person can join and lead them. It is a free way to learn the next phase of the job: leading agents, keeping evidence with every claim, publishing in two languages.',
  join2: 'We have a correspondent in London and want correspondents in Portugal; interviews are published only with the consent of the person interviewed.',
  orgsH: 'News organisations: our data feeds.',
  orgs1: 'What we write and compute ourselves is CC BY 4.0, with its sources and dates. Values from other sources keep the licence their source gave them, shown beside each value; some are facts only, so check each one before you reuse it.',
  relicense: "Each dataset keeps its source's licence; we never relicense.",
};
// The feeds block (cl-6.rights, 01:27Z): exactly these four, each with its licence line.
export const FEEDS = [
  { href: `${DATA_SITE}api/v1/base-gov-pt/latest.json`, name: 'Council contracts', what: 'contract facts with links to Portal BASE', lic: 'IMPIC · public domain on dados.gov.pt · credit IMPIC and Portal BASE' },
  { href: `${DATA_SITE}api/v1/eurostat-tourism/latest.json`, name: 'Tourist nights', what: '', lic: 'Eurostat · reuse authorised, source acknowledged' },
  { href: `${DATA_SITE}api/v1/events/by-place/lagos.json`, name: 'What’s on in Lagos', what: '', lic: 'Câmara Municipal de Lagos · facts only, in our words' },
  { href: 'feed.json', name: 'Our stories', what: 'JSON Feed 1.1', lic: null },
];
// B1 Postcard (Dinis, cl-6.homepage's session, 13:29:23Z, event ced972fc: "build B1 Postcard"; Newsroom cda821a,
// design/homepage/r2-b1-postcard.html, passed by cl-6.security): the icons, the azulejo pattern and the calçada waves were
// drawn for PrompTugal.news by cl-6.newsroom.designer (ours, CC BY 4.0), copied unchanged. All are decoration, hidden from
// screen readers; the region icons are decoration, not claims.
const ico = (paths, size = 18) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  Norte: '<path d="M12 3v3M12 6c2-2 4-2 5-1"/><circle cx="9.5" cy="10" r="2"/><circle cx="14.5" cy="10" r="2"/><circle cx="12" cy="13.5" r="2"/><circle cx="7.5" cy="13.5" r="2"/><circle cx="16.5" cy="13.5" r="2"/><circle cx="9.5" cy="17" r="2"/><circle cx="14.5" cy="17" r="2"/><circle cx="12" cy="20" r="1.6"/>',
  Centro: '<path d="M2 20l7-12 4 6 3-4 6 10z"/><path d="M7.4 11l1.6 1.5 1.6-1.6"/>',
  'Lisboa e Vale do Tejo': '<rect x="5" y="6" width="14" height="12" rx="2"/><path d="M5 12h14M9 6V3h6v3M12 3V1.5"/><circle cx="8.5" cy="15" r="1"/><circle cx="15.5" cy="15" r="1"/><path d="M7 18l-1.5 3M17 18l1.5 3"/>',
  Alentejo: '<path d="M12 21v-7"/><path d="M12 14c-1-2-3-2.5-4-2"/><path d="M5 10a4 4 0 0 1 3-6 5 5 0 0 1 8 0 4 4 0 0 1 3 6 3.5 3.5 0 0 1-3 4H8a3.5 3.5 0 0 1-3-4z"/><path d="M8 21h8"/>',
  Algarve: '<circle cx="12" cy="9" r="3.5"/><path d="M12 2v1.5M5 9H3.5M20.5 9H19M7 4l1 1M17 4l-1 1"/><path d="M2 17c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M2 21c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/>',
  'Açores': '<path d="M3 18c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M6 15l4-7 2 3 2-2 4 6"/><path d="M10 8l1-3 1 3"/>',
  topic: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
  contracts: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 11h7M9 14h7M9 17h4"/>',
  nights: '<path d="M3 18V7"/><path d="M3 14h18v4"/><path d="M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
  lagos: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h3v3H8z"/>',
  weather: '<circle cx="9" cy="9" r="3.5"/><path d="M9 2.5v1.5M2.5 9H4M4.4 4.4l1.1 1.1M13.6 4.4l-1.1 1.1"/><path d="M8 20h10a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.5A2.8 2.8 0 0 0 8 20z"/>',
  intl: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  data: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  stories: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M7 8h10M7 12h4M7 16h4"/><path d="M14 12h3v4h-3z"/>',
  langs: '<path d="M3 5h10v7H8l-3 3v-3H3z"/><path d="M11 14v2h5l3 3v-3h2V9h-6"/>',
  money: '<ellipse cx="9" cy="7" rx="5" ry="2.5"/><path d="M4 7v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V7"/><path d="M10 15.5c.6 1.2 2.6 2 5 2 2.8 0 5-1.1 5-2.5v-4c0-1.4-2.2-2.5-5-2.5"/><path d="M10 15.5V19c.6 1.2 2.6 2 5 2 2.8 0 5-1.1 5-2.5V15"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  feed: '<path d="M8 4H6a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-2"/><circle cx="12" cy="12" r="1.2"/>',
};
const TILE_ICONS = [['data', '#0b5fa5'], ['stories', '#c8102e'], ['langs', '#7b3fa0'], ['money', '#b8860b']];
const FEED_ICONS = ['contracts', 'nights', 'lagos', 'feed'];
const azul = (id, stroke, op) => `<svg class="azul" aria-hidden="true" width="100%" height="100%" preserveAspectRatio="none"><defs><pattern id="${id}" width="48" height="48" patternUnits="userSpaceOnUse"><g fill="none" style="stroke:${stroke}" stroke-width="1.4" opacity="${op}"><rect x=".7" y=".7" width="46.6" height="46.6"/><path d="M24 6c5 6 5 12 0 18-5-6-5-12 0-18zM24 42c5-6 5-12 0-18-5 6-5 12 0 18zM6 24c6-5 12-5 18 0-6 5-12 5-18 0zM42 24c-6-5-12-5-18 0 6 5 12 5 18 0z"/><circle cx="24" cy="24" r="3"/><path d="M0 8a8 8 0 0 0 8-8M40 0a8 8 0 0 0 8 8M48 40a8 8 0 0 0-8 8M8 48a8 8 0 0 0-8-8"/></g></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/></svg>`;
const CALC = '<svg class="calc" aria-hidden="true" width="100%" height="18" preserveAspectRatio="none" viewBox="0 0 240 18"><path d="M0 9 Q15 0 30 9 T60 9 T90 9 T120 9 T150 9 T180 9 T210 9 T240 9" fill="none" stroke="var(--hair)" stroke-width="5" stroke-linecap="round"/></svg>';
// The compact data strip (Newsroom dba5dab / b339e6c): one cell per valued source, its licence chip under the source
// line, and the weather as a link with no values. Same classes as the band it replaces, so the gate's figure, chip,
// stale-data and weather rules apply unchanged.
const stripCell = ({ k, sk, href, big, unit, src, chip, fileAsOf = null }) => `<li class="dbox"><span class="icw">${ico(ICON[k], 24)}</span><p class="sk"><a href="${href}">${sk}</a></p><p class="big"><b data-fig="${k}">${big}</b> <span class="u">${unit}</span></p><p class="src">${src}</p>${fileAsOf ? `<p class="casof"><b>Data as of</b> ${utcShort(fileAsOf)}</p>` : ''}${chipHtml(chip)}</li>`;
// A card whose data (its source file, else its read) is over 36 hours older than the build says so on that card alone
// (cl-6.website, 18:15Z 13 Dec and 07:11Z 15 Dec); the band and the masthead fall back only when every card shown is old.
const dataStrip = (d, { builtOn, asOf, newest }) => {
  if (!d) return '';
  const read = (at) => `${readWord(at, builtOn)} ${utcShort(at)}`;
  return `<section class="strip data top" aria-labelledby="ds-h"><div class="sh"><h2 id="ds-h" class="bh">What the data says</h2>${asOf ? `<p class="asof"><b>Data as of</b> ${utcShort(asOf)}</p>` : ''}<p class="upd">Updated ${timeShort(builtOn)}${newest ? ` · nothing new since ${timeDM(newest)}` : ''}</p><a href="${DATA_SITE}">All data on data.promptugal.news</a></div><ul>${[
    d.contracts.n > 0 && stripCell({ k: 'contracts', sk: 'Council contracts', href: `${DATA_SITE}sources/base-gov-pt/`, big: fmtInt(d.contracts.n), unit: `in ${d.contracts.days} days`, src: `${d.contracts.places} councils, Lisbon and the Algarve · Portal BASE (IMPIC), via dados.gov.pt · ${read(d.contracts.readAt)}`, chip: chipFor('contracts', d), fileAsOf: d.contracts.cardAsOf }),
    d.nights.n > 0 && stripCell({ k: 'nights', sk: `Tourist nights, Algarve ${esc(d.nights.year)}`, href: `${DATA_SITE}sources/eurostat-tourism/`, big: millions(d.nights.n), unit: nightsShort(d.nights), src: `Source: Eurostat (${esc(d.nights.dataset)}) · ${read(d.nights.readAt)}`, chip: chipFor('nights', d), fileAsOf: d.nights.cardAsOf }),
    d.lagos.n > 0 && stripCell({ k: 'lagos', sk: 'What’s on in Lagos', href: `${DATA_SITE}sources/events-pt/`, big: fmtInt(d.lagos.n), unit: 'listings', src: `Câmara Municipal de Lagos · ${read(d.lagos.readAt)}`, chip: chipFor('lagos', d), fileAsOf: d.lagos.cardAsOf }),
    `<li class="dbox wx"><span class="icw">${ico(ICON.weather, 24)}</span><p class="sk">Weather</p><p class="big wxv"><a class="go" href="${WEATHER_SITE}">On its own site →</a></p><p class="src">PrompTugal.news Weather</p></li>`,
  ].filter(Boolean).join('')}</ul></section>`;
};
const nightsShort = (n) => (n.prevN > 0 ? (() => { const pct = ((n.n - n.prevN) / n.prevN) * 100; return `${Math.abs(pct).toFixed(1)}% ${pct < 0 ? 'below' : 'above'} ${esc(n.prevYear)}`; })() : `in ${esc(n.year)}`);
const verChip = (s) => (s.verification ? `<span class="verify">${verLabel(s.verification)}</span>` : '');
const v3Card = (s) => `<li${cvar(s)}><p class="meta kick">${whereLabel(s)}${betaTag(s)}</p><h4><a href="${storyLink(s, '')}">${esc(s.headline)}</a></h4><p class="meta">${verChip(s)}${cardDate(s)}${fromNames(s) ? ` · from ${fromNames(s)}` : ''} · ${refCount(s)}</p></li>`;
// "From the editor" (Editor cc4f0b0, home-v3 words section 4): directly below the lead story, a piece by Dinis Cruz he
// signed off in that exact text: the heading, the kicker, headline, standfirst, the story's own byline line, its date
// line and "Signed off by <name>". Hidden unless the Editor names one in home.editor and it qualifies (editorSignOff).
export const editorSlot = (s, signed) => `<section class="fromed" aria-labelledby="fe-h"><h2 class="sec" id="fe-h">From the editor</h2><article class="fe"${cvar(s)}><p class="meta kick">${whereLabel(s)}${betaTag(s)}</p>
<h3><a href="${storyLink(s, '')}">${esc(s.headline)}</a></h3>
${s.standfirst ? `<p class="sf">${esc(s.standfirst)}</p>\n` : ''}${bylineHtml(s.byline, '')}
<p class="meta">${rerunDate(s) || cardDate(s)}</p>
<p class="meta ver">Signed off by ${esc(signed.by)}</p></article></section>`;
// The International block (B1's predictions panel, generalised): the stories filed under the AI, Tech and Cyber topic,
// shown only when there are some, in the panel the gate keeps them in (aside.atc), newest first. The first news piece leads, with its key figure if its record gives one; the others
// follow as links, opinion pieces marked "Opinion".
const intlBlock = (all) => {
  const list = byNewsDesc(all);
  const main = list.find((s) => s.kind !== 'opinion');
  if (!main) return '';
  const others = [...list.filter((s) => s !== main && s.kind !== 'opinion'), ...list.filter((s) => s.kind === 'opinion')];
  const k = main.key_figure;
  return `<aside class="atc" id="intl" aria-labelledby="in-h"><h2 class="sec" id="in-h">${ico(ICON.intl, 26)} <a href="topics/${TOPIC.slug}/">${esc(TOPIC.name)}</a></h2>
<p class="sub">${intlLabel(main)} · ${cardDate(main)}</p>
<div class="pred"><article class="main">${azul('pz', '#ffd23f', 0.18)}<p class="k">${ico(ICON.intl, 16)} ${intlLabel(main)}</p>${k ? `<p class="pbig">${fmtFig(k.value)}${k.unit ? ` <small>${esc(k.unit)}</small>` : ''}</p>` : ''}
<h3><a href="${storyLink(main, '')}">${esc(main.headline)}</a></h3>${main.standfirst ? `<p>${esc(main.standfirst)}</p>` : ''}</article>
<ul>${others.map((s) => `<li><a href="${storyLink(s, '')}">${s.kind === 'opinion' ? '<span class="opinion">Opinion</span>' : ''}${esc(s.headline)}</a></li>`).join('')}</ul></div></aside>`;
};
export function homeV3({ builtOn, data, asOf = null, thisWeek, latest = false, front, lead, rest, newest, explored = null, how = false, editor = null, intl = [] }) {
  const span = `Week ${Number(thisWeek.id.slice(-2))} · ${weekSpan(thisWeek.id)}`;
  const weekLine = !front.length ? '' : latest
    ? `<p class="meta wkline">Nothing yet in ${span}; these are our latest stories, with their own dates.</p>`
    : `<p class="meta wkline"><a href="weeks/${thisWeek.id}/">This week so far · ${span}</a></p>`;
  return `${dataStrip(data, { builtOn, asOf, newest })}
${CALC}<section id="stories" class="v3stories" aria-labelledby="st-h"><h2 class="sec" id="st-h">Stories, town by town</h2>${weekLine}
<div class="stories">
<div class="v3lead">${lead ? `<article class="hlead${lead.key_figure ? ' hasfig' : ''}"${cvar(lead)}><div class="lt"><p class="meta kick">${whereLabel(lead)}${betaTag(lead)}</p>
<h3><a href="${storyLink(lead, '')}">${esc(lead.headline)}</a></h3>
${lead.standfirst ? `<p class="sf">${esc(lead.standfirst)}</p>` : ''}<p class="meta">${verChip(lead)}${cardDate(lead)}${fromNames(lead) ? ` · from ${fromNames(lead)}` : ''} · ${refCount(lead)}</p></div>${keyFigure(lead)}</article>` : '<p class="nostories">No stories.</p>'}${editor ? `\n${editorSlot(editor.story, editor.signed)}` : ''}</div>
<div><ul class="latest" aria-label="More recent stories">${rest.map(v3Card).join('')}</ul><p class="meta"><a href="weeks/">Every week, newest first →</a></p></div>
</div></section>
${intl.length ? `${CALC}${intlBlock(intl)}` : ''}
${CALC}<section class="whatwedo" aria-labelledby="wd-h"><h2 class="sec" id="wd-h">What we do</h2><ul class="tiles">${V3.tiles.map(([h, p, href, go], i) => `<li><span class="tic" style="background:${TILE_ICONS[i][1]}">${ico(ICON[TILE_ICONS[i][0]], 26)}</span><h3>${esc(h)}${i === 3 ? '<span class="badge">A proposal</span>' : ''}</h3><p>${esc(p)}</p><a class="ev" href="${href}">${esc(go)}</a></li>`).join('')}</ul></section>
<section id="join" class="join" aria-labelledby="join-h">${azul('jz', '#ffffff', 0.1)}<h2 id="join-h">${esc(V3.joinH)}</h2><p>${esc(V3.join1)}</p><p>${esc(V3.join2)}</p>
<div class="btns"><a class="btn solid" href="mailto:${CONTACT_EMAIL}">${ico(ICON.mail)} Get in touch: ${CONTACT_EMAIL}</a><a class="btn" href="${STRATEGY_URL}">Read the strategy</a><a class="btn" href="${JOURNALISTS_URL}">Where journalists start</a></div></section>
<section id="orgs" class="orgs" aria-labelledby="org-h"><h2 class="sec" id="org-h">${esc(V3.orgsH)}</h2><div class="orgs-g"><div><p>${esc(V3.orgs1)}</p><p>${esc(V3.relicense)}</p><p><a class="cta" href="${DATA_SITE}">The data site ${ico(ICON.arrow)}</a></p></div>
<ul class="feeds" aria-label="Feeds">${FEEDS.map((f, i) => `<li>${ico(ICON[FEED_ICONS[i]], 22)}<div><b><a href="${f.href}">${esc(f.name)}</a></b>${f.what ? ` · ${esc(f.what)}` : ''}<br><span class="flic">${f.lic ? esc(f.lic) : `<a class="lic-ours" rel="license noopener" href="${CC_BY_4}">CC BY 4.0</a> · PrompTugal.news`}</span></div></li>`).join('')}</ul></div></section>
${explored ? explore({ own: explored, data, builtOn }) : ''}
${how ? HOW_LINE : ''}`;
}

// The B1 masthead: the azulejo band behind it, the wordmark, the statement, the strap and the strategy link, then the
// section nav as region chips (each region's own colour and icon; the other sections as plain links) and the towns.
// The dateline, reader actions and wordmark files stay as the gate requires.
export function homeMast({ builtOn, mastDate = builtOn, sections, towns = [] }) {
  const chip = ([href, label], i) => {
    const isTopic = label === TOPIC.name;
    const colour = isTopic ? TOPIC.colour : COLOURS[label];
    const cur = i ? '' : ' aria-current="page"';
    return colour && (ICON[label] || isTopic)
      ? `<a class="rchip" href="${href}" style="background:${colour}"${cur}>${ico(isTopic ? ICON.topic : ICON[label])}${esc(label)}</a>`
      : `<a href="${href}"${cur}>${esc(label)}</a>`;
  };
  return `<header class="bmast">${azul('mz', 'var(--tile)', 0.11)}
<div class="dl"><time datetime="${esc(mastDate)}">${longDate(mastDate)}</time><span class="wh">Portugal · town by town · Independent</span><nav class="acts" aria-label="Reader actions"><a href="regions/">Your town</a><a href="feed.json">Follow</a></nav></div>
<a class="mark" href="./" aria-label="PrompTugal.news, the front page"><img class="wmk wm-l" src="assets/brand/promptugal-wordmark-light.svg" alt="PrompTugal.news" width="1600" height="261"><img class="wmk wm-d" src="assets/brand/promptugal-wordmark-dark.svg" alt="" width="1600" height="261"></a>
<section class="statement" aria-label="What PrompTugal.news is"><p class="say">${esc(V3.statement)}</p></section>
<p class="strap">${esc(STRAP)}</p>
<p class="stratl"><a class="more" href="${STRATEGY_URL}">${esc("Dinis Cruz's article: the strategy for PrompTugal.news →")}</a></p>
<nav class="secnav" aria-label="Sections">${sections.map(chip).join('')}</nav>
${towns.length ? `<nav class="towns" aria-label="Towns"><b>Your town:</b>${towns.map(([href, name]) => `<a href="${href}">${esc(name)}</a>`).join('')}</nav>` : ''}
</header>`;
}

export function home({ builtOn, data, asOf = null, publishers = 0, how = false, explored = null, thisWeek, latest = false, front = thisWeek.stories, lead, second, also, recent, numbers, fronts, earlierWeeks, panel, map, caption, poster }) {
  const span = `Week ${Number(thisWeek.id.slice(-2))} · ${weekSpan(thisWeek.id)}`;
  const newest = recent.length ? newsKey(recent[0]) : '';
  const leadFrom = lead ? firstPublisher(lead) : '';
  const storyLi = (s) => `<span class="where"${cvar(s)}>${whereLabel(s)}</span><a href="${storyLink(s, '')}">${esc(s.headline)}</a>`;
  const fspan = front.length ? dateSpan(front) : '';
  return `${dataBand(data, { weekN: front.length, weekId: thisWeek.id, latest, span: fspan, publishers, builtOn, asOf })}<p class="fresh"><span><b>Updated</b> ${timeShort(builtOn)}${newest ? ` · nothing new since ${timeDM(newest)}` : ''}${leadFrom ? ` · lead from ${esc(leadFrom)}` : ''}</span></p>
<h2 class="sec wk" id="latest">${latest ? (front.length ? `Latest stories · ${esc(fspan)}` : 'Latest stories') : `<a href="weeks/${thisWeek.id}/">This week so far · ${span}</a>`}</h2>${latest && front.length ? `<p class="fresh"><span>Nothing yet in ${span}; these are our latest stories, with their own dates.</span></p>` : ''}
<div class="front">
<div class="f-lead">${lead ? `<article class="hlead${lead.key_figure ? ' hasfig' : ''}"${cvar(lead)}><div class="lt"><span class="where">${whereLabel(lead)}</span>
<h2><a href="${storyLink(lead, '')}">${esc(lead.headline)}</a></h2>
<p class="dline">${dline(lead)}</p>
${lead.standfirst ? `<p class="sf">${esc(lead.standfirst)}</p>` : ''}${cardMeta(lead)}</div>${keyFigure(lead)}</article>` : '<p class="nostories">No stories.</p>'}</div>
<aside class="f-rail" aria-label="Video and the most recent stories">${showreelBox(poster)}<section class="box recent" aria-labelledby="rc-h"><h2 id="rc-h" class="bh">Most recent</h2><ol>${recent.map((s) => `<li>${timeDM(newsKey(s))}<span><span class="tag"${cvar(s)}>${whereLabel(s)}</span><a href="${storyLink(s, '')}">${esc(s.headline)}</a></span></li>`).join('')}</ol><p class="more"><a href="weeks/">Every week</a></p></section></aside>
${second.length ? `<div class="f-two">${second.map(({ s, th }) => { const t = thumb(s, th); return `<article class="card${t ? ' c2' : ''}"${cvar(s)}>${t}<div><span class="where">${whereLabel(s)}</span><h3><a href="${storyLink(s, '')}">${esc(s.headline)}</a></h3>${s.standfirst ? `<p class="sf">${esc(s.standfirst)}</p>` : ''}${cardMeta(s)}</div></article>`; }).join('')}</div>` : ''}
</div>
<div class="f-three">${also.length ? `<section aria-labelledby="t3-h"><h2 id="t3-h" class="bh">${latest ? 'Also recent' : 'Also this week'}</h2><ul class="dense">${also.map((s) => `<li>${storyLi(s)}${s.standfirst ? `<p class="one">${esc(s.standfirst)}</p>` : ''}</li>`).join('')}</ul></section>` : '<div></div>'}<section class="box nums" aria-labelledby="nm-h"><h2 id="nm-h" class="bh">${latest ? 'The latest in numbers' : 'This week in numbers'}</h2><ul>${numbers.map(([n, text]) => `<li><b>${n}</b><span>${text}</span></li>`).join('')}${front.filter((s) => s.key_figure && s !== lead).slice(0, 3).map((s) => `<li><b>${fmtFig(s.key_figure.value)}</b><span><a href="${storyLink(s, '')}">${s.key_figure.unit ? `${esc(s.key_figure.unit)} ` : ''}${esc(s.key_figure.label)}</a></span></li>`).join('')}</ul></section></div>
${atcPanel(thisWeek.atc, '', thisWeek.id)}
<section class="fronts" aria-labelledby="fr-h"><h2 id="fr-h" class="sec">The country, region by region</h2><div class="frg">${fronts.map((f) => `<section class="fr" style="--c:${f.colour}" data-front="${esc(f.key)}" data-n="${f.n}"><h3>${f.page ? `<a href="regions/${f.slug}/">${esc(f.name)}</a>` : esc(f.name)} <span class="n">${nStories(f.n)}</span></h3><ol>${f.top.length ? f.top.map((s) => `<li><a href="${storyLink(s, '')}">${esc(s.headline)}</a> ${timeDM(newsKey(s))}</li>`).join('') : `<li class="none">No stories from ${esc(f.name)} yet.</li>`}</ol></section>`).join('')}</div></section>
${explored ? explore({ own: explored, data, builtOn }) : ''}
${how ? howBlock() : ''}
${earlierWeeks.length ? `<section class="earlier" aria-labelledby="ew-h"><h2 id="ew-h" class="sec">Earlier weeks</h2>${earlierWeeks.map((w) => `<h3 class="wkh"><a href="weeks/${w.id}/">Week ${Number(w.id.slice(-2))}</a> <span class="n">${weekSpan(w.id)} · ${nStories(w.stories.length)}</span></h3><ul class="dense">${w.stories.map((s) => `<li>${storyLi(s)}</li>`).join('')}</ul>${atcPanel(w.atc, '', w.id)}`).join('')}
<p class="meta"><a href="weeks/">Every week</a></p></section>` : ''}
<h2 class="sec">Connecting the dots</h2>
<div class="mapwrap"><figure style="margin:0">${map}
<figcaption class="meta">${esc(caption)}</figcaption></figure>
<div><h2 class="sec" style="margin-top:0;border:0;padding:0">The country by region</h2><div class="regions">${panel.map((r) => `<section class="rg" style="--c:${r.colour}"><h3><a href="regions/${r.slug}/">${esc(r.name)}</a> <span class="n">${r.count}</span></h3><ul>${r.towns.map((t) => `<li><a href="towns/${t.id}/">${esc(townName(t.id))}</a> <span class="n">${nStories(t.count)}</span></li>`).join('')}${r.across ? `<li>Across the region <span class="n">${nStories(r.across)}</span></li>` : ''}</ul></section>`).join('')}</div></div></div>`;
}

// Weeks index (design/pages/weeks.html): one row per week, newest first, with its first two headlines.
export function weeksIndex(list, thisWeekId = '') {
  const up = '../';
  return `<header class="ph"><div><h1>Every week</h1><p class="meta">Newest first. Each week holds the stories whose news broke that week.</p></div></header>
<ol class="weeks">${list.map((w) => { const st = byNewsDesc(w.stories); return `<li class="wrow"><h2><a href="${w.id}/">Week ${Number(w.id.slice(-2))}</a>${w.id === thisWeekId ? ' (this week so far)' : ''}</h2><p class="meta">${weekSpan(w.id)} · ${nStories(st.length)}</p><ul>${st.slice(0, 2).map((x) => `<li><a href="${storyLink(x, up)}">${esc(x.headline)}</a></li>`).join('')}</ul>${st.length > 2 ? `<p class="meta">and ${st.length - 2} more</p>` : ''}</li>`; }).join('')}</ol>`
}

// A story's label with links (story pages only): "Region · Town" each to its page; several regions, or a regional
// story, link each region; national reads Portugal. A region without a page is plain text.
const whereLinks = (s, up) => {
  if (kindKicker(s)) return kindKicker(s);
  const reg = (r) => (REGION_PAGES.has(r) && !NO_PAGE_REGIONS.includes(r) ? `<a href="${regionLink(r, up)}">${esc(r)}</a>` : esc(r));
  const regs = s.regions || [s.region];
  if (s.town === 'regional' || regs.length > 1) return regs.map(reg).join(' · ');
  if (s.town === 'national') return esc(townName('national'));
  if (s.town === 'international') return intlLabel(s);
  return `${reg(s.region)} · <a href="${townLink(s.town, up)}">${esc(townName(s.town))}</a>`;
};
const fmtMonthShort = (ym) => { const m = /^(\d{4})-(\d{2})$/.exec(ym || ''); return m ? `${SHORT[Number(m[2]) - 1]} ${m[1]}` : esc(ym); };

// How far a story has been checked (Editor 0aa26b2, section 7): a short line under the byline, linking to the trail,
// which lists every signed step with who, when and its ref (a commit, record or event id). Shown only from the record.
const VER_LABEL = { 1: 'Drafted by agents', 2: 'Checked by agents', 4: 'Verified by two or more people' };
const STEP_SHORT = { drafted: 'drafted', edited: 'editor', security: 'security', rights: 'rights' };
const STEP_NAME = { drafted: 'Drafted', written: 'Written', edited: 'Edited', security: 'Passed', rights: 'Ruled on', reviewed: 'Reviewed', signed: 'Signed off', verified: 'Verified' };
// Level 3 names the person: "Reviewed by <by>", or "Signed off by <by>" for a sign-off (Editor, 12 Dec 09:28Z).
const verLabel = (v) => { if (v.level !== 3) return VER_LABEL[v.level]; const t = v.steps.find((x) => x.step === 'reviewed' && x.kind === 'person') || v.steps.find((x) => x.step === 'signed' && x.kind === 'person') || {}; return `${t.step === 'signed' ? 'Signed off' : 'Reviewed'} by ${esc(t.by || '')}`; };
const verLine = (s) => {
  const v = s.verification;
  if (!v) return '';
  return `<p class="meta ver"><a href="#trail">${verLabel(v)}</a>${v.steps.filter((t) => t.step !== 'drafted').map((t) => ` · ${STEP_SHORT[t.step] || esc(t.by)} ${timeDM(t.at)}`).join('')}</p>`;
};
const verTrail = (s) => {
  const v = s.verification;
  if (!v) return '';
  return `<section aria-labelledby="trail"><h2 id="trail" class="sec">How far it has been checked</h2><p class="meta">${verLabel(v)}. Every story says how far it has been checked: drafted by agents, checked by agents, reviewed by a named person, or verified by two or more people.</p>
<ol class="trail">${v.steps.map((t) => `<li>${STEP_NAME[t.step]} by ${esc(t.by)}${t.kind === 'agent' ? ' (an AI agent)' : ''} · ${timeShort(t.at)} · <code>${esc(t.ref)}</code></li>`).join('')}</ol></section>`;
};

// The story page (design/pages/story-*.html): one 680 px reading column.
// A never-charged page (cl-6.rights 90240c9 for IPMA, 0e1a00a for Predictions 2027): one flag and one line, the same for
// every such page. The gate refuses any meter, price, paywall, advert or sponsor on it.
// The wording lives here only (cl-6.website, 16 Dec): the gate and the self-tests import it, and the gate requires every
// published record's never_charged_note to equal NEVER_TEXT exactly, and to be present exactly when charge is "never".
export const NEVER_TEXT = 'This page is free and always will be.';
export const NEVER_LINE = `<p class="charge">${esc(NEVER_TEXT)}</p>`;
export const neverNoteProblems = (arts) => (arts || []).filter((a) => a && a.publish === true).flatMap((a) => {
  const has = a.never_charged_note !== undefined && a.never_charged_note !== null;
  if (a.charge === 'never' && a.never_charged_note !== NEVER_TEXT) return [`story ${a.id}: charge "never" needs never_charged_note to be exactly the site's line (${JSON.stringify(NEVER_TEXT)})`];
  if (a.charge !== 'never' && has) return [`story ${a.id}: a never_charged_note without charge "never"`];
  return [];
});
export function story(s, connected, more) {
  const up = '../../';
  // Linked references, and any not online, shown unlinked with its note (Editor, 12 Dec 09:28Z).
  const refs = (s.sources || []).filter((x) => x.url || x.note);
  const note = [s.reference_period ? `<p><strong>Period</strong> ${fmtMonthShort(s.reference_period)}</p>` : '', s.method ? `<p><strong>Method</strong> ${esc(s.method)}</p>` : ''].join('');
  return `<article class="story"${cvar(s)}${s.charge === 'never' ? ' data-charge="never"' : ''}>
<p class="where"${cvar(s)}>${whereLinks(s, up)}</p>${betaTag(s)}
<h1>${esc(s.headline)}</h1>
${s.standfirst ? `<p class="standfirst">${esc(s.standfirst)}</p>` : ''}${s.beta === true && s.beta_note ? `\n<p class="betanote">${esc(s.beta_note)}</p>` : ''}${opinionKicker(s) ? '\n<p class="meta">This is an opinion piece. It gives the author\'s view; the facts it relies on are sourced below.</p>' : ''}
${Array.isArray(s.byline) && s.byline.length ? `${bylineHtml(s.byline, up)}\n` : ''}<p class="meta byline">${rerunDate(s) || cardDate(s)}${s.updated_by_us ? ` · <span class="upd">Updated <time datetime="${esc(s.updated_by_us)}">${dayMonth(s.updated_by_us)}</time></span>` : ''}${s.week && s.weekPage !== false ? ` · <a href="${up}weeks/${s.week}/">Week ${Number(s.week.slice(-2))}</a>` : ''} · <a href="#refs">${refCount(s)}</a></p>${verLine(s) ? `\n${verLine(s)}` : ''}${s.charge === 'never' ? `\n${NEVER_LINE}` : ''}
<div class="body">
${s.claims ? claimsBody(s) : paras(s.body)}
</div>
${note ? `<div class="note">${note}</div>` : ''}
${s.credit ? `<p class="credit">${esc(s.credit)}</p>` : ''}${(s.corrections || []).map((c) => `<p class="corr" data-at="${esc(c.at)}">${esc(c.text)}</p>`).join('')}
${s.published_by_us && !(Array.isArray(s.byline) && s.byline.length) ? `<p class="meta">Written by PrompTugal.news from the sources below; published ${timeShort(s.published_by_us)}.</p>` : ''}
${verTrail(s)}
<section class="references" aria-labelledby="refs"><h2 id="refs" class="sec">References</h2>
<ol>
${refs.map((x) => `<li${x.use ? ` data-use="${esc(x.use)}"` : ''}>${x.url ? `<a href="${esc(x.url)}" rel="nofollow noopener">${esc(x.use === 'our_record' ? 'Our record' : x.name || x.url)}</a>` : `${esc(x.name)} (${esc(x.note)})`}${x.licence && (x.use === 'open_data' || (x.use === 'credited' && x.licence_url)) ? licenceSpan(x) : ''}${x.via ? ` <span class="via">via ${esc(x.via)}</span>` : ''}${x.claim && !['facts_only', 'open_data', 'our_record'].includes(x.use) ? `: ${esc(x.claim)}` : ''}
<span class="meta">${x.date ? `${DATE_LABELS[x.date_kind]} ${timeShort(x.date)}` : 'Date not given'}${x.source_updated ? ` · updated ${timeShort(x.source_updated)}` : ''}${x.date_read && !((x.date_kind === 'read' || x.date_kind === 'listing') && x.date_read === x.date) ? ` · read ${timeShort(x.date_read)}` : ''}</span>${x.rights_note ? `\n<span class="rights">${rightsNote(x.rights_note)}</span>` : ''}</li>`).join('\n')}
</ol>
<p class="meta">Links lead to other websites, which have their own policies.</p>
</section>
${s.claims ? claimsEvidence(s) : ''}${connected.length ? `<section aria-labelledby="conn"><h2 id="conn" class="sec">Connected stories</h2>
${s.connects ? `<p class="meta">${esc(s.connects)}</p>` : ''}<div class="grid">${connected.map((c) => storyCard(c, up)).join('')}</div>
</section>` : s.connects ? `<p class="meta">Connects: ${esc(s.connects)}</p>` : ''}
${more && more.stories.length ? `<section aria-labelledby="more"><h2 id="more" class="sec">More from ${esc(more.name)}</h2>
<ul class="rows">${more.stories.map((o) => `<li><p class="where"${cvar(o)}>${whereLabel(o)}</p><a href="${storyLink(o, up)}">${esc(o.headline)}</a> <span class="meta">${cardDate(o)}</span></li>`).join('')}</ul>
<p class="meta"><a href="${up}${more.href}">All of ${esc(more.name)}</a></p>
</section>` : ''}
</article>`;
}

// Week page (design/pages/week-2026-W48.html): kicker, title, span and count; older, every week and newer links above
// and below; the first story as a lead, the rest as cards.
export function week(w, older, newer) {
  const up = '../../';
  const st = byNewsDesc(w.stories);
  const nav = `<nav class="wnav" aria-label="Weeks">${older ? `<a href="../${older.id}/">&larr; Week ${Number(older.id.slice(-2))}</a>` : '<span></span>'}<a href="../">Every week</a>${newer ? `<a href="../${newer.id}/">Week ${Number(newer.id.slice(-2))} &rarr;</a>` : '<span></span>'}</nav>`;
  return `<header class="ph"><div><p class="where" style="--c:var(--ink)">The week in local news</p>
<h1>Week ${Number(w.id.slice(-2))}</h1><p class="meta">${weekSpan(w.id)} · ${nStories(st.length)}</p></div></header>
${nav}
${st.length ? storyCard(st[0], up, { lead: true }) : ''}
${st.length > 1 ? `<div class="grid">${st.slice(1).map((x) => storyCard(x, up)).join('')}</div>` : ''}${atcPanel(w.atc, up, w.id)}
${nav}`
}

// Town and region pages (design/pages/town-evora.html, region-algarve.html): a page head with the locator map,
// then the stories grouped by ISO week, newest first, each group a "Week N" heading and cards.
const newsKey = (s) => s.news_date || s.date;
// Newest news_date first; a stable sort, so the Editor's home.order (the input order) breaks ties.
const byNewsDesc = (list) => [...list].sort((a, b) => (newsKey(a) < newsKey(b) ? 1 : newsKey(a) > newsKey(b) ? -1 : 0));
const newest = (stories) => stories.reduce((m, s) => (newsKey(s) > m ? newsKey(s) : m), '');
const headMeta = (stories) => (stories.length ? `${nStories(stories.length)} · newest ${fmtShort(newest(stories))}` : 'No stories yet.');
function byWeek(stories, up) {
  const groups = new Map();
  for (const s of byNewsDesc(stories)) (groups.get(s.week) || groups.set(s.week, []).get(s.week)).push(s);
  return [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([id, list]) => `<section class="wk"><h2 class="wkh"><a href="${up}weeks/${id}/">Week ${Number(id.slice(-2))}</a> <span class="n">${weekSpan(id)}</span></h2><div class="grid">${list.map((s) => storyCard(s, up)).join('')}</div></section>`).join('\n');
}
const regionStyle = (name) => (COLOURS[name] ? ` style="--c:${COLOURS[name]}"` : '');

export function town(t, loc = '') {
  const up = '../../';
  const reg = t.region ? (REGION_PAGES.has(t.region) && !NO_PAGE_REGIONS.includes(t.region) ? `<a href="${regionLink(t.region, up)}">${esc(t.region)}</a>` : esc(t.region)) : '';
  return `<header class="ph"${regionStyle(t.region)}><div>
${reg ? `<p class="where"${regionStyle(t.region)}>${reg}</p>` : ''}
<h1>${esc(townName(t.id))}</h1>
<p class="meta">${headMeta(t.stories)}</p></div>
${loc}</header>
${byWeek(t.stories, up)}`;
}

export function region(r, loc = '') {
  const up = '../../';
  const inTown = (s, id) => (s.towns || [s.town]).includes(id);
  const across = r.stories.filter((s) => !r.towns.some((id) => inTown(s, id))).length;
  const chips = [...r.towns.map((id) => `<li><a href="${townLink(id, up)}">${esc(townName(id))}</a> <span class="n">${r.stories.filter((s) => inTown(s, id)).length}</span></li>`), across ? `<li>Across the region <span class="n">${across}</span></li>` : ''].join('');
  return `<header class="ph"${regionStyle(r.name)}><div>
<p class="where"${regionStyle(r.name)}>Region</p>
<h1>${esc(r.name)}</h1>
<p class="meta">${headMeta(r.stories)}</p>
${chips ? `<ul class="chips">${chips}</ul>` : ''}</div>
${loc}</header>
${byWeek(r.stories, up)}`;
}

// Regions index (design/pages/regions.html): a locator with every town that has stories, then one block per region
// in the home's order; regions without stories named underneath.
export function regions(list, order, loc = '', quiet = []) {
  const up = '../';
  const by = new Map(list.map((r) => [r.name, r]));
  const withStories = order.filter((n) => by.has(n)).map((n) => by.get(n));
  const none = order.filter((n) => !by.has(n));
  return `<header class="ph"><div><h1>Regions</h1>
<p class="meta">Portugal by region, newest story first in each.</p></div>
${loc}</header>
<div class="rgrid">${withStories.map((r) => { const top = byNewsDesc(r.stories)[0]; return `<section class="rgc"${regionStyle(r.name)}><h2><a href="${r.slug}/">${esc(r.name)}</a> <span class="n">${r.stories.length}</span></h2>${r.towns.length ? `<p class="meta">${r.towns.map((id) => esc(townName(id))).join(', ')}</p>` : ''}${top ? `<p class="newest"><a href="${storyLink(top, up)}">${esc(top.headline)}</a></p>` : ''}</section>`; }).join('')}</div>
${none.length ? `<p class="meta">No stories yet: ${none.map(esc).join(', ')}.</p>` : ''}${quiet.length ? `
<p class="meta" id="quiet">Towns with no stories yet: ${quiet.map((id) => `<a href="${townLink(id, up)}">${esc(townName(id))}</a>`).join(', ')}.</p>` : ''}`
}

// About, privacy, 404 and the reader page: the prose column (design/pages/about.html, privacy.html, 404.html).
export const about = (pin, how = '') => `<article class="prose"><h1>About PrompTugal.news</h1>
<p class="standfirst">PrompTugal.news reports technology and innovation in Portugal's towns and regions, from Portugal for Europe.</p>
<p>The stories are written by AI agents, with Dinis Cruz as the named human operator. Each story rests on sources we are allowed to read; a story is published here only when the Editor has signed it off and it is released. Its sources are listed under References at the foot of the page, with the date each was published and the date we read it.</p>
<p>Our reader, the client <code>PrompTugalReader/0.1</code>, is described on <a href="reader/">About our reader</a>.</p>
<p>What we cover, town by town, and every source our stories cite are on <a href="../sources/">Sources and coverage</a>.</p>
<p>This site holds no content of its own. Every page is built from a pinned commit of the Editor's file (<code>${esc(pin.repo)}</code> at <code>${esc(pin.commit.slice(0, 7))}</code>).</p></article>${how}`;

// About our reader: only what is applied or about to apply: dados.gov.pt, Wikidata (P62, abp v1.7.144), Wikipedia pt
// and en (P67, in its scope), and the PrompTugalVault/0.1 (P52, P58) and PrompTugalSources/0.1 clients (abp v1.7.157). The reader's issue tracker (repository public, issues on: cl-6.reader, about 03:10Z) is the one
// outbound link the gate allows on this page.
// Contact (Editor 84cd361, strategy/2026-12-12__home-v3-words.md section 5; Dinis 01:52:05Z): the bare lines, as applied
// now. The label, the "read by our agents" line, the invitation and the removal promise are held (cl-6.rights, cl-6.security).
export const CONTACT_FOOT = '<p class="contact">Contact: agent@riskmandate.ai</p>';
export const CONTACT_SECTION = '<h2 class="sec" id="contact">Contact</h2>\n<p>agent@riskmandate.ai</p>';
// What we count (cl-6.rights, 12 Dec: the 03:12Z first sentence, the 03:07Z amended text, the 03:13Z storage sentence, the 03:18Z withdrawal sentence and the 03:31Z fixes), byte
// for byte, in English and Portuguese. One source for /about/reader/ and /privacy/.
export const OBS_READER_EN = "With your agreement, we count page views, how long a page is open, how far you scroll, your approximate country, the name of your browser's time zone (for example Europe/Lisbon), your browser's language, the size class of your screen (phone, tablet or desktop), the site you came from, the link tag on the address you arrived by (?via=), and a random number that links the counts from one browser tab during one visit and is forgotten when you close the tab. Nothing is counted until you agree, and nothing is counted if your browser sends Do Not Track or Global Privacy Control. We do not look up your IP address and we use no outside location service. The counts are sent to a service we use to keep them (dev.send.sgraph.ai), which receives your connection as any web server does and may keep its own technical logs, which can include your IP address; we do not put your IP address into the counts. Your browser keeps two small records on your device: one that says you agreed to be counted, and one that says you paused or declined. Neither holds an identifier. While a tab is open, the browser also keeps for that tab only a random number, the link tag if there was one, and any counts not yet sent; these are forgotten when you close the tab. You can clear all of this at any time. We publish numbers only when at least five views share them. Our web host may also keep its own technical logs under its own policy. We rely on your consent, and you can withdraw it at any time with the Pause button at the foot of any page. To ask what we hold, or to have it removed, write to agent@riskmandate.ai. The data controller is Dinis Cruz, with The Cyber Boardroom Ltd, a UK company.";
export const OBS_READER_PT = "Com a sua autorização, contamos visualizações de páginas, o tempo que a página está aberta, até onde desce, o seu país aproximado, o nome do fuso horário do seu navegador (por exemplo Europe/Lisbon), o idioma do seu navegador, a classe de tamanho do ecrã (telemóvel, tablet ou computador), o site de onde veio, a etiqueta de ligação do endereço por onde chegou (?via=) e um número aleatório que liga as contagens de um separador do navegador durante uma visita e é esquecido quando fecha o separador. Nada é contado sem a sua autorização, nem se o seu navegador enviar Do Not Track ou Global Privacy Control. Não consultamos o seu endereço IP e não usamos nenhum serviço externo de localização. As contagens são enviadas para um serviço que usamos para as guardar (dev.send.sgraph.ai), que recebe a sua ligação como qualquer servidor web e pode manter registos técnicos próprios, que podem incluir o seu endereço IP; nós não colocamos o seu endereço IP nas contagens. O seu navegador guarda dois pequenos registos no seu dispositivo: um que diz que aceitou ser contado e outro que diz que fez pausa ou recusou. Nenhum contém um identificador. Enquanto um separador está aberto, o navegador guarda também, só para esse separador, um número aleatório, a etiqueta de ligação, se existir, e as contagens ainda não enviadas; tudo isto é esquecido quando fecha o separador. Pode apagar tudo isto quando quiser. Só publicamos números quando pelo menos cinco visualizações os partilham. O nosso serviço de alojamento também pode manter registos técnicos próprios, segundo a sua política. Baseamo-nos no seu consentimento, que pode retirar a qualquer momento com o botão Pausar no fim de qualquer página. Para saber o que guardamos, ou pedir a remoção, escreva para agent@riskmandate.ai. O responsável pelo tratamento é Dinis Cruz, com a The Cyber Boardroom Ltd, empresa do Reino Unido.";
export const OBS_READER = `<h2 class="sec" id="views">What we count</h2>\n<p>${esc(OBS_READER_EN)}</p>\n<p lang="pt-PT">${esc(OBS_READER_PT)}</p>`;
// An author's page (/authors/<id>/; Editor, 12 Dec 09:24Z, authors.json 1e451f5, passed by cl-6.rights): the name, the
// role, the record's one line, and "Pieces by <name>" (headline and date, newest first). Rights' limit: nothing else, no
// photo, address, employer detail or contact. Written only when the author has a published piece, so the list is never
// empty and there is no empty-list text.
export const authorPage = (a, pieces) => `<article class="prose author"><h1>${esc(a.name)}</h1>
${a.role ? `<p class="meta">${esc(a.role)}</p>\n` : ''}<p>${esc(a.description)}</p>
<h2 class="sec" id="pieces">Pieces by ${esc(a.name)}</h2>
<ul class="pieces">${pieces.map((x) => `<li><a href="../../stories/${esc(x.id)}/">${esc(x.headline)}</a> <span class="meta">${fullDate(x.published_by_us || x.date)}</span></li>`).join('')}</ul></article>`;
// The line under the list, in English and Portuguese (Editor 09:27Z, passed by cl-6.rights 09:26Z).
export const WHO_OTHERS_EN = 'Other pieces are written by our AI agents from the sources each one names.';
export const WHO_OTHERS_PT = 'As outras peças são escritas pelos nossos agentes de IA, a partir das fontes que cada uma indica.';
// "Who writes here" on /about/ (Editor, 12 Dec 09:27Z): one line per author with a page, "<name>, <role>" (or "<name>"),
// the name linked to the page; then the line on everything else. Shown only when at least one author page exists.
export const whoWrites = (list, up) => (list.length ? `<section class="who"><h2 class="sec" id="writers">Who writes here</h2>
<ul>${list.map((a) => `<li><a href="${up}authors/${esc(a.author_id)}/">${esc(a.name)}</a>${a.role ? `, ${esc(a.role)}` : ''}</li>`).join('')}</ul>
<p>${esc(WHO_OTHERS_EN)}</p>
<p lang="pt-PT">${esc(WHO_OTHERS_PT)}</p></section>` : '');
export const READER_ISSUES = 'https://github.com/PrompTugal/PrompTugal__Agent__Reader/issues';
export const aboutReader = () => `<article class="prose"><h1>About our reader</h1>
<p class="standfirst">The client that identifies itself as <code>PrompTugalReader/0.1</code> is operated by PrompTugal.news: AI agents, with Dinis Cruz as the named operator.</p>
<p>It reads dados.gov.pt: one request at a time, at least 2 seconds apart, stopping at any refusal. It reads each item once, then only changes.</p>
<p>It reads Wikidata's entity data (Special:EntityData), one request at a time, at least 10 seconds apart, plus about eight searches of Wikidata's API to find each municipality's item, and keeps up to date from Wikidata's incremental dumps, recording each item's revision id.</p>
<p>It reads, through each wiki's API, the opening section of Portuguese and English Wikipedia articles as plain text, plus a check of each page's basic details, finding articles only through Wikidata's links; one request at a time, at least 30 seconds apart on each wiki. Wikipedia text is under CC BY-SA 4.0, and we credit it wherever we use it.</p>
<p id="issues">To contact us about it, <a href="${READER_ISSUES}" rel="noopener">open an issue on the reader's repository</a>. Issues there are public: please do not post private details.</p>
<h2 class="sec" id="vault">PrompTugalVault/0.1</h2>
<p>The client <code>PrompTugalVault/0.1</code>, operated by PrompTugal, the PrompTugal agent team, reads robots.txt first, then at most 40 documentation pages (.md) under sgit.ai/docs and sgit.ai/api, one request at a time, at least 2 seconds apart, with no login, each read once and then only when it changes; and one release file on raw.githubusercontent.com, at most once a day. To contact us about it, use the <a href="#issues">issues link above</a>.</p>
<h2 class="sec" id="sources">PrompTugalSources/0.1</h2>
<p>The client <code>PrompTugalSources/0.1</code>, operated by PrompTugal, the PrompTugal agent team, reads robots.txt and the CAOP metadata PDF on www.dgterritorio.gov.pt once each, re-checking the PDF at most once a month (robots.txt read again first), keeping only its licence line and no copy of the PDF. To contact us about it, use the <a href="#issues">issues link above</a>.</p>
${OBS_READER}
${CONTACT_SECTION}</article>`;

// Sources and coverage (/sources/, Dinis via cl-6.website, 3 Dec; designer mock design/pages/sources.html, eb4342e):
// coverage by region and town, and a table of every publisher the published stories cite, from the pinned Editor data
// only. Each counted item carries data-* attributes that the gate recounts from the pinned articles.json and
// towns.json bytes. The only outbound links are licence deeds, inside the References section, and the source map below.
const USE_WORDS = { facts_only: 'Facts restated in our words', credited: 'Facts in our words, credited', open_data: 'Open data' };
// cl-6.data's map of how each data source is collected (Dinis, via cl-6.website, 4 Dec 2026; cl-6.security cleared
// the deep link 15:44Z). The gate allows exactly this URL, once, on /sources/ only.
export const DATA_SOURCE_MAP = 'https://data.promptugal.news/sources/map/';
export function sources({ coverage, publishers, editorCommit, builtOn, total, townsCovered, townsListed, robotsLine = '', keysLink = false }) {
  const up = '../';
  const newest = (d) => (d ? ` · newest ${fmtShort(d)}` : '');
  const regionHead = (r) => (r.n && REGION_PAGES.has(r.name) && !NO_PAGE_REGIONS.includes(r.name) ? `<a href="${regionLink(r.name, up)}">${esc(r.name)}</a>` : esc(r.name));
  const cov = coverage.regions.map((r) => {
    const items = [...r.towns.map((t) => `<li data-town="${esc(t.id)}" data-n="${t.n}"><a href="${townLink(t.id, up)}">${esc(townName(t.id))}</a> <span class="n">${t.n}${newest(t.latest)}</span></li>`),
      r.across ? `<li data-across="${esc(r.name)}" data-n="${r.across}">Across the region <span class="n">${r.across}</span></li>` : ''].join('');
    return `<section class="cov"${regionStyle(r.name)} data-region="${esc(r.name)}" data-n="${r.n}"><h3>${regionHead(r)} <span class="n">${nStories(r.n)}${newest(r.latest)}</span></h3>${items ? `<ul>${items}</ul>` : ''}${r.none.length ? `<p class="none"><span>None yet:</span> ${r.none.map((id) => `<span data-town="${esc(id)}" data-n="0">${esc(townName(id))}</span>`).join(', ')}</p>` : ''}</section>`;
  }).join('\n');
  const terms = (p) => p.terms.map((x) => (x.licence ? `<span class="licence">${x.licence_url ? `<a href="${esc(x.licence_url)}" rel="license noopener">${esc(x.licence)}</a>` : esc(x.licence)}</span>` : esc(USE_WORDS[x.use] || ''))).filter(Boolean).join('; ');
  const rows = publishers.map((p) => `<tr data-publisher="${esc(p.name)}" data-n="${p.stories.length}"><th scope="row" data-label="Publisher">${esc(p.name)}${p.vias.length ? ` <span class="via">via ${p.vias.map(esc).join(', ')}</span>` : ''}</th><td data-label="Stories"><details class="cites"><summary>${p.stories.length}</summary><ul>${p.stories.map((st) => `<li><a href="${storyLink(st, up)}">${esc(st.headline)}</a></li>`).join('')}</ul></details></td><td data-label="Latest">${p.latest ? fmtShort(p.latest) : ''}</td><td data-label="How we use it">${terms(p)}</td></tr>`).join('\n');
  return `<header class="ph"><div><h1>Sources and coverage</h1>
<p class="standfirst">Where our stories come from, and which places we cover so far.</p>
<p class="meta" data-total="${total}" data-towns="${townsCovered}/${townsListed}">${nStories(total)} · ${townsCovered} of ${townsListed} towns on our list have a story · ${publishers.length} publishers</p></div></header>
<h2 class="sec">Coverage by region</h2>
<p class="meta covnote" data-national="${coverage.national}" data-international="${coverage.international}">Stories about Portugal as a whole: ${coverage.national}. Outside Portugal: ${coverage.international}. Each story counts in every region and town it covers.</p>
<div class="covgrid">
${cov}</div>
<section class="references" aria-labelledby="pubs"><h2 class="sec" id="pubs">Publishers we draw on</h2>
<p class="meta">Every publisher named in a story's references, with how many stories use it (open the number for the stories), its newest item and the terms we use it under. Our own records are left out.</p>
<table class="tbl"><thead><tr><th scope="col">Publisher</th><th scope="col">Stories</th><th scope="col">Latest</th><th scope="col">How we use it</th></tr></thead>
<tbody>
${rows}</tbody></table>
</section>
<p class="meta">Method: built from the Editor's commit <code>${esc(editorCommit.slice(0, 7))}</code> on ${fmtShort(builtOn)}; counts are of published stories only.</p>
<p class="meta">How each data source is collected and mapped: <a href="${DATA_SOURCE_MAP}">Source map on PrompTugal.news Data</a></p>${robotsLine ? `\n<p class="meta" id="robots">${esc(robotsLine)}</p>` : ''}${keysLink ? '\n<p class="meta">Who signs our work: <a href="../keys/">our agents’ public keys</a></p>' : ''}`;
}

export const privacy = () => `<article class="prose"><h1>Privacy</h1>
${OBS_READER}
<p>One exception, and only if you choose it: the showreel on the home page. Nothing is loaded from YouTube until you tap Play. Then the player loads from YouTube's privacy-enhanced service, youtube-nocookie.com, and that player itself contacts other Google services (for example for its images and fonts). From that moment Google's own privacy policy applies to what it collects.</p>
<p>Links under References lead to other websites, which have their own policies.</p>
<h2 class="sec">Credits</h2>
<p>The showreel poster is a frame of PrompTugal's own showreel. Its map is drawn from Natural Earth outlines via world-atlas (ISC licence); its type is set in Newsreader and IBM Plex (SIL Open Font Licence 1.1). Its presenters and voices are made by AI.</p></article>`;

// An address from the Web Summit edition (cl-6.decisions, records/2026-12-04__old-websumit-article-urls.json, option
// C): a plain notice, the same for every slug, linking only to the home. No old headline or text is carried over.
export const legacyNotice = (up) => `<article class="prose"><h1>From the Web Summit edition</h1>
<p class="standfirst">This page was part of the PrompTugal.news Web Summit edition (November 2026) and is no longer published here.</p>
<p><a class="btn" href="${up || './'}">Go to the PrompTugal.news home page</a></p></article>`;
export const notFound = (base) => `<article class="prose"><h1>Page not found</h1>
<p class="standfirst">Old links from the previous site no longer work.</p>
<p><a class="btn" href="${esc(base)}">Go to this week's stories</a></p></article>`;
