# docs/

**[`handbook.md`](./handbook.md)** is the one guide for people and agents. Jump to the task:

| Section | For |
|---|---|
| [Getting started](./handbook.md#getting-started) | install, run the deck, your first slide, check and publish |
| [Framework conventions](./handbook.md#conventions) | the architecture: repo layout, cascade layers, the component contract, slide portability and numbering, vertical stacks and fragments. Read it before changing `slides/`, `components/` or `src/styles/vars/`. |
| [Authoring slides](./handbook.md#authoring) | what tag / class / attribute to write on a slide, and the knob that restyles it |
| [Components, charts and diagrams](./handbook.md#components) | `<deck-*>` components, Vega-Lite charts, Mermaid diagrams |
| [Slide camera](./handbook.md#camera) | `data-camera`: push in, pan and pull back over one slide |
| [Themes and skins](./handbook.md#themes) | the custom-property tiers, the style knobs, `[data-theme]` skins |
| [Presentation plans](./handbook.md#planning) | the `presentation-plan.md` schema - written by `presentation-planner`, read by `deck-builder` |
| [Command reference](./handbook.md#commands) | the `deck` command, every npm script, the skills pack, CI |
| [Configuration reference](./handbook.md#configuration) | every `deck.config.js` key |
| [Troubleshooting](./handbook.md#troubleshooting) | lint messages, missing slides, images, inline scripts, tools |

Guides that live beside what they describe:

- **[`editor/README.md`](../editor/README.md)** - deck studio (`npm run edit`), the browser
  editor: live preview of unsaved edits, drag-to-reorder slides, a `deck.config.js` / skin /
  component inspector, lint, Git and build.
- **[`components/README.md`](../components/README.md)** - the catalogue of every `<deck-*>`
  component and its attributes, and where a deck's own components live.
- **[`components/zoom-story/README.md`](../components/zoom-story/README.md)** - authoring a
  `<deck-zoom-story>`.
- **[`slides/README.md`](../slides/README.md)** - the slide numbering and portability contract in
  full.
- **[`src/components/README.md`](../src/components/README.md)** - the `<deck-*>` component
  contract (framework machinery: base class, registry, shared styles).

## Agent skills

[`.agents/skills/`](../.agents/skills/README.md) splits the handbook into task-sized skills
(linked as `.claude/skills` for Claude Code). In workflow order: `presentation-planner`
(interview -> `presentation-plan.md`) -> `deck-builder` (plan or outline -> `slides/` stubs) ->
`slide-builder` (per-slide edits), with `deck-charts` (charts and diagrams), `deck-camera`
(fragments, auto-animate, camera moves), `artefact-builder` (new `<deck-*>` components) and
`skin-builder` (`[data-theme]` skins) alongside, `upgrade-slide` to bring an older slide onto the
current `deck.css` utilities, and `deck-setup` for running, configuring, checking and publishing.

`artefact-builder` builds each `<deck-*>` from a kind recipe in its `references/` folder
(`d3-chart`, `d3-circle-pack`, `svg-diagram`, `gsap-hero`, `alpine-interactive`, `radial-meter`,
`animated-counter`, `stat-tiles`, `timeline-stepper`, `confidence-bars`), all importing the one
shared style vocabulary - `SHARED_STYLES` from `src/components/shared-styles.js`, documented in
`component-styles.md`.

## Credits

- D3 chart technique in `artefact-builder/references/d3-chart.md` is adapted from
  [chrisvoncsefalvay/claude-d3js-skill](https://github.com/chrisvoncsefalvay/claude-d3js-skill)
  (MIT), re-homed onto this framework's shadow-DOM component + semantic-variable
  model.
- `artefact-builder/references/d3-circle-pack.md` follows d3's
  [Zoomable circle packing](https://observablehq.com/@d3/zoomable-circle-packing)
  example (ISC), similarly re-homed.
