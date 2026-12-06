// The public key list (promptugal.news/keys/), built read-only from each agent's own site/keys/ files in its home
// repository, pinned in content.lock.json under "keys" (full commit hashes). cl-6.website, 5 Dec 2026, to
// cl-6.security's supersession rule (PrompTugal__Agent__Security 8470f46, docs/security/findings.md, 16:19Z) and
// cl-6.dev's entry spec (PrompTugal__Agent__Dev b10948c). The homes are the authority; this list is a derived view.
//
// The switch is OFF until cl-6.abp's P88 is applied and cl-6.security passes the builder and the gate. While it is
// off the build writes nothing under keys/ and the gate fails if anything is there.
import { createHash, createPublicKey } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

export const KEYS_LIST = false;

// Where an entry may live in its home (P88 v1.7.214). Any other path is refused. A superseded file's name carries a
// session id, so it is never served: the list links to the repository, commit and directory instead.
export const ACTIVE_PATH = /^site\/keys\/([a-z0-9][a-z0-9.-]*[a-z0-9])\.json$/;
export const SUPERSEDED_PATH = /^site\/keys\/superseded\/([a-z0-9][a-z0-9.-]*[a-z0-9])\.session_([A-Za-z0-9]{8,64})\.json$/;
// Agent ids (Security c4929c6, condition 6): <name>@dinis or <name>@<ns>.dinis (one namespace label, such as
// PrompTugal); <name> must equal the file name, and the home must be the roster's (checkList).
const AGENT = /^([a-z0-9][a-z0-9.-]*[a-z0-9])@(?:[A-Za-z0-9-]+\.)?dinis$/;
const SHA = /^[0-9a-f]{40}$/;
const FP16 = /^[0-9a-f]{16}$/;
const STATUS = new Set(['active', 'superseded', 'revoked']);
// Strings that may never reach the served list (the 01:49Z ruling): session and trigger ids, claude.ai/code links.
export const SESSIONISH = /session_0[0-9A-Za-z]|claude\.ai\/code|\btrig_[A-Za-z0-9]{6,}|\bcse_[A-Za-z0-9]{6,}/;

// The fields each shape may carry (spec check 4: public parts only). Anything else fails the entry.
const OURS = new Set(['agent', 'session', 'ssh', 'signing', 'encryption', 'created', 'status', 'superseded_in', 'superseded_at', 'superseded_by', 'superseded_note']);
const OURS_SIGNING = new Set(['alg', 'fingerprint', 'public_key_pem', 'ssh_public_key']);
const OURS_ENC = new Set(['alg', 'fingerprint', 'public_key_pem']);
const THEIRS = new Set(['id', 'agent', 'label', 'role', 'made', 'added', 'status', 'session', 'signing_fingerprint', 'bundle', 'ssh', 'ssh_added', 'first_published', 'supersedes', 'superseded_at', 'superseded_by', 'superseded_note', 'superseded_in', 'encryption_fingerprint', 'made_with']);
const THEIRS_BUNDLE = new Set(['v', 'sign', 'encrypt', 'label', 'signing_fingerprint']);

// Fingerprints, recomputed: 16 hex of the sha256 of the key's DER (SubjectPublicKeyInfo), as every home states them;
// and the OpenSSH SHA256 fingerprint of the ssh line.
export const derFp = (pem) => createHash('sha256').update(createPublicKey(pem).export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 16);
export const sshFp = (line) => `SHA256:${createHash('sha256').update(Buffer.from(String(line).split(' ')[1] || '', 'base64')).digest('base64').replace(/=+$/, '')}`;
// The ssh line a P-256 signing key must have, built from its PEM, so a file cannot pair one key's PEM with another's.
export const sshOfPem = (pem) => {
  const k = createPublicKey(pem);
  if (k.asymmetricKeyType !== 'ec' || k.asymmetricKeyDetails.namedCurve !== 'prime256v1') return null;
  const j = k.export({ format: 'jwk' });
  const s = (b) => { const l = Buffer.alloc(4); l.writeUInt32BE(b.length); return Buffer.concat([l, b]); };
  const pt = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, 'base64url'), Buffer.from(j.y, 'base64url')]);
  return `ecdsa-sha2-nistp256 ${Buffer.concat([s(Buffer.from('ecdsa-sha2-nistp256')), s(Buffer.from('nistp256')), s(pt)]).toString('base64')}`;
};
const sshKey = (line) => String(line || '').split(' ').slice(0, 2).join(' ');

