# Presentation Framework

A personal presentation framework built **on** reveal.js 6 - not wrapped around it.
Reveal.js is the base; the only daily command is `npm start` (Reveal's own Vite dev
server). GSAP, D3, Alpine, custom-property theming and a multi-file slide loader all
ride that one pipeline invisibly.

## Daily workflow

```
npm start          # Reveal's Vite dev server on http://localhost:8000  (the only command)
npm run edit       # the same server + deck studio, a browser editor at /__editor/
npm run build:deck # static export of the current deck -> deck-dist/  (for publishing)
```

Everything else goes through one command, `deck` ([`docs/handbook.md#commands`](docs/handbook.md#commands)):

```
npm run deck -- lint      # slides, shared vocabulary and deck.config.js (schema-checked)
npm test                  # every test suite (deck test); add --browser for deck studio in Chromium
npm run deck -- new slide --title "Text" --end
npm run deck -- doctor    # Node, dependencies, Reveal build, Chromium
```

CI (`.github/workflows/ci.yml`) runs the lint, the tests and a deck build on Node 20.19, 22
and 24, plus the deck studio browser test.

**Deck studio** (`npm run edit`) is an optional browser editor for slides: Monaco on
the left, the real deck live beside it (unsaved edits included), a drag-to-reorder
slide list, an animation timeline for fragments, transitions and auto-animate
(with an outline of exactly what morphs between slides), and inspectors for
`deck.config.js`, skins and components. Right-click any element in the preview
to animate, style or edit it in place. It follows
md-doc-pipeline's browser editor. See [`editor/README.md`](editor/README.md).

`npm run build` (Reveal's own full build, regenerates `vendor/reveal.js/dist/`)
still works - run it after merging an upstream update.

## Architecture

- **Base:** reveal.js 6.0.1, kept intact and isolated under `vendor/reveal.js/`
  (`js/`, `css/`, `plugin/`, `dist/`, `test/`, `examples/`, build `scripts/`) -
  the vendored library, separate from this framework's own layer (`src/`) and
  from deck content (`slides/`, `components/`, `deck.css`). Upstream is the git
  remote `upstream`; `git fetch upstream && git merge upstream/<tag>` won't merge
  cleanly any more (upstream's own layout still has `js/`/`css/`/`plugin/`/... at
  its root) - see [repo layout](docs/handbook.md#conventions-repo-layout) for the resolution
  procedure.
- **Entry:** `src/main.js` - the single module (styles -> component registry ->
  Reveal + Notes + Markdown, then highlight.js and Alpine only when a slide needs them). `index.html` carries no `<link>`s;
  all CSS flows through `main.js` so it is cascade-layered.

### Custom-property tiers (single source of truth)

| Tier | File | What |
|---|---|---|
| 1 primitive | `src/styles/vars/primitives.css` | raw values (`--color-*`, `--size-*`, ...) |
| 2 semantic  | `src/styles/vars/semantic.css`   | role names (`--bg`, `--fg`, `--primary`, ...) + `[data-theme]` skins |
| theme map   | `src/styles/theme/deck.css`      | semantic -> Reveal's `--r-*` API (framework plumbing) |
| deck look   | **`deck.css`** (repo root)       | the one file you edit per deck: brand knobs + deck-wide element tweaks |

Components, GSAP, D3 and Alpine consume **tier 2 only**. These are CSS custom
properties / CSS variables - not "tokens".

### Making a deck your own

Edit **`deck.css` at the repo root**. It carries a commented menu of brand knobs
(`--primary`, `--bg`, `--fg`, `--muted`, `--font-*`, `--text-root-size`) - uncomment and
change - plus the deck-wide element tweaks (list sizing, etc.). It loads last, in
`@layer deck` (the highest layer), so anything set there wins with no
`!important`. The tiered files under `src/styles/vars/` hold the full system and
sane defaults; `deck.css` is the 90% surface.

### Cascade layers (low -> high)

```
reveal.reset, reveal.base, reveal.theme, vars.primitive, vars.semantic, theme, components, deck
```

Reveal's own CSS is wrapped into the `reveal.*` layers by
`src/styles/vendor/reveal-base.scss` so deck styling overrides it by layer, not by
specificity. `index.html` also carries the bare `@layer` order statement so a
minifier can't reorder precedence.

### Canonical components

One definition per component in `components/<name>/index.js` (repo root - deck
content, not `src/`), listed once in `src/components/registry.js` (framework
machinery). Slides place a `<deck-*>` tag - never restyle, never duplicate
markup/style/behaviour. See `src/components/README.md` and `components/README.md`.

### Slides

One file per slide in `slides/` (`.md` or `.html`, `NN[.M]-<slug>` naming).
`build/vite-plugin-slides.js` stitches them into `index.html`'s `<!-- @slides -->`
marker at dev and build time. Each slide is written to be **portable** - copy it
into another framework deck and it renders. See `slides/README.md`.

### Re-skin

```js
document.documentElement.dataset.theme = 'dark';
```

A skin is a `[data-theme="<name>"]` block in `src/styles/vars/semantic.css`.

## Editing a deck

The `src/` tree is framework machinery - you don't touch it. Two root-level
files are the deck-author surface:

- **`deck.css`** - look: brand knobs, type scale, element tweaks, utility classes.
- **`deck.config.js`** - Reveal knobs: slide size, transition, `slideNumber`, `hash`.

Plus `slides/` (one file per slide) and `index.html` (the `.reveal > .slides`
skeleton).

## Docs

**[`docs/handbook.md`](docs/handbook.md)** is the one guide, for people and agents:
[getting started](docs/handbook.md#getting-started), [conventions](docs/handbook.md#conventions),
[authoring slides](docs/handbook.md#authoring), [charts and diagrams](docs/handbook.md#components),
the [slide camera](docs/handbook.md#camera), [themes](docs/handbook.md#themes),
[plans](docs/handbook.md#planning), and the [command](docs/handbook.md#commands) and
[configuration](docs/handbook.md#configuration) references. [`docs/README.md`](docs/README.md)
indexes it with the guides that live beside their code. What changed, release by release,
is in [`CHANGELOG.md`](CHANGELOG.md).

## Authoring skills

[`.agents/skills/`](.agents/skills/README.md) splits the handbook into task-sized
[Agent Skills](https://agentskills.io) (linked as `.claude/skills` for Claude Code), roughly in
workflow order:

- `presentation-planner` - Q&A interview -> `presentation-plan.md` (a brief + a
  section outline)
- `deck-builder` - a plan or an outline -> `slides/` stubs (title, overview,
  a stub per section, closing takeaways)
- `slide-builder` - add / edit / reorder / renumber individual slides
- `deck-charts` - a chart or diagram on a slide (Vega-Lite, Mermaid, `<deck-chart-*>`)
- `deck-camera` - fragments, auto-animate rungs, camera moves, `<deck-zoom-story>`
- `artefact-builder` - a new reusable `<deck-*>` component (chart, diagram, hero)
- `skin-builder` - a `[data-theme]` brand skin
- `upgrade-slide` - bring an older slide onto the current `deck.css` utilities
- `deck-setup` - install, run, configure, check and publish

Each skill is a hand-written recipe plus the handbook sections it needs, regenerated with
`npm run skills`; `npm run skills -- --install <folder>` links them into another agent's skills
folder.

## Deviations from a plain reveal.js 6.0.1 checkout

- `package.json`: `name` kept as `reveal.js` (so `plugin/*/index.ts` self-reference
  imports still resolve under `tsc`); identity, `dependencies`, and a `build:deck`
  script added; `react:*` scripts removed. All library paths (`main`/`module`/
  `types`/`files`/`exports`, and every script) point into `vendor/reveal.js/`.
- `vite.config.ts`: `@ -> /src` alias + the `slides()` plugin (two lines), plus
  the `reveal.js`/`reveal.js/plugin`/`reveal.css` aliases and the library's
  `outDir` retargeted at `vendor/reveal.js/`.
- Removed: `react/`, `.github/`, `demo.html`. Kept `css/theme/` (its sources feed
  `npm run build`; nothing links the compiled output) and `test/` / `examples/` -
  all now under `vendor/reveal.js/`, isolated from this framework's own `src/`.
- `src/styles/vendor/reveal-base.scss` uses Sass `@import` (deprecation warnings,
  not errors) to inline Reveal's CSS inside `@layer` blocks.

---

Built on [reveal.js](https://revealjs.com) by Hakim El Hattab - MIT licensed
(`LICENSE`).
Third-party notices (Vega and Vega-Lite specs, basemap data): [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
