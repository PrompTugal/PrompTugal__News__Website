// Self-test for bylines, the analysis and report kinds, re-run dates and author pages (Editor, 12 Dec 09:24Z), with
// local fixtures only. Run by hand: node build/authors-selftest.mjs.
import { authorProblems, authorPieces } from './authors.mjs';
import { bylineHtml, bylineNames, authorPage, whereLabel, whoWrites, editorSlot } from './render.mjs';
import { checkStories, AUTHOR_ID, editorSignOff } from './content.mjs';

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };

const dinis = { author_id: 'dinis-cruz', name: 'Dinis Cruz', role: 'UK correspondent', path: '/authors/dinis-cruz/', description: 'Dinis Cruz edits PrompTugal.news and writes for it from the UK.' };
ok(authorProblems([dinis]).length === 0, 'the Editor\'s authors.json entry passes');
ok(authorProblems([{ ...dinis, photo: 'x.jpg' }]).some((p) => /a field other than/.test(p)), 'an author entry with any other field (a photo) is refused');
ok(authorProblems([{ ...dinis, description: 'Write to dinis@example.org.' }]).some((p) => /description/.test(p)), 'a description with an address is refused');
ok(authorProblems([{ ...dinis, path: '/people/dinis/' }]).some((p) => /path is not/.test(p)), 'a path other than /authors/<id>/ is refused');
ok(authorProblems([dinis, dinis]).some((p) => /twice/.test(p)), 'a repeated author_id is refused');
ok(AUTHOR_ID.test('dinis-cruz') && !AUTHOR_ID.test('Dinis') && !AUTHOR_ID.test('dinis--cruz') && !AUTHOR_ID.test('-dinis'), 'author_id: lower-case words joined by single hyphens');

// The byline line, word for word.
ok(bylineHtml([{ name: 'Dinis Cruz', role: 'UK correspondent', author_id: 'dinis-cruz' }], '../../') === '<p class="by">By <a href="../../authors/dinis-cruz/">Dinis Cruz</a>, UK correspondent</p>', 'one author: "By Dinis Cruz, UK correspondent", linked');
ok(bylineHtml([{ name: 'A', author_id: 'a' }], '') === '<p class="by">By <a href="authors/a/">A</a></p>', 'no role: "By <name>"');
ok(bylineHtml([{ name: 'A', role: 'r', author_id: 'a' }, { name: 'B', role: 'r', author_id: 'b' }], '') === '<p class="by">By <a href="authors/a/">A</a> and <a href="authors/b/">B</a></p>', 'two authors: "By A and B", roles left out');
ok(bylineNames([{ name: 'A' }, { name: 'B' }, { name: 'C' }]) === 'A, B and C', 'three names: "A, B and C"');
ok(bylineHtml([{ name: 'A <b>', author_id: 'a' }], '').includes('A &lt;b&gt;'), 'a name is escaped');

// Kickers.
const base = { id: 's90', headline: 'h', body: 'b', region: 'National', regions: ['National'], town: 'national', date: '2026-11-17' };
ok(whereLabel({ ...base, kind: 'analysis', byline: [{ name: 'Dinis Cruz', author_id: 'dinis-cruz' }] }) === 'Analysis · Dinis Cruz', 'analysis kicker: "Analysis · Dinis Cruz"');
ok(whereLabel({ ...base, kind: 'report' }) === 'Report', 'report kicker: "Report"');

