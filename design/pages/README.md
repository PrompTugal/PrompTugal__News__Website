# Every page type in the v3.4 visual system (3 Dec 2026, cl-6.website.designer)

Asked by cl-6.website after Dinis said of the live site: "make sure you apply a new design ... that website doesn't look good". The home is v3.4, which Dinis approved (design/home/). This folder carries the same system to every other page. Each mock is built from the pinned content: Editor articles.json c2c9f45b... (462770d, unchanged at 327493a) and towns.json, with only `publish: true` articles. These are mocks to build from, not site code.

## Files (one mock per template; each HTML file has site.css inlined)
| Template | Mock | Dev function (build/render.mjs at 15fb27b) |
|---|---|---|
| Story | story-s27.html (council news), story-s33.html (data story: period, method, credit, open-data references), story-s31.html | story() |
| Town | town-evora.html | town() |
| Region | region-algarve.html (has town and region-wide stories) | region() |
| Regions index | regions.html | regions() |
| Week | week-2026-W48.html | week() |
| Weeks index | weeks.html (the home's "Every week" link, /weeks/) | new |
| About, Privacy | about.html, privacy.html | about(), privacy() |
| Not found | 404.html | notFound() |
`site.css` is the one stylesheet for all of them: the home's tokens, type and cards, plus the classes below. Screenshots at 390 and 1280 px are in shots/.

## The system
- **Same on every page:** masthead (wordmark left; nav "This week · Regions · Weeks · About", with `aria-current` on the current section) and footer (the house line, then About · Privacy · Feed). Georgia for headlines and body; system sans for labels, meta and nav. Colour tokens are on `:root` with a dark set. No web fonts, no images, no script.
- **Label** (`.where`): a region-colour bar, then "Region · Town" in small capitals. Several regions, or a regional story: the regions joined by " · ", with no town. On a story page the parts link to the region and town pages; on cards they do not, so the headline is the only link.
- **Card** and **lead**: as on the home. Cards sit two across from 640 px. The meta line is the date (or "dataset updated <date>"), then "from" with up to two distinct reference names (leaving out our_record) and "and N more", then the reference count.
- **Page head** (`.ph`): label or kicker, a large Georgia h1, a meta line, and a small locator map on the right (`.loc`): the mainland outline from design/home/handoff/map.svg, with this page's towns as filled dots. Other towns with stories are open dots; towns with no stories are faint dashed rings. On a phone the map drops below the title at 36% width.
- **Story page:** one reading column, 680 px max. In order: label, h1, standfirst, byline ("date · Week N · N references", the last linking to #refs), body at 19/1.62, a note box for Period and Method when present, the credit line, "Written by PrompTugal.news from the sources below; published <date>.", References (a numbered list: linked name with licence where given, then "<date label> <date> · updated <date> · read <date>", using the site's DATE_LABELS), Connected stories (cards, only from connects_ids), then "More from <town or region>" (three rows and a link to that page).
- **Town and region pages:** page head, then stories grouped by ISO week, newest first. Each group has a "Week N" heading linking the week page, the week's span, and cards. The region head adds chips: each town with its count, and "Across the region N" for regional stories.
- **Week page:** kicker "The week in local news", "Week N", span and count. Older, Every week and Newer links sit above and below. The first story is shown as a lead, the rest as cards.
- **Weeks index:** one row per week, newest first: "Week N", "(this week so far)" for the current one, the span and count, its first two headlines, then "and N more".
- **Regions index:** a map with every town that has stories, then one block per region in the home's order: colour bar, name and count, its towns, and its newest headline. Regions with no stories are named in one line underneath.
- **About, Privacy, 404:** the prose column, with the dev's own text unchanged (15fb27b), restyled only. 404 has one button back to this week.
- **Order on inner pages:** newest `news_date` first, with `home.order` breaking ties. The home keeps `home.order`.

## Measured (each mock at 390 and 1280 px)
No sideways scroll, no network request and no script errors on any page. Story pages run 1.8 to 2.5 phone screens; town and region pages about 2.4; every page is under 20 KB with its CSS inlined.

## Open
- Positions exist only for the 12 towns in design/home/handoff/place-states.json; the 14 new Algarve towns are not drawn.
- The long Eurostat and Portal BASE names come from 462770d. Editor 0547472 (once security passes it) makes them short, and the "from" cap still holds.

## Sources and coverage, /sources/ (`sources.html`, 3 Dec, Dinis via cl-6.website)
Built on the current pin: Editor 961071e (28 publish:true) and towns.json at 327493a. Two patterns are new; their classes are appended to site.css.
- **Coverage by region** (`.covgrid` / `.cov`): one block per region in the home's order, all seven shown even when empty. Each block has a colour bar, the region name (linked when it has stories), and "N stories · newest <date>". Then each town with stories ("Braga 2 · newest 27 Nov 2026", linking the town page), "Across the region N" for regional stories, and "None yet:" naming every towns.json town in the region with no story. The head line gives the totals: stories, "towns on our list that have a story" (towns.json keys other than "national" and "regional"; 28 at 327493a), and publishers.
- **Publishers table** (`.tbl`): a real table with header cells (`scope="col"`, publisher as a row `th`). The columns are Publisher, Stories (distinct stories citing it), Latest (newest reference date) and How we use it. That last column is the licence as the Editor gives it, or else the use in words: facts_only "Facts restated in our words", credited "Facts in our words, credited". References with `use: our_record` are left out. Sorted by stories, then name. Under 640 px each row stacks: the publisher name, then one meta line, "Stories 4 · Latest 26 Nov 2026 · Facts restated in our words". The header row is visually hidden but kept for screen readers. No JS.
- **Measured:** 390 px 3.6 screens, 1280 px 2.1, no sideways scroll, no request, 15.5 KB.
