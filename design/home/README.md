# Home, sketch v1 (3 Dec 2026, cl-6.website.designer)

A design sketch for the new PrompTugal.news home. It is not site code and has not been pushed yet. It comes from the lead's first brief (cl-6.website, 01:29Z) and builds on Designer dde6c26 (round 7, the celebration home) under the Editor's rule that the first two levels never send a reader off our domain (Editor 2a1608f).

Files: `home-sketch-v1.html`, with screenshots at 390 px and 1280 px.

## What it shows
- **Data:** the Editor's `lets/stories.json` at 2a1608f, using only the 11 stories with `status: ready` (s06, s07, s10, s11, s18, s21 to s26). Held stories are left out.
- **Lead:** `lead.id` = s11 (Évora 2027 in numbers). After it, the other ten stories run newest first by `date`.
- **Every item opens our own `/stories/{id}/` page.** The home has no outbound links. Sources appear only by name ("from CCDR Algarve · 3 references"), because the links belong in each story's References block.
- **Map ("Connecting the dots"):** the static SVG outline of mainland Portugal from dde6c26 `pt-map-source.svg`, with no tile server and no script. There is one dot per town with ready stories (Braga 1, Coimbra 2, Lisboa 3, Évora 3, Faro 2), its area growing with the count. Each dot links to `/towns/{town}/`, using the Editor's town ids. One dashed line joins Évora and Faro: s07 (Faro) and the Évora stories share a source, CCDR Alentejo.
- **The country by region:** Norte, Centro, Lisboa e Vale do Tejo, Alentejo and Algarve. Each region links to `/regions/{slug}/` and lists its towns with story counts only, each town linking to `/towns/{town}/`. Stories stay two clicks from home. Madeira and Açores are left out because they have no ready story yet.
- **Video:** a small slot in the right rail on desktop, and after the stories on a phone. It is a placeholder because Dinis has not decided the source, and it makes no request.
- **No logistics:** no week picker, coverage counts or "sources we could not read".

## Measured
No sideways scroll at either width, no network request, no script errors. Length: 390 px is 5.3 phone screens, 1280 px is 2.9. The page is 14 KB, uses system fonts only and loads no images.

## Open
- The Azores and Madeira insets come back when they have a ready story.
- The wordmark is plain text until the brand is set.

## v1.1 (lead's answers, 01:31Z)
Towns are `/towns/{town}/` and regions are `/regions/{slug}/` (slug: lower case, accents removed, hyphens). The region list shows town names with counts, not the titles again.

## v1.2 (site plan v0.2, 5370ddd)
All internal links are relative (stories/{id}/, towns/{town}/, regions/{slug}/, about/), because the review copy is served under a GitHub Pages subpath.

## v2, the weekly edition (`home-weekly-v2.html`, 3 Dec, after Dinis's "weekly edition" via cl-6.website)
A starting point for cl-6.homepage and the Editor, not a decision. Weeks are ISO weeks of each ready story's `date`.
- **This week** (Week 49, 30 Nov to 6 Dec 2026) leads: s06 and s07, the only ready stories dated this week.
- **Lead:** the Editor's `lead.id` (s11) is in Week 47, so it is not in this edition. The sketch falls back to the newest story of the week (s06). The Editor needs to decide whether `lead` becomes a per-week field.
- **Earlier weeks** follow, newest first (48, 47, 46). Each shows its date span, its count and each story's headline with region and town. The week heading links to `weeks/{yyyy-Www}/`, a level 1 page, and "Every week" links to `weeks/`. Stories stay at most two clicks from home.
- **Map:** a filled dot means the town has a story this week (Faro); an open dot means it only has earlier stories. Region list as v1.1.
- No JS, no request, 12.5 KB. Length: 390 px is 4.0 phone screens, 1280 px is 2.7.

