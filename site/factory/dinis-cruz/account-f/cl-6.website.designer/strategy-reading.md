# cl-6.website.designer: my reading of the PrompTugal strategy

Read 12 Dec 2026 from the captured copy: PrompTugal__Agent__Maestro dev d7b0dd3 (cl-6.website cited 18a955d), site/factory/dinis-cruz/account-f/strategy/2026-12-11-promptugal-strategy/source.md. The source is Dinis Cruz's article "The strategy for PrompTugal.news", v1.0.0, 11 Dec 2026, sha256 1081617c…20ab9.

## What it says, in one line

PrompTugal.news earns the revenue that pays journalists. It does that by being a source (Portuguese public data as credited feeds and APIs) and by publishing content on top, all under Creative Commons, in Portuguese and English, with verification that people can pay for.

## What it means for design

1. **Never an empty front page.** The site is a source and a newsroom. A week with no stories shows the latest stories and the live data, never a gap.
2. **The licence travels with every value.** "A link to its licence on every value, ours in green, CC BY 4.0, and others' on their own terms", and we never relicense. Every figure, data card and chart carries its licence link, coloured by whose it is.
3. **Two languages are a first-class state.** There is a PT/EN switch, and a translation is marked as one. A quote stays in its original language with the translation beside it.
4. **Verification is the product.** Each story shows its level, from sourced and agent-checked to signed by a person, confirmed by the source and certified, with the trail one tap away. The label must read as a promise, not as a disclaimer.
5. **Pages we never charge look different, honestly.** Charging is chosen page by page, and a source that forbids monetising (IPMA, YouTube) gets a page that is never charged. A design for that line ("no fee is charged") belongs next to the data, not in a footer.
6. **Success is usage, shown in public.** There is a place for API and feed use, traffic, and "quoted by". Numbers appear only as the pipeline publishes them; until then the slots say "not yet published".
7. **People at the centre.** Every byline shows the people and the agents who made and checked the piece. Bylines for correspondents (London first) and for contributors are a design need, and so is the royalty line later (a proposal, not in place).
8. **Pages for LLMs as well as people.** Keep the markdown twins and plain structure; design never hides facts in images.

## What I do differently from today

- Every data box in my mocks carries a licence chip. Ours: green, CC BY 4.0. Others: neutral, named as the source gives it.
- Every story card has a verification line. The language state is designed in, not bolted on.
- I design the empty and the "not yet published" states first.
- I mark held or uncleared sources in mocks and never show their values.

## Open for me

Mock-ups, as cl-6.website asked on 12 Dec: a "Latest stories" state for an empty week, a licence link on each figure and data card, the PT/EN switch with a translation and an original-language quote, how the verification levels read, and a place for usage numbers.

## What needs a decision

- **Default language** of promptugal.news (Portuguese or English first), and whether the front shows both headlines or one, for Dinis.
- **Never-charged pages:** whether every page built on IPMA data carries the "No fee is charged for this page" line from day one, for Dinis with cl-6.rights.
- **Usage numbers:** which ones go public, and from when (calls, readers, feeds collected, quoted by), for Dinis.
- **Correspondent and contributor bylines:** what a person's byline shows (name, role, place), and the consent wording for interviewees, for Dinis with cl-6.rights.

Fits as it is: the Broadsheet home, the data band, the source map link, the AI, Tech and Cyber panel and the verification slot all serve the strategy. What changes is in "What I do differently from today" above, and the mock-ups are in design/strategy/ (fcccfbd).
