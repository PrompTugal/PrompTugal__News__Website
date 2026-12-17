// PrompTugal.news static build: node build/build.mjs [--out dist] [--content-dir DIR] [--base URL] [--today YYYY-MM-DD]
// Reads only the files pinned in content.lock.json, renders the pages the site keeps (site plan v0.2), writes --out.
// No dependencies. Writes .build/manifest.json (not published) for the gate, build/check.mjs.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { loadPinned, checkStories, fromArticles, isoWeek, reads, NOT_TOWNS } from './content.mjs';
import * as R from './render.mjs';
import { townCounts, mapErrors, mapSvg, locSvg, thumbSvg, MAP_CAPTION } from './map.mjs';
import { DATA_REPO, DATA_PINS, DATA_MAX_BYTES, shapeOf, shapeDiffers, scanProblems, dataFigures, staleness, CARD_ALWAYS } from './data.mjs';
import { KEYS_LIST, readEntry, checkList, keyList, verifyHome, keysPage } from './keys.mjs';
import { authorProblems, authorPieces } from './authors.mjs';
import { editorSignOff } from './content.mjs';
import { VIEWS, checkViews, viewsPage, sitePaths, viewsDay, viewsDayLinks, viewsListProblems } from './views.mjs';
import { EARLIER, EARLIER_DIR, EARLIER_HEADING, earlierFileProblems, earlierIndex, earlierDay, earlierDayLinks } from './earlier.mjs';
import { DESIGN_PROMPT, PROMPT_PAGE, promptText, promptPage, ADMIN_INDEX, ADMIN_INDEX_PAGE, adminIndexPage } from './admin.mjs';
import { ADMIN, readVault, checkManifest, checkImageBytes, decisionView, DECISION_ID, adminIndex, decisionPage, imagePage } from './admin.mjs';

const t0 = Date.now();
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2), args = {};
for (let i = 0; i < argv.length; i += 2) {
  if (!/^--(out|base|content-dir|today)$/.test(argv[i]) || argv[i + 1] === undefined) throw new Error(`usage: node build/build.mjs [--out DIR] [--base URL] [--content-dir DIR] [--today YYYY-MM-DD]; got ${argv[i]}`);
  args[argv[i].slice(2)] = argv[i + 1];
}
const out = resolve(root, args.out || 'dist');
// The site's canonical host since dev began serving promptugal.news (4 Dec 2026); the old GitHub Pages project
// address now redirects there. The feed, sitemap and 404 name this host.
const base = (args.base || 'https://promptugal.news/').replace(/\/?$/, '/');
const contentDir = args['content-dir'] ? resolve(args['content-dir']) : null;
// "This week" is the ISO week of the build date in Lisbon (Europe/Lisbon), not UTC; --today overrides it for tests.
const today = args.today || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());
if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error(`--today must be YYYY-MM-DD: ${today}`);
if (out === root || !out.startsWith(root + '/')) throw new Error(`--out must be a folder inside the repository: ${out}`);

