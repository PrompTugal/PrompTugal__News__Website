// Page templates: plain functions that return HTML strings. Every internal link is relative, so the site works
// under any base path (GitHub Pages' project address today, the domain later). The only JavaScript is VIDEO_SCRIPT.
import { createHash } from 'node:crypto';
import { DATE_LABELS } from './content.mjs';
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
  ...(script ? [`script-src 'sha256-${b64sha(script)}'`, 'frame-src https://www.youtube-nocookie.com'] : []),
].join('; ');

export function page({ title, depth, body, css, desc = '', base = '', script = '' }) {
  const up = '../'.repeat(depth);
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${esc(csp({ script, base }))}">
${base ? `<base href="${esc(base)}">\n` : ''}<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">\n` : ''}<link rel="alternate" type="application/feed+json" href="${up}feed.json" title="PrompTugal.news">
<style>${css}</style>
</head>
<body>
<header class="top"><a class="brand" href="${up || './'}">PrompTugal.news</a>
<nav><a href="${up}regions/">Regions</a> <a href="${up}about/">About</a></nav></header>
<main>
${body}
</main>
<footer><a href="${up}about/">About</a> · <a href="${up}privacy/">Privacy</a> · <a href="${up}feed.json">Feed</a></footer>
${script ? `<script>${script}</script>\n` : ''}</body>
</html>
`;
}

const storyLink = (s, up) => `${up}stories/${s.id}/`;
const townLink = (t, up) => `${up}towns/${t}/`;
const regionLink = (r, up) => `${up}regions/${slug(r)}/`;
let NO_PAGE_REGIONS = [];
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

export function storyCard(s, up, { lead = false } = {}) {
  return `<article class="card${lead ? ' lead' : ''}">
<h${lead ? 2 : 3}><a href="${storyLink(s, up)}">${esc(s.headline)}</a></h${lead ? 2 : 3}>
${s.standfirst ? `<p class="standfirst">${esc(s.standfirst)}</p>` : ''}
<p class="meta">${storyDate(s)} · ${townLinks(s, up)}${regionLinks(s, up)}</p>
</article>`;
}

export function showreel(poster) {
  return `<aside class="video" aria-labelledby="showreel"><h2 id="showreel">PrompTugal showreel</h2>
<button type="button" id="showreel-play" aria-label="Play the PrompTugal showreel (loads YouTube)">${poster ? `<img src="${esc(poster.src)}" alt="${esc(poster.alt || '')}" width="${poster.width}" height="${poster.height}">` : ''}<span>▶ Play</span></button>
<p class="meta">Plays from YouTube (no-cookie) only when you tap. <a href="https://www.youtube.com/watch?v=${VIDEO_ID}" rel="noopener">Watch on YouTube</a></p>
</aside>`;
}

// The site rebuilds only on a push (Dinis, 3 Dec), so "this week" is the week of the last build: the heading names
// that week and the page says when it was built, so a page left standing into the next week stays honest.
export function home({ thisWeek, lead, earlierWeeks, towns, regions, poster, builtOn }) {
  const rest = thisWeek.stories.filter((s) => s !== lead);
  const label = esc(weekLabel(thisWeek.id));
  return `<section aria-labelledby="this-week"><h2 id="this-week">This week so far · ${thisWeek.stories.length ? `<a href="weeks/${thisWeek.id}/">${label}</a>` : label}</h2>
<p class="meta">Updated ${time(builtOn)}.</p>
<div class="lead-row">${lead ? storyCard(lead, '', { lead: true }) : `<p>${thisWeek.stories.length ? '' : 'Nothing new yet this week.'}</p>`}
${showreel(poster)}</div>
${rest.map((s) => storyCard(s, '')).join('\n')}
</section>
${earlierWeeks.map((w) => `<section class="week" aria-labelledby="w-${w.id}"><h2 id="w-${w.id}"><a href="weeks/${w.id}/">${esc(weekLabel(w.id))}</a></h2>
${w.stories.map((s) => storyCard(s, '')).join('\n')}
</section>`).join('\n')}
<section aria-labelledby="towns" class="index"><h2 id="towns">Towns</h2>
<ul>${towns.map((t) => `<li><a href="towns/${t.id}/">${esc(townName(t.id))}</a> (${t.stories.length})</li>`).join('')}</ul>
</section>
<section aria-labelledby="regions" class="index"><h2 id="regions">Regions</h2>
<ul>${regions.map((r) => `<li><a href="regions/${r.slug}/">${esc(r.name)}</a> (${r.stories.length})</li>`).join('')}</ul>
</section>`;
}

export function story(s, connected) {
  const up = '../../';
  const refs = (s.sources || []).filter((x) => x.url);
  return `<article class="story">
<h1>${esc(s.headline)}</h1>
${s.standfirst ? `<p class="standfirst">${esc(s.standfirst)}</p>` : ''}
<p class="meta">${storyDate(s)} · ${townLinks(s, up)}${regionLinks(s, up)}${s.week ? ` · <a href="${up}weeks/${s.week}/">Week ${Number(s.week.slice(-2))}</a>` : ''}</p>
<div class="body">
${paras(s.body)}
</div>
${s.reference_period ? `<p class="meta">Period: ${fmtMonth(s.reference_period)}</p>` : ''}
${s.method ? `<p class="meta">Method: ${esc(s.method)}</p>` : ''}
${s.credit ? `<p class="credit">${esc(s.credit)}</p>` : ''}
${s.published_by_us ? `<p class="meta">Published by PrompTugal.news on ${time(s.published_by_us)}.</p>` : ''}
<section class="references" aria-labelledby="refs"><h2 id="refs">References</h2>
<ol>
${refs.map((x) => `<li${x.use ? ` data-use="${esc(x.use)}"` : ''}><a href="${esc(x.url)}" rel="nofollow noopener">${esc(x.use === 'our_record' ? 'Our record' : x.name || x.url)}</a>${x.use === 'open_data' && x.licence ? ` <span class="licence">(${esc(x.licence)})</span>` : ''}${x.claim && !['facts_only', 'open_data', 'our_record'].includes(x.use) ? `: ${esc(x.claim)}` : ''}<br>
<span class="meta">${x.date ? `${DATE_LABELS[x.date_kind]} ${time(x.date)}` : 'Date not given'}${x.source_updated ? ` · Updated ${time(x.source_updated)}` : ''}${x.date_read && !(x.date_kind === 'read' && x.date_read === x.date) ? ` · read ${time(x.date_read)}` : ''}</span></li>`).join('\n')}
</ol>
</section>
${s.connects && !connected.length ? `<p class="meta">Connects: ${esc(s.connects)}</p>` : ''}
${connected.length ? `<section aria-labelledby="conn"><h2 id="conn">Connected stories</h2>
${s.connects ? `<p class="meta">${esc(s.connects)}</p>` : ''}
${connected.map((c) => storyCard(c, up)).join('\n')}
</section>` : ''}
</article>`;
}

// "2026-W49" -> "Week 49: 30 November to 6 December 2026"
export function weekLabel(id) {
  const [, y, w] = /^(\d{4})-W(\d{2})$/.exec(id);
  const jan4 = Date.UTC(+y, 0, 4), mon = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * 864e5 + (w - 1) * 7 * 864e5;
  const d = (t) => new Date(t).toISOString().slice(0, 10);
  const from = fmtDate(d(mon)), to = fmtDate(d(mon + 6 * 864e5));
  return `Week ${Number(w)}: ${from.slice(-4) === to.slice(-4) ? from.slice(0, -5) : from} to ${to}`;
}

export function week(w) {
  const up = '../../';
  return `<h1>${esc(weekLabel(w.id))}</h1>
${w.stories.map((s) => storyCard(s, up)).join('\n')}`;
}

export function town(t) {
  const up = '../../';
  return `<h1>${esc(townName(t.id))}</h1>
${t.region ? `<p class="meta">Region: <a href="${regionLink(t.region, up)}">${esc(t.region)}</a></p>` : ''}
${t.stories.map((s) => storyCard(s, up)).join('\n')}`;
}

export function region(r) {
  const up = '../../';
  return `<h1>${esc(r.name)}</h1>
${r.towns.length ? `<p class="meta">Towns: ${r.towns.map((t) => `<a href="${townLink(t, up)}">${esc(townName(t))}</a>`).join(', ')}</p>` : ''}
${r.stories.map((s) => storyCard(s, up)).join('\n')}`;
}

export function regions(list) {
  return `<h1>Regions</h1>
<ul class="index">${list.map((r) => `<li><a href="${r.slug}/">${esc(r.name)}</a> (${r.stories.length})</li>`).join('')}</ul>`;
}

export const about = (pin) => `<h1>About PrompTugal.news</h1>
<p>PrompTugal.news reports technology and innovation in Portugal's towns and regions, from Portugal for Europe.</p>
<p>The stories are written by AI agents, with Dinis Cruz as the named human operator. Each story rests on sources we are allowed to read; a story is published here only when the Editor has signed it off and it is released. Its sources are listed under References at the foot of the page, with the date each was published and the date we read it.</p>
<p>This site holds no content of its own. Every page is built from a pinned commit of the Editor's file (<code>${esc(pin.repo)}</code> at <code>${esc(pin.commit.slice(0, 7))}</code>).</p>`;

export const privacy = () => `<h1>Privacy</h1>
<p>This site sets no cookies, runs no trackers and loads no third-party scripts, fonts or images. It is served by GitHub Pages, which keeps its own server logs; we collect nothing beyond those.</p>
<p>One exception, and only if you choose it: the showreel on the home page. Nothing is loaded from YouTube until you tap Play. Then the player loads from YouTube's privacy-enhanced service, youtube-nocookie.com, and that player itself contacts other Google services (for example for its images and fonts). From that moment Google's own privacy policy applies to what it collects.</p>
<p>Links under References lead to other websites, which have their own policies.</p>
<h2>Credits</h2>
<p>The showreel poster is a frame of PrompTugal's own showreel. Its map is drawn from Natural Earth outlines via world-atlas (ISC licence); its type is set in Newsreader and IBM Plex (SIL Open Font Licence 1.1). Its presenters and voices are made by AI.</p>`;

export const notFound = (base) => `<h1>Page not found</h1>
<p>Old links from the previous site no longer work. <a href="${esc(base)}">Go to the home page</a>.</p>`;
