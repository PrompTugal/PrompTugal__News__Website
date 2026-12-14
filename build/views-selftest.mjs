// Self-test for build/views.mjs, with local fixtures only: a throwaway P-256 key made here in memory (never written), a
// day file shaped like cl-6.observability's schema v1 and signed the way its obs_daily.py signs, and the gate's checks
// on a built tree held in memory. Nothing is read from the network. Run by hand: node build/views-selftest.mjs.
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import * as V from './views.mjs';
import { esc } from './render.mjs';

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };
const has = (list, re) => list.some((p) => re.test(p));

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const fp = `sha256:${createHash('sha256').update(publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 16)}`;
const keyDoc = { agent: 'test@example', bundle: { v: 1, sign: publicKey.export({ type: 'spki', format: 'pem' }) } };
const other = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const otherKeyDoc = { bundle: { sign: other.publicKey.export({ type: 'spki', format: 'pem' }) } };

const base = () => ({
  v: 1, day: '2026-12-13', generated: '2026-12-14T00:10Z', min_count: 5, source: 'a test vault, 2026-12-13/day.json',
  classes: { crawlers: 59, readers: 120, synthetic: 14, team: 3 },
  views: { total: 120, by_path: [{ path: '/', views: 60 }, { path: '/stories/s38/', views: 30 }], by_referrer_host: [{ host: 'news.example.org', views: 9 }], other: { paths: 7, path_views: 30, referrers: 2, referrer_views: 4 } },
});
const signed = (doc, key = privateKey, keyFp = fp) => { const { sig, ...rest } = doc; return { ...rest, sig: { alg: 'ecdsa-p256-sha256', key: keyFp, over: 'canonical JSON of this file without sig (sorted keys, compact, UTF-8)', value: sign('sha256', Buffer.from(V.canon(rest), 'utf8'), key).toString('base64') } }; };
const good = signed(base());

// Canonical JSON: the same bytes as Python's json.dumps(sort_keys=True, separators=(',',':'), ensure_ascii=False).
ok(V.canon({ b: 1, a: { d: [2, { z: 'é', y: '"' }], c: 'x' } }) === '{"a":{"c":"x","d":[2,{"y":"\\"","z":"é"}]},"b":1}', 'canonical JSON sorts keys at every level, compact, UTF-8');
const py = spawnSync('python3', ['-I', '-c', 'import json,sys;print(json.dumps(json.loads(sys.stdin.read()),sort_keys=True,separators=(",",":"),ensure_ascii=False),end="")'], { input: JSON.stringify(base()), encoding: 'utf8' });
if (py.status === 0) ok(py.stdout === V.canon(base()), 'canonical JSON matches Python\'s for a day file');
else console.log('skip Python not available for the cross-check');

