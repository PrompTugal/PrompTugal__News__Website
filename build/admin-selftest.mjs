// Self-test for build/admin.mjs, with local fixtures only: tiny PNG, JPEG and WebP files made here, with and without
// a C2PA container, a manifest, a decision record shaped like cl-6.decisions' (session fields included, to check
// they are dropped), and the gate's checks on a built tree held in memory. No vault is read. Run by hand:
// node build/admin-selftest.mjs. It writes nothing.
import { createHash } from 'node:crypto';
import { crc32 } from 'node:zlib';
import * as A from './admin.mjs';
import { page, esc } from './render.mjs';

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };
const has = (list, re) => list.some((p) => re.test(p));

// Fixture images.
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
const png = (withC2pa) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0])), ...(withC2pa ? [chunk('caBX', Buffer.from('jumbc2pa-test', 'latin1'))] : []), chunk('IDAT', Buffer.from([0x78, 0x9c, 0x63, 0, 0, 0, 1, 0, 1])), chunk('IEND', Buffer.alloc(0))]);
const seg = (marker, data) => { const h = Buffer.from([0xff, marker, 0, 0]); h.writeUInt16BE(data.length + 2, 2); return Buffer.concat([h, data]); };
const jpg = (withC2pa) => Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, Buffer.from('JFIF\0', 'latin1')), ...(withC2pa ? [seg(0xeb, Buffer.from('JP\0\x01jumbc2pa', 'latin1'))] : []), seg(0xda, Buffer.from([0, 0])), Buffer.from([0x00, 0xff, 0xd9])]);
const webp = (withC2pa) => { const c = (t, d) => { const h = Buffer.alloc(8); h.write(t, 0, 'latin1'); h.writeUInt32LE(d.length, 4); return Buffer.concat([h, d, d.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]); }; const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...(withC2pa ? [c('C2PA', Buffer.from('jumbc2pa', 'latin1'))] : []), c('VP8 ', Buffer.alloc(10))]); const h = Buffer.alloc(8); h.write('RIFF', 0, 'latin1'); h.writeUInt32LE(body.length, 4); return Buffer.concat([h, body]); };
ok(A.hasC2pa(png(true), 'a.png') && !A.hasC2pa(png(false), 'a.png'), 'C2PA found in a PNG caBX chunk, and not when absent');
ok(A.hasC2pa(jpg(true), 'a.jpg') && !A.hasC2pa(jpg(false), 'a.jpg'), 'C2PA found in a JPEG APP11 JUMBF segment, and not when absent');
ok(A.hasC2pa(webp(true), 'a.webp') && !A.hasC2pa(webp(false), 'a.webp'), 'C2PA found in a WebP C2PA chunk, and not when absent');
ok(!A.hasC2pa(Buffer.from('not an image c2pa jumb caBX'), 'a.png'), 'C2PA not found in a file that is not the format its name says');

const sha = (b) => createHash('sha256').update(b).digest('hex');
const img = png(true);
const entry = (extra = {}) => ({ path: 's32-hero.png', sha256: sha(img), size: img.length, c2pa: true, job_id: 'job-0001', model: 'an image model', credit: 'Image: generated for PrompTugal.news, AI', story_id: 's32', verification_level: 2, rights_ruling: 'cl-6.rights r-0001: cleared for display, AI-labelled', date: '2026-12-07', ...extra });

