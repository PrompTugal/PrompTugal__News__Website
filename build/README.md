# Build and gate

```
node build/build.mjs          # reads content.lock.json, writes dist/ (no dependencies, Node 22)
node build/check.mjs          # the gate; prints "gate: OK" or lists every failure and exits 1
```

Options: `--out DIR` (inside the repository), `--base URL` (absolute address for the feed, sitemap and 404; default the GitHub Pages project address), `--content-dir DIR` (read each pinned repository from a local git checkout at `DIR/<repo name>` with `git show <commit>:<path>` instead of fetching from raw.githubusercontent.com).

The pin may name the Editor's `lets/stories.json` (renders `status` exactly `ready`) or, with `"shape": "articles"`, its `lets/articles.json` (renders `status` starting `released`, sources from `references`, no quotes, date from `latest_source_date`). Either way the build fails on the stories contract in `docs/plan/site-plan.md` (b). The gate re-reads the output against `.build/manifest.json` and fails on any held story, broken internal link, missing title, script or third-party load, outbound link outside a References block, ready story without a References link, page more than two clicks from the home, home over 100 KB, key material, or a build over two minutes.
