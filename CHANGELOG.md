# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **One `deck` command** (`npm run deck -- <command>`): `start`, `edit`, `build`, `lint`,
  `test`, `check`, `pdf`, `visual`, `theme import`, `new slide`, `new component` and
  `doctor`. The old npm scripts still work and call the same code.
- **`deck.config.js` schema.** `deck lint` checks every key's type, range and allowed values,
  and names an unknown key. Deck studio's Deck form and autocomplete use the same schema.
- **`deck check`** opens every slide in Chromium and reports content past the frame, elements
  running off the sides, images without alt text, empty links and unlabelled charts.
- **`deck pdf`** prints the deck through Reveal's print view: one page per fragment step, charts
  drawn first, the slide gutter kept, and each camera-slide step framed where the camera is.
- **`deck build --single-file`** writes one self-contained `deck-single/index.html` that opens
  from disk with no server and no network.
- **`deck visual`** compares every slide with a committed screenshot in `visual-baselines/`,
  leaving actual and diff images on failure. `--docker` makes and checks the baselines in
  Playwright's pinned image, so they match CI pixel for pixel.
- **`deck theme import`** turns an md-doc-pipeline theme CSS into a `[data-theme]` skin, reading
  colours and fonts with md-doc's own rules, so documents and decks share one brand source.
- **`deck import`** turns an md-doc-pipeline slide deck (headings and `<!-- slide: … -->`
  directives) into one portable `.md` slide per slide, so one Markdown file builds both a
  PowerPoint (md-doc) and a reveal.js deck. Columns, stat tiles, quotes, centred and image
  layouts, backgrounds, notes, Mermaid and local images all carry across.
- **Several decks in one repo.** `decks/<name>/slides/` (with an optional own
  `deck.config.js` and `deck.css`) is another deck; `deck --deck <name> <command>` works on
  it, with its own build folder, PDF and screenshot baselines. Components and `public/` are
  shared.
- **`.stat` utility** for big-number KPI tiles, and light text on any slide with a dark
  background (`.has-dark-background`).
- **Handbook and skills pack.** `docs/handbook.md` is the one guide. The nine agent skills in
  `.agents/skills/` take their references from it (`npm run skills`), and `AGENTS.md` (with a
  `CLAUDE.md` shim) is the agent entry point.
- **CI** (`.github/workflows/ci.yml`):
  - lint, tests and both builds on Node 20.19, 22 and 24;
  - a Chromium job: the deck studio smoke test, Reveal's own suite, `deck check` and a
    `deck pdf` artifact;
  - the `deck visual` screenshot job.
- **Type checking.** `npm run typecheck` (also run by `deck test`) checks `scripts/`, `build/`,
  `src/` and `editor/server/` from their JSDoc.
- **Docs coverage test.** `npm test` fails when a command, flag, npm script, config key,
  component, attribute, guide or skill is undocumented, or a relative link is broken.

- **`npm run format`**, and a format step in `deck test`: the repo is in Prettier's style and
  stays so. Third-party code, generated files, the chart files shared with md-doc and
  authored Markdown and HTML are left alone (`.prettierignore`).

### Changed
- **First load is 10× smaller** (4.2 MB to 422 KB):
  - highlight.js and Alpine load only when a slide needs them;
  - Vega and Mermaid load one slide before they are shown;
  - the entry bundle is 256 KB, down from 1.28 MB.
- The package is named `presentation-framework`; the vendored Reveal is a real local package
  (`vendor/reveal.js`), so `Reveal.VERSION` is correct (6.0.1).
- Reveal's own QUnit suite runs again (`npm run test:vendor`, on playwright-core).
- `playwright-core` is pinned to an exact version: the screenshot baselines depend on its
  browser build.
- Skills live in `.agents/skills/` (tool-neutral); `.claude/skills` links to them, as a
  junction on Windows.

### Fixed
- **Layout bugs that `deck check` found:**
  - a Mermaid diagram laid out before its slide was shown;
  - a diagram taller than the frame;
  - a Vega chart wider than the slide.
- **PDF export:**
  - charts drawn after the pages were laid out;
  - the slide gutter lost to Reveal's print CSS;
  - a blank page from an emptied vertical stack and a trailing page from the Vega tooltip;
  - camera slides framed only by timing luck.
- **Stale configuration and types:** the removed Vite 8 `scss.api` option, and the highlight
  plugin registered as a factory.
- Every `npm audit` advisory (0 remaining).
- **Deck studio's preview reloading in place** the first time a slide loaded Mermaid, Vega or
  D3: the dev server now bundles every package the deck imports before the first page loads.

## [0.1.0]

The framework before this changelog:
- the reveal.js 6 deck in `slides/`, `components/`, `deck.css` and `deck.config.js`;
- deck studio (`npm run edit`), with the chart wizard (86 chart types) and the camera overlay;
- the slide camera;
- `<deck-zoom-story>`;
- Vega-Lite and Mermaid charts styled to match md-doc-pipeline;
- the `<deck-chart-*>` components.

[Unreleased]: https://github.com/gregshallardau/presentation-framework/compare/8ab9b1f...main
[0.1.0]: https://github.com/gregshallardau/presentation-framework/tree/8ab9b1f