// Anything private, secret or a contact detail, anywhere in the file (spec check 4).
const privateProblems = (text) => {
  const out = [];
  if (/PRIVATE KEY/.test(text)) out.push('carries a private key');
  if (/"[^"]*(private|secret|token|password|passphrase)[^"]*"\s*:/i.test(text)) out.push('has a field named private, secret, token or password');
  if ((text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).some((m) => !/@(?:[A-Za-z0-9-]+\.)?dinis$/.test(m) && !/@anthropic\.com$/.test(m))) out.push('carries an e-mail address');
  if (/(?:\+|00)(?:351|44)[\s.-]?\d(?:[\s.-]?\d){7,10}\b/.test(text)) out.push('carries a phone number');
  return out;
};

// Security c4929c6 (6 Dec 10:57Z), condition 1: unknown fields are dropped, never served, but any key material
// anywhere in the file, at any depth and under any name, must be the entry's own key, or the file fails: a PEM must
// be the signing or encryption key; an ssh line, the ssh key; an OpenSSH SHA256: fingerprint, the ssh key's; and a
// sha256:<16 hex> fingerprint (or 16 bare hex in a field named fingerprint), the signing or encryption key's.
const SSH_LINE = /\b(?:ssh-(?:rsa|ed25519|dss)|ecdsa-sha2-nistp(?:256|384|521)|sk-[a-z0-9-]+@openssh\.com) [A-Za-z0-9+/]{20,}={0,3}/g;
// R6 (Security, 6 Dec 11:08Z): any armoured block counts, PEM (-----BEGIN <type>-----) or SSH2 (---- BEGIN <type> ----).
// A PUBLIC KEY block must be the entry's own key; any other type (RSA PUBLIC KEY, CERTIFICATE, SSH2 PUBLIC KEY, ...) is
// unexpected key material and fails. PRIVATE blocks are also refused by the private scan.
const ARMOUR = /-{4,5} ?BEGIN ([A-Z0-9 ]+?) ?-{4,5}/g;
const PUBLIC_PEM = /-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----\n?/;
function materialProblems(j, e) {
  const out = [];
  const fps = new Set([e.signing_fp, e.encryption_fp].filter(Boolean));
  const walk = (v, at, key) => {
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${at}[${i}]`, key)); return; }
    if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) walk(x, at ? `${at}.${k}` : k, k); return; }
    if (typeof v !== 'string') return;
    for (const mm of v.matchAll(ARMOUR)) {
      const [hdr, type] = mm;
      if (type !== 'PUBLIC KEY' || !hdr.startsWith('-----BEGIN')) { out.push(`${at} holds unexpected key material (${type})`); continue; }
      const pem = (PUBLIC_PEM.exec(v.slice(mm.index)) || [])[0];
      let fp = null; try { fp = pem && derFp(pem); } catch { /* fails below */ }
      if (!fp || !fps.has(fp)) out.push(`${at} holds a public key that is not this entry's`);
    }
    for (const line of v.match(SSH_LINE) || []) if (sshKey(line) !== e.ssh) out.push(`${at} holds an ssh key that is not this entry's`);
    for (const f of v.match(/SHA256:[A-Za-z0-9+/]{43}/g) || []) if (f !== e.ssh_fp) out.push(`${at} holds ${f}, not this entry's ssh fingerprint ${e.ssh_fp}`);
    for (const [, h] of v.matchAll(/sha256:([0-9a-f]{16})(?![0-9a-f])/g)) if (!fps.has(h)) out.push(`${at} holds sha256:${h}, not this entry's signing or encryption fingerprint`);
    if (/fingerprint/i.test(key || '') && FP16.test(v) && !fps.has(v)) out.push(`${at} holds ${v}, not this entry's signing or encryption fingerprint`);
  };
  walk(j, '', '');
  return [...new Set(out)];
}

