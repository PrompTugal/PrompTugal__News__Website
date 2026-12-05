// The home page map (design v3.4, cl-6.website.designer; Dinis approved it on 3 Dec 2026). A static inline SVG built
// from the data at build time: no script, no tiles, no request. Each town's state comes from the stories:
//   this_week      filled circle in its region's colour, r = 6 + 3*sqrt(stories), halo r+6 at opacity .18
//   earlier_only   same radius, panel fill, region-colour ring, no halo
//   no_stories_yet r 6, faint dashed ring, smaller grey label
// Positions come only from build/map/places.json, with their sources. A towns.json town without a position is not
// drawn; a town WITH stories but no position fails the build (we never invent coordinates). "national",
// "regional" and "international" are not towns and are never drawn.
import { esc } from './render.mjs';
import { NOT_TOWNS } from './content.mjs';
const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);

// Stories per town (a story counts in every town it lists) and how many of them fall in this week.
export function townCounts(ready, thisWeekId) {
  const counts = new Map();
  for (const s of ready) for (const id of s.towns || [s.town]) {
    if (NOT_TOWNS.has(id)) continue;
    const c = counts.get(id) || { all: 0, week: 0 };
    c.all += 1;
    if (s.week === thisWeekId) c.week += 1;
    counts.set(id, c);
  }
  return counts;
}

export function mapErrors(places, towns, counts) {
  const errors = [];
  // places.json is ours, but its keys go into hrefs and its numbers into attributes: check their shape.
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  for (const [id, p] of Object.entries(places.positions)) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) errors.push(`map: position key ${JSON.stringify(id)} is not a plain slug`);
    if (!num(p.x) || !num(p.y)) errors.push(`map: position for ${id} is not two numbers`);
  }
  for (const b of places.insets) if (![b.x, b.y, b.w, b.h].every(num)) errors.push(`map: inset ${b.label} is not four numbers`);
  for (const [r, c] of Object.entries(places.region_colours)) if (!/^#[0-9a-f]{6}$/i.test(c)) errors.push(`map: colour for ${r} is not #rrggbb`);
  for (const [id, c] of counts) if (c.all && !places.positions[id]) errors.push(`map: town ${id} has ${c.all} stories but no position in build/map/places.json`);
  for (const id of Object.keys(places.positions)) {
    if (!towns[id] || !towns[id].name) errors.push(`map: position for ${id}, which is not a town in towns.json`);
    else if (!places.region_colours[towns[id].region]) errors.push(`map: no colour for region ${towns[id].region}`);
    if (!places.sources[places.positions[id].source]) errors.push(`map: position for ${id} names an unknown source`);
  }
  return errors;
}

export function mapSvg({ places, towns, counts, ready, up = '' }) {
  const P = places.positions;
  const drawn = Object.keys(P).filter((id) => towns[id] && towns[id].name && !NOT_TOWNS.has(id));
  const name = (id) => esc(towns[id].name);
  const colour = (id) => places.region_colours[towns[id].region];
  const href = (id) => `${up}towns/${id}/`;
  const withStories = drawn.filter((id) => (counts.get(id) || {}).all).sort((a, b) => (counts.get(b).all - counts.get(a).all) || a.localeCompare(b));
  const empty = drawn.filter((id) => !(counts.get(id) || {}).all);
  const title = `Map of Portugal, with Madeira and the Azores as insets.${withStories.length ? ` Towns with stories: ${withStories.map((id) => `${towns[id].name} ${counts.get(id).all}`).join(', ')}` : ''}`;
  const out = [];
  out.push(`<svg viewBox="${esc(places.viewBox)}" role="img" aria-labelledby="mapt"><title id="mapt">${esc(title)}</title>`);
  out.push(`<path class="land" d="${esc(places.outline.d)}"/>`);
  const emptyDot = (id) => { const { x, y } = P[id]; return `<a href="${href(id)}" aria-label="${name(id)}: no stories yet"><circle class="ny" cx="${f1(x)}" cy="${f1(y)}" r="6"/></a><text class="nyt" x="${f1(x + 10)}" y="${f1(y + 4)}">${name(id)}</text>`; };
  const inInset = new Set(Object.entries(P).filter(([, p]) => p.source.startsWith('inset-')).map(([id]) => id));
  for (const id of empty.filter((id) => !inInset.has(id))) out.push(emptyDot(id));
  for (const box of places.insets) {
    const inside = drawn.filter((id) => inInset.has(id) && P[id].x >= box.x && P[id].x <= box.x + box.w && P[id].y >= box.y && P[id].y <= box.y + box.h);
    out.push(`<g><rect class="inset" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="4"/><text class="nyt" x="${box.x + 6}" y="${box.y + 18}">${esc(box.label)}</text>${inside.map((id) => ((counts.get(id) || {}).all ? '' : emptyDot(id))).join('')}</g>`);
  }
  // Links between towns whose stories the Editor connects (connects_ids, own towns differ); each pair once.
  const seen = new Set();
  for (const s of ready) for (const cid of s.connects_ids || []) {
    const o = ready.find((x) => x.id === cid);
    if (!o) continue;
    const a = s.town, b = o.town;
    if (a === b || !P[a] || !P[b] || NOT_TOWNS.has(a) || NOT_TOWNS.has(b)) continue;
    const key = [a, b].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    const [p, q] = [P[a], P[b]];
    out.push(`<path d="M${f1(p.x)},${f1(p.y)} Q${f1((p.x + q.x) / 2 + 40)},${f1((p.y + q.y) / 2)} ${f1(q.x)},${f1(q.y)}" class="link"><title>${name(a)} and ${name(b)}: stories that connect</title></path>`);
  }
  // Towns with stories, larger first so smaller dots stay on top; labels after all dots.
  const labels = [];
  for (const id of withStories) {
    const { x, y } = P[id];
    const c = counts.get(id);
    const r = 6 + 3 * Math.sqrt(c.all);
    const col = colour(id);
    const dot = c.week
      ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r + 6)}" fill="${col}" opacity=".18"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${col}" stroke="${col}" stroke-width="3"/>`
      : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="var(--panel)" stroke="${col}" stroke-width="3"/>`;
    out.push(`<a href="${href(id)}" aria-label="${name(id)}: ${c.week} this week, ${c.all} in all">${dot}</a>`);
    labels.push(`<text x="${f1(x + r + 8)}" y="${f1(y + 5)}">${name(id)} <tspan class="n">${c.all}</tspan></text>`);
  }
  out.push(...labels, '</svg>');
  return out.join('');
}

