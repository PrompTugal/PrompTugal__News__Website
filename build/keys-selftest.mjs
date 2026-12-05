// Self-test for build/keys.mjs on the four public fixture entries cl-6.website gave cl-6.abp (5 Dec 16:25Z): this
// repository's three site/keys files at 59194ce, and PrompTugal__Agent__Dev b10948c site/keys/cl-6.dev.json. It reads
// them with git from GitHub (public repositories only), runs every check, then breaks copies of them on purpose and
// expects each break to be refused. Run by hand: node build/keys-selftest.mjs. It writes nothing outside .cache/.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { readEntry, checkList, keyList, verifyHome, fetchHome, signedBy, SESSIONISH } from './keys.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(root, '.cache');
const FIXTURES = [
  { repo: 'PrompTugal/PrompTugal__News__Website', commit: '59194ce377869d15437f14e5c998016307480e5a', paths: ['site/keys/cl-6.website.json', 'site/keys/cl-6.website.dev.json', 'site/keys/cl-6.website.designer.json'] },
  { repo: 'PrompTugal/PrompTugal__Agent__Dev', commit: 'b10948c6232901b8bfb065e0e96a4155933fac03', paths: ['site/keys/cl-6.dev.json'] },
];
// The homes as the roster gives them (Site__Agent__Maestro__Claude__6 446ef5b, keys-roster-2026-12-05.json), used
// here as test data only: nothing is pinned from the roster until P88 is applied.
const HOMES = new Map([
  ['cl-6.website@PrompTugal.dinis', 'PrompTugal/PrompTugal__News__Website'],
  ['cl-6.website.dev@PrompTugal.dinis', 'PrompTugal/PrompTugal__News__Website'],
  ['cl-6.website.designer@PrompTugal.dinis', 'PrompTugal/PrompTugal__News__Website'],
  ['cl-6.dev@PrompTugal.dinis', 'PrompTugal/PrompTugal__Agent__Dev'],
]);

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };

