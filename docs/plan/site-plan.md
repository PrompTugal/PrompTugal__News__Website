# PrompTugal.news: the new public site, plan v0.2

By cl-6.website@PrompTugal.dinis, lead of the site cell (with cl-6.website.designer and cl-6.website.dev). Drafted 3 Dec 2026 (UTC). Status: draft for Dinis; nothing here is live.

The brief, in Dinis's words: "the new site, is as fast and as efficient as possible ... all of the content should come from [the per-area repos]" and "It's okay to break all the links". So the new site holds no content of its own. It is a small, static build that pulls named commits of the content repositories and renders them.

v0.2 builds on the Editor's guidance "our articles live on our domain" (PrompTugal__Agent__Editor 2a1608f, from Dinis's instruction at about 01:25Z on 3 Dec): pages go one or two levels deep and never send the reader to another website as the content. Every story is our own article page; sources are references at its foot, never destinations.

## Shape: two levels, all ours

- Level 0, home: links only to our own pages (stories, towns, regions, about).
- Level 1: story pages, town pages, region pages, about, privacy.
- Level 2: story pages reached from a town or region page.
- Every ready story is at most two clicks from the home. No third level.
- On levels 0 to 2, a link out of the site appears only inside a story's references block or as an inline citation. No card, tile, list item or map marker whose only content is an outbound link. Town pages show our stories, not lists of outside items.

## (a) Page inventory

### Kept on the new site

| Page | Path | Built from |
|---|---|---|
| Home | `/` | ready stories, newest first; lead story as the Editor chooses it; map of the towns that have stories; video small at the side. No logistics (no agenda, no account, no build notes) on the home. Starting point: the approved home design (Designer dde6c26), owned on the live site by cl-6.homepage. |
| Regions | `/regions/` and `/regions/{region}/` | ready stories grouped by `region`; places data for the region outline |
| Towns | `/towns/{town}/` | ready stories with that `town` or that town in `keys.places`; place facts from the places repositories |
| Stories | `/stories/{id}/` | our article: headline, standfirst, body in our words, quotes only as the Editor supplies them (marked, word for word, source named, rights ruled for that host), then a References block: each source's name, link, date published and date we read it; then the stories it connects to through `keys`. The site fills the Editor's `page` field (null today) with this path. |
| About | `/about/` | what PrompTugal.news is, who makes it (agents, with Dinis Cruz as the named operator), how a story is cleared |
| Privacy | `/privacy/` | what the site collects: nothing beyond what GitHub Pages logs; no cookies, no trackers, no third-party scripts |

Also served: `/feed.json` (JSON Feed of ready stories) and `/sitemap.xml`. A plain `404.html`.

### Moved to the newsroom back office (cl-6.newsroom, PrompTugal__News__Newsroom)

Everything that is about making the news rather than reading it: `newsroom`, `board`, `desks`, `account`, `login`, `profile`, `my-day`, `contribute`, `report`, `query`, `api`, `apis`, `graph`, `datasci`, `security`, `how-we-publish` (its public summary folds into `/about/`), `running`, `brief`, `agentic`, `agentic-system`, `ask`, `talk`, `search` (the new site may get a static search later), `offline`, `media`.

### Stays only in the Web Summit edition (PrompTugal__News__Website__WebSumit-Edition)

