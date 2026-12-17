// Figures from PrompTugal__News__Data (home v2 part 2b; cl-6.website 5 Dec 2026, on cl-6.rights d5d6135 and
// cl-6.security de693a8 / 23129df). Only the sources cl-6.rights has cleared for display are pinned, and only the
// fields named here are read: counts, never the lists. Everything read is escaped by the renderer.
export const DATA_REPO = 'PrompTugal/PrompTugal__News__Data';
// The only Data files the site may pin, by lock key, at fixed paths. A pin move may change the commit and the
// hashes, never these keys, the repo or the paths (security's standing rule, part a).
export const DATA_PINS = {
  data_contracts: 'data/base-gov-pt/latest.json',
  data_tourism: 'data/eurostat-tourism/latest.json',
  data_events: 'data/events-pt/latest.json',
};
export const DATA_MAX_BYTES = 10 * 1024 * 1024;
// Top-level keys and their kinds, as at News__Data 3c2e4794 (part c): a file whose shape differs fails the gate.
export const shapeOf = (j) => Object.fromEntries(Object.keys(j).sort().map((k) => [k, j[k] === null ? 'null' : Array.isArray(j[k]) ? 'array' : typeof j[k]]));
export const DATA_SHAPES = {
  data_contracts: { about: 'string', counts: 'object', dados_robots: 'object', dataset: 'object', places: 'object', provenance: 'object', read_at: 'string', shape: 'string', source: 'string', title: 'string' },
  data_tourism: { about: 'string', country: 'string', counts: 'object', coverage: 'array', datasets: 'array', gaps: 'array', places: 'array', provenance: 'object', read_at: 'string', rows: 'array', source: 'string', title: 'string' },
  data_events: { about: 'string', counts: 'object', gaps: 'array', history: 'object', history_from: 'string', history_rolling_starts: 'object', places: 'object', provenance: 'object', read_at: 'string', source: 'string', title: 'string' },
};
// Top-level keys a file may carry or leave out, with their kind when present: base-gov-pt's latest_file_refused (cl-6.data
// 9c1017e, passed by cl-6.security; 07:14Z 15 Dec), there only while IMPIC's newer file is refused. The site reads nothing
// from it. Any other difference from DATA_SHAPES, or this key with another kind, still fails.
// events-pt's stale and stale_note (cl-6.data fbecf2b; cl-6.website 07:12Z 16 Dec): a host that could not be read this run
// keeps its last good events, each marked stale: true, listed in stale [{host, events, read_at}] with one stale_note. The
// site never shows stale_note; eventsStaleProblems checks the rest.
export const DATA_OPTIONAL = { data_contracts: { latest_file_refused: 'object', note: 'string' }, data_events: { stale: 'array', stale_note: 'string' } };
export const shapeDiffers = (k, shape) => {
  const opt = DATA_OPTIONAL[k] || {};
  const rest = Object.fromEntries(Object.entries(shape).filter(([x, t]) => !(Object.hasOwn(opt, x) && opt[x] === t)));
  return JSON.stringify(rest) !== JSON.stringify(DATA_SHAPES[k]);
};
// Part e: no session or trigger ids, no e-mail address (our own agent ids, name@PrompTugal.dinis, are not addresses),
// no phone number, no script.
export const scanProblems = (text) => {
  const out = [];
  if (/session_01|claude\.ai\/code|\btrig_[A-Za-z0-9]{6,}|\bcse_[A-Za-z0-9]{6,}/.test(text)) out.push('a session or trigger id');
  if ((text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).some((m) => !/@PrompTugal\.dinis$/.test(m))) out.push('an e-mail address');
  if (/(?:\+|00)(?:351|44)[\s.-]?\d(?:[\s.-]?\d){7,10}\b|\b(?:2\d|9[1236])\d[\s.-]?\d{3}[\s.-]?\d{3}\b/.test(text)) out.push('a phone number');
  if (/<script|javascript:/i.test(text)) out.push('script');
  return out;
};
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
// events-pt's stale entries and per-event flags, in exactly these shapes (the build fails and the gate refuses otherwise):
// stale is a list of {host, events, read_at} with a plain host, a whole count and an ISO time; each event under
// places.<town>[] may carry stale only as a boolean; stale_note, if present, is a string.
const HOST = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
export function eventsStaleProblems(events) {
  const p = [];
  if (!events || typeof events !== 'object') return p;
  if (events.stale !== undefined) {
    if (!Array.isArray(events.stale)) p.push('stale is not a list');
    else for (const [i, s] of events.stale.entries()) {
      if (!s || typeof s !== 'object' || Array.isArray(s) || Object.keys(s).sort().join() !== 'events,host,read_at') { p.push(`stale[${i}] is not exactly {host, events, read_at}`); continue; }
      if (typeof s.host !== 'string' || !HOST.test(s.host)) p.push(`stale[${i}].host is not a plain host name`);
      if (!int(s.events)) p.push(`stale[${i}].events is not a whole number`);
      if (typeof s.read_at !== 'string' || !ISO.test(s.read_at)) p.push(`stale[${i}].read_at is not an ISO UTC time`);
    }
  }
  if (events.stale_note !== undefined && typeof events.stale_note !== 'string') p.push('stale_note is not a string');
  for (const [town, list] of Object.entries(events.places && typeof events.places === 'object' ? events.places : {})) {
    if (!Array.isArray(list)) continue;
    for (const [i, ev] of list.entries()) if (ev && typeof ev === 'object' && Object.hasOwn(ev, 'stale') && typeof ev.stale !== 'boolean') p.push(`places.${town}[${i}].stale is not a boolean`);
  }
  return p;
}
// If the Lagos council's host is listed as stale, the Lagos card's figure is from that older read: the card is dated by it
// and always says "Data as of" it, whatever its age, so a stale count never shows as current (cl-6.website, 07:12Z 16 Dec).
export const LAGOS_HOST = 'cm-lagos.pt';
export const lagosStaleAt = (events) => {
  const s = (Array.isArray(events && events.stale) ? events.stale : []).find((x) => x && typeof x.host === 'string' && x.host.replace(/^www\./, '') === LAGOS_HOST);
  return s && typeof s.read_at === 'string' && ISO.test(s.read_at) ? s.read_at : null;
};
const int = (v) => Number.isInteger(v) && v >= 0;
// The licence chips' links (Dinis's strategy, 11 Dec: a licence link on every value, never relicensed; designer
// fcccfbd): Portal BASE's own dataset page on dados.gov.pt, which states its licence, and the Lagos council agenda
// page we read, for a facts-only source. Taken from the pinned bytes, and only in these exact shapes, else the build
// fails. The gate recomputes both from the same bytes.
export const BASE_TERMS = /^https:\/\/dados\.gov\.pt\/pt\/datasets\/[0-9a-f]{24}\/$/;
export const LAGOS_PAGE = /^https:\/\/www\.cm-lagos\.pt\/municipio\/eventos$/;
// The date of the newest IMPIC file behind the contracts card (dataset.files[].resource_modified), to the second, UTC.
// A read can be fresh while the file is not (IMPIC's 13 Dec file came back empty, News__Data 3a5a2cf, so the 6 Dec file
// was kept); the card says "Data as of" the file's date when it is over 36 hours older than the build (cl-6.website,
// 18:15Z 13 Dec). Null if no file carries a date.
export function contractsFileAt(contracts) {
  const ms = ((contracts.dataset || {}).files || []).map((x) => Date.parse(x && x.resource_modified)).filter((t) => Number.isFinite(t));
  return ms.length ? new Date(Math.max(...ms)).toISOString().slice(0, 19) + 'Z' : null;
}
// The Eurostat card's figure comes from tour_occ_nin2 alone (dataFigures below), so its date is that dataset's own
// "updated" (cl-6.data, 18:19Z 13 Dec: datasets[].updated); a newer dataset the card does not use cannot make it look fresher.
// The events card has no file date (cl-6.data): it keeps its read time and never carries a file-date label.
export const NIGHTS_DATASETS = ['tour_occ_nin2'];
export function nightsFileAt(tourism) {
  const ms = (tourism.datasets || []).filter((x) => x && NIGHTS_DATASETS.includes(x.dataset)).map((x) => Date.parse(x.updated)).filter((t) => Number.isFinite(t));
  return ms.length ? new Date(Math.max(...ms)).toISOString().slice(0, 19) + 'Z' : null;
}
// Each card's source-file date, from the pinned bytes; null where the source gives none.
export const cardFileAt = { contracts: (j) => contractsFileAt(j), nights: (j) => nightsFileAt(j), lagos: (j) => lagosStaleAt(j) };
export const FILE_OLD_MS = 36 * 3600e3;
// Which cards are old, and whether the band and the masthead fall back (cl-6.website, 07:11Z 15 Dec). Each card shown is
// dated by its source file where the source gives one, else by its read; over 36 hours before the build it carries its own
// "Data as of" that date. A card with its own label already tells the reader how old its figure is, so it does not pull the
// band and the masthead back: they fall back to the oldest read (the rule of Security 07b2767) only when every card shown is
// old and that read is itself over 36 hours old. cards: { key: { readAt, fileAt|null, stale? } } for the cards shown; a card
// whose source marks its figure stale (stale: true) is old whatever its age. per[k].label says whether the card shows
// "Data as of": when it is old, or always for a card in CARD_ALWAYS. Only old (never label alone) counts for the band.
// The contracts card always carries its IMPIC file's date (cl-6.website, 07:39Z 17 Dec, on the Editor's point): its figure
// is a total over a window, so without a date it would look current every day.
export const CARD_ALWAYS = new Set(['contracts']);
export function staleness(cards, buildAt) {
  const per = {};
  for (const [k, c] of Object.entries(cards)) { const at = c.fileAt || c.readAt; const old = c.stale === true || Date.parse(buildAt) - Date.parse(at) > FILE_OLD_MS; per[k] = { at, old, label: old || (c.always === true && !!c.fileAt) }; }
  const keys = Object.keys(per), oldestRead = keys.map((k) => cards[k].readAt).sort()[0] || null;
  const bandStale = keys.length > 0 && keys.every((k) => per[k].old) && Date.parse(buildAt) - Date.parse(oldestRead) > FILE_OLD_MS;
  return { per, oldestRead, bandStale };
}
// The figures, from the fields named here only. Each throws on a missing or mistyped field rather than guessing.
export function dataFigures({ contracts, tourism, events }) {
  const fail = (m) => { throw new Error(`News__Data: ${m}`); };
  const c = contracts.counts || {};
  if (!int(c.contracts) || !int(c.places) || !int(c.window_days) || !ISO.test(contracts.read_at || '')) fail('base-gov-pt counts or read_at');
  const rows = (tourism.rows || []).filter((r) => r.dataset === 'tour_occ_nin2' && r.geo === 'PT15' && r.partner === 'TOTAL' && /^\d{4}$/.test(r.time) && int(r.nights));
  const years = rows.map((r) => r.time).sort();
  const last = rows.find((r) => r.time === years[years.length - 1]), prev = rows.find((r) => r.time === String(Number(last && last.time) - 1));
  if (!last || !prev || !ISO.test(tourism.read_at || '')) fail('eurostat-tourism Algarve rows or read_at');
  const lagos = ((events.counts || {}).by_source || {})['www.cm-lagos.pt'];
  if (!int(lagos) || !ISO.test(events.read_at || '')) fail('events-pt Lagos count or read_at');
  const baseTerms = (contracts.provenance || {}).terms_page, lagosPage = (events.provenance || {}).page;
  if (!BASE_TERMS.test(baseTerms || '') || contracts.dataset.licence !== 'other-pd') fail('base-gov-pt terms_page or licence');
  if (!LAGOS_PAGE.test(lagosPage || '')) fail('events-pt provenance page');
  const sp = eventsStaleProblems(events);
  if (sp.length) fail(`events-pt ${sp.join('; ')}`);
  const fileAt = contractsFileAt(contracts), nightsAt = nightsFileAt(tourism);
  if (!fileAt) fail('base-gov-pt dataset files resource_modified');
  if (!nightsAt) fail('eurostat-tourism tour_occ_nin2 updated');
  return {
    contracts: { n: c.contracts, places: c.places, days: c.window_days, readAt: contracts.read_at, fileAt, terms: baseTerms },
    nights: { year: last.time, n: last.nights, prevYear: prev.time, prevN: prev.nights, dataset: 'tour_occ_nin2', readAt: tourism.read_at, fileAt: nightsAt },
    lagos: { n: lagos, readAt: events.read_at, page: lagosPage, fileAt: lagosStaleAt(events), stale: !!lagosStaleAt(events) },
  };
}