export const MAP_CAPTION = 'Each dot is a town with stories and opens its page; its size grows with the count. Filled: stories this week. Open: earlier weeks only. Faint dashed: no stories yet. Insets are not to scale or position. Dashed lines join towns whose stories the Editor connects.';

// The small locator map in a town or region page head (design/pages, .loc): the mainland only, this page's towns as
// filled dots in their region's colour with a label, other towns with stories as open rings, the rest faint dashed
// rings. A town in an island inset widens the view to the full map with the inset boxes.
export function locSvg({ places, towns, counts, here, up = '../../', label }) {
  const P = places.positions;
  const drawn = Object.keys(P).filter((id) => towns[id] && towns[id].name && !NOT_TOWNS.has(id));
  const inInset = (id) => P[id].source.startsWith('inset-');
  const wide = here.some((id) => P[id] && inInset(id));
  const shown = drawn.filter((id) => wide || !inInset(id));
  const colour = (id) => places.region_colours[towns[id].region];
  const out = [`<svg class="loc" viewBox="${wide ? esc(places.viewBox) : '0 -20 420 840'}" style="max-width:170px" role="img" aria-label="Where: ${esc(label)}"><path class="land" d="${esc(places.outline.d)}"/>`];
  if (wide) for (const b of places.insets) out.push(`<rect class="inset" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="4"/>`);
  const texts = [];
  for (const id of shown.filter((x) => (counts.get(x) || {}).all || here.includes(x))) {
    const { x, y } = P[id];
    if (here.includes(id)) {
      out.push(`<a href="${up}towns/${id}/" aria-label="${esc(towns[id].name)}"><circle cx="${f1(x)}" cy="${f1(y)}" r="13" fill="${colour(id)}" stroke="var(--panel)" stroke-width="3"/></a>`);
      texts.push(`<text x="${f1(x + 19)}" y="${f1(y + 6)}">${esc(towns[id].name)}</text>`);
    } else out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="7" fill="var(--panel)" stroke="${colour(id)}" stroke-width="2.5" opacity=".8"/>`);
  }
  out.push(...texts);
  for (const id of shown.filter((x) => !(counts.get(x) || {}).all && !here.includes(x))) out.push(`<circle class="ny" cx="${f1(P[id].x)}" cy="${f1(P[id].y)}" r="5"/>`);
  out.push('</svg>');
  return out.join('');
}

// Home v2's second rank (design/home/v4, .th): a thumbnail locator. The mainland outline (or the full view with the
// inset boxes for an island town) with the story's own towns as filled dots in their region's colour. No links and no
// labels; the figure's caption names the places. Nothing when none of its towns has a position.
export function thumbSvg({ places, towns, here, label }) {
  const P = places.positions;
  const pts = here.filter((id) => P[id] && towns[id] && towns[id].name && !NOT_TOWNS.has(id));
  if (!pts.length) return '';
  const wide = pts.some((id) => P[id].source.startsWith('inset-'));
  return `<svg viewBox="${wide ? esc(places.viewBox) : '0 -20 420 840'}" role="img" aria-label="Where: ${esc(label)}"><path class="land" d="${esc(places.outline.d)}"/>${wide ? places.insets.map((b) => `<rect class="inset" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="4"/>`).join('') : ''}${pts.map((id) => `<circle cx="${f1(P[id].x)}" cy="${f1(P[id].y)}" r="24" fill="${places.region_colours[towns[id].region]}" stroke="var(--panel)" stroke-width="5"/>`).join('')}</svg>`;
}