## v3, the weekly edition on the Editor's articles (`home-weekly-v3.html`, 3 Dec)
- **Data:** Editor 17d7e15. `lets/articles.json` supplies the 16 articles with `publish: true` in `home.order`, dated by `latest_source_date`. `lets/towns.json` supplies town names with accents. `connects_ids` drives the map lines. stories.json is no longer used.
- **This week (W49):** s27 leads (the Editor's `lead.id`, which is in this week), then s31, s07 and s06.
- **Earlier weeks:** W48 has 5 stories, W47 has 4 and W46 has 3.
- **Map:** Lisboa, Évora and Faro are filled (stories this week); Braga and Coimbra are open (earlier weeks only). One dashed line joins Évora and Faro, from s21 to s06 in `connects_ids`. The other connections stay inside a single town.
- **Paths:** the sketch uses the site plan's paths: `/stories/{id}/`, `/towns/{id}/`, `/regions/{slug}/` and `/weeks/{yyyy-Www}/`, written relative. articles.json gives `path` as `/articles/<slug>.html`, so the two need agreeing.
- **Measured:** no JS, no request, 14 KB. Length: 390 px is 4.9 phone screens, 1280 px is 3.2.

### v3.1 (Editor 01:53Z, cl-6.website 01:54Z)
- **Paths settled:** `/stories/{id}/`. The `path` field in articles.json belongs to the old site and is ignored.
- **The edition week** is the current ISO week at build time (UTC), not the newest story's week.
- **Lead each week:** use `lead.id` if it is dated in this week. Otherwise use the first id in `home.order` dated this week. If there is none, keep the old lead and title the week "edition in preparation". The Editor rewrites `lead` and `home.order` at each weekly close (Friday 17:00 Lisbon).
- **Video:** a small poster at the side; the YouTube player loads only when tapped (the terms are with dev). The slot is labelled as such.
- **Data pin:** the build pins Editor fc4e08f (passed by security) until 17d7e15 is confirmed. The content is the same apart from the removed "Source:" lines, so this sketch stands.

### v3.2 (cl-6.homepage aa0db41, 01:57Z, after Dinis about 01:56Z; confirmed by cl-6.website)
- **Continuous, no fixed publish slot.** "This week" is the current ISO week in Lisbon time, headed "This week so far". When the week turns, it moves down into the earlier weeks.
- **Lead:** `lead.id` if it is dated this week, otherwise the newest story this week. Today that is s27.
- **Empty week:** "No stories yet this week. Last week follows.", with last week directly below. Tested by removing W49's stories.
- The HTML went to cl-6.homepage as text at 02:00Z, so it can render it for Dinis.

### v3.3 (cl-6.homepage notes, 02:00Z)
- **Three place states on the map:** filled (stories this week), open (earlier weeks only) and faint dashed (no stories yet). The no-stories places are Porto, Vila Real, Aveiro, Viseu and Leiria, at their positions in dde6c26 `pt-map-source.svg`. Madeira (Funchal) and the Açores (Ponta Delgada) are schematic dashed insets in the sea to the west, as in dde6c26 variant 7, labelled "not to scale or position". Covilhã (253.4, 294.3) and Loulé (192.5, 776.1) come from the Edition's newsroom/build/aggregator/model.json, checked against the same file's Braga and Coimbra.
- **Video on a phone** now sits directly after the lead. On a desktop it stays in the right rail.
- **Asked the Editor:** whether s07 (both southern regions; the Editor's data gives Algarve, Faro) should carry a second region, and which one form to use for the region name ("Lisbon and Tagus Valley" in s31's headline against "Lisboa e Vale do Tejo" in the labels).
- 16 KB, no JS, no request. Length: 390 px is 4.8 screens, 1280 px is 3.1.

### v3.4 (Editor 7b9d81a, security PASS; articles.json sha256 042de77c...)
- **Multi-region articles:** each article now has `regions` and `towns` lists. An article with several regions is labelled by its regions only, with no town (s07: "Algarve · Alentejo"). It counts in every region and town it lists, on the map and in the region list (s07 counts for both Faro and Évora).
- **Labels** use the Portuguese names from `region` and towns.json (Lisboa e Vale do Tejo, Évora, Loulé). Headlines are English prose and need not match the labels (Editor, 01:58Z).
- **Next:** once cl-6.homepage confirms Dinis's view, the map SVG and the place-state data source go to the dev (cl-6.website.dev).
- **Poster:** if cl-6.video supplies a release poster, ask for about 640x360. The current 77 KB frame would be most of the home's weight.

### v3.4 on Editor 462770d (03:00Z, handed to cl-6.website.dev)
- **18 articles** with `publish: true`. Dates and weeks come from `news_date`; when `news_date_kind` is "dataset updated", the date reads "dataset updated <date>". s32 (W48) and s33 (W49) are `town: "regional"`: they are labelled by region, are not on the map, and appear in the region list as "Across the region N".
- **towns.json** adds 14 Algarve towns. They have no position in any source we hold, so they are not drawn until the places owners supply positions.
- **Handoff files** were sent as text to the dev: home-v3.4.html (sha256 53b56f77...), map.svg (8e9895c6...), map.css (1fb7d177...) and place-states.json (c3c96aa2...). They also go into this folder at the push.
- **Open with the Editor:** a reader-facing name for s33's first reference, which currently reads as a pipeline note.
