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
export const aliases = [
	// Matches the exported paths in package.json
	{ find: 'reveal.js/plugin', replacement: '/vendor/reveal.js/plugin' },
	{ find: 'reveal.js', replacement: '/vendor/reveal.js/js' },
	{ find: 'reveal.css', replacement: '/vendor/reveal.js/css/reveal.scss' },
	// Framework source
	{ find: '@', replacement: '/src' },
	{ find: /^highlight\.js$/, replacement: 'highlight.js/lib/common' },
];
