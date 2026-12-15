// Loads the pinned content files named in content.lock.json and checks the stories contract (site plan v0.2, part b).
// No dependencies. A file is read either from a local git checkout at the pinned commit (--content-dir) or from
// raw.githubusercontent.com at the pinned commit, cached under .cache/ (a commit's file never changes).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { claimsProblems } from './claims.mjs';

const SHA = /^[0-9a-f]{40}$/;
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const ID = /^[a-z0-9][a-z0-9-]*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Every content read, for the manifest: the gate refuses any that is not at a full commit with a passed sha256.
export const reads = [];
export async function loadPinned(pin, { root, contentDir, raw = false }) {
  if (!pin || !REPO.test(pin.repo || '')) throw new Error(`content.lock.json: bad repo ${JSON.stringify(pin && pin.repo)}`);
  if (!SHA.test(pin.commit || '')) throw new Error(`content.lock.json: ${pin.repo} must be pinned to a full 40-hex commit`);
  if (!pin.path || pin.path.includes('..') || pin.path.startsWith('/')) throw new Error(`content.lock.json: bad path for ${pin.repo}`);
  let text;
  if (contentDir) {
    const dir = join(contentDir, pin.repo.split('/')[1]);
    text = execFileSync('git', ['-C', dir, 'show', `${pin.commit}:${pin.path}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
  } else {
    const cached = join(root, '.cache', pin.repo.replace('/', '__'), pin.commit, pin.path);
    if (existsSync(cached)) text = readFileSync(cached, 'utf8');
    else {
      const url = `https://raw.githubusercontent.com/${pin.repo}/${pin.commit}/${pin.path}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`fetch ${url}: HTTP ${res.status}`);
      text = await res.text();
      mkdirSync(dirname(cached), { recursive: true });
      writeFileSync(cached, text);
    }
  }
  // A pin may carry the sha256 of the file's bytes as cl-6.security passed it; a mismatch fails the build.
  const sha = createHash('sha256').update(text, 'utf8').digest('hex');
  if (pin.sha256 !== undefined && pin.sha256 !== sha) throw new Error(`${pin.repo} ${pin.commit.slice(0, 7)} ${pin.path}: sha256 ${sha} is not the passed ${pin.sha256}`);
  reads.push({ repo: pin.repo, commit: pin.commit, path: pin.path, from: contentDir ? 'git' : 'raw.githubusercontent.com', sha256: sha, passed_sha256: pin.sha256 ?? null });
  // The exact bytes, kept for the gate (.build is not published), so it can recount /sources/ independently.
  mkdirSync(join(root, '.build', 'content'), { recursive: true });
  writeFileSync(join(root, '.build', 'content', `${sha}.json`), text);
  if (pin.sha256 === undefined) console.warn(`note: ${pin.path} at ${pin.commit.slice(0, 7)} has no sha256 in content.lock.json (not yet passed by cl-6.security); read ${sha}`);
  return raw ? text : JSON.parse(text);
}

// The rights class is the leading letter of a source's `rights` (e.g. "B", "B+", "A (CC BY)"); C and D may not carry a story.
export const rightsClass = (r) => (/^\s*([A-D])(?![A-Za-z])/.exec(String(r || '')) || [])[1] || null;

// The Editor's lets/articles.json (one entry per signed-off article) mapped onto the story shape the site renders.
// An article is built only when its machine field `publish` is exactly true (`status` is prose for people and is
// ignored); its date is latest_source_date; its sources are its references; it carries no keys, so connected
// stories are its `connects_ids`; the lead is the top-level `lead.id` and the order `home.order` (the lead falls
// back to the first in order when it is missing or not for publishing). Quotes: the build fails if any are filled
// in, until their shape is agreed with the Editor (and never with a facts_only reference). `path` is ignored.
// A reference's `use` (agreed with the Editor, 3 Dec): credited (journalistic use: the article's `credit` line must
// be shown), facts_only (our words and a link: name, link and dates only), open_data (name, link, dates and its
// licence if given), our_record (shown as "Our record" with its link). Anything else, an absent use included,
// fails the build (strict from Editor 20c0ba6, which sets a use on every reference).
const USES = new Set(['credited', 'facts_only', 'open_data', 'our_record']);
export const REGIONAL = 'regional';
// Town "international" (cl-6.website, 3 Dec; towns.json "international": region "International", name null): a story
// outside Portugal. No town page, map dot or region page; its one region is towns.json's region for it.
export const INTERNATIONAL = 'international';
// Not towns: never a town page, a map dot or a town count.
export const NOT_TOWNS = new Set(['national', REGIONAL, INTERNATIONAL]);
// What a story's news_date is: published (the source's publication date) or, for data stories, a stated kind.
export const NEWS_KINDS = new Set(['published', 'dataset updated', 'first read']);
// A reference's date_kind says what its date is, with the Editor's label for it (cl-6.website, 3 Dec): exactly this
// table; an absent or unknown date_kind fails the build, and "read" is for our_record references only.
// A reference's via: letters, digits, spaces, dots, hyphens and brackets, at most 40 characters (the gate uses the same rule).
export const VIA = /^[\p{L}\p{N}][\p{L}\p{N} .()-]{0,39}$/u;
// A licence link (Editor 9fe3e32) may only be a Creative Commons deed; the gate keeps the same rule.
export const CC_URL = /^https:\/\/creativecommons\.org\/[A-Za-z0-9._\/-]*$/;
// One other licence deed, exactly (cl-6.website and cl-6.security, 3 Dec: OGL v3.0 asks for a link to the licence).
export const OGL_V3 = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/';
// And Eurostat's copyright notice, exactly, for its statistical data: reuse authorised, source acknowledged (cl-6.rights,
// Agent__Rights eb74836; cl-6.website, 12 Dec).
export const EUROSTAT_NOTICE = 'https://ec.europa.eu/eurostat/en/help/copyright-notice';
export const isLicenceUrl = (u) => typeof u === 'string' && (CC_URL.test(u) || u === OGL_V3 || u === EUROSTAT_NOTICE);
// A correction (Editor b7655a4): [{at, text}], the Editor's own words, plain text only, dated in its first words.
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const correctionLead = (at) => `Correction, ${Number(at.slice(8, 10))} ${LONG_MONTHS[Number(at.slice(5, 7)) - 1]} ${at.slice(0, 4)}: `;
// The "From the editor" slot (Editor cc4f0b0, passed by cl-6.security with its ref rule, 09:30Z): only for a ready story
// with a byline entry dinis-cruz and a person's "signed" step by Dinis Cruz whose ref is a record token (a commit or
// record id, optionally after a repository name), never empty or a name. Returns that step, or null.
export const EDITOR_ID = 'dinis-cruz', EDITOR_NAME = 'Dinis Cruz';
export const SIGN_REF = /^(?:[A-Za-z0-9._-]+\/)?[0-9a-f]{7,40}$/;
export const editorSignOff = (s) => {
  if (!s || !(s.status === 'ready' || s.publish === true) || !Array.isArray(s.byline) || !s.byline.some((b) => b && b.author_id === EDITOR_ID)) return null;
  const steps = (s.verification && Array.isArray(s.verification.steps)) ? s.verification.steps : [];
  return steps.find((t) => t && t.step === 'signed' && t.kind === 'person' && t.by === EDITOR_NAME && SIGN_REF.test(t.ref || '')) || null;
};
// An author's id (Editor, 12 Dec 09:24Z): lower-case words joined by single hyphens; it names /authors/<id>/.
export const AUTHOR_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const DATE_LABELS = {
  feed_pubdate: 'Published', contract_published: 'Contract published', latest_contract_published: 'Latest contract published',
  reference_period_end: 'Period ending', read: 'Read', dataset_modified: 'Dataset updated', sitemap_lastmod: 'Last modified',
  // An agenda or listing page read on a date (cl-6.website, 12 Dec, for Editor 38c9409): never our_record, needs date_read.
  listing: 'Listing page, read',
  // The date the source itself was published (Editor, 12 Dec 09:28Z).
  published: 'Published',
};
export function fromArticles(doc) {
  if (!doc || !Array.isArray(doc.articles)) throw new Error('articles.json: no articles array');
  return {
    // The Editor's lead.id leads; home.order orders every list.
    lead: doc.lead && doc.lead.id ? { id: doc.lead.id } : null,
    order: doc.home && Array.isArray(doc.home.order) ? doc.home.order : null,
    // home.editor (Editor cc4f0b0): one story id for the "From the editor" slot; the build and the gate check it.
    editor: doc.home && typeof doc.home.editor === 'string' ? doc.home.editor : null,
    stories: doc.articles.map((a) => ({
      id: a.id, headline: a.headline, standfirst: a.standfirst, body: a.body, region: a.region, town: a.town,
      regions: Array.isArray(a.regions) ? a.regions : [a.region], // every region the story covers; the first is its own
      regions_given: Array.isArray(a.regions) ? a.regions : null,
      // When the news broke (Editor 76b47fc): news_date, and news_date_kind when it is not a publication date.
      news_date: a.news_date ?? null, news_date_kind: a.news_date_kind ?? null,
      method: typeof a.method === 'string' && a.method.trim() ? a.method : null,
      date: a.latest_source_date, published_by_us: a.published_by_us,
      updated_by_us: a.updated_by_us ?? null, // when we last updated a published story (Editor 21462fb), optional
      corrections: Array.isArray(a.corrections) ? a.corrections.map((c) => ({ at: c && c.at, text: c && c.text })) : a.corrections == null ? [] : a.corrections,
      reference_period: a.reference_period || null, // "YYYY-MM": the period a data story covers
      status: a.publish === true ? 'ready' : 'not for publishing',
      quotes: a.quotes || [], credit: a.credit || null,
      connects: a.connects || null,
      connects_ids: (Array.isArray(a.connects_ids) ? a.connects_ids : []).filter((x) => x !== a.id),
      towns: Array.isArray(a.towns) ? a.towns : [a.town], // every town the story is about; the first is its own
      keys: { places: (Array.isArray(a.towns) ? a.towns : [a.town]).filter(Boolean) },
      // Editor cbdc26a (5 Dec 2026): kind ("news", "brief", "opinion"), author (opinion only), a key figure and a small
      // chart, each pointing at one of the story's own references by index. Absent is fine; present is checked below.
      // charge (cl-6.rights 90240c9 and 0e1a00a): "never" marks a page that is free and always will be. Absent or "never" only.
      charge: a.charge ?? null,
      // beta (the Editor, 12 Dec, via cl-6.website): a "Beta" tag after the kicker, and the record's own beta_note, if any,
      // as one line under the standfirst. The site never writes that line itself.
      beta: a.beta ?? null, beta_note: a.beta_note ?? null,
      kind: a.kind ?? null, author: a.author ?? null, key_figure: a.key_figure ?? null, chart: a.chart ?? null,
      // byline (Editor, 12 Dec 09:24Z): one or more people, {name, role?, author_id}; each author_id has an entry in
      // lets/authors.json. Absent means the piece is by PrompTugal. first_published: the date a re-run first appeared.
      byline: a.byline ?? null, first_published: a.first_published ?? null,
      // How far the story has been checked (Editor 0aa26b2, section 7 of its front-page plan): level 1 to 4 and its steps.
      verification: a.verification ?? null,
      // Claims and evidence (T-0006, Editor 5e0096d): absent on most stories; checked in claims.mjs when present.
      claims: a.claims ?? null, evidence: a.evidence ?? null,
      sources: (a.references || []).map((r) => ({ name: r.name, url: r.url, date: r.published, date_kind: r.date_kind, date_read: r.date_read, rights: r.rights, use: r.use, licence: r.licence, licence_url: r.licence_url ?? null, rights_note: r.rights_note ?? null, source_updated: r.source_updated ?? null, via: r.via ?? null, note: r.note ?? null })),
    })),
  };
}

export function checkStories(doc, towns = null) {
  const errors = [];
  if (!doc || !Array.isArray(doc.stories)) throw new Error('stories: no stories array');
  const ready = [], held = [];
  const seen = new Set();
  for (const s of doc.stories) {
    if (seen.has(s.id)) errors.push(`story id ${s.id} appears twice`);
    seen.add(s.id);
    (s.status === 'ready' ? ready : held).push(s);
  }
  for (const s of ready) {
    const where = `ready story ${s.id}`;
    for (const k of ['id', 'headline', 'body', 'region', 'town', 'date'])
      if (typeof s[k] !== 'string' || !s[k].trim()) errors.push(`${where}: missing ${k}`);
    if (s.id && !ID.test(s.id)) errors.push(`${where}: id is not a plain slug`);
    if (s.town && !ID.test(s.town)) errors.push(`${where}: town is not a plain slug`);
    if (s.date && !DATE.test(s.date)) errors.push(`${where}: date is not YYYY-MM-DD`);
    const sources = Array.isArray(s.sources) ? s.sources : [];
    if (!sources.some((x) => x && x.url && x.rights)) errors.push(`${where}: no source with a url and a rights value`);
    for (const x of sources) {
      if (x.url && !/^https?:\/\/[^\s"'<>]+$/.test(x.url)) errors.push(`${where}: source url is not http(s): ${x.url}`);
      // A reference not online (Editor, 12 Dec 09:28Z): url null only with a note, shown unlinked as the name, then the note.
      if (!x.url && !(typeof x.note === 'string' && x.note.trim() === x.note && x.note && x.note.length <= 200 && !/[<>]|https?:\/\//.test(x.note))) errors.push(`${where}: reference ${x.name} has no url and no plain note`);
      const c = rightsClass(x.rights);
      if (c === 'C' || c === 'D') errors.push(`${where}: relies on a class ${c} source (${x.name})`);
      if (!USES.has(x.use)) errors.push(`${where}: source ${x.name} has a use the site does not know: ${x.use}`);
      if (x.url && !(DATE.test(x.date || '') && DATE.test(x.date_read || ''))) errors.push(`${where}: reference ${x.name} lacks its published date or its read date`);
    }
    for (const p of (s.keys && s.keys.places) || []) if (!ID.test(p)) errors.push(`${where}: keys.places has a non-slug ${p}`);
    // kind, author, key_figure and chart (Editor cbdc26a): the shapes the home renders, each source_ref an index into
    // this story's references that has a link, so a figure always shows where it came from.
    // analysis and report (Editor, 12 Dec 09:24Z): "Analysis · <byline names>" and "Report" as kickers.
    const KINDS = new Set(['news', 'brief', 'opinion', 'analysis', 'report']);
    if (s.kind != null && !KINDS.has(s.kind)) errors.push(`${where}: kind ${s.kind} is not news, brief, opinion, analysis or report`);
    if (s.kind === 'analysis' && !Array.isArray(s.byline)) errors.push(`${where}: an analysis piece needs a byline`);
    if (s.byline != null) {
      const plain = (v, n) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= n && !/[<>]|https?:\/\//.test(v);
      if (!Array.isArray(s.byline) || !s.byline.length) errors.push(`${where}: byline is a list of one or more people`);
      else for (const b of s.byline) {
        if (!b || !plain(b.name, 80) || (b.role != null && !plain(b.role, 80)) || !AUTHOR_ID.test(b.author_id || '') || Object.keys(b).some((k) => !['name', 'role', 'author_id'].includes(k))) errors.push(`${where}: a byline entry is not {name, role?, author_id} in plain text`);
      }
    }
    if (s.first_published != null && (!DATE.test(s.first_published) || !DATE.test(s.published_by_us || '') || s.first_published >= s.published_by_us)) errors.push(`${where}: first_published needs a published_by_us after it (a re-run)`);
    if (s.beta != null && typeof s.beta !== 'boolean') errors.push(`${where}: beta is not true or false`);
    if (s.beta_note != null && (s.beta !== true || typeof s.beta_note !== 'string' || !s.beta_note.trim() || s.beta_note.length > 400 || /[<>]|https?:\/\//.test(s.beta_note))) errors.push(`${where}: beta_note is plain text up to 400 characters, no markup or links, on a beta story only`);
    if (s.charge != null && s.charge !== 'never') errors.push(`${where}: charge ${JSON.stringify(s.charge)} is not "never"`);
    if (s.author != null && (s.kind !== 'opinion' || typeof s.author !== 'string' || !s.author.trim() || s.author.length > 80)) errors.push(`${where}: author is for opinion pieces only, a short name`);
    const refOk = (i) => Number.isInteger(i) && i >= 0 && i < sources.length && !!(sources[i] && sources[i].url && sources[i].name);
    const shortText = (v, n) => typeof v === 'string' && v.trim() && v.length <= n;
    if (s.key_figure != null) {
      const k = s.key_figure;
      if (!k || typeof k !== 'object' || !Number.isFinite(k.value) || typeof k.unit !== 'string' || k.unit.length > 40 || !shortText(k.label, 200)) errors.push(`${where}: key_figure needs a number value, a unit string and a label`);
      else if (!refOk(k.source_ref)) errors.push(`${where}: key_figure.source_ref ${k.source_ref} is not one of its linked references`);
    }
    // verification: a level and the signed steps behind it. The level must match the steps (2: edited and security;
    // 3: a person's review; 4: two people's verification); nothing is published below 2. A ref is a commit, record or
    // event id, never a session id or session URL (cl-6.security, 5 Dec), because these pages are published.
    if (s.verification != null) {
      // written and signed (Editor, 12 Dec 09:28Z): a person wrote the piece; a person signed off this exact version.
      const v = s.verification, STEPS = new Set(['drafted', 'written', 'edited', 'security', 'rights', 'reviewed', 'signed', 'verified']);
      const okStep = (t) => t && STEPS.has(t.step) && shortText(t.by, 60) && (t.kind === 'agent' || t.kind === 'person') && DATE.test(t.at || '')
        && typeof t.ref === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:#\/-]{0,79}$/.test(t.ref) && !/session_01|claude\.ai/i.test(t.ref + ' ' + t.by)
        && (!['written', 'reviewed', 'signed', 'verified'].includes(t.step) || t.kind === 'person')
        // A sign-off names its repository record (cl-6.security, 12 Dec 09:34Z): a commit or record id, optionally after a
        // repository name; never empty, a name or a free note.
        && (t.step !== 'signed' || SIGN_REF.test(t.ref));
      if (!v || typeof v !== 'object' || ![1, 2, 3, 4].includes(v.level) || !Array.isArray(v.steps) || !v.steps.length || !v.steps.every(okStep)) errors.push(`${where}: verification needs a level 1 to 4 and well-formed steps`);
      else {
        const has = (st) => v.steps.some((t) => t.step === st);
        const people = (st) => new Set(v.steps.filter((t) => t.step === st && t.kind === 'person').map((t) => t.by)).size;
        const need = { 1: true, 2: has('edited') && has('security'), 3: has('edited') && has('security') && people('reviewed') + people('signed') >= 1, 4: has('edited') && has('security') && people('reviewed') >= 1 && people('verified') >= 2 }[v.level];
        if (!need) errors.push(`${where}: verification level ${v.level} does not match its steps`);
        if (s.status === 'ready' && v.level < 2) errors.push(`${where}: a published story is below verification level 2`);
      }
    }
    if (s.chart != null) {
      const c = s.chart;
      if (!c || typeof c !== 'object' || !shortText(c.label, 200) || typeof c.unit !== 'string' || c.unit.length > 40 || !Array.isArray(c.points) || c.points.length < 2 || c.points.length > 12
        || c.points.some((pt) => !pt || !shortText(pt.x, 40) || !Number.isFinite(pt.y) || pt.y < 0)) errors.push(`${where}: chart needs a label, a unit and 2 to 12 points of {x, y >= 0}`);
      else if (!refOk(c.source_ref)) errors.push(`${where}: chart.source_ref ${c.source_ref} is not one of its linked references`);
    }
    if (towns) {
      // Town "regional" (Editor, 3 Dec; in towns.json from 7b28eec with name and region null): region-wide, no single
      // town; it needs a non-empty regions list, each a towns.json region, and is shown by those regions' names.
      // "national" is all of Portugal and keeps towns.json's region.
      const t = s.town === REGIONAL ? null : towns[s.town];
      if (s.town === REGIONAL) { if (!Array.isArray(s.regions_given) || !s.regions_given.length) errors.push(`${where}: a regional story needs a non-empty regions list`); }
      else if (s.town === INTERNATIONAL) {
        if (!t || !t.region) errors.push(`${where}: an international story needs towns.json "international" with its region`);
        else if (s.region !== t.region || (s.regions || [s.region]).some((r) => r !== t.region)) errors.push(`${where}: an international story's region and regions must be ${t.region} only`);
      }
      else if (!t || !t.name) errors.push(`${where}: town ${s.town} is not in towns.json`);
      else if (t.region !== s.region) errors.push(`${where}: region ${s.region} differs from towns.json (${t.region})`);
      const tw = s.towns || [s.town];
      if (tw[0] !== s.town) errors.push(`${where}: towns must start with its own town ${s.town}`);
      if (new Set(tw).size !== tw.length) errors.push(`${where}: a town is listed twice`);
      for (const x of tw.slice(1)) if (!ID.test(String(x)) || !towns[x] || !towns[x].name) errors.push(`${where}: town ${x} is not a plain slug in towns.json`);
      if ((s.town === REGIONAL || s.town === INTERNATIONAL) && tw.length > 1) errors.push(`${where}: a story with town ${s.town} lists no other towns`);
      const known = new Set(Object.values(towns).map((x) => x.region).filter(Boolean));
      const regs = s.regions || [s.region];
      if (regs[0] !== s.region) errors.push(`${where}: regions must start with its own region ${s.region}`);
      if (new Set(regs).size !== regs.length) errors.push(`${where}: a region is listed twice`);
      for (const r of regs) if (!known.has(r)) errors.push(`${where}: region ${r} is not a region in towns.json`);
    }
    if (s.news_date != null && !DATE.test(s.news_date)) errors.push(`${where}: news_date is not YYYY-MM-DD`);
    if (s.updated_by_us != null && (!DATE.test(s.updated_by_us) || (s.published_by_us && s.updated_by_us < s.published_by_us))) errors.push(`${where}: updated_by_us is not a YYYY-MM-DD on or after published_by_us`);
    if (!Array.isArray(s.corrections)) errors.push(`${where}: corrections is not a list`);
    else for (const c of s.corrections) {
      if (!DATE.test(c.at || '') || Number.isNaN(Date.parse(c.at)) || (s.published_by_us && c.at < s.published_by_us)) errors.push(`${where}: a correction's at is not a YYYY-MM-DD on or after published_by_us`);
      else if (typeof c.text !== 'string' || !c.text.startsWith(correctionLead(c.at)) || c.text.length > 600 || /[<>]|https?:/i.test(c.text)) errors.push(`${where}: a correction's text must be plain, under 600 characters, and start "${correctionLead(c.at)}"`);
    }
    if (s.news_date != null && !NEWS_KINDS.has(s.news_date_kind)) errors.push(`${where}: news_date_kind ${s.news_date_kind} is not one the site knows`);
    if (s.reference_period != null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(s.reference_period)) errors.push(`${where}: reference_period is not YYYY-MM`);
    for (const x of sources) {
      if (!Object.hasOwn(DATE_LABELS, x.date_kind ?? '')) errors.push(`${where}: reference ${x.name} has a date_kind the site does not know: ${x.date_kind}`);
      if (x.date_kind === 'read' && x.use !== 'our_record') errors.push(`${where}: reference ${x.name} is dated "read" but is not our_record`);
      if (x.date_kind === 'listing' && (x.use === 'our_record' || !DATE.test(x.date_read || '') || x.date !== x.date_read)) errors.push(`${where}: reference ${x.name} is a listing page: not our_record, with date_read, dated the day it was read`);
      if (x.source_updated != null && !DATE.test(x.source_updated)) errors.push(`${where}: reference ${x.name} source_updated is not YYYY-MM-DD`);
      // via (Editor b0941b7): the portal a reference was reached through, e.g. "dados.gov.pt"; a plain short name only.
      if (x.via != null && !(typeof x.via === 'string' && VIA.test(x.via))) errors.push(`${where}: reference ${x.name} via is not a plain short name: ${JSON.stringify(x.via)}`);
      if (x.licence_url != null && !isLicenceUrl(x.licence_url)) errors.push(`${where}: reference ${x.name} licence_url is neither a https://creativecommons.org/ deed nor the OGL v3.0 deed: ${JSON.stringify(x.licence_url)}`);
      if (x.licence_url != null && !(typeof x.licence === 'string' && x.licence.trim())) errors.push(`${where}: reference ${x.name} has a licence_url but no licence name`);
      if (x.rights_note != null && !(typeof x.rights_note === 'string' && x.rights_note.trim() && x.rights_note.length <= 400)) errors.push(`${where}: reference ${x.name} rights_note is not a string of at most 400 characters`);
    }
    if (/https?:\/\/|www\.[a-z0-9-]+\.[a-z]/i.test(s.body || '') || /<a\b/i.test(s.body || '')) errors.push(`${where}: the body holds a link or a web address (links belong in References)`);
    if (Array.isArray(s.quotes) && s.quotes.length) errors.push(`${where}: has quotes; their shape is not agreed yet, so the site renders none (ask cl-6.website)`);
    if (sources.some((x) => x.use === 'credited') && !(typeof s.credit === 'string' && s.credit.trim())) errors.push(`${where}: a credited reference needs a credit line`);
    for (const q of claimsProblems(s, sources)) errors.push(`${where}: ${q}`);
  }
  if (errors.length) throw new Error('stories contract:\n  ' + errors.join('\n  '));
  ready.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // The Editor's order, where given, comes first; anything it does not list follows, newest first.
  if (Array.isArray(doc.order)) {
    const rank = (x) => { const i = doc.order.indexOf(x.id); return i < 0 ? Infinity : i; };
    ready.sort((a, b) => { const ra = rank(a), rb = rank(b); return ra === rb ? 0 : ra < rb ? -1 : 1; }); // stable: unlisted keep date order
  }
  const leadId = doc.lead && doc.lead.id;
  const lead = ready.find((s) => s.id === leadId) || ready[0] || null;
  return { ready, held, lead };
}

// ISO 8601 week of a YYYY-MM-DD date, as "YYYY-Www" (weeks run Monday to Sunday; week 1 holds the year's first Thursday).
export function isoWeek(d) {
  const t = new Date(d + 'T00:00:00Z');
  const day = (t.getUTCDay() + 6) % 7; // Monday 0
  t.setUTCDate(t.getUTCDate() - day + 3); // the Thursday of this week
  const year = t.getUTCFullYear();
  const week = 1 + Math.floor((t - Date.UTC(year, 0, 1)) / 864e5 / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}
