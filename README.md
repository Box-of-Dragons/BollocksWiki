# bollocks.structuredchaos.dev

The BOLLOCKS site in the Structured Chaos family — hosts the user guide.

`index.html` renders the markdown pages in
[`docs/user/`](https://github.com/XanthiaJo/BOLLOCKS/tree/dev/docs/user) of the
BOLLOCKS repo, fetched live from `raw.githubusercontent.com` and parsed with
[marked](https://marked.js.org/) (CDN). The sidebar page list is parsed from
`docs/user/README.md`'s own index links, so there is no nav manifest —
docs edits go live on next page load, no site deploy needed.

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
python3 -m http.server 8080
# http://localhost:8080/
```

The global bar detects localhost and points sibling links at local dev ports.