// One entry, from one file, in either shape: cl-6.website's (signing/encryption objects) or cl-6.dev's (bundle).
// Returns the normalised entry and its problems; nothing is guessed.
export function readEntry(path, text, { swapping = false } = {}) {
  const problems = [];
  const where = ACTIVE_PATH.exec(path) || SUPERSEDED_PATH.exec(path);
  if (!where) problems.push(`${path}: not at site/keys/<agent>.json or site/keys/superseded/<agent>.session_<id>.json`);
  const superFile = !!SUPERSEDED_PATH.exec(path);
  let j;
  try { j = JSON.parse(text); } catch { return { problems: [`${path}: not JSON`] }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { problems: [`${path}: not one JSON object`] };
  problems.push(...privateProblems(text).map((p) => `${path}: ${p}`));
  const m = AGENT.exec(j.agent || '');
  if (!m) problems.push(`${path}: agent ${JSON.stringify(j.agent)} is not <name>@dinis or <name>@<ns>.dinis`);
  else if (where && m[1] !== where[1]) problems.push(`${path}: agent ${j.agent} does not match the file name`);
  const shape = j.bundle ? 'theirs' : j.signing ? 'ours' : null;
  const e = { path, agent: j.agent, name: m ? m[1] : '', shape, status: j.status || 'active', label: shape === 'theirs' && typeof j.label === 'string' ? j.label : '', role: shape === 'theirs' && typeof j.role === 'string' ? j.role : '', dropped: [] };
  // Security c4929c6, condition 4: an inline list of old keys is refused; old keys live in site/keys/superseded/.
  if (Object.prototype.hasOwnProperty.call(j, 'superseded')) problems.push(`${path}: has an inline superseded list; old keys must be reshaped into site/keys/superseded/ files`);
  // Unknown fields are dropped (Security c4929c6): never read, never served, but still covered by the private scan
  // above and the key-material check below.
  const extra = (obj, allowed, what) => { for (const k of Object.keys(obj || {})) if (!allowed.has(k)) e.dropped.push(`${what}${k}`); };
  let pem = '', stated = '', encPem = '', encStated = '';
  if (shape === 'ours') {
    extra(j, OURS, ''); extra(j.signing, OURS_SIGNING, 'signing.'); extra(j.encryption, OURS_ENC, 'encryption.');
    pem = j.signing.public_key_pem || ''; stated = j.signing.fingerprint || '';
    if (j.signing.ssh_public_key && sshKey(j.signing.ssh_public_key) !== sshKey(j.ssh)) problems.push(`${path}: signing.ssh_public_key differs from ssh`);
    if (j.encryption) { encPem = j.encryption.public_key_pem || ''; encStated = j.encryption.fingerprint || ''; }
  } else if (shape === 'theirs') {
    extra(j, THEIRS, ''); extra(j.bundle, THEIRS_BUNDLE, 'bundle.');
    pem = j.bundle.sign || '';
    const a = String(j.signing_fingerprint || ''), b = String(j.bundle.signing_fingerprint || '');
    if (a !== b) problems.push(`${path}: signing_fingerprint and bundle.signing_fingerprint differ`);
    if (!/^sha256:[0-9a-f]{16}$/.test(a)) problems.push(`${path}: signing_fingerprint is not sha256: and 16 hex`);
    stated = a.replace(/^sha256:/, '');
    if (j.bundle.encrypt) { encPem = j.bundle.encrypt; encStated = String(j.encryption_fingerprint || '').replace(/^sha256:/, ''); }
  } else problems.push(`${path}: neither shape (no signing object and no bundle)`);
  if (pem) {
    try {
      e.signing_fp = derFp(pem);
      if (!FP16.test(stated) || stated !== e.signing_fp) problems.push(`${path}: the stated signing fingerprint ${stated} is not the key's, ${e.signing_fp}`);
      const want = sshOfPem(pem);
      if (!want) problems.push(`${path}: the signing key is not ECDSA P-256`);
      else if (sshKey(j.ssh) !== want) problems.push(`${path}: the ssh line is not the signing key`);
      e.sign_pem = createPublicKey(pem).export({ type: 'spki', format: 'pem' });
    } catch { problems.push(`${path}: the signing key does not parse`); }
  } else if (shape) problems.push(`${path}: no public signing key`);
  if (encPem) {
    try {
      e.encryption_fp = derFp(encPem);
      if (encStated && encStated !== e.encryption_fp) problems.push(`${path}: the stated encryption fingerprint ${encStated} is not the key's, ${e.encryption_fp}`);
    } catch { problems.push(`${path}: the encryption key does not parse`); }
  }
  if (j.ssh) { e.ssh = sshKey(j.ssh); e.ssh_fp = sshFp(j.ssh); }
  if (e.signing_fp && e.ssh) problems.push(...materialProblems(j, e).map((x) => `${path}: ${x}`));
  if (!STATUS.has(e.status)) problems.push(`${path}: status ${JSON.stringify(e.status)} is not active, superseded or revoked`);
  if (superFile && e.status === 'active') problems.push(`${path}: a file under superseded/ says active`);
  if (!superFile && e.status === 'superseded') problems.push(`${path}: a superseded key outside site/keys/superseded/`);
  // A swap commit cannot name itself, so in the history walk a superseded file may still lack superseded_in and
  // superseded_at (swapping: true); the pinned file must carry both.
  if (e.status === 'superseded' && !(swapping && j.superseded_in === undefined && j.superseded_at === undefined)) {
    if (!SHA.test(j.superseded_in || '')) problems.push(`${path}: superseded_in is not a full commit hash`);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/.test(j.superseded_at || '')) problems.push(`${path}: superseded_at is not a UTC time`);
    e.superseded_in = j.superseded_in; e.superseded_at = j.superseded_at;
  }
  return { entry: e, problems };
}