// The contract.
const story = (over) => ({ ...base, status: 'ready', published_by_us: '2026-12-12', sources: [{ name: 'ECB', url: 'https://www.ecb.europa.eu/x', date: '2026-11-16', date_kind: 'feed_pubdate', date_read: '2026-12-12', rights: 'A', use: 'facts_only' }], keys: { places: [] }, ...over });
const errs = (s) => { try { return checkStories({ stories: [s] }, null).errors || []; } catch (e) { return String(e.message).split('\n'); } };
const has = (s, re) => errs(s).some((e) => re.test(e));
ok(!has(story({ kind: 'analysis', byline: [{ name: 'Dinis Cruz', role: 'UK correspondent', author_id: 'dinis-cruz' }] }), /kind|byline/), 'analysis with a byline passes the contract');
ok(has(story({ kind: 'analysis' }), /an analysis piece needs a byline/), 'analysis without a byline is refused');
ok(has(story({ kind: 'column' }), /kind column is not/), 'an unknown kind is refused');
ok(has(story({ byline: [] }), /byline is a list of one or more/), 'an empty byline is refused');
ok(has(story({ byline: [{ name: 'Dinis Cruz', author_id: 'Dinis Cruz' }] }), /byline entry/), 'a byline with a bad author_id is refused');
ok(has(story({ byline: [{ name: 'Dinis', author_id: 'dinis', email: 'x' }] }), /byline entry/), 'a byline entry with another field is refused');
ok(has(story({ first_published: '2026-12-13' }), /first_published needs a published_by_us after it/), 'first_published after published_by_us is refused');
ok(!has(story({ first_published: '2026-11-17' }), /first_published/), 'a re-run (first published before ours) passes');

// Steps "written" and "signed", date_kind "published", references not online (Editor, 12 Dec 09:28Z).
const steps = (extra) => ({ level: 3, steps: [{ step: 'edited', by: 'editor agent', kind: 'agent', at: '2026-12-12', ref: '86abffc' }, { step: 'security', by: 'security agent', kind: 'agent', at: '2026-12-12', ref: '5d5e184' }, ...extra] });
const signedStep = { step: 'signed', by: 'Dinis Cruz', kind: 'person', at: '2026-12-12', ref: '29c9a00' };
const writtenStep = { step: 'written', by: 'Dinis Cruz', kind: 'person', at: '2026-11-17', ref: 'PrompTugal__News__Website__WebSumit-Edition/1265b48' };
ok(!has(story({ verification: steps([writtenStep, signedStep]) }), /verification/), 'level 3 with a person\'s signed step passes; a repo/commit ref with a slash is kept');
ok(has(story({ verification: steps([writtenStep]) }), /level 3 does not match its steps/), 'a written step alone does not make level 3');
ok(has(story({ verification: steps([{ ...signedStep, kind: 'agent' }]) }), /well-formed steps/), 'signed by an agent is refused');
ok(has(story({ verification: steps([{ ...writtenStep, kind: 'agent' }, signedStep]) }), /well-formed steps/), 'written by an agent is refused');
ok(has(story({ verification: steps([{ ...signedStep, ref: 'Dinis' }]) }), /well-formed steps/) && has(story({ verification: steps([{ ...signedStep, ref: 'records:s37-sign-off' }]) }), /well-formed steps/), 'a signed step whose ref is not a repository record (a name, a free token) is refused in the contract');
ok(!has(story({ verification: steps([{ ...signedStep, ref: 'Agent__Rights/74dc65b' }]) }), /verification/), 'a signed step with a repository/commit ref passes the contract');
const offline = { name: 'Photographs', url: null, date: '2026-11-17', date_kind: 'published', date_read: '2026-12-12', rights: 'A', use: 'credited' };
ok(!has(story({ sources: [...story({}).sources, { ...offline, note: 'Card details not shown' }] }), /no url and no plain note|date_kind/), 'a reference not online passes with a note; date_kind "published" is known');
ok(has(story({ sources: [...story({}).sources, offline] }), /has no url and no plain note/), 'a reference with no url and no note is refused');
// "Who writes here" on /about/.
ok(whoWrites([dinis], '../') === '<section class="who"><h2 class="sec" id="writers">Who writes here</h2>\n<ul><li><a href="../authors/dinis-cruz/">Dinis Cruz</a>, UK correspondent</li></ul>\n<p>Other pieces are written by our AI agents from the sources each one names.</p>\n<p lang="pt-PT">As outras peças são escritas pelos nossos agentes de IA, a partir das fontes que cada uma indica.</p></section>', '/about/: "Who writes here", "Dinis Cruz, UK correspondent" linked, and the Editor\'s line on other pieces, in English and Portuguese');
ok(whoWrites([], '../') === '', '/about/: no section when no author has a page');

