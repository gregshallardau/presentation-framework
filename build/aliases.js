/**
 * Module aliases shared by the deck's Vite configs (vite.config.ts for `npm start`,
 * vite.config.deck.js for `deck build`, vite.config.editor.js for deck studio), so
 * the three resolve imports identically.
 *
 * highlight.js: Reveal's highlight plugin imports the full build, which registers
 * every language highlight.js ships (~190, about 1 MB minified). Decks are served
 * the "common" build instead - the ~35 languages most code samples use (JavaScript,
 * TypeScript, Python, HTML/XML, CSS, JSON, Bash, SQL, YAML, Markdown, …); other
 * languages show as plain text (docs/handbook.md#authoring-headings--text). src/main.js
 * also loads the plugin only when a slide has a code block.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deckPaths } from '../scripts/lib/deck-dir.js';

// `deck --deck <name>`: /deck.config.js and /deck.css resolve to that deck's own
// files under decks/<name>/ when it has them (scripts/lib/deck-dir.js).
const deck = deckPaths(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const deckAliases = deck.name
	? [
			{ find: /^\/deck\.config\.js$/, replacement: `/${deck.rel.config}` },
			{ find: /^\/deck\.css$/, replacement: `/${deck.rel.css}` },
		]
	: [];

export const aliases = [
	...deckAliases,
	// Matches the exported paths in package.json
	{ find: 'reveal.js/plugin', replacement: '/vendor/reveal.js/plugin' },
	{ find: 'reveal.js', replacement: '/vendor/reveal.js/js' },
	{ find: 'reveal.css', replacement: '/vendor/reveal.js/css/reveal.scss' },
	// Framework source
	{ find: '@', replacement: '/src' },
	{ find: /^highlight\.js$/, replacement: 'highlight.js/lib/common' },
];

/**
 * Dev-server dependency pre-bundling, shared by `npm start` and deck studio.
 * Vite otherwise finds a lazily imported package (vega-embed, mermaid, d3, ...)
 * only when a slide first loads it, re-bundles, and sends a full reload to every
 * open page: in deck studio that reloads the visible preview in place. Listing
 * them here bundles them all before the first page loads. `entries` keeps the
 * start-up scan to the deck page, away from vendor/reveal.js's own test pages.
 * A package a new component imports belongs in this list too.
 */
export const optimizeDeps = {
	entries: ['index.html'],
	include: [
		'@mermaid-js/layout-elk',
		'alpinejs',
		'd3',
		'fitty',
		'gsap',
		'highlight.js/lib/common',
		'marked',
		'marked-smartypants',
		'mermaid',
		'topojson-client',
		'vega-embed',
	],
};
