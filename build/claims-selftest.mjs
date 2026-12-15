// Self-test for claims and evidence (T-0006, cl-6.website 15 Dec): the record rules the build and the gate share, and
// the gate's page check, on s35 from the pinned articles.json and on tampered copies. Run after a build (it reads the
// kept copy of the pinned file and dist/stories/s35/): node build/claims-selftest.mjs.
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claimsProblems, claimsPageProblems, claimsBody, claimsEvidence, claimParagraphs, ROLES, AGENT, RECORD } from './claims.mjs';
import { fromArticles, checkStories } from './content.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };
const lock = JSON.parse(readFileSync(join(root, 'content.lock.json'), 'utf8'));
const doc = JSON.parse(readFileSync(join(root, '.build', 'content', `${lock.stories.sha256}.json`), 'utf8'));
const s35 = doc.articles.find((a) => a.id === 's35');
const copy = (over = {}) => ({ ...structuredClone(s35), ...over });
const probs = (a) => claimsProblems(a, a.references || []);
const refused = (a, re, what) => ok(probs(a).some((p) => re.test(p)), what);

// The record as pinned.
ok(Array.isArray(s35.claims) && s35.claims.length === 7 && s35.evidence.length === 1, 's35 at the pin has 7 claims and 1 evidence entry');
ok(probs(s35).length === 0, `s35's claims and evidence pass (${probs(s35).join('; ') || 'no problems'})`);
ok(ROLES.join() === 'fact,figure,scenario,opinion', 'four roles across the site: fact, figure, scenario, opinion');
ok(claimsProblems({ body: 'x' }).length === 0, 'a story without claims has no claim problems');

// Word for word, in order, covering every sentence.
const cl = (f) => { const a = copy(); f(a.claims, a); return a; };
refused(cl((c) => { c[2].text = c[2].text.replace('enabled', 'switched on'); }), /word for word/, 'a claim that changes a word is refused');
refused(cl((c) => { [c[0], c[1]] = [c[1], c[0]]; }), /word for word/, 'claims out of order are refused');
refused(cl((c) => { c.pop(); }), /word for word/, 'a sentence of the body with no claim is refused');
refused(cl((c) => { c.push({ id: 'c8', text: 'An extra sentence.', role: 'opinion' }); }), /word for word/, 'a claim beyond the body is refused');
refused(cl((c) => { c[0].text = `${c[0].text} ${c[1].text}`; c.splice(1, 1); }), /more than one sentence/, 'two sentences in one claim are refused');
refused(cl((c) => { c[0].text = c[0].text.replace(/\.$/, ''); }), /does not end a sentence/, 'a claim that stops mid-sentence is refused');
refused(cl((c) => { c[0].text = ` ${c[0].text}`; }), /trimmed line/, 'a claim with stray spaces is refused');
{ const a = copy({ body: `${s35.body.split('. According')[0]}.\n\nAccording${s35.body.split('. According')[1]}` }); ok(probs(a).length === 0 && claimParagraphs(a.body, a.claims).length === 2, 'a paragraph break between two claims passes, and splits the claims into two paragraphs'); }
{ const a = copy({ body: s35.body.replace('advisory on 18', 'advisory\n\non 18') }); refused(a, /word for word/, 'a paragraph break inside a claim is refused'); }

