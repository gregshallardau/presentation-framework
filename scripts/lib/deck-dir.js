// Where the deck being worked on lives. One repo can hold several decks:
//
//   slides/, deck.config.js, deck.css     the default deck (repo root)
//   decks/<name>/slides/                  another deck; with an optional
//   decks/<name>/deck.config.js           own config and
//   decks/<name>/deck.css                 own look (else the root's are used)
//
// components/, public/ and the framework are shared. The deck is chosen by the
// DECK environment variable, which `deck --deck <name> <command>` sets, so the
// Vite configs, the slide assembler and every command agree on it.
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

export const DECKS_DIR = 'decks';
export const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

/**
 * Paths of the current deck, relative to `root` (posix separators) and absolute:
 * { name, rel: { dir, slides, config, css }, abs: { ... }, outDir, singleDir, baselines, pdf }.
 * `name` is '' for the default deck.
 */
export function deckPaths(root, name = process.env.DECK || '') {
	const dir = name ? `${DECKS_DIR}/${name}` : '';
	const own = (file) => (name && existsSync(resolve(root, dir, file)) ? `${dir}/${file}` : file);
	const rel = {
		dir: dir || '.',
		slides: dir ? `${dir}/slides` : 'slides',
		config: own('deck.config.js'),
		css: own('deck.css'),
	};
	const abs = Object.fromEntries(Object.entries(rel).map(([k, v]) => [k, resolve(root, v)]));
	return {
		name,
		rel,
		abs: /** @type {{ dir: string, slides: string, config: string, css: string }} */ (abs),
		outDir: name ? `deck-dist/${name}` : 'deck-dist',
		singleDir: name ? `deck-single/${name}` : 'deck-single',
		baselines: name ? `visual-baselines/${name}` : 'visual-baselines',
		pdf: name ? `${name}.pdf` : 'deck.pdf',
	};
}

/** Names of the decks under decks/ (each a folder with a slides/ folder). */
export function listDecks(root) {
	const dir = resolve(root, DECKS_DIR);
	if (!existsSync(dir)) return [];
	return readdirSync(dir).filter((n) => NAME_RE.test(n) && existsSync(resolve(dir, n, 'slides')));
}

/** An error message when `name` is not a usable deck, else ''. */
export function checkDeckName(root, name) {
	if (!NAME_RE.test(name)) return `--deck must be a folder name (a-z, 0-9, -), got "${name}"`;
	if (!existsSync(resolve(root, DECKS_DIR, name, 'slides'))) {
		const have = listDecks(root);
		return `no deck "${name}": expected ${DECKS_DIR}/${name}/slides/${have.length ? ` (have: ${have.join(', ')})` : ''}`;
	}
	return '';
}