// The manifest.
ok(A.checkManifest([entry()]).length === 0, 'a full manifest entry passes');
ok(has(A.checkManifest([entry({ rights_ruling: '' })]), /no rights_ruling|no rights clearance/), 'refused: an image with no rights clearance');
for (const f of A.MANIFEST_FIELDS) { const e = entry(); delete e[f]; ok(has(A.checkManifest([e]), new RegExp(`no ${f}`)), `refused: no ${f}`); }
ok(has(A.checkManifest([entry({ path: '../x.png' })]), /not a plain image file name/), 'refused: a path outside images/');
ok(has(A.checkManifest([entry({ path: 'x.svg' })]), /not a plain image file name/), 'refused: an SVG (not a plain raster image)');
ok(has(A.checkManifest([entry({ c2pa: false })]), /c2pa is not true/), 'refused: c2pa false');
ok(has(A.checkManifest([entry({ verification_level: 5 })]), /verification_level/), 'refused: a verification level outside 1 to 4');
ok(has(A.checkManifest([entry({ credit: 'see https://claude.ai/code/session_01abc' })]), /names a session/), 'refused: a session id in the credit');
ok(has(A.checkManifest([entry(), entry()]), /twice/), 'refused: the same path twice');
ok(has(A.checkManifest([]), /non-empty/), 'refused: an empty manifest');

// Image bytes against the manifest.
ok(A.checkImageBytes(entry(), img).length === 0, 'the pinned bytes pass');
const changed = Buffer.from(img); changed[changed.length - 20] ^= 1;
ok(has(A.checkImageBytes(entry(), changed), /sha256/), 'refused: one changed byte (sha256)');
ok(has(A.checkImageBytes(entry(), Buffer.concat([img, Buffer.from([0])])), /bytes, the manifest says/), 'refused: a different size');
const plain = png(false);
ok(has(A.checkImageBytes(entry({ sha256: sha(plain), size: plain.length }), plain), /no C2PA/), 'refused: bytes that match but carry no C2PA');

// Decision records: named fields only; values naming a session are dropped.
const rec = { v: 2, id: '2026-12-05__raw-data-to-vaults', kind: 'decision-words', item: 'Raw reads may be pushed to the vaults', decision: 'yes', summary: 'A summary.', authority: { dinis: [{ dinis_words: 'You can push raw data to vaults.', session: 'https://claude.ai/code/session_016CrbJJKUtCUXi5dhrb3Ahs', event_uuid: 'eba913a0' }] }, decided_by: 'Dinis Cruz (his words)', recorded_by: 'cl-6.decisions@dinis', session: 'https://claude.ai/code/session_016CrbJJrtksvQEMgWN86g4X', at: '2026-12-05T01:28:40Z', status: 'in-force' };
const d = A.decisionView(rec);
const dp = A.decisionPage(d, esc);
ok(A.DECISION_ID.test(d.id) && d.item && d.decision === 'yes' && d.summary, 'a decision record reads: id, item, decision, summary');
ok(!/<blockquote|<q\b/.test(dp) && !dp.includes('You can push raw data'), 'no verbatim quote on a decision page (no quote ruling yet)');
ok(!/session_0|claude\.ai\/code|event_uuid|eba913a0/.test(dp + JSON.stringify(d)), 'no session id, link or event id reaches the decision page');
ok(A.decisionView({ ...rec, summary: 'see session_016CrbJJrtksvQEMgWN86g4X' }).summary === '', 'a field naming a session is dropped');

// The pages.
const robotsPage = page({ title: 'Admin | PrompTugal.news', depth: 1, body: '', css: '', noindex: 'noindex, nofollow' });
ok(robotsPage.includes(A.ROBOTS_META), 'admin pages carry <meta name="robots" content="noindex, nofollow">');
const view = page({ title: 't', depth: 3, body: A.imagePage(entry(), esc), css: '', noindex: 'noindex, nofollow' });
ok(view.includes(`<strong>${A.DRAFT}</strong>`) && view.includes('loading="lazy"') && !/srcset/.test(view) && (view.match(/<img\b/g) || []).length === 1, 'an image view: one lazy image, no srcset, the DRAFT caption');

