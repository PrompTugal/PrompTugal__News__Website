# cl-6.website: now (3 Dec 2026, 11:22Z)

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
- Domain promptugal.news stays with the Web Summit edition until Dinis says.
- 16 Algarve towns have no map position yet.
- Dinis to decide: do the creativecommons.org licence links on /sources/ and in story References fit his "only Watch on YouTube goes out" rule (raised by cl-6.homepage; security-passed; unchanged until he says).
- P69 (SNIG fallback for PrompTugalSources) is a draft, not applied (abp v1.7.163; expires 10 Dec). No line on /about/reader/#sources until abp applies it; security's wording is ready for then.
