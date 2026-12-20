// The deck in a real browser, for `deck pdf` and `deck check`: a Vite dev server
// (vite.config.deck.js, in-process) plus the playwright-core Chromium that the
// smoke test uses (CHROMIUM_PATH, or `npx playwright-core install chromium`).
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { SLIDE_RE, parseSlideFilename } from './slide-files.js';
import { deckPaths } from './deck-dir.js';

/** Components that draw asynchronously (the list lives with the print-ready plugin). */
export { ASYNC_COMPONENTS } from '../../src/lib/print-ready.js';
import { ASYNC_COMPONENTS } from '../../src/lib/print-ready.js';

/**
 * Starts the deck, opens it at `path` in Chromium, calls fn({ page, url }) and
 * tears everything down. Returns fn's result.
 */
export async function withDeck(root, path, fn, { viewport = { width: 1600, height: 900 } } = {}) {
	const [{ createServer }, { chromium }] = await Promise.all([
		import('vite'),
		import('playwright-core'),
	]);
	const server = await createServer({
		root,
		configFile: resolve(root, 'vite.config.deck.js'),
		logLevel: 'error',
		server: { port: 0, host: '127.0.0.1' },
	});
	let browser;
	try {
		await server.listen();
		const base = server.resolvedUrls.local[0];
		browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
		const page = await browser.newPage({ viewport });
		const errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.goto(new URL(path, base).href);
		await page.waitForFunction(() => window.Reveal?.isReady?.(), null, { timeout: 30000 });
		return await fn({ page, errors });
	} finally {
		await browser?.close();
		await server.close();
	}
}

/** Waits until every async component inside `scope` (a selector) has drawn its SVG or an error. */
export function waitForDrawn(page, scope = '.reveal', timeout = 30000) {
	return page.waitForFunction(
		([scopeSel, sel]) =>
			[...document.querySelectorAll(`${scopeSel} :is(${sel})`)].every(
				(el) => (el.shadowRoot || el).querySelector('svg, .error') || /error/i.test(el.textContent)
			),
		[scope, ASYNC_COMPONENTS],
		{ timeout, polling: 200 }
	);
}

/** Slide id -> source file name, from the slides/ folder (ids default to the filename slug). */
export function slideFiles(root) {
	const map = new Map();
	for (const file of readdirSync(deckPaths(root).abs.slides).filter((f) => SLIDE_RE.test(f))) {
		const parsed = parseSlideFilename(file);
		if (parsed?.slug && !map.has(parsed.slug)) map.set(parsed.slug, file);
	}
	return map;
}

/**
 * In-page: layout and accessibility problems of the current slide `section`.
 * Runs inside the browser (passed to page.evaluate), so it may not close over anything.
 */
export function inspectSlide() {
	const deck = window.Reveal;
	const slide = deck.getCurrentSlide();
	const { width, height } = deck.getConfig();
	const problems = [];
	const tol = 2;
	// Reveal centres a slide inside width x height; content past the frame is clipped
	// on screen. Measured from where elements actually end (margins running into the
	// gutter are fine), in slide pixels.
	// A camera slide (data-camera) is a world larger than the frame by design.
	const camera = slide.hasAttribute('data-camera');
	const box = slide.getBoundingClientRect();
	const scale = deck.getScale();
	let bottom = 0;
	for (const el of camera ? [] : slide.querySelectorAll('*')) {
		if (el.closest('aside.notes, svg *')) continue;
		const r = el.getBoundingClientRect();
		if (r.width && r.height) bottom = Math.max(bottom, (r.bottom - box.top) / scale);
	}
	if (bottom > height + tol)
		problems.push(
			`content runs ${Math.round(bottom - height)}px below the ${height}px slide - split it or trim it`
		);
	for (const el of camera
		? []
		: slide.querySelectorAll(
				'img, svg, video, iframe, table, pre, [class*="r-stretch"], :not(svg *, aside *):is(p, h1, h2, h3, ul, ol, div)'
			)) {
		if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
		const r = el.getBoundingClientRect();
		if (!r.width || !r.height) continue;
		const over = Math.max(r.right - box.right, box.left - r.left) / scale;
		if (over > tol) {
			problems.push(
				`a <${el.tagName.toLowerCase()}> runs ${Math.round(over)}px past the ${width}px slide's side`
			);
			break;
		}
	}
	for (const img of slide.querySelectorAll('img:not([alt])'))
		problems.push(`<img src="${img.getAttribute('src')}"> has no alt text (alt="" if decorative)`);
	for (const a of slide.querySelectorAll('a[href]'))
		if (
			!a.textContent.trim() &&
			!a.getAttribute('aria-label') &&
			!a.querySelector('img[alt]:not([alt=""])')
		)
			problems.push(`a link to ${a.getAttribute('href')} has no text or aria-label`);
	for (const el of slide.querySelectorAll(
		'deck-mermaid:not([label]), deck-chart-vega:not([label])'
	))
		problems.push(
			`<${el.tagName.toLowerCase()}> has no label attribute (what screen readers announce)`
		);
	return problems;
}
