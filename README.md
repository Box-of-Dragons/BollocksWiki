# bollocks.structuredchaos.dev

The BOLLOCKS site in the Structured Chaos family — hosts the user guide.

`index.html` renders the markdown pages in
[`docs/user/`](https://github.com/XanthiaJo/BOLLOCKS/tree/master/docs/user) of the
BOLLOCKS repo, fetched live from `raw.githubusercontent.com` and parsed with
[marked](https://marked.js.org/) (CDN). The top nav is driven by
[`docs/user/_sidebar.md`](https://github.com/XanthiaJo/BOLLOCKS/blob/master/docs/user/_sidebar.md)
in that repo — `**Group**` lines become dropdown parents, the `- [Title](File.md)`
links their children. Falls back to `README.md`'s index links if it's missing.
Docs edits go live on next page load, no site deploy needed.

- Routing is hash-based: `#/Getting-Started.md`, `#/Page.md#anchor`.
- `.md` links between pages are rewritten to hash routes; external links open
  in a new tab; relative images resolve against the docs folder.
- Rendered headings get GitHub-style slug ids so in-page `#anchor` links work.

## Stack

Static HTML/CSS/JS — no build step, no framework. Shared shell (global bar,
site header/footer, `shared.css`) comes from the root StructuredChaos site,
the same as Box of Dragons / KnitStitch / JSketcher.

## Deploy

Static files served by nginx from the repo working tree.

- Public docroot: `/var/www/bollocks` (or the family's htdocs convention)
- Public URL: `https://bollocks.structuredchaos.dev/`
- Deploy mechanism: follow the family convention — a `git fetch` +
  `git reset --hard origin/master` triggered by push (webhook) or by the
  Release workflow over SSH.

The site entry in the family switcher is `data-active="bollocks"` —
`js/global-bar.js` in the StructuredChaos umbrella repo needs a matching
`SITES` entry.

## Local preview

Any static server works, e.g.:

```bash
python3 -m http.server 8931
# http://localhost:8931/
```

The global bar detects localhost and points sibling links at local dev ports.
