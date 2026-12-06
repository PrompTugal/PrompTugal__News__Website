// Self-test for build/keys.mjs on the four public fixture entries cl-6.website gave cl-6.abp (5 Dec 16:25Z): this
// repository's three site/keys files at 59194ce, and PrompTugal__Agent__Dev b10948c site/keys/cl-6.dev.json. It reads
// them with git from GitHub (public repositories only), runs every check, then breaks copies of them on purpose and
// expects each break to be refused. Run by hand: node build/keys-selftest.mjs. It writes nothing outside .cache/.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { readEntry, checkList, keyList, verifyHome, fetchHome, signedBy, derFp, sshFp, checkLockMove, lockHistoryProblems, SESSIONISH } from './keys.mjs';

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
  const hp = verifyHome({ repo: h.repo, commit: h.commit, anchor: h.commit, files, cacheDir });
  ok(!hp.length, `${h.repo.split('/')[1]} ${h.commit.slice(0, 7)} (anchored at itself): signed by a key active at its parent; files as pinned${hp.length ? ` (${hp.join('; ')})` : ''}`);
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
const h0 = FIXTURES[0];
const dev = JSON.parse(texts.get('site/keys/cl-6.dev.json'));
const web = JSON.parse(texts.get('site/keys/cl-6.website.json'));
const refused = (what, path, obj) => { const { problems } = readEntry(path, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1)); ok(problems.length > 0, `refused: ${what}${problems.length ? ` (${problems[0]})` : ''}`); };
refused('a wrong stated fingerprint', 'site/keys/cl-6.website.json', { ...web, signing: { ...web.signing, fingerprint: '0000000000000000' } });
refused("another agent's ssh line", 'site/keys/cl-6.website.json', { ...web, ssh: dev.ssh });
refused('signing_fingerprint differing from the bundle', 'site/keys/cl-6.dev.json', { ...dev, signing_fingerprint: 'sha256:0000000000000000' });
refused('a field named private_key', 'site/keys/cl-6.website.json', { ...web, private_key: 'x' });
refused('a private key anywhere', 'site/keys/cl-6.website.json', { ...web, created: '-----BEGIN PRIVATE KEY-----' });
// Security c4929c6: unknown fields are dropped, on six conditions.
const passes = (what, path, obj) => { const { entry, problems } = readEntry(path, JSON.stringify(obj, null, 1)); ok(!problems.length && entry, `${what}${problems.length ? ` (${problems.join('; ')})` : ''}`); return entry; };
const dn = passes('a dropped note passes (and is listed as dropped)', 'site/keys/cl-6.website.json', { ...web, note: 'made in a fresh session', how: 'openssl' });
ok(dn && dn.dropped.includes('note') && dn.dropped.includes('how'), 'the dropped fields are recorded as dropped');
passes('a dropped field carrying the entry\'s own fingerprints passes', 'site/keys/cl-6.website.json', { ...web, ssh_fingerprint: sshFp(web.ssh), fingerprint: `sha256:${web.signing.fingerprint}`, ssh_public_key: web.ssh });
refused('a dropped fingerprint field that is not the key (sha256:)', 'site/keys/cl-6.website.json', { ...web, fingerprint: 'sha256:0000000000000000' });
refused('a dropped fingerprint field that is not the key (16 hex)', 'site/keys/cl-6.website.json', { ...web, fingerprint: '0123456789abcdef' });
refused('a dropped OpenSSH fingerprint that is not the key', 'site/keys/cl-6.website.json', { ...web, ssh_sha256: sshFp(dev.ssh) });
refused("a dropped ssh_public_key that is another agent's", 'site/keys/cl-6.website.json', { ...web, ssh_public_key: dev.ssh });
refused("another agent's PEM nested deep in a dropped field", 'site/keys/cl-6.website.json', { ...web, history: [{ old: { pem: dev.bundle.sign } }] });
refused('a phone number in a dropped field', 'site/keys/cl-6.dev.json', { ...dev, phone_home: '+351 912 345 678' });
refused('an e-mail address in a dropped field', 'site/keys/cl-6.dev.json', { ...dev, contact: 'someone@example.org' });
refused('a field named secret in a dropped object', 'site/keys/cl-6.dev.json', { ...dev, extra: { api_secret: 'x' } });
refused('an inline superseded list', 'site/keys/cl-6.dev.json', { ...dev, superseded: [{ ssh: dev.ssh }] });
// R6 (Security, 6 Dec 11:08Z): any armoured block that is not the entry's own PUBLIC KEY fails.
const rsaPub = '-----BEGIN RSA PUBLIC KEY-----\nMIIBCgKCAQEAx\n-----END RSA PUBLIC KEY-----\n';
refused('a BEGIN RSA PUBLIC KEY block in a dropped field', 'site/keys/cl-6.website.json', { ...web, old: rsaPub });
refused('a BEGIN CERTIFICATE block in a dropped field', 'site/keys/cl-6.website.json', { ...web, cert: '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n' });
refused('an SSH2 PUBLIC KEY block in a dropped field', 'site/keys/cl-6.website.json', { ...web, putty: '---- BEGIN SSH2 PUBLIC KEY ----\nAAAAE2VjZHNh\n---- END SSH2 PUBLIC KEY ----\n' });
refused("a second PUBLIC KEY block, another agent's, after the entry's own in one field", 'site/keys/cl-6.website.json', { ...web, both: web.signing.public_key_pem + dev.bundle.sign });
passes("the entry's own PUBLIC KEY repeated in a dropped field passes", 'site/keys/cl-6.website.json', { ...web, copy: web.signing.public_key_pem });
const withSession = passes('a session id in a dropped field reads clean', 'site/keys/cl-6.website.json', { ...web, note: 'made in https://claude.ai/code/session_016CrbJKRU5wqBrm7tk5Rkkd' });
const servedWith = JSON.stringify(keyList([{ ...withSession, repo: h0.repo, commit: h0.commit }]));
ok(!SESSIONISH.test(servedWith) && !servedWith.includes('made in'), 'a session id in a dropped field is never served');
const ours = passes("an ours-shape label is not served (only cl-6.dev's shape carries label and role)", 'site/keys/cl-6.website.json', { ...web, label: 'x', role: 'y' });
ok(ours && !('label' in keyList([{ ...ours, repo: h0.repo, commit: h0.commit }])[0]) && !('role' in keyList([{ ...ours, repo: h0.repo, commit: h0.commit }])[0]), 'label and role from an ours-shape file are dropped, not served');
// Agent ids (condition 6).
passes('<name>@dinis passes', 'site/keys/cl-6.website.json', { ...web, agent: 'cl-6.website@dinis' });
passes('<name>@PrompTugal.dinis passes', 'site/keys/cl-6.website.json', { ...web, agent: 'cl-6.website@PrompTugal.dinis' });
passes('<name>@<ns>.dinis passes', 'site/keys/cl-6.website.json', { ...web, agent: 'cl-6.website@SGit.dinis' });
refused('<name>@<a>.<b>.dinis', 'site/keys/cl-6.website.json', { ...web, agent: 'cl-6.website@a.b.dinis' });
refused('<name>@dinis.com', 'site/keys/cl-6.website.json', { ...web, agent: 'cl-6.website@dinis.com' });
refused('another name at @dinis', 'site/keys/cl-6.website.json', { ...web, agent: 'cl-6.other@dinis' });
refused('no namespace at all', 'site/keys/cl-6.website.json', { ...web, agent: 'cl-6.website' });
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
// The real homes' full key history (S-2026-12-05-b). Both have early key commits that predate these rules, so a full
// walk refuses them, as it should until cl-6.security rules; with the pinned commit as anchor the walk is empty.
const fullWeb = verifyHome({ repo: h.repo, commit: h.commit, files: [], cacheDir });
ok(fullWeb.some((p) => /6afdb69 adds site\/keys\/cl-6.website.dev.json/.test(p)) && fullWeb.some((p) => /c7692e8 modifies site\/keys\/cl-6.website.json without being signed/.test(p)), 'full walk of this repo: 6afdb69 (squad keys added by cl-6.website) and c7692e8 (rotation signed by website.dev) are named for a ruling');
const d = FIXTURES[1];
const fullDev = verifyHome({ repo: d.repo, commit: d.commit, files: [], cacheDir });
ok(!fullDev.some((p) => /98bd8af/.test(p)) && fullDev.some((p) => /017c59f/.test(p)), "full walk of Agent__Dev: 98bd8af's extra bundle.fingerprint is now dropped (it is its own key); 017c59f (the old superseded name) is still named for a ruling");
ok(verifyHome({ repo: h.repo, commit: h.commit, anchor: h.commit, files: [], cacheDir }).length === 0, 'with the pinned commit as anchor, 59194ce passes');
ok(verifyHome({ repo: h.repo, commit: '318be79f6962ad91b806e07ebf301739bc29c849', anchor: '318be79f6962ad91b806e07ebf301739bc29c849', files: [], cacheDir }).length === 0, '318be79 (signed by cl-6.website, active at its parent) passes the pinned-commit check');
ok(verifyHome({ repo: h.repo, commit: h.commit, anchor: 'e4e7f01f11f24b628401ed8da1108c2a6dc6634e', files: [], cacheDir }).some((p) => /anchor .* is not an ancestor/.test(p)), 'refused: an anchor that is not an ancestor of the pin');

