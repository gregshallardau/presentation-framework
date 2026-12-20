// Several decks in one repo (scripts/lib/deck-dir.js): decks/<name>/ with its own
// slides/ and, optionally, deck.config.js and deck.css.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import slides from '../../build/vite-plugin-slides.js';
import { checkDeckName, deckPaths, listDecks } from './deck-dir.js';

const root = mkdtempSync(join(tmpdir(), 'deck-dir-'));
after(() => rmSync(root, { recursive: true, force: true }));
for (const dir of [
	'slides',
	'decks/sales/slides',
	'decks/plain/slides',
	'decks/Bad Name/slides',
	'decks/empty',
])
	mkdirSync(join(root, dir), { recursive: true });
writeFileSync(join(root, 'decks/sales/deck.css'), '');
writeFileSync(join(root, 'decks/sales/deck.config.js'), 'export default {};');
writeFileSync(join(root, 'slides/000-root.md'), '## Root deck\n');
writeFileSync(join(root, 'decks/sales/slides/000-pitch.md'), '## Sales pitch\n');

describe('deckPaths', () => {
	it('the default deck is the repo root', () => {
		const p = deckPaths(root, '');
		assert.deepEqual(p.rel, {
			dir: '.',
			slides: 'slides',
			config: 'deck.config.js',
			css: 'deck.css',
		});
		assert.equal(p.outDir, 'deck-dist');
		assert.equal(p.baselines, 'visual-baselines');
		assert.equal(p.pdf, 'deck.pdf');
	});
	it("a named deck uses its own config and css when it has them, else the root's", () => {
		assert.deepEqual(deckPaths(root, 'sales').rel, {
			dir: 'decks/sales',
			slides: 'decks/sales/slides',
			config: 'decks/sales/deck.config.js',
			css: 'decks/sales/deck.css',
		});
		const plain = deckPaths(root, 'plain');
		assert.equal(plain.rel.config, 'deck.config.js');
		assert.equal(plain.rel.css, 'deck.css');
		assert.equal(plain.outDir, 'deck-dist/plain');
		assert.equal(plain.baselines, 'visual-baselines/plain');
		assert.equal(plain.pdf, 'plain.pdf');
		assert.equal(plain.abs.slides, join(root, 'decks/plain/slides'));
	});
});

describe('listDecks and checkDeckName', () => {
	it('lists folders under decks/ that have slides/', () => {
		assert.deepEqual(listDecks(root).sort(), ['plain', 'sales']);
	});
	it('accepts a real deck and explains a bad one', () => {
		assert.equal(checkDeckName(root, 'sales'), '');
		assert.match(checkDeckName(root, 'empty'), /expected decks\/empty\/slides\/ \(have: /);
		assert.match(checkDeckName(root, '../x'), /folder name/);
	});
});

describe('the slide assembler follows DECK', () => {
	const assemble = () => {
		const plugin = slides();
		plugin.configResolved({ root });
		return plugin.transformIndexHtml.handler('<div class="slides"><!-- @slides --></div>', {});
	};
	it('stitches slides/ by default and decks/<name>/slides/ under DECK', () => {
		const before = process.env.DECK;
		try {
			delete process.env.DECK;
			assert.match(assemble(), /Root deck/);
			process.env.DECK = 'sales';
			const html = assemble();
			assert.match(html, /Sales pitch/);
			assert.doesNotMatch(html, /Root deck/);
		} finally {
			if (before === undefined) delete process.env.DECK;
			else process.env.DECK = before;
		}
	});
});
