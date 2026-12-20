/**
 * Single module entry for the framework.
 *   styles -> component registry -> Reveal (+ plugins) -> library bootstrapping
 *
 * Loaded from index.html via <script type="module" src="/src/main.js">.
 * Deck-author Reveal knobs (size, transition, slide numbers...) live in the
 * root-level deck.config.js; plugins and bootstrap stay here as machinery.
 */
import '/src/styles/index.css';
import '@/components/registry.js';

import Reveal from 'reveal.js';
import RevealNotes from 'reveal.js/plugin/notes';
import RevealMarkdown from 'reveal.js/plugin/markdown';
import PrintReady from '@/lib/print-ready.js';

import deckConfig from '/deck.config.js';
// Loaded only when a deck needs them, so a deck pays for what it uses:
//   highlight.js  - after initialize(), if any slide has a code block (below)
//   Alpine        - after initialize(), if any slide uses x-data (below); a
//                   component that needs it calls initAlpine() from @/lib/alpine.js
//   GSAP, d3      - imported by the components that use them (@/lib/gsap.js, @/lib/d3.js)

const { chrome, theme, ...revealConfig } = deckConfig;

// deck.config.js `theme` names a [data-theme] skin (src/styles/vars/semantic.css).
// An explicit <html data-theme> in index.html still wins.
if (theme && !document.documentElement.dataset.theme)
	document.documentElement.dataset.theme = theme;

const deck = new Reveal({
	// A slide is one PDF page: content past the frame (a camera slide's world) is
	// cut off, as on screen, rather than spilling onto extra pages.
	pdfMaxPagesPerSlide: 1,
	// deck.config.js is plain data (strings for enums); lint checks it against the schema
	.../** @type {import('reveal.js').RevealConfig} */ (revealConfig),
	plugins: [RevealNotes, RevealMarkdown, PrintReady()],
});

deck.initialize().then(() => {
	if (chrome) mountChrome(chrome);
	// Markdown slides are rendered by now, so their code blocks and x-data are in the DOM.
	// A plugin registered after initialize() is initialised straight away.
	if (document.querySelector('.reveal pre code')) {
		import('reveal.js/plugin/highlight').then((m) => deck.registerPlugin(m.default()));
	}
	if (document.querySelector('.reveal [x-data]')) {
		import('@/lib/alpine.js').then((m) => m.initAlpine());
	}
	// Slide camera (data-camera): loaded only for decks that use it, since it pulls in d3.
	if (document.querySelector('section[data-camera]')) {
		import('@/lib/slide-camera.js').then((m) => {
			window.slideCamera = m.initSlideCamera(deck); // deck studio's camera overlay reads this
		});
	}
});

window.Reveal = deck;

// Dev only: under the GUI editor (vite.config.editor.js) slide changes arrive as
// this event instead of a full reload. Editor previews (?__preview=) are
// refreshed by the editor itself; every other deck page reloads as usual.
if (import.meta.hot) {
	import.meta.hot.on('deck:slides-changed', () => {
		if (!new URLSearchParams(location.search).has('__preview')) location.reload();
	});
}

/**
 * Persistent deck chrome (logo + footer) from deck.config.js `chrome`.
 * Appended to .reveal so it sits over every slide, outside the slide transform.
 */
function mountChrome({ logo, footer, hideOnTitle = true }) {
	const root = document.querySelector('.reveal');

	if (logo?.src) {
		const el = document.createElement('div');
		el.className = 'deck-logo';
		el.dataset.pos = logo.position || 'top-right';
		if (logo.height) el.style.setProperty('--logo-height', logo.height);
		const img = document.createElement('img');
		img.src = logo.src;
		img.alt = logo.alt || '';
		el.append(img);
		root.append(el);
	}

	if (footer?.text) {
		const el = document.createElement('div');
		el.className = 'deck-footer';
		el.dataset.pos = footer.position || 'bottom-left';
		el.innerHTML = footer.text; // deck-author string; may carry simple markup
		root.append(el);
	}

	const sync = () => {
		const cur = deck.getCurrentSlide();
		const hide =
			cur?.hasAttribute('data-hide-chrome') ||
			(hideOnTitle && deck.getIndices().h === 0 && deck.getIndices().v === 0);
		root.classList.toggle('deck-chrome-hidden', !!hide);
	};
	deck.on('slidechanged', sync);
	sync();
}
