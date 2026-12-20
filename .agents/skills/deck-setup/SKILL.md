---
name: deck-setup
description: Install, run, check, configure and publish a deck in this reveal.js presentation framework - npm ci, deck doctor, npm start / npm run edit (deck studio), deck lint, npm test, deck check, deck visual screenshot tests, deck build and publishing deck-dist/ or a single-file deck, deck pdf export, deck.config.js settings (slide size, transition, slide numbers, skin, logo and footer chrome), CI, and fixing lint, config, build and test errors. Use when the user asks to set up or run the deck, change a deck.config.js setting, add a logo or footer to every slide, publish or export the deck, explain a deck command, or fix a failing lint, test or build.
compatibility: Needs a checkout of the presentation framework with Node 20.19+ to run commands; without one, give the commands and settings unrun.
---

# Set up, run, configure and publish a deck

## Recipe: get a deck running

1. `npm ci`, then `npm run deck -- doctor`. Fix every ✗ it reports; a `–` (Chromium) only
   matters for `deck test --browser`.
2. `npm start` serves the deck at http://localhost:8000; `npm run edit` adds deck studio at
   `/__editor/`. Both reload on save.
3. Content lives in `slides/`, `components/`, `deck.css`, `deck.config.js` and `public/`.
   Never edit `src/` or `vendor/` for a deck.

## Recipe: change a deck setting

1. Open `deck.config.js` at the repo root. Find the key in
   [configuration.md](references/configuration.md#configuration-key-index); scalar keys can also
   be set in deck studio's Deck form.
2. Edit the value in place, keeping the file's comments. `chrome` (logo and footer on every
   slide) is an object: `logo.src` points at a file in `public/` by its served path (`/logo.svg`).
3. Run `npm run deck -- lint`. It names the line of any unknown key or bad value and suggests
   the nearest known key. Any other Reveal option (for example `autoSlide`) is accepted as is.

## Recipe: check and publish

1. `npm run deck -- lint` and `npm test`. Report what you ran and what failed.
2. `npm run deck -- check` shows every slide in Chromium and reports content past the frame,
   images without alt text and unlabelled links or charts. Fix each slide it names (split an
   overlong slide; never hide the overflow).
   `npm run deck -- visual --docker` compares every slide with its screenshot in
   `visual-baselines/`, inside the pinned Playwright image CI uses (fonts differ between
   machines, so always use `--docker` for baselines you commit). On a failure look at
   `.deck-visual/<id>.diff.png`. If the change was intended, run
   `npm run deck -- visual --docker --update` and commit the baselines; if not, fix the slide.
3. `npm run deck -- build` writes the static site to `deck-dist/`. Its asset paths are
   absolute: for hosting under a subpath, `npm run deck -- build --base /<subpath>/`.
   To hand someone one file that opens from disk, `npm run deck -- build --single-file`
   writes `deck-single/index.html` (everything inlined, about 10 MB).
4. Upload `deck-dist/` to any static host. It does not work opened straight from disk.
5. For a PDF (handout, email, archive): `npm run deck -- pdf [--out FILE]`.
6. Another deck in the same repo lives in `decks/<name>/` (own `slides/`, optional
   `deck.config.js` / `deck.css`): add `--deck <name>` to any command above
   (`references/commands.md`, "Several decks in one repo").

## Recipe: fix a failure

Match the message against [troubleshooting.md](references/troubleshooting.md). Fix the source
(slide, `deck.css`, `deck.config.js`), never the check. Never skip or delete a test to get green.
A failed `format` step in `npm test` is fixed by `npm run format`; a file that must keep its
exact bytes (third-party, generated, shared with md-doc) goes in `.prettierignore` instead.

## Rules

- `npm run deck -- <command>`: the `--` is required for flags to reach the command.
- A new framework-level `deck.config.js` key goes in `SCHEMA` or `STRUCTURED` in
  `scripts/lib/schema.js` and in the handbook's key index; `npm test` fails otherwise.
- A styling value is a "CSS custom property", never a "token".

## Reference

Generated from `docs/handbook.md` and `editor/README.md` by `npm run skills`.

- [getting-started.md](references/getting-started.md) - install, run, first slide, publish.
- [commands.md](references/commands.md) - every `deck` command and option, every npm script, CI.
- [configuration.md](references/configuration.md) - the `deck.config.js` schema and key index.
- [troubleshooting.md](references/troubleshooting.md) - lint messages, missing slides, images, inline scripts, tools.
- [repo-layout.md](references/repo-layout.md) - where every file lives, upstream reveal.js merges, slide assembly.
- [deck-studio.md](references/deck-studio.md) - the browser editor (`npm run edit`).
