// Self-test for the never-empty home (cl-6.website, 12 Dec 2026 00:22Z): `node build/home-selftest.mjs`.
// Unit cases for homeProblems, then two real builds (and the gate on tampered copies of the empty-week home) from the pinned content: one dated in a week with stories
// (2026-W49) and one in a week with none (2027-W24), each through the gate. The real .build manifests are kept and
// put back afterwards; the test builds go to .build/home-selftest/.
import { readFileSync, writeFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
let lastWarn = '';
import { homeProblems, NEVER_TEXT, NEVER_LINE, neverNoteProblems } from './render.mjs';
import { staleness, shapeOf, shapeDiffers, eventsStaleProblems, lagosStaleAt, dataFigures, contractsFileAt, nightsFileAt } from './data.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let n = 0; const bad = [];
const ok = (cond, what) => { n++; if (!cond) bad.push(what); };

// 1. homeProblems on made-up homes.
const lead = '<article class="hlead"><h2>x</h2></article>';
const band = (v) => `<section class="strip data top"><ul><li><b data-own="stories">${v}</b></li><li><b data-fig="contracts">1,493</b></li></ul></section>`;
const nums = (v) => `<section class="box nums"><ul><li><b>${v}</b><span>Portuguese stories</span></li></ul></section>`;
const good = band('8') + lead + nums('8');
ok(homeProblems(good).length === 0, 'a full home passes');
ok(homeProblems(band('8') + '<p>No stories yet this week.</p>' + lead + nums('8')).some((p) => /says there are no stories/.test(p)), '"No stories yet" fails');
ok(homeProblems(band('8') + nums('8')).some((p) => /no lead/.test(p)), 'no lead fails');
ok(homeProblems(band('0') + lead + nums('8')).some((p) => /data band shows 0 for stories/.test(p)), 'a 0 in the band fails');
ok(homeProblems(band('') + lead + nums('8')).some((p) => /data band shows nothing/.test(p)), 'an empty band figure fails');
ok(homeProblems(band('8') + lead + nums('0')).some((p) => /numbers box shows 0/.test(p)), 'a 0 in the numbers box fails');
ok(homeProblems(band('8') + lead + '<section class="box nums"><ul></ul></section>').some((p) => /numbers box is empty/.test(p)), 'an empty numbers box fails');
ok(homeProblems(band('8') + lead).some((p) => /no numbers box/.test(p)), 'a missing numbers box fails');
ok(homeProblems(band('10') + lead + nums('20')).length === 0, '10 and 20 are not zeros');
ok(homeProblems(good + '<a aria-label="Faro: no stories yet"></a>').length === 0, 'the map\'s "no stories yet" for a town is not the home saying so');
// Security 502b426: a data-release figure of 0 never fails (the card is left out), and with no ready stories the home
// still builds with a plain "No stories" line.
const figBand = (v) => `<section class="strip data top"><ul><li><b data-own="stories">8</b></li><li><b data-fig="contracts">${v}</b></li></ul></section>`;
ok(homeProblems(figBand('0') + lead + nums('8')).length === 0, 'a data figure of 0 is not a build failure');
ok(homeProblems(band('0') + '<p class="nostories">No stories.</p>' + nums('0'), { stories: 0 }).length === 0, 'no ready stories: the home still builds');
ok(homeProblems(band('8') + '<p class="nostories">No stories.</p>' + nums('8'), { stories: 5 }).length > 0, '"No stories" with ready stories fails');

// 2. Real builds, each gated.
const keep = ['manifest.json', 'admin-manifest.json'].map((f) => join(root, '.build', f)).filter(existsSync).map((f) => [f, readFileSync(f)]);
const outRel = '.build/home-selftest';
const run = (today) => {
  const r = spawnSync(process.execPath, [join(root, 'build', 'build.mjs'), '--out', outRel, '--today', today], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`build --today ${today} failed: ${r.stderr}`);
  lastWarn = r.stderr;
  let gate = '';
  try { gate = execFileSync(process.execPath, [join(root, 'build', 'check.mjs')], { cwd: root, stdio: 'pipe' }).toString(); }
  catch (e) { gate = `FAIL ${e.stdout}${e.stderr}`; }
  return { home: readFileSync(join(root, outRel, 'index.html'), 'utf8'), gate, m: JSON.parse(readFileSync(join(root, '.build', 'manifest.json'), 'utf8')), warn: lastWarn };
};
try {
  // A week with stories: the front is this week's.
  const w = run('2026-12-03');
  ok(/^gate: OK/.test(w.gate), `W49 build passes the gate: ${w.gate.slice(0, 400)}`);
  ok(w.m.home_front === 'this_week' && w.m.this_week === '2026-W49', 'W49 manifest says this_week');
  ok(/<p class="meta wkline"><a href="weeks\/2026-W49\/">This week so far · Week 49/.test(w.home), 'W49 heads the stories "This week so far" and links the week');
  ok(/<section id="stories" class="v3stories"/.test(w.home) && /<section class="statement"/.test(w.home), 'W49: the Home v3 statement and Stories section');
  ok(!/these are our latest stories/.test(w.home), 'W49 never says "our latest stories"');
  ok(homeProblems(w.home).length === 0, 'W49 home passes the guard');
  ok(!/\/\*/.test(w.home), 'no CSS comment is shipped (cl-6.security, 03:09Z)');
  // The three cards beside the lead are never empty while stories exist, even in a week with one story (W50: s38 only).
  const latestCards = (h) => (((/<ul class="latest"[^>]*>([\s\S]*?)<\/ul>/.exec(h) || [])[1] || '').match(/<li\b/g) || []).length;
  ok(latestCards(w.home) === 3, 'W49: three cards beside the lead');
  const w50 = run('2026-12-12');
  ok(/^gate: OK/.test(w50.gate) && w50.m.home_front === 'this_week' && latestCards(w50.home) === 3, `W50, a one-story week: three dated cards beside the lead (${latestCards(w50.home)})`);

  // An empty week: the front fills from the latest stories, labelled as such, with real dates.
  const e = run('2027-06-14');
  ok(/^gate: OK/.test(e.gate), `empty-week build passes the gate: ${e.gate.slice(0, 400)}`);
  ok(e.m.home_front === 'latest' && e.m.this_week === '2027-W24', 'empty-week manifest says latest');
  ok(homeProblems(e.home).length === 0, 'empty-week home passes the guard');
  ok(!/No stories yet/.test(e.home), 'empty week: no "No stories yet"');
  ok(!/This week so far|Stories this week|Also this week|This week in numbers|aria-current="page">This week</.test(e.home), 'empty week: nothing called this week');
  ok(/<p class="meta wkline">Nothing yet in Week 24 · [^<]*; these are our latest stories, with their own dates\.<\/p>/.test(e.home), 'empty week: says plainly these are our latest stories');
  ok(/Nothing yet in Week 24 · /.test(e.home), 'empty week: says nothing yet in the week');
  ok(/<article class="hlead[ "]/.test(e.home), 'empty week: a lead story');
  ok(e.m.home_lead && e.m.ready.includes(e.m.home_lead), 'empty week: the lead is a ready story');
  // The front: the lead and the next three, all from the latest set (the newest Portuguese stories), never a held one.
  const storyIdsIn = (h) => [...h.matchAll(/href="stories\/([a-z0-9-]+)\/"/g)].map((x) => x[1]);
  // The "From the editor" slot sits inside the Stories section (Editor cc4f0b0); it is checked on its own below.
  const stIds = storyIdsIn((/<section id="stories" class="v3stories"[\s\S]*?<\/section>/.exec(e.home.replace(/<section class="fromed"[\s\S]*?<\/section>/, '')) || [''])[0]);
  ok((e.home.match(/<section class="fromed"/g) || []).length === 1 && /<section class="fromed"[\s\S]*?href="stories\/s37\/"[\s\S]*?<p class="meta ver">Signed off by Dinis Cruz<\/p><\/article><\/section>/.test(e.home), 'From the editor: s37, once, signed off by Dinis Cruz (Editor d7d5328)');
  ok(stIds.length === 4 && new Set(stIds).size === 4 && stIds.every((id) => e.m.ready.includes(id)), `empty week: a lead and three more, all ready (${stIds.join(', ')})`);
  ok(stIds.includes(e.m.home_lead), 'empty week: the lead is in the Stories section');
  ok(!/<section class="how"/.test(e.home) && (e.home.match(/<script\b/g) || []).length === 1 && e.home.includes('<script src="assets/obs/obs.js" defer></script>'), 'Home v3: no full "How we made this" block, and no script but the passed beacon');
  ok((e.home.match(/<section class="explore"/g) || []).length === 1 && e.home.indexOf('<section class="explore"') > e.home.indexOf('id="orgs"'), 'Home v3: Explore once, under the feeds block');
  // B1 Postcard (Dinis 13:29:23Z, event ced972fc; Newsroom cda821a): the region chips in the section nav, every town in the
  // masthead's town list, the International stories only in their panel, and the decoration hidden from screen readers.
  const bm = (/<header class="bmast">[\s\S]*?<\/header>/.exec(e.home) || [''])[0];
  ok(/<nav class="secnav"[^>]*>[\s\S]*<a class="rchip" href="regions\/algarve\/" style="background:#[0-9a-f]{6}"><svg class="ic"[^>]*aria-hidden="true">/.test(bm) && bm.includes('<section class="statement"'), 'B1: region chips with their colour and icon in the section nav, and the statement in the masthead');
  const townDirs = readdirSync(join(root, outRel, 'towns'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `towns/${d.name}/`);
  const townLinks = [...((/<nav class="towns"[\s\S]*?<\/nav>/.exec(bm) || [''])[0]).matchAll(/href="([^"]*)"/g)].map(([, h]) => h);
  ok(townLinks.length === townDirs.length && townDirs.every((d) => townLinks.includes(d)), 'B1: the masthead lists every town page, and only those');
  ok([...e.home.matchAll(/<svg\b[^>]*>/g)].every(([t]) => /aria-hidden="true"/.test(t)), 'B1: every icon, pattern and divider is hidden from screen readers');
  const atc = (/<aside class="atc"[\s\S]*?<\/aside>/.exec(e.home) || [''])[0];
  ok(!atc || /<h2 class="sec" id="in-h">[\s\S]*?<a href="topics\/ai-tech-cyber\/">AI, Tech and Cyber<\/a><\/h2>/.test(atc), 'B1: the International panel heads with the topic and links its page');
  ok((e.home.match(/<p class="howline"><a href="about\/#how">How we made this →<\/a><\/p>/g) || []).length === 1, 'Home v3: one "How we made this" link to /about/#how');
  ok(/<section class="how" id="how"[ >]/.test(readFileSync(join(root, outRel, 'about', 'index.html'), 'utf8')), '/about/ carries the full "How we made this" block');
  const gateOn = (html) => { writeFileSync(join(root, outRel, 'index.html'), html); try { return execFileSync(process.execPath, [join(root, 'build', 'check.mjs')], { cwd: root, stdio: 'pipe' }).toString(); } catch (x) { return `FAIL ${x.stdout}${x.stderr}`; } };
  ok(/the home says there are no stories, with ready stories/.test(gateOn(e.home.replace('<div class="stories">', '<div class="stories"><p>No stories yet this week.</p>'))), 'the gate refuses "No stories yet"');
  ok(/the home has no lead story/.test(gateOn(e.home.replace(/<article class="hlead[\s\S]*?<\/article>/, ''))), 'the gate refuses a home without a lead');
  // Home v3's own rules (Dinis 01:52:05Z; words Editor 3d13ceb; rights 01:27Z).
  ok(/<a class="btn solid" href="mailto:agent@riskmandate\.ai">(?:<svg class="ic"[^>]*aria-hidden="true">[\s\S]*?<\/svg> )?Get in touch: agent@riskmandate\.ai<\/a>/.test(e.home), 'Join us: get in touch at agent@riskmandate.ai (B1: after a decorative icon)');
  ok(/a mailto other than agent@riskmandate.ai/.test(gateOn(e.home.replace('mailto:agent@riskmandate.ai', 'mailto:someone@example.org'))), 'the gate refuses another mailto');
  ok(/shows an e-mail address other than agent@riskmandate.ai: someone@example\.org/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">What we do</h2>', '<h2 class="sec" id="wd-h">What we do</h2><p>someone@example.org</p>'))), 'the gate refuses another address shown');
  ok(/Home v3 lacks the passed words/.test(gateOn(e.home.replace('like a songwriter', 'like a poet'))), 'the gate refuses changed words');
  ok(/says "partner"/.test(gateOn(e.home.replace('Get in touch: agent@riskmandate.ai', 'Get in touch, partner: agent@riskmandate.ai'))), 'the gate refuses "partner"');
  ok(/belongs on \/about\/ since Home v3/.test(gateOn(e.home.replace('<p class="howline">', '<section class="how"></section><p class="howline">'))), 'the gate refuses the full block back on the home');
  ok(/go together/.test(gateOn(e.home.replace(/<p class="howline">[\s\S]*?<\/p>/, ''))), 'the gate refuses the block on /about/ without the home link');
  ok(/says "download"/.test(gateOn(e.home.replace('contract facts with links to Portal BASE', 'contract facts to download'))), 'the gate refuses "download"');
  ok(/the feeds block names IPMA, which is held/.test(gateOn(e.home.replace('<ul class="feeds" aria-label="Feeds">', '<ul class="feeds" aria-label="Feeds"><li>IPMA warnings</li>'))), 'the gate refuses a held source in the feeds block');
  ok(/the feeds block lists .*not exactly the four ruled feeds/.test(gateOn(e.home.replace('<b><a href="feed.json">Our stories</a></b>', '<b>Our stories</b>'))), 'the gate refuses a changed feeds list');
  ok(/outbound link outside References: https:\/\/example\.org\//.test(gateOn(e.home.replace('<a class="btn" href="https://newsroom.sgit.ai/articles/where-journalists-start.html">', '<a class="btn" href="https://example.org/">'))), 'the gate refuses another outbound link on the home');
  ok(/a "From the editor" slot without a story that qualifies|the "From the editor" slot is not there exactly once/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', '<aside><h3>From the editor</h3></aside><h2 class="sec" id="wd-h">'))), 'the gate refuses a "From the editor" slot the record does not give');
  // Never-charged pages (cl-6.rights 90240c9, 0e1a00a): the flag needs its line once, and refuses any meter, price, advert or sponsor.
  const nev = `<article class="story" data-charge="never">${NEVER_LINE}</article>`;
  ok(!/never-charged|free for ever/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', `${nev}<h2 class="sec" id="wd-h">`))), 'a never-charged block with its line passes, the pinned beacon allowed there (cl-6.security, 03:07Z)');
  ok(/never-charged page carries a script, iframe or ins element \(only the pinned observability beacon tag is allowed there/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', `${nev}<script>x()</script><h2 class="sec" id="wd-h">`))), 'the gate refuses any other script on a never-charged page');
  ok(/shows its line 0 times/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', '<article class="story" data-charge="never"></article><h2 class="sec" id="wd-h">'))), 'the gate refuses a never-charged page without its line');
  ok(/says it is free for ever without the never-charged flag/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', `${NEVER_LINE}<h2 class="sec" id="wd-h">`))), 'the gate refuses the line without the flag');
  ok(/meter, price, advert or sponsor element \(sponsor-box\)/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', `${nev}<div class="sponsor-box">x</div><h2 class="sec" id="wd-h">`))), 'the gate refuses a sponsor element on a never-charged page');
  ok(/meter, advert or sponsor label/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', `${nev}<p>Advertisement</p><h2 class="sec" id="wd-h">`))), 'the gate refuses an advert label on a never-charged page');
  // One wording, one place (cl-6.website, 16 Dec): each published record's never_charged_note is exactly the site's line.
  ok(NEVER_LINE === '<p class="charge">This page is free and always will be.</p>', 'the never-charged line is unchanged until a new wording is recorded');
  const rec = (o) => ({ id: 'sx', publish: true, ...o });
  ok(neverNoteProblems([rec({ charge: 'never', never_charged_note: NEVER_TEXT }), rec({}), rec({ publish: false, never_charged_note: 'draft' })]).length === 0, 'a note equal to the line, no charge without a note, and a held draft all pass');
  ok(/needs never_charged_note to be exactly/.test(neverNoteProblems([rec({ charge: 'never', never_charged_note: 'Free for ever.' })]).join()), 'a never-charged record whose note differs from the line is refused');
  ok(/needs never_charged_note to be exactly/.test(neverNoteProblems([rec({ charge: 'never' })]).join()), 'a never-charged record without a note is refused');
  ok(/a never_charged_note without charge "never"/.test(neverNoteProblems([rec({ never_charged_note: NEVER_TEXT })]).join()), 'a note without charge "never" is refused');
  // Beta (the Editor, 12 Dec): the tag and line only where a ready record says beta: true.
  ok(/a Beta tag or line with no ready beta story|a Beta tag that is not on a card or a beta story's own page/.test(gateOn(e.home.replace('<p class="meta kick">', '<p class="meta kick"><span class="beta">Beta</span>'))), 'the gate refuses a Beta tag no record asks for');
  ok(/the card for [a-z0-9-]+ carries the Beta tag against its record/.test(gateOn(e.home.replace(/(<p class="meta kick">[^<]*)<\/p>/, '$1 <span class="beta">Beta</span></p>'))), 'the gate refuses a Beta tag on the card of a story that is not beta');
  ok(/a Beta tag or line with no ready beta story|a beta line off a beta story's own page/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', '<p class="betanote">Write to us.</p><h2 class="sec" id="wd-h">'))), 'the gate refuses a beta line no record carries');
  // Our legacy articles/ section stays unnamed; an address on another site whose path holds "articles/" is not ours.
  const art = (s) => gateOn(e.home.replace('<h2 class="sec" id="wd-h">', `<p>${s}</p><h2 class="sec" id="wd-h">`));
  ok(/names articles\/, which no page/.test(art('see articles/thursday-last-day-guide.html')), 'the gate refuses naming our articles/ section');
  ok(/names articles\/, which no page/.test(art('https://promptugal.news/articles/x.html')), 'the gate refuses our own articles/ address in full');
  ok(!/names articles\//.test(art('https://newsroom.sgit.ai/articles/paid-by-the-read.html')), 'an address on another site with articles/ in its path is not ours');
  ok(/names articles\/, which no page/.test(art('https://PrompTugal.news/articles/x.html')), 'our own address in capitals is still ours');
  // Contact (Editor 84cd361): the footer line on every page, and no held contact line.
  ok(e.home.includes('<p class="contact">Contact: agent@riskmandate.ai</p></footer>'), 'the footer says "Contact: agent@riskmandate.ai"');
  ok(/the footer lacks "Contact: agent@riskmandate.ai"/.test(gateOn(e.home.replace('<p class="contact">Contact: agent@riskmandate.ai</p>', ''))), 'the gate refuses a footer without the contact line');
  ok(/carries a held or outdated contact line/.test(gateOn(e.home.replace('<p class="contact">Contact: agent@riskmandate.ai</p>', '<p class="contact">Contact: agent@riskmandate.ai</p><p>Messages sent there are read by our agents.</p>'))), 'the gate refuses a held contact line');

  // Stale data (Security 07b2767): the empty-week build (14 Jun 2027) is months after the pinned reads, so it warns,
  // labels the band and shows the data's date in the masthead; a build on 12 Dec is current. The data's day is read from
  // the manifest, so a routine pin move needs no change here.
  const dDay = String(e.m.data_as_of).slice(0, 10);
  const dLong = new Date(`${dDay}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(',', '');
  ok(e.m.data_stale === true && /warning: the data cards are more than 36 hours old/.test(e.warn), 'stale data: the build warns and does not fail');
  ok(e.home.includes(`<p class="asof"><b>Data as of</b> <time datetime="${dDay}T`), 'stale data: the band says "Data as of" the oldest read');
  ok(e.home.includes(`<div class="dl"><time datetime="${dDay}">${dLong}</time>`), 'stale data: the masthead shows the data\'s date');
  ok(/the data is over 36 hours old .* but the band says data as of undefined/.test(gateOn(e.home.replace(/<p class="asof">[\s\S]*?<\/p>/, ''))), 'the gate refuses stale data without the label');
  ok(/the masthead shows 2027-06-14, not the data's date/.test(gateOn(e.home.replace(`<time datetime="${dDay}">${dLong}</time>`, '<time datetime="2027-06-14">Monday 14 June 2027</time>'))), 'the gate refuses a build-date masthead over stale data');
  // Licence chips (designer fcccfbd, part 2): one per valued card, links from the pinned bytes, and the gate refuses
  // any other link, a missing chip or a stray one.
  ok(e.home.includes('<p class="lic"><a class="chip other" rel="license noopener" href="https://dados.gov.pt/pt/datasets/66d72d488ca4b7cb2de28712/">Public domain · IMPIC, via dados.gov.pt</a></p>'), 'chips: Portal BASE links its dados.gov.pt dataset page');
  ok(e.home.includes('<p class="lic"><a class="chip other" rel="license noopener" href="https://ec.europa.eu/eurostat/en/help/copyright-notice">Eurostat · reuse authorised, source acknowledged</a></p>'), 'chips: Eurostat reuse authorised, linking its copyright notice (rights eb74836)');
  ok(!/Eurostat, CC BY|CC BY 4.0 · Eurostat/.test(e.home), 'Eurostat data are never labelled CC BY');
  ok(/Eurostat data labelled CC BY/.test(gateOn(e.home.replace('Source: Eurostat (tour_occ_nin2)', 'Source: Eurostat (tour_occ_nin2), CC BY 4.0'))), 'the gate refuses CC BY on the Eurostat cell');
  ok(e.home.includes('<p class="lic"><a class="chip facts" rel="noopener" href="https://www.cm-lagos.pt/municipio/eventos">Facts only, in our words · the source</a></p>'), 'chips: Lagos facts only, linked to the agenda');
  ok(!/<a class="chip ours"/.test(e.home), 'chips: Home v3 shows no own-count cards, so no ours chip');
  ok((e.home.match(/<p class="lic">/g) || []).length === 3 && !/<li class="dbox wx">[^]*?<p class="lic">[^]*?<\/li>/.test(e.home.match(/<li class="dbox wx">[\s\S]*?<\/li>/)[0]), 'chips: three, none on the weather card');
  ok(/the lagos card's licence chip is not exactly/.test(gateOn(e.home.replace('href="https://www.cm-lagos.pt/municipio/eventos"', 'href="https://example.com/"'))), 'the gate refuses a chip linking elsewhere');
  ok(/the nights card's licence chip is not exactly/.test(gateOn(e.home.replace('<p class="lic"><a class="chip other" rel="license noopener" href="https://ec.europa.eu/eurostat/en/help/copyright-notice">Eurostat · reuse authorised, source acknowledged</a></p>', ''))), 'the gate refuses a missing chip');
  ok(/a licence chip on a card with no value/.test(gateOn(e.home.replace('<p class="sk">Weather</p>', '<p class="sk">Weather</p><p class="lic"><a class="chip ours" rel="license noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0 · ours</a></p>'))), 'the gate refuses a chip on the weather card');
  // Corrections and Eurostat site-wide (Editor b7655a4; cl-6.rights eb74836): s33 carries its dated correction, and the
  // gate refuses Eurostat data labelled CC BY on any page, a correction line excepted.
  const s33p = join(root, outRel, 'stories', 's33', 'index.html'), s33 = readFileSync(s33p, 'utf8');
  ok(/<p class="credit">Source: Eurostat; percentages calculated by PrompTugal.news<\/p><p class="corr" data-at="2026-12-12">Correction, 12 December 2026: /.test(s33), 's33: credit corrected, dated correction under it');
  ok((s33.match(/<a href="https:\/\/ec\.europa\.eu\/eurostat\/en\/help\/copyright-notice" rel="license noopener">Eurostat, reuse authorised, source acknowledged<\/a>/g) || []).length === 3, 's33: three Eurostat references link the copyright notice');
  const gateOnPage = (p, html, orig) => { writeFileSync(p, html); try { return gateOn(e.home); } finally { writeFileSync(p, orig); } };
  ok(/stories\/s33\/index.html: Eurostat data labelled CC BY/.test(gateOnPage(s33p, s33.replace('rel="license noopener">Eurostat, reuse authorised, source acknowledged</a>', 'rel="license noopener">CC BY 4.0</a>'), s33)), 'the gate refuses a story reference labelling Eurostat CC BY');
  ok(/stories\/s33\/index.html: Eurostat data labelled CC BY/.test(gateOnPage(s33p, s33.replace('<p class="credit">Source: Eurostat;', '<p class="credit">Source: Eurostat (CC BY 4.0);'), s33)), 'the gate refuses a credit line labelling Eurostat CC BY');
  // A story without publish true never renders (cl-6.website, 12 Dec): the gate reads the pinned articles.json itself.
  const mfp = join(root, '.build', 'manifest.json'), mOrig = readFileSync(mfp, 'utf8'), mBad = JSON.parse(mOrig);
  mBad.ready.push('s36'); mBad.held = mBad.held.filter((h) => h.id !== 's36');
  writeFileSync(mfp, JSON.stringify(mBad));
  const pubGate = gateOn(e.home);
  writeFileSync(mfp, mOrig);
  ok(/story s36 has publish false but is ready/.test(pubGate) && new RegExp(`ready count ${mBad.ready.length} is not the ${mBad.ready.length - 1} stories with publish true`).test(pubGate), 'the gate refuses a publish:false story marked ready');
  ok(e.m.held.some((h) => h.id === 's36') && !e.m.ready.includes('s36') && e.m.ready.includes('s37') && !e.m.held.some((h) => h.id === 's37'), 's36 (publish false) is held; s37 (released at Editor d7d5328) is ready');
  // The feed carries its licence line (cl-6.website, 12 Dec), and the gate refuses a feed without it.
  const fp = join(root, outRel, 'feed.json'), fOrig = readFileSync(fp, 'utf8'), fj = JSON.parse(fOrig);
  ok(/^PrompTugal\.news stories\. Our text is CC BY 4\.0 \(https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/\); quotes, figures and images keep their sources' licences, linked in each story\.$/.test(fj.description) && fj.authors[0].url === 'https://promptugal.news/about/reader/' && fj._promptugal.licence === 'CC-BY-4.0', 'feed: licence line, authors and extension');
  delete fj.description;
  ok(/feed\.json: description is not/.test(gateOnPage(fp, JSON.stringify(fj), fOrig)), 'the gate refuses a feed without its licence line');
  // Newest first (cl-6.website, 12 Dec): the build's feed is in non-increasing date order, and the gate refuses one that is not.
  const fd = JSON.parse(fOrig).items.map((it) => it.date_published);
  ok(fd.length > 1 && fd.every((d, i) => i === 0 || d <= fd[i - 1]), 'feed: items newest first');
  const rev = JSON.parse(fOrig); rev.items.reverse();
  ok(/feed\.json: items are not newest first/.test(gateOnPage(fp, JSON.stringify(rev), fOrig)), 'the gate refuses a feed that is not newest first');
  const c = run('2026-12-12');
  ok(/^gate: OK/.test(c.gate), `12 Dec build passes the gate: ${c.gate.slice(0, 400)}`);
  ok(c.m.data_stale === false && !/<p class="asof">/.test(c.home) && !/warning:/.test(c.warn), 'current data: no label, no warning');
  ok(/<div class="dl"><time datetime="2026-12-12">Saturday 12 December 2026<\/time>/.test(c.home), 'current data: the masthead shows the build date');
  // Each card's own label (cl-6.website, 18:15Z 13 Dec, 07:11Z 15 Dec and 07:39Z 17 Dec), from the pinned bytes: the contracts
  // card always says "Data as of" its IMPIC file's date; the Eurostat card says it only when its file is over 36 hours older
  // than the build; the events card, with no file date, says nothing. Which cards are old follows the pins, so the
  // expectation is worked out from them, not written in.
  const pinsJ = JSON.parse(readFileSync(join(root, 'content.lock.json'), 'utf8'));
  const pinned = (k) => JSON.parse(readFileSync(join(root, '.build', 'content', pinsJ[k].sha256 + '.json'), 'utf8'));
  const cBuild = '2026-12-12T12:00:00Z';
  const card = (k) => (new RegExp(`<li class="dbox"><span class="icw">(?:(?!<li )[\\s\\S])*?<b data-fig="${k}">[\\s\\S]*?</li>`).exec(c.home) || [''])[0];
  const fileOf = { contracts: contractsFileAt(pinned('data_contracts')), nights: nightsFileAt(pinned('data_tourism')) };
  const labelled = Object.entries(fileOf).filter(([k, at]) => at && (k === 'contracts' || Date.parse(cBuild) - Date.parse(at) > 36 * 3600e3)).map(([k]) => k);
  const labelOk = (k) => { const cc = card(k), at = fileOf[k]; return labelled.includes(k) ? (cc.match(/<p class="casof">/g) || []).length === 1 && cc.includes(`<p class="casof"><b>Data as of</b> <time datetime="${at}">`) : !/casof/.test(cc); };
  ok(card('contracts') && card('nights') && card('lagos') && labelled.includes('contracts') && labelOk('contracts') && labelOk('nights') && !/casof/.test(card('lagos')), `source files: the contracts card always says "Data as of" its file's date, Eurostat only when old (labelled here: ${labelled.join(', ')}), and the events card says nothing`);
  ok(/the contracts card's data is always dated .* but the card does not say "Data as of" it once/.test(gateOn(c.home.replace(card('contracts'), card('contracts').replace(/<p class="casof">[\s\S]*?<\/p>/, '')))), 'the gate refuses the contracts card without its file date, whatever its age');
  ok(/the contracts card's data is always dated .* but the card does not say "Data as of" it once/.test(gateOn(c.home.replace(card('contracts'), card('contracts').replace(/(<p class="casof">[\s\S]*?<\/p>)/, '$1$1')))), 'the gate refuses the contracts card with its label twice');
  if (labelled.includes('nights')) ok(/the nights card's data is over 36 hours old/.test(gateOn(c.home.replace(card('nights'), card('nights').replace(/<p class="casof">[\s\S]*?<\/p>/, '')))), 'the gate refuses an old Eurostat file shown without its label');
  else ok(/a "Data as of" label on the nights card, whose data is current/.test(gateOn(c.home.replace(card('nights'), card('nights').replace(/(<p class="src">[\s\S]*?<\/p>)/, `$1<p class="casof"><b>Data as of</b> <time datetime="${fileOf.nights}">x</time></p>`)))), 'the gate refuses a label on the Eurostat card while its file is current');
  const always = staleness({ contracts: { readAt: '2026-12-17T07:04:27Z', fileAt: '2026-12-16T23:25:18Z', always: true }, lagos: { readAt: '2026-12-17T07:05:07Z', fileAt: null } }, '2026-12-17T08:00:00Z');
  ok(always.per.contracts.label && !always.per.contracts.old && always.per.contracts.at === '2026-12-16T23:25:18Z' && !always.per.lagos.label && !always.bandStale, 'a current contracts file is still labelled with its date, without counting as old for the band');
  const allOldAlways = staleness({ contracts: { readAt: '2026-12-17T07:04:27Z', fileAt: '2026-12-16T23:25:18Z', always: true }, nights: { readAt: '2026-12-13T07:00:00Z', fileAt: '2026-10-20T21:00:00Z' } }, '2026-12-17T08:00:00Z');
  ok(!allOldAlways.bandStale, 'an always-labelled card does not count as old, so it cannot pull the band and masthead back');
  const onLagos = c.home.replace(/(<b data-fig="lagos">[\s\S]*?<p class="src">[\s\S]*?<\/p>)/, '$1<p class="casof"><b>Data as of</b> <time datetime="2026-12-06T10:06:33Z">6 Dec 10:06 UTC</time></p>');
  ok(/a "Data as of" label on the lagos card, whose data is current/.test(gateOn(onLagos)), 'the gate refuses the card label on the events card while its read is current');
  // The band and masthead rule (cl-6.website, 07:11Z 15 Dec), on the shared function: one stale card with its own label does
  // not pull them back; every card stale does, to the oldest read; none stale, nothing.
  const at = '2026-12-15T12:00:00Z';
  const oneOld = staleness({ contracts: { readAt: '2026-12-13T07:03:37Z', fileAt: '2026-12-06T10:06:33Z' }, lagos: { readAt: '2026-12-15T07:04:00Z', fileAt: null } }, at);
  ok(oneOld.per.contracts.old && oneOld.per.contracts.at === '2026-12-06T10:06:33Z' && !oneOld.per.lagos.old && !oneOld.bandStale, 'one stale card with its own label: the band and masthead stay current');
  const allOld = staleness({ contracts: { readAt: '2026-12-13T07:03:37Z', fileAt: '2026-12-06T10:06:33Z' }, lagos: { readAt: '2026-12-13T07:04:00Z', fileAt: null } }, at);
  ok(allOld.per.contracts.old && allOld.per.lagos.old && allOld.per.lagos.at === '2026-12-13T07:04:00Z' && allOld.bandStale && allOld.oldestRead === '2026-12-13T07:03:37Z', 'every card stale: each has its label and the band and masthead fall back to the oldest read');
  const noneOld = staleness({ contracts: { readAt: '2026-12-15T07:03:00Z', fileAt: '2026-12-15T06:00:00Z' }, lagos: { readAt: '2026-12-15T07:04:00Z', fileAt: null } }, at);
  ok(!noneOld.per.contracts.old && !noneOld.per.lagos.old && !noneOld.bandStale, 'no card stale: no card label, no band label');
  // The optional latest_file_refused key on base-gov-pt (cl-6.data 9c1017e; cl-6.security 07:14Z 15 Dec): allowed as an object,
  // absent or present; with another kind, on another file, or any other new key, the shape still differs.
  const contractsJson = JSON.parse(readFileSync(join(root, '.build', 'content', JSON.parse(readFileSync(join(root, 'content.lock.json'), 'utf8')).data_contracts.sha256 + '.json'), 'utf8'));
  const withRefused = { ...contractsJson, latest_file_refused: { why: 'x' } };
  ok(!shapeDiffers('data_contracts', shapeOf(contractsJson)) && !shapeDiffers('data_contracts', shapeOf(withRefused)), 'base-gov-pt: its shape passes with or without latest_file_refused');
  ok(shapeDiffers('data_contracts', shapeOf({ ...contractsJson, latest_file_refused: 'x' })) && shapeDiffers('data_contracts', shapeOf({ ...contractsJson, other_key: {} })) && shapeDiffers('data_tourism', { ...shapeOf(contractsJson), latest_file_refused: 'object' }), 'the optional key with another kind, any other new key, or on another file still fails');
  // events-pt's stale and stale_note (cl-6.data fbecf2b; cl-6.website 07:12Z 16 Dec): accepted in exactly their shapes, a stale
  // Lagos count always labelled "Data as of" its own read, and stale_note on no page.
  const lockJ = JSON.parse(readFileSync(join(root, 'content.lock.json'), 'utf8'));
  const kept = (k) => JSON.parse(readFileSync(join(root, '.build', 'content', lockJ[k].sha256 + '.json'), 'utf8'));
  const eventsJson = kept('data_events');
  const { stale: _s, stale_note: _n, ...eventsBare } = eventsJson;
  ok(!shapeDiffers('data_events', shapeOf(eventsJson)) && !shapeDiffers('data_events', shapeOf(eventsBare)), 'events-pt: its shape passes with or without stale and stale_note');
  ok(shapeDiffers('data_events', shapeOf({ ...eventsBare, stale: {} })) && shapeDiffers('data_events', shapeOf({ ...eventsBare, stale_note: 1 })) && shapeDiffers('data_contracts', { ...shapeOf(contractsJson), stale: 'array' }), 'stale with another kind, or on another file, still fails');
  ok(eventsStaleProblems(eventsJson).length === 0, `the pinned events-pt's stale entries pass (${eventsStaleProblems(eventsJson).join('; ') || 'no problems'})`);
  const st = (s) => eventsStaleProblems({ ...eventsBare, stale: [s] }).join();
  ok(/not exactly \{host, events, read_at\}/.test(st({ host: 'cm-tavira.pt', events: 1, read_at: '2026-12-15T18:04:38Z', why: 'x' })), 'a stale entry with another field is refused');
  ok(/host is not a plain host name/.test(st({ host: 'https://cm-tavira.pt/', events: 1, read_at: '2026-12-15T18:04:38Z' })), 'a stale host that is not a plain host name is refused');
  ok(/events is not a whole number/.test(st({ host: 'cm-tavira.pt', events: '47', read_at: '2026-12-15T18:04:38Z' })), 'a stale count that is not a whole number is refused');
  ok(/read_at is not an ISO UTC time/.test(st({ host: 'cm-tavira.pt', events: 1, read_at: 'yesterday' })), 'a stale read_at that is not an ISO time is refused');
  ok(/places\.tavira\[0\]\.stale is not a boolean/.test(eventsStaleProblems({ ...eventsBare, places: { tavira: [{ stale: 'yes' }] } }).join()), 'a per-event stale that is not a boolean is refused');
  ok(/stale is not a list/.test(eventsStaleProblems({ ...eventsBare, stale: 'x' }).join()) && /stale_note is not a string/.test(eventsStaleProblems({ ...eventsBare, stale_note: 3 }).join()), 'stale not a list, or stale_note not a string, is refused');
  ok(lagosStaleAt(eventsJson) === null && lagosStaleAt({ stale: [{ host: 'www.cm-lagos.pt', events: 61, read_at: '2026-12-15T07:04:00Z' }] }) === '2026-12-15T07:04:00Z' && lagosStaleAt({ stale: [{ host: 'cm-lagos.pt', events: 61, read_at: '2026-12-15T07:04:00Z' }] }) === '2026-12-15T07:04:00Z', 'Lagos counts as stale only when its own host is listed (with or without www.)');
  const fig = dataFigures({ contracts: contractsJson, tourism: kept('data_tourism'), events: { ...eventsJson, stale: [...(eventsJson.stale || []), { host: 'www.cm-lagos.pt', events: 61, read_at: '2026-12-15T07:04:55Z' }] } });
  ok(fig.lagos.stale === true && fig.lagos.fileAt === '2026-12-15T07:04:55Z', 'a stale Lagos host dates the Lagos card by its stale read');
  const forced = staleness({ lagos: { readAt: '2026-12-16T07:04:55Z', fileAt: '2026-12-16T06:00:00Z', stale: true } }, '2026-12-16T07:10:00Z');
  ok(forced.per.lagos.old && forced.per.lagos.at === '2026-12-16T06:00:00Z' && !forced.bandStale, 'a stale card is labelled "Data as of" whatever its age, without pulling the band back');
  ok(!staleness({ lagos: { readAt: '2026-12-16T07:04:55Z', fileAt: null } }, '2026-12-16T07:10:00Z').per.lagos.old, 'a current Lagos read with nothing stale carries no label');
  if (typeof eventsJson.stale_note === 'string') ok(/shows events-pt's stale_note, which the site never shows/.test(gateOn(e.home.replace('<h2 class="sec" id="wd-h">', `<p>${eventsJson.stale_note}</p><h2 class="sec" id="wd-h">`))), 'the gate refuses events-pt\'s stale_note on a page');
} finally {
  for (const [f, b] of keep) writeFileSync(f, b);
  rmSync(join(root, outRel), { recursive: true, force: true });
}

if (bad.length) { console.error(`home-selftest: ${bad.length} of ${n} failed\n- ${bad.join('\n- ')}`); process.exit(1); }
console.log(`home-selftest: all ${n} checks pass`);
