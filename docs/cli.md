# The `deck` command

One command for everything you run against a deck, the counterpart of md-doc-pipeline's
`md-doc`. It is `scripts/deck.js`; run it through npm:

```
npm run deck -- <command> [options]      # the -- passes flags through npm
node scripts/deck.js <command> [options] # the same, without npm
```

Every subcommand calls the same library code as deck studio (`scripts/lib/`), so the
command line and the editor's Problems panel always report the same thing.

| Command | What it does | Old script (still works) |
|---|---|---|
| `start` (or `dev`) | Vite dev server for the deck on <http://localhost:8000> | `npm start` |
| `edit` | the dev server plus deck studio at `/__editor/` | `npm run edit` |
| `build` | static export of the deck to `deck-dist/` | `npm run build:deck` |
| `lint [--json]` | checks slides, the shared vocabulary and `deck.config.js` | `npm run lint` (also `lint:slides`, `check:vocab`) |
| `test [--browser]` | every node test suite; `--browser` adds the deck studio smoke test | `npm test` |
| `new slide <options>` | scaffold a slide in `slides/` | `npm run make:slide -- …` |
| `new component <options>` | scaffold a `<deck-*>` component in `components/` | `npm run make:component -- …` |
| `doctor` | checks Node, dependencies, the Reveal build, `deck.config.js`, Git and Chromium | — |
| `help` | lists the commands | — |

Exit status is 0 on success, 1 when a check fails and 2 on a usage error, so every command
can gate a script or CI step.

## `deck lint`

Three checks, each reported as `✗ <file>:<line> — <message>`:

- **Slides**: every class, `<deck-*>` tag and custom property a slide uses exists
  (`scripts/lib/lint.js`; the rules are in `.claude/skills/slide-builder/SKILL.md`).
- **Shared vocabulary**: the `SHARED-VOCAB` regions of `deck.css` and
  `src/components/shared-styles.js` have not drifted apart.
- **`deck.config.js`**: the file loads, and every key is known and has a valid value. See
  [the schema](#the-deckconfigjs-schema) below.

`--json` prints `{ "ok": true|false, "problems": [{ path, line, message, source }] }` for
agents and editors, with `source` one of `slides`, `vocab` or `config`.

## The `deck.config.js` schema

`scripts/lib/schema.js` is the one list of `deck.config.js` keys, the counterpart of
md-doc's `config_schema.py`. It drives `deck lint`, deck studio's Deck form and its
`deck.config.js` autocomplete, and the Problems panel. A key is one of three kinds:

| Kind | Keys | Checked |
|---|---|---|
| Scalar (`SCHEMA`) | `width`, `height`, `margin`, `slideNumber`, `transition`, `transitionSpeed`, `backgroundTransition`, `controls`, `progress`, `center`, `loop`, `hash`, `jumpToSlide`, `theme` | type, range or allowed values; `theme` must name a `[data-theme]` skin in `src/styles/vars/semantic.css`. Deck studio's Deck form can edit these. |
| Structured (`STRUCTURED`) | `chrome` (`logo.src/alt/position/height`, `footer.text/position`, `hideOnTitle`) | field by field: unknown fields, required `src`/`text`, the six position keywords |
| Reveal option | any other option of Reveal's `RevealConfig` (`autoSlide`, `keyboard`, `pdfMaxPagesPerSlide`, …) | accepted as is. The list is read from `vendor/reveal.js/js/config.ts`, so it follows a Reveal upgrade. |

Any other key is an error, with a suggestion when it is close to a known key:

```
✗ deck.config.js:33 — unknown key transistion - did you mean transition?
✗ deck.config.js:45 — theme: no [data-theme="neon"] skin in src/styles/vars/semantic.css (have: dark)
```

A new framework-level key (one `src/main.js` reads that is not a Reveal option) goes in
`SCHEMA` or `STRUCTURED` in `scripts/lib/schema.js`. `scripts/lib/schema.test.js` fails when
a scalar key is neither a Reveal option nor a framework key.

## `deck test`

Runs the node test suites in turn: `build/` (the slide assembler and fences), `src/lib/` (the
camera), `scripts/lib/` (the schema and this command) and `editor/tests/` (deck studio). With
`--browser` it also drives deck studio in Chromium (`editor/tests/browser/smoke.mjs`), which
needs a Chromium for `playwright-core`: set `CHROMIUM_PATH`, or run
`npx playwright-core install chromium` once. `deck doctor` reports whether one is found.

Reveal's own QUnit suite is `npm run test:vendor`. It is only worth running after upgrading
the vendored Reveal.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request:

- **check**, on Node 20.19 (the `devEngines` floor), 22 and 24: `npm ci`, `deck lint`,
  `npm test` and `deck build`. The Node 22 run keeps `deck-dist/` as an artifact.
- **browser**: installs Chromium with `npx playwright-core install --with-deps chromium` and
  runs the deck studio smoke test, keeping its step screenshots as an artifact.
