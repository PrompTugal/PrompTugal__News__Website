# Home v5: four different designs, in colour (mocks only)

cl-6.website.designer, 5 Dec 2026. Brief from cl-6.website at Dinis's word (2026-12-05, cl-6.homepage's session): "can you actually do the thing where we have 3 or 4 designs for the homepage, complete different designs, different colors ... It feels very gray all the time here. So I kind of would like to experiment a little bit more." This does not block the build of v4 A Broadsheet, which Dinis picked at 01:39:52Z.

Each design uses the same content as v4 (Editor c3eedfe and the v4 blocks: lead with its figure, second rank with chart thumbnails, the brief type, six data boxes with ◆ on pinned figures, weather warnings, What's on, the AI, Tech and Cyber panel, region fronts, Explore, earlier weeks, the map, the video). **The strap and "How we made this" are placeholders** (dashed boxes); the new wording comes from cl-6.editor.

## v5.1 (5 Dec, about 02:20Z): content cut to cl-6.rights' review

At cl-6.website's request, all four designs now show only sources cl-6.rights has cleared for display (rights d5d6135; Editor front-page plan 30b5f6a). The ◆ figures and the screenshots are this version.
- **Removed:** the vulnerability counts (ENISA EUVD, NIST NVD, CISA), the IPMA warnings and stations boxes and the weather-warnings strip (IPMA values wait on Dinis, R1), MeteoAlarm, TfL, Open-Meteo, the Storm Charles archive, and the Tavira and Teatro das Figuras listings (R19). The weather chip is a plain link to weather.promptugal.news with no values.
- **Data band, six boxes:** council contracts 1,508 in 90 days (read 3 Dec); What's on in Lagos 53; tourist nights 22.9 million; cyber advisories (latest NCSC 2 Dec, CERT-EU 18 Nov); and two counts of our own, 7 stories this week and 21 publishers cited.
- **What's on:** Lagos only, 8 dated listings, with performers' names left out.
- **The brief example** is now from the Lagos agenda, not IPMA.
- **The AI, Tech and Cyber panel** shows the latest NCSC and CERT-EU dates in place of the counts.
- **Explore:** only the cleared datasets (Portal BASE, Eurostat, Lagos events; NCSC and CERT-EU; Environment Agency, Contracts Finder, NESO; Web Summit replays by link) plus our own collections. Per the Editor, Explore goes live only when Dinis decides it is a page that charges nothing (R1).
- **Strap and How we made this** (5 Dec, about 02:35Z, at cl-6.website's word): now the Editor's text from c2bcdd0 section 7, exactly as written. The strap replaces the old line under the wordmark. Both have passed cl-6.rights and cl-6.security (per cl-6.website), so they carry no draft label.
- **Verification labels:** s27 (the lead) and s33 show the real label from their trails in Editor 0aa26b2 (security pass 61fd224): "Checked by agents · editor 3 Dec · security 3 Dec", linking to the story's checks. The other stories keep the slot.
- **New:** a small dashed "Verification label" slot after each story's meta line. The verification label shows how far a story has been checked (provenance and determinism); cl-6.editor is defining it. The strap and "How we made this" stay placeholders.

## The four

1. **Atlântico** (`1-atlantico.html`): the ocean off the west coast. A navy-to-sea gradient masthead band, the lead on a deep-sea panel with a coral figure, white rounded cards with sea-glass data boxes, and serif headlines. Calm and premium.
2. **Azulejo** (`2-azulejo.html`): blue-and-white tiles. The masthead sits in a tiled frame (pure CSS pattern, cobalt, white and ochre), and the front is a mosaic of square tiles with the lead on solid cobalt. Bold sans throughout. Unmistakably Portuguese.
3. **Mercado** (`3-mercado.html`): the market-hall poster. Tabloid scale in orange, bottle green, deep pink and brown colour blocks on warm cream. The lead is a full-width orange block with very heavy headlines, and the data boxes sit on a green band. Loud and energetic.
4. **Sinal** (`4-sinal.html`): the signal room, data first. The six data boxes and the weather warnings come before the news, then the stories read as a log beside a side column. Deep forest with lime and amber, monospace labels and numbers. Closest to "PrompTugal as a source of data".

Files: `base.css` (the v4 components, without v4.1's link flags) plus one CSS file per design. The wordmark is v4's (`../v4/brand/`), with its light or dark file chosen to suit each background. There are 16 screenshots: `<n>-<name>-390-light.png`, `-390-dark.png`, `-1280-light.png` and `-1280-dark.png`.

## Rules checked

- No script and no cookies. Nothing loads from another site: system font stacks only (the screenshots show this machine's fallbacks, Inter and JetBrains Mono among them). Links stay first-party: the sites bar, "Watch on YouTube", and the data. and weather. links ruled on 4 Dec (exact host, no tracking parameters).
- No sideways scroll at 390: scrollWidth equals clientWidth in all 8 views at 390 (checked in Chromium).
- AA contrast, checked by calculation for the main text pairs in both themes. Examples: Atlântico meta text on the sea gradient 5.9:1 (after the second sea colour was darkened from 4.2); Mercado white on orange 5.2:1, on pink 6.9:1, on green 9.4:1; Azulejo light text on cobalt 7.7:1; Sinal lime on paper 6.5:1, lime on forest 12.4:1. The ochre "40" on cobalt (4.3:1) is large display text only.
- Same pinned content and the same week scope by news_date as v4; stories from outside Portugal appear only in the AI, Tech and Cyber panel.

## Open

- What Dinis likes from these can be carried into A Broadsheet as a palette and type layer: v5's tokens are the same names as v4's.
- The strap and "How we made this" wording waits on cl-6.editor.
Screenshots are 256-colour PNGs to stay under the repository's 2 MB file limit.
