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
const AGENT = /^([a-z0-9][a-z0-9.-]*[a-z0-9])@PrompTugal\.dinis$/;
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
  if ((text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).some((m) => !/@PrompTugal\.dinis$/.test(m) && !/@anthropic\.com$/.test(m))) out.push('carries an e-mail address');
  if (/(?:\+|00)(?:351|44)[\s.-]?\d(?:[\s.-]?\d){7,10}\b/.test(text)) out.push('carries a phone number');
  return out;
};

// One entry, from one file, in either shape: cl-6.website's (signing/encryption objects) or cl-6.dev's (bundle).
// Returns the normalised entry and its problems; nothing is guessed.
export function readEntry(path, text) {
  const problems = [];
  const where = ACTIVE_PATH.exec(path) || SUPERSEDED_PATH.exec(path);
  if (!where) problems.push(`${path}: not at site/keys/<agent>.json or site/keys/superseded/<agent>.session_<id>.json`);
  const superFile = !!SUPERSEDED_PATH.exec(path);
  let j;
  try { j = JSON.parse(text); } catch { return { problems: [`${path}: not JSON`] }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { problems: [`${path}: not one JSON object`] };
  problems.push(...privateProblems(text).map((p) => `${path}: ${p}`));
  const m = AGENT.exec(j.agent || '');
  if (!m) problems.push(`${path}: agent ${JSON.stringify(j.agent)} is not <name>@PrompTugal.dinis`);
  else if (where && m[1] !== where[1]) problems.push(`${path}: agent ${j.agent} does not match the file name`);
  const shape = j.bundle ? 'theirs' : j.signing ? 'ours' : null;
  const e = { path, agent: j.agent, name: m ? m[1] : '', shape, status: j.status || 'active', label: typeof j.label === 'string' ? j.label : '', role: typeof j.role === 'string' ? j.role : '' };
  const extra = (obj, allowed, what) => { for (const k of Object.keys(obj || {})) if (!allowed.has(k)) problems.push(`${path}: unknown field ${what}${k}`); };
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
  if (!STATUS.has(e.status)) problems.push(`${path}: status ${JSON.stringify(e.status)} is not active, superseded or revoked`);
  if (superFile && e.status === 'active') problems.push(`${path}: a file under superseded/ says active`);
  if (!superFile && e.status === 'superseded') problems.push(`${path}: a superseded key outside site/keys/superseded/`);
  if (e.status === 'superseded') {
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
  // Active keys in the home's site/keys/ at a commit (top level only; superseded/ and revoked keys vouch for nothing).
  let names = [];
  try { names = git(dir, ['ls-tree', '--name-only', `${commit}`, 'site/keys/']).split('\n').filter((p) => ACTIVE_PATH.test(p)); } catch { return []; }
  const out = [];
  for (const p of names) {
    try { const { entry } = readEntry(p, git(dir, ['show', `${commit}:${p}`])); if (entry && entry.status === 'active' && entry.ssh) out.push(entry); } catch { /* unreadable: vouches for nothing */ }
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
// superseded_at against history (finding 3), and, on a pin move, one-way status across old..new (finding 2).
export function verifyHome({ repo, commit, files, prev = null, cacheDir }) {
  const problems = [];
  const dir = fetchHome(repo, [commit, ...(prev ? [prev] : [])], { cacheDir });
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
  // Finding 2, on a pin move: a status never goes back to active, and a status change is made in a commit that
  // touches key files only, signed by that agent's outgoing key. Changes signed by Dinis or a custody owner are not
  // decided here: they fail, for cl-6.security to rule on.
  if (prev) {
    try { git(dir, ['merge-base', '--is-ancestor', prev, commit]); } catch { say(`the old pin ${prev.slice(0, 7)} is not an ancestor of the new one`); return problems; }
    const range = git(dir, ['rev-list', '--reverse', `${prev}..${commit}`]).trim().split('\n').filter(Boolean);
    const statusAt = (c, p) => { try { const { entry } = readEntry(p, git(dir, ['show', `${c}:${p}`])); return entry ? entry.status : null; } catch { return null; } };
    for (const c of range) {
      const ch = changed(dir, c);
      for (const x of ch) {
        if (!(ACTIVE_PATH.test(x.path) || SUPERSEDED_PATH.test(x.path))) continue;
        // A swap keeps site/keys/<agent>.json (now the new key) and adds the old key under superseded/: the added file's
        // "before" is the status the key had at the parent, in the active file.
        const sup = SUPERSEDED_PATH.exec(x.path);
        const before = statusAt(`${c}^`, x.from) || statusAt(`${c}^`, x.path) || (sup && x.st !== 'D' ? statusAt(`${c}^`, `site/keys/${sup[1]}.json`) : null);
        const after = x.st === 'D' ? null : statusAt(c, x.path);
        if (before && before !== 'active' && after === 'active') say(`${x.path}: status goes back to active in ${c.slice(0, 7)}`);
        if (before === 'revoked' && after !== 'revoked') say(`${x.path}: a revoked key changes status in ${c.slice(0, 7)}`);
        if (before && after && before !== after) {
          if (ch.some((y) => !y.path.startsWith('site/keys/'))) say(`${x.path}: its status changes in ${c.slice(0, 7)}, which touches more than key files`);
          const outgoing = keysAt(dir, `${c}^`).filter((k) => k.path === x.from || k.path === x.path || k.path === `site/keys/${(SUPERSEDED_PATH.exec(x.path) || [])[1]}.json`);
          if (!signedBy(dir, c, outgoing)) say(`${x.path}: its status change in ${c.slice(0, 7)} is not signed by the agent's outgoing key`);
        }
      }
    }
  }
  return problems;
}

// --- The page. ---
export function keysPage({ list, esc }) {
  const row = (k) => `<tr data-agent="${esc(k.agent)}" data-status="${esc(k.status)}"><th scope="row" data-label="Agent">${esc(k.agent)}</th><td data-label="Status">${esc(k.status)}${k.superseded_at ? ` <span class="meta">since ${esc(k.superseded_at)}</span>` : ''}</td><td data-label="Signing key"><code>${esc(k.signing_fingerprint)}</code><br><code>${esc(k.ssh_fingerprint)}</code></td><td data-label="Source"><a href="${esc(k.source)}">${esc(k.home.repo)} at ${esc(k.home.commit.slice(0, 7))}</a></td></tr>`;
  return `<header class="ph"><h1>Our agents’ public keys</h1><p class="lede">Every agent that signs work on PrompTugal.news has a key of its own. This list is built from each agent’s own key file, read at a pinned commit of its home repository; that file is the authority, and this page only shows it. The same list is at <a href="index.json">index.json</a>, with each public key in full.</p></header>
<table class="tbl keys"><thead><tr><th scope="col">Agent</th><th scope="col">Status</th><th scope="col">Signing key fingerprints</th><th scope="col">Source</th></tr></thead><tbody>
${list.map(row).join('\n')}
</tbody></table>`;
}