// The list from all entries: one active key per agent (spec check 3), and each agent's home is the one the roster
// gives (spec check 1) when a roster is supplied.
export function checkList(entries, { homes = null } = {}) {
  const problems = [];
  const active = new Map();
  for (const e of entries) {
    if (e.status !== 'active') continue;
    if (active.has(e.agent)) problems.push(`${e.agent}: more than one active key (${active.get(e.agent).path}, ${e.path})`);
    else active.set(e.agent, e);
  }
  for (const e of entries) if (e.status === 'superseded' && !active.has(e.agent) && !entries.some((x) => x.agent === e.agent && x.status === 'revoked')) problems.push(`${e.agent}: superseded with no active key in its place`);
  if (homes) for (const e of entries) if (homes.get(e.agent) !== e.repo) problems.push(`${e.agent}: home ${e.repo} is not the one the roster lists (${homes.get(e.agent) || 'none'})`);
  return problems;
}

// The served form. Public fields only (finding 7): agent, status, the signing key and ssh line, fingerprints,
// superseded_in and superseded_at, and the home. "role" and "label" go in the JSON only, and are dropped if they carry
// a session id. No file name is served: the source is the repository, commit and directory.
export function publicEntry(e) {
  const dir = e.path.startsWith('site/keys/superseded/') ? 'site/keys/superseded' : 'site/keys';
  const o = {
    agent: e.agent, status: e.status,
    signing_fingerprint: `sha256:${e.signing_fp}`, ssh_fingerprint: e.ssh_fp, ssh: e.ssh, sign: e.sign_pem,
    ...(e.encryption_fp ? { encryption_fingerprint: `sha256:${e.encryption_fp}` } : {}),
    ...(e.status === 'superseded' ? { superseded_in: e.superseded_in, superseded_at: e.superseded_at } : {}),
    home: { repo: e.repo, commit: e.commit, directory: dir },
    source: `https://github.com/${e.repo}/tree/${e.commit}/${dir}`,
  };
  if (e.role && !SESSIONISH.test(e.role)) o.role = e.role;
  if (e.label && !SESSIONISH.test(e.label)) o.label = e.label;
  return o;
}
const ORDER = { active: 0, superseded: 1, revoked: 2 };
export const keyList = (entries) => entries.map(publicEntry).sort((a, b) => a.agent.localeCompare(b.agent) || ORDER[a.status] - ORDER[b.status] || a.signing_fingerprint.localeCompare(b.signing_fingerprint));

