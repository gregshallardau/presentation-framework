# This deck's components

One folder per `<deck-*>` custom element **this deck** defines - the same
deck-author surface as `slides/`, `deck.css`, and `deck.config.js` (all at the
repo root, all things you'd carry over or rewrite per-deck; everything under
`src/` is framework machinery you never edit).

```
components/
  <kebab-name>/
    index.js      the ONLY place customElements.define('deck-<kebab-name>', ...) runs
    (partials, assets as needed)
```

- The component **contract** (base class, registry, shared style vocabulary)
  is framework machinery and lives in `src/components/` - see
  `src/components/README.md`.
- **`src/components/registry.js`** is still the one manifest of what exists -
  it auto-discovers every `index.js` under here and lists it in `COMPONENTS`.
  Nothing to hand-edit; saving a new `<kebab>/index.js` here is the whole
  registration step.
- Built by the `artefact-builder` skill (`.agents/skills/artefact-builder/`).
  A slide places the `<deck-*>` tag; it never reaches into this folder
  directly.

## Catalogue

Every component in this folder, with the attributes it reads. Each `data`
attribute takes JSON; leave it out and the chart draws sample data, so a bare tag
is a working placeholder. `label` sets the accessible name. Colour modifiers
(`.primary`, `.success`, …) on the tag pick the series colour where the
component reads `--c`. `npm test` fails when a component, or an attribute it
reads, is missing from this table.

| Tag | Attributes | What it draws |
|---|---|---|
| `<deck-chart-area>` | `data`, `label` | area chart for a cumulative or volume trend; `data` is one series `[{ x, y }]` or several `[{ name, values: [{ x, y }] }]` |
| `<deck-chart-bar>` | `data`, `label` | vertical bars for a categorical comparison; `data` is `[{ label, value }]` |
| `<deck-chart-bar-grouped>` | `data`, `keys`, `label` | grouped bars for several series across categories; `data` is `[{ label, ...series }]`, and `keys` (comma-separated) pins the series and their order |
| `<deck-chart-donut>` | `data`, `label` | donut for shares of a whole; `data` is `[{ label, value }]` |
| `<deck-chart-gauge>` | `value`, `max`, `label` | radial gauge for one KPI against `max` (default 100) |
| `<deck-chart-heatmap>` | `data`, `rows`, `cols`, `label` | heatmap from long-form `[{ row, col, value }]`; `rows` / `cols` (comma-separated) pin the category order |
| `<deck-chart-line>` | `data`, `label` | line chart for a trend; same `data` shapes as the area chart |
| `<deck-chart-pack>` | `data`, `label` | static circle packing for part-to-whole nesting; `data` is a `{ name, children: [{ name, value }] }` tree |
| `<deck-chart-scatter>` | `data`, `label` | scatter plot; `data` is `[{ x, y, r? }]`, where `r` sizes a point |
| `<deck-chart-sparkline>` | `data`, `label` | compact inline trend for a stat tile; `data` is a plain array of numbers |
| `<deck-chart-vega>` | `spec`, `ratio`, `label` | any Vega-Lite or Vega chart, interactive; `spec` is the JSON spec (or an inline `<script type="application/json">`), `ratio` the box shape (default `2 / 1`). The ```` ```chart ```` fence in a `.md` slide becomes this tag. See [charts and diagrams](../docs/handbook.md#components-charts-and-diagrams-shared-with-md-doc-pipeline) |
| `<deck-mermaid>` | `src`, `steps`, `layout`, `curve`, `label` | a Mermaid diagram styled like md-doc-pipeline's; `src` is the diagram text (or an inline `<script type="text/mermaid">`), `steps` reveals it node by node as fragments, `layout` (default `elk`) and `curve` (default `rounded`) go to Mermaid. The ```` ```mermaid ```` fence becomes this tag |
| `<deck-zoom-story>` | `story`, `beats`, `height`, `label` | camera-driven data story; `story` names a `stories/<name>.js` or `.json` file (or use an inline JSON script), `beats="0-4"` plays part of it so one story can span slides, `height` sets the stage height when not `.r-stretch`. See [`zoom-story/README.md`](zoom-story/README.md) and [Slide camera](../docs/handbook.md#camera) |
