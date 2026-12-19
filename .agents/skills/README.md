# Presentation framework agent skills

The [handbook](../../docs/handbook.md) split into task-sized [Agent Skills](https://agentskills.io):
each skill is a short recipe (`SKILL.md`) plus the handbook sections it needs (`references/`), so an
agent loads only what its task calls for instead of the whole handbook.

| Skill | Use it to |
|-------|-----------|
| [deck-setup](deck-setup/SKILL.md) | Install, run, configure (`deck.config.js`), check, publish, and fix lint, test and build failures |
| [presentation-planner](presentation-planner/SKILL.md) | Plan a talk - goal, audience, length, structure, which slides need a visual - into `presentation-plan.md` |
| [deck-builder](deck-builder/SKILL.md) | Scaffold a whole deck of slide stubs from a plan or an outline |
| [slide-builder](slide-builder/SKILL.md) | Add, edit, insert, reorder, renumber or split individual slides |
| [deck-charts](deck-charts/SKILL.md) | Put a chart or diagram on a slide: Vega-Lite, Mermaid, the ready-made `<deck-chart-*>` components |
| [deck-camera](deck-camera/SKILL.md) | Fragments, auto-animate rungs, slide camera moves, `<deck-zoom-story>` |
| [artefact-builder](artefact-builder/SKILL.md) | Build a new reusable `<deck-*>` component (D3 chart, diagram, hero, interactive) |
| [skin-builder](skin-builder/SKILL.md) | Add a brand or dark skin (`[data-theme]` block) |
| [upgrade-slide](upgrade-slide/SKILL.md) | Bring an older slide onto the current `deck.css` utilities, one file at a time |

Typical flow: `presentation-planner` → `deck-builder` → `slide-builder`, with `deck-charts`,
`deck-camera`, `artefact-builder` and `skin-builder` alongside, and `deck-setup` for everything
around the deck.

## Using the pack

The skills follow the open [Agent Skills](https://agentskills.io) format: each is a folder with a
`SKILL.md` (YAML frontmatter with `name` and `description`, then Markdown instructions) and
`references/` files the agent opens only when needed. Nothing in them is specific to one agent.

- **Agents that read `.agents/skills/`** find them when working in this repository. Claude Code
  reads `.claude/skills/`, which is a link to this folder.
- **Any other agent or location** (a user-level skills folder, another repository): link the
  skills into the folder that agent reads skills from. Each skill is linked separately, so links
  between them keep working:

  ```bash
  npm run skills -- --install <agent-skills-folder>
  npm run skills -- --install <agent-skills-folder> --copy   # copy instead of symlink
  ```

  Rerun after pulling changes when you used `--copy`; symlinks follow the checkout.
- **Agents without skills support**: give the agent the relevant `SKILL.md` (and the reference
  files it links to) as context, or the whole [handbook](../../docs/handbook.md).

## Maintaining it

`SKILL.md` files are written by hand, and so are the recipe files in `references/` that do not
start with a `<!-- Generated from … -->` line (the `artefact-builder` kind recipes, the
`presentation-planner` interview, and so on). Every generated reference comes from
`docs/handbook.md` or one of the READMEs listed in `WHOLE_FILES` in `scripts/build-skills.js` -
edit the source, then run:

```bash
npm run skills
```

`npm test` fails when the generated references are stale, when a handbook line is in no skill
(add the new section to `PACK` in `scripts/build-skills.js`), or when a `SKILL.md` is malformed or
links to a missing file.