const webDir = fetchHome(h.repo, [h.commit], { cacheDir });
ok(signedBy(webDir, h.commit, [entries.find((e) => e.agent === 'cl-6.website.dev@PrompTugal.dinis')]) === true, "59194ce verifies against cl-6.website.dev's key");
ok(signedBy(webDir, h.commit, [entries.find((e) => e.agent === 'cl-6.website@PrompTugal.dinis')]) === null, "59194ce does not verify against another agent's key");

// A throwaway local home, signed with throwaway test keys made here and deleted at the end (never the agents' keys),
// for the history rules: a first publish, a swap, the superseded fields, and the attack in S-2026-12-05-b.
const tmp = join(cacheDir, 'keys-selftest');
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const mk = (n) => {
  const f = join(tmp, n);
  execFileSync('ssh-keygen', ['-q', '-t', 'ecdsa', '-b', '256', '-N', '', '-C', n, '-f', f]);
  const pem = execFileSync('ssh-keygen', ['-e', '-m', 'PKCS8', '-f', `${f}.pub`], { encoding: 'utf8' });
  const ssh = readFileSync(`${f}.pub`, 'utf8').trim().split(' ').slice(0, 2).join(' ');
  return { file: f, entry: (extra = {}) => ({ agent: 'cl-6.test@PrompTugal.dinis', ssh, signing: { alg: 'ECDSA P-256', fingerprint: derFp(pem), public_key_pem: pem, ssh_public_key: ssh }, created: '2026-12-05', ...extra }) };
};
const A = mk('a'), B = mk('b'), E = mk('e');
const wt = join(tmp, 'wt'); mkdirSync(join(wt, 'site', 'keys', 'superseded'), { recursive: true });
let tick = 0;
const g = (key, ...a) => { const when = `2026-12-05T16:${String(tick++).padStart(2, '0')}:00Z`; return execFileSync('git', ['-C', wt, '-c', 'user.name=selftest', '-c', 'user.email=selftest@PrompTugal.dinis', '-c', 'gpg.format=ssh', '-c', 'gpg.ssh.program=ssh-keygen', ...(key ? ['-c', `user.signingkey=${key.file}`, '-c', 'commit.gpgsign=true'] : ['-c', 'commit.gpgsign=false']), ...a], { encoding: 'utf8', env: { ...process.env, GIT_COMMITTER_DATE: when, GIT_AUTHOR_DATE: when } }).trim(); };
const put = (path, obj) => writeFileSync(join(wt, path), typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1));
const commit = (key, msg) => { g(null, 'add', '-A'); g(key, 'commit', '-q', '-m', msg); return g(null, 'rev-parse', 'HEAD'); };
const ACT = 'site/keys/cl-6.test.json', SUP = 'site/keys/superseded/cl-6.test.session_0TestSession01.json';
g(null, 'init', '-q');
put(ACT, A.entry()); const c1 = commit(A, 'first publish, signed by its own key');
put(ACT, B.entry()); put(SUP, A.entry({ status: 'superseded' })); const c2 = commit(A, 'swap to B, signed by the outgoing key A');
const c2at = execFileSync('git', ['-C', wt, 'log', '-1', '--format=%ct', c2], { encoding: 'utf8' }).trim();
const c2iso = new Date(Number(c2at) * 1000).toISOString().slice(0, 16) + 'Z';
put(SUP, A.entry({ status: 'superseded', superseded_in: c2, superseded_at: c2iso })); const c3 = commit(B, 'superseded fields, signed by B');
const L = 'test/Local-home', ld = join(cacheDir, 'homes', L.replace('/', '__'));
const publish = () => { rmSync(ld, { recursive: true, force: true }); execFileSync('git', ['init', '-q', '--bare', ld]); execFileSync('git', ['-C', ld, 'fetch', '-q', wt, 'HEAD']); };
const files = [{ path: ACT }, { path: SUP }];
publish();
ok(verifyHome({ repo: L, commit: c3, files, cacheDir }).length === 0, 'a signed first publish, a swap signed by the outgoing key and the superseded fields signed by the new key pass');
// The attack: X swaps the key in an unsigned commit, status unchanged; Y is signed by the new key, "active at Y's parent".
put(ACT, E.entry()); const X = commit(null, 'X: unsigned, swaps in E, status still active');
put('README.md', 'y\n'); const Y = commit(E, 'Y: signed by E');
publish();
const xy = verifyHome({ repo: L, commit: Y, files: [{ path: ACT }], cacheDir });
ok(xy.some((p) => p.includes(`${X.slice(0, 7)} modifies ${ACT} without being signed by that file's key at the parent`)), 'refused: X/Y, an unsigned key swap with the status unchanged, then a commit signed by the swapped-in key');
ok(verifyHome({ repo: L, commit: Y, prev: c3, files: [{ path: ACT }], cacheDir }).some((p) => p.includes(X.slice(0, 7))), 'refused: X/Y on a pin move from the good pin');
g(null, 'reset', '-q', '--hard', c3);
put(ACT, E.entry()); const X2 = commit(E, 'signed by the incoming key only'); publish();
ok(verifyHome({ repo: L, commit: X2, files: [{ path: ACT }], cacheDir }).some((p) => /without being signed by that file's key at the parent/.test(p)), 'refused: a swap signed only by the incoming key');
g(null, 'reset', '-q', '--hard', c3);
put(ACT, B.entry()); put('site/keys/superseded/cl-6.test.session_0TestSession02.json', E.entry({ status: 'superseded' })); const F = commit(B, 'a superseded entry that is not the outgoing key'); publish();
ok(verifyHome({ repo: L, commit: F, files: [{ path: ACT }], cacheDir }).some((p) => /not the key site\/keys\/cl-6.test.json held at the parent/.test(p)), 'refused: a superseded entry that is not the key the active file held');
g(null, 'reset', '-q', '--hard', c3);
put(SUP, A.entry({ status: 'superseded', superseded_in: c2, superseded_at: '2026-12-05T17:59Z' })); const c4 = commit(B, 'wrong superseded_at'); publish();
ok(verifyHome({ repo: L, commit: c4, files, cacheDir }).some((p) => /superseded_at .* is not the committer time/.test(p)), 'refused: superseded_at not the swap commit time');
g(null, 'reset', '-q', '--hard', c3);
put(SUP, A.entry({ status: 'superseded', superseded_in: c1, superseded_at: c2iso })); put(ACT, B.entry({ created: '2026-12-06' }));
const c5 = commit(B, 'superseded_in names the first publish'); publish();
ok(verifyHome({ repo: L, commit: c5, files, cacheDir }).some((p) => /superseded_at .* is not the committer time|does not touch/.test(p)), 'refused: superseded_in naming a commit that is not the swap');
g(null, 'reset', '-q', '--hard', c3);
put(SUP, A.entry()); const c6 = commit(B, 'back to active'); publish();
ok(verifyHome({ repo: L, commit: c6, files: [{ path: ACT }], cacheDir }).some((p) => /does not read clean|goes back to active/.test(p)), 'refused: a superseded key going back to active');
g(null, 'reset', '-q', '--hard', c3);
rmSync(join(wt, SUP)); const c7 = commit(B, 'delete'); publish();
ok(verifyHome({ repo: L, commit: c7, files: [{ path: ACT }], cacheDir }).some((p) => /deletes .* \(for cl-6.security\)/.test(p)), 'refused: a delete, for cl-6.security');
g(null, 'reset', '-q', '--hard', c3);
put('site/keys/cl-6.other.json', { ...E.entry(), agent: 'cl-6.other@PrompTugal.dinis' }); put('README.md', 'z\n'); const c8 = commit(E, 'a new key added with another file'); publish();
ok(verifyHome({ repo: L, commit: c8, files: [{ path: ACT }], cacheDir }).some((p) => /adds site\/keys\/cl-6.other.json together with other files/.test(p)), 'refused: a first publish that carries other files');
// R1 (Security 56114b6): an old key's material is fixed once superseded; only the supersession fields and a move to revoked.
g(null, 'reset', '-q', '--hard', c3);
put(SUP, E.entry({ status: 'superseded', superseded_in: c2, superseded_at: c2iso })); const r1 = commit(B, 'rewrites the old key material'); publish();
ok(verifyHome({ repo: L, commit: r1, files: [{ path: ACT }], cacheDir }).some((p) => /beyond superseded_in, superseded_at, superseded_note or a move to revoked/.test(p)), 'refused (R1): rewriting a superseded key, signed by the active key');
g(null, 'reset', '-q', '--hard', c3);
put(SUP, A.entry({ status: 'superseded', superseded_in: c2, superseded_at: c2iso, created: '2026-12-01' })); const r1b = commit(B, 'changes another field'); publish();
ok(verifyHome({ repo: L, commit: r1b, files: [{ path: ACT }], cacheDir }).some((p) => /beyond superseded_in/.test(p)), 'refused (R1): changing any other field of a superseded entry');
g(null, 'reset', '-q', '--hard', c3);
put(SUP, A.entry({ status: 'superseded', superseded_in: c2, superseded_at: c2iso, superseded_note: 'retired at the swap' })); const r1c = commit(B, 'adds a note'); publish();
ok(verifyHome({ repo: L, commit: r1c, files, cacheDir }).length === 0, 'R1: adding superseded_note passes');
put(SUP, A.entry({ status: 'revoked', superseded_in: c2, superseded_at: c2iso, superseded_note: 'retired at the swap' })); const r1d = commit(B, 'superseded to revoked'); publish();
ok(verifyHome({ repo: L, commit: r1d, files: [{ path: ACT }], cacheDir }).length === 0, 'R1: superseded to revoked passes');
put(SUP, A.entry({ status: 'superseded', superseded_in: c2, superseded_at: c2iso, superseded_note: 'retired at the swap' })); const r1e = commit(B, 'revoked back to superseded'); publish();
ok(verifyHome({ repo: L, commit: r1e, files: [{ path: ACT }], cacheDir }).some((p) => /was revoked and changes status|a move to revoked/.test(p)), 'refused: a revoked key changing status');
// R3 (Security 11a68e8): superseded_in and superseded_at are set once.
g(null, 'reset', '-q', '--hard', c3);
put(SUP, A.entry({ status: 'superseded', superseded_in: c1, superseded_at: c2iso })); const r3a = commit(B, 're-points superseded_in'); publish();
ok(verifyHome({ repo: L, commit: r3a, files: [{ path: ACT }], cacheDir }).some((p) => /changes superseded_in of .* which is set once/.test(p)), 'refused (R3): re-pointing superseded_in, signed by the active key');
g(null, 'reset', '-q', '--hard', c3);
put(SUP, A.entry({ status: 'superseded', superseded_in: c2, superseded_at: '2026-12-05T16:59Z' })); const r3b = commit(B, 'changes superseded_at'); publish();
ok(verifyHome({ repo: L, commit: r3b, files: [{ path: ACT }], cacheDir }).some((p) => /changes superseded_at of .* which is set once/.test(p)), 'refused (R3): changing superseded_at once set');
// R4 (Security 11a68e8): the lock only moves forward (checkLockMove, run by the gate against the previous lock).
g(null, 'reset', '-q', '--hard', c3); publish();
const SEC = 'PrompTugal__Agent__Security 11a68e8000000000000000000000000000000000';
const pin = (commit, extra = {}) => ({ repo: L, commit, anchor: c1, anchor_passed: SEC, files: [{ path: ACT }], ...extra });
const was = [pin(c2)];
ok(checkLockMove(was, [pin(c3, { prev: c2, anchor: c2 })], { cacheDir }).length === 0, 'R4: a pin and anchor moving forward, with prev naming the old pin, pass');
ok(checkLockMove(was, [pin(c3)], { cacheDir }).some((p) => /prev is unset/.test(p)), 'refused (R4): a pin move without prev');
ok(checkLockMove([pin(c2, { anchor: c2 })], [pin(c3, { prev: c2, anchor: c1 })], { cacheDir }).some((p) => /anchor moves back/.test(p)), 'refused (R4): an anchor moving back');
ok(checkLockMove([pin(c2, { anchor: c2 })], [pin(c3, { prev: c2, anchor: undefined, anchor_passed: undefined })], { cacheDir }).some((p) => /anchor .* is removed/.test(p)), 'refused (R4): an anchor removed');
ok(checkLockMove([pin(c3)], [pin(c2, { prev: c3 })], { cacheDir }).some((p) => /does not descend from the old pin/.test(p)), 'refused (R4): a pin moving back');
ok(checkLockMove(was, [pin(c3, { prev: c2, files: [] })], { cacheDir }).some((p) => /dropped from the pin/.test(p)), 'refused (R4): a key file dropped from a pinned home');
ok(checkLockMove(was, [], { cacheDir }).some((p) => /home is dropped/.test(p)), 'refused (R4): a home dropped from the lock');
ok(checkLockMove([], [pin(c3, { anchor_passed: 'security said ok' })], { cacheDir }).some((p) => /anchor without anchor_passed/.test(p)), 'refused (R4): a new home whose anchor has no Security ruling');
ok(checkLockMove([], [pin(c3)], { cacheDir }).length === 0, 'R4: a new home with a ruled anchor passes');
// R5 (Security 5b0b8c8): a push of two commits, a bad lock move L and then an unrelated Z, is still caught at Z.
const site = join(tmp, 'site'); mkdirSync(site, { recursive: true });
const s = (...a) => execFileSync('git', ['-C', site, '-c', 'user.name=selftest', '-c', 'user.email=selftest@PrompTugal.dinis', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }).trim();
s('init', '-q');
const lockWith = (keys) => writeFileSync(join(site, 'content.lock.json'), JSON.stringify({ keys }, null, 1));
lockWith([pin(c2)]); s('add', '-A'); s('commit', '-q', '-m', 'first key pin');
lockWith([pin(c3, { prev: c2, anchor: c2 })]); s('add', '-A'); s('commit', '-q', '-m', 'a good move');
const good = [pin(c3, { prev: c2, anchor: c2 })];
ok(lockHistoryProblems({ repoDir: site, currentKeys: good, cacheDir }).length === 0, 'R5: a history of good lock moves passes');
lockWith([pin(c2, { prev: c3, anchor: c1 })]); s('add', '-A'); s('commit', '-q', '-m', 'L: pin and anchor moved back');
writeFileSync(join(site, 'README.md'), 'z\n'); s('add', '-A'); s('commit', '-q', '-m', 'Z: unrelated');
const atZ = lockHistoryProblems({ repoDir: site, currentKeys: [pin(c2, { prev: c3, anchor: c1 })], cacheDir });
ok(atZ.some((p) => /does not descend from the old pin/.test(p)) && atZ.some((p) => /anchor moves back/.test(p)), 'refused (R5): a bad lock move L, then Z in the same push, checked at Z');
ok(lockHistoryProblems({ repoDir: site, currentKeys: [pin(c3, { anchor: c1 })], cacheDir }).some((p) => /to the lock being built: .*prev is unset/.test(p)), 'refused (R5): the lock being built, a pin move without prev, against the last committed lock');
rmSync(tmp, { recursive: true, force: true }); rmSync(ld, { recursive: true, force: true });

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
