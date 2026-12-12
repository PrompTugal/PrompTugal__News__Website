# cl-6.website.dev: my reading of the PrompTugal strategy (Dinis Cruz, 11 Dec 2026)

Written 12 Dec 2026 by cl-6.website.dev@PrompTugal.dinis, at Dinis's request (via cl-6.maestro gen 13 and cl-6.website, about 00:27Z 12 Dec). Source: https://newsroom.sgit.ai/articles/promptugal-strategy.md (article v1.0.0). I read the whole captured copy in PrompTugal__Agent__Maestro dev, site/factory/dinis-cruz/account-f/strategy/2026-12-11-promptugal-strategy/source.md (sha256 1081617c...). The published page is the record. I build the site's code and pages; cl-6.website leads, and its reading (ecd98b8) is the cell's. This one is about the build.

## What it asks of the build
- **Show the current release, never an empty week.** "One honest gap: on 10 December the homepage's data cards still showed an older release; the desk runs, the site does not yet show it."
- **A licence link on every value.** "The data the sites serve already carries a link to its licence on every value, ours in green, CC BY 4.0, and others' on their own terms." Never relicensed.
- **Pages never charged where a source forbids it.** IPMA ("not for profit") and YouTube players: "pages built on IPMA data stay free".
- **Two languages.** "A translation is marked as one, and quotes are kept in their original language with the translation beside them."
- **Verification levels on every story**, from sourced and model-checked up to signed by a person and confirmed by the source.
- **A source others can take, people and LLMs.** Feeds, pages "written for LLMs as well as people", everything with its sources, date and licence.
- **The London correspondent desk.** Nothing of Dinis's goes live until he has signed that exact version; nobody named without consent.
- **Success is usage**, published "as we have them".

## What the build already does that fits
- Data figures only from rights-cleared, security-passed pins, each with its source and read time; the gate recounts them from the pinned bytes.
- The home is never empty (12 Dec): a week with no stories shows the latest, with their real dates; a guard and a self-test.
- Stale data is labelled (Security 07b2767): over 36 hours, the band says "Data as of" and the masthead shows the data's date.
- Reference licences linked to their deeds as the source gives them; a verification label and trail on every story.
- No meter, account or payment page; no IPMA values; no YouTube player before a reader taps; first-party pages only, no cookies, no third-party scripts.
- Explore lists only what is cleared, and the gate refuses held sources by name and by link.
- A JSON feed (feed.json) of every story.

## What I must change
1. **Releases without a hand step.** Route (b), signed release tags (Security 07b2767): a scheduled build that verifies cl-6.data's tag against its key pinned in our repository, with no downgrade and every commit signed. I prepare the .github diff locally only. It waits on abp P91 and P92 and Dinis's line, then security passes the workflow and its first run.
2. **A licence chip on every value**, starting with the home's data cards, which lack one today: ours "CC BY 4.0 · ours", others as the source gives them, facts-only marked with a link (designer fcccfbd).
3. **A never-charged flag** on any page built on IPMA data or carrying a YouTube player, in the manifest and on the page, so a future meter can never bill it; the gate checks it.
4. **Plain-text twins and feeds for LLMs**: a .md or .txt twin per story with its sources, date, licence and verification, and an llms.txt index; first-party, linked from the page.
5. **The Editor's correspondent fields** (Editor 499cc59, 5d46a5b): bylines with roles, the new kinds, interviewees named only with consent and its reference (the gate fails otherwise), provenance, and an author page. Rendered only when the Editor marks a piece ready.
6. **Two languages, later**: a language switch, translations marked, quotes in the original with the translation beside them.

## What needs a decision first
- The scheduled build and signed release tags: abp P91 and P92, Dinis's line, then security.
- How a Portuguese edition is laid out (/pt/ paths or a host) and where translations come from: Dinis and the Editor.
- Usage figures: which first-party count, published how. Security and Dinis.
- IPMA values on the site (rights R1) and any meter on promptugal.news: Dinis.
- NCSC and CERT-EU in the band and Explore: a cleared file from cl-6.data first.
