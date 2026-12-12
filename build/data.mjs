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
  data_contracts: { about: 'string', counts: 'object', dados_robots: 'object', dataset: 'object', note: 'string', places: 'object', provenance: 'object', read_at: 'string', shape: 'string', source: 'string', title: 'string' },
  data_tourism: { about: 'string', country: 'string', counts: 'object', coverage: 'array', datasets: 'array', gaps: 'array', places: 'array', provenance: 'object', read_at: 'string', rows: 'array', source: 'string', title: 'string' },
  data_events: { about: 'string', counts: 'object', gaps: 'array', history: 'object', history_from: 'string', history_rolling_starts: 'object', places: 'object', provenance: 'object', read_at: 'string', source: 'string', title: 'string' },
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
const int = (v) => Number.isInteger(v) && v >= 0;
// The licence chips' links (Dinis's strategy, 11 Dec: a licence link on every value, never relicensed; designer
// fcccfbd): Portal BASE's own dataset page on dados.gov.pt, which states its licence, and the Lagos council agenda
// page we read, for a facts-only source. Taken from the pinned bytes, and only in these exact shapes, else the build
// fails. The gate recomputes both from the same bytes.
export const BASE_TERMS = /^https:\/\/dados\.gov\.pt\/pt\/datasets\/[0-9a-f]{24}\/$/;
export const LAGOS_PAGE = /^https:\/\/www\.cm-lagos\.pt\/municipio\/eventos$/;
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
  return {
    contracts: { n: c.contracts, places: c.places, days: c.window_days, readAt: contracts.read_at, terms: baseTerms },
    nights: { year: last.time, n: last.nights, prevYear: prev.time, prevN: prev.nights, dataset: 'tour_occ_nin2', readAt: tourism.read_at },
    lagos: { n: lagos, readAt: events.read_at, page: lagosPage },
  };
}