// "From the editor" (Editor cc4f0b0; cl-6.security 09:30Z): a published piece bylined dinis-cruz with a person's signed
// step by Dinis Cruz whose ref is a record token qualifies; anything less does not.
const edRec = (over) => ({ publish: true, byline: [{ name: 'Dinis Cruz', role: 'UK correspondent', author_id: 'dinis-cruz' }], verification: steps([writtenStep, signedStep]), ...over });
ok(editorSignOff(edRec({})) && editorSignOff(edRec({})).ref === '29c9a00', 'the slot: s37\'s shape qualifies, its sign-off ref 29c9a00');
ok(!editorSignOff(edRec({ publish: false })), 'the slot: an unpublished piece does not qualify');
ok(!editorSignOff(edRec({ byline: [{ name: 'Someone', author_id: 'someone' }] })), 'the slot: a piece not bylined dinis-cruz does not qualify');
ok(!editorSignOff(edRec({ verification: steps([writtenStep]) })), 'the slot: a piece without a signed step does not qualify');
ok(!editorSignOff(edRec({ verification: steps([{ ...signedStep, ref: 'Dinis Cruz' }]) })) && !editorSignOff(edRec({ verification: steps([{ ...signedStep, ref: '' }]) })), 'the slot: a sign-off ref that is a name or empty does not qualify');
ok(!editorSignOff(edRec({ verification: steps([{ ...signedStep, by: 'Someone Else' }]) })), 'the slot: a sign-off by anyone but Dinis Cruz does not qualify');
ok(editorSignOff(edRec({ verification: steps([{ ...signedStep, ref: 'Agent__Rights/74dc65b' }]) })), 'the slot: a repository/commit sign-off ref qualifies');
const slot = editorSlot({ ...story({ id: 's37', kind: 'analysis', standfirst: 'sf', first_published: '2026-11-17' }), byline: edRec({}).byline }, signedStep);
ok(slot.startsWith('<section class="fromed" aria-labelledby="fe-h"><h2 class="sec" id="fe-h">From the editor</h2>') && slot.includes('<p class="meta kick">Analysis · Dinis Cruz</p>') && slot.includes('<p class="by">By <a href="authors/dinis-cruz/">Dinis Cruz</a>, UK correspondent</p>') && slot.includes('First published <time datetime="2026-11-17">17 November 2026</time> · Re-run <time datetime="2026-12-12">12 December 2026</time>') && slot.endsWith('<p class="meta ver">Signed off by Dinis Cruz</p></article></section>'), 'the slot card: heading, kicker, byline, date line and "Signed off by Dinis Cruz", in the Editor\'s order');

// An author's pieces: published bylined stories only, newest first; none means no page.
const r = [story({ id: 's1', byline: [{ name: 'Dinis Cruz', author_id: 'dinis-cruz' }], published_by_us: '2026-12-01' }), story({ id: 's2', byline: [{ name: 'Dinis Cruz', author_id: 'dinis-cruz' }], published_by_us: '2026-12-12' }), story({ id: 's3' })];
ok(authorPieces('dinis-cruz', r).map((x) => x.id).join() === 's2,s1', 'pieces: the author\'s, newest first');
ok(authorPieces('someone-else', r).length === 0, 'an author with no published piece has no pieces (and so no page)');
const pg = authorPage(dinis, authorPieces('dinis-cruz', r));
ok(pg.startsWith('<article class="prose author"><h1>Dinis Cruz</h1>\n<p class="meta">UK correspondent</p>\n<p>Dinis Cruz edits PrompTugal.news and writes for it from the UK.</p>\n<h2 class="sec" id="pieces">Pieces by Dinis Cruz</h2>'), 'the author page: name, role, the record\'s line, "Pieces by Dinis Cruz"');
ok((pg.match(/<li>/g) || []).length === 2 && !/<img|mailto:|tel:/.test(pg), 'the author page lists the pieces and nothing else');

console.log(failed ? `authors-selftest: ${failed} failed` : 'authors-selftest: all passed');
process.exit(failed ? 1 : 0);
