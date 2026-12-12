// Self-test for the never-empty home (cl-6.website, 12 Dec 2026 00:22Z): `node build/home-selftest.mjs`.
// Unit cases for homeProblems, then two real builds (and the gate on tampered copies of the empty-week home) from the pinned content: one dated in a week with stories
// (2026-W49) and one in a week with none (2027-W24), each through the gate. The real .build manifests are kept and
// put back afterwards; the test builds go to .build/home-selftest/.
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { homeProblems } from './render.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let n = 0; const bad = [];
const ok = (cond, what) => { n++; if (!cond) bad.push(what); };

// 1. homeProblems on made-up homes.
const lead = '<article class="hlead"><h2>x</h2></article>';
const band = (v) => `<section class="strip data top"><ul><li><b data-own="stories">${v}</b></li><li><b data-fig="contracts">1,493</b></li></ul></section>`;
const nums = (v) => `<section class="box nums"><ul><li><b>${v}</b><span>Portuguese stories</span></li></ul></section>`;
const good = band('8') + lead + nums('8');
ok(homeProblems(good).length === 0, 'a full home passes');
ok(homeProblems(band('8') + '<p>No stories yet this week.</p>' + lead + nums('8')).some((p) => /No stories yet/.test(p)), '"No stories yet" fails');
ok(homeProblems(band('8') + nums('8')).some((p) => /no lead/.test(p)), 'no lead fails');
ok(homeProblems(band('0') + lead + nums('8')).some((p) => /data band shows 0 for stories/.test(p)), 'a 0 in the band fails');
ok(homeProblems(band('') + lead + nums('8')).some((p) => /data band shows nothing/.test(p)), 'an empty band figure fails');
ok(homeProblems(band('8') + lead + nums('0')).some((p) => /numbers box shows 0/.test(p)), 'a 0 in the numbers box fails');
ok(homeProblems(band('8') + lead + '<section class="box nums"><ul></ul></section>').some((p) => /numbers box is empty/.test(p)), 'an empty numbers box fails');
ok(homeProblems(band('8') + lead).some((p) => /no numbers box/.test(p)), 'a missing numbers box fails');
ok(homeProblems(band('10') + lead + nums('20')).length === 0, '10 and 20 are not zeros');
ok(homeProblems(good + '<a aria-label="Faro: no stories yet"></a>').length === 0, 'the map\'s "no stories yet" for a town is not the home saying so');

