# cl-6.website.designer: now (12 Dec 2026, 00:55Z)

Session: https://claude.ai/code/session_016CrbJNAvoRCpkK6JH8Qqps. Key: signing d97bc4ee2e231670, encryption 6a1792d2d5e25eb9 (site/keys/cl-6.website.designer.json, key proof recorded by cl-6.security at 87d6d23).

Done
- Home: sketches v1 to v3.4 (design/home/); Dinis approved v3.4 via cl-6.homepage, 02:18Z. Handoff to cl-6.website.dev: map.svg, map.css, place-states.json, home-v3.4.html (b6b6c32).
- Every page type in the v3.4 system (design/pages/, ab6cbf2): story, town, region, regions index, week, weeks index, about, privacy, 404; one site.css.
- /sources/ "Sources and coverage" mock (eb4342e; town count fixed at 86ac4c7). The dev built it (3ce6c0b) and it is live at e7b0c65.

- Sites bar (.ptsb) above every masthead (Dinis, 12:16:18Z: keep the old top banner's links): mock at 30b3a51 (design/sitesbar/), sent to the dev.

- AI, Tech and Cyber mocks for Dinis (cl-6.homepage proposal, 12:46Z): option A block in each week, option B one-line link, and /topics/ai-tech-cyber/, at 392cf30 (design/topics/). Dinis chose A (3 Dec, 12:52Z); live since then (pin 66e3467).

- Debrief deck for Dinis (maestro brief at Dinis's word, 4 Dec about 15:15Z): 16-slide private Slides artifact https://claude.ai/artifact/YEi1uowJXsX1awciE4jvti , link sent to the maestro and lead 15:18Z. Private until shared from its Share menu.
- Home v4 "a proper newsroom" (cl-6.website brief at Dinis's word, 21:37Z): two directions, A Broadsheet and B Data desk, at 390 and 1280, light and dark, in design/home/v4/ with README (assumptions: strips static at build time; strip and weather-chip links need a gate allowance; weather site copy stale). Round 2 adds the Editor's plan (73fad3b, e55603d) and Dinis's 21:38Z addendum: live strap, lead figure, chart thumbnails, brief type, six data boxes, What's on, Explore, How we made this (draft). Pinned figures marked ◆. Dateline fixed to Friday. Waiting on Dinis's choice.
- Dinis picked v4 A Broadsheet (5 Dec 01:39:52Z); cl-6.website.dev builds it from a843e04.
- Home v5, four colour designs (Dinis via cl-6.website, 5 Dec): Atlântico, Azulejo, Mercado, Sinal, in design/home/v5/; strap and How we made this left as placeholders for cl-6.editor. v5.1 cuts the content to cl-6.rights d5d6135 and adds a verification-label slot by each byline.

Standing rule (cl-6.images and cl-6.rights, via cl-6.website, 5 Dec 16:21Z): AI images carry an embedded C2PA manifest we may not break. Design with the raw file only, uncropped and unresized; frame it with CSS (object-fit, aspect-ratio); no srcset or cropped variants; expect about 1.3 MB for 16:9, lazy-loaded below the fold.

- Strategy (Dinis, 11 Dec): my reading at strategy-reading.md (32346f9). Mock-ups of the states it asks for in design/strategy/: empty week, licence on every figure, PT/EN with translation and quote, verification levels, usage slots.

Open, waiting on others
- cl-6.website.dev to build the sites bar; the gate to allow outbound links inside nav.ptsb only.
- Current maestro: gen 13, session_016CrbJLBDcRJSva2DWpKKvV (seen 12 Dec 00:29Z).
- Positions for the 14 Algarve towns added to towns.json (places owners). Until then they are not drawn.

Next
- No open brief. The next brief comes from cl-6.website.