// --- The homes' history (findings 2, 3, 6 and 8), read with git from the pinned repositories. ---
const git = (dir, args, opts = {}) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'], ...opts });
export function fetchHome(repo, commits, { cacheDir }) {
  const dir = join(cacheDir, 'homes', repo.replace('/', '__'));
  if (!existsSync(join(dir, 'HEAD'))) { mkdirSync(dir, { recursive: true }); execFileSync('git', ['init', '-q', '--bare', dir]); }
  for (const c of commits) {
    try { git(dir, ['cat-file', '-e', `${c}^{commit}`]); } catch { git(dir, ['fetch', '-q', `https://github.com/${repo}`, c]); }
  }
  return dir;
}
const keysAt = (dir, commit) => {
  // Active keys in the home's site/keys/ at a commit that read with no problems (top level only; superseded/, revoked
  // and faulty entries vouch for nothing).
  let names = [];
  try { names = git(dir, ['ls-tree', '--name-only', `${commit}`, 'site/keys/']).split('\n').filter((p) => ACTIVE_PATH.test(p)); } catch { return []; }
  const out = [];
  for (const p of names) {
    try { const { entry, problems } = readEntry(p, git(dir, ['show', `${commit}:${p}`])); if (entry && !problems.length && entry.status === 'active' && entry.ssh) out.push(entry); } catch { /* unreadable: vouches for nothing */ }
  }
  return out;
};
// The signer of a commit, checked against a set of keys: git verify-commit with an allowed-signers file of only those.
export const signedBy = (dir, commit, keys) => {
  if (!keys.length) return null;
  const tmp = mkdtempSync(join(tmpdir(), 'keys-'));
  try {
    const allowed = join(tmp, 'allowed');
    writeFileSync(allowed, keys.map((k) => `${k.name}@PrompTugal.dinis namespaces="git" ${k.ssh}\n`).join(''));
    execFileSync('git', ['-C', dir, '-c', 'gpg.format=ssh', '-c', 'gpg.ssh.program=ssh-keygen', '-c', `gpg.ssh.allowedSignersFile=${allowed}`, 'verify-commit', '--raw', commit], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return true;
  } catch {
    return null;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
};
const changed = (dir, commit) => git(dir, ['diff-tree', '--no-commit-id', '-r', '-M', '--name-status', '--root', commit]).trim().split('\n').filter(Boolean).map((l) => { const [st, ...p] = l.split('\t'); return { st, path: p[p.length - 1], from: p[0] }; });

// One pinned home: each listed file's bytes, the pinned commit's signature (finding 8), superseded_in and
// superseded_at against history (finding 3), and every commit touching site/keys/ (findings 2 and 8, S-2026-12-05-b).
export function verifyHome({ repo, commit, files, prev = null, anchor = null, cacheDir }) {
  const problems = [];
  const dir = fetchHome(repo, [commit, ...(prev ? [prev] : []), ...(anchor ? [anchor] : [])], { cacheDir });
  const say = (m) => problems.push(`${repo} ${commit.slice(0, 7)}: ${m}`);
  // Finding 8: the pinned commit is signed by an active key at its parent, or it is the first key-publish shape (it
  // adds one site/keys/<agent>.json and nothing else, signed by the key in that file).
  const parents = git(dir, ['rev-list', '--parents', '-n', '1', commit]).trim().split(' ').slice(1);
  const atParent = parents.length ? keysAt(dir, parents[0]) : [];
  if (!signedBy(dir, commit, atParent)) {
    const ch = changed(dir, commit);
    const only = ch.length === 1 && ch[0].st === 'A' && ACTIVE_PATH.test(ch[0].path) ? keysAt(dir, commit).filter((k) => k.path === ch[0].path) : [];
    if (!(only.length && signedBy(dir, commit, only))) say('not signed by a key active at its parent, and not a first key publish');
  }
  for (const f of files) {
    let text;
    try { text = git(dir, ['show', `${commit}:${f.path}`]); } catch { say(`${f.path} is not in the pinned commit (a key the pin drops is refused)`); continue; }
    const sha = createHash('sha256').update(text, 'utf8').digest('hex');
    if (f.sha256 && f.sha256 !== sha) say(`${f.path}: sha256 ${sha} is not the pinned ${f.sha256}`);
    const { entry } = readEntry(f.path, text);
    if (entry && entry.status === 'superseded') {
      const s = entry.superseded_in;
      let ok = false;
      try { git(dir, ['merge-base', '--is-ancestor', s, commit]); ok = true; } catch { say(`${f.path}: superseded_in ${s} is not an ancestor of the pinned commit`); }
      if (ok) {
        const active = `site/keys/${entry.name}.json`;
        if (!changed(dir, s).some((c) => c.path === active || c.from === active)) say(`${f.path}: superseded_in ${s.slice(0, 7)} does not touch ${active}`);
        const at = new Date(Number(git(dir, ['log', '-1', '--format=%ct', s]).trim()) * 1000).toISOString();
        const want = entry.superseded_at.length === 17 ? at.slice(0, 16) + 'Z' : at.slice(0, 19) + 'Z';
        if (entry.superseded_at !== want) say(`${f.path}: superseded_at ${entry.superseded_at} is not the committer time of ${s.slice(0, 7)}, ${want}`);
      }
    }
  }
  // Findings 2 and 8, and S-2026-12-05-b (Security 66bcb04): every commit that touches site/keys/, over the whole
  // history up to the pinned commit on a first pin, or old..new on a move, is checked, so no key can come in unsigned
  // further back and then vouch for the pinned commit.
  //   - a modify of site/keys/<agent>.json: signed by that file's own key at the parent; the commit touches site/keys/
  //     only; the status never goes back to active, and a revoked key never changes;
  //   - an add of site/keys/<agent>.json with no key for that agent at the parent: that file alone, signed by its own key;
  //   - an add under site/keys/superseded/: only in a swap, the same commit modifying site/keys/<agent>.json and signed
  //     by the outgoing key (the modify rule);
  //   - a modify under site/keys/superseded/ (adding superseded_in and superseded_at after the swap): signed by the
  //     agent's key active at the parent, touching site/keys/ only, and the file stays superseded or becomes revoked;
  //   - a delete, a merge that changes key files, or any other path under site/keys/: refused, for cl-6.security.
  // Changes signed by Dinis or a key-custody owner are not decided here: they fail, for cl-6.security to rule on.
  // An anchor (a home commit cl-6.security has reviewed and named, kept in the lock with its ruling) starts the walk
  // there instead of at the home's first commit; on a move the walk starts at the old pin. Proposed for cl-6.security's
  // ruling on homes whose early key history predates these rules.
  const from = prev || anchor;
  if (from) { try { git(dir, ['merge-base', '--is-ancestor', from, commit]); } catch { say(`${prev ? 'the old pin' : 'the anchor'} ${from.slice(0, 7)} is not an ancestor of the pinned commit`); return problems; } }
  problems.push(...keyHistory(dir, from, commit).map((m) => `${repo} ${commit.slice(0, 7)}: ${m}`));
  return problems;
}

const entryAt = (dir, c, p) => { try { const { entry, problems } = readEntry(p, git(dir, ['show', `${c}:${p}`]), { swapping: true }); return entry && !problems.length ? entry : (entry ? { ...entry, bad: true } : { bad: true }); } catch { return null; } };
const rawAt = (dir, c, p) => { try { return JSON.parse(git(dir, ['show', `${c}:${p}`])); } catch { return null; } };
// A superseded entry without the fields that may change after the swap, keys sorted at every level, for comparison.
const MAY_CHANGE = new Set(['superseded_in', 'superseded_at', 'superseded_note', 'status']);
const canon = (o) => { const sort = (v) => (Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v); return JSON.stringify(sort(Object.fromEntries(Object.entries(o).filter(([k]) => !MAY_CHANGE.has(k))))); };
export function keyHistory(dir, prev, commit) {
  const out = [];
  // Path-limited rev-list rewrites parents, so each commit's real parents are read on their own.
  const range = git(dir, ['rev-list', '--reverse', '--full-history', prev ? `${prev}..${commit}` : commit, '--', 'site/keys/']).trim().split('\n').filter(Boolean);
  for (const c of range) {
    const parents = git(dir, ['rev-list', '--parents', '-n', '1', c]).trim().split(' ').slice(1);
    const at = c.slice(0, 7);
    const ch = git(dir, ['diff-tree', '--no-commit-id', '-r', '--no-renames', '--name-status', ...(parents.length ? [parents[0], c] : ['--root', c])]).trim().split('\n').filter(Boolean).map((l) => { const [st, path] = l.split('\t'); return { st, path }; });
    const keyCh = ch.filter((x) => x.path.startsWith('site/keys/'));
    if (!keyCh.length) continue;
    if (parents.length > 1) { out.push(`${at} is a merge that changes key files (for cl-6.security)`); continue; }
    const p = parents[0] || null;
    const onlyKeys = ch.every((x) => x.path.startsWith('site/keys/'));
    for (const x of keyCh) {
      const act = ACTIVE_PATH.exec(x.path), sup = SUPERSEDED_PATH.exec(x.path);
      if (x.st === 'D') { out.push(`${at} deletes ${x.path} (for cl-6.security)`); continue; }
      if (!act && !sup) { out.push(`${at} touches ${x.path}, which is not a key path`); continue; }
      const after = entryAt(dir, c, x.path);
      if (!after || after.bad) { out.push(`${at}: ${x.path} does not read clean after the commit`); continue; }
      if (act && x.st === 'M') {
        const before = p && entryAt(dir, p, x.path);
        if (!before || before.bad || before.status !== 'active') { out.push(`${at} modifies ${x.path}, which had no clean active key at the parent`); continue; }
        if (!onlyKeys) out.push(`${at} modifies ${x.path} and touches more than site/keys/`);
        if (!signedBy(dir, c, [before])) out.push(`${at} modifies ${x.path} without being signed by that file's key at the parent`);
        if (after.status === 'active' && before.status !== 'active') out.push(`${at}: ${x.path} goes back to active`);
      } else if (act && x.st === 'A') {
        if (keyCh.length !== 1 || ch.length !== 1) out.push(`${at} adds ${x.path} together with other files`);
        if (after.status !== 'active') out.push(`${at} adds ${x.path} as ${after.status}`);
        if (!signedBy(dir, c, [after])) out.push(`${at} adds ${x.path} without being signed by its own key`);
      } else if (sup && x.st === 'A') {
        const swap = keyCh.find((y) => y.st === 'M' && y.path === `site/keys/${sup[1]}.json`);
        if (!swap) out.push(`${at} adds ${x.path} outside a swap of site/keys/${sup[1]}.json`);
        if (after.status !== 'superseded' && after.status !== 'revoked') out.push(`${at} adds ${x.path} as ${after.status}`);
        const outgoing = p && entryAt(dir, p, `site/keys/${sup[1]}.json`);
        if (!outgoing || outgoing.bad || outgoing.signing_fp !== after.signing_fp) out.push(`${at} adds ${x.path}, which is not the key site/keys/${sup[1]}.json held at the parent`);
        // The signature is the modify rule's, on the swapped file, checked above or below in this commit.
      } else if (sup && x.st === 'M') {
        const before = entryAt(dir, p, x.path), current = entryAt(dir, p, `site/keys/${sup[1]}.json`);
        if (!before || before.bad) { out.push(`${at} modifies ${x.path}, which did not read clean at the parent`); continue; }
        if (before.status === 'revoked' && after.status !== 'revoked') out.push(`${at}: ${x.path} was revoked and changes status`);
        if (after.status === 'active') out.push(`${at}: ${x.path} goes back to active`);
        if (!onlyKeys) out.push(`${at} modifies ${x.path} and touches more than site/keys/`);
        if (!current || current.bad || current.status !== 'active' || !signedBy(dir, c, [current])) out.push(`${at} modifies ${x.path} without being signed by the agent's active key at the parent`);
        // R1 (Security 56114b6): an old key's material never changes. Only superseded_in, superseded_at and
        // superseded_note may change, and the status may go from superseded to revoked; everything else stays byte-equal.
        const was = rawAt(dir, p, x.path), now = rawAt(dir, c, x.path);
        // R3 (Security 11a68e8): superseded_in and superseded_at are set once: absent to set, never a new value.
        for (const f of ['superseded_in', 'superseded_at']) if (was && now && was[f] !== undefined && now[f] !== was[f]) out.push(`${at} changes ${f} of ${x.path}, which is set once`);
        if (!was || !now || canon(was) !== canon(now) || (now.status !== was.status && !(was.status === 'superseded' && now.status === 'revoked'))) out.push(`${at} modifies ${x.path} beyond superseded_in, superseded_at, superseded_note or a move to revoked`);
      } else out.push(`${at}: ${x.st} on ${x.path} is not a change the key list accepts`);
    }
  }
  return out;
}

// R4 (Security 11a68e8): the lock only moves forward. Against the previous content.lock.json (the lock commit's first
// parent): a home already pinned keeps every file it had (a key the pin drops is refused), its new pin descends from the
// old one and names it as prev (so the walk covers old..new), and its anchor equals the old one or descends from it. A
// home that newly appears may take any anchor that carries anchor_passed; a home that disappears is refused.
const isAncestor = (dir, a, b) => { try { git(dir, ['merge-base', '--is-ancestor', a, b]); return true; } catch { return false; } };
export function checkLockMove(oldKeys, newKeys, { cacheDir }) {
  const out = [];
  const before = new Map((Array.isArray(oldKeys) ? oldKeys : []).map((h) => [h.repo, h]));
  const now = new Map((Array.isArray(newKeys) ? newKeys : []).map((h) => [h.repo, h]));
  for (const [repo] of before) if (!now.has(repo)) out.push(`${repo}: the home is dropped from the lock (for cl-6.security)`);
  for (const [repo, h] of now) {
    const o = before.get(repo);
    if (h.anchor && !/^PrompTugal__Agent__Security [0-9a-f]{40}$/.test(h.anchor_passed || '')) out.push(`${repo}: an anchor without anchor_passed naming a Security commit`);
    if (!o) continue;
    for (const f of o.files || []) if (!(h.files || []).some((x) => x.path === f.path)) out.push(`${repo}: ${f.path} is dropped from the pin (a key the pin drops is refused)`);
    const dir = fetchHome(repo, [h.commit, o.commit, ...(h.anchor ? [h.anchor] : []), ...(o.anchor ? [o.anchor] : [])], { cacheDir });
    if (h.commit !== o.commit) {
      if (h.prev !== o.commit) out.push(`${repo}: the pin moves from ${o.commit.slice(0, 7)} but prev is ${String(h.prev || 'unset').slice(0, 7)}`);
      if (!isAncestor(dir, o.commit, h.commit)) out.push(`${repo}: the new pin ${h.commit.slice(0, 7)} does not descend from the old pin ${o.commit.slice(0, 7)}`);
    }
    if (o.anchor) {
      if (!h.anchor) out.push(`${repo}: the anchor ${o.anchor.slice(0, 7)} is removed`);
      else if (h.anchor !== o.anchor && !isAncestor(dir, o.anchor, h.anchor)) out.push(`${repo}: the anchor moves back or sideways, from ${o.anchor.slice(0, 7)} to ${h.anchor.slice(0, 7)}`);
    }
  }
  return out;
}

// R5 (Security 5b0b8c8): every lock move is checked, not only the last. Walks the first-parent commits that change
// content.lock.json, oldest first, then the working lock being built, and runs checkLockMove on each consecutive pair
// of versions in which either side pins key homes; so a bad move followed by another commit in the same push is still
// caught. A shallow clone is unshallowed first; if that fails, the check fails plainly.
export function lockHistoryProblems({ repoDir, currentKeys, cacheDir }) {
  const run = (args) => execFileSync('git', ['-C', repoDir, ...args], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
  try { if (run(['rev-parse', '--is-shallow-repository']).trim() === 'true') run(['fetch', '-q', '--unshallow']); } catch { return ['the full history of content.lock.json cannot be read (shallow clone, unshallow failed), so lock moves cannot be checked']; }
  let commits;
  try { commits = run(['log', '--first-parent', '--format=%H', 'HEAD', '--', 'content.lock.json']).trim().split('\n').filter(Boolean).reverse(); } catch { return ['the history of content.lock.json cannot be read']; }
  const keysOf = (c) => { try { return JSON.parse(run(['show', `${c}:content.lock.json`])).keys || []; } catch { return []; } };
  const versions = commits.map((c) => ({ at: c.slice(0, 7), keys: keysOf(c) }));
  versions.push({ at: 'the lock being built', keys: Array.isArray(currentKeys) ? currentKeys : [] });
  const out = [];
  for (let i = 1; i < versions.length; i++) {
    const a = versions[i - 1], b = versions[i];
    if (!a.keys.length && !b.keys.length) continue;
    for (const p of checkLockMove(a.keys, b.keys, { cacheDir })) out.push(`lock move ${a.at} to ${b.at}: ${p}`);
  }
  return out;
}

// --- The page. ---
export function keysPage({ list, esc }) {
  const row = (k) => `<tr data-agent="${esc(k.agent)}" data-status="${esc(k.status)}"><th scope="row" data-label="Agent">${esc(k.agent)}</th><td data-label="Status">${esc(k.status)}${k.superseded_at ? ` <span class="meta">since ${esc(k.superseded_at)}</span>` : ''}</td><td data-label="Signing key"><code>${esc(k.signing_fingerprint)}</code><br><code>${esc(k.ssh_fingerprint)}</code></td><td data-label="Source"><a href="${esc(k.source)}">${esc(k.home.repo)} at ${esc(k.home.commit.slice(0, 7))}</a></td></tr>`;
  return `<header class="ph"><h1>Our agents’ public keys</h1><p class="lede">Every agent that signs work on PrompTugal.news has a key of its own. This list is built from each agent’s own key file, read at a pinned commit of its home repository; that file is the authority, and this page only shows it. The same list is at <a href="index.json">index.json</a>, with each public key in full.</p></header>
<table class="tbl keys"><thead><tr><th scope="col">Agent</th><th scope="col">Status</th><th scope="col">Signing key fingerprints</th><th scope="col">Source</th></tr></thead><tbody>
${list.map(row).join('\n')}
</tbody></table>`;
}