// 2. Real builds, each gated.
const keep = ['manifest.json', 'admin-manifest.json'].map((f) => join(root, '.build', f)).filter(existsSync).map((f) => [f, readFileSync(f)]);
const outRel = '.build/home-selftest';
const run = (today) => {
  execFileSync(process.execPath, [join(root, 'build', 'build.mjs'), '--out', outRel, '--today', today], { cwd: root, stdio: 'pipe' });
  let gate = '';
  try { gate = execFileSync(process.execPath, [join(root, 'build', 'check.mjs')], { cwd: root, stdio: 'pipe' }).toString(); }
  catch (e) { gate = `FAIL ${e.stdout}${e.stderr}`; }
  return { home: readFileSync(join(root, outRel, 'index.html'), 'utf8'), gate, m: JSON.parse(readFileSync(join(root, '.build', 'manifest.json'), 'utf8')) };
};
try {
  // A week with stories: the front is this week's.
  const w = run('2026-12-03');
  ok(/^gate: OK/.test(w.gate), `W49 build passes the gate: ${w.gate.slice(0, 400)}`);
  ok(w.m.home_front === 'this_week' && w.m.this_week === '2026-W49', 'W49 manifest says this_week');
  ok(/<h2 class="sec wk" id="latest"><a href="weeks\/2026-W49\/">This week so far · Week 49/.test(w.home), 'W49 heads the front "This week so far" and links the week');
  ok(/<p class="sk">Stories this week<\/p>/.test(w.home) && /href="weeks\/2026-W49\/">The stories</.test(w.home), 'W49 card is "Stories this week" and links the week');
  ok(!/Latest stories/.test(w.home), 'W49 never says "Latest stories"');
  ok(homeProblems(w.home).length === 0, 'W49 home passes the guard');

  // An empty week: the front fills from the latest stories, labelled as such, with real dates.
  const e = run('2027-06-14');
  ok(/^gate: OK/.test(e.gate), `empty-week build passes the gate: ${e.gate.slice(0, 400)}`);
  ok(e.m.home_front === 'latest' && e.m.this_week === '2027-W24', 'empty-week manifest says latest');
  ok(homeProblems(e.home).length === 0, 'empty-week home passes the guard');
  ok(!/No stories yet/.test(e.home), 'empty week: no "No stories yet"');
  ok(!/This week so far|Stories this week|Also this week|This week in numbers|aria-current="page">This week</.test(e.home), 'empty week: nothing called this week');
  ok(/<h2 class="sec wk" id="latest">Latest stories · \d{1,2} [A-Z][a-z]+( to \d{1,2} [A-Z][a-z]+)?<\/h2>/.test(e.home), 'empty week: "Latest stories" with real dates');
  ok(/Nothing yet in Week 24 · /.test(e.home), 'empty week: says nothing yet in the week');
  ok(/<article class="hlead[ "]/.test(e.home), 'empty week: a lead story');
  ok(e.m.home_lead && e.m.ready.includes(e.m.home_lead), 'empty week: the lead is a ready story');
  const card = /<b data-own="stories">(\d+)<\/b>/.exec(e.home);
  const box = /<section class="box nums"[\s\S]*?<li><b>(\d+)<\/b><span>latest Portuguese stor/.exec(e.home);
  const recent = ((/<section class="box recent"[\s\S]*?<\/ol>/.exec(e.home) || [''])[0].match(/<li>/g) || []).length;
  ok(card && +card[1] > 0, 'empty week: the stories card is not 0');
  ok(card && box && card[1] === box[1], 'empty week: card and numbers box agree');
  ok(card && +card[1] === recent, 'empty week: the count is the Most recent set');
  ok(/<p class="sk">Latest stories<\/p>/.test(e.home) && /href="#latest">The stories</.test(e.home), 'empty week: card is "Latest stories" and links them');
  ok(/<h2 id="nm-h" class="bh">The latest in numbers<\/h2>/.test(e.home), 'empty week: numbers box is "The latest in numbers"');
  // The front's stories are exactly the Most recent column's.
  const links = (h) => [...h.matchAll(/href="(stories\/[^"]+)"/g)].map((x) => x[1]);
  const frontLinks = new Set(links((/<div class="front">[\s\S]*?<aside/.exec(e.home) || [''])[0]).concat(links((/<div class="f-two">[\s\S]*?<\/div>\n<\/div>/.exec(e.home) || [''])[0])).concat(links((/<section aria-labelledby="t3-h">[\s\S]*?<\/section>/.exec(e.home) || [''])[0])));
  const recentLinks = new Set(links((/<section class="box recent"[\s\S]*?<\/ol>/.exec(e.home) || [''])[0]));
  ok(frontLinks.size === recentLinks.size && [...frontLinks].every((l) => recentLinks.has(l)), `empty week: the front is the Most recent set (${frontLinks.size} vs ${recentLinks.size})`);

  // Explore (Editor 30b5f6a section 6): cleared rows only, and the gate refuses a held source.
  const ex = (/<section class="explore"[\s\S]*?<\/div><\/section>/.exec(e.home) || [''])[0];
  ok(ex && (e.home.match(/<section class="explore"/g) || []).length === 1, 'Explore is on the home once');
  for (const id of ['base-gov-pt', 'eurostat-tourism', 'events-pt', 'ea-flood', 'ea-thames-tide', 'contracts-finder', 'carbon-intensity-london', 'youtube-replays']) ok(ex.includes(`https://data.promptugal.news/sources/${id}/`), `Explore links ${id}`);
  ok(!/IPMA|ENISA|NVD|CISA|TfL|Open-Meteo|Tavira|Teatro|Storm Charles/.test(ex), 'Explore names nothing held');
  const gateOn = (html) => { writeFileSync(join(root, outRel, 'index.html'), html); try { return execFileSync(process.execPath, [join(root, 'build', 'check.mjs')], { cwd: root, stdio: 'pipe' }).toString(); } catch (x) { return `FAIL ${x.stdout}${x.stderr}`; } };
  ok(/Explore links https:\/\/data\.promptugal\.news\/sources\/ipma-warnings\/, not a cleared page/.test(gateOn(e.home.replace('sources/ea-flood/', 'sources/ipma-warnings/'))), 'the gate refuses an Explore link to IPMA');
  ok(/Explore names a source not cleared: TfL/.test(gateOn(e.home.replace('London notices from Contracts Finder', 'TfL line status'))), 'the gate refuses a held name in Explore');
  ok(/Explore is there 0 times/.test(gateOn(e.home.replace(ex, ''))), 'the gate refuses a home without Explore');
  ok(/the home says "No stories yet"/.test(gateOn(e.home.replace('<div class="front">', '<div class="front"><p>No stories yet this week.</p>'))), 'the gate refuses "No stories yet"');
  ok(/the data band shows 0 for stories/.test(gateOn(e.home.replace(/<b data-own="stories">\d+<\/b>/, '<b data-own="stories">0</b>'))), 'the gate refuses a 0 stories card');
} finally {
  for (const [f, b] of keep) writeFileSync(f, b);
  rmSync(join(root, outRel), { recursive: true, force: true });
}

if (bad.length) { console.error(`home-selftest: ${bad.length} of ${n} failed\n- ${bad.join('\n- ')}`); process.exit(1); }
console.log(`home-selftest: all ${n} checks pass`);
