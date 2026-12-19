// deck.config.js schema (scripts/lib/schema.js) and the `deck` CLI (scripts/deck.js).
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
	SCHEMA,
	STRUCTURED,
	checkValue,
	lintConfig,
	revealOptionNames,
	suggest,
	themeNames,
	validateConfig,
} from './schema.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CONFIG = readFileSync(resolve(ROOT, 'deck.config.js'), 'utf8');
const revealOptions = await revealOptionNames(ROOT);
const themes = await themeNames(ROOT);
const check = (values, text) => validateConfig(values, { revealOptions, themes, text });

describe('schema sources', () => {
	it("reads Reveal's own option names from the vendored config.ts", () => {
		for (const key of ['width', 'controls', 'autoSlide', 'pdfMaxPagesPerSlide', 'plugins'])
			assert.ok(revealOptions.has(key), key);
		assert.ok(revealOptions.size > 60, `only ${revealOptions.size} options found`);
		assert.ok(!revealOptions.has('inline'), 'nested KatexConfig keys must not leak in');
	});

	it('reads skin names from semantic.css, ignoring examples in comments', async () => {
		assert.ok(themes.has('dark'));
		const css = '/* add [data-theme="name"] blocks */\n[data-theme="brand"] { --bg: red; }';
		assert.deepEqual([...(await themeNames(ROOT, css))], ['brand']);
	});

	it('every scalar SCHEMA key is a Reveal option or a framework key', () => {
		for (const key of Object.keys(SCHEMA))
			assert.ok(revealOptions.has(key) || key === 'theme', `${key} is neither`);
		for (const key of Object.keys(STRUCTURED)) assert.ok(!revealOptions.has(key), key);
	});
});

describe('checkValue', () => {
	it('checks numbers, ranges and integers', () => {
		assert.equal(checkValue(SCHEMA.width, 1280), null);
		assert.match(checkValue(SCHEMA.width, 1.5), /whole number/);
		assert.match(checkValue(SCHEMA.width, '1280'), /not a number/);
		assert.match(checkValue(SCHEMA.margin, 2), /above the maximum 1/);
	});

	it('checks enums, booleans and skins', () => {
		assert.equal(checkValue(SCHEMA.slideNumber, false), null);
		assert.match(checkValue(SCHEMA.transition, 'spin'), /not one of/);
		assert.match(checkValue(SCHEMA.hash, 'yes'), /true or false/);
		assert.equal(checkValue(SCHEMA.theme, 'dark', { themes }), null);
		assert.match(checkValue(SCHEMA.theme, 'neon', { themes }), /no \[data-theme="neon"\]/);
	});
});

describe('validateConfig', () => {
	it('passes the shipped deck.config.js', async () => {
		const { issues } = await lintConfig(ROOT);
		assert.deepEqual(issues, []);
	});

	it('accepts Reveal options the schema does not type', () => {
		assert.deepEqual(check({ autoSlide: 5000, keyboard: { 13: 'next' } }), []);
	});

	it('flags a misspelt key with a suggestion and its line', () => {
		const text = 'export default {\n\twidth: 1920,\n\ttransistion: "fade",\n};\n';
		const [issue, ...rest] = check({ width: 1920, transistion: 'fade' }, text);
		assert.equal(rest.length, 0);
		assert.equal(issue.line, 3);
		assert.match(issue.message, /unknown key transistion - did you mean transition\?/);
	});

	it('points a repeated key at its last line, the one JavaScript keeps', () => {
		const text = 'export default {\n\tmargin: 0.06,\n\tmargin: 3,\n};\n';
		const [issue] = check({ margin: 3 }, text);
		assert.equal(issue.line, 3);
	});

	it('flags a key nothing resembles', () => {
		const [issue] = check({ wibble: 1 });
		assert.match(issue.message, /not a framework key or a Reveal option/);
	});

	it('checks the chrome block field by field', () => {
		const messages = check({
			chrome: {
				logo: { alt: 'Acme', position: 'middle' },
				footer: { text: 'x' },
				hideOnTitel: true,
			},
		}).map((i) => i.message);
		assert.deepEqual(messages.sort(), [
			'chrome.logo.position: "middle" is not one of "top-left", "top-right", "top-center", "bottom-left", "bottom-right", "bottom-center"',
			'chrome.logo.src is required',
			'unknown key chrome.hideOnTitel - did you mean chrome.hideOnTitle?',
		]);
	});

	it('rejects a config that is not an object', () => {
		assert.match(check(null)[0].message, /must `export default/);
	});
});

describe('lintConfig on unsaved text', () => {
	it('evaluates the given text, not the file', async () => {
		const text = CONFIG.replace("transition: 'slide'", "transition: 'spin'");
		const { issues } = await lintConfig(ROOT, { text });
		assert.equal(issues.length, 1);
		assert.match(issues[0].message, /^transition: "spin" is not one of/);
		assert.equal(issues[0].line, CONFIG.split('\n').findIndex((l) => /^\ttransition:/.test(l)) + 1);
	});

	it('reports a syntax error as one issue', async () => {
		const { issues } = await lintConfig(ROOT, { text: 'export default {' });
		assert.match(issues[0].message, /does not load/);
	});
});

describe('suggest', () => {
	it('only suggests close names', () => {
		assert.equal(suggest('slideNumbers', ['slideNumber', 'hash']), 'slideNumber');
		assert.equal(suggest('zzzzzz', ['slideNumber', 'hash']), null);
	});
});

describe('deck CLI', () => {
	const deck = (...args) =>
		spawnSync(process.execPath, ['scripts/deck.js', ...args], { cwd: ROOT, encoding: 'utf8' });

	it('lints the repo cleanly, as JSON too', () => {
		const out = JSON.parse(
			execFileSync(process.execPath, ['scripts/deck.js', 'lint', '--json'], {
				cwd: ROOT,
				encoding: 'utf8',
			})
		);
		assert.deepEqual(out, { ok: true, problems: [] });
	});

	it('prints help and rejects unknown commands', () => {
		assert.match(deck('help').stdout, /Commands:/);
		const bad = deck('frobnicate');
		assert.equal(bad.status, 2);
		assert.match(bad.stderr, /Unknown command "frobnicate"/);
	});

	it('shows scaffolder usage for `new <kind> --help`', () => {
		const out = deck('new', 'slide', '--help');
		assert.equal(out.status, 0);
		assert.match(out.stdout, /deck new slide --title "Text" --after <slug>/);
		assert.equal(deck('new', 'widget').status, 2);
	});

	it('passes scaffolder options through', () => {
		const out = deck('new', 'slide', '--title', 'Dry run', '--end', '--dry-run');
		assert.equal(out.status, 0, out.stderr);
		assert.match(out.stdout, /dry-run/i);
	});
});
