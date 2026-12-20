/**
 * Reveal plugin: in print view (?print-pdf), hold Reveal's start-up until every
 * asynchronously drawn component (Mermaid diagrams, Vega charts) has drawn.
 * Reveal sizes each PDF page and counts its fragment steps once, when the print
 * view starts; content that draws later would be clipped or lose its steps.
 * Listed after RevealMarkdown in main.js, so diagrams from Markdown fences count.
 */
export const ASYNC_COMPONENTS = 'deck-mermaid, deck-chart-vega';

const drawn = (el) =>
	!!(el.shadowRoot || el).querySelector('svg, .error') || /error/i.test(el.textContent);

export function allDrawn(root = document) {
	return [...root.querySelectorAll(ASYNC_COMPONENTS)].every(drawn);
}

export default () => ({
	id: 'print-ready',
	init(deck) {
		if (!deck.isPrintView()) return;
		const started = Date.now();
		return new Promise((resolve) => {
			const poll = () =>
				allDrawn() || Date.now() - started > 20000 ? resolve() : setTimeout(poll, 100);
			poll();
		});
	},
});
