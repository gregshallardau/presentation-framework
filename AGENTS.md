# Agent entry point

Before creating, editing, or reorganizing anything under `slides/`,
`components/`, or `src/styles/vars/`, read
[`docs/framework-conventions.md`](docs/framework-conventions.md)
first. It is the single reference for the repo layout, the CSS custom-property
tiers, the cascade layer order, the canonical-component contract, slide
portability/numbering, and Reveal.js vertical-stack/fragment/image mechanics.

**`src/` is framework machinery, never a deck's own content.** A deck's
components live in the root-level `components/` (alongside `slides/`,
`deck.css`, `deck.config.js`); `src/components/` holds only the base class,
registry, and shared style vocabulary those components import.

The skills live in `.agents/skills/` (tool-neutral); `.claude/skills` is a
link to that folder so Claude Code finds them. If your tooling supports loading
a named skill, prefer that over reading files by hand - each of the six below
states its own trigger conditions and procedure:

- **`presentation-planner`** - plan a talk (goal, length, structure, which slides need a visual) before it is built.
- **`slide-builder`** - add, insert, reorder, renumber, or split a slide in `slides/`.
- **`artefact-builder`** - define a new reusable `<deck-*>` custom element.
- **`deck-builder`** - scaffold a whole new deck from an outline.
- **`skin-builder`** - add a re-skin (`[data-theme]` block) from brand input.
- **`upgrade-slide`** - audit one slide at a time against the current `deck.css` utilities and replace hand-rolled styles.

Every feature is documented before it ships: `npm test` fails when a
`deck.config.js` key, `deck` command or flag, npm script, `<deck-*>` component
or attribute, guide or skill is undocumented, or a relative link is broken
(`scripts/lib/docs-coverage.test.js`). Update the docs in the same change.

**One command: `deck`** (`scripts/deck.js`, reference in
[`docs/cli.md`](docs/cli.md)). `npm run deck -- lint` checks slides, the shared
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

Each skill's first line is "read `docs/framework-conventions.md`
first" - do that even if you read nothing else here.
