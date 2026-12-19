/**
 * Alpine.js integration - lightweight reactive UI state (toggles, click-to-reveal)
 * and cross-slide shared state.
 *
 * The deck is one continuously-loaded document (Reveal keeps every <section> in the
 * DOM), so `Alpine.store('deck', ...)` gives state that persists across slides -
 * e.g. a poll answer captured on slide 2 and shown again on slide 15.
 */
import Alpine from 'alpinejs';

/**
 * Starts Alpine once (idempotent) and returns it. main.js calls it when a slide
 * uses x-data; a component with Alpine markup in its shadow root calls it too:
 *   import('@/lib/alpine.js').then(({ initAlpine }) => initAlpine().initTree(this.shadowRoot));
 */
export function initAlpine() {
	if (window.Alpine) return window.Alpine;
	window.Alpine = Alpine;

	Alpine.store('deck', {
		// shared reactive state lives here
	});

	Alpine.start();
	return Alpine;
}

export { Alpine };