// The gate, on a built tree in memory.
const tree = (over = {}) => {
  const text = new Map([
    ['index.html', '<a href="weeks/">Weeks</a>'],
    ['robots.txt', 'User-agent: *\nDisallow: /admin/\n'],
    ['sitemap.xml', '<urlset><url><loc>https://promptugal.news/</loc></url></urlset>'],
    ['feed.json', '{}'],
    ['admin/index.html', page({ title: 'Admin', depth: 1, body: A.adminIndex({ decisions: [d], images: [entry()], esc }), css: '', noindex: 'noindex, nofollow' })],
    [`admin/decisions/${d.id}/index.html`, page({ title: 'd', depth: 3, body: dp, css: '', noindex: 'noindex, nofollow' })],
    ['admin/images/s32-hero/index.html', view],
    ['admin/images/s32-hero.png', ''],
    ...Object.entries(over.text || {}),
  ]);
  const bin = new Map([['admin/images/s32-hero.png', img], ...Object.entries(over.bin || {})]);
  return { on: true, files: [...new Set([...text.keys(), ...bin.keys()])], text, bytes: (f) => bin.get(f) || Buffer.alloc(0), manifest: over.manifest || [entry()] };
};
const good = A.adminProblems(tree());
ok(good.length === 0, `the gate passes a well-formed /admin/ tree${good.length ? ` (${good.join('; ')})` : ''}`);
ok(has(A.adminProblems({ on: false, files: ['index.html', 'admin/decisions/2026-12-07__x/index.html'], text: new Map(), bytes: () => Buffer.alloc(0), manifest: null }), /switched off/), 'refused: anything under admin/ while the switch is off');
ok(A.adminProblems({ on: false, files: ['index.html'], text: new Map(), bytes: () => Buffer.alloc(0), manifest: null }).length === 0, 'off, with nothing under admin/, passes');
ok(has(A.adminProblems(tree({ text: { 'robots.txt': 'User-agent: *\n' } })), /Disallow/), 'refused: robots.txt without Disallow: /admin/');
ok(has(A.adminProblems(tree({ text: { 'sitemap.xml': '<loc>https://promptugal.news/admin/</loc>' } })), /sitemap.xml: names \/admin\//), 'refused: /admin/ in the sitemap');
ok(has(A.adminProblems(tree({ text: { 'about/index.html': '<a href="../admin/">x</a>' } })), /a public page links to \/admin\//), 'refused: a public page linking to /admin/');
ok(has(A.adminProblems(tree({ text: { 'admin/index.html': '<html>no robots</html>' } })), /noindex, nofollow/), 'refused: an admin page without noindex, nofollow');
ok(has(A.adminProblems(tree({ text: { 'admin/images/s32-hero/index.html': view.replace('</figure>', '<script>x</script></figure>') } })), /script/), 'refused: a script on an admin page');
ok(has(A.adminProblems(tree({ text: { 'admin/images/s32-hero/index.html': view.replace('loading="lazy"', 'srcset="a 1x"') } })), /srcset/), 'refused: srcset');
ok(has(A.adminProblems(tree({ text: { 'admin/images/s32-hero/index.html': view.replace('loading="lazy"', '') } })), /without loading="lazy"/), 'refused: an image without loading="lazy"');
ok(has(A.adminProblems(tree({ text: { 'admin/images/s32-hero/index.html': view.replace('</figure>', '<img src="../x.png" loading="lazy"></figure>') } })), /more than one image/), 'refused: two images in one view');
ok(has(A.adminProblems(tree({ text: { 'admin/images/s32-hero/index.html': view.replace('src="../s32-hero.png"', 'src="https://example.org/x.png"') } })), /outside the site/), 'refused: an image from outside the site');
ok(has(A.adminProblems(tree({ text: { 'admin/images/s32-hero/index.html': view.replace(A.DRAFT, 'Draft') } })), /DRAFT/), 'refused: a view without the DRAFT caption');
ok(has(A.adminProblems(tree({ text: { 'admin/images/s32-hero/index.html': view.replace('Rights: ', 'R: ') } })), /credit or the rights ruling/), 'refused: a caption without the rights ruling');
ok(has(A.adminProblems(tree({ bin: { 'admin/images/s32-hero.png': changed } })), /sha256/), 'refused: a served image whose bytes differ from the manifest');
ok(has(A.adminProblems(tree({ bin: { 'admin/images/extra.png': img } })), /not in the pinned manifest/), 'refused: a served image the manifest does not list');
ok(has(A.adminProblems(tree({ manifest: [entry(), entry({ path: 'missing.png' })] })), /in the manifest but not served/), 'refused: a manifest image that is not served');
ok(has(A.adminProblems(tree({ manifest: [entry({ rights_ruling: '' })] })), /no rights/), 'refused: the gate re-checks rights clearance in the manifest');

// /admin/design-prompt/ (Dinis, 02:50:09Z): its own switch and gate.
const md = '# Prompt\n\nWritten by someone@PrompTugal.dinis.\n\n---\n\nYou are a senior editorial designer. Make <bold> & bright pages.\n\n## Keep\n- all of it\n';
const ptext = A.promptText(md);
ok(ptext.startsWith('You are a senior editorial designer') && ptext.endsWith('- all of it\n') && !ptext.includes('someone@'), 'the prompt is taken from its first line to the end, nothing above it');
let threw = false; try { A.promptText('no such line'); } catch { threw = true; }
ok(threw, 'a file without the prompt line fails the build');
const ppin = { repo: 'PrompTugal/AgileCell__Sites__PrompTugal-Homepage', commit: 'c'.repeat(40), path: 'notes/x.md' };
const ppage = page({ title: 'Design prompt | PrompTugal.news', depth: 2, body: A.promptPage(ptext, ppin, esc), css: '', noindex: 'noindex, nofollow' });
ok(ppage.includes('Make &lt;bold&gt; &amp; bright pages.') && !ppage.includes('<bold>') && !/<script/i.test(ppage), 'the prompt is shown escaped, as text, with no script');
const ptree = (over = {}) => new Map([['index.html', '<p>home</p>'], ['robots.txt', 'User-agent: *\nDisallow: /admin/\n'], ['sitemap.xml', '<urlset></urlset>'], [A.PROMPT_PAGE, ppage], ...Object.entries(over)]);
const pfiles = ['index.html', 'robots.txt', 'sitemap.xml', A.PROMPT_PAGE];
ok(A.promptProblems({ on: true, files: pfiles, text: ptree(), kept: md, esc }).length === 0, 'design prompt: the page, robots and the kept text pass');
ok(has(A.promptProblems({ on: true, files: pfiles, text: ptree(), kept: md.replace('bright', 'dull'), esc }), /the box is not the pinned prompt/), 'design prompt: a box that differs from the pinned text is refused');
ok(has(A.promptProblems({ on: true, files: pfiles, text: ptree({ [A.PROMPT_PAGE]: ppage.replace('<meta name="robots" content="noindex, nofollow">', '') }), kept: md, esc }), /no noindex, nofollow/), 'design prompt: a page without noindex is refused');
ok(has(A.promptProblems({ on: true, files: pfiles, text: ptree({ [A.PROMPT_PAGE]: ppage.replace('</article>', '<script>copy()</script></article>') }), kept: md, esc }), /carries a script/), 'design prompt: a script is refused');
ok(has(A.promptProblems({ on: true, files: pfiles, text: ptree({ 'index.html': '<a href="admin/design-prompt/">x</a>' }), kept: md, esc }), /a public page links to \/admin\//), 'design prompt: a public link to it is refused');
ok(has(A.promptProblems({ on: true, files: pfiles, text: ptree({ 'robots.txt': 'User-agent: *\n' }), kept: md, esc }), /no "Disallow: \/admin\/"/), 'design prompt: robots.txt must disallow /admin/');
ok(has(A.promptProblems({ on: true, files: pfiles, text: ptree({ 'index.html': '<style>/* /admin/design-prompt/: the box */</style><p>home</p>' }), kept: md, esc }), /index.html: a public file names admin\//), 'design prompt: a public page naming admin/ anywhere, a CSS comment included, is refused');
ok(has(A.promptProblems({ on: false, files: pfiles, text: ptree(), kept: md, esc }), /built while its switch is off/), 'design prompt: off, the page may not be there');
ok(A.adminProblems({ on: false, files: pfiles, text: ptree(), bytes: () => Buffer.alloc(0), manifest: null }).length === 0, 'the rest of /admin/ stays off while the design prompt page is on');

// The /admin/ index (Dinis 13:21:06Z): its own switch; unlisted, no script and so no beacon; the build's status in plain labels.
const idxBody = A.adminIndexPage({ prompt: true, views: false, earlier: true, feeds: [{ href: 'feed.json', name: 'Our stories' }], status: { site: 'a'.repeat(40), builtAt: '2026-12-12T13:30:00Z', editor: 'b'.repeat(40), data: 'c'.repeat(40), dataAsOf: '2026-12-12T07:03:59Z' }, esc });
const idx = page({ title: 'Admin | PrompTugal.news', depth: 1, body: idxBody, css: '', noindex: 'noindex, nofollow' });
ok(idx.includes(A.ROBOTS_META) && !/<script/i.test(idx), 'admin index: noindex, nofollow and no script (no beacon)');
ok(idxBody.includes('<a href="design-prompt/">') && idxBody.includes('<a href="../observability/earlier-edition/">') && !idxBody.includes('<a href="../observability/">'), 'admin index: lists the design prompt and the earlier edition, and /observability/ only with VIEWS on');
ok(idxBody.includes(`<code>${'a'.repeat(12)}</code>`) && idxBody.includes('<code>2026-12-12T13:30:00Z</code>') && idxBody.includes(`<code>${'c'.repeat(12)}, read 2026-12-12T07:03:59Z</code>`), 'admin index: the site commit, build time and News__Data commit and read time');
ok(A.ADMIN_DESIGN.every(([h]) => idxBody.includes(`<a href="${h}">`) && A.ADMIN_INDEX_LINKS.includes(h)) && idxBody.includes('<a href="https://data.promptugal.news/sources/">Source register</a>'), 'admin index: the design rounds (allowed outbound) and the source register');
const itree = (over = {}) => new Map([['index.html', '<p>home</p><footer class="foot"><p><a href="feed.json">Feed</a> · <a href="admin/">Admin</a></p></footer>'], ['robots.txt', 'User-agent: *\nDisallow: /admin/\n'], [A.ADMIN_INDEX_PAGE, idx], ...Object.entries(over)]);
const ifiles = (t) => [...t.keys()];
ok(A.adminIndexProblems({ on: true, files: ifiles(itree()), text: itree() }).length === 0, 'admin index: on, passes');
ok(has(A.adminIndexProblems({ on: true, files: ifiles(itree({ [A.ADMIN_INDEX_PAGE]: `${idx}<script>x()</script>` })), text: itree({ [A.ADMIN_INDEX_PAGE]: `${idx}<script>x()</script>` }) }), /carries a script/), 'admin index: a script is refused');
ok(has(A.adminIndexProblems({ on: true, files: ifiles(itree({ [A.ADMIN_INDEX_PAGE]: idx.replace(A.ROBOTS_META, '') })), text: itree({ [A.ADMIN_INDEX_PAGE]: idx.replace(A.ROBOTS_META, '') }) }), /no noindex, nofollow/), 'admin index: without noindex, nofollow is refused');
ok(has(A.adminIndexProblems({ on: true, files: ifiles(itree({ 'robots.txt': 'User-agent: *\n' })), text: itree({ 'robots.txt': 'User-agent: *\n' }) }), /Disallow: \/admin\//), 'admin index: robots.txt must disallow /admin/');
ok(has(A.adminIndexProblems({ on: true, files: ifiles(itree({ 'index.html': '<a href="admin/">x</a>' })), text: itree({ 'index.html': '<a href="admin/">x</a>' }) }), /a public file names admin\//), 'admin index: a public page naming admin/ is refused');
ok(has(A.adminIndexProblems({ on: false, files: ifiles(itree()), text: itree() }), /built while its switch is off/), 'admin index: off, the page may not be there');
ok(A.adminProblems({ on: false, files: ifiles(itree()), text: itree(), bytes: () => Buffer.alloc(0), manifest: null }).length === 0, 'the decisions and images part stays off while the index is on');
// The home footer's one Admin link (Dinis 13:29:23Z, event ced972fc): there exactly once, in the home footer, and nowhere else.
const homeOn = page({ title: 'PrompTugal.news', depth: 0, body: '<p>home</p>', css: '', adminLink: true });
const homeOff = page({ title: 'PrompTugal.news', depth: 0, body: '<p>home</p>', css: '' });
const inner = page({ title: 'x', depth: 1, body: '<p>x</p>', css: '', adminLink: true });
ok(homeOn.includes('<a href="feed.json">Feed</a> · <a href="admin/">Admin</a></p>') && !homeOff.includes('admin/') && !inner.includes('admin/'), 'home footer: the Admin link only on the home, and only when asked for');
const htree = (home, over = {}) => itree({ 'index.html': home, ...over });
ok(A.adminIndexProblems({ on: true, files: ifiles(htree(homeOn)), text: htree(homeOn) }).length === 0, 'admin index: on, with the home footer link once, passes');
ok(has(A.adminIndexProblems({ on: true, files: ifiles(htree(homeOff)), text: htree(homeOff) }), /0 times, not exactly once/), 'admin index: on, the home footer must link /admin/');
const twice = homeOn.replace('</footer>', `<p>${'<a href="admin/">Admin</a>'}</p></footer>`);
ok(has(A.adminIndexProblems({ on: true, files: ifiles(htree(twice)), text: htree(twice) }), /a public file names admin\//), 'admin index: a second link in the home footer is refused');
const inBody = homeOff.replace('<p>home</p>', `<p>home${'<a href="admin/">Admin</a>'}</p>`).replace('<a href="feed.json">Feed</a>', '<a href="feed.json">Feed</a> · <a href="admin/">Admin</a>');
ok(has(A.adminIndexProblems({ on: true, files: ifiles(htree(inBody)), text: htree(inBody) }), /index.html: a public file names admin\//), 'admin index: a link to /admin/ in the home body is refused');
const outFoot = homeOff.replace('<p>home</p>', '<p>home · <a href="admin/">Admin</a></p>');
ok(has(A.adminIndexProblems({ on: true, files: ifiles(htree(outFoot)), text: htree(outFoot) }), /not exactly once in its footer/), 'admin index: the one link outside the footer is refused');
ok(has(A.adminIndexProblems({ on: true, files: ifiles(htree(homeOn, { 'about/index.html': inner.replace('</footer>', ' · <a href="../admin/">Admin</a></footer>') })), text: htree(homeOn, { 'about/index.html': inner.replace('</footer>', ' · <a href="../admin/">Admin</a></footer>') }) }), /about\/index.html: a public file names admin\//), 'admin index: any other public page linking /admin/ is refused');
ok(has(A.adminIndexProblems({ on: false, files: ['index.html'], text: new Map([['index.html', homeOn]]) }), /while the index is switched off/), 'admin index: off, the home may not link /admin/');
ok(has(A.promptProblems({ on: true, files: pfiles, text: ptree({ 'index.html': homeOn.replace('<p>home</p>', '<a href="admin/x/">x</a>') }), kept: md, esc }), /a public page links to \/admin\//), 'design prompt gate: the footer link excuses nothing else on the home');
ok(A.promptProblems({ on: true, files: pfiles, text: ptree({ 'index.html': homeOn }), kept: md, esc }).length === 0, 'design prompt gate: the home footer link alone passes');

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
