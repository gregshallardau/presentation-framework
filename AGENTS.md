# Agent entry point

[`docs/handbook.md`](docs/handbook.md) is the one guide to this framework, for
people and agents: getting started, conventions, authoring, components, the
slide camera, themes, plans, and the command and configuration references.

Before creating, editing, or reorganizing anything under `slides/`,
`components/`, or `src/styles/vars/`, read its
[conventions](docs/handbook.md#conventions) section first: the repo layout, the
cascade layer order, the canonical-component contract, slide
portability/numbering, and Reveal.js vertical-stack/fragment/image mechanics.

**`src/` is framework machinery, never a deck's own content.** A deck's
components live in the root-level `components/` (alongside `slides/`,
`deck.css`, `deck.config.js`); `src/components/` holds only the base class,
registry, and shared style vocabulary those components import.

The skills live in `.agents/skills/` (tool-neutral, [index](.agents/skills/README.md));
`.claude/skills` is a link to that folder so Claude Code finds them. Each is a
hand-written `SKILL.md` plus a `references/` folder holding the handbook sections
it needs. If your tooling supports loading a named skill, prefer that over
reading files by hand - each of the nine below states its own trigger conditions
and procedure:

- **`deck-setup`** - install, run, configure `deck.config.js`, check, publish, and fix lint / test / build failures.
- **`presentation-planner`** - plan a talk (goal, length, structure, which slides need a visual) before it is built.
- **`slide-builder`** - add, insert, reorder, renumber, or split a slide in `slides/`.
- **`artefact-builder`** - define a new reusable `<deck-*>` custom element.
- **`deck-builder`** - scaffold a whole new deck from an outline.
- **`deck-charts`** - put a chart or diagram on a slide with what already exists (Vega-Lite, Mermaid, `<deck-chart-*>`).
- **`deck-camera`** - fragments, auto-animate rungs, slide camera moves, `<deck-zoom-story>`.
- **`skin-builder`** - add a re-skin (`[data-theme]` block) from brand input.
- **`upgrade-slide`** - audit one slide at a time against the current `deck.css` utilities and replace hand-rolled styles.

Every feature is documented before it ships: `npm test` fails when a
`deck.config.js` key, `deck` command or flag, npm script, `<deck-*>` component
or attribute, guide or skill is undocumented, or a relative link is broken
(`scripts/lib/docs-coverage.test.js`). Update the docs in the same change,
and add a line under `## [Unreleased]` in [`CHANGELOG.md`](CHANGELOG.md) for
anything a deck author or agent would notice.

The skills' generated references come from the handbook: after changing
`docs/handbook.md` (or a README listed in `WHOLE_FILES`), run `npm run skills`.
Never edit a file that starts with `<!-- Generated from`. A new handbook section
must be added to `PACK` in `scripts/build-skills.js`; `npm test`
(`scripts/lib/skills-pack.test.js`) fails when the references are stale, a
handbook line is in no skill, or a `SKILL.md` links to a missing file. Update a
`SKILL.md` recipe when a feature changes the workflow it describes.

**One command: `deck`** (`scripts/deck.js`, reference in
[`docs/handbook.md#commands`](docs/handbook.md#commands)). `npm run deck -- lint` checks slides, the shared
vocabulary and `deck.config.js`; `npm test` runs every test suite;
`npm run deck -- new slide|component …` scaffolds. Run `npm run deck -- lint` and
`npm test` before you finish; CI (`.github/workflows/ci.yml`) runs both.

**`editor/` is tooling, not deck content.** Deck studio (`npm run edit`, see
`editor/README.md`) numbers slides with `scripts/lib/slide-plan.js`, lints with
`scripts/lib/lint.js` and checks `deck.config.js` with `scripts/lib/schema.js` -
the same libraries behind `deck new slide` and `deck lint` - so change those
rules in one place. A new framework-level `deck.config.js` key goes in `SCHEMA`
(or `STRUCTURED`) in `scripts/lib/schema.js`, which drives `deck lint`, the
editor's Deck form and autocomplete.

Each skill tells you which of its references to read first - do that even if
you read nothing else here.
