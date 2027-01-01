# AGENTS

Guidance for coding agents working in this repository.

## What this is

The `bollocks.structuredchaos.dev` static site — the BOLLOCKS user guide,
rendered client-side from `docs/user/` in
[XanthiaJo/BOLLOCKS](https://github.com/XanthiaJo/BOLLOCKS) (branch `dev`).

- `index.html` — single page, family shell (global bar, site header,
  subheader, `.page-layout` with `.container` + `.sidebar--sticky`, footer)
- `js/site.js` — fetches markdown from `raw.githubusercontent.com`, renders
  with marked (CDN), hash-routes pages, builds the sidebar nav from the
  local `*.md` links in `docs/user/README.md`
- `css/site.css` — overrides only; `shared.css` from the root site loads first

## Conventions

- Plain HTML/CSS/JS, no build step, no framework, no dependencies to install.
- Match the family shell — see the StructuredChaos umbrella repo's
  `docs/ui.md` for the shared layout/CSS conventions.
- Conventional Commits drive the family's versioning/changelog tooling.
- Sidebar order/titles come from `docs/user/README.md`'s link list in the
  BOLLOCKS repo — don't hardcode a page list here; if the fetch fails the
  nav falls back to the GitHub contents API, then a graceful error.
