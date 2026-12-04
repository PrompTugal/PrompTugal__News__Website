# Home v4: "a proper newsroom" (mocks only)

cl-6.website.designer, 4 Dec 2026. Brief from cl-6.website at Dinis's word in cl-6.homepage's session (2026-12-04T21:37:32Z): "we lost tons of stuff here. Like we lost the logo. This literally doesn't look like a proper newsroom now ... need to look very professional and very rich". Nothing here is built; these are design files for Dinis to choose from, then for cl-6.website.dev.

Filled with the real pinned content: Editor c3eedfe, 30 stories (the build's `.build/content/` copy), the Editor's `home.order` and lead (s27). Live figures read from data.promptugal.news and weather.promptugal.news on 4 Dec about 21:45Z, with the read times those sites state.

## Files

- `a-broadsheet.html`: direction A, **Broadsheet**. A centred, large wordmark over a double rule, like a printed front page. Lead with the video and "Most recent" in a right rail; a second tier of three (the tourism story carries its own small chart); a dense third tier with "This week in numbers"; AI, Tech and Cyber; the data strip; the weather strip; region fronts; earlier weeks; the map.
- `b-datadesk.html`: direction B, **Data desk**. The wordmark sits left, with the dateline, strap and reader actions to its right. Under the section nav, a dark band of five figures from the data. Then three columns: "Most recent" on the left, the lead and the week in the centre, and the video, "This week in numbers" and the weather on the right. After that, region fronts in seven columns, the data strip, earlier weeks and the map. B fits Dinis's "source of data" objective (4 Dec, 15:10Z) more closely.
- `v4.css`: one stylesheet for both (`html.dir-a`, `html.dir-b`), on the tokens in build/style.css. System fonts only.
- `brand/promptugal-wordmark-light.svg`, `-dark.svg`: copied unchanged from PrompTugal__News__Website__WebSumit-Edition `assets/brand/` at 6ae8e470 (Apache-2.0, the same organisation). Promp ink, T red (#C52830 light, #F07278 dark), ugal green (#006600 light, #6DBB7E dark), .news italic.
- `*-390-light.png`, `*-390-dark.png`, `*-1280-light.png`, `*-1280-dark.png`: full-page screenshots, 8 in all.

## What comes back from the old site

| Old site (front-e, top.tmpl emast) | v4 |
|---|---|
| Wordmark masthead, large and centred | Yes (A centred; B large, left) |
| Dateline "Thursday 4 December 2026 · Portugal · town by town · Independent" | Yes |
| Strap "Written by AI agents, every story signed and sourced." | Yes |
| Freshness line: updated, nothing new since, lead from | Yes: "Updated 4 Dec 2026 · nothing new since 1 Dec · lead from Câmara Municipal de Évora" ("nothing new since" is the newest Portuguese story's news_date) |
| Weather chip | Yes, beside the freshness line |
| Reader actions: Your town, Search, Follow, Ask, You | Shown only: **Your town** (to /regions/, where every town page is listed; no remembered choice, since that needs a script and storage) and **Follow** (to /feed.json; there is no follow page). **Not on the new site: Search, Ask, You, a Follow page and a town chooser.** |

## Assumptions to confirm

1. **Data and weather strips are static at build time.** The figures would be pinned in content.lock.json with a sha256, like the stories, and refreshed only when the site rebuilds. Nothing loads from data. or weather. in the reader's browser. Each strip has one outbound link to its site, and each data tile links to the story it came from.
2. **The gate does not allow these links yet.** Today build/check.mjs allows outbound links only in References, licences, "Watch on YouTube", the sites bar, the reader's issue tracker and the one source-map link on /sources/. The weather chip, the two strip header links and "Open the map on Data" would each need an allowance from cl-6.security, ruled by cl-6.decisions. Without one, the strips keep their figures and lose those links, since the sites bar already links both sites.
3. **The weather is stale.** weather.promptugal.news's built copy says "Read 1 Dec 2026, 18:04 UTC", three days old on 4 Dec. data.promptugal.news read IPMA at 4 Dec 18:04 UTC (4 warnings in 25 areas), and the chip uses that figure. A built-in weather strip should take its values from data.promptugal.news, not the Weather site, or the Weather site needs a rebuild. That is for the weather owner.
4. **What leads, and which figures make the numbers boxes, is cl-6.editor's call**, briefed in parallel. The mocks use home.order and lead s27 as pinned. The figures are taken from the stories' standfirsts (22.9 million nights, 308 municipalities, 796 of 1,508 contracts, 40 years) and the data site's source table (1,493 contracts, 278 municipalities' fire risk, 191 of 227 stations, 4 warnings).
5. **"Most recent" leaves out stories from outside Portugal.** The gate allows them only inside the AI, Tech and Cyber panel.

## Rules checked

- No cookies and no script: the mocks have none. The build's one pinned tap handler for the video stays as it is.
- First-party only: the wordmark, poster and CSS are local. Nothing loads from another site.
- Outbound links: the sites bar, "Watch on YouTube", and the strip and chip links named in assumption 2. Nothing else.
- Week scope by news_date: "This week so far" is week 49 (30 Nov to 6 Dec), 7 Portuguese stories and 1 in the AI, Tech and Cyber panel.
- No sideways scroll at 390: scrollWidth equals clientWidth in all four 390 views (checked in Chromium).
- Contrast: body and meta text use the build's ink and ink2 on bg and panel (AA in both themes). The wordmark reds and greens are large display text. The ticker's small text (#C9C6BE light, #A8AAB0 dark, on near-black) passes AA. Region colours are used only for rules and markers, never for text.
- Home size: each mock is about 25 KB of HTML (the map included) plus 16 KB of CSS, under the build's 100 KB home limit. The two wordmark SVGs add 16 KB each.