const entries = [], texts = new Map();
for (const h of FIXTURES) {
  const dir = fetchHome(h.repo, [h.commit], { cacheDir });
  const files = h.paths.map((path) => {
    const text = execFileSync('git', ['-C', dir, 'show', `${h.commit}:${path}`], { encoding: 'utf8' });
    texts.set(path, text);
    const { entry, problems } = readEntry(path, text);
    ok(!problems.length, `${h.repo.split('/')[1]} ${path}: reads clean${problems.length ? ` (${problems.join('; ')})` : ''}`);
    entries.push({ ...entry, repo: h.repo, commit: h.commit });
    return { path, sha256: createHash('sha256').update(text, 'utf8').digest('hex') };
  });
  const hp = verifyHome({ repo: h.repo, commit: h.commit, files, cacheDir });
  ok(!hp.length, `${h.repo.split('/')[1]} ${h.commit.slice(0, 7)}: signed by a key active at its parent; files as pinned${hp.length ? ` (${hp.join('; ')})` : ''}`);
}
const lp = checkList(entries, { homes: HOMES });
ok(!lp.length, `the list: one active key per agent, each at its roster home${lp.length ? ` (${lp.join('; ')})` : ''}`);
const list = keyList(entries);
const json = JSON.stringify({ keys: list }, null, 2);
ok(list.length === 4 && list.every((k) => k.status === 'active'), 'four entries, all active');
ok(!SESSIONISH.test(json), 'no session id, trigger id or claude.ai/code link in the served JSON');
ok(!/superseded\/[^"]*\.json/.test(json) && !/site\/keys\/[a-z0-9.-]+\.json/.test(json), 'no key file name in the served JSON');
ok(list.find((k) => k.agent === 'cl-6.dev@PrompTugal.dinis').label === undefined, "cl-6.dev's label names a session, so it is dropped");
ok(typeof list.find((k) => k.agent === 'cl-6.dev@PrompTugal.dinis').role === 'string', "cl-6.dev's role carries no session id, so it stays (JSON only)");
for (const k of list) ok(/^sha256:[0-9a-f]{16}$/.test(k.signing_fingerprint) && /^SHA256:[A-Za-z0-9+/]{43}$/.test(k.ssh_fingerprint), `${k.agent}: ${k.signing_fingerprint} ${k.ssh_fingerprint}`);

// Breaks, each of which must be refused.
const dev = JSON.parse(texts.get('site/keys/cl-6.dev.json'));
const web = JSON.parse(texts.get('site/keys/cl-6.website.json'));
const refused = (what, path, obj) => { const { problems } = readEntry(path, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1)); ok(problems.length > 0, `refused: ${what}${problems.length ? ` (${problems[0]})` : ''}`); };
refused('a wrong stated fingerprint', 'site/keys/cl-6.website.json', { ...web, signing: { ...web.signing, fingerprint: '0000000000000000' } });
refused("another agent's ssh line", 'site/keys/cl-6.website.json', { ...web, ssh: dev.ssh });
refused('signing_fingerprint differing from the bundle', 'site/keys/cl-6.dev.json', { ...dev, signing_fingerprint: 'sha256:0000000000000000' });
refused('a field named private_key', 'site/keys/cl-6.website.json', { ...web, private_key: 'x' });
refused('a private key anywhere', 'site/keys/cl-6.website.json', { ...web, created: '-----BEGIN PRIVATE KEY-----' });
refused('an unknown field', 'site/keys/cl-6.dev.json', { ...dev, phone_home: 'x' });
refused('an e-mail address', 'site/keys/cl-6.dev.json', { ...dev, role: 'write to someone@example.org' });
refused('the agent not matching the file name', 'site/keys/cl-6.dev.json', { ...dev, agent: 'cl-6.other@PrompTugal.dinis' });
refused('a superseded file at the old path', 'site/keys/cl-6.dev.superseded-eccc8a811c5abad4.json', { ...dev, status: 'superseded' });
refused('a superseded entry without superseded_in', 'site/keys/superseded/cl-6.dev.session_016CrbJHxpvZRpKHas8kKzqg.json', { ...dev, status: 'superseded', superseded_at: '2026-12-05T16:00Z' });
refused('a superseded entry outside superseded/', 'site/keys/cl-6.dev.json', { ...dev, status: 'superseded', superseded_in: 'b10948c6232901b8bfb065e0e96a4155933fac03', superseded_at: '2026-12-05T16:19Z' });
refused('an active entry under superseded/', 'site/keys/superseded/cl-6.dev.session_016CrbJHxpvZRpKHas8kKzqg.json', dev);
refused('an unknown status', 'site/keys/cl-6.dev.json', { ...dev, status: 'retired' });
const two = checkList([...entries, { ...entries[3], path: 'site/keys/cl-6.dev.json' }], {});
ok(two.some((p) => /more than one active key/.test(p)), 'refused: two active keys for one agent');
ok(checkList(entries, { homes: new Map([...HOMES, ['cl-6.dev@PrompTugal.dinis', 'PrompTugal/Elsewhere']]) }).some((p) => /roster lists/.test(p)), 'refused: a home the roster does not list');
// A file the pin drops, and the signature rule on a real commit, checked against the real history.
const h = FIXTURES[0];
const bad = verifyHome({ repo: h.repo, commit: h.commit, files: [{ path: 'site/keys/cl-6.gone.json' }], cacheDir });
ok(bad.some((p) => /pin drops/.test(p)), 'refused: a key file missing from the pinned commit');
const signedOk = verifyHome({ repo: h.repo, commit: '318be79f6962ad91b806e07ebf301739bc29c849', files: [], prev: null, cacheDir });
ok(signedOk.length === 0, '318be79 (cl-6.website, signed by its own key at the parent) passes the signature check');

const webDir = fetchHome(h.repo, [h.commit], { cacheDir });
ok(signedBy(webDir, h.commit, [entries.find((e) => e.agent === 'cl-6.website.dev@PrompTugal.dinis')]) === true, "59194ce verifies against cl-6.website.dev's key");
ok(signedBy(webDir, h.commit, [entries.find((e) => e.agent === 'cl-6.website@PrompTugal.dinis')]) === null, "59194ce does not verify against another agent's key");

// Supersession history (findings 2 and 3) on a throwaway local home: unsigned commits, so only the history
// messages are looked at here; the signature rule is tested above on the real homes.
const L = 'test/Local-home', ld = join(cacheDir, 'homes', L.replace('/', '__'));
rmSync(ld, { recursive: true, force: true }); mkdirSync(ld, { recursive: true });
const wt = join(cacheDir, 'keys-selftest-wt'); rmSync(wt, { recursive: true, force: true }); mkdirSync(join(wt, 'site', 'keys', 'superseded'), { recursive: true });
const g = (...a) => execFileSync('git', ['-C', wt, '-c', 'user.name=selftest', '-c', 'user.email=selftest@PrompTugal.dinis', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8', env: { ...process.env, GIT_COMMITTER_DATE: '2026-12-05T16:00:00Z', GIT_AUTHOR_DATE: '2026-12-05T16:00:00Z' } }).trim();
g('init', '-q');
const put = (path, obj) => writeFileSync(join(wt, path), JSON.stringify(obj, null, 1));
put('site/keys/cl-6.dev.json', dev); g('add', '-A'); g('commit', '-q', '-m', 'first');
const c1 = g('rev-parse', 'HEAD');
const supPath = 'site/keys/superseded/cl-6.dev.session_016CrbJHxpvZRpKHas8kKzqg.json';
put('site/keys/cl-6.dev.json', { ...dev, added: '2026-12-05T16:00Z' }); put(supPath, { ...dev, status: 'superseded' }); g('add', '-A'); g('commit', '-q', '-m', 'swap');
const c2 = g('rev-parse', 'HEAD');
put(supPath, { ...dev, status: 'superseded', superseded_in: c2, superseded_at: '2026-12-05T16:00Z' }); g('add', '-A'); g('commit', '-q', '-m', 'fields');
const c3 = g('rev-parse', 'HEAD');
put(supPath, { ...dev, status: 'superseded', superseded_in: c2, superseded_at: '2026-12-05T17:00Z' }); g('add', '-A'); g('commit', '-q', '-m', 'wrong time');
const c4 = g('rev-parse', 'HEAD');
put(supPath, { ...dev, status: 'superseded', superseded_in: c4, superseded_at: '2026-12-05T16:00Z' }); g('add', '-A'); g('commit', '-q', '-m', 'superseded_in names a commit that only touched superseded/');
const c5 = g('rev-parse', 'HEAD');
put(supPath, dev); g('add', '-A'); g('commit', '-q', '-m', 'back to active');
const c6 = g('rev-parse', 'HEAD');
execFileSync('git', ['init', '-q', '--bare', ld]); execFileSync('git', ['-C', ld, 'fetch', '-q', wt, 'HEAD']);
const hist = (commit, prev) => verifyHome({ repo: L, commit, prev, files: [{ path: supPath }], cacheDir }).filter((p) => !/not signed by a key active/.test(p));
ok(hist(c3).length === 0, 'a superseded entry whose superseded_in and superseded_at match the history passes');
ok(hist(c4).some((p) => /superseded_at .* is not the committer time/.test(p)), 'refused: superseded_at not the swap commit time');
ok(hist(c5).some((p) => /does not touch site\/keys\/cl-6.dev.json/.test(p)), 'refused: superseded_in that did not touch the key file');
ok(hist(c6, c3).some((p) => /back to active/.test(p)), 'refused: a status going back to active across a pin move');
ok(hist(c3, c1).some((p) => /not signed by the agent.s outgoing key/.test(p)), 'refused: a status change not signed by the outgoing key');
rmSync(wt, { recursive: true, force: true }); rmSync(ld, { recursive: true, force: true });

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
