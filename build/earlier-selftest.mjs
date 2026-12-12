// Self-test for build/earlier.mjs, with local fixtures only: a throwaway P-256 key made here in memory (never written), 29
// day files shaped like cl-6.observability's schema v1 and signed as views-selftest signs them, and the gate's checks on a
// built tree held in memory. Nothing is read from the network. Run by hand: node build/earlier-selftest.mjs.
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import * as E from './earlier.mjs';
import { canon } from './views.mjs';
import { esc } from './render.mjs';

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };
const has = (list, re) => list.some((p) => re.test(p));

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const fp = `sha256:${createHash('sha256').update(publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 16)}`;
const key = { bundle: { v: 1, sign: publicKey.export({ type: 'spki', format: 'pem' }) } };
const signed = (doc) => { const { sig, ...rest } = doc; return { ...rest, sig: { alg: 'ecdsa-p256-sha256', key: fp, over: 'canonical JSON of this file without sig (sorted keys, compact, UTF-8)', value: sign('sha256', Buffer.from(canon(rest), 'utf8'), privateKey).toString('base64') } }; };
const dayDoc = (day, i) => {
  const by_path = i === 15 ? [] : [{ path: '/', views: 20 + i }, { path: '/articles/a-story.html', views: 11 }, { path: '/articles/', views: 6 }, { path: '/admin/', views: 5 }, { path: '/index.html', views: 5 }];
  const listed = by_path.reduce((n, r) => n + r.views, 0), other = { paths: 9, path_views: 30, referrers: 1, referrer_views: 2 };
  return signed({ v: 1, day, generated: `${day}T23:59Z`, min_count: 5, source: 'a test vault', classes: { crawlers: 3, readers: listed + 30, synthetic: 2, team: 0 }, views: { total: listed + 30, by_path, by_referrer_host: [], other } });
};
const days = E.earlierDays();
ok(days.length === 29 && days[0] === '2026-11-06' && days[28] === '2026-12-04', 'the period is 29 days, 6 November to 4 December 2026');
const docs = days.map(dayDoc);
ok(E.earlierFileProblems(docs, key, fp).length === 0, 'the 29 signed files pass');
ok(has(E.earlierFileProblems(docs.slice(1), key, fp), /not exactly one per day/), 'a missing day is refused');
const tampered = structuredClone(docs); tampered[3].views.by_path[0].views += 1; tampered[3].views.other.path_views -= 1;
ok(has(E.earlierFileProblems(tampered, key, fp), /signature does not verify/), 'a changed figure breaks its signature');

// Sections: first segment only, the root as "home page"; folded and odd sections go to the other line.
const s = E.sections(docs[0]);
ok(JSON.stringify(s.rows) === JSON.stringify([{ label: 'home page', views: 20 }, { label: 'articles', views: 17 }]), 'rows are first sections, summed, the root as "home page"');
ok(s.otherViews === 40 && s.otherPaths === 11, 'admin and a root file are not named: counted in the other line');