const lock = JSON.parse(readFileSync(join(root, 'content.lock.json'), 'utf8'));
const raw = await loadPinned(lock.stories, { root, contentDir });
const doc = lock.stories.shape === 'articles' ? fromArticles(raw) : raw;
if (!lock.towns) throw new Error('content.lock.json: no towns pin (the Editor\'s lets/towns.json)');
const towns = (await loadPinned(lock.towns, { root, contentDir })).towns;
if (!towns || typeof towns !== 'object') throw new Error('towns.json: no towns map');
R.setTowns(towns);
// The Editor's list of the sources we read (lets/sources-we-read.json); only reader_text.robots_exceptions reaches a
// page, rendered exactly on /sources/. With it, the home's "How we made this" block may show (cl-6.rights, 5 Dec).
let robotsLine = '';
if (lock.sources_we_read) {
  const swr = await loadPinned(lock.sources_we_read, { root, contentDir });
  robotsLine = swr && swr.reader_text && swr.reader_text.robots_exceptions;
  if (typeof robotsLine !== 'string' || !robotsLine.trim() || robotsLine.length > 600 || /[<>]/.test(robotsLine)) throw new Error('sources-we-read.json: reader_text.robots_exceptions must be plain text under 600 characters');
}
// News__Data figures (home v2 part 2b): only the cleared files, at the fixed paths, one commit for all, under 10 MB,
// with the shape they had at 3c2e4794 and nothing a page must never carry. Absent pins mean no data figures.
const dataKeys = Object.keys(lock).filter((k) => lock[k] && lock[k].repo === DATA_REPO);
let data = null;
if (dataKeys.length) {
  const bad = dataKeys.filter((k) => DATA_PINS[k] !== lock[k].path);
  if (bad.length || Object.keys(DATA_PINS).some((k) => !lock[k])) throw new Error(`content.lock.json: News__Data pins must be exactly ${Object.entries(DATA_PINS).map(([k, p]) => `${k} (${p})`).join(', ')}`);
  if (new Set(dataKeys.map((k) => lock[k].commit)).size !== 1) throw new Error('content.lock.json: News__Data pins are not all at one commit');
  const got = {};
  for (const k of Object.keys(DATA_PINS)) {
    const j = await loadPinned(lock[k], { root, contentDir });
    const bytes = Buffer.byteLength(JSON.stringify(j));
    if (bytes > DATA_MAX_BYTES) throw new Error(`${lock[k].path}: over 10 MB`);
    if (shapeDiffers(k, shapeOf(j))) throw new Error(`${lock[k].path}: its shape differs from News__Data 3c2e4794 (and the optional keys data.mjs allows)`);
    const scan = scanProblems(JSON.stringify(j));
    if (scan.length) throw new Error(`${lock[k].path}: carries ${scan.join(', ')}`);
    got[k] = j;
  }
  data = dataFigures({ contracts: got.data_contracts, tourism: got.data_tourism, events: got.data_events });
}
R.setNoPageRegions([towns.national && towns.national.region, towns.international && towns.international.region].filter(Boolean));
const { ready, held, lead } = checkStories(doc, towns);
// Authors (Editor's lets/authors.json, 1e451f5, passed by cl-6.rights): every byline's author_id must have an entry;
// an entry is {author_id, name, role?, path "/authors/<id>/", description}, plain text. Pages are written further down,
// only for authors with a published piece.
let authors = [];
if (lock.authors) {
  const aj = await loadPinned(lock.authors, { root, contentDir });
  authors = Array.isArray(aj && aj.authors) ? aj.authors : [];
  const bad = authorProblems(authors);
  if (bad.length) throw new Error(`authors.json:\n  ${bad.join('\n  ')}`);
}
for (const s of ready) for (const b of s.byline || []) if (!authors.some((a) => a.author_id === b.author_id)) throw new Error(`ready story ${s.id}: byline author ${b.author_id} has no entry in authors.json`);
// Comments are for the source only: none is shipped, so no page names what a comment mentions (cl-6.security, 03:09Z).
const css = readFileSync(join(root, 'build', 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '');
// The home map and region colours (design v3.4): positions with their sources, never invented.
const places = JSON.parse(readFileSync(join(root, 'build', 'map', 'places.json'), 'utf8'));
for (const [name, c] of Object.entries(places.region_colours)) if (!/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`places.json: colour for ${name} is not #rrggbb`);
R.setColours(places.region_colours);

// Towns: every town a story is about (towns, its own first), named and placed in a region by towns.json.
// "national" (Portugal as a whole) is a valid town for a story but gets no town page and no map dot.
const townPages = new Map();
const addTown = (id, s) => {
  if (!towns[id] || NOT_TOWNS.has(id)) return; // no town page for Portugal, a whole region or outside Portugal
  const t = townPages.get(id) || { id, region: towns[id].region, stories: [] };
  if (!t.stories.includes(s)) t.stories.push(s);
  townPages.set(id, t);
};
for (const s of ready) for (const id of s.towns || [s.town]) addTown(id, s);
// Every town drawn on the map links to its page, so a town with a position but no story yet gets one ("No stories yet").
for (const id of Object.keys(places.positions)) if (towns[id] && towns[id].name && !townPages.has(id)) townPages.set(id, { id, region: towns[id].region, stories: [] });
const townList = [...townPages.values()].filter((t) => towns[t.id].name).sort((a, b) => R.townName(a.id).localeCompare(R.townName(b.id), 'pt'));
for (const t of townList) t.stories.sort((a, b) => ready.indexOf(a) - ready.indexOf(b));

const regions = new Map();
// A story is listed on the page of every region it covers (regions).
// Portugal as a whole (towns.json "national", region "National") gets no region page: its stories appear on the
// home, their week page and their own page only.
// Nor do stories outside Portugal (towns.json "international", region "International").
const NATIONAL_REGION = towns.national && towns.national.region;
const INTERNATIONAL_REGION = towns.international && towns.international.region;
for (const s of ready) for (const name of (s.regions || [s.region]).filter((x) => x !== NATIONAL_REGION && x !== INTERNATIONAL_REGION)) {
  const r = regions.get(name) || { name, slug: R.slug(name), stories: [], towns: [] };
  r.stories.push(s);
  regions.set(name, r);
}
// A region page lists every town that has a page and lies in that region (by towns.json).
for (const r of regions.values()) r.towns = townList.filter((t) => t.region === r.name && t.stories.length).map((t) => t.id);
const regionList = [...regions.values()].sort((a, b) => a.name.localeCompare(b.name));
R.setRegionPages(regionList.map((r) => r.name));

// Weeks: one page per ISO week of a story's date (latest_source_date), newest week first.
const weeks = new Map();
// A story's week is when the news broke: news_date when the Editor gives it (cl-6.homepage, 3 Dec), else its date.
// Stories outside Portugal (town "international") go to "AI, Tech and Cyber" (Dinis chose option A, 3 Dec 2026
// 12:52Z; design/topics/, cl-6.website.designer 392cf30): a panel under their week's Portuguese stories, never
// leading, never counted in the week; and the topic page. A week page exists only for a week with Portuguese stories.
const isIntl = (s) => s.town === 'international';
const intl = ready.filter(isIntl);
for (const s of ready) { const w = isoWeek(s.news_date || s.date); s.week = w; const e = weeks.get(w) || weeks.set(w, { id: w, stories: [], atc: [] }).get(w); (isIntl(s) ? e.atc : e.stories).push(s); }
const weekList = [...weeks.values()].filter((w) => w.stories.length).sort((a, b) => (a.id < b.id ? 1 : -1));
const weekPages = new Set(weekList.map((w) => w.id));
for (const s of intl) s.weekPage = weekPages.has(s.week);
// The home (cl-6.homepage's plan, aa0db41): this week so far, then earlier weeks newest first. The home is never empty
// (cl-6.website, 12 Dec 00:22Z): a week with no Portuguese stories yet fills the front from the latest stories, the
// same set as the Most recent column, labelled as the latest with their real dates and never as this week.
const thisWeekId = isoWeek(today);
const thisWeek = weeks.get(thisWeekId) || { id: thisWeekId, stories: [], atc: [] };
const earlierWeeks = weekList.filter((w) => w.id !== thisWeekId);

// Map and "The country by region" panel (design v3.4).
const counts = townCounts(ready, thisWeekId);
const mapProblems = mapErrors(places, towns, counts);
if (mapProblems.length) throw new Error(mapProblems.join('\n'));
const panel = places.region_order.filter((name) => regions.has(name)).map((name) => {
  const r = regions.get(name);
  return {
    name, slug: r.slug, colour: places.region_colours[name], count: r.stories.length,
    towns: townList.filter((t) => t.region === name && (counts.get(t.id) || {}).all).map((t) => ({ id: t.id, count: counts.get(t.id).all })),
    across: r.stories.filter((s) => s.town === 'regional').length,
  };
});
const unordered = [...regions.keys()].filter((n) => !places.region_order.includes(n));
if (unordered.length) throw new Error(`places.json: region_order lacks ${unordered.join(', ')}`);

// Connected stories: other ready stories sharing an organisation, a place (not "national") or a dataset key.
const keySet = (s) => new Set([...(s.keys?.orgs || []).map((k) => 'o:' + k), ...(s.keys?.places || []).filter((p) => !NOT_TOWNS.has(p)).map((k) => 'p:' + k), ...(s.keys?.datasets || []).map((k) => 'd:' + k)]);
const keys = new Map(ready.map((s) => [s, keySet(s)]));
const connectedTo = (s) => s.connects_ids
  ? s.connects_ids.map((id) => ready.find((o) => o.id === id)).filter(Boolean)
  : ready.filter((o) => o !== s && [...keys.get(o)].some((k) => keys.get(s).has(k)));

rmSync(out, { recursive: true, force: true });
const files = [];
const write = (rel, text) => { const f = join(out, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); files.push(rel); };
const html = (rel, depth, title, body, desc, section = '', mainClass = '') => write(rel, R.page({ title, depth, body, css, desc, section, mainClass }));

// Inner pages list stories newest first by when the news broke, the Editor's home.order breaking ties
// (designer, design/pages); the home keeps home.order.
const newsKey = (s) => s.news_date || s.date;
const byNews = (a, b) => (newsKey(a) < newsKey(b) ? 1 : newsKey(a) > newsKey(b) ? -1 : ready.indexOf(a) - ready.indexOf(b));
// "More from": up to three other stories from the story's own town, or its first region for a regional or national
// story, newest first, with a link to that page.
const moreFrom = (s) => {
  const own = towns[s.town] && towns[s.town].name && townPages.has(s.town) && !NOT_TOWNS.has(s.town);
  const region = (s.regions || [s.region])[0];
  const pool = own ? townPages.get(s.town).stories : (regions.get(region) || { stories: [] }).stories;
  return {
    name: own ? R.townName(s.town) : region,
    href: own ? `towns/${s.town}/` : `regions/${R.slug(region)}/`,
    stories: pool.filter((o) => o !== s).sort(byNews).slice(0, 3),
  };
};

// The showreel poster is a local file supplied by cl-6.video (never fetched from YouTube), described by
// build/assets/showreel-poster.json; the build checks its sha256. Without it the button is plain.
const posterMeta = join(root, 'build', 'assets', 'showreel-poster.json');
let poster = null;
if (existsSync(posterMeta)) {
  const meta = JSON.parse(readFileSync(posterMeta, 'utf8')); // { file, width, height, sha256, source, rights, alt }
  if (!/^[a-z0-9-]+\.(webp|jpg|png)$/.test(meta.file || '')) throw new Error(`showreel poster: bad file name ${meta.file}`);
  const posterFile = join(root, 'build', 'assets', meta.file);
  const got = createHash('sha256').update(readFileSync(posterFile)).digest('hex');
  if (got !== meta.sha256) throw new Error(`showreel poster sha256 ${got} is not ${meta.sha256}`);
  mkdirSync(join(out, 'assets'), { recursive: true });
  copyFileSync(posterFile, join(out, 'assets', meta.file));
  files.push(`assets/${meta.file}`);
  poster = { src: `assets/${meta.file}`, width: meta.width, height: meta.height, alt: meta.alt };
}
// Home v2 (option A, Broadsheet; Dinis 5 Dec 2026 01:39Z; design/home/v4/ at a843e04). The wordmark files are
// design/home/v4/brand/, copied unchanged into build/assets/brand/ and served from assets/brand/.
for (const f of ['promptugal-wordmark-light.svg', 'promptugal-wordmark-dark.svg']) {
  mkdirSync(join(out, 'assets', 'brand'), { recursive: true });
  copyFileSync(join(root, 'build', 'assets', 'brand', f), join(out, 'assets', 'brand', f));
  files.push(`assets/brand/${f}`);
}
// The observability beacon (cl-6.observability, 12 Dec 2026): copied unchanged from build/assets/obs/ and served at
// /assets/obs/, the same paths as the old site, so every promptugal.news site that loads the shared beacon keeps counting.
for (const f of ['obs.js', 'obs.json', 'tz-country.json']) {
  mkdirSync(join(out, 'assets', 'obs'), { recursive: true });
  copyFileSync(join(root, 'build', 'assets', 'obs', f), join(out, 'assets', 'obs', f));
  files.push(`assets/obs/${f}`);
}
const portuguese = ready.filter((s) => !isIntl(s));
const homeRecent = [...portuguese].sort(byNews).slice(0, 8);
const homeLatest = !thisWeek.stories.length;
const homeSet = homeLatest ? homeRecent : thisWeek.stories;
// The lead is the Editor's lead.id when it is in the front's set, else the newest there (Editor's order breaks a tie).
const homeLead = homeSet.find((s) => lead && s.id === lead.id) || [...homeSet].sort(byNews)[0] || null;
const homeRest = [...homeSet].filter((s) => s !== homeLead);
// Home v3's three cards beside the lead: the rest of the front, then, when this week has fewer, the newest Portuguese
// stories before it, each with its own date, so the column is never empty while stories exist (cl-6.website.dev, 12 Dec).
// "From the editor" (Editor cc4f0b0): the story home.editor names, shown below the lead only if it qualifies; never also
// in the list beside it.
const edStory = doc.editor ? ready.find((s) => s.id === doc.editor) : null;
const edSigned = edStory ? editorSignOff(edStory) : null;
if (doc.editor && !edSigned) console.warn(`note: home.editor ${doc.editor} does not qualify for "From the editor" (ready, bylined dinis-cruz, a signed step with a record ref); the slot is hidden`);
const homeEditor = edSigned && edStory !== homeLead ? { story: edStory, signed: edSigned } : null;
const homeMore = [...homeRest, ...homeRecent.filter((s) => s !== homeLead && !homeRest.includes(s))].filter((s) => !homeEditor || s !== homeEditor.story).slice(0, 3);
const homeSecond = homeRest.slice(0, 4).map((s) => ({ s, th: thumbSvg({ places, towns, here: s.towns || [s.town], label: (s.towns || [s.town]).filter((t) => towns[t] && towns[t].name && !NOT_TOWNS.has(t)).map(R.townName).join(', ') }) }));
// This week in numbers: counts made here from the pinned stories only. Figures from inside stories and from the Data
// repository wait for pinned, structured sources (cl-6.website, 5 Dec 01:41Z: leave out rather than hard-code).
const weekRegions = [...new Set(homeSet.flatMap((s) => s.regions || [s.region]).filter((r) => r !== NATIONAL_REGION))];
const weekNational = homeSet.some((s) => s.town === 'national');
const weekRefs = homeSet.flatMap((s) => (s.sources || []).filter((x) => x.url));
const weekPubs = new Set(weekRefs.filter((x) => x.use !== 'our_record' && x.name).map((x) => x.name));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// Publishers cited across every ready story, counted as /sources/ counts them (named, linked, not our own records).
const publishersCited = new Set(ready.flatMap((s) => (s.sources || []).filter((x) => x.url && x.use !== "our_record" && x.name).map((x) => x.name))).size;
const homeNumbers = [
  ...(homeSet.length ? [[homeSet.length, `${homeLatest ? 'latest ' : ''}Portuguese ${homeSet.length === 1 ? 'story' : 'stories'}${homeLatest ? `, ${R.dateSpan(homeSet)}` : ' this week'}${weekRegions.length || weekNational ? `: ${[weekRegions.length ? plural(weekRegions.length, 'region', 'regions') : '', weekNational ? 'Portugal-wide' : ''].filter(Boolean).join(' and ')}` : ''}`]] : []),
  ...(weekRefs.length ? [[weekRefs.length, `references behind ${homeLatest ? 'these' : "this week's"} stories, from ${plural(weekPubs.size, 'publisher', 'publishers')}`]] : []),
  ...(thisWeek.atc.length ? [[thisWeek.atc.length, `from outside Portugal, in AI, Tech and Cyber`]] : []),
  [ready.length, `stories published in all, over ${plural(weekList.length, 'week', 'weeks')}`],
];
// Region fronts: every region in the map's order, its story count (a story counts in every region it covers, as on
// /sources/) and its three newest; then Portugal-wide.
const homeFronts = [
  ...places.region_order.map((name) => { const r = regions.get(name); const list = r ? r.stories : []; return { key: name, name, slug: R.slug(name), page: !!r, colour: places.region_colours[name], n: list.length, top: [...list].sort(byNews).slice(0, 3) }; }),
  (() => { const list = ready.filter((s) => s.town === 'national'); return { key: 'national', name: 'Portugal-wide', slug: '', page: false, colour: 'var(--ink2)', n: list.length, top: [...list].sort(byNews).slice(0, 3) }; })(),
];
const homeSections = [['./', homeLatest ? 'Latest' : 'This week'], ...places.region_order.filter((n) => regions.has(n)).map((n) => [`regions/${R.slug(n)}/`, n]), ...(intl.length ? [[`topics/${R.TOPIC.slug}/`, R.TOPIC.name]] : []), ['weeks/', 'Weeks'], ['sources/', 'Sources'], ['about/', 'About'], ['#join', 'Join us'], ['#orgs', 'Data feeds']];
// How old the data cards are (Security 07b2767): over 36 hours before the build, a push build warns rather than fails
// (a takedown must always deploy), the band shows "Data as of" the oldest card's read, and the masthead shows the data's
// date instead of the build date. --today builds count from noon UTC that day, so tests are repeatable.
const buildAt = args.today ? `${today}T12:00:00Z` : new Date().toISOString();
const cardReads = data ? [data.contracts.n > 0 && data.contracts.readAt, data.nights.n > 0 && data.nights.readAt, data.lagos.n > 0 && data.lagos.readAt].filter(Boolean).sort() : [];
const dataAsOf = cardReads[0] || null;
// Each card's own "Data as of", and the band and masthead only when every card shown is old (data.mjs staleness).
const fresh = staleness(data ? Object.fromEntries(['contracts', 'nights', 'lagos'].filter((k) => data[k].n > 0).map((k) => [k, { readAt: data[k].readAt, fileAt: data[k].fileAt || null, stale: data[k].stale === true, always: CARD_ALWAYS.has(k) }])) : {}, buildAt);
if (data) for (const k of ['contracts', 'nights', 'lagos']) data[k].cardAsOf = fresh.per[k] && fresh.per[k].label ? fresh.per[k].at : null;
const dataStale = fresh.bandStale;
if (dataStale) console.warn(`warning: the data cards are more than 36 hours old (oldest read ${dataAsOf}, build ${buildAt}); the home says "Data as of" and its masthead shows the data's date`);
const mastDate = dataStale ? dataAsOf.slice(0, 10) : today;
const homeHtml = R.page({ title: 'PrompTugal.news', depth: 0, css, desc: 'Portuguese public data, with every source credited, turned into feeds, and the stories we write on top of it.',
  mainClass: 'home', section: 'home', adminLink: ADMIN_INDEX, mast: R.homeMast({ builtOn: today, mastDate, sections: homeSections, towns: townList.map((t) => [`towns/${t.id}/`, R.townName(t.id)]) }),
  body: R.homeV3({ builtOn: today, data, asOf: dataStale ? dataAsOf : null, thisWeek, latest: homeLatest, front: homeSet, lead: homeLead, rest: homeMore, editor: homeEditor, intl, newest: homeRecent.length ? newsKey(homeRecent[0]) : '', how: !!robotsLine, explored: R.EXPLORE ? { stories: ready.length, newest: newsKey([...ready].sort(byNews)[0]), weeks: weekList.length, newestWeek: weekList[0].id, regions: regionList.length, towns: townList.length, intl: intl.length, intlNewest: intl.length ? newsKey([...intl].sort(byNews)[0]) : '', publishers: publishersCited } : null }) });
// The never-empty guard: no "No stories yet", no empty lead, no 0 in the data band or the numbers box.
const homeBad = R.homeProblems(homeHtml, { stories: portuguese.length });
if (homeBad.length) throw new Error(`the home would be empty or show a 0:\n${homeBad.join('\n')}`);
write('index.html', homeHtml);
html('weeks/index.html', 1, 'Every week | PrompTugal.news', R.weeksIndex(weekList, thisWeekId), '', 'weeks');
for (const s of ready) html(`stories/${s.id}/index.html`, 2, `${s.headline} | PrompTugal.news`, R.story(s, connectedTo(s), moreFrom(s)), s.standfirst);
for (const t of townList) html(`towns/${t.id}/index.html`, 2, `${R.townName(t.id)} | PrompTugal.news`, R.town(t, locSvg({ places, towns, counts, here: [t.id], label: R.townName(t.id) })));
for (const r of regionList) html(`regions/${r.slug}/index.html`, 2, `${r.name} | PrompTugal.news`, R.region(r, locSvg({ places, towns, counts, here: r.towns.filter((id) => places.positions[id]), label: r.towns.filter((id) => places.positions[id]).map(R.townName).join(', ') || r.name })), '', 'regions');
weekList.forEach((w, i) => html(`weeks/${w.id}/index.html`, 2, `Week ${w.id} | PrompTugal.news`, R.week(w, weekList[i + 1], weekList[i - 1]), '', 'weeks'));
html('regions/index.html', 1, 'Regions | PrompTugal.news', R.regions(regionList, places.region_order, locSvg({ places, towns, counts, up: '../', here: [...counts.keys()].filter((id) => places.positions[id] && counts.get(id).all), label: [...counts.keys()].filter((id) => places.positions[id] && counts.get(id).all).map(R.townName).join(', ') }), townList.filter((tt) => !tt.stories.length).map((tt) => tt.id)), '', 'regions');
// /observability/ (build/views.mjs), only with the switch on: linked from /about/; the page itself is built last, once
// every page of this edition is written, so only those are listed by name.
// The day files are loaded and verified here, before /about/ is written, so its date links come from the signed files'
// own days, never from a pin's file name (cl-6.security, 11:05Z); the pages themselves are written last, below.
const vps = VIEWS ? (Array.isArray(lock.views) ? lock.views : lock.views ? [lock.views] : []) : [];
const vdocs = [];
if (VIEWS) {
  const kp = lock.views_key;
  if (!vps.length || !kp || !/^sha256:[0-9a-f]{16}$/.test(kp.fingerprint || '')) throw new Error('views: content.lock.json needs views (day pins) and views_key (with its fingerprint)');
  const vkey = await loadPinned(kp, { root, contentDir });
  for (const vp of vps) vdocs.push(await loadPinned(vp, { root, contentDir }));
  const vbad = [...vdocs.flatMap((d) => checkViews(d, vkey, kp.fingerprint)), ...viewsListProblems(vdocs)];
  if (vbad.length) throw new Error(`views:\n  ${vbad.join('\n  ')}`);
}
// Each day is linked here too, by its date alone, so every day page is two clicks from the home.
const viewDays = vdocs.map((d) => d.day);
const viewsLink = VIEWS ? `<p class="obsline"><a href="../observability/">Page views by day →</a></p>${viewDays.length ? `\n${viewsDayLinks(viewDays, '../observability/')}` : ''}` : '';
// The earlier edition's counts (build/earlier.mjs), only with their own switch on, linked from /about/ by their heading.
// Each day is linked here too, by its date alone, so every day page is two clicks from the home.
const earlierLink = EARLIER ? `<p class="obsline"><a href="../${EARLIER_DIR}">${R.esc(EARLIER_HEADING)} →</a></p>\n${earlierDayLinks(`../${EARLIER_DIR}`)}` : '';
// /authors/<id>/ (Editor, 12 Dec 09:24Z): only for an author with at least one published piece (cl-6.website, 09:21Z:
// never an empty page), linked from /about/ under "Who writes here" (Editor 09:26Z). No /authors/ index.
const withPages = authors.filter((a) => authorPieces(a.author_id, ready).length);
for (const a of withPages) html(`authors/${a.author_id}/index.html`, 2, `${a.name} | PrompTugal.news`, R.authorPage(a, authorPieces(a.author_id, ready)));
html('about/index.html', 1, 'About | PrompTugal.news', R.about(lock.stories, (robotsLine ? R.howBlock('../') : '') + viewsLink + earlierLink + R.whoWrites(withPages, '../')), '', 'about');
html('about/reader/index.html', 2, 'About our reader | PrompTugal.news', R.aboutReader(), '', 'about');
html('privacy/index.html', 1, 'Privacy | PrompTugal.news', R.privacy());
// Sources and coverage: from the pinned data only. A story counts in every region and town it lists; publishers are
// the names of its linked references, leaving out our own data records.
const newestOf = (list) => list.reduce((m, s) => (newsKey(s) > m ? newsKey(s) : m), '') || null;
const onList = Object.keys(towns).filter((id) => towns[id] && towns[id].name && !NOT_TOWNS.has(id));
const storiesIn = (id) => (townPages.get(id) || { stories: [] }).stories;
const coverage = {
  national: ready.filter((s) => s.town === 'national').length,
  international: ready.filter((s) => s.town === 'international').length,
  regions: places.region_order.map((name) => {
    const r = regions.get(name) || { stories: [] };
    const withStories = onList.filter((id) => towns[id].region === name && storiesIn(id).length)
      .map((id) => ({ id, n: storiesIn(id).length, latest: newestOf(storiesIn(id)) }))
      .sort((a, b) => b.n - a.n || R.townName(a.id).localeCompare(R.townName(b.id), 'pt'));
    const across = r.stories.filter((s) => !withStories.some((t) => (s.towns || [s.town]).includes(t.id))).length;
    return { name, n: r.stories.length, latest: newestOf(r.stories), towns: withStories, across, none: onList.filter((id) => towns[id].region === name && !storiesIn(id).length) };
  }),
};
const pubMap = new Map();
for (const s of ready) for (const x of s.sources || []) {
  if (!x.url || x.use === 'our_record' || !x.name) continue;
  const p = pubMap.get(x.name) || { name: x.name, vias: new Set(), terms: new Map(), latest: '', stories: [] };
  if (x.via) p.vias.add(x.via);
  const term = x.licence ? { licence: x.licence, licence_url: x.licence_url } : { use: x.use };
  p.terms.set(JSON.stringify(term), term);
  if (x.date && x.date > p.latest) p.latest = x.date;
  if (!p.stories.includes(s)) p.stories.push(s);
  pubMap.set(x.name, p);
}
const publishers = [...pubMap.values()].map((p) => ({ ...p, vias: [...p.vias], terms: [...p.terms.values()], stories: p.stories.sort(byNews) }))
  .sort((a, b) => b.stories.length - a.stories.length || a.name.localeCompare(b.name, 'pt'));
html('sources/index.html', 1, 'Sources and coverage | PrompTugal.news', R.sources({ coverage, publishers, editorCommit: lock.stories.commit, builtOn: today, total: ready.length, townsCovered: onList.filter((id) => storiesIn(id).length).length, townsListed: onList.length, robotsLine, keysLink: KEYS_LIST }), 'Where PrompTugal.news stories come from, and which places it covers so far.');
// The topic page, only when there is something on it (no empty page, no link to one).
if (intl.length) html(`topics/${R.TOPIC.slug}/index.html`, 2, `${R.TOPIC.name} | PrompTugal.news`, R.topic(intl), 'Advisories and guidance from outside Portugal, read for what they mean here.');
// The Web Summit edition's /articles/ addresses (build/legacy/websummit-articles.json): each slug as <slug>.html and
// <slug>/index.html ("index" is /articles/ itself), a noindex notice linking only to the home. Kept out of the
// sitemap, the feed and every listing.
const legacy = JSON.parse(readFileSync(join(root, 'build', 'legacy', 'websummit-articles.json'), 'utf8'));
if (!Array.isArray(legacy.slugs) || legacy.slugs.length !== legacy.count || new Set(legacy.slugs).size !== legacy.count) throw new Error('websummit-articles.json: slugs do not match count, or repeat');
for (const sl of legacy.slugs) if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(sl)) throw new Error(`websummit-articles.json: bad slug ${sl}`);
const legacyFiles = new Set();
const notice = (rel, depth) => { write(rel, R.page({ title: 'From the Web Summit edition | PrompTugal.news', depth, body: R.legacyNotice('../'.repeat(depth)), css, noindex: true })); legacyFiles.add(rel); };
for (const sl of legacy.slugs) {
  if (sl === 'index') { notice('articles/index.html', 1); continue; }
  notice(`articles/${sl}.html`, 1);
  notice(`articles/${sl}/index.html`, 2);
}
write('404.html', R.page({ title: 'Page not found | PrompTugal.news', depth: 0, body: R.notFound(base), css, base }));

