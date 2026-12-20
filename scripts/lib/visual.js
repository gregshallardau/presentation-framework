// Screenshot comparison for `deck visual`: each slide rendered fully built is
// compared with a committed baseline PNG in visual-baselines/. Kept free of the
// browser so the comparison is unit-tested (visual.test.js).
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

export const BASELINE_DIR = 'visual-baselines';
export const OUTPUT_DIR = '.deck-visual';
/** Default share of pixels allowed to differ, in percent (anti-aliasing and font hinting noise). */
export const DEFAULT_TOLERANCE = 0.01;
/** Per-pixel colour distance pixelmatch treats as equal (0-1). */
const PIXEL_THRESHOLD = 0.1;

/** A screenshot's file name: the slide id, or h-v when the slide has none. */
export function shotName({ id, h, v }) {
	const name = (id || `slide-${h}-${v}`).replace(/[^\w.-]+/g, '-');
	return `${name}.png`;
}

/**
 * Compares two PNG buffers. Returns { diffPixels, total, ratio (percent), diff (PNG buffer) },
 * or { sizeMismatch: true, ... } when the dimensions differ.
 */
export function comparePng(baselineBuf, actualBuf) {
	const a = PNG.sync.read(baselineBuf);
	const b = PNG.sync.read(actualBuf);
	if (a.width !== b.width || a.height !== b.height)
		return {
			sizeMismatch: true,
			expected: `${a.width}x${a.height}`,
			actual: `${b.width}x${b.height}`,
		};
	const diff = new PNG({ width: a.width, height: a.height });
	const diffPixels = pixelmatch(a.data, b.data, diff.data, a.width, a.height, {
		threshold: PIXEL_THRESHOLD,
	});
	const total = a.width * a.height;
	return { diffPixels, total, ratio: (diffPixels / total) * 100, diff: PNG.sync.write(diff) };
}

/**
 * Compares shots ([{ name, png }]) with the baselines in `dir`/`baselineDir` (default visual-baselines).
 * With update, writes the shots as the new baselines and removes stale ones.
 * Returns { failures: [{ name, message }], updated, removed, compared }.
 */
export function compareShots(
	dir,
	shots,
	{ update = false, tolerance = DEFAULT_TOLERANCE, baselineDir = BASELINE_DIR } = {}
) {
	const baselines = resolve(dir, baselineDir);
	const out = resolve(dir, OUTPUT_DIR);
	const names = new Set(shots.map((s) => s.name));
	const existing = existsSync(baselines)
		? readdirSync(baselines).filter((f) => f.endsWith('.png'))
		: [];
	const stale = existing.filter((f) => !names.has(f));
	const result = { failures: [], updated: 0, removed: 0, compared: 0 };

	if (update) {
		mkdirSync(baselines, { recursive: true });
		for (const { name, png } of shots) {
			const file = resolve(baselines, name);
			// Rewrite only what changed beyond the tolerance, so --update leaves untouched slides' PNGs alone.
			if (existsSync(file)) {
				const cmp = comparePng(readFileSync(file), png);
				if (!cmp.sizeMismatch && cmp.ratio <= tolerance) continue;
			}
			writeFileSync(file, png);
			result.updated++;
		}
		for (const f of stale) rmSync(resolve(baselines, f));
		result.removed = stale.length;
		return result;
	}

	rmSync(out, { recursive: true, force: true });
	const keep = (name, png, diff) => {
		mkdirSync(out, { recursive: true });
		writeFileSync(resolve(out, name.replace(/\.png$/, '.actual.png')), png);
		if (diff) writeFileSync(resolve(out, name.replace(/\.png$/, '.diff.png')), diff);
	};
	for (const { name, png } of shots) {
		const file = resolve(baselines, name);
		if (!existsSync(file)) {
			keep(name, png);
			result.failures.push({ name, message: 'no baseline (run `deck visual --update`)' });
			continue;
		}
		result.compared++;
		const cmp = comparePng(readFileSync(file), png);
		if (cmp.sizeMismatch) {
			keep(name, png);
			result.failures.push({ name, message: `size changed: ${cmp.expected} -> ${cmp.actual}` });
		} else if (cmp.ratio > tolerance) {
			keep(name, png, cmp.diff);
			result.failures.push({
				name,
				message: `${cmp.ratio.toFixed(2)}% of pixels differ (tolerance ${tolerance}%)`,
			});
		}
	}
	for (const f of stale)
		result.failures.push({
			name: f,
			message: 'baseline for a slide that no longer exists (run `deck visual --update`)',
		});
	return result;
}
