# Presentation framework handbook

One guide for people and agents: planning a talk, writing slides, placing charts, diagrams and
camera moves, re-skinning a deck, and the complete command and configuration references. Read
the section for the task in front of you; the contents below jump straight to it. Agents that
support skills can load the [agent skills pack](../.agents/skills/README.md) instead: this
handbook split into task recipes, each with only the sections it needs.

## Using this handbook as an agent

The framework is reveal.js 6 with a thin layer on top. A deck is the files at the repo root -
`slides/`, `components/`, `deck.css`, `deck.config.js`, `public/` - and everything under `src/`
and `vendor/` is machinery a deck never edits.

When you author or change a deck:

- Keep the facts, figures, names and caveats you were given. Restructure for slides, but put
  detail you cut from a slide into speaker notes (`Note:` in Markdown, `<aside class="notes">`
  in HTML) rather than dropping it. Do not invent metrics, quotes or images to fill a layout.
- One idea per slide. Prefer a `.md` slide for prose and bullets, an `.html` slide for layout,
  a `<deck-*>` component or a camera move.
- Use only what the framework guarantees: registered `<deck-*>` tags, tier-2 custom properties
  (`--primary`, `--bg`, …) and the `deck.css` utility classes. Never a raw colour, never a
  primitive, never a class you made up - `deck lint` rejects unknown classes.
- Number new slide files with `deck new slide` (or deck studio); it leaves gaps so nothing else
  is renumbered.
