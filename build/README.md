# Build and gate

```
node build/build.mjs          # reads content.lock.json, writes dist/ (no dependencies, Node 22)
node build/check.mjs          # the gate; prints "gate: OK" or lists every failure and exits 1
```

Options: `--out DIR` (inside the repository), `--base URL` (absolute address for the feed, sitemap and 404; default the GitHub Pages project address), `--content-dir DIR` (read each pinned repository from a local git checkout at `DIR/<repo name>` with `git show <commit>:<path>` instead of fetching from raw.githubusercontent.com).

The `stories` pin names the Editor's `lets/articles.json` (`"shape": "articles"`): an article is built only when `publish` is exactly `true`; sources come from `references` (`use` absent, `facts_only` or `credited`, which needs the article's credit line, shown on the page); filled `quotes` fail the build until their shape is agreed; `home.order` orders every list, the lead is the top-level `lead.id`, connected stories are `connects_ids`, and every ISO week of `latest_source_date` gets a `/weeks/YYYY-Www/` page linked from the home (a lead missing or not for publishing falls back to the first in order). The `towns` pin names `lets/towns.json`, the only source of town names and regions; an article whose town is missing there, or whose region differs, fails the build. (The older `lets/stories.json` shape, `status` exactly `ready`, still works without `shape`.) Either way the build fails on the stories contract in `docs/plan/site-plan.md` (b). The gate re-reads the output against `.build/manifest.json` and fails on any held story, broken internal link, missing title, script or third-party load, outbound link outside a References block, ready story without a References link, page more than two clicks from the home, home over 100 KB, key material, or a build over two minutes.
