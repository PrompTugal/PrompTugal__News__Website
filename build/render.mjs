// Page templates: plain functions that return HTML strings. Every internal link is relative, so the site works
// under any base path (GitHub Pages' project address today, the domain later). No JavaScript.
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
const time = (d) => `<time datetime="${esc(d)}">${fmtDate(d)}</time>`;
const paras = (t) => String(t || '').split(/\n\s*\n/).map((p) => `<p>${esc(p.trim())}</p>`).join('\n');

export function page({ title, depth, body, css, desc = '', base = '' }) {
  const up = '../'.repeat(depth);
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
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
</body>
</html>
`;
}

const storyLink = (s, up) => `${up}stories/${s.id}/`;
const townLink = (t, up) => `${up}towns/${t}/`;
const regionLink = (r, up) => `${up}regions/${slug(r)}/`;

export function storyCard(s, up, { lead = false } = {}) {
  return `<article class="card${lead ? ' lead' : ''}">
<h${lead ? 2 : 3}><a href="${storyLink(s, up)}">${esc(s.headline)}</a></h${lead ? 2 : 3}>
${s.standfirst ? `<p class="standfirst">${esc(s.standfirst)}</p>` : ''}
<p class="meta">${time(s.date)} · <a href="${townLink(s.town, up)}">${esc(townName(s.town))}</a> · <a href="${regionLink(s.region, up)}">${esc(s.region)}</a></p>
</article>`;
}

export function home({ ready, lead, towns, regions, weeks }) {
  const rest = ready.filter((s) => s !== lead);
  return `${lead ? `<section aria-label="Lead story">${storyCard(lead, '', { lead: true })}</section>` : '<p>No stories are ready yet.</p>'}
<section aria-labelledby="latest"><h2 id="latest">Latest</h2>
${rest.map((s) => storyCard(s, '')).join('\n')}
</section>
<section aria-labelledby="weeks" class="index"><h2 id="weeks">Weeks</h2>
<ul>${weeks.map((w) => `<li><a href="weeks/${w.id}/">${esc(weekLabel(w.id))}</a> (${w.stories.length})</li>`).join('')}</ul>
</section>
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
<p class="meta">${time(s.date)} · <a href="${townLink(s.town, up)}">${esc(townName(s.town))}</a> · <a href="${regionLink(s.region, up)}">${esc(s.region)}</a>${s.week ? ` · <a href="${up}weeks/${s.week}/">Week ${Number(s.week.slice(-2))}</a>` : ''}</p>
<div class="body">
${paras(s.body)}
</div>
${s.credit ? `<p class="credit">${esc(s.credit)}</p>` : ''}
${s.published_by_us ? `<p class="meta">Published by PrompTugal.news on ${time(s.published_by_us)}.</p>` : ''}
<section class="references" aria-labelledby="refs"><h2 id="refs">References</h2>
<ol>
${refs.map((x) => `<li><a href="${esc(x.url)}" rel="nofollow noopener">${esc(x.name || x.url)}</a>${x.claim ? `: ${esc(x.claim)}` : ''}<br>
<span class="meta">${x.date ? `Published ${time(x.date)}` : 'Publication date not given'}${x.date_read ? ` · read ${time(x.date_read)}` : ''}</span></li>`).join('\n')}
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
<p class="meta">Towns: ${r.towns.map((t) => `<a href="${townLink(t, up)}">${esc(townName(t))}</a>`).join(', ')}</p>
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
<p>Links under References lead to other websites, which have their own policies.</p>`;

export const notFound = (base) => `<h1>Page not found</h1>
<p>Old links from the previous site no longer work. <a href="${esc(base)}">Go to the home page</a>.</p>`;