- A styling value is a "CSS custom property", never a "token" (see
  [Terminology](#conventions-terminology)).
- When the repository is available, run `npm run deck -- lint` and `npm test` before you
  finish, and say what you ran. Without it, return the files and say they are unchecked.

## Contents

- [Getting started](#getting-started)
- [Framework conventions](#conventions)
- [Authoring slides](#authoring)
- [Components, charts and diagrams](#components)
- [Slide camera](#camera)
- [Themes and skins](#themes)
- [Presentation plans](#planning)
- [Command reference](#commands)
- [Configuration reference](#configuration)
- [Troubleshooting](#troubleshooting)

Also: [deck studio](../editor/README.md) (the browser editor), the
[component catalogue](../components/README.md#catalogue), the
[slide numbering contract](../slides/README.md), the
[component contract](../src/components/README.md) and the
[`<deck-zoom-story>` guide](../components/zoom-story/README.md).


<a id="getting-started"></a>

## Getting started

<a id="getting-started-install"></a>

### Install

You need Node 20.19 or later and Git. From a clone of the repository:

```
npm ci                    # install the locked dependencies
npm run deck -- doctor    # check Node, dependencies, the Reveal build and (optionally) Chromium
```

`deck doctor` marks anything missing with ✗ and says how to fix it. Chromium is optional: only
the deck studio browser test needs it.

<a id="getting-started-run-the-deck"></a>

### Run the deck

```
npm start                 # the deck at http://localhost:8000, reloading as you save
npm run edit              # the same server plus deck studio, the browser editor, at /__editor/
```

Press `o` for the overview, `s` for speaker view (notes and timer), `f` for full screen, and
type a slide number then Enter to jump to it.

<a id="getting-started-your-first-slide"></a>

### Your first slide

Slides are files in `slides/`, one per slide position, assembled in filename order. Scaffold one
at the end of the deck:

```
npm run deck -- new slide --title "Why this matters" --end
```

That writes a numbered stub such as `slides/130-why-this-matters.md`. Open it, write Markdown,
save, and the running deck reloads on that slide:

```md
## Why this matters

- One idea per slide
- Three to six short bullets

Note: anything you cut from the slide goes here, in speaker notes.
```

[Authoring slides](#authoring) covers the three slide shapes (Markdown, HTML with a component,
fully inlined), and every class and attribute a slide can use.

<a id="getting-started-make-it-yours"></a>

### Make it yours

Two files at the repo root set a deck's look and behaviour. Nothing under `src/` needs editing.

- **`deck.css`**: brand colours, fonts, text size and utility classes. Uncomment a knob and change
  it; see [Themes and skins](#themes).
- **`deck.config.js`**: slide size, transition, slide numbers, the skin, and a logo or footer on
  every slide; see the [configuration reference](#configuration).

<a id="getting-started-check-and-publish"></a>

### Check and publish

```
npm run deck -- lint      # unknown classes, unregistered <deck-*> tags, deck.config.js errors
npm test                  # every test suite
npm run deck -- check     # every slide in a browser: overflow, alt text, labels
npm run deck -- visual --docker   # every slide compared with its screenshot in visual-baselines/
npm run deck -- build     # static deck in deck-dist/ - upload the folder to any static host
npm run deck -- build --single-file   # one deck-single/index.html that opens from disk
npm run deck -- pdf       # deck.pdf, one page per slide step (handouts, sharing)
```

`deck-dist/` is a self-contained static site. Its asset paths are absolute (`/assets/…`), so serve
it from the root of a site. For a subpath, such as a GitHub Pages project site, pass Vite's base
path through: `npm run deck -- build --base /my-talk/`. Opening `index.html` straight from disk
does not work; use any web server, for example `npx vite preview --outDir deck-dist`.

To send a deck as one file (an email attachment, a USB stick, a laptop with no network), run
`npm run deck -- build --single-file`. It writes `deck-single/index.html` with every script,
style, font and lazily loaded library inlined. It opens with a double-click, needs no server and
makes no network requests. It is large (about 10 MB, 3 MB gzipped), because the chart and
diagram libraries that `deck-dist/` loads on demand are all inside it. Vite still copies
`public/` next to it; a slide that points at a file in `public/` by URL needs that file
shipped alongside. Images imported by slides are inlined.


<a id="conventions"></a>

## Framework conventions

The architecture: where things live, the cascade, the component and slide contracts,
and the Reveal mechanics the authoring skills rely on. Read it before creating,
editing or reorganising anything under `slides/`, `components/` or `src/styles/vars/`.

<a id="conventions-repo-layout"></a>

### Repo layout

```
index.html                     .reveal > .slides holds only `<!-- @slides -->`
                               plus one <style>@layer ...;</style> that pins layer order
deck.css                       ROOT-level deck look: brand knobs (commented menu) +
                               deck-wide element tweaks + utility classes.
                               @layer deck (highest). Edit per deck to re-skin.
deck.config.js                 ROOT-level Reveal knobs a deck author tunes: slide
                               size, transition, slideNumber, hash, and `chrome`
                               (a logo + footer on every slide). src/main.js spreads
                               the rest into new Reveal({...}) and mounts `chrome`
                               into .reveal; plugins stay in src.
build/vite-plugin-slides.js     stitches slides/*.{html,md} into that marker (dev + build)
vite.config.ts                  Reveal's config + `@ -> /src` alias + slides() plugin
vite.config.deck.js             `deck build` -> static export in deck-dist/ (`--single-file`: deck-single/)
visual-baselines/               `deck visual` screenshots, one PNG per slide (committed)
decks/<name>/                   more decks: slides/ (+ optional deck.config.js, deck.css); `deck --deck <name> …`
tsconfig.checkjs.json           `npm run typecheck`: JSDoc type check of scripts/, build/, src/, editor/server/
vite.config.editor.js           `npm run edit` -> the dev server + deck studio (editor/)
editor/                         TOOLING, not deck content: deck studio, the browser
                                editor (server/ = Vite plugin API, static/ = the app).
                                See editor/README.md

src/
  main.js                       single entry: styles -> registry -> Reveal(../deck.config.js + Notes,Markdown) -> highlight/alpine on demand
  types/globals.d.ts            ambient types for `npm run typecheck` (window.Reveal, Vite's import.meta)
  styles/
    layers.css                  the @layer order declaration
    index.css                   ordered @imports of everything below, incl. ../../deck.css last
    vendor/reveal-base.scss     wraps vendor/reveal.js/css/{reset,layout,reveal}.scss
                                + css/theme/template/theme.scss into cascade layers (Sass compile time) -
                                this src/styles/vendor/ is unrelated to the repo-root vendor/ below
    vars/primitives.css         TIER 1 - raw values (@layer vars.primitive)
    vars/semantic.css           TIER 2 - role names + [data-theme] skins (@layer vars.semantic)
    theme/deck.css              maps semantic vars -> Reveal --r-* API (@layer theme). Plumbing only.
    theme/camera.css            structural CSS for `[data-camera]` slides (@layer theme)
  components/                  FRAMEWORK MACHINERY (the contract) - NOT a deck's own components,
                               see components/ at repo root for those
    deck-element.js             DeckElement base class
    registry.js                 auto-discovers components/*/index.js (import.meta.glob) into
                                COMPONENTS - the one list of what exists, nothing to hand-edit
    shared-styles.js            SHARED_STYLES - shared CSS vocabulary (.chip/.box/.btn/...),
                                imported (never copied) into every component's static styles
    README.md                   the component contract
  lib/
    camera.js                   makeCamera() / fitView() - pan+zoom over a world (d3.interpolateZoom)
    slide-camera.js             `<section data-camera>` + fragment cues, see Slide camera below;
                                loaded lazily by main.js only when a deck uses it
    camera-targets.js           its target grammar + view maths (pure, tested: npm run test:camera)
    gsap.js                     gsap with deck defaults - hero / section-break motion; bundled only via components that import it
    d3.js                       d3 + topojson + readPalette(); imported lazily by components
    alpine.js                   initAlpine() - reactive UI + Alpine.store('deck') cross-slide state; loaded when a slide uses x-data
    near-slide.js               nearSlide(el) - resolves when el's slide is one step from the current one (Mermaid, Vega wait on it)

slides/
  README.md                     slide portability contract + numbering
  NN[.M]-<slug>.{html,md}        one file per slide position

components/                    THIS DECK'S <deck-*> implementations (deck-author content,
                               same standing as slides/ and deck.css - not under src/)
  README.md                     what goes here vs. src/components/
  <kebab>/index.js              one component; the only customElements.define() site for it

public/
  served at the site root by Vite (default `publicDir` behaviour) - a file at
  `public/foo/bar.png` is fetched as `/foo/bar.png`, **never** `/public/foo/bar.png`.
  Images, video, and other static assets referenced from a slide live here.

vendor/reveal.js/               THE VENDORED LIBRARY - reveal.js 6.0.1 kept intact, isolated
                                from both the framework layer (src/) and deck content
  js/, css/, plugin/            library source (TS, Sass, official plugins)
  dist/                          build output (`npm run build`); what package.json's
                                main/module/types/exports/files all point into
  test/, examples/               upstream's own QUnit suite + demo gallery - unused by
                                this framework or any deck, kept for upstream-merge parity
  scripts/                       release-packaging scripts (add-banner, build-es5, zip, test)
  package.json                   upstream's name, version and exports: what Reveal.VERSION
                                reports and what the plugins' `reveal.js` type imports resolve to
```

Reveal.js 6.0.1 is the base, vendored whole under `vendor/reveal.js/` so it stays
one clearly-bounded unit separate from this framework's own layer and from deck
content.

**Upstream merges after this move:** the `upstream` remote is the real reveal.js
repo, whose own layout still has `js/`, `css/`, `plugin/`, `dist/`, `test/`,
`examples/`, `scripts/` at *its* root - `git fetch upstream && git merge
upstream/<tag>` will therefore show every changed upstream file as an add/delete
pair (upstream's `js/reveal.js` vs. this repo's `vendor/reveal.js/js/reveal.js`),
not a clean merge, because git has no way to know the two paths are the same
file. Resolve by taking upstream's incoming content and `git mv`-ing it under
`vendor/reveal.js/` as part of conflict resolution (or merge upstream into a
throwaway branch first and diff/copy the changed files across by hand). Copy upstream's
new `version` (and any changed `exports`) into `vendor/reveal.js/package.json`; the root
`package.json` is this framework's own. This is
the accepted cost of the vendor/ isolation - the alternative (leaving reveal.js's
source at the repo root) merges cleanly but re-mixes the vendored library with
this framework's own files, which is the thing this section exists to prevent.

<a id="conventions-cascade-layer-order"></a>

### Cascade layer order

Declared once (`src/styles/layers.css`, and mirrored in `index.html`), low -> high:

```
@layer reveal.reset, reveal.base, reveal.theme, vars.primitive, vars.semantic, theme, components, deck;
```

Reveal's own CSS is pulled into `reveal.*` layers by `vendor/reveal-base.scss` so a
deck's `theme` / `components` / `deck` layers can override it without specificity
hacks. `deck` (the root `deck.css`) is highest. Nothing of ours is left unlayered
(unlayered = an explicit escape hatch, unused).

<a id="conventions-component-contract"></a>

### Component contract

- **One definition per component.** `components/<kebab>/index.js` (repo root -
  deck-author content, not under `src/`) is the only place
  `customElements.define('deck-<kebab>', ...)` runs for it.
- The class `extends DeckElement`, imported as `@/components/deck-element.js`
  (framework machinery, `src/components/`): `attachShadow`, idempotent
  `connectedCallback`, `static styles` (CSS string in Shadow DOM), `static tag`,
  `cssVar(name)` helper.
- **Consume tier-2 semantic custom properties only** (plus Reveal's `--r-*`), and
  the shared style vocabulary in `src/components/shared-styles.js`
  (`SHARED_STYLES`, documented in [`component-styles.md`](../.agents/skills/artefact-builder/references/component-styles.md))
  - **import it, never copy its rules** - and never a bespoke per-component
  class pile.
- A component may `import` from `@/lib/*`; a slide may not. `artefact-builder`
  builds each one from a kind recipe (`d3-chart`, `d3-circle-pack`, `svg-diagram`,
  `gsap-hero`, `alpine-interactive`); Alpine markup in a shadow root needs
  `Alpine.initTree(this.shadowRoot)` after loading Alpine with `initAlpine()` from `@/lib/alpine.js`.
- **A component that needs a heavy library loads it late.** `await nearSlide(this)` (from
  `@/lib/near-slide.js`) before the dynamic `import()`: it resolves once the component's slide
  is one step from the current slide (at once in print view, the overview, or outside a deck),
  so the title slide does not download Mermaid or Vega for slide 12. `<deck-mermaid>` and
  `<deck-chart-vega>` do this.
- **A new npm package goes in `optimizeDeps.include`** in `build/aliases.js`. The dev
  server bundles those up front; a package it meets only when a slide first loads it makes
  Vite re-bundle and reload every open page, deck studio's visible preview included.
  `npm test` (`build/aliases.test.js`) fails when a package `src/` or `components/` imports
  is missing from the list.
- **Registration is automatic.** `src/components/registry.js` (machinery,
  does not move) discovers every `components/<kebab>/index.js` via Vite's
  `import.meta.glob` and builds `COMPONENTS` from it - there is nothing to
  hand-edit.
- **"Does component X exist?" is answered by reading `registry.js`'s
  `COMPONENTS` map alone** (equivalently: does `components/<name>/` exist).
- Slides place a `<deck-*>` tag and pass data via attributes / slots - never
  markup, style, or behaviour.

<a id="conventions-slide-portability-contract"></a>

### Slide portability contract

Full text in `slides/README.md`. In short, a slide file is portable iff:

1. it references shared things only via framework-guaranteed surfaces - registered
   `<deck-*>` tags, tier-2 semantic custom properties, Reveal `--r-*`, the
   `deck.css` utility classes (and `@/lib/*` only from inside a component);
2. **or** it fully inlines its artefact: scoped `<style>` + an inline
   `<script type="module">` with **zero imports**, browser-native APIs only, DOM
   lookups scoped by the slide's own `#slug` (never `document.currentScript` - it is
   `null` once Vite bundles the inline script), and any `getComputedStyle`
   custom-property read deferred to the `load` event (framework CSS is JS-injected
   in dev, so it may not be live when an inline module first runs);
3. it makes no reference to another slide's `id` and no assumption about neighbours
   (cross-slide `<a href="#/...">` links live only on the non-portable overview slide);
4. it uses semantic custom properties only - never a primitive, never a raw literal.

#### Numbering

```
NN-<slug>.<html|md>      NN = zero-padded major (>= 3 digits), step 10
NN.M-<slug>.<html|md>    .M = vertical-stack minor, step 1; files sharing NN wrap in one <section> stack
```

`<slug>` (kebab) becomes the slide `id` / `data-slug`. `000-title.*` = title slide;
`010-overview.*` = jump menu (deck-specific, NOT portable). `.html` body = exactly one
`<section>` (may nest); `.md` body = raw Markdown (`--` fence = vertical sub-slide,
`Note:` line = speaker note). The plugin does not recurse into subfolders.

The step of 10 leaves gaps to insert into later without renumbering: a slide
between `020` and `030` becomes `025` (or `021` to slot right after `020`).
Only when a gap is fully used up (neighbours are consecutive integers) does it
require rebalancing that local run back to round step-10 numbers. See
`slides/README.md` for the full insertion rule.

<a id="conventions-assembly"></a>

### Assembly

`build/vite-plugin-slides.js` runs in `transformIndexHtml` (order `'pre'`) for
`npm start`, `npm run build`, and `npm run build:deck` alike. It reads `slides/`
with `fs` (files never enter the module graph), sorts by filename, injects each at
`<!-- @slides -->`. `.md` files are inlined as `<section data-markdown><script
type="text/template">...`. Dev watcher triggers a full reload on slide add/change/
unlink; Reveal restores position from `hash: true`.

<a id="conventions-terminology"></a>

### Terminology

Never call a styling value a **"token"** - it is a CSS custom property / CSS
variable. This binds generated code, comments, docs, and chat about styling. It
does **not** touch slide *content*: in these talks "token" legitimately means a
chunk of text, and `deck-builder` may keep that word in stub content verbatim.

<a id="conventions-vertical-stacks-fragments--images"></a>

### Vertical stacks, fragments & images

Reveal.js mechanics that authoring skills rely on but don't reinvent - covered
here once so no one has to re-derive them from `js/reveal.js` source.

**Vertical stacks - two equivalent shapes:**

- Sibling files sharing a major number: `08-x.html`, `08.1-y.html`, `08.2-z.html`
  (see numbering in `slides/README.md`).
- One `.html` file, nested `<section>`s:
  ```html
  <section id="<slug>" data-slug="<slug>">
    <section><!-- first sub-slide --></section>
    <section><!-- second sub-slide --></section>
  </section>
  ```
  Prefer this shape when the sub-slides are tightly coupled (e.g. one picture
  per sub-slide under a shared question) - it keeps them in one portable file.

**Fragments (step-reveal on a single slide):** add `class="fragment"` to any
element inside a `<section>`. Variant classes change the reveal effect - `grow`
`shrink` `zoom-in` `fade-out` `semi-fade-out` `strike` `fade-up` `fade-down`
`fade-right` `fade-left` `fade-in-then-out` `current-visible`
`fade-in-then-semi-out` `highlight-red` `highlight-green` `highlight-blue`
`highlight-current-red` `highlight-current-green` `highlight-current-blue`.
`data-fragment-index="N"` (zero-based) reorders them; unindexed fragments
follow document order.

**Navigation order:** pressing down/right resolves every unrevealed fragment
on the current (sub-)slide first, one at a time, and only advances to the next
vertical/horizontal slide once none remain. A vertical stack of picture
sub-slides, each with its own fragment(s), composes directly with this - no
extra wiring needed.

**Images:** put the file under `public/` (see [repo layout](#conventions-repo-layout)) and
reference it by the root-relative path Vite serves it at. Use `.r-stretch` on
an `<img>`/`<video>`/`<iframe>` to fill the remaining slide height instead of
hand-rolling a size.


<a id="authoring"></a>

## Authoring slides

What tag / class / attribute to write on a slide, and which knob restyles it.

Every **knob** below is a CSS custom property. Override it in **`deck.css`** at
the repo root (uncomment the line, change the value) - it is the highest cascade
layer, so it wins with no `!important`. The framework default for each is noted.

<a id="authoring-slide-files"></a>

### Slide files

One file per slide position in `slides/`, stitched into `index.html` in filename
order by `build/vite-plugin-slides.js`.

```
NN-<slug>.md            NN = zero-padded major (>= 3 digits), step 10
NN-<slug>.html
NN.M-<slug>.<md|html>    .M = vertical-stack minor, step 1; files sharing NN wrap in one stack
```

- `<slug>` (kebab-case) becomes the slide's `id` **and** `data-slug`. Link to it
  with `<a href="#/<slug>">`, or press `o` for the overview.
- `000-title.*` is the title slide. `010-overview.*` is the jump menu - **deck
  specific, not portable** (it names other slides' slugs).
- The step of 10 leaves room to insert later without renumbering - a slide
  between `020` and `030` becomes `025` (or `021` right after `020`). See
  `slides/README.md` for the full rule.
- Pick `.md` for prose / bullets / headings. Pick `.html` for scoped layout, a
  `<deck-*>` component, or a fully-inlined artefact.
- Prefer clicking to typing filenames? `npm run edit` opens deck studio, which
  adds, reorders, stacks and renames slides with the same numbering rules (see
  [`editor/README.md`](../editor/README.md)).

#### Shape 1 - Markdown (`NN-<slug>.md`)

```md
## Heading

- point one
- point two

--

### Vertical sub-slide (reached with the down arrow)

Body.

Note: speaker note - shown in speaker view (press S), stripped from the slide.
```

No `<section>` wrapper - the plugin adds it. `--` alone on a line starts a
vertical sub-slide. A `Note:` line becomes a speaker note. Add
`<!-- .slide: data-... -->` only if the slide needs Reveal attributes.

#### Shape 2 - HTML with a component (`NN-<slug>.html`)

```html
<section id="<slug>" data-slug="<slug>">
	<h2>Heading</h2>
	<deck-<component> attr="value"></deck-<component>>
</section>
```

`deck-<component>` MUST be listed in `src/components/registry.js` (its
implementation lives in the root-level `components/<component>/`). The slide only
places the tag - no `<style>`, no behaviour. Need a new one? run `artefact-builder`.

#### Shape 3 - fully-inlined artefact (`NN-<slug>.html`)

```html
<section id="<slug>" data-slug="<slug>">
	<style>
		#<slug> .thing {
			color: var(--fg);
			gap: var(--space-gap);
			border-radius: var(--radius-card);
			transition: opacity var(--motion-ui-duration) var(--motion-ui-ease);
		}
	</style>
	<h2>Heading</h2>
	<div class="thing"></div>
	<script type="module">
		// zero imports; browser-native APIs only.
		// scope every lookup by the slide's own id.
		// defer any getComputedStyle custom-property read to 'load' - the
		// framework CSS is JS-injected in dev and may not be live yet.
		addEventListener('load', () => {
			const root = document.getElementById('<slug>');
			const accent = getComputedStyle(document.documentElement)
				.getPropertyValue('--primary').trim();
		});
	</script>
</section>
```

`<style>` selectors keyed under `#<slug>`. Inline `<script>`: no `import`, never
`document.currentScript` (null once bundled). Needs a library -> it is not an
inline artefact, make a `<deck-*>` with `artefact-builder`.

<a id="authoring-headings--text"></a>

### Headings & text

Markdown `#`..`####` and raw `<h1>`..`<h4>` render the same. Sizes are `em`
multiples of `--text-root-size`.

| Want | Markdown | HTML | Default size | Restyle knob (in `deck.css`) |
|---|---|---|---|---|
| Slide title | `#` | `<h1>` | `2em` | `--r-heading1-size` |
| Section heading | `##` | `<h2>` | `1.3em` | `--r-heading2-size` |
| **Sub-heading** | `###` | `<h3>` | `1.15em` | `--r-heading3-size` |
| Minor label | `####` | `<h4>` | `1em` | `--r-heading4-size` |
| Body text | plain | `<p>` | `1em` (= `--text-root-size`), capped at `32em` wide | `--text-root-size` |
| Secondary / caption | _(none)_ | `<p class="text-muted">` | - | `--muted` |
| Smaller run of text | _(none)_ | `<small>` | `~0.6em` | - |
| Bold | `**x**` | `<strong>` / `<b>` | - | - |
| Italic | `*x*` | `<em>` / `<i>` | - | - |
| Inline code | `` `x` `` | `<code>` | inherits | `--font-code` |
| Code block | ```` ``` ```` fence | `<pre><code>` | `0.55em` | `--font-code` |
| Block quote | `> x` | `<blockquote>` | 70% width, italic | - |

Heading colour / font / weight / case / spacing:

| Aspect | Default | Knob (`deck.css`) |
|---|---|---|
| Colour | `--fg` | `--r-heading-color` |
| Font stack | `--font-heading` | `--r-heading-font` |
| Weight | `600` | `--r-heading-font-weight` |
| Case | `none` | `--r-heading-text-transform` |
| Line-height | `1.15` | `--r-heading-line-height` |
| Space below | `0.75em` | `--r-heading-margin` |

Body copy (`<p>`, `<ul>`, `<ol>`, `<blockquote>`) is capped at `32em` wide so it
reads as a column, not a full-width slab. Wrap in a `<div>` to opt a block out.

Every slide is inset from the frame by `--slide-padding` (default `4% 6%`, set in
`deck.css`). For a full-bleed slide, put `style="padding: 0"` on its `<section>`.

Code blocks are syntax-highlighted: name the language on the fence (```` ```python ````) or as
`class="language-python"` on the `<code>`. Highlighting loads only when a slide has a code
block, and covers highlight.js's 36 common languages: Bash/shell, C, C++, C#, CSS, Less, SCSS,
diff, Go, GraphQL, HTML/XML, INI/TOML, Java, JavaScript, JSON, Kotlin, Lua, Makefile, Markdown,
Objective-C, Perl, PHP, plain text, Python (and its REPL), R, Ruby, Rust, SQL, Swift,
TypeScript, VB.NET, WebAssembly and YAML. Code in any other language shows as plain
monospaced text.

<a id="authoring-lists"></a>

### Lists

`<ul>` / `<ol>` / `<dl>` - Markdown `-` / `1.` / definition lists. Reveal renders
them `display: inline-block`, left-aligned, indented `1em`; nested lists indent
`40px`.

Framework list rules (in `deck.css`, "Element tweaks"):

| Rule | Value | Why |
|---|---|---|
| list font-size | `0.85em` | steps list text down from prose so 6+ items fit |
| nested list font-size | `0.92em` | a 3rd level still fits |
| `li + li` margin-top | `0.4em` | vertical rhythm between items |
| line-height | `1.3` | tighter than prose |

Change these lines in `deck.css` to taste. To keep **one** list at full size,
wrap it: `<div style="font-size: 1em"><ul>...</ul></div>`.

#### Glossary / definitions

Use a **`<dl>`** - not `<strong>` + a span, never a `.glossary-*` class. The
framework styles `<dt>` (term, heading weight) and `<dd>` (definition, muted,
directly under). For a wall of terms, add `.columns`:

```html
<dl class="columns box border">
	<dt>Token</dt><dd>a chunk of text — a word or word-piece.</dd>
	<dt>Vector</dt><dd>a direction and a distance; similar ideas point the same way.</dd>
	…
</dl>
```

#### Newspaper columns

`.columns` (2) / `.columns-3` flow the children of any block into columns -
a glossary, a long term list. Pairs never split across a column. This is *not*
`.flex-cols` (that's for a fixed number of equal side-by-side panels).

<a id="authoring-links"></a>

### Links

```html
<a href="https://example.com">external</a>
<a href="#/other-slug">jump to another slide</a>   <!-- overview slide ONLY -->
```

Cross-slide `#/slug` links are allowed **only on the non-portable overview
slide** - a normal slide must not assume its neighbours exist.

| Aspect | Default | Knob (`deck.css`) |
|---|---|---|
| Link colour | `--primary` | `--primary` |
| Hover / active | `--primary-strong` | `--primary-strong` |

<a id="authoring-layout-helpers-reveal-built-ins"></a>

### Layout helpers (Reveal built-ins)

Add as a `class` on any element (or `<section>`).

| Class | Does |
|---|---|
| `r-fit-text` | scales text to fill the slide width - big one-liners |
| `r-stretch` | makes a single child (image / video / iframe) fill remaining slide height |
| `r-stack` | stacks children on top of each other (reveal one per fragment) |
| `r-hstack` / `r-vstack` | fl: children in a row / column, centred |
| `class="stack"` on `<section>` | opt this slide back into centred text (default is left-aligned) |

```html
<h2 class="r-fit-text">One Big Idea</h2>
<div class="r-hstack">
	<img src="a.png"><img src="b.png">
</div>
```

<a id="authoring-utility-classes"></a>

### Utility classes

Deck-wide helpers defined in `deck.css` ("Utility classes"). Put one on any
element inside a slide - no per-slide `<style>` needed. All built from semantic
custom properties, so they follow a re-skin.

| Class | Does |
|---|---|
| `.text-primary` | brand-colour text |
| `.text-muted` | secondary / caption text (`--muted`) |
| `.text-center` | centre-align (slide text defaults to left) |
| `.flex-cols` / `.flex-rows` | children in a row / column, `--space-block` gap |
| `.columns` / `.columns-3` | flow children into 2 / 3 newspaper columns (a `<dl>`, a long list) |
| `.list-compact` | drop the gap between items of a list inside it |
| `.stat` | a big brand-colour number for a KPI tile: `<div class="box"><span class="stat">47%</span>growth</div>` in a `.flex-cols` row |
| `.box` | white padded panel, no border |
| `.box border` | + hairline border |
| `.box bar` | no border, thick left bar — a callout / "the answer" block |
| `.box primary` … | tinted fill (also `secondary` / `success` / `danger` / `warning`) |
| `.chip` | inline text in a small box — a token / tag / keyword |
| `.chip primary` … | solid coloured fill — the picked / emphasised one |
| `.chip muted` | greyed, de-emphasised |

**Colour modifiers** — `primary`, `secondary`, `success`, `danger`, `warning` —
are bare classes you add after a block class: `class="box bar danger"`,
`class="chip success"`. One word, works on every block.

```html
<p class="text-muted">context for the slide</p>

<p>Predicts <span class="chip primary">toward</span>, not
<span class="chip muted">on</span> or <span class="chip">for</span>.</p>

<div class="flex-cols">
	<div class="box">
		<h3>Before</h3>
		<ul class="list-compact"><li>…</li></ul>
	</div>
	<div class="box">
		<h3>After</h3>
		<ul class="list-compact"><li>…</li></ul>
	</div>
</div>
```

Need something not in this list and used on more than one slide? Add a class to
the "Utility classes" block in `deck.css` (semantic custom properties only). A
one-slide-only visual stays a scoped `<style>` in that slide (shape 3 above).

<a id="authoring-fragments-step-reveal"></a>

### Fragments (step-reveal)

`class="fragment"` on any element - appears on the next arrow press. Add a
variant class to change how; `data-fragment-index` to reorder.

```html
<li class="fragment">shows up on click</li>
<li class="fragment fade-up">…sliding up</li>
<li class="fragment highlight-red">…turning red</li>
<p class="fragment" data-fragment-index="1">shown first</p>
```

Variants: `fade-in-then-out`, `fade-in-then-semi-out`, `fade-up` / `-down` /
`-left` / `-right`, `fade-out`, `semi-fade-out`, `grow`, `shrink`, `strike`,
`highlight-red` / `-green` / `-blue`, `highlight-current-red` / `-green` / `-blue`.

For a build-up **across separate slides** (not within one slide), see "Step-through
across slides" below - never copy the whole slide per step.

<a id="authoring-step-through-across-slides-auto-animate-rungs"></a>

### Step-through across slides (auto-animate rungs)

`.fragment` reveals incrementally *within one slide*. For a block that grows or
rearranges *across the deck's flow* - a glossary filling in, a diagram gaining a
layer per press - use `data-auto-animate` instead. Put it on two or more
consecutive `<section>`s; any element sharing a `data-id` between them tweens in
place, and anything unmatched fades in fresh. Pair it with the existing `.M`
vertical-stack minor convention (`slides/README.md`) so a rung sequence is just
consecutive minors of one major - no new numbering scheme needed.

**Don't do this** (four full slide copies, each adding one more line - the
"glossary wall" anti-pattern):

```
070-glossary-token.html         <dl>…Token…</dl>
071-glossary-vector.html        <dl>…Token…Vector…</dl>          (copy of the above + 1 line)
072-glossary-weight-model.html  <dl>…Token…Vector…Weight…</dl>   (copy of the above + 1 line)
073-glossary-prompt.html        <dl>…Token…Vector…Weight…Prompt…</dl>
```

**Do this instead** - one rung per minor, each just the previous file plus one
new `data-id`'d entry:

```html
<!-- slides/070.1-glossary.html -->
<section id="glossary" data-slug="glossary" data-auto-animate>
	<h2>Glossary</h2>
	<dl class="columns">
		<dt data-id="term-token">Token</dt>
		<dd data-id="def-token">a chunk of text - a word or word-piece.</dd>
	</dl>
</section>
```

```html
<!-- slides/070.2-glossary.html -->
<section id="glossary-2" data-slug="glossary-2" data-auto-animate>
	<h2>Glossary</h2>
	<dl class="columns">
		<dt data-id="term-token">Token</dt>
		<dd data-id="def-token">a chunk of text - a word or word-piece.</dd>
		<dt data-id="term-vector">Vector</dt>
		<dd data-id="def-vector">a direction and a distance; similar ideas point the same way.</dd>
	</dl>
</section>
```

Rule of thumb: single-slide, a few small reveals → `.fragment`. A whole block
growing or rearranging across the deck's flow → auto-animate rungs.

In deck studio (`npm run edit`), **Animate** lays these out as a timeline you
edit by clicking and dragging. **Morphs** outlines exactly what Reveal will tween
between neighbouring slides, and links elements with a `data-id`. See
[`editor/README.md#animation`](../editor/README.md#animation). You can also right-click any element in its
preview to animate, auto-animate, style or edit it in place
([`#editing-in-the-preview`](../editor/README.md#editing-in-the-preview)).

<a id="authoring-camera-moves-on-a-slide"></a>

### Camera moves on a slide

`data-camera` on a `<section>` turns on a camera; a fragment with `data-camera="<target>"`
flies it there when it is shown. Full guide: [Slide camera](#camera).

```html
<section data-camera>
  ...
  <p class="fragment" data-camera="#chart">push in on an element</p>
  <p class="fragment" data-camera="25% 30% 2x">or a position, at 2x</p>
  <p class="fragment" data-camera="home">pull back out</p>
</section>
```

`<section data-camera="revealed .board">` instead keeps the camera on everything shown so far,
widening as each fragment appears, with no per-step cues.

<a id="authoring-slide-backgrounds--transitions"></a>

### Slide backgrounds & transitions

Attributes on `<section>` (in `.md`, use `<!-- .slide: ... -->`).

| Attribute | Example |
|---|---|
| `data-background-color` | `data-background-color="var(--fg)"` |
| `data-background-image` | `data-background-image="/hero.jpg"` |
| `data-background-gradient` | `data-background-gradient="linear-gradient(to bottom, var(--primary), #000)"` |
| `data-background-video` | `data-background-video="/clip.mp4"` |
| `data-transition` | `data-transition="fade"` (`none` / `slide` / `convex` / `concave` / `zoom`) |

On a dark background, Reveal tags the section `.has-dark-background`, and its text and headings
switch to `--primary-fg` (white by default), so dark fills never carry dark text.
| `data-auto-animate` | put on two consecutive `<section>`s - matching elements tween between them |

Background colours accept semantic custom properties.

<a id="authoring-logo--footer-deck-chrome"></a>

### Logo & footer (deck chrome)

A logo and/or a footer line on every slide - set in **`deck.config.js`**, not on
each slide:

```js
chrome: {
	logo:   { src: '/logo.svg', alt: 'Acme', position: 'top-right', height: '4vh' },
	footer: { text: '&copy; 2026 Acme &middot; Confidential', position: 'bottom-left' },
	hideOnTitle: true,
}
```

- Logo file goes in `public/` (served at `/`). `position`: any of `top-left`
  `top-right` `top-center` `bottom-left` `bottom-right` `bottom-center` (logo
  defaults `top-right`, footer `bottom-left`).
- Hidden on the title slide by default (`hideOnTitle: false` to keep them). Any
  slide opts out with `<section … data-hide-chrome>`.
- Footer size / font: `--footer-size` (default `0.45em`) and `--footer-font`
  (default `--font-body`) knobs in `deck.css`. Restyle `.reveal .deck-logo` /
  `.reveal .deck-footer` there for anything more.


<a id="components"></a>

## Components, charts and diagrams

Every component, with its attributes, is listed in the catalogue in
[`components/README.md`](../components/README.md#catalogue).

`<deck-*>` custom elements - reusable widgets (diagram, chart, badge, animated
hero). Defined once in `components/<name>/index.js` (repo root - deck content,
not `src/`), listed in `src/components/registry.js` (framework machinery).

- **"Does `deck-x` exist?"** -> read `src/components/registry.js` (the `COMPONENTS`
  map). Nothing else is authoritative.
- **Need a new one** -> run `artefact-builder`. Do not hand-write a component
  definition inside a slide.
- On a slide: place the tag, pass data through attributes / slots. Never style it
  from the slide.

<a id="components-charts-and-diagrams-shared-with-md-doc-pipeline"></a>

### Charts and diagrams shared with md-doc-pipeline

Charts and diagrams use the **same source as md-doc-pipeline documents**, so a block copied
between a document and a slide draws the same thing. Both are themed from the deck's
custom properties (`--primary`, `--secondary`, `--fg`, `--muted`, `--line`, `--bg`,
`--font-body`) and follow `[data-theme]`.

- **Don't hand-write a chart: use the wizard.** In deck studio, **Insert → Chart…** is a step-by-step
  builder (type, data, customize, with a live preview) that inserts the right block for the file you
  are in: a ```` ```chart ```` block in a `.md` slide, a `<deck-chart-vega>` in an `.html` slide. It
  offers **86 chart types** in 11 groups (bars and comparisons, change over time, distributions,
  relationships, parts of a whole, heatmaps, KPIs, hierarchies, flows and networks, word clouds and
  maps), each shown as a thumbnail drawn from its own sample data; search by name. Maps use bundled
  basemaps, so they work offline. To change a chart later, right-click it (in the code or on the slide) and choose **Edit chart…**: the wizard reads the block itself, opens on the same chart type with your data and columns filled in, and replaces the block in place. Nothing is stored in the block, so a chart pasted from the Vega docs opens the same way.
- **Data chart (Vega-Lite or Vega)** - in a `.md` slide, a fenced ```` ```chart ```` block holding the
  spec as YAML or JSON (the same block md-doc-pipeline documents use; `vega-lite` / `vega` fences work too,
  options after the language become attributes: ```` ```chart ratio="16 / 9" ````). In an `.html` slide,
  `<deck-chart-vega>` takes the spec as JSON, inline or in `spec='...'`. It is interactive (tooltips, selections, bound controls); `ratio="16 / 9"` sets the
  box (default `2 / 1`; do not use `.r-stretch`). `el.view` is the live Vega view.
  ```html
  <deck-chart-vega label="Revenue">
    <script type="application/json">{"data":{"values":[…]},"mark":"line","encoding":{…}}</script>
  </deck-chart-vega>
  ```
- **Diagram (Mermaid)** - in a `.md` slide, a fenced ```` ```mermaid ```` block; in an `.html` slide,
  `<deck-mermaid><script type="text/mermaid">…</script></deck-mermaid>`. Add `steps` (` ```mermaid steps `
  or `<deck-mermaid steps>`) to reveal nodes one at a time in source order, each with the edges leading
  into it (they are Reveal fragments, so overview and PDF export work). `label="…"` sets the accessible
  name. Drawn in the browser by the real Mermaid library, styled to match md-doc-pipeline's diagrams
  (same colour recipe, rounded boxes, orthogonal ELK edge routing) and re-themed with `[data-theme]`.
  Styling is tuned for **flowcharts**; other diagram types (sequence, state, …) get the deck colours but
  Mermaid's own sizing. Do not use Mermaid for data charts - use `<deck-chart-vega>`.


<a id="camera"></a>

## Slide camera

A camera that moves over one slide, cued by fragments. The slide is laid out once, like any
slide; each press flies the camera to a target: an element, a position, or the whole slide.
It is the "YouTube explainer" move: push in on the chart, pan to the next thing, pull back.

```html
<section data-camera>
  <h2>Q3 results</h2>
  <div class="flex-cols">
    <deck-chart-line id="trend" data='[...]'></deck-chart-line>
    <div id="rent" class="box primary">Rent</div>
  </div>

  <p class="fragment" data-camera="#trend">Push in on the chart.</p>
  <p class="fragment" data-camera="#rent">Pan across to rent.</p>
  <p class="fragment" data-camera="70% 58% 2x">Fly to a position.</p>
  <span class="fragment" data-camera="home"></span>   <!-- a silent cue: no visible content -->
</section>
```

Demo: `slides/090-camera-demo.html`.

<a id="camera-targets-data-camera-on-a-fragment"></a>

### Targets (`data-camera` on a fragment)

| Value | Camera goes to |
|---|---|
| `home` (or empty) | the whole slide |
| `#chart`, `.row > .cell` | fits that element (any selector inside the slide), with air around it |
| `#chart 1.5x` | fits it, then pushes in a further 1.5x (it will crop a wide element) |
| `25% 30% 2x` | the view centred 25% across and 30% down the slide, at 2x |
| `25% 30%` | the same, at the default point zoom (2x) |
| `revealed` | everything shown so far: the camera follows the reveal (see below) |
| `revealed .board` | the same, looking only inside `.board` (any selector) |

**Zoom is magnification.** `1x` is the whole slide, `2x` shows half its width, `4x` a quarter.
The camera never shows beyond the slide edge: a position near a corner is nudged inward so the
frame stays on the slide.

#### `revealed`: the camera follows the reveal

Put it on the section and the camera is on for every step, with no per-step cues:

```html
<section data-camera="revealed .board" data-camera-max-zoom="2">
  <svg> <g class="board"> ...the whole board, drawn once... </g> </svg>
</section>
```

It opens tight on whatever is already showing and, on each press, widens only as far as
the newly shown fragment forces it to. Stepping back retraces the same views. It counts
text, SVG shapes, images, `<deck-*>` components and boxes with their own background or
border, and skips fragments that are not on screen yet, following Reveal's own rules
(`fade-out` is on screen until its step; `fade-in-then-out` and `current-visible` only
while current). `data-camera-max-zoom` stops it zooming in past that magnification on a
sparse start (default 4); `revealed 1.2x` pushes in a further 20%.

You can still mix: a fragment with its own cue (`#chart`, `25% 30% 2x`) takes over from
that step, and a later `revealed` hands the camera back to the reveal.

<a id="camera-on-the-section"></a>

### On the section

| Attribute | Effect |
|---|---|
| `data-camera` | turns the camera on. Its value is the **starting view**: empty or `home` by default, or any target above |
| `data-camera-free` | allow the camera past the slide edges (no clamping) |
| `data-camera-pad="120"` | air around a fitted element in slide px (default 60) |
| `data-camera-max-zoom="2"` | the most an element or `revealed` fit will push in (default 4) |

<a id="camera-on-a-cue-fragment"></a>

### On a cue fragment

| Attribute | Effect |
|---|---|
| `data-camera-duration="1500"` | this move's length in ms (default: `--motion-hero-duration`, at least 900) |

<a id="camera-on-any-child-of-the-section"></a>

### On any child of the section

| Attribute | Effect |
|---|---|
| `data-fixed` | stays put while the camera moves (a caption, a logo). It sits above the camera in the slide gutter, so leave room for it |

<a id="camera-how-it-behaves"></a>

### How it behaves

- **The camera state is a function of the step.** The last cue already shown wins; with none
  shown, the starting view applies. Stepping back, deep links, reload and the overview all land
  on the right view with no replay.
- **Cues are ordinary fragments.** `data-fragment-index` reorders them, several can share one
  press, and they can carry a normal effect (`fade-up`, `highlight-red`, ...) or none.
- **The slide is a fixed frame** (`deck.config.js` `width` x `height`) and clips to it. Content
  is centred vertically when `center` is on, as on any slide. The gutter (`--slide-padding`)
  moves onto the content, so it lays out the same as without a camera.
- `prefers-reduced-motion` makes every move an instant cut. PDF export ignores the camera.

<a id="camera-limits"></a>

### Limits

- `.r-stretch` / `.stretch` only work on direct children of a `<section>`, and a camera slide
  wraps its content, so size things with the layout utilities (`.flex-cols`, explicit heights)
  instead.
- It zooms live DOM: text, SVG and `<deck-*>` components stay sharp; a raster image is only as
  sharp as its file, so use a large source for anything you push in on past 2x.
- A camera slide in a vertical stack works; a stack parent itself does not take `data-camera`.
- For a camera over **number stories** (seesaw, bars) use `<deck-zoom-story>`, which has its
  own world and beats. This is the general version for ordinary slide content.

<a id="camera-in-deck-studio"></a>

### In deck studio

`npm run edit` can aim the camera for you: the **Camera** button shows the camera's
frame on the whole slide, and clicking an element or dragging a region writes the cue.
See [`editor/README.md#camera`](../editor/README.md#camera).

<a id="camera-code"></a>

### Code

| File | |
|---|---|
| `src/lib/camera-targets.js` | the grammar and the view maths (pure; `npm run test:camera`) |
| `src/lib/slide-camera.js` | mounting, the fragment listener, measuring elements |
| `src/lib/camera.js` | the shared camera (`interpolateZoom` flight), also used by `<deck-zoom-story>` |
| `src/styles/theme/camera.css` | structural CSS (`@layer theme`) |
| `window.slideCamera` | inspection handle for deck studio: `director(on)` parks every camera at home, `view(section, target)` resolves a target to a frame |

`main.js` loads `slide-camera.js` lazily, only when the deck has a `[data-camera]` slide.


<a id="themes"></a>

## Themes and skins

Every colour, font, space and motion value is a CSS custom property in one of two tiers;
`deck.css` tunes a deck's look and a `[data-theme]` skin swaps a whole palette.

<a id="themes-css-custom-property-tiers"></a>

### CSS custom property tiers

**Tier 1 - primitives** (`src/styles/vars/primitives.css`, `@layer vars.primitive`):
raw context-free values - `--color-*`, `--size-*`, `--radius-*`, `--font-*`,
`--dur-*`, `--ease-*`. Never referenced by a component, by JS, or inside a
`[data-theme]` block.

**Tier 2 - semantics** (`src/styles/vars/semantic.css`, `@layer vars.semantic`):
role names, each `var(--<primitive>)`. This is the API everything downstream uses:

```
--bg  --fg  --muted  --line
--primary  --primary-strong  --primary-fg
--secondary  --secondary-strong  --secondary-fg
--success  --success-fg   --danger  --danger-fg   --warning  --warning-fg
--space-inline  --space-block  --space-gap
--radius-control  --radius-card  --radius-round
--font-heading  --font-body  --font-code
--motion-hero-duration  --motion-hero-ease  --motion-ui-duration  --motion-ui-ease
```

Naming follows the common Bootstrap / shadcn set.

A `[data-theme="name"] { ... }` block re-points semantics at other primitives - that
is the entire re-skin mechanism. Components and all JS consume **tier 2 only**;
never a primitive, never a raw literal.

**Deck look** (`deck.css`, repo root, `@layer deck`): the one file a deck author
edits. A commented menu of the high-value knobs (`--primary*`, `--secondary*`,
status colours, `--bg` / `--fg` / `--muted` / `--line`, `--font-*`, type scale)
plus active `--text-root-size` (shipped 32px; the primitive default stays
Reveal's 40px), `--slide-padding`, deck-wide element tweaks (list type-scale),
and the **utility classes** (`.text-primary`, `.text-muted`, `.text-center`,
`.flex-cols`, `.flex-rows`, `.list-compact`, `.stat`, `.box` + `.border` / `.bar`,
`.chip`, and the shared colour modifiers `.primary` / `.secondary` / `.success`
/ `.danger` / `.warning`) - a framework surface a slide may use so it never needs
its own `<style>` for common things. `@import`ed last by `src/styles/index.css`.
Highest layer, so it wins with no `!important`. `skin-builder` still writes
`[data-theme]` blocks to `semantic.css`, not here - this file is the single look
the deck ships with.

**Topic colours** (`deck.css`'s `TOPIC COLOURS` section, inside `:root {}`): an
open-ended, **deck-owned** named legend - `--topic-<name>` / `--topic-<name>-fg`
pairs a deck author defines for identity tagging (which speaker / theme /
category), any count, any names. Explicitly separate from and additive to the
tier-2 status colours above (`--success` / `--danger` / `--warning` stay for
severity, not identity). Unlike tier-2 semantics, these aren't a fixed
framework-owned role list - they live in `deck.css`, not `semantic.css`, because
each deck picks its own set. A matching `[data-topic="<name>"]` selector (near
`COLOUR MODIFIERS`, same file) sets `--c`/`--c-fg` the same way `.primary` /
`.success` etc. do, so `data-topic="<name>"` on any `.chip` or `.box` picks up
the tint with no new CSS - see `deck.css`'s own comments for the exact shape.

<a id="themes-the-style-knobs-semantic-custom-properties"></a>

### The style knobs (semantic custom properties)

Full role set - defaults in `src/styles/vars/semantic.css`, override the ones you
need in `deck.css`.

| Knob | Role |
|---|---|
| `--bg` | slide / page background |
| `--fg` | body + heading text |
| `--muted` | secondary text |
| `--line` | hairlines, table rules, `<hr>` |
| `--primary` / `--primary-strong` / `--primary-fg` | brand colour · hover · text-on-fill |
| `--secondary` / `--secondary-strong` / `--secondary-fg` | second colour · hover · text-on-fill |
| `--success` / `--danger` / `--warning` (+ `-fg`) | status colours |
| `--space-inline` | horizontal rhythm unit |
| `--space-block` | vertical rhythm unit (gap below headings, between blocks) |
| `--space-gap` | small flex/grid gap |
| `--radius-control` / `--radius-card` / `--radius-round` | corner radii |
| `--font-heading` / `--font-body` / `--font-code` | font stacks |
| `--motion-hero-duration` / `--motion-hero-ease` | big / section-break motion |
| `--motion-ui-duration` / `--motion-ui-ease` | small UI transitions |

A whole alternate palette (light + dark, per-client themes) is a
`[data-theme="name"]` block, added by `skin-builder` - not `deck.css`.

<a id="themes-i-want-to-change--where"></a>

### "I want to change…" → where

| Change | Do this |
|---|---|
| Brand colour on one element | `class="text-primary"` on it |
| A caption / secondary line | `class="text-muted"` |
| Two things side by side | wrap them in `<div class="flex-cols">` |
| A bordered box | `class="box"` |
| Link / brand colour (whole deck) | `--primary` (+ `--primary-strong`) in `deck.css` |
| Slide background colour | `--bg` in `deck.css` |
| Body text size (whole deck) | `--text-root-size` in `deck.css` |
| Sub-heading (`<h3>`) size | `--r-heading3-size` in `deck.css` |
| Heading weight / capitalisation | `--r-heading-font-weight` / `--r-heading-text-transform` in `deck.css` |
| Space between bullets | the `li + li` rule in `deck.css` |
| List text too big / small | the `:is(ul, ol)` font-size in `deck.css` |
| Fonts | `--font-heading` / `--font-body` in `deck.css` (load the webfont in `index.html` first) |
| Slide size / default transition / slide numbers | `deck.config.js` (repo root) |
| Logo / footer on every slide | `chrome` in `deck.config.js` |
| A full brand theme / dark mode | run `skin-builder` → `[data-theme]` block in `semantic.css` |
| The same brand as your md-doc-pipeline documents | `deck theme import <md-doc _theme.css> --name <skin>` (see below) |
| Add a chart / diagram / animated widget | run `artefact-builder` → a `<deck-*>` |
| Add / rewrite / reorder a slide | run `slide-builder` |
| A one-slide-only visual | scoped `<style>` + inline `<script>` in that slide file (Shape 3 above) |
<a id="themes-re-skin"></a>

### Re-skin

Pick a deck's skin with `theme: '<name>'` in `deck.config.js` (src/main.js
applies it to `<html data-theme>`; an explicit `<html data-theme="<name>">` in
`index.html` wins). At runtime: `document.documentElement.dataset.theme =
'<name>'`. A skin is a `[data-theme="<name>"] { ... }` block appended
to `src/styles/vars/semantic.css` by `skin-builder`. Reveal's `--r-*` (via
`theme/deck.css`) and D3 palettes (read live via `getComputedStyle`) follow
automatically.

<a id="themes-md-doc-brand"></a>

### One brand for documents and decks

A brand that already lives in an [md-doc-pipeline](https://github.com/gregshallardau/md-doc-pipeline)
theme does not need re-typing. `deck theme import` reads the theme CSS (`_theme.css` or
`_pdf-theme.css`, local `@import`s followed) and writes the skin:

```
npm run deck -- theme import ../docs/workspace/acme/_theme.css --name acme
```

It reads the colours with md-doc's own diagram-theming rules, so a document's diagrams and
the deck agree. Explicit custom properties win; otherwise the colour comes from the CSS rules
md-doc styles. Where a colour is declared more than once, the last declaration wins, as in
the cascade.

| md-doc theme (explicit, else inferred) | Deck semantic |
|---|---|
| `--mddoc-diagram-primary`, else `.cover-title` / `h1` colour / `th` background | `--primary` (+ `--primary-strong`, `--primary-fg`) |
| `--mddoc-diagram-accent`, else `h2` / `a` / `.cover-label` colour | `--secondary` (+ `-strong`, `-fg`) |
| `--mddoc-diagram-text`, else `body` colour | `--fg` |
| `--mddoc-diagram-muted`, else `h3` / `em` colour | `--muted` |
| `--mddoc-diagram-surface`, else `body` / `@page` background | `--bg` |
| `--mddoc-diagram-font`, else `body` font-family | `--font-heading`, `--font-body` |

The output keeps the tier contract. The raw colours go into `primitives.css` as
`--color-<skin>-*` and the font as `--font-<skin>`. The `[data-theme="<skin>"]` block goes in
`semantic.css` and only points at them.

- `-strong` variants are mixed 18% toward black (toward white on a dark skin). `-fg` is ink
  or white, whichever reads on the fill. `--line` is mixed from the background and text.
- A dark surface, or `--mddoc-diagram-mode: dark`, makes a dark skin.
- Both blocks sit between `deck theme import` marker comments. Run the command again when
  the brand changes, and it replaces them.
- It refuses a name that a hand-written skin already uses. `--dry-run` prints the
  declarations and changes nothing.

Then set `theme: '<skin>'` in `deck.config.js`. `deck.css` is the highest layer, so a
`--font-heading` / `--font-body` set there wins over the skin's font; the command warns
when it does.


<a id="planning"></a>

## Presentation plans

The file `presentation-planner` writes and `deck-builder` reads. Default path:
`presentation-plan.md` at the repo root (any path may be passed to `deck-builder`).

A plan is **brief frontmatter** + **one `##` section per slide**.

```markdown
---
title: (Not) AI Training
audience: insurance brokers, mixed AI familiarity, ~20 people
goal: shift them from "a prompt is a question" to "a prompt is context you build"
duration: 45 min
slides: ~28
tone: conversational, hands-on, lightly irreverent
takeaways:
  - context beats cleverness
  - you already build context every day
  - your context is reusable
theme: none
---

## Ideas in Space
intent: give them a mental model for how a model "sees" meaning
- the map metaphor - words as places
- nearby = related
artefact: diagram — 2D concept map, a handful of labelled points, two shown as "close"

## The Meaning of Words
intent: show meaning comes from surrounding words, not the word alone
- same word, two sentences, two meanings
artefact: none
```

<a id="planning-frontmatter-keys"></a>

### Frontmatter keys

| Key | Required | Notes |
|---|---|---|
| `title` | yes | deck title -> `000-title.html` |
| `audience` | yes | free text; carried into `000-title.html` as an HTML comment |
| `goal` | yes | the shift you want in the audience; HTML comment on the title slide |
| `duration` | yes | e.g. `45 min`; informational |
| `slides` | no | estimate like `~28`; informational - `deck-builder` still makes one slide per `##` (plus nesting and the takeaways slide) |
| `tone` | yes | free text; HTML comment on the title slide |
| `takeaways` | yes | 2-4 list items -> a closing `NN-key-takeaways.md` stub |
| `theme` | no | an existing `[data-theme]` name, or `none` (default) |

<a id="planning-section-body"></a>

### Section body

Each `## Section title` becomes one horizontal slide (`<slug>` = kebab-case of
the title). `### Sub-heading` under it becomes a vertical child (`NN.M`), same as
a plain outline.

| Line | Effect |
|---|---|
| `intent: <text>` (first line after the heading) | copied into the slide as `<!-- intent: <text> -->` |
| `- <bullet>` | becomes a `- TODO: <bullet>` stub bullet |
| `artefact: <kind> — <description>` | slide is written as `.html`; gets `<!-- TODO: run artefact-builder for deck-<slug> — <description> -->`. Separator may be `—`, `-`, or `:`. `kind` is a hint: `diagram` \| `chart` \| `demo` \| `comparison` \| `map` \| `animation` |
| `artefact: none` or no `artefact:` line | slide is written as `.md` |

<a id="planning-mode-detection"></a>

### Mode detection

`deck-builder` treats the input as a plan **iff** the file opens with a `---`
frontmatter block. Otherwise it is a plain outline (headings + bullets), handled
as before - see [`outline-mapping.md`](../.agents/skills/deck-builder/references/outline-mapping.md).


<a id="commands"></a>

## Command reference

One command for everything you run against a deck, the counterpart of md-doc-pipeline's
`md-doc`. It is `scripts/deck.js`; run it through npm:

```
npm run deck -- <command> [options]      # the -- passes flags through npm
node scripts/deck.js <command> [options] # the same, without npm
```

Every subcommand calls the same library code as deck studio (`scripts/lib/`), so the
command line and the editor's Problems panel always report the same thing. Every command
also takes `--deck <name>` to work on another deck in the same repo (see
[Several decks in one repo](#commands-several-decks)).

| Command | What it does | Old script (still works) |
|---|---|---|
| `deck start` (or `deck dev`) | Vite dev server for the deck on <http://localhost:8000> | `npm start` |
| `deck edit` | the dev server plus deck studio at `/__editor/` | `npm run edit` |
| `deck build [--single-file]` | static export of the deck to `deck-dist/`; `--single-file` writes one self-contained `deck-single/index.html` | `npm run build:deck` |
| `deck lint [--json]` | checks slides, the shared vocabulary and `deck.config.js` | `npm run lint` (also `lint:slides`, `check:vocab`) |
| `deck test [--browser]` | every node test suite; `--browser` adds the deck studio smoke test | `npm test` |
| `deck check [--json]` | opens every slide in Chromium: content past the frame, missing alt text, link and chart labels | — |
| `deck pdf [--out FILE]` | prints the deck to a PDF (default `deck.pdf`), one page per slide step | — |
| `deck import <md-doc deck.md> [--append\|--replace] [--dry-run]` | turns an md-doc-pipeline slide deck into one `.md` slide per slide (see [`deck import`](#commands-deck-import)) | — |
| `deck theme import <css> --name <skin> [--dry-run]` | makes a `[data-theme]` skin from an md-doc-pipeline theme CSS (see [One brand for documents and decks](#themes-md-doc-brand)) | — |
| `deck visual [--update] [--tolerance PCT] [--docker]` | screenshots every slide and compares it with `visual-baselines/`; `--update` rewrites the baselines; `--docker` runs in the pinned Playwright image | — |
| `deck new slide <options>` | scaffold a slide in `slides/` | `npm run make:slide -- …` |
| `deck new component <options>` | scaffold a `<deck-*>` component in `components/` | `npm run make:component -- …` |
| `deck doctor` | checks Node, dependencies, the Reveal build, `deck.config.js`, Git and Chromium | — |
| `deck help` | lists the commands | — |

Exit status is 0 on success, 1 when a check fails and 2 on a usage error, so every command
can gate a script or CI step.

<a id="commands-deck-lint"></a>

### `deck lint`

Three checks, each reported as `✗ <file>:<line> — <message>`:

- **Slides**: every class, `<deck-*>` tag and custom property a slide uses exists
  (`scripts/lib/lint.js`; the rules are in `.agents/skills/slide-builder/SKILL.md`).
- **Shared vocabulary**: the `SHARED-VOCAB` regions of `deck.css` and
  `src/components/shared-styles.js` have not drifted apart.
- **`deck.config.js`**: the file loads, and every key is known and has a valid value. See
  [the schema](#configuration) below.

`--json` prints `{ "ok": true|false, "problems": [{ path, line, message, source }] }` for
agents and editors, with `source` one of `slides`, `vocab` or `config`.

<a id="commands-several-decks"></a>

### Several decks in one repo

The deck at the repo root (`slides/`, `deck.config.js`, `deck.css`) is the default. More
decks live under `decks/<name>/`:

```
decks/sales/slides/          its slides (required)
decks/sales/deck.config.js   its own Reveal settings and theme (optional; else the root's)
decks/sales/deck.css         its own look (optional; else the root's)
```

`components/`, `public/` and the framework are shared, so a component built for one deck
works in all of them. Pass `--deck <name>` to any command:

```
mkdir -p decks/sales/slides
npm run deck -- --deck sales new slide --title "The pitch" --end
npm run deck -- --deck sales start
npm run deck -- --deck sales import ../docs/sales.md --replace
npm run deck -- --deck sales build      # -> deck-dist/sales/ (--single-file: deck-single/sales/)
npm run deck -- --deck sales pdf        # -> sales.pdf
npm run deck -- --deck sales visual --docker --update   # -> visual-baselines/sales/
```

The flag sets the `DECK` environment variable. The Vite configs and the slide assembler
read it (`scripts/lib/deck-dir.js`), so `/deck.config.js` and `/deck.css` resolve to the
deck's own files when it has them. Deck studio (`deck edit`) works on the root deck only.

<a id="commands-deck-test"></a>

### `deck test`

Runs the node test suites in turn: `build/` (the slide assembler and fences), `src/lib/` (the
camera), `scripts/lib/` (the schema and this command) and `editor/tests/` (deck studio), then
type-checks the framework's JavaScript (`npm run typecheck`, below) and checks every file is in
Prettier's style (`npm run format` rewrites the ones that are not). With
`--browser` it also drives deck studio in Chromium (`editor/tests/browser/smoke.mjs`), which
needs a Chromium for `playwright-core`: set `CHROMIUM_PATH`, or run
`npx playwright-core install chromium` once. `deck doctor` reports whether one is found.

The type check is `tsc -p tsconfig.checkjs.json` over the framework machinery: `scripts/`,
`build/`, `src/` and `editor/server/`, as plain JavaScript checked from its JSDoc. It is
not `strict`; it catches wrong properties, wrong argument shapes and stale JSDoc. Globals
such as `window.Reveal` and Vite's `import.meta.glob` are declared in
`src/types/globals.d.ts`, and `reveal.js` resolves to the built `vendor/reveal.js/dist/*.d.ts`.
A deck's own `components/` are left out, so authors don't have to satisfy d3's generic types.

Reveal's own QUnit suite is `npm run test:vendor`. It runs in the same `playwright-core`
Chromium as the smoke test (`CHROMIUM_PATH`, or `npx playwright-core install chromium`). CI
runs it; locally it matters after upgrading the vendored Reveal. Its MathJax test loads MathJax
from cdn.jsdelivr.net, so four of its assertions fail offline.

<a id="commands-deck-check"></a>

### `deck check`

`deck lint` reads the files; `deck check` looks at the deck as an audience would. It starts
the deck in Chromium (the `playwright-core` one: `CHROMIUM_PATH`, or
`npx playwright-core install chromium`), shows every slide with all its fragments revealed,
waits for charts and diagrams to draw, and reports `✗ slide <n> (slides/<file>) — <message>`:

- **Content past the frame**: an element ending below the slide's `height` or past its sides
  (where Reveal clips it on screen). A margin running into the gutter is fine. Camera slides
  (`data-camera`) are skipped: their world is larger than the frame by design.
- **Images without `alt`**: give a meaningful one, or `alt=""` for a decorative image.
- **Links with no text or `aria-label`**.
- **`<deck-mermaid>` / `<deck-chart-vega>` without `label`**: what a screen reader announces.
- **Script errors** thrown while the deck runs.

`--json` prints `{ "ok": true|false, "problems": [{ slide, id, file, message }] }`. Run it
before presenting or publishing; CI runs it on every push.

<a id="commands-deck-pdf"></a>

### `deck pdf`

Writes the deck as a PDF through Reveal's print view (`?print-pdf`), in Chromium, to
`deck.pdf` or `--out FILE`. Each fragment step is its own page (Reveal's
`pdfSeparateFragments`, on by default; set it `false` in `deck.config.js` for one page per
slide). Charts and diagrams are drawn before the pages are laid out (`src/lib/print-ready.js`
holds Reveal's start-up until they are), the slide gutter is kept, and a slide never spills
onto a second page (`pdfMaxPagesPerSlide: 1`, which `deck.config.js` can override). A camera
slide prints one page per step, each framed where that step puts the camera.

The same print view works by hand: open the deck with `?print-pdf` and print to PDF from
Chrome with margins *None* and *Background graphics* on.

<a id="commands-deck-import"></a>

### `deck import`

md-doc-pipeline builds PowerPoint from one Markdown file, split into slides by headings
and layout directives (its handbook, *Slides*). `deck import` turns that same file into
this framework's slides. The deck is written once and builds both ways: a `.pptx` from
md-doc, a reveal.js deck here.

```
npm run deck -- import ../docs/decks/quarterly-review.md --replace
```

It splits the file exactly as md-doc does:
- the first `# H1` (or `title`) becomes a title slide, with `product` / `author` / `date`
  underneath;
- later H1s become section slides, and each `## H2` a slide;
- `<!-- slide -->` starts a new slide, and `slide_split` (`h2` / `h1` / `marker`) is honoured;
- after a `<!-- slide: … -->` directive, the next heading titles that slide.

Each slide becomes a portable `.md` file in `slides/`, numbered in steps of 10 and named
from its title. Each construct maps like this:

| md-doc | In the slide file |
|---|---|
| `<!-- slide: columns -->` + `<!-- col -->` | `<div class="flex-cols">`, one `<div>` per column |
| `<!-- slide: stat -->`, `- **47%** caption` | `.box` tiles with a `.stat` number, in a `.flex-cols` row |
| `<!-- slide: quote -->`, `> …` and `— Name` | `<blockquote class="quote">` with a `<cite>` |
| `<!-- slide: image -->` / `center` | the content inside `<div class="text-center">` |
| `<!-- slide: section -->` | a section slide (`# Title`) |
| `background=#hex` | `<!-- .slide: data-background-color="#hex" -->`; dark fills get light text |
| `<!-- notes: … -->` | Reveal's `Note:` |
| ` ```mermaid ` | the same fence, given `label="<slide title>"` for screen readers |
| `{{ variable }}` | resolved from the file's front matter |
| a local image | copied to `public/imported/<deck>/` and linked there |

When `slides/` already has slides, pass `--append` to number the import after them, or
`--replace` to remove them first (they stay in git history). `--dry-run` lists the files
and changes nothing. An unknown layout is imported as a plain slide with a warning, as md-doc
does. Variables set in a parent `_meta.yml` are not read: only the file's own front matter.

Bring the brand across with [`deck theme import`](#themes-md-doc-brand), then run
`deck lint` and `deck check`.

<a id="commands-deck-visual"></a>

### `deck visual`

Screenshot tests for the deck. It opens every slide in Chromium at 1600×900, fully built:
every fragment shown, charts and diagrams drawn, transitions off and CSS animations finished.
A camera slide is shot at its first step. Each screenshot is compared with
`visual-baselines/<slide id>.png` (pixelmatch; `scripts/lib/visual.js`).

- A slide fails when more than `--tolerance` percent of its pixels differ (default `0.01`,
  about 140 pixels: one changed word fails, font-hinting noise does not). A slide with no
  baseline, a baseline whose slide is gone, and a change of size also fail.
- On a failure, `.deck-visual/` (gitignored) holds `<id>.actual.png` and `<id>.diff.png`,
  with the changed pixels in red.
- When the change is intended, `npm run deck -- visual --docker --update` rewrites the
  baselines that changed, adds new ones and deletes stale ones. Commit `visual-baselines/`
  with the change.

Text renders with whatever fonts the machine has: the default font stacks end in
`system-ui` / `sans-serif`, so two computers with the same browser still differ by about
1% of pixels. The baselines are therefore made in one pinned environment, Playwright's
Docker image `mcr.microsoft.com/playwright:v<playwright-core version>-noble`, which fixes
the fonts and the browser build. `--docker` runs the command in that image (it needs
Docker; the tag follows the exact `playwright-core` pin in `package.json`), and CI's
`visual` job runs in the same image, so a run that passes locally passes in CI. On macOS
and Windows, `--docker` keeps a Linux `node_modules` in a Docker volume and installs it on
first use. Without `--docker` the command still works, against baselines you made on the
same machine.

The baselines are this deck's own, so a new deck starts with `--docker --update` once.
When you upgrade `playwright-core`, change the CI image tag to match (`npm test` fails
until you do), then run `--docker --update`.

<a id="commands-npm-scripts"></a>

### npm scripts

Every script in `package.json`. The `deck` command covers the daily ones; the rest
rebuild the vendored Reveal or run one suite on its own.

| Script | Runs |
|---|---|
| `npm start` / `npm run dev` | `deck start` |
| `npm run edit` | `deck edit` |
| `npm run build:deck` | `deck build` |
| `npm run deck` | the `deck` command itself: `npm run deck -- <command>` |
| `npm run lint` | `deck lint` |
| `npm test` | `deck test` |
| `npm run typecheck` | the type check of `deck test` alone (`tsconfig.checkjs.json`) |
| `npm run format` | rewrites files in Prettier's style; `deck test` fails on any it would change (`.prettierignore` lists what it leaves alone) |
| `npm run lint:slides` | the slide check of `deck lint` alone |
| `npm run check:vocab` | the shared-vocabulary check of `deck lint` alone |
| `npm run make:slide` | `deck new slide` |
| `npm run make:component` | `deck new component` |
| `npm run test:editor` | the deck studio suite (`editor/tests/`) |
| `npm run test:camera` | the slide camera suite (`src/lib/`) |
| `npm run test:build` | the slide assembler and fence suite (`build/`) |
| `npm run test:scripts` | the schema, `deck` command and docs-coverage suite (`scripts/lib/`) |
| `npm run test:editor:browser` | deck studio driven in Chromium (`deck test --browser` runs it after the rest) |
| `npm run skills` | regenerates the agent skills pack's references from this handbook; `-- --check`, `-- --install DIR [--copy]` (see [the skills pack](#commands-the-agent-skills-pack)) |
| `npm run test:vendor` | Reveal's own QUnit suite; run it after upgrading the vendored Reveal |
| `npm run build` | Reveal's full build: regenerates `vendor/reveal.js/dist/` (core, styles and every plugin) |
| `npm run build:core` | Reveal's core and styles only, without the plugins |
| `npm run build:styles` | Reveal's styles only |
| `npm run build:es5` | `build`, plus an ES5 bundle of Reveal for old browsers |
| `npm run package` | Reveal's own packager: `index.html` plus the built Reveal as `presentation.zip` (`deck build` is the framework's export) |
| `npm run prepack` | runs `build` before `npm pack` |

<a id="commands-the-agent-skills-pack"></a>

### The agent skills pack

`.agents/skills/` holds this handbook split into task-sized [Agent Skills](https://agentskills.io):
each skill is a hand-written `SKILL.md` recipe plus a `references/` folder holding only the
handbook sections that task needs ([index](../.agents/skills/README.md)). Claude Code reads
`.claude/skills/`, a link to the same folder.

```
npm run skills                                 # regenerate the references after editing the handbook
npm run skills -- --check                      # exit 1 if they are stale or a handbook line is in no skill
npm run skills -- --install ~/.codex/skills    # link every skill into another agent's skills folder
npm run skills -- --install DIR --copy         # copy instead of linking
```

Generated references start with a `<!-- Generated from … -->` line: edit the source, never the
file. Which handbook sections go to which skill is `PACK` in `scripts/build-skills.js`; a new
handbook section must be added there, or `npm test` fails.

<a id="commands-continuous-integration"></a>

### Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request:

- **check**, on Node 20.19 (the `devEngines` floor), 22 and 24: `npm ci`, `deck lint`,
  `npm test`, `deck build` and `deck build --single-file`. The Node 22 run keeps `deck-dist/` as an artifact.
- **browser**: installs Chromium with `npx playwright-core install --with-deps chromium`,
  runs the deck studio smoke test (keeping its step screenshots as an artifact), Reveal's own
  QUnit suite (`npm run test:vendor`) and `deck check`, and keeps a `deck pdf` of the deck as
  an artifact.
- **visual**: runs `deck visual` inside `mcr.microsoft.com/playwright:v<pin>-noble` (the
  image `deck visual --docker` uses), keeping `.deck-visual/` as an artifact when it fails.


<a id="configuration"></a>

## Configuration reference

`deck.config.js` at the repo root holds the Reveal settings a deck tunes, plus the framework's
own `theme` and `chrome`. `deck lint` checks it against the schema below.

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
`SCHEMA` or `STRUCTURED` in `scripts/lib/schema.js`, and in the key index below.
`scripts/lib/schema.test.js` fails when a scalar key is neither a Reveal option nor a
framework key; `scripts/lib/docs-coverage.test.js` fails when a key is missing from the index.

<a id="configuration-key-index"></a>

### Key index

| Key | Type | Meaning |
|---|---|---|
| `width` | whole number ≥ 1 | slide coordinate width in px (1920 with height 1080 = 16:9) |
| `height` | whole number ≥ 1 | slide coordinate height in px |
| `margin` | number 0–1 | empty gutter around every slide, as a fraction of the slide size |
| `slideNumber` | `false`, `'c'`, `'c/t'`, `'h.v'`, `'h/v'` | slide number format, or none |
| `transition` | `none`, `fade`, `slide`, `convex`, `concave`, `zoom` | default slide transition |
| `transitionSpeed` | `default`, `fast`, `slow` | transition speed |
| `backgroundTransition` | as `transition` | transition for slide backgrounds |
| `controls` | true / false | show the navigation arrows |
| `progress` | true / false | show the progress bar |
| `center` | true / false | vertically centre slide content |
| `loop` | true / false | loop back to the first slide after the last |
| `hash` | true / false | put `#/<slug>` in the URL and restore position on reload |
| `jumpToSlide` | true / false | type a slide number then Enter to jump to it |
| `theme` | skin name | a `[data-theme]` skin from `src/styles/vars/semantic.css`; leave out for the default |
| `chrome` | object | the persistent logo and footer drawn over every slide |
| `chrome.logo` | object | the logo; leave out for none |
| `chrome.logo.src` | string, required | image path (`/logo.svg` from `public/`), a `data:` URI or an https URL |
| `chrome.logo.alt` | string | accessible text; `""` when decorative |
| `chrome.logo.position` | `top-left`, `top-right`, `top-center`, `bottom-left`, `bottom-right`, `bottom-center` | corner, default `top-right` |
| `chrome.logo.height` | CSS length | rendered height, default `4vh` |
| `chrome.footer` | object | the footer line; leave out for none |
| `chrome.footer.text` | string, required | footer text; simple inline HTML allowed |
| `chrome.footer.position` | as `chrome.logo.position` | corner, default `bottom-left` |
| `chrome.hideOnTitle` | true / false | hide logo and footer on the first slide (default true); one slide opts out with `data-hide-chrome` |


<a id="troubleshooting"></a>

## Troubleshooting

<a id="troubleshooting-lint-messages"></a>

### Lint messages

| `deck lint` says | Fix |
|---|---|
| `unknown class "x" (not in deck.css, Reveal's built-ins, or this file's own scoped <style>)` | Use a real utility class ([utility classes](#authoring-utility-classes)), or define the class in that slide's own scoped `<style>`. A class that only exists in your head silently does nothing. |
| `<deck-x> has no matching components/x/ folder` | The tag is misspelt or the component does not exist. Check the [catalogue](../components/README.md#catalogue); build a new one with `artefact-builder`. |
| `var(--color-…) is a tier-1 primitive; use the tier-2 semantic property instead` | Swap it for the role name (`--primary`, `--muted`, …) from [the style knobs](#themes-the-style-knobs-semantic-custom-properties). |
| `"name" has drifted between deck.css and src/components/shared-styles.js` | Copy the `SHARED-VOCAB` region from `deck.css` into `shared-styles.js`. Never the other way round. |
| `deck.config.js:N — unknown key …` or `…: "x" is not one of …` | Fix the key or value on line N; the message suggests the nearest known key. See the [key index](#configuration-key-index). |
| `deck.config.js does not load: …` | A JavaScript syntax error in `deck.config.js`; the message carries Node's error. |

<a id="troubleshooting-a-slide-does-not-appear"></a>

### A slide does not appear

- The file must sit directly in `slides/` (subfolders are not read) and end in `.md` or `.html`.
  `README.md` is skipped.
- Its position comes from the filename: a file without a leading number sorts after every
  numbered one. Use `deck new slide` to get a valid name.
- An `.html` slide must be exactly one `<section>…</section>` (which may nest sections).
- Two files with the same major number form one vertical stack: the second is reached with the
  down arrow, not the right arrow.

<a id="troubleshooting-images-and-files"></a>

### Images and files

Files in `public/` are served at the site root: `public/logo.svg` is `/logo.svg`, never
`/public/logo.svg`. For a published deck under a subpath, see
[Check and publish](#getting-started-check-and-publish).

<a id="troubleshooting-an-inline-script-misbehaves"></a>

### An inline script misbehaves

In a fully inlined slide (shape 3):

- `document.currentScript` is `null` once Vite bundles the script. Look elements up through the
  slide's own id: `document.querySelector('#<slug> …')`.
- A `getComputedStyle(…).getPropertyValue('--primary')` read can come back empty in development,
  because the framework's CSS is injected by JavaScript. Read custom properties after the `load`
  event.
- The script may not `import` anything. Anything that needs a library becomes a `<deck-*>`
  component.

<a id="troubleshooting-text-looks-the-wrong-size"></a>

### Text looks the wrong size

`--text-root-size` in `deck.css` is a pixel size in the slide's own coordinate space
(`width`/`height` in `deck.config.js`, 1920×1080 by default), which Reveal then scales to the
window. Making the slide space larger makes all text look smaller: raise `--text-root-size` to
match.

<a id="troubleshooting-tests-and-tools"></a>

### Tests and tools

- **`deck test --browser` cannot find Chromium**: set `CHROMIUM_PATH` to a Chromium executable,
  or run `npx playwright-core install chromium` once. `deck doctor` shows what it finds.
- **`npm run deck lint --json` ignores `--json`**: npm swallows flags before `--`. Use
  `npm run deck -- lint --json`.
- **Claude Code on Windows finds no skills**: without symlink support git checks out
  `.claude/skills` as a one-line text file. Turn on Developer Mode, run
  `git config core.symlinks true` and `git checkout -- .claude/skills`; or leave the file
  and run `npm run skills -- --install %USERPROFILE%\.claude\skills`, which links every skill
  into your user skills folder with junctions (no admin rights needed).
- **Merging a new reveal.js release** shows every file as added and deleted: upstream keeps its
  files at its root, this repo under `vendor/reveal.js/`. See
  [repo layout](#conventions-repo-layout) for the resolution procedure, then run `npm run build`
  and `npm test`.
