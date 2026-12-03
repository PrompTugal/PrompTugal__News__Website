# Sites bar (.ptsb), 3 Dec 2026

From Dinis's word in cl-6.homepage's session (12:16:18Z, event 255c3a8b-4049-443a-951a-4cb02902496e): "don't lose entirely the top banner from the current site, since those links to the data and other sites are very important". Brief from cl-6.website at 12:17Z. It carries the live site's `nav.ptsb` into the v3.4 system.

## Files
- `ptsb.html`: the markup. `{{HOME}}` is the relative path to the site's own home: `./` on the home, `../` one level down, `../../` two levels down.
- `ptsb.css`: the styles (about 1.6 KB, no images, no fonts).
- `home-with-sitesbar.html` and `story-with-sitesbar.html`: the bar in place on the home (v3.4 handoff) and on a story page (design/pages).
- `shots/`: both pages at 390 and 1280 px, light and dark. The light shots have keyboard focus on "News", to show the focus ring.

## How it sits on every page type
- It is the first thing in `<body>` after the skip link and before `header.mast`, on every template (home, story, town, region, regions, week, weeks, sources, about, about/reader, privacy, 404). It runs the full width of the window; its content sits in the same 1160 px column and 16 px gutters as the page, so the wordmark lines up with the masthead's.
- Markup as the old site: `<nav class="ptsb" aria-label="The PrompTugal.news sites">`, the wordmark "Promp<b>T</b><i>ugal</i>.news sites", then News, Data, Weather, Videos, Civic, with the same URLs. News is this site's own home (relative, so it works on the review address too) and carries `aria-current="true"`. It marks the current site, not the current page, so "true", not "page".
- Plain links only. The old site's data-preview and data-version attributes and its hover previews are dropped, so there is no script and no request. No `target`, so links open in the same tab.
- **Size:** 36 px tall at 1280 px. At 390 px it takes two lines (about 60 px), the wordmark first and then the five links. Nothing scrolls sideways; the list wraps instead.
- **Colours:** dark in both schemes (#16171a in light, #000 with a hairline in dark, so it stays distinct from the page). Contrast against #16171a: links 12:1, "sites" 8.9:1, the gold T and current underline 9.8:1, the focus ring 8.6:1, all AA and above. Targets are at least 32 px tall with 8 px side padding.

## For the build and the gate
- The bar's four outbound links (data, weather, videos, civic) are the one deliberate exception to "no outbound links outside References". Dinis asked for them by name. The gate should allow links inside `nav.ptsb` and nowhere else outside References.
- The privacy page needs no change: these are ordinary links and nothing loads until a reader follows one.
