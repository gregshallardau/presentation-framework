---
name: skin-builder
description: >-
  Add a re-skin (a [data-theme] block) to this reveal.js presentation framework
  from brand input. Use when the user says "re-skin the deck", "add a brand
  theme", "new theme called ...", "make a dark/light skin", or "apply these brand
  colours/fonts". Parses the existing custom-property tiers, then appends a
  [data-theme="<name>"] block to src/styles/vars/semantic.css (and any genuinely
  new primitives to primitives.css). Never touches slides or components.
---

# skin-builder

**Before anything: read `references/themes.md` and
`references/variable-tiers.md`.**

## From an md-doc-pipeline theme

If the brand already lives in an md-doc-pipeline theme (`_theme.css` / `_pdf-theme.css`),
don't hand-build it: run
`npm run deck -- theme import <path/to/_theme.css> --name <kebab>` (`--dry-run` first to
show the mapping), then set `theme: '<kebab>'` in `deck.config.js`. The mapping is in
`references/themes.md` ("One brand for documents and decks"). Re-run the same command when
the brand changes. Use the procedure below only for what the import can't infer (radius,
motion), or when there is no md-doc theme.

## Inputs

- theme name (kebab)
- brand colours (hex list; with roles - bg / fg / muted / accent - if known)
- font stacks (heading / body / mono)
- radius feel: sharp | soft | pill
- motion feel: snappy | gentle
- optional: is this the light or dark half of a pair

## Read (detect state)

1. `references/themes.md`, `references/variable-tiers.md`.
2. **`src/styles/vars/primitives.css`** - parse every `--name: value;` under
   `:root` into a map (the tier-1 inventory).
3. **`src/styles/vars/semantic.css`** - parse the `:root` semantic names and the
   names of every existing `[data-theme]` block. **If `<name>` already exists ->
   STOP.**
4. `src/styles/layers.css` - confirm the `vars.primitive` / `vars.semantic` layer
   names for placement.

Do **not** read components, slides, or `theme/deck.css`.

## Write

- `src/styles/vars/primitives.css` - append, inside the existing `@layer
  vars.primitive { :root { ... } }`, **only** primitives that have no existing
  equivalent (e.g. a brand ramp `--color-brand-500`), under a `/* <name> skin */`
  comment.
- `src/styles/vars/semantic.css` - append, inside `@layer vars.semantic`, a
  `[data-theme="<name>"] { ... }` block that re-points **only** the semantics that
  differ from `:root`. Every value is `var(--<primitive>)` - never a raw colour or
  length.

Never redefine the base `:root` semantics. Never edit `theme/deck.css`, the
root-level `deck.css`, slides, or components.

## Procedure

1. Reads above; if `<name>` exists, STOP.
2. Map the brand input onto the semantic names (`references/variable-tiers.md` has
   the list). For each: reuse a matching existing primitive if there is one, else
   mint a new primitive.
3. Append new primitives to `primitives.css`.
4. Emit the `[data-theme="<name>"]` block (changed semantics only) and append to
   `semantic.css`.
5. Validate: every `var(--...)` in the new block resolves to a name now present in
   `primitives.css`. Print the diff.
6. Tell the user to activate it:
   `document.documentElement.dataset.theme = '<name>'` (or `<html
   data-theme="<name>">`), and that Reveal's `--r-*` and any D3 palettes follow
   automatically because they read the semantic layer.

## Consistency

Two-tier discipline holds: no raw colour / length inside a `[data-theme]` block.
Say "CSS custom property" / "CSS variable", never "token".

## Reference

Generated from `docs/handbook.md` by `npm run skills` unless marked hand-written.

- [themes.md](references/themes.md) - custom-property tiers, the style knobs, where each change goes, and re-skinning.
- [variable-tiers.md](references/variable-tiers.md) (hand-written) - mapping brand input onto the semantic names.
