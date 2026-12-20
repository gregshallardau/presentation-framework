// build/aliases.js `optimizeDeps`: every npm package the deck imports is
// pre-bundled up front, so the dev server never re-bundles mid-session and
// reloads deck studio's visible preview in place.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { aliases, optimizeDeps } from './aliases.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Source files of deck code: src/, components/ and the vendored Reveal runtime. */
function* sources(dir) {
	for (const name of readdirSync(dir)) {
		const file = join(dir, name);
		if (statSync(file).isDirectory()) {
			if (!['node_modules', 'test', 'dist', 'types'].includes(name)) yield* sources(file);
		} else if (/\.(js|ts)$/.test(name) && !/\.(test|d)\.(js|ts)$|^vite[.-]/.test(name)) yield file;
	}
}

/** Bare package names a file imports at runtime (type-only imports and comments skipped). */
function packagesIn(text) {
	const found = new Set();
	text = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
	const re =
		/(?:^|[\s;])import\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?['"]([^'"./][^'"]*)['"]|import\(\s*['"]([^'"./][^'"]*)['"]\s*\)/g;
	for (const m of text.matchAll(re)) {
		const spec = m[1] ?? m[2];
		if (spec.startsWith('@/')) continue; // the framework's own src/ alias
		const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
		found.add(name);
	}
	return found;
}

describe('optimizeDeps', () => {
	const aliased = (name) =>
		aliases.some(
			(a) =>
				(typeof a.find === 'string' ? a.find === name : a.find.test(name)) &&
				!/^highlight/.test(name)
		);
	const listed = new Set(
		optimizeDeps.include.map((s) =>
			s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0]
		)
	);

	it('pre-bundles every package the deck code imports', () => {
		const missing = new Map();
		for (const dir of ['src', 'components', 'vendor/reveal.js/js', 'vendor/reveal.js/plugin']) {
			for (const file of sources(join(root, dir))) {
				for (const name of packagesIn(readFileSync(file, 'utf8'))) {
					if (
						name.startsWith('node:') ||
						name.startsWith('virtual:') ||
						aliased(name) ||
						listed.has(name)
					)
						continue;
					missing.set(name, file.slice(root.length + 1));
				}
			}
		}
		assert.deepEqual(
			[...missing].map(([n, f]) => `${n} (${f})`),
			[]
		);
	});

	it('lists only packages that resolve', () => {
		for (const spec of optimizeDeps.include)
			assert.doesNotThrow(() => import.meta.resolve(spec), spec);
	});
});
