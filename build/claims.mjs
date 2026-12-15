// Claims and evidence on a story (T-0006, cl-6.website 15 Dec; the Editor's shape in 5e0096d, s35 first).
// A story may carry claims: [{id, text, role, evidence?}] and evidence: [{id, ref, record, url, read_at, agent, status,
// sha256}]. The claims are the body, word for word and in order: each paragraph is its claims joined by single spaces,
// so every sentence is in exactly one claim. Four roles across the site: a fact or a figure gets a numbered marker
// linking to the evidence list and must cite at least one evidence entry; a scenario or an opinion gets no marker.
// Each evidence entry is one read of one of the story's references, by an agent (a role id, never a person's name),
// with its HTTP status (200), the sha256 of what was read, and the repository record of that read (a single token).
// A story without claims renders exactly as before. The build (content.mjs) and the gate (check.mjs) both run
// claimsProblems; the gate also checks the page against the record.

export const ROLES = ['fact', 'figure', 'scenario', 'opinion'];
export const MARKED = new Set(['fact', 'figure']);
export const ROLE_LABEL = { fact: 'Fact', figure: 'Figure', scenario: 'Scenario', opinion: 'Opinion' };
const CLAIM_KEYS = ['id', 'text', 'role', 'evidence'];
const EVIDENCE_KEYS = ['id', 'ref', 'record', 'url', 'read_at', 'agent', 'status', 'sha256'];
const TOKEN = /^[a-z][a-z0-9-]{0,15}$/;
// A record is one token: a commit or record id, optionally after a repository name (content.mjs SIGN_REF, kept equal).
export const RECORD = /^(?:[A-Za-z0-9._-]+\/)?[0-9a-f]{7,40}$/;
// An agent is a role id such as cl-6.editor or cl-6.website.dev: never a person's name, never an e-mail address.
export const AGENT = /^cl-[0-9]+(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;
export const READ_AT = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}Z$/;
export const SHA256 = /^[0-9a-f]{64}$/;
// A sentence boundary inside one claim: end punctuation, any closing quote or bracket, a space, then a capital or digit.
const INNER_STOP = /[.!?]["'”’)\]]*\s+(?=["'“‘(\[]?[A-Z0-9])/;
const ENDS = /[.!?]["'”’)\]]*$/;
// No vault paths, keys or tokens anywhere in claims or evidence (plain words such as "password" in a claim are fine).
export const SECRETISH = /(?:^|[\s"'(\/])vault\/|vault:\/\/|\.vault\b|\.pem\b|\.key\b|PRIVATE KEY|BEGIN [A-Z ]*KEY|ssh-(?:rsa|ed25519|dss) |ecdsa-sha2-|\bAAAA[0-9A-Za-z+/]{20,}|(?:^|[\s"'(])(?:\/home\/|\/root\/|\/etc\/|\/tmp\/|~\/)|\bgh[pousr]_[A-Za-z0-9]{8,}|github_pat_|\bsk-[A-Za-z0-9]{10,}|\bxox[abp]-|[?&](?:token|key|secret|password|sig)=/i;

const paragraphs = (body) => String(body || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
const strings = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [k, ...strings(x)]) : []);

// The claims laid over the body's paragraphs: [[claim, ...], ...], or null when they do not match word for word.
export function claimParagraphs(body, claims) {
  const out = [];
  let i = 0;
  for (const p of paragraphs(body)) {
    const group = [];
    let text = '';
    while (i < claims.length && text.length < p.length) {
      text = text ? `${text} ${claims[i].text}` : claims[i].text;
      group.push(claims[i++]);
    }
    if (text !== p) return null;
    out.push(group);
  }
  return i === claims.length ? out : null;
}

// Problems with a story's claims and evidence; [] when it has none or they are right. `sources` are the story's
// references in order (content.mjs's mapped form: url and date_read), so evidence.ref indexes them.
export function claimsProblems(s, sources = s.sources || []) {
  const p = [];
  const hasC = s.claims != null, hasE = s.evidence != null;
  if (!hasC && !hasE) return p;
  if (!hasC) return ['evidence without claims'];
  if (!Array.isArray(s.claims) || !s.claims.length) return ['claims is not a non-empty list'];
  if (hasE && !Array.isArray(s.evidence)) return ['evidence is not a list'];
  const ev = hasE ? s.evidence : [];
  const evIds = new Set();
  for (const [i, e] of ev.entries()) {
    const at = `evidence ${e && TOKEN.test(e.id || '') ? e.id : `[${i}]`}`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) { p.push(`${at} is not an object`); continue; }
    const extra = Object.keys(e).filter((k) => !EVIDENCE_KEYS.includes(k));
    if (extra.length) p.push(`${at} has fields the site does not know: ${extra.join(', ')}`);
    if (!TOKEN.test(e.id || '')) p.push(`${at}: id is not a short plain token`);
    else if (evIds.has(e.id)) p.push(`${at}: id appears twice`);
    else evIds.add(e.id);
    const r = Number.isInteger(e.ref) && e.ref >= 0 ? sources[e.ref] : undefined;
    if (!r || !r.url) p.push(`${at}: ref ${JSON.stringify(e.ref)} is not one of the story's linked references`);
    else {
      if (e.url !== r.url) p.push(`${at}: url is not references[${e.ref}].url`);
      const m = READ_AT.exec(e.read_at || '');
      if (!m || Number.isNaN(Date.parse(e.read_at))) p.push(`${at}: read_at is not a UTC time YYYY-MM-DDTHH:MM:SSZ`);
      else if (m[1] !== r.date_read) p.push(`${at}: read_at's date ${m[1]} is not references[${e.ref}].date_read ${r.date_read}`);
    }
    if (typeof e.url !== 'string' || !/^https:\/\/[^\s"'<>]+$/.test(e.url)) p.push(`${at}: url is not a plain https address`);
    if (typeof e.record !== 'string' || !RECORD.test(e.record)) p.push(`${at}: record is not a single commit or record token`);
    if (typeof e.agent !== 'string' || !AGENT.test(e.agent)) p.push(`${at}: agent is not a role id (such as cl-6.editor)`);
    if (e.status !== 200) p.push(`${at}: status is ${JSON.stringify(e.status)}, not 200`);
    if (typeof e.sha256 !== 'string' || !SHA256.test(e.sha256)) p.push(`${at}: sha256 is not 64 lower-case hex characters`);
  }
  const cIds = new Set(), cited = new Set();
  let ok = true;
  for (const [i, c] of s.claims.entries()) {
    const at = `claim ${c && TOKEN.test(c.id || '') ? c.id : `[${i}]`}`;
    if (!c || typeof c !== 'object' || Array.isArray(c)) { p.push(`${at} is not an object`); ok = false; continue; }
    const extra = Object.keys(c).filter((k) => !CLAIM_KEYS.includes(k));
    if (extra.length) p.push(`${at} has fields the site does not know: ${extra.join(', ')}`);
    if (!TOKEN.test(c.id || '')) p.push(`${at}: id is not a short plain token`);
    else if (cIds.has(c.id)) p.push(`${at}: id appears twice`);
    else cIds.add(c.id);
    if (!ROLES.includes(c.role)) p.push(`${at}: role ${JSON.stringify(c.role)} is not fact, figure, scenario or opinion`);
    if (typeof c.text !== 'string' || !c.text || c.text !== c.text.trim() || /\s{2,}|\n/.test(c.text) || c.text.length > 600) { p.push(`${at}: text is not one trimmed line of at most 600 characters`); ok = false; }
    else {
      if (!ENDS.test(c.text)) p.push(`${at}: text does not end a sentence`);
      if (INNER_STOP.test(c.text)) p.push(`${at}: text holds more than one sentence`);
    }
    if (c.evidence != null && !(Array.isArray(c.evidence) && c.evidence.every((x) => typeof x === 'string'))) p.push(`${at}: evidence is not a list of evidence ids`);
    const cites = Array.isArray(c.evidence) ? c.evidence.filter((x) => typeof x === 'string') : [];
    if (MARKED.has(c.role) && !cites.length) p.push(`${at}: a ${c.role} needs at least one evidence id`);
    if (new Set(cites).size !== cites.length) p.push(`${at}: an evidence id is listed twice`);
    for (const x of cites) { if (!evIds.has(x)) p.push(`${at}: evidence ${x} is not in the story's evidence`); cited.add(x); }
  }
  for (const x of evIds) if (!cited.has(x)) p.push(`evidence ${x} is cited by no claim`);
  if (ok && !claimParagraphs(s.body, s.claims)) p.push('claims do not match the body word for word, in order, covering every sentence');
  if (strings([s.claims, ev]).some((v) => SECRETISH.test(v))) p.push('claims or evidence hold a vault path, key or token');
  return p;
}

// Rendering. All text is escaped; numbers count fact and figure claims only, in body order, from 1.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const readTime = (iso) => { const d = new Date(iso); return `<time datetime="${esc(iso)}">${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC</time>`; };
export const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
export const numbered = (claims) => { let n = 0; return claims.map((c) => ({ c, n: MARKED.has(c.role) ? ++n : 0 })); };
// A word joiner (&#8288;) keeps a marker on the line of the sentence it follows.
export const marker = (n) => `<sup class="cm">&#8288;<a href="#ev-${n}" id="cm-${n}">[${n}]</a></sup>`;
const andList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// The body: each paragraph its claims, a marker after each fact or figure.
export function claimsBody(s) {
  const nums = new Map(numbered(s.claims).map(({ c, n }) => [c, n]));
  return claimParagraphs(s.body, s.claims).map((g) => `<p>${g.map((c) => `${esc(c.text)}${nums.get(c) ? marker(nums.get(c)) : ''}`).join(' ')}</p>`).join('\n');
}

// The graph, drawn at build time: the article, then its numbered claims, the evidence each cites, our record of each
// read, and the source host read. Plain SVG with text labels, no script; the list under it says the same in words.
export function claimsGraph(s) {
  const marked = numbered(s.claims).filter((x) => x.n);
  const ev = s.evidence.filter((e) => marked.some(({ c }) => c.evidence.includes(e.id)));
  const records = [...new Set(ev.map((e) => e.record))];
  const hosts = [...new Set(ev.map((e) => hostOf(e.url)))];
  const ROW = 30, TOP = 34, BOX = 22;
  const rows = Math.max(marked.length, ev.length, records.length, hosts.length, 1);
  const H = TOP + rows * ROW + 6, W = 600;
  const cols = [{ x: 0, w: 84, h: 'Article' }, { x: 116, w: 80, h: 'Claims' }, { x: 228, w: 68, h: 'Evidence' }, { x: 328, w: 96, h: 'Our record' }, { x: 456, w: 144, h: 'Source' }];
  const yAt = (i, n) => TOP + (rows - n) * ROW / 2 + i * ROW;
  const node = (col, i, n, label) => { const c = cols[col], y = yAt(i, n); return `<rect x="${c.x + 0.5}" y="${y + 0.5}" width="${c.w - 1}" height="${BOX}" rx="4"/><text x="${c.x + c.w / 2}" y="${y + 15}">${esc(label)}</text>`; };
  const mid = (col, i, n, side) => [cols[col].x + (side ? cols[col].w : 0), yAt(i, n) + BOX / 2];
  const edge = (a, b) => `<path d="M${a[0]} ${a[1]}C${(a[0] + b[0]) / 2} ${a[1]} ${(a[0] + b[0]) / 2} ${b[1]} ${b[0]} ${b[1]}"/>`;
  const edges = [];
  for (const [i] of marked.entries()) edges.push(edge(mid(0, 0, 1, 1), mid(1, i, marked.length, 0)));
  for (const [i, { c }] of marked.entries()) for (const id of c.evidence) { const j = ev.findIndex((e) => e.id === id); if (j >= 0) edges.push(edge(mid(1, i, marked.length, 1), mid(2, j, ev.length, 0))); }
  for (const [j, e] of ev.entries()) edges.push(edge(mid(2, j, ev.length, 1), mid(3, records.indexOf(e.record), records.length, 0)));
  const rh = new Set(ev.map((e) => `${records.indexOf(e.record)} ${hosts.indexOf(hostOf(e.url))}`));
  for (const k of rh) { const [r, h] = k.split(' ').map(Number); edges.push(edge(mid(3, r, records.length, 1), mid(4, h, hosts.length, 0))); }
  const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
  const id = esc(s.id);
  const svg = `<svg role="img" aria-labelledby="cg-t-${id} cg-d-${id}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><title id="cg-t-${id}">How this story's claims connect to what we read</title><desc id="cg-d-${id}">${marked.length} numbered claims, ${ev.length} evidence ${ev.length === 1 ? 'entry' : 'entries'}, ${records.length} ${records.length === 1 ? 'record' : 'records'} and ${hosts.length} source ${hosts.length === 1 ? 'host' : 'hosts'}. The list below gives the same links in words.</desc>
<g class="cg-h">${cols.map((c) => `<text x="${c.x + c.w / 2}" y="14">${c.h}</text>`).join('')}</g>
<g class="cg-e">${edges.join('')}</g>
<g class="cg-n">${node(0, 0, 1, 'This story')}${marked.map(({ n, c }, i) => node(1, i, marked.length, `[${n}] ${ROLE_LABEL[c.role].toLowerCase()}`)).join('')}${ev.map((e, j) => node(2, j, ev.length, e.id)).join('')}${records.map((r, j) => node(3, j, records.length, clip(r.split('/').pop(), 12))).join('')}${hosts.map((h, j) => node(4, j, hosts.length, clip(h, 19))).join('')}</g></svg>`;
  const list = ev.map((e) => { const ns = marked.filter(({ c }) => c.evidence.includes(e.id)).map(({ n }) => String(n)); return `<li>Evidence ${esc(e.id)}, for ${ns.length === 1 ? 'claim' : 'claims'} ${andList(ns)}: read from ${esc(hostOf(e.url))}, our record <code>${esc(e.record)}</code>.</li>`; }).join('');
  return `<figure class="cgraph"><div class="cgsvg" tabindex="0" role="group" aria-label="Graph of claims and evidence">${svg}</div><figcaption class="meta">How the numbered claims connect to what we read. In words:</figcaption><ul class="chain">${list}</ul></figure>`;
}

// The evidence list: each numbered claim, its role and the entries it cites; then each entry once; then the graph.
export function claimsEvidence(s) {
  const marked = numbered(s.claims).filter((x) => x.n);
  if (!marked.length) return '';
  const refs = s.sources || [];
  const used = s.evidence.filter((e) => marked.some(({ c }) => c.evidence.includes(e.id)));
  return `<section class="evidence" aria-labelledby="evh"><h2 id="evh" class="sec">Evidence for each claim</h2>
<p class="meta">Each numbered fact or figure in the story links here, to what we read for it, when, and our record of that read. Scenarios and opinions carry no number.</p>
<ol class="claims">
${marked.map(({ c, n }) => `<li id="ev-${n}"><span class="role">${ROLE_LABEL[c.role]}</span> ${esc(c.text)} <span class="meta">Evidence ${c.evidence.map((x) => `<a href="#e-${esc(x)}">${esc(x)}</a>`).join(', ')} · <a href="#cm-${n}">back to the text</a></span></li>`).join('\n')}
</ol>
<ul class="evlist">
${used.map((e) => `<li id="e-${esc(e.id)}"><b>${esc(e.id)}</b> ${esc((refs[e.ref] && refs[e.ref].name) || hostOf(e.url))} (${esc(hostOf(e.url))}), <a href="#refs">reference ${e.ref + 1}</a> · read ${readTime(e.read_at)} by ${esc(e.agent)} · status ${e.status} · sha256 <code>${esc(e.sha256)}</code> · our record <code>${esc(e.record)}</code></li>`).join('\n')}
</ul>
${claimsGraph(s)}
</section>`;
}

// The gate's view of one story page against its record `a` (the pinned article: body, claims, evidence, references).
// Independent of the renderer above: it reads the page's markers, list, entries and graph and compares them to the record.
export const MARKER_RE = /<sup class="cm">&#8288;<a href="#ev-(\d+)" id="cm-(\d+)">\[(\d+)\]<\/a><\/sup>/g;
const unesc = (t) => t.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
export function claimsPageProblems(a, page) {
  const p = [];
  const body = (/<div class="body">\n?([\s\S]*?)\n?<\/div>/.exec(page) || ['', ''])[1];
  const evSec = (/<section class="evidence"[\s\S]*?<\/section>/.exec(page) || [''])[0];
  const marks = [...body.matchAll(MARKER_RE)];
  const anyMark = page.includes('class="cm"');
  if (!Array.isArray(a.claims) || !a.claims.length) {
    if (anyMark || evSec || page.includes('class="cgraph"')) p.push('a claim marker, evidence list or graph on a story without claims');
    return p;
  }
  const marked = a.claims.filter((c) => MARKED.has(c.role));
  if (page.split('class="cm"').length - 1 !== marks.length) p.push('a claim marker outside the body or not in the agreed form');
  if (marks.length !== marked.length) p.push(`${marks.length} claim markers for ${marked.length} facts and figures`);
  for (const [i, m] of marks.entries()) if (!(m[1] === m[2] && m[2] === m[3] && Number(m[1]) === i + 1)) p.push(`claim marker ${i + 1} is not numbered ${i + 1} throughout`);
  // The words: the body without markers is the record's body, paragraph for paragraph.
  const paras = [...body.replace(MARKER_RE, '').matchAll(/<p>([\s\S]*?)<\/p>/g)].map((x) => unesc(x[1]));
  if (JSON.stringify(paras) !== JSON.stringify(paragraphs(a.body))) p.push('the body on the page is not the record\'s body word for word');
  if (/<(?!\/?p>|sup class="cm">|\/sup>|a href="#ev-\d+" id="cm-\d+">|\/a>)/.test(body)) p.push('markup in the body beyond paragraphs and claim markers');
  // Each marker sits right after its claim; no scenario or opinion has one.
  let n = 0, at = 0;
  for (const c of a.claims) {
    const t = esc(c.text);
    const k = body.indexOf(t, at);
    if (k < 0) { p.push(`claim ${c.id} is not in the body in order`); continue; }
    at = k + t.length;
    if (MARKED.has(c.role)) { n++; if (!body.startsWith(marker(n), at)) p.push(`claim ${c.id} (${c.role}) lacks its marker [${n}] right after it`); }
    else if (body.startsWith('<sup class="cm"', at)) p.push(`claim ${c.id} is a ${c.role} and carries a marker`);
  }
  // The list: one item per marker, its role and the evidence ids it cites, each linking to an entry on the page.
  if (!evSec) { p.push('no evidence list'); return p; }
  for (const [i, c] of marked.entries()) {
    const li = (new RegExp(`<li id="ev-${i + 1}">([\\s\\S]*?)</li>`).exec(evSec) || [])[1];
    if (!li) { p.push(`no evidence list item for marker [${i + 1}]`); continue; }
    if (!li.startsWith(`<span class="role">${ROLE_LABEL[c.role]}</span> ${esc(c.text)} `)) p.push(`evidence item [${i + 1}] is not claim ${c.id} with its role`);
    const ids = [...li.matchAll(/<a href="#e-([a-z0-9-]+)">\1<\/a>/g)].map((x) => x[1]);
    if (JSON.stringify(ids) !== JSON.stringify(c.evidence)) p.push(`evidence item [${i + 1}] does not cite exactly ${c.evidence.join(', ')}`);
  }
  if ((evSec.match(/<li id="ev-\d+">/g) || []).length !== marked.length) p.push('the evidence list has items beyond the numbered claims');
  const refs = a.references || [];
  for (const e of a.evidence || []) {
    const li = (new RegExp(`<li id="e-${e.id}">([\\s\\S]*?)</li>`).exec(evSec) || [])[1] || '';
    const want = [`<b>${esc(e.id)}</b>`, `(${esc(hostOf(e.url))})`, `<a href="#refs">reference ${e.ref + 1}</a>`, `<time datetime="${esc(e.read_at)}">`, ` by ${esc(e.agent)} `, ` status ${e.status} `, `sha256 <code>${esc(e.sha256)}</code>`, `our record <code>${esc(e.record)}</code>`];
    if (!li) p.push(`no entry for evidence ${e.id}`);
    else if (want.some((w) => !li.includes(w))) p.push(`the entry for evidence ${e.id} does not show its reference, read time, agent, status, sha256 and record`);
    if (refs[e.ref] && !page.includes(`href="${esc(refs[e.ref].url)}"`)) p.push(`evidence ${e.id}'s reference is not linked in References`);
  }
  // The graph: inline SVG, labelled, no script, no link, no handler, no foreign content, and its plain list.
  const fig = (/<figure class="cgraph">[\s\S]*?<\/figure>/.exec(evSec) || [''])[0];
  const svg = (/<svg\b[\s\S]*?<\/svg>/.exec(fig) || [''])[0];
  if (!svg || !/^<svg role="img" aria-labelledby="cg-t-[a-z0-9-]+ cg-d-[a-z0-9-]+"/.test(svg) || !/<title id="cg-t-/.test(svg) || !/<desc id="cg-d-/.test(svg)) p.push('no labelled inline SVG graph');
  if (/<script|<foreignObject|<image|<use\b|href=|\son[a-z]+=|javascript:|url\(/i.test(svg)) p.push('the graph carries a script, link, handler, image or foreign content');
  if (marked.length && !svg.includes(`>[${marked.length}] `)) p.push('the graph does not show every numbered claim');
  for (const e of a.evidence || []) {
    if (!svg.includes(`>${esc(e.id)}</text>`)) p.push(`the graph does not show evidence ${e.id}`);
    if (!svg.includes(`>${esc(hostOf(e.url).length > 19 ? hostOf(e.url).slice(0, 18) : hostOf(e.url))}`)) p.push(`the graph does not show the host of evidence ${e.id}`);
    const chain = (/<ul class="chain">([\s\S]*?)<\/ul>/.exec(fig) || ['', ''])[1];
    if (!new RegExp(`<li>Evidence ${esc(e.id)}, for claims? [0-9, and]+: read from ${esc(hostOf(e.url)).replace(/\./g, '\\.')}, our record <code>${esc(e.record)}</code>\\.</li>`).test(chain)) p.push(`the graph's plain list does not give evidence ${e.id}`);
  }
  return p;
}
