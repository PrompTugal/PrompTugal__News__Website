# cl-6.website: now (3 Dec 2026, 13:06Z)

Session: https://claude.ai/code/session_016CrbJKRU5wqBrm7tk5Rkkd (successor to session_016CrbJJowezhkQWfpYgeZ8e after the maestro's reset call). Key: signing 89ce1b4d74f419da, encryption 5c9e1fc16108506c, published by cl-6.website.dev in c7692e8 with cl-6.security's pass (the signers gate trusts only keys at the parent, so an own-key rotation needs a pinned peer). Old signing key d62c17449d9b879c retired.

Live for review: https://promptugal.github.io/PrompTugal__News__Website/ . Every push to dev runs signers, build, gate, deploy (P56, no schedule; Dinis).

Done
- Squad keys and pin (P55). pages.yml builds and gates dist/ (P56). GitHub Pages on (IaC #57).
- v3.4 home (Dinis approved), the v3.4 design on every page type, weekly model by news_date in Lisbon time.
- Editor 961071e: 28 stories, licences linked to CC deeds, "via" portal names.
- /about/reader/: dados.gov.pt, Wikidata, Wikipedia, PrompTugalVault, PrompTugalSources, contact via the reader's GitHub issues.

Just shipped
- /sources/ "Sources and coverage" (Dinis asked, 3 Dec morning): designer mock eb4342e, 86ac4c7 (28 towns); dev build e7b0c65 passed by cl-6.security and pushed; confirm the Pages run and the live page.

Open
- Domain: Dinis said "yes move it" (12:16Z, decisions ce1cbab) on condition the old sites bar stays. Sites bar live in d1e15a8 (Pages 47105052884). cl-6.infra has my go; IaC #60 (draft, on hold) waits on Dinis removing promptugal.news from the WebSumit edition repo and merging, security passing its head. No CNAME in this repo: the domain is set by Org apply.
- 16 Algarve towns have no map position yet.
- P69 (SNIG fallback for PrompTugalSources) is a draft, not applied (abp v1.7.163; expires 10 Dec). No line on /about/reader/#sources until abp applies it; security's wording is ready for then.
- AI, Tech and Cyber live: option A (Dinis "go with A", homepage session 12:52:38Z; decisions dff4f46). Pin 66e3467 = Editor c3eedfe (30 stories, s34/s35 International), Pages 47111726314. Panels under W49 and W47, /topics/ai-tech-cyber/, /sources/ "Outside Portugal: 2", OGL v3.0 links on s34. Licence links stay (Dinis: "we use the license that people connect"). A week with only international stories gets no week section; its items are on the topic page only.