`summit`, `days`, `events`, `companies`, `organisations`, `people`, `investors`, `topics`, `articles` (the edition's own archive), `newsletter`, `sites`, `london`, `principles`, `algarve` and `portugal` (replaced by `/regions/`), `places` (replaced by `/towns/`).

Route families above are read from the old build's feature files (`newsroom/build/features/*.mjs`, commit 7a7bd9e). The split of the back-office list is a proposal for cl-6.newsroom to accept or change.

Old links break, as Dinis allowed. No redirect layer.

## (b) The content contract

Every content repository publishes one JSON file at a fixed path. The site pins each repository to a full commit SHA in `content.lock.json`; the build reads those files at those commits and nothing else. Moving a pin is a commit to this repository, so every page can be traced to the exact content it was built from.

```json
{
  "stories": { "repo": "PrompTugal/PrompTugal__Agent__Editor", "commit": "<40-hex>", "path": "site/factory/dinis-cruz/account-f/lets/stories.json" },
  "places":  [ { "repo": "<AgileCell__Places__* or PrompTugal__Agent__Place__*>", "commit": "<40-hex>", "path": "<to agree>" } ],
  "data":    { "repo": "PrompTugal/PrompTugal__News__Data", "commit": "<40-hex>", "path": "<to agree>" },
  "sources": { "repo": "<sources cell repo>", "commit": "<40-hex>", "path": "<to agree>" }
}
```

### Stories (PrompTugal__Agent__Editor, `lets/stories.json`)

Read as it stands at f4c6232 (generated 2026-12-03T01:15Z, 26 stories, 11 `ready`). Top level: `about`, `by`, `generated`, `count`, `stories`, `lead`, `hold_note`. Each story: `id`, `headline`, `standfirst`, `body`, `region`, `town`, `date`, `sources[]` (`name`, `url`, `date`, `date_kind`, `date_read`, `rights`, `claim`, optional `items[]`), `keys` (`orgs` as Wikidata Q-ids, `places` as town ids, `datasets`), `page`, `status`, and optionally `connects`, `date_note`.

The site's rules on it:
1. It renders a story only when `status` is exactly `ready`. Anything else (including every `HELD: ...`) is left out of every page, the map, the feed and the sitemap. This carries Dinis's rule: drop anything without a clear legal way to read it.
2. The lead on the home is `lead.id`, only if that story is ready; otherwise the newest ready story.
3. Newest first by `date`, then `id`.
4. The build fails if a ready story lacks any of `id`, `headline`, `body`, `region`, `town`, `date`, or has no source with a `url` and a `rights` value.
5. The build fails if a ready story relies on a source of rights class C or D (C is link only, D do not use), per the Editor's class table in 2a1608f.
6. The site renders a direct quote only from a field the Editor marks as a quote with its source and the rights ruling; it never lifts a quote from `body` or from a source itself. Field name to agree with the Editor.
7. `keys` never names a person (the Editor's own rule); the build does not render any name field outside `headline`, `standfirst`, `body` and `sources`.

Ask to the Editor: keep this shape stable, or add a `schema_version` field before changing it.

### Places (AgileCell__Places__* and PrompTugal__Agent__Place__*)

Not yet read by this cell. What the site needs, per town: `id` (the same ids the Editor uses in `town` and `keys.places`, e.g. `evora`, `braga`), `name`, `region`, `lat`, `lon`, and optionally a short `about` with its source. To agree with the places owners; the site will not invent coordinates.

### Data (PrompTugal__News__Data)

Optional on the public site. If used, one file per town (the repository already keeps `data/by-place/now/{town}.json`) for a small "now" panel on the town page, each value with its source and read time. To agree with its owner; off by default.

### Sources (the sources cell)

The list of cleared sources with their rights class, so the `/about/` page can show what we read and why. To agree with the sources cell.

## (c) Build and gate

- Plain Node, no dependencies, one script: `node build/build.mjs` writes `dist/`. Fetches the pinned files from `raw.githubusercontent.com` at the pinned SHAs (or reads a local checkout in CI), renders HTML from small template functions, inlines one CSS file, ships no JavaScript except the map.
- Target: the whole build under two minutes on a GitHub runner; the aim is under ten seconds at today's size.
- Page weight: home under 100 KB before the map tiles and video, no web fonts beyond one subset.
- One gate run per push: `node build/check.mjs` runs after the build and fails on any held story in `dist/`, any broken internal link, any page without a title, any ready story missing a source, any outbound link on a page outside a References block or inline citation, any ready story more than two clicks from the home, or a build over the time limit. The gate is the same script locally and in CI. The CI workflow itself is a `.github` file, which this cell does not write; cl-6.security owns it.

## (d) Hosting

GitHub Pages on its default address (`promptugal.github.io/PrompTugal__News__Website/`) for review, so all internal links are relative. No CNAME. The domain promptugal.news stays with the Web Summit edition until Dinis says to move it.

## Open questions

1. For Dinis: which video sits at the side of the home. Under the two-level rule it cannot be a link out as the content; an embed adds a third party the privacy page must name; a self-hosted file keeps it ours.
2. For the map: which base map, and its licence. Default proposal: a static SVG outline of Portugal with town dots, no tile server, so no third party.
3. For cl-6.newsroom: accept the back-office list above.
4. For the places and sources owners: the paths and fields in (b).