// Roles and evidence ids.
refused(cl((c) => { c[0].role = 'claim'; }), /role "claim" is not fact, figure, scenario or opinion/, 'an unknown role is refused');
refused(cl((c) => { delete c[0].evidence; }), /a fact needs at least one evidence id/, 'a fact with no evidence is refused');
refused(cl((c) => { c[3].evidence = []; }), /a figure needs at least one evidence id/, 'a figure with an empty evidence list is refused');
refused(cl((c) => { c[0].evidence = ['e9']; }), /evidence e9 is not in the story's evidence/, 'an evidence id the story does not have is refused');
refused(cl((c) => { c[0].evidence = ['e1', 'e1']; }), /listed twice/, 'an evidence id listed twice on one claim is refused');
refused(cl((c) => { c[0].id = 'c2'; }), /id appears twice/, 'a claim id used twice is refused');
refused(cl((c) => { c[0].source = 'x'; }), /fields the site does not know: source/, 'a claim with another field is refused');
ok(probs(cl((c) => { c[6].role = 'scenario'; delete c[6].evidence; })).length === 0, 'a scenario with no evidence passes');
ok(probs(cl((c) => { c[6].role = 'opinion'; })).length === 0, 'an opinion may still cite evidence');
refused(copy({ claims: undefined, evidence: s35.evidence }), /evidence without claims/, 'evidence without claims is refused');
refused(copy({ claims: [] }), /not a non-empty list/, 'an empty claims list is refused');

// Each evidence entry against its reference.
const ev = (f) => { const a = copy(); f(a.evidence[0], a); return a; };
refused(ev((e) => { e.url = 'https://cert.europa.eu/publications/security-advisories/2026-023/'; }), /url is not references\[0\]\.url/, 'evidence.url other than references[ref].url is refused');
refused(ev((e) => { e.read_at = '2026-12-14T09:21:43Z'; }), /read_at's date 2026-12-14 is not references\[0\]\.date_read 2026-12-15/, "read_at's date other than its reference's date_read is refused");
refused(ev((e) => { e.read_at = '2026-12-15 09:21'; }), /read_at is not a UTC time/, 'a read_at that is not a UTC time is refused');
refused(ev((e) => { e.ref = 5; }), /ref 5 is not one of the story's linked references/, 'a ref outside the references is refused');
refused(ev((e) => { e.ref = '0'; }), /ref "0" is not one/, 'a ref that is not an index is refused');
refused(ev((e) => { e.record = '2e343bf and the CERT-EU page'; }), /record is not a single commit or record token/, 'a record that is not one token is refused');
refused(ev((e) => { e.record = 'see the record'; }), /record is not a single/, 'a record given as words is refused');
ok(RECORD.test('2e343bf') && RECORD.test('PrompTugal__Agent__Editor/2e343bf') && !RECORD.test('session_01abc'), 'record: a commit or record id, optionally after a repository name');
refused(ev((e) => { e.status = 404; }), /status is 404, not 200/, 'a status other than 200 is refused');
refused(ev((e) => { e.status = '200'; }), /status is "200", not 200/, 'a status given as text is refused');
refused(ev((e) => { e.agent = 'Dinis Cruz'; }), /agent is not a role id/, "an agent given as a person's name is refused");
refused(ev((e) => { e.agent = 'cl-6.editor@PrompTugal.dinis'; }), /agent is not a role id/, 'an agent given as an address is refused');
ok(AGENT.test('cl-6.editor') && AGENT.test('cl-6.website.dev') && !AGENT.test('dinis-cruz') && !AGENT.test('Editor'), 'agent: a role id such as cl-6.editor');
refused(ev((e) => { e.sha256 = e.sha256.toUpperCase(); }), /sha256 is not 64 lower-case hex/, 'an upper-case sha256 is refused');
refused(ev((e) => { e.sha256 = e.sha256.slice(1); }), /sha256 is not 64 lower-case hex/, 'a 63-character sha256 is refused');
refused(ev((e) => { e.page_copy = 'x'; }), /fields the site does not know: page_copy/, 'an evidence entry with another field is refused');
refused(ev((e, a) => { a.evidence.push({ ...e, id: 'e2' }); }), /evidence e2 is cited by no claim/, 'an evidence entry no claim cites is refused');
refused(ev((e, a) => { a.evidence.push({ ...e }); }), /evidence e1: id appears twice/, 'an evidence id used twice is refused');

// No vault paths or keys.
const vault = (bad) => { const a = copy(); const t = a.claims[6].text; a.claims[6].text = t.replace(/\.$/, ` (${bad}).`); a.body = a.body.replace(t, a.claims[6].text); return a; };
refused(vault('see /home/user/vault/keys'), /vault path, key or token/, 'a local or vault path in a claim is refused');
refused(vault('vault/cl-6/signing.pem'), /vault path, key or token/, 'a vault key file in a claim is refused');
refused(vault('ghp_abcdefghijklmnop'), /vault path, key or token/, 'a token in a claim is refused');
refused(ev((e) => { e.url = `${e.url}?token=abc`; }), /vault path, key or token/, 'a token in an evidence url is refused');
ok(probs(vault('passwords were not exposed, it said')).length === 0, 'the plain word "passwords" in a claim is not a key');

// The build: checkStories runs the same rules on the mapped story.
const mapped = (a) => fromArticles({ articles: [{ ...a, publish: true }] }).stories[0];
const build = (a) => { try { checkStories({ stories: [mapped(a)] }, null); return []; } catch (e) { return String(e.message).split('\n'); } };
ok(!build(s35).some((e) => /claim|evidence/.test(e)), 'the build passes s35 (no claim or evidence error)');
ok(build(ev((e) => { e.status = 403; })).some((e) => /ready story s35: evidence e1: status is 403/.test(e)), 'the build refuses a bad evidence entry');
ok(build(cl((c) => { c.pop(); })).some((e) => /ready story s35: claims do not match the body/.test(e)), 'the build refuses claims that do not cover the body');

// The page as built.
const page = readFileSync(join(root, 'dist', 'stories', 's35', 'index.html'), 'utf8');
ok(claimsPageProblems(s35, page).length === 0, `the built s35 page passes the gate's claim check (${claimsPageProblems(s35, page).join('; ') || 'no problems'})`);
ok((page.match(/<sup class="cm">/g) || []).length === 7 && page.includes('[7]</a></sup></p>'), 's35 shows seven markers, the last after the last sentence');
ok(!/<script/i.test((/<section class="evidence"[\s\S]*?<\/section>/.exec(page) || [''])[0]), 'the evidence section and its graph carry no script');
const pp = (t, a = s35) => claimsPageProblems(a, t);
const tamper = (from, to, re, what) => { ok(page.includes(from), `(fixture) the page holds ${JSON.stringify(from.slice(0, 40))}`); ok(pp(page.replace(from, to)).some((p) => re.test(p)), what); };
tamper('<sup class="cm">&#8288;<a href="#ev-3" id="cm-3">[3]</a></sup>', '', /6 claim markers for 7|lacks its marker \[3\]/, 'a fact without its marker is refused');
tamper('[2]</a>', '[3]</a>', /not numbered 2/, 'a renumbered marker is refused');
tamper('five vulnerabilities', 'six vulnerabilities', /not the record's body word for word/, 'a changed word in the body is refused');
tamper('<desc id=', '<script>x()</script><desc id=', /script, link, handler/, 'a script in the graph is refused');
tamper('<text x="42" y="139">This story</text>', '<a href="https://example.org/"><text>x</text></a>', /script, link, handler/, 'a link in the graph is refused');
tamper('sha256 <code>e148e782', 'sha256 <code>f148e782', /does not show its reference, read time, agent, status, sha256 and record/, "an evidence entry that does not show the record's sha256 is refused");
tamper('<li id="ev-4">', '<li id="ev-x">', /no evidence list item for marker \[4\]/, 'a missing evidence list item is refused');
tamper('<span class="role">Figure</span>', '<span class="role">Fact</span>', /evidence item \[4\] is not claim c4 with its role/, 'a list item with the wrong role is refused');
tamper('<figure class="cgraph">', '<figure class="cgraph-gone">', /no labelled inline SVG graph/, 'a page without the graph is refused');
tamper('<ul class="chain">', '<ul class="gone">', /plain list does not give evidence e1/, 'a graph without its plain list is refused');

// Scenario and opinion: no marker; a marker on one is refused.
{
  const a = cl((c) => { c[6].role = 'scenario'; delete c[6].evidence; });
  const s = { ...mapped(a), claims: a.claims, evidence: a.evidence };
  const pg = `<div class="body">\n${claimsBody(s)}\n</div>\n<section class="references"><a href="${a.references[0].url}">x</a></section>\n${claimsEvidence(s)}`;
  ok(claimsPageProblems(a, pg).length === 0 && (pg.match(/<sup class="cm">/g) || []).length === 6, `a scenario renders without a marker and passes (${claimsPageProblems(a, pg).join('; ') || 'no problems'})`);
  ok(!pg.includes('<li id="ev-7">') && pg.includes('[6]</a></sup> This report'), 'the numbers count facts and figures only, and skip the scenario');
  const marked = pg.replace('later update.</p>', 'later update.<sup class="cm">&#8288;<a href="#ev-7" id="cm-7">[7]</a></sup></p>');
  ok(claimsPageProblems(a, marked).some((p) => /is a scenario and carries a marker|7 claim markers for 6/.test(p)), 'a marker on a scenario is refused');
}

// A story without claims renders exactly as before: no marker, list or graph, and the gate refuses any it carries.
{
  const plain = doc.articles.find((a) => a.publish === true && !a.claims);
  const html = readFileSync(join(root, 'dist', 'stories', plain.id, 'index.html'), 'utf8');
  ok(!/class="cm"|class="evidence"|class="cgraph"/.test(html) && html.includes('<div class="body">\n<p>'), `a story without claims (${plain.id}) has no marker, evidence list or graph`);
  ok(claimsPageProblems(plain, html).length === 0, 'and passes the page check');
  ok(claimsPageProblems(plain, html.replace('</p>', '<sup class="cm">&#8288;<a href="#ev-1" id="cm-1">[1]</a></sup></p>')).some((p) => /on a story without claims/.test(p)), 'a marker on a story without claims is refused');
}

console.log(failed ? `\n${failed} FAILED` : '\nall claims self-tests passed');
process.exit(failed ? 1 : 0);
