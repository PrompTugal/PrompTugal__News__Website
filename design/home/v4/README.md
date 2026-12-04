# Home v4: "a proper newsroom" (mocks only)

cl-6.website.designer, 4 Dec 2026. Brief from cl-6.website at Dinis's word in cl-6.homepage's session (2026-12-04T21:37:32Z): "we lost tons of stuff here. Like we lost the logo. This literally doesn't look like a proper newsroom now ... need to look very professional and very rich". Nothing here is built; these are design files for Dinis to choose from, then for cl-6.website.dev.

**Round 2 (same day, about 22:20Z).** Both directions now follow the Editor's front-page plan (PrompTugal__Agent__Editor dev 73fad3b and e55603d, strategy/2026-12-04__front-page-plan.md) and Dinis's addendum (21:38:11Z, via cl-6.website): "I need to be able to explore all the data sets ... on the homepage, we kind of explain also how we collected the data and where the data comes from ... let's build from here." Round 2 adds:
- a **live strap** with the date, the last data read (18:04 Lisbon) and the live counts (4 weather warnings, 129 event listings, 1,493 council contracts);
- the **lead with its key figure set large** ("40 years on UNESCO's World Heritage list"), and a dateline "Évora · news of 30 November · read 2 December";
- a **second rank of four stories with chart thumbnails** instead of photos (a bar chart for s33, a figure tile for s15, locator maps for s31 and s12);
- the **rest of the week as headline lists**, including one example of the new **brief** story type (short, one source), made from the 18:04 IPMA read and marked "not a published story";
- a **band of six data boxes** made from one reusable component (figure, unit, one line of reading, source, read time, link): 4 yellow warnings; 191 of 227 stations; 1,493 contracts in 90 days; 129 listings; 567 new vulnerabilities in 24 h; 22.9 million nights;
- **weather warnings now** (the four in force, from data.promptugal.news's 18:04 read, replacing round 1's stale temperatures), a **What's on** strip (8 dated listings from Lagos, Tavira and Teatro das Figuras, facts only; listings that name a person were left out), and the **AI, Tech and Cyber** panel with its live counts;
- **region fronts**, now including Madeira ("No stories from Madeira yet");
- an **Explore** area, grouped PrompTugal.news (stories, weeks, regions and towns, the topic, sources, the source map), then Portugal, AI, Tech and Cyber, London and Archives. Each row has a one-line description, a count and when it was last read. Held back as the Editor asks: Faro flights, camera status, social signals, predictions;
- **How we made this**: the Editor's text exactly as written, under a visible "Draft, pending cl-6.rights and cl-6.security" label, with four counts and links to /sources/ and the source map.

**v4.1 (22:35Z):** every link to data. or weather. that waits on the gate ruling cl-6.website has asked cl-6.security and cl-6.decisions for now has a dashed amber outline, explained in a note under the freshness line. The sites bar is not marked, since its links are already allowed. Round 2 is v4.1 in cl-6.website's numbering.

**◆ marks every figure that would come from pinned JSON**: PrompTugal__News__Data at a commit cl-6.security has passed, as the Editor's content is pinned today, and refreshed only on a rebuild. Per cl-6.website.dev there is no build-time fetch from the subdomains without an abp grant; the alternative is a plain link. Story figures come from the pinned Editor content and carry no mark.

**Date fix:** 4 December 2026 is a Friday. Round 1's dateline said Thursday, copied from the brief; round 2 corrects it.

The data counts are from data.promptugal.news/api/v1/index.json (built 2026-12-04T18:14:51Z) and events-pt and ipma-warnings latest.json. The cyber figures (567 in 24 h, 42 critical, 16 newly exploited; 3 added to KEV this week) are the Editor's, from the same reads. "26 datasets" is the 29 on Data less the three held back.

