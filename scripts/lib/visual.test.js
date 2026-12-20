// `deck visual`'s comparison (scripts/lib/visual.js), on tiny synthetic PNGs.
import assert from 'node:assert/strict';
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	writeFileSync,
	mkdirSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, describe, it } from 'node:test';
import { PNG } from 'pngjs';
import { BASELINE_DIR, OUTPUT_DIR, comparePng, compareShots, shotName } from './visual.js';

/** A w x h white PNG with `dark` pixels (from the top-left, row by row) painted black. */
function png(w, h, dark = 0) {
	const img = new PNG({ width: w, height: h });
	img.data.fill(255);
	for (let i = 0; i < dark; i++) img.data.fill(0, i * 4, i * 4 + 3);
	return PNG.sync.write(img);
}

const dirs = [];
function project(baselines = {}) {
	const dir = mkdtempSync(join(tmpdir(), 'deck-visual-'));
	dirs.push(dir);
	if (Object.keys(baselines).length) mkdirSync(join(dir, BASELINE_DIR));
	for (const [name, buf] of Object.entries(baselines))
		writeFileSync(join(dir, BASELINE_DIR, name), buf);
	return dir;
}
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('shotName', () => {
	it('uses the slide id, else its indices', () => {
		assert.equal(shotName({ id: 'rent-trend', h: 3, v: 0 }), 'rent-trend.png');
		assert.equal(shotName({ id: '', h: 1, v: 2 }), 'slide-1-2.png');
		assert.equal(shotName({ id: 'a b/c', h: 0, v: 0 }), 'a-b-c.png');
	});
});

describe('comparePng', () => {
	it('counts differing pixels as a percentage', () => {
		const r = comparePng(png(10, 10), png(10, 10, 5));
		assert.equal(r.diffPixels, 5);
		assert.equal(r.ratio, 5);
		assert.ok(Buffer.isBuffer(r.diff));
	});
	it('reports a size change instead of comparing', () => {
		assert.deepEqual(comparePng(png(10, 10), png(10, 12)), {
			sizeMismatch: true,
			expected: '10x10',
			actual: '10x12',
		});
	});
});

describe('compareShots', () => {
	it('passes identical shots and fails ones past the tolerance, keeping actual + diff images', () => {
		const dir = project({ 'a.png': png(10, 10), 'b.png': png(10, 10) });
		const r = compareShots(
			dir,
			[
				{ name: 'a.png', png: png(10, 10) },
				{ name: 'b.png', png: png(10, 10, 3) },
			],
			{ tolerance: 1 }
		);
		assert.equal(r.compared, 2);
		assert.deepEqual(
			r.failures.map((f) => f.name),
			['b.png']
		);
		assert.match(r.failures[0].message, /3\.00% of pixels differ/);
		assert.deepEqual(readdirSync(join(dir, OUTPUT_DIR)).sort(), ['b.actual.png', 'b.diff.png']);
	});
	it('allows differences within the tolerance', () => {
		const dir = project({ 'a.png': png(10, 10) });
		assert.equal(
			compareShots(dir, [{ name: 'a.png', png: png(10, 10, 3) }], { tolerance: 5 }).failures.length,
			0
		);
	});
	it('fails a missing baseline and a stale one', () => {
		const dir = project({ 'gone.png': png(4, 4) });
		const r = compareShots(dir, [{ name: 'new.png', png: png(4, 4) }]);
		assert.deepEqual(r.failures.map((f) => f.name).sort(), ['gone.png', 'new.png']);
	});
	it('--update writes changed and new baselines, keeps unchanged ones, and removes stale ones', () => {
		const dir = project({
			'same.png': png(10, 10),
			'changed.png': png(10, 10),
			'gone.png': png(10, 10),
		});
		const r = compareShots(
			dir,
			[
				{ name: 'same.png', png: png(10, 10) },
				{ name: 'changed.png', png: png(10, 10, 20) },
				{ name: 'new.png', png: png(10, 10) },
			],
			{ update: true }
		);
		assert.equal(r.updated, 2);
		assert.equal(r.removed, 1);
		assert.deepEqual(readdirSync(join(dir, BASELINE_DIR)).sort(), [
			'changed.png',
			'new.png',
			'same.png',
		]);
		assert.equal(
			compareShots(dir, [
				{ name: 'changed.png', png: png(10, 10, 20) },
				{ name: 'new.png', png: png(10, 10) },
				{ name: 'same.png', png: png(10, 10) },
			]).failures.length,
			0
		);
		assert.ok(!existsSync(join(dir, OUTPUT_DIR)));
	});
});

describe('the pinned screenshot environment', () => {
	it("CI's visual job runs in the Playwright image that matches the playwright-core pin", () => {
		const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
		const pin = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).devDependencies[
			'playwright-core'
		];
		assert.match(
			pin,
			/^\d+\.\d+\.\d+$/,
			'playwright-core must be pinned to an exact version (the baselines depend on its browser build)'
		);
		const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
		assert.match(
			ci,
			new RegExp(`container: mcr\\.microsoft\\.com/playwright:v${pin.replaceAll('.', '\\.')}-noble`)
		);
	});
});
