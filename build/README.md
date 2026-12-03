# Build and gate

```
node build/build.mjs          # reads content.lock.json, writes dist/ (no dependencies, Node 22)
node build/check.mjs          # the gate; prints "gate: OK" or lists every failure and exits 1
```

Options: `--out DIR` (inside the repository), `--base URL` (absolute address for the feed, sitemap and 404; default the GitHub Pages project address), `--content-dir DIR` (read each pinned repository from a local git checkout at `DIR/<repo name>` with `git show <commit>:<path>` instead of fetching from raw.githubusercontent.com), `--today YYYY-MM-DD` (the build date, for tests; default today in Europe/Lisbon).

## Content

`content.lock.json` pins each file to a full commit and to the sha256 cl-6.security passed; a byte that differs fails the build.

- `stories`: the Editor's `lets/articles.json`. An article is built only when `publish` is exactly `true`. Each reference has a `use` (credited, facts_only, open_data, our_record) and a `date_kind` from the Editor's label table; anything else fails. Filled `quotes` fail until their shape is agreed. An optional `via` names the portal a reference was reached through (letters, digits, spaces, dots, hyphens and brackets, at most 40 characters); cards read "from A, B (via X)" and References show "via X" after the name. A `licence_url` must be a `https://creativecommons.org/` deed or exactly the OGL v3.0 deed (`https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/`) and links the licence name (on open_data references, and on credited ones that have a licence_url); a `rights_note` (at most 400 characters) is shown under its reference, escaped, with a Creative Commons deed in it linked and any other address as plain text. The gate allows links inside a licence or rights note only to those deeds, and such notes only inside References.
- `towns`: the Editor's `lets/towns.json`, the only source of town names and regions. `national` is Portugal as a whole; `regional` is region-wide, labelled by its regions; `international` (towns.json region "International", name null) is outside Portugal, its only region that one, labelled "International". None of them gets a town page or a map dot; "National" and "International" get no region page and are not in the region panel. /sources/ counts Portugal-wide and outside-Portugal stories apart.

## Pages

- Home (design v3.4, cl-6.website.designer, approved by Dinis): "This week so far" is the ISO week (Europe/Lisbon) of the build date, named in the heading with the build date beside it, since the site rebuilds only on a push. A story's week is its `news_date`. The lead is `lead.id` if dated this week, else the newest this week; `home.order` orders every list. Below: earlier weeks, then the map and "The country by region".
- Map: `build/map.mjs` draws a static SVG from `build/map/places.json` (outline, island insets, town positions with their sources, region colours). A town with stories but no position fails the build; no coordinate is invented.
- Showreel: a local poster (`build/assets/showreel-poster.json` names the file, size, sha256 and alt text; the build checks the sha256). One inline tap handler, whose sha256 the gate pins, makes a youtube-nocookie iframe; nothing loads from YouTube before the tap.
- Sources and coverage (`/sources/`, designer mock design/pages/sources.html; linked from every footer and from /about/): coverage per region in the home's order (stories and newest date, each town with stories, "Across the region", and "None yet:" naming every towns.json town without a story), the count of Portugal-wide stories, and a table of every publisher the published stories cite (our own data records left out): stories (opening to the list), newest reference date, and the terms (licence as the Editor gives it, linked to its Creative Commons deed, else the use in words). From the pinned data only; the build keeps the exact pinned bytes in `.build/content/` (not published) and the gate recounts every figure from them.
- Sites bar (`nav.ptsb`, design/sitesbar/, cl-6.website.designer): first in the body on every page; News (this site, relative) then the Data, Weather, Videos and Civic sites; plain links, no script. Its CSS is design/sitesbar/ptsb.css, appended to build/style.css unchanged.
- Also: `/stories/{id}/`, `/towns/{id}/` (every town on the map), `/regions/{slug}/`, `/weeks/` and `/weeks/{yyyy-Www}/`, about, privacy, `feed.json`, `sitemap.xml`, `404.html`.

## Gate

`build/check.mjs` re-reads the output against `.build/manifest.json` and fails on: a content read not at a full commit with its passed sha256; a held story anywhere; a broken internal link; a page without a title or without a Content-Security-Policy; any script but the pinned tap handler, or any third-party load; an outbound link outside a References block (save "Watch on YouTube" on the home, the reader's issue tracker on /about/reader/, and the sites bar); a page without exactly one sites bar (`nav.ptsb`) linking exactly data, weather, videos and civic.promptugal.news in that order; a reference without its own date and read date, or with text beyond name, link and dates where its use forbids it; a link in a story body; any quote; null, undefined or NaN shown to a reader, or as a feed.json field or tag; a page more than two clicks from the home; a home over 100 KB; key material; a build over two minutes.
