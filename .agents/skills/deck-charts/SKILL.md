---
name: deck-charts
description: Put a data chart or diagram on a slide in this reveal.js presentation framework using what already exists - a ```chart Vega-Lite / Vega block or <deck-chart-vega>, a ```mermaid block or <deck-mermaid> (with step-by-step reveal), or a ready-made <deck-chart-*> component (bar, grouped bar, line, area, donut, gauge, heatmap, scatter, sparkline, circle pack). Use when the user asks to add, change or fix a chart, graph, plot, flowchart or diagram on a slide, or to reuse a chart or diagram from an md-doc-pipeline document. To build a brand-new component type, use artefact-builder instead.
compatibility: Needs a checkout of the presentation framework to preview and lint; without one, return the slide source unchecked.
---

# Charts and diagrams on a slide

## Recipe: pick the form

1. **Data with a standard shape** (categories, a trend, a share of a whole, one KPI): a
   ready-made component from [component-catalogue.md](references/component-catalogue.md#catalogue)
   - `<deck-chart-bar data='[{"label":"Q1","value":12}]' label="Revenue by quarter">`. Each
   `data` attribute takes JSON; check the row for the exact shape.
2. **Anything else, or interactive** (tooltips, selections, maps, 86 types): a Vega-Lite spec.
   In a `.md` slide, a fenced ```` ```chart ```` block holding the spec as YAML or JSON; in an
   `.html` slide, `<deck-chart-vega>` with the spec as JSON. In deck studio, **Insert → Chart…**
   builds it for you; right-click an existing chart → **Edit chart…** reopens it.
3. **Boxes and arrows, a process, a hierarchy**: Mermaid. A ```` ```mermaid ```` block in `.md`,
   or `<deck-mermaid><script type="text/mermaid">…</script></deck-mermaid>` in `.html`. Add
   `steps` to reveal it node by node. Never use Mermaid for data charts.
4. **A number story that zooms and regroups** (seesaw, stacked bars): `<deck-zoom-story>` - see
   the `deck-camera` skill.

## Recipe: place it

1. Give every chart or diagram a `label="…"` (its accessible name) and a slide heading that says
   what to see, not what it is ("Rent doubled in two years", not "Rent chart").
2. Use the real figures you were given. Never invent data to fill a chart; if values are
   missing, ask or leave the sample data and say so.
3. Size a `<deck-chart-vega>` with `ratio="16 / 9"` (default `2 / 1`), never `.r-stretch`. Size
   other components with layout utilities (`.flex-cols`, …).
4. Do not set colours on a chart: they follow the deck's custom properties and `[data-theme]`.
5. Run `npm run deck -- lint`; it rejects unregistered `<deck-*>` tags.

## Rules

- A block copied from an md-doc-pipeline document draws the same chart or diagram here: the
  fences and Vega specs are shared.
- Never define a component inside a slide. A chart type the catalogue and Vega cannot cover is a
  new component: hand over to `artefact-builder`.

## Reference

Generated from `docs/handbook.md` and `components/README.md` by `npm run skills`.

- [charts-and-diagrams.md](references/charts-and-diagrams.md) - placing components, the chart wizard, Vega and Mermaid syntax.
- [component-catalogue.md](references/component-catalogue.md) - every component, its attributes and data shapes.
