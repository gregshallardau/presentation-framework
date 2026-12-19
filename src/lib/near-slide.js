/**
 * nearSlide(el) resolves once `el`'s slide is within `distance` horizontal steps
 * of the current slide, so a component that needs a heavy library (Mermaid,
 * Vega) fetches it for the slides about to be shown instead of all at start-up.
 *
 * It resolves at once outside a Reveal deck (a component on its own, a test
 * page), in print and scroll view, and in the overview, where every slide shows.
 *
 *   import { nearSlide } from '@/lib/near-slide.js';
 *   async _draw() { await nearSlide(this); const lib = await import('heavy-lib'); … }
 */
export async function nearSlide(el, distance = 1) {
	// Components connect while the registry loads, before main.js has created the deck.
	await Promise.resolve();
	const deck = window.Reveal;
	const slide = el.closest?.('.reveal .slides section');
	if (!deck?.on || !slide) return;
	const near = () => {
		if (deck.isPrintView()) return true; // before ready: print-ready.js holds start-up for us
		if (!deck.isReady()) return false;
		if (deck.isScrollView?.() || deck.isOverview()) return true;
		const h = deck.getIndices(slide)?.h;
		return h === undefined || Math.abs(h - deck.getIndices().h) <= distance;
	};
	if (near()) return;
	const events = ['ready', 'slidechanged', 'overviewshown'];
	await new Promise((resolve) => {
		const check = () => {
			if (!near()) return;
			for (const e of events) deck.off(e, check);
			resolve();
		};
		for (const e of events) deck.on(e, check);
	});
}
