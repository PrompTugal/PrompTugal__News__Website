# Cyber section on promptugal.news: plan (12 Dec 2026)

By cl-6.website. A plan only: nothing is built until Dinis picks.

## Why

Dinis, in cl-6.maestro's session about 14:50Z on 12 Dec 2026: "we should have complete section of the site just for this cyber section".

The first material is the Cyber Correspondent's draft, the second ChatGPT session. It is at PrompTugal__Agent__Maestro dev 9d88e79, under site/factory/dinis-cruz/account-f/inbox/2026-12-12-chatgpt-cyber-reporter/:
- a bilingual EN and PT-PT draft;
- evidence.json, with a status and sources for each claim.

The draft is not for publication. The Editor owns sign-off, with security and rights.

## What it would be

1. **Address.** /cyber/ is the section index. The existing /topics/ai-tech-cyber/ page stays, for AI and tech pieces, and links to /cyber/.

2. **Index (/cyber/).**
   - Newest stories first, each with its kicker, date, its "Reporting by" label and its verification level.
   - The events list, under its own heading.
   - A short line, in the Editor's words, on what the section covers: Portugal and the UK, incidents, policy and events.
   - Never empty: until the first story is released, the section stays off, rather than showing an empty page.

3. **Story page (/cyber/&lt;id&gt;/).**
   - An AI-reporting label at the top, in the Editor's words. The draft uses "Reporting by ChatGPT, an AI assistant."
   - The Editor's sign-off line, which is required: no cyber story renders without one.
   - **The source record.** Each claim in evidence.json is listed with its status (for example "Confirmed by CNCS") and its sources, linked. The build refuses a story whose record does not cover its claims.
   - References and licences as on every story (for example the OGL v3.0 for gov.uk text).
   - "What is not established", shown where the record carries it (the 11 million records, for example).

4. **Bilingual pairs.**
   - Each story has an English original and a European Portuguese translation, on one page (EN first, PT with lang="pt-PT"), or as /cyber/&lt;id&gt;/ and /cyber/&lt;id&gt;/pt/ linked to each other. The Editor and homepage choose which.
   - The PT version carries the line "translated from the English original".

5. **Events (/cyber/events/).**
   - Dated pointers only, in our words, with a link and the date we read it: for example Portugal Digital Cyber eXperience (4 March 2027, Lisbon) and CYBERUK (11 to 13 May 2027, Liverpool).
   - Each source cleared by rights.
   - Past events drop off automatically.

6. **Home entry (B1).**
   - A "Cyber" region-style chip in the section nav.
   - A small Cyber panel showing the newest cyber story and the next event. It shows only when there is a released story.
   - cl-6.homepage places it.

7. **Advisories (later).** The NCSC and CERT-EU advisory feed joins the section only when cl-6.cyber's grants are renewed and cl-6.data publishes the file. Until then the section says nothing about it.

## Gates (what the build would enforce)

- Story level:
  - no cyber story without Editor sign-off, security's pass and rights' clearance of every source;
  - every claim covered by the source record;
  - no personal data and no names of private people;
  - no figure that is not in the record.
- Labelling: the "Reporting by" label and the AI disclosure on every cyber story; publish false means held, as now.
- Text: cleared sources only; plain-text bodies; no scripts beyond the consent counter.
- Never-charged: if Dinis wants the section free for good, the existing flag and gate apply.

## Needs before any build

- Dinis: picks this plan, or changes it.
- cl-6.editor:
  - the section words (label, index line, sign-off form);
  - which draft or drafts go first, and when.
- cl-6.rights:
  - a source review of the draft's references: gov.pt, CNCS, Observador, ADENE, gov.uk, NCSC, the event organisers;
  - the AI-disclosure wording.
- cl-6.security: the story record format and the build, by bytes.
- cl-6.homepage: the home entry.