// The pages and the gate, on a tree in memory.
const pin = (d) => ({ repo: 'PrompTugal/PrompTugal__Agent__Observability', commit: 'f'.repeat(40), path: `site/views/${d}.json` });
const tree = (over = {}) => {
  const m = new Map([['index.html', '<p>home</p>'], [`${E.EARLIER_DIR}index.html`, E.earlierIndex(docs, esc)], ...docs.map((d) => [`${E.EARLIER_DIR}${d.day}/index.html`, E.earlierDay(d, pin(d.day), esc)])]);
  for (const [k, v] of Object.entries(over)) m.set(k, typeof v === 'function' ? v(m.get(k)) : v);
  return m;
};
const files = (t) => [...t.keys()];
const kept = { docs, key };
const gate = (t) => E.earlierProblems({ on: true, files: files(t), text: t, kept, wantFp: fp });
const t0 = tree();
ok(gate(t0).length === 0, `on: the built pages pass (${gate(t0).join('; ')})`);
const idx = t0.get(`${E.EARLIER_DIR}index.html`), d0 = t0.get(`${E.EARLIER_DIR}2026-11-06/index.html`);
ok(idx.includes(`day by day: ${docs.reduce((n, d) => n + d.views.total, 0).toLocaleString('en-GB')} views that we count as reader views over 29 days.`), 'the index standfirst sums the 29 files');
ok(idx.includes(esc(E.EARLIER_METHOD)) && idx.includes(E.EARLIER_NEW_SITE), 'the index carries the method line and the new-site line');
ok(!/admin|index\.html|\/articles\//.test(d0.replace(/<[^>]+>/g, ' ')), 'a day page names no old address and no folded section');
ok(E.earlierDay(docs[15], pin(docs[15].day), esc).includes('No section reached 5 views.'), 'a day with no listed address says no section reached 5');
const one = { day: '2026-12-04', generated: '2026-12-05T00:00Z', min_count: 5, sig: { key: fp }, views: { total: 1, by_path: [], other: { paths: 1, path_views: 1, referrers: 0, referrer_views: 0 } } };
const onePage = E.earlierDay(one, pin(one.day), esc);
ok(onePage.includes('had 1 page view that') && onePage.includes('pages: 1 view across 1 address.'), 'one view reads in the singular (cl-6.website, 03:41Z)');
const D = `${E.EARLIER_DIR}2026-11-06/index.html`;
ok(has(gate(tree({ [D]: (p) => p.replace('</article>', '<p>We had your consent.</p></article>') })), /says "consent"/), 'the gate refuses "consent" for that period');
ok(has(gate(tree({ [D]: (p) => p.replace('</article>', '<p>Readers agreed.</p></article>') })), /says "agreed"/), 'the gate refuses "agreed"');
ok(has(gate(tree({ [D]: (p) => p.replace('</article>', '<p>Europe/Lisbon</p></article>') })), /time-zone name/), 'the gate refuses a time-zone name');
ok(has(gate(tree({ [D]: (p) => p.replace('</article>', '<p>/articles/a-story.html</p></article>') })), /names the old address \/articles\/a-story\.html/), 'the gate refuses an old address by name');
ok(has(gate(tree({ [D]: (p) => p.replace('<th scope="row">articles</th>', '<th scope="row">articles/a</th>') })), /not one plain section/), 'the gate refuses a row with a slash');
ok(has(gate(tree({ [D]: (p) => p.replace('had 77 page views', 'had 78 page views') })), /shows 78 views, not the file's 77/), 'the gate refuses a day figure that is not the file\'s');
ok(has(gate(tree({ [D]: (p) => p.replace('<td>17</td>', '<td>18</td>') })), /do not add up/), 'the gate refuses rows that do not add up to the file');
ok(has(gate(tree({ [D]: (p) => `${p}<script>x()</script>` })), /has a script/), 'the gate refuses a script');
ok(gate(tree({ [D]: (p) => `${p}<script src="../../../assets/obs/obs.js" defer></script>` })).length === 0, 'the pinned beacon tag is not a refused script');
ok(has(E.earlierProblems({ on: true, files: files(t0), text: t0, kept: null, wantFp: fp }), /no kept copy/), 'on: no kept copy fails');
ok(has(E.earlierProblems({ on: false, files: files(t0), text: t0, kept: null, wantFp: fp }), /switch is off but/), 'off: any page there is refused');
ok(has(E.earlierProblems({ on: false, files: ['about/index.html'], text: new Map([['about/index.html', `<a href="../${E.EARLIER_DIR}">x</a>`]]), kept: null, wantFp: fp }), /links \/observability\/earlier-edition\/ while the switch is off/), 'off: a link to it is refused');
ok(E.earlierDayLinks('../x/').split('<a ').length === 30 && E.earlierDayLinks('../x/').includes('<a href="../x/2026-11-06/"><time datetime="2026-11-06">6 Nov</time></a>'), 'the /about/ day links: 29 dates, no other words');

console.log(failed ? `earlier-selftest: ${failed} failed` : 'earlier-selftest: all passed');
process.exit(failed ? 1 : 0);
