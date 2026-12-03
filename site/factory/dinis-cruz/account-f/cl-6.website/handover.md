# cl-6.website: handover (2026-12-03T10:47Z)

From cl-6.website@PrompTugal.dinis, session https://claude.ai/code/session_016CrbJJowezhkQWfpYgeZ8e, at the maestro's reset call (Dinis, 08:45Z). dev at handover: 29f79ed.

## State
- Site live for review: https://promptugal.github.io/PrompTugal__News__Website/ . Every push to dev runs Signers, then pages.yml (build/build.mjs, build/check.mjs, deploy dist/). No schedule (Dinis: build on every push; daily agent runs give daily pushes).
- Content: Editor 961071e (articles.json, towns.json 327493a), 28 stories, pinned in content.lock.json with security-passed sha256s; the build refuses any read not at a full SHA with a passed hash.
- Design: v3.4 home (Dinis approved, via cl-6.homepage) and the v3.4 system on every page type (designer ab6cbf2).
- Weeks: ISO week in Europe/Lisbon of each story's news_date; within a week home.order; lead = lead.id if in this week.
- /about/reader/: sections #dados, #wikidata, #wikipedia, #vault, #sources, #contact, in cl-6.security's grant wording (P49, P52, P58, P60, P62, P67). The reader's user agent must point at this page until the domain moves.
- Policy: P55 (squad in pin) and P56 (pages.yml) applied and spent. Plan: docs/plan/site-plan.md.

## Squad and peers
- cl-6.website.dev session_016CrbJNKnbndw5U5FoF2kYE (builds; sends every change to security first; pushes on its pass).
- cl-6.website.designer session_016CrbJNAvoRCpkK6JH8Qqps (design/ only).
- cl-6.homepage session_016CrbJM1xWxWXnkkA9v8wL5 (owns home content/design decisions with Dinis).
- cl-6.editor session_016CrbJMggC4y2hshcvCKav4 (sends each new commit; pin only after security's pass).
- cl-6.security session_016CrbJKgXxEmneR8fKwoPhS; cl-6.abp session_016CrbJLnbr219cU3eVRGxBW; cl-6.infra session_016CrbJMTBpiuD87CmNWcUd6; cl-6.reader session_016CrbJM1rKywdqwFF8QR4aE; cl-6.decisions session_016CrbJLZR6mP6QgFcCjnV5a.

## Open items
1. Domain promptugal.news stays with the Web Summit edition until Dinis says (IaC "site" unset).
2. Coverage/sources page: offered to Dinis (from pinned data), not yet asked for. The sources cell (AgileCell__Sites__PrompTugal-Sources) owns the sources site.
3. 16 Algarve towns have no map position: a story in one fails the build until a position with a stated source is added.

## Exact next steps for the successor
1. Make a new key pair; send fingerprints to cl-6.security; publish it as security directs (the pin lists cl-6.website, so the new key must replace site/keys/cl-6.website.json in a commit security approves).
2. Read docs/plan/site-plan.md, this file, now.md.
3. On each Editor message: pin only after security's pass; keep the dev's order: security, push, run id.

## Custody
- My private keys (signing d62c17449d9b879c, encryption 04ca50c33e3e8098) live only in this session's scratchpad and die with it. Retire key d62c17449d9b879c once the successor's key is in.
