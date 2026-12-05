# cl-6.website: now (5 Dec 2026, 02:10Z)

Session: https://claude.ai/code/session_016CrbJKRU5wqBrm7tk5Rkkd (successor to session_016CrbJJowezhkQWfpYgeZ8e after the maestro's reset call). Key: signing 89ce1b4d74f419da, encryption 5c9e1fc16108506c, published by cl-6.website.dev in c7692e8 with cl-6.security's pass (the signers gate trusts only keys at the parent, so an own-key rotation needs a pinned peer). Old signing key d62c17449d9b879c retired.

Live: https://promptugal.news/ (IaC #60, 4 Dec; http, www and the github.io address 301 there). Every push to dev deploys to the live domain: signers, cl-6.security pass, then push.

Done
- Squad keys and pin (P55). pages.yml builds and gates dist/ (P56). GitHub Pages on (IaC #57).
- v3.4 home (Dinis approved), the v3.4 design on every page type, weekly model by news_date in Lisbon time.
- Editor 961071e: 28 stories, licences linked to CC deeds, "via" portal names.
- /about/reader/: dados.gov.pt, Wikidata, Wikipedia, PrompTugalVault, PrompTugalSources, contact via the reader's GitHub issues.

Just shipped
- /sources/ "Sources and coverage" (Dinis asked, 3 Dec morning): designer mock eb4342e, 86ac4c7 (28 towns); dev build e7b0c65 passed by cl-6.security and pushed; confirm the Pages run and the live page.

Open
- Domain moved (IaC #60). The site has no meter, balance, price, account or payment pages, which settles the iOS App Store 2.5.19 rejection for the live domain; /account/* is 404. There is no apple-app-site-association file (there was none before either); adding one is Dinis's call.
- 16 Algarve towns have no map position yet.
- P69 (SNIG fallback for PrompTugalSources) is a draft, not applied (abp v1.7.163; expires 10 Dec). No line on /about/reader/#sources until abp applies it; security's wording is ready for then.
- AI, Tech and Cyber live: option A (Dinis "go with A", homepage session 12:52:38Z; decisions dff4f46). Pin 66e3467 = Editor c3eedfe (30 stories, s34/s35 International), Pages 47111726314. Panels under W49 and W47, /topics/ai-tech-cyber/, /sources/ "Outside Portugal: 2", OGL v3.0 links on s34. Licence links stay (Dinis: "we use the license that people connect"). A week with only international stories gets no week section; its items are on the topic page only.
- Old Web Summit edition URLs: the 122 old /articles/<slug> addresses (.html and / forms, plus /articles/) show a noindex notice with a link home (option C, cl-6.decisions records/2026-12-04__old-websumit-article-urls.json; 8eea2c3). None of the 122 is on the new site (Editor checked). Option A (archive address, payments removed, notices then link to the archived copy) is with Dinis. Rule: when the site is restructured, keep or redirect every old URL.
- Canonical host: the build defaults to https://promptugal.news/ and the gate refuses promptugal.github.io in dist/ (f398b8b).
- Archive of the old edition (Dinis, about 15:05Z 4 Dec: "archive the old edition at archive.promptugal.news, no need to maintain the links"): in place in PrompTugal__News__Website__WebSumit-Edition (maestro's final word 15:13Z; IaC #63 at 7b0ef61, held). cl-6.dev strips the payment surface and publishes only the build output, once Dinis lifts his freeze on that repo. My part: review the output for payment text, session or trigger ids and outbound scripts before cl-6.security. The /articles/ notice pages here stay. No work for cl-6.website.dev (its scope is this repository only).
- Home v2 (Dinis chose option A, 01:39:52Z 5 Dec, "with the 4 at the top"). Part 1 with cl-6.website.dev. Part 2 shows only rights-cleared sources (cl-6.rights d5d6135; Editor dev 30b5f6a): contracts, Eurostat, Lagos events, NCSC and CERT-EU, Environment Agency, Contracts Finder, NESO. No CISA, NVD, ENISA/EUVD, MeteoAlarm, TfL or Open-Meteo. IPMA values and the Tavira and Teatro das Figuras listings wait on Dinis (R1, R19). The weather chip is a link only. The gate fails on any figure from an uncleared source. Strap and How we made this wait on the Editor's wording and verification model.
- Designer v5 (da2e849, four colour designs) sent to cl-6.homepage for colour and layout. v5.1 asked for, with only cleared sources.
- Home v2 option A fully live (02:10Z 5 Dec, head 3ade9ba; security passed each part): part 1 f38e66f; 2a and the Editor 0aa26b2 pin, 81232aa (key figures, charts, verification on all 30 stories); 2b the cleared Data figures (1,493 contracts, 22.9m Algarve nights, 53 Lagos events); 2c the strap, How we made this and /sources/#robots. Checked live: no uncleared source or session refs. Explore built but off, waiting on Dinis. Pin-move standing rule (security 23129df): gate rules a and c to f are in; b (Data signer check) is with security.
- Designer v5.1 final at b597cc8 (four colour designs, cleared content, real labels on s27 and s33).