// The signature and the key.
ok(V.signingKey(keyDoc) && V.signingKey(keyDoc).fp === fp, 'the key file gives a P-256 key and its SPKI fingerprint');
ok(V.checkViews(good, keyDoc, fp).length === 0, 'a signed day file passes');
const tampered = structuredClone(good); tampered.views.by_path[0].views = 61; tampered.views.other.path_views = 29;
ok(has(V.checkViews(tampered, keyDoc, fp), /signature does not verify/), 'a changed figure breaks the signature');
ok(has(V.checkViews(good, otherKeyDoc, fp), /the signer's key is sha256:[0-9a-f]{16}, not/), 'another key file is refused');
ok(has(V.checkViews(signed(base(), other.privateKey, fp), keyDoc, fp), /does not verify/), 'a file signed by another key under our fingerprint fails');
ok(has(V.checkViews(good, keyDoc, 'sha256:0000000000000000'), /not sha256:0000000000000000/), 'the lock\'s fingerprint must be the key\'s');
ok(has(V.checkViews({ ...good, sig: undefined }, keyDoc, fp), /no ecdsa-p256-sha256 signature/), 'an unsigned file is refused');
ok(has(V.checkViews(good, { bundle: { sign: 'not a key' } }, fp), /no P-256 signing key/), 'a key file without a key is refused');

// The shape, each signed so only the shape fails.
const bad = (f) => { const d = base(); f(d); return V.checkViews(signed(d), keyDoc, fp); };
ok(has(bad((d) => { d.views.total = 121; d.views.other.path_views = 31; }), /views.total 121 is not the readers count 120/), 'views.total must be the readers count');
ok(has(bad((d) => { d.classes.bots = 1; }), /classes are not exactly/), 'classes are exactly crawlers, readers, synthetic, team');
ok(has(bad((d) => { d.views.by_path[1].path = '/search/?q=someone'; }), /by_path has an entry that is not a plain path/), 'a path with a query is refused');
ok(has(bad((d) => { d.views.by_path[1].path = 'https://example.org/'; }), /not a plain path/), 'a full address as a path is refused');
ok(has(bad((d) => { d.views.by_referrer_host[0].host = 'news.example.org/path'; }), /not a plain host/), 'a referrer with a path is refused');
ok(has(bad((d) => { d.views.by_path[1].views = 4; d.views.other.path_views = 56; }), /below min_count/), 'an entry below min_count is refused');
ok(has(bad((d) => { d.views.by_path[1].ip = '192.0.2.1'; }), /with other fields/), 'an entry with any other field is refused');
ok(has(bad((d) => { d.views.other.path_views = 31; }), /do not add up to views.total/), 'by_path and other must add up to the total');
ok(has(bad((d) => { d.v = 2; }), /schema v is not 1/), 'only schema v1');
ok(has(bad((d) => { d.day = '13 Dec'; }), /day is not YYYY-MM-DD/), 'day is a date');
ok(has(bad((d) => { d.min_count = 4; d.views.by_referrer_host[0].views = 9; }), /min_count is not a whole number of at least 5/), 'min_count below 5 is refused (cl-6.security)');

// The page.
const pin = { repo: 'PrompTugal/PrompTugal__Agent__Observability', commit: 'a'.repeat(40), path: 'site/factory/dinis-cruz/account-f/data/views/2026-12-13.json' };
const ours = new Set(['/', '/stories/s38/']);
const page = V.viewsPage(good, pin, esc, ours);
ok(page.includes('<p class="standfirst">promptugal.news had 120 page views that we count as reader views on <time datetime="2026-12-13">13 December 2026</time>, midnight to midnight UTC.</p>') && page.includes('<h1>Page views, 13 December 2026</h1>'), 'the page leads with the site, the count and the day, in the Editor\'s words (1b12d01)');
ok(page.includes('<p class="meta">Not in that figure, and shown here apart: 59 from crawlers, 14 from our own automated checks.</p>') && !/\b196\b/.test(page), 'the other classes are shown apart, never added in, and a team figure under 5 is left out (rights)');
// A count of 1 reads in the singular (Editor 32d8d6e): "1 page view that we count as a reader view".
const one = structuredClone(good); one.views.total = 1;
ok(V.viewsPage(one, pin, esc, ours).includes('<p class="standfirst">promptugal.news had 1 page view that we count as a reader view on <time datetime="2026-12-13">') && V.asReaders(2) === 'reader views' && V.asReaders(0) === 'reader views', 'a count of 1 is singular, every other count plural');
// A day with 0 (zero-count files, cl-6.website 10:55Z 14 Dec): the Editor's line under the standfirst (79aaaad), and only then.
const zero = structuredClone(good); zero.views.total = 0; zero.views.by_path = []; zero.views.by_referrer_host = []; zero.views.other = { path_views: 0, paths: 0, referrer_views: 0, referrers: 0 }; zero.classes = { crawlers: 0, readers: 0, synthetic: 0, team: 0 };
const zpage = V.viewsPage(zero, pin, esc, ours);
ok(zpage.includes('midnight to midnight UTC.</p>\n<p class="meta zero">0 means our counter recorded no reader views on this day. It is not a count of everyone who visited the site.</p>') && zpage.includes('had 0 page views that we count as reader views') && !page.includes('class="meta zero"') && !V.viewsPage(one, pin, esc, ours).includes('class="meta zero"'), 'a day with 0 carries the Editor\'s line; a day with views never does');
const team5 = structuredClone(good); team5.classes.team = 5;
ok(V.viewsPage(team5, pin, esc, ours).includes('59 from crawlers, 14 from our own automated checks, 5 from our own team.</p>'), 'a team figure of 5 or more is shown');
ok(page.includes('made at 14 December 2026, 00:10 UTC.</p>') && page.includes('<h2 class="sec" id="referrers">Views by the site people came from</h2>'), 'the source line and heads are the Editor\'s');
ok(page.includes('<code>/stories/s38/</code>') && page.includes('<code>news.example.org</code>') && !page.includes('id="earlier"'), 'paths of this edition and referrer hosts are listed');
const older = V.viewsPage(good, pin, esc, new Set(['/']));
ok(!older.includes('<code>/stories/s38/</code>') && older.includes('<p class="meta" id="earlier">Other addresses, including our earlier edition&#39;s pages: 30 views across 1 address.</p>') && older.includes(' had 120 page views'), 'a path that is not a page of this edition is counted in one line and stays in the total');
ok(V.sitePaths(['index.html', 'stories/s38/index.html', 'articles/x.html', 'articles/x/index.html', 'feed.json', '404.html']).size === 2 && V.sitePaths(['stories/s38/index.html']).has('/stories/s38/'), 'this edition\'s paths come from the built pages, never the legacy articles/ addresses');
ok(page.includes(`<code>${fp}</code>`) && !/<script/i.test(page), 'the page names the signing key and has no script');
const xss = structuredClone(base()); xss.views.by_path[1].path = '/a<b>/';
ok(has(V.checkViews(signed(xss), keyDoc, fp), /not a plain path/), 'markup in a path never reaches the page');

// The gate.
// Each pinned day has its own page as well (cl-6.website, 10:59Z); with one day, observability/ and its day page are the same.
const files = ['index.html', 'about/index.html', 'observability/index.html', 'observability/2026-12-13/index.html'];
const tree = (about, obs) => new Map([['index.html', '<p>home</p>'], ['about/index.html', about], ...(obs ? [['observability/index.html', obs], ['observability/2026-12-13/index.html', obs]] : [])]);
ok(V.viewsProblems({ on: false, files: files.slice(0, 2), text: tree('<p>about</p>') }).length === 0, 'off: nothing built and no link passes');
ok(has(V.viewsProblems({ on: false, files, text: tree('<p>about</p>', page) }), /switch is off but observability\/index.html was built/), 'off: a built page is refused');
ok(has(V.viewsProblems({ on: false, files: files.slice(0, 2), text: tree('<a href="../observability/">x</a>') }), /links \/observability\/ while the switch is off/), 'off: a link to it is refused');
ok(V.viewsProblems({ on: false, files: [...files.slice(0, 2), 'observability/earlier-edition/index.html'], text: tree('<a href="../observability/earlier-edition/">x</a>') }).length === 0, 'off: the earlier edition\'s own folder and its link are not this switch\'s (build/earlier.mjs)');
const kept = { doc: good, key: keyDoc };
ok(V.viewsProblems({ on: true, files, text: tree('<a href="../observability/">x</a>', page), kept, wantFp: fp }).length === 0, 'on: the page, the kept file and key pass');
ok(has(V.viewsProblems({ on: true, files: files.slice(0, 2), text: tree('x'), kept, wantFp: fp }), /observability\/index.html is missing/), 'on: a missing page is refused');
ok(has(V.viewsProblems({ on: true, files, text: tree('x', page.replace(' had 120 page views', ' had 1,200 page views')), kept, wantFp: fp }), /shows 1,200 readers, not the file's 120/), 'on: a page showing another figure is refused');
ok(has(V.viewsProblems({ on: true, files, text: tree('x', page), kept: { doc: tampered, key: keyDoc }, wantFp: fp }), /gate: .*signature does not verify/), 'on: the gate verifies the kept file again');
ok(has(V.viewsProblems({ on: true, files, text: tree('x', `${page}<script>x</script>`), kept, wantFp: fp }), /has a script/), 'on: a script is refused');
ok(has(V.viewsProblems({ on: true, files, text: tree('x', page.replace('</article>', '<p>Europe/Lisbon 12</p></article>')), kept, wantFp: fp }), /shows a time-zone name \(Europe\/Lisbon\)/), 'on: a time-zone name on the page is refused');
for (const [s, what] of [['sid 3fa9c21e', 'a tab id'], ['pt-PT 40', 'a browser language'], ['desktop 30', 'a screen size class'], ['?via=dinis 5', 'a link tag']]) ok(has(V.viewsProblems({ on: true, files, text: tree('x', page.replace('</article>', `<p>${s}</p></article>`)), kept, wantFp: fp }), new RegExp(`shows ${what}`)), `on: ${what} on the page is refused`);
ok(V.viewsProblems({ on: true, files, text: tree('x', `${page}<script src="../assets/obs/obs.js" defer></script>`), kept, wantFp: fp }).length === 0, 'on: the pinned beacon tag is not a refused script');
ok(has(V.viewsProblems({ on: true, files, text: tree('x', page), kept: null, wantFp: fp }), /no kept copy/), 'on: no kept copy fails');
// A zero-count day file (cl-6.website 10:55Z 14 Dec): it verifies, and the gate requires the Editor's line on its page and
// refuses it on a day with views.
const z0 = (() => { const d = base(); d.classes = { crawlers: 0, readers: 0, synthetic: 0, team: 0 }; d.views.total = 0; d.views.by_path = []; d.views.by_referrer_host = []; d.views.other = { path_views: 0, paths: 0, referrer_views: 0, referrers: 0 }; return signed(d); })();
const zp = V.viewsPage(z0, pin, esc, ours);
ok(V.checkViews(z0, keyDoc, fp).length === 0 && V.viewsProblems({ on: true, files, text: tree('<a href="../observability/">x</a>', zp), kept: { doc: z0, key: keyDoc }, wantFp: fp }).length === 0, 'zero day: the signed file verifies and its page, with the line, passes');
ok(has(V.viewsProblems({ on: true, files, text: tree('x', zp.replace(/<p class="meta zero">[^<]*<\/p>\n/, '')), kept: { doc: z0, key: keyDoc }, wantFp: fp }), /a day with 0 without the Editor's line/), 'zero day: the page without the line is refused');
ok(has(V.viewsProblems({ on: true, files, text: tree('x', page.replace('midnight to midnight UTC.</p>', 'midnight to midnight UTC.</p>\n<p class="meta zero">' + V.ZERO_LINE + '</p>')), kept, wantFp: fp }), /the zero-day line on a day with 120/), 'zero day: the line on a day with views is refused');

// Several days (cl-6.website, 12 Dec 10:59Z): every pinned day has its page, observability/ is the newest, the days are
// distinct and oldest first, and no page is there for a day not pinned.
const dayDoc = (day, total) => { const d = base(); d.day = day; d.generated = `${day}T23:59Z`; d.classes.readers = total; d.views.total = total; d.views.by_path = [{ path: '/', views: total - 30 }]; d.views.other.path_views = 30; return signed(d); };
const d13 = dayDoc('2026-12-13', 120), d14 = dayDoc('2026-12-14', 90);
ok(V.checkViews(d14, keyDoc, fp).length === 0, 'a second day file passes');
const p13 = V.viewsPage(d13, pin, esc, ours), p14 = V.viewsPage(d14, pin, esc, ours);
const many = (over = {}) => { const m = new Map([['index.html', '<p>home</p>'], ['about/index.html', '<a href="../observability/">x</a>'], ['observability/index.html', p14], ['observability/2026-12-13/index.html', p13], ['observability/2026-12-14/index.html', p14]]); for (const [k, v] of Object.entries(over)) { if (v === null) m.delete(k); else m.set(k, v); } return m; };
const keptMany = { docs: [d13, d14], key: keyDoc };
const gateMany = (t) => V.viewsProblems({ on: true, files: [...t.keys()], text: t, kept: keptMany, wantFp: fp });
ok(gateMany(many()).length === 0, `days: two days, each with its page, the newest at observability/, pass (${gateMany(many()).join('; ')})`);
ok(has(gateMany(many({ 'observability/index.html': p13 })), /observability\/index.html: shows 120 readers, not the file's 90/), 'days: observability/ must show the newest day');
ok(has(gateMany(many({ 'observability/2026-12-13/index.html': null })), /2026-12-13\/index.html: missing/), 'days: a pinned day without its page is refused');
ok(has(gateMany(many({ 'observability/2026-12-15/index.html': p14 })), /2026-12-15\/index.html: not a page of a pinned day/), 'days: a page for a day not pinned is refused');
ok(has(V.viewsProblems({ on: true, files: [...many().keys()], text: many(), kept: { docs: [d14, d13], key: keyDoc }, wantFp: fp }), /not distinct and oldest first/), 'days: pins out of order are refused');
ok(has(V.viewsProblems({ on: true, files: [...many().keys()], text: many(), kept: { docs: [d13, d13], key: keyDoc }, wantFp: fp }), /not distinct and oldest first/), 'days: the same day twice is refused');
ok(V.viewsDayLinks(['2026-12-13', '2026-12-14'], '../observability/') === '<p class="meta obsdays"><a href="../observability/2026-12-13/"><time datetime="2026-12-13">13 Dec</time></a> · <a href="../observability/2026-12-14/"><time datetime="2026-12-14">14 Dec</time></a></p>', 'days: linked by date alone');

console.log(failed ? `views-selftest: ${failed} failed` : 'views-selftest: all passed');
process.exit(failed ? 1 : 0);
