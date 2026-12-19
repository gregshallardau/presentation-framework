---
name: deck-camera
description: Animate and step through slides in this reveal.js presentation framework - fragments (step-reveal on one slide), auto-animate rungs (a block growing across consecutive slides), the slide camera (data-camera push in, pan and pull back over one slide, or follow the reveal), and <deck-zoom-story> camera-driven number stories. Use when the user asks to reveal points one at a time, build a slide up step by step, zoom or pan to part of a slide, make an explainer-style camera move, animate between slides, or tell a story with numbers that regroup.
compatibility: Needs a checkout of the presentation framework to preview and lint; without one, return the slide source unchecked.
---

# Steps, morphs and camera moves

## Recipe: choose the technique

| The audience should see | Use |
|---|---|
| a few points appear one at a time on one slide | `class="fragment"` on each element |
| a block grow or rearrange over several slides | auto-animate rungs: `data-auto-animate` on consecutive `<section>`s, matching elements share a `data-id` |
| the view push in on one part of a laid-out slide, pan, pull back | the slide camera: `<section data-camera>` plus cue fragments |
| the view follow the reveal of a big drawing, with no per-step cues | `<section data-camera="revealed .board">` |
| numbers regroup and the view zoom as a story grows | `<deck-zoom-story story="<name>">` with a `stories/<name>.js` file |

## Recipe: a camera slide

1. Write an `.html` slide and lay the content out once, as for any slide. Give the things you
   will fly to an `id`.
2. Put `data-camera` on the `<section>`; its value is the starting view (empty = whole slide).
3. Add one fragment per move: `<p class="fragment" data-camera="#chart">…</p>` pushes in on
   `#chart`; `data-camera="25% 30% 2x"` flies to a position; `data-camera="home"` pulls back. A
   cue with no visible content is an empty `<span class="fragment" data-camera="…">`.
4. Keep captions or logos still with `data-fixed`. Size content with layout utilities, not
   `.r-stretch` (it does not work inside a camera slide).
5. Preview every step forwards and backwards. In deck studio the **Camera** button aims cues by
   clicking or dragging.

## Recipe: auto-animate rungs

1. Use consecutive vertical-stack minors of one major (`070.1-…`, `070.2-…`), each a
   `<section data-auto-animate>` with its own slug.
2. Each rung is the previous one plus the new item; every element that persists carries the
   same `data-id` in every rung.
3. Never copy whole slides with no `data-id`s: that is the "glossary wall" anti-pattern.

## Rules

- Steps are for meaning, not decoration: one step per point the speaker makes.
- Reach for fragments, auto-animate and the camera before a hand-written script: they survive
  stepping back, deep links and the overview. A new animated widget is a component
  (`artefact-builder`).
- `prefers-reduced-motion` turns camera moves into cuts and PDF export ignores the camera, so
  every step must still make sense without the motion.

## Reference

Generated from `docs/handbook.md` and `components/zoom-story/README.md` by `npm run skills`.

- [camera.md](references/camera.md) - every target, attribute, behaviour and limit of the slide camera.
- [fragments-and-step-through.md](references/fragments-and-step-through.md) - fragments, auto-animate rungs, camera moves in brief.
- [zoom-story.md](references/zoom-story.md) - `<deck-zoom-story>`: story files, beat verbs, captions, splitting across slides.