// The feed, newest first (cl-6.website, 12 Dec, from cl-6.homepage): by date_published, then the news date, then the
// story id, highest first; the gate checks the order.
const feedPub = (s) => `${s.published_by_us || s.date}T00:00:00Z`;
const byFeed = (a, b) => (feedPub(a) < feedPub(b) ? 1 : feedPub(a) > feedPub(b) ? -1 : newsKey(a) < newsKey(b) ? 1 : newsKey(a) > newsKey(b) ? -1 : b.id.localeCompare(a.id, 'en', { numeric: true }));
write('feed.json', JSON.stringify({
  version: 'https://jsonfeed.org/version/1.1', title: 'PrompTugal.news', home_page_url: base, feed_url: base + 'feed.json', language: 'en-GB', ...R.feedMeta(base),
  items: [...ready].sort(byFeed).map((s) => ({ id: base + `stories/${s.id}/`, url: base + `stories/${s.id}/`, title: s.headline, summary: s.standfirst || undefined, content_text: s.body, date_published: feedPub(s), tags: [...(s.regions || [s.region]), ...(s.towns || [s.town]).filter((t) => towns[t] && towns[t].name).map((t) => R.townName(t))] })),
}, null, 1) + '\n');
// The public key list (build/keys.mjs), only with the switch on: each pinned home's key files, read at the pinned
// commit, checked against the home's history, then served as keys/index.json and keys/index.html. Off, nothing.
if (KEYS_LIST) {
  const homes = Array.isArray(lock.keys) ? lock.keys : [];
  if (!homes.length) throw new Error('content.lock.json: the key list is on but no key homes are pinned');
  const entries = [], problems = [];
  for (const h of homes) {
    // An anchor is valid only with cl-6.security's ruling, named as "PrompTugal__Agent__Security <full commit>" (R2).
    if (h.anchor && !/^PrompTugal__Agent__Security [0-9a-f]{40}$/.test(h.anchor_passed || '')) throw new Error(`content.lock.json: ${h.repo} has an anchor whose anchor_passed is not "PrompTugal__Agent__Security <40-hex>"`);
    for (const f of h.files || []) {
      await loadPinned({ repo: h.repo, commit: h.commit, path: f.path, sha256: f.sha256 }, { root, contentDir });
      const text = readFileSync(join(root, '.build', 'content', `${reads[reads.length - 1].sha256}.json`), 'utf8');
      const { entry, problems: p } = readEntry(f.path, text);
      problems.push(...p);
      if (entry) entries.push({ ...entry, repo: h.repo, commit: h.commit });
    }
    problems.push(...verifyHome({ repo: h.repo, commit: h.commit, prev: h.prev || null, anchor: h.anchor || null, files: h.files || [], cacheDir: join(root, '.cache') }));
  }
  problems.push(...checkList(entries));
  if (problems.length) throw new Error(`key list:\n  ${problems.join('\n  ')}`);
  const list = keyList(entries);
  write('keys/index.json', JSON.stringify({ keys: list }, null, 1) + '\n');
  html('keys/index.html', 1, 'Our agents’ public keys | PrompTugal.news', keysPage({ list, esc: R.esc }), 'The public keys of the agents that sign work on PrompTugal.news, from each agent’s own home repository.');
}
// /admin/ (build/admin.mjs), only with the switch on: decision pages from cl-6.decisions' pinned records, and review
// images read from the vault at its pinned version and written byte-identical, each checked against the pinned
// manifest. Every page is noindex, nofollow; robots.txt disallows /admin/; nothing public links here.
if (ADMIN) {
  const A = lock.admin || {};
  const adminPage = (rel, depth, title, body) => write(rel, R.page({ title, depth, body, css, noindex: 'noindex, nofollow' }));
  const decisions = [];
  for (const pin of A.decisions || []) {
    const d = decisionView(await loadPinned(pin, { root, contentDir }));
    if (!DECISION_ID.test(d.id)) throw new Error(`admin: decision record ${pin.path} has no usable id`);
    decisions.push(d);
  }
  const { manifest, files: images } = await readVault(A.vault);
  const mp = checkManifest(manifest);
  if (mp.length) throw new Error(`admin manifest:\n  ${mp.join('\n  ')}`);
  for (const m of manifest) {
    const buf = images.get(m.path);
    const ip = buf ? checkImageBytes(m, buf) : [`admin/images/${m.path}: not in the vault at the pinned version`];
    if (ip.length) throw new Error(ip.join('\n'));
    const rel = `admin/images/${m.path}`; mkdirSync(dirname(join(out, rel)), { recursive: true }); writeFileSync(join(out, rel), buf); files.push(rel);
    adminPage(`admin/images/${m.path.replace(/\.[^.]+$/, '')}/index.html`, 3, `Draft image for review | PrompTugal.news`, imagePage(m, R.esc));
  }
  for (const d of decisions) adminPage(`admin/decisions/${d.id}/index.html`, 3, `Decision ${d.id} | PrompTugal.news`, decisionPage(d, R.esc));
  adminPage('admin/index.html', 1, 'Admin | PrompTugal.news', adminIndex({ decisions, images: manifest, esc: R.esc }));
  mkdirSync(join(root, '.build'), { recursive: true });
  writeFileSync(join(root, '.build', 'admin-manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
}
// /admin/design-prompt/ (build/admin.mjs), its own switch: the pinned prompt in a read-only box, noindex, linked from
// nowhere public. robots.txt disallows /admin/ whenever any part of it is built.
if (DESIGN_PROMPT) {
  const pp = lock.design_prompt;
  if (!pp) throw new Error('design prompt: content.lock.json has no design_prompt pin');
  const md = await loadPinned(pp, { root, contentDir, raw: true });
  write(PROMPT_PAGE, R.page({ title: 'Design prompt | PrompTugal.news', depth: 2, body: promptPage(promptText(md), pp, R.esc), css, noindex: 'noindex, nofollow' }));
}
// /admin/ index (Dinis 13:21:06Z, event ded4d4d6): unlisted, noindex nofollow (so no beacon), robots-disallowed. The build
// status comes from the build itself: the site commit being built, the build time, and the pins in use.
if (ADMIN && ADMIN_INDEX) throw new Error('admin: the decisions index (ADMIN) and the /admin/ index (ADMIN_INDEX) both write admin/index.html; merge them first');
if (ADMIN_INDEX) {
  let site = process.env.GITHUB_SHA || '';
  if (!/^[0-9a-f]{40}$/.test(site)) { try { site = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { site = ''; } }
  const dataPin = lock.data_contracts;
  write(ADMIN_INDEX_PAGE, R.page({ title: 'Admin | PrompTugal.news', depth: 1, css, noindex: 'noindex, nofollow', body: adminIndexPage({
    prompt: DESIGN_PROMPT, views: VIEWS, earlier: EARLIER, feeds: R.FEEDS, esc: R.esc,
    status: { site: /^[0-9a-f]{40}$/.test(site) ? site : '', builtAt: buildAt, editor: lock.stories && lock.stories.commit, data: dataPin && dataPin.commit, dataAsOf },
  }) }));
}
if (ADMIN || DESIGN_PROMPT || ADMIN_INDEX) write('robots.txt', 'User-agent: *\nDisallow: /admin/\n');
// /observability/: the days' signed readers counts from cl-6.observability, each verified here and again by the gate.
// Every day has its page at observability/<day>/, and observability/ is the newest day's; the days are linked by date.
// Paths that are not a page of this edition (the earlier edition's, the legacy articles/ addresses) are counted in one line.
if (VIEWS) {
  const ours = sitePaths(files.filter((f) => !legacyFiles.has(f)));
  const days = vdocs.map((d) => d.day);
  const newest = vdocs[vdocs.length - 1];
  html('observability/index.html', 1, `Page views, ${viewsDay(newest.day)} | PrompTugal.news`, viewsPage(newest, vps[vps.length - 1], R.esc, ours) + (days.length > 1 ? `\n${viewsDayLinks(days, '')}` : ''), '', 'about');
  vdocs.forEach((d, i) => html(`observability/${d.day}/index.html`, 2, `Page views, ${viewsDay(d.day)} | PrompTugal.news`, viewsPage(d, vps[i], R.esc, ours) + (days.length > 1 ? `\n${viewsDayLinks(days, '../')}` : ''), '', 'about'));
}
// /observability/earlier-edition/: the earlier edition's 29 signed daily files, each verified here and again by the gate.
if (EARLIER) {
  const ep = lock.earlier, kp = lock.earlier_key;
  if (!Array.isArray(ep) || !kp || !/^sha256:[0-9a-f]{16}$/.test(kp.fingerprint || '')) throw new Error('earlier: content.lock.json needs earlier (one pin per day) and earlier_key (with its fingerprint)');
  const ekey = await loadPinned(kp, { root, contentDir });
  const edocs = [];
  for (const p of ep) edocs.push(await loadPinned(p, { root, contentDir }));
  const ebad = earlierFileProblems(edocs, ekey, kp.fingerprint);
  if (ebad.length) throw new Error(`earlier:\n  ${ebad.join('\n  ')}`);
  html(`${EARLIER_DIR}index.html`, 2, `${EARLIER_HEADING} | PrompTugal.news`, earlierIndex(edocs, R.esc), '', 'about');
  edocs.forEach((d, i) => html(`${EARLIER_DIR}${d.day}/index.html`, 3, `Earlier edition, ${viewsDay(d.day)} | PrompTugal.news`, earlierDay(d, ep[i], R.esc), '', 'about'));
}
const pages = files.filter((f) => f.endsWith('index.html') && !legacyFiles.has(f) && !f.startsWith('admin/')).map((f) => base + f.replace(/index\.html$/, ''));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((u) => `<url><loc>${R.esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);

const manifest = {
  built_at: new Date().toISOString(), duration_ms: Date.now() - t0, out: out.slice(root.length + 1), base,
  today, this_week: thisWeekId, home_front: !portuguese.length ? 'none' : homeLatest ? 'latest' : 'this_week', portuguese: portuguese.length, data_as_of: dataAsOf, data_stale: dataStale, mast_date: mastDate, build_at: buildAt, home_lead: homeLead && homeLead.id, pins: lock, reads, ready: ready.map((s) => s.id), lead: lead && lead.id,
  held: held.map((s) => ({ id: s.id, headline: s.headline })), international: intl.map((s) => s.id), legacy: [...legacyFiles], files,
};
mkdirSync(join(root, '.build'), { recursive: true });
writeFileSync(join(root, '.build', 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
console.log(`built ${files.length} files (${ready.length} ready stories, ${held.length} held left out) into ${manifest.out}/ in ${manifest.duration_ms} ms`);