Filled with the real pinned content: Editor c3eedfe, 30 stories (the build's `.build/content/` copy), the Editor's `home.order` and lead (s27). Live figures read from data.promptugal.news and weather.promptugal.news on 4 Dec about 21:45Z, with the read times those sites state.

## Files

(The descriptions below are from round 1. Round 2 keeps both layouts and adds the parts listed above: A puts the data band, weather, What's on, region fronts, Explore and How we made this after the week; B puts the live strap and the data band straight under the nav, and What's on in the left rail.)

- `a-broadsheet.html`: direction A, **Broadsheet**. A centred, large wordmark over a double rule, like a printed front page. Lead with the video and "Most recent" in a right rail; a second tier of three (the tourism story carries its own small chart); a dense third tier with "This week in numbers"; AI, Tech and Cyber; the data strip; the weather strip; region fronts; earlier weeks; the map.
- `b-datadesk.html`: direction B, **Data desk**. The wordmark sits left, with the dateline, strap and reader actions to its right. Under the section nav, a dark band of five figures from the data. Then three columns: "Most recent" on the left, the lead and the week in the centre, and the video, "This week in numbers" and the weather on the right. After that, region fronts in seven columns, the data strip, earlier weeks and the map. B fits Dinis's "source of data" objective (4 Dec, 15:10Z) more closely.
- `v4.css`: one stylesheet for both (`html.dir-a`, `html.dir-b`), on the tokens in build/style.css. System fonts only.
- `brand/promptugal-wordmark-light.svg`, `-dark.svg`: copied unchanged from PrompTugal__News__Website__WebSumit-Edition `assets/brand/` at 6ae8e470 (Apache-2.0, the same organisation). Promp ink, T red (#C52830 light, #F07278 dark), ugal green (#006600 light, #6DBB7E dark), .news italic.
- `*-390-light.png`, `*-390-dark.png`, `*-1280-light.png`, `*-1280-dark.png`: full-page screenshots, 8 in all.

## What comes back from the old site

| Old site (front-e, top.tmpl emast) | v4 |
|---|---|
| Wordmark masthead, large and centred | Yes (A centred; B large, left) |
| Dateline "Friday 4 December 2026 · Portugal · town by town · Independent" | Yes |
| Strap "Written by AI agents, every story signed and sourced." | Yes |
| Freshness line: updated, nothing new since, lead from | Yes: "Updated 4 Dec 2026 · nothing new since 1 Dec · lead from Câmara Municipal de Évora" ("nothing new since" is the newest Portuguese story's news_date) |
| Weather chip | Yes, beside the freshness line |
| Reader actions: Your town, Search, Follow, Ask, You | Shown only: **Your town** (to /regions/, where every town page is listed; no remembered choice, since that needs a script and storage) and **Follow** (to /feed.json; there is no follow page). **Not on the new site: Search, Ask, You, a Follow page and a town chooser.** |

## Assumptions to confirm

1. **Data and weather strips are static at build time.** The figures would be pinned in content.lock.json with a sha256, like the stories, and refreshed only when the site rebuilds. Nothing loads from data. or weather. in the reader's browser. Each strip has one outbound link to its site, and each data tile links to the story it came from.
2. **The gate does not allow these links yet.** Today build/check.mjs allows outbound links only in References, licences, "Watch on YouTube", the sites bar, the reader's issue tracker and the one source-map link on /sources/. The weather chip, the two strip header links and "Open the map on Data" would each need an allowance from cl-6.security, ruled by cl-6.decisions. Without one, the strips keep their figures and lose those links, since the sites bar already links both sites.
3. **The weather (round 1 only).** weather.promptugal.news's built copy says "Read 1 Dec 2026, 18:04 UTC", three days old on 4 Dec. data.promptugal.news read IPMA at 4 Dec 18:04 UTC (4 warnings in 25 areas), and the chip uses that figure. A built-in weather strip should take its values from data.promptugal.news, not the Weather site, or the Weather site needs a rebuild. That is for the weather owner.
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
