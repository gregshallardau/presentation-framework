// The deck.config.js schema, shared by `deck lint` (scripts/deck.js), deck
// studio's Deck form and autocomplete (editor/server/config.js) and its
// Problems panel (editor/server/lint.js) - the counterpart of md-doc's
// config_schema.py. A new framework-level deck.config.js key goes here, once.
//
// Three kinds of key are accepted:
//   SCHEMA       scalar keys with a checked type; the editor can set them
//   STRUCTURED   framework keys with nested values (`chrome`), checked here
//   Reveal keys  any other option Reveal itself reads, read from the vendored
//                RevealConfig interface (vendor/reveal.js/js/config.ts) so the
//                list follows a Reveal upgrade; passed through unchecked
// Anything else is an error, with a "did you mean" when a known key is close.

import { deckPaths } from './deck-dir.js';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const TRANSITIONS = ['none', 'fade', 'slide', 'convex', 'concave', 'zoom'];
const POSITIONS = [
	'top-left',
	'top-right',
	'top-center',
	'bottom-left',
	'bottom-right',
	'bottom-center',
];

export const CONFIG_FILE = 'deck.config.js';

export const SCHEMA = {
	width: {
		type: 'int',
		min: 1,
		doc: 'Slide coordinate width in px (1920 = 16:9 with height 1080).',
	},
	height: { type: 'int', min: 1, doc: 'Slide coordinate height in px.' },
	margin: {
		type: 'number',
		min: 0,
		max: 1,
		doc: 'Empty gutter around every slide, as a fraction of the slide size.',
	},
	slideNumber: {
		type: 'enum',
		values: [false, 'c', 'c/t', 'h.v', 'h/v'],
		doc: 'Slide number format, or false for none.',
	},
	transition: { type: 'enum', values: TRANSITIONS, doc: 'Default slide transition.' },
	transitionSpeed: { type: 'enum', values: ['default', 'fast', 'slow'], doc: 'Transition speed.' },
	backgroundTransition: {
		type: 'enum',
		values: TRANSITIONS,
		doc: 'Transition for slide backgrounds.',
	},
	controls: { type: 'bool', doc: 'Show the navigation arrows.' },
	progress: { type: 'bool', doc: 'Show the progress bar.' },
	center: { type: 'bool', doc: 'Vertically centre slide content.' },
	loop: { type: 'bool', doc: 'Loop back to the first slide after the last.' },
	hash: { type: 'bool', doc: 'Put #/<slug> in the URL and restore position on reload.' },
	jumpToSlide: { type: 'bool', doc: 'Type a slide number then Enter to jump to it.' },
	theme: {
		type: 'theme',
		doc: 'A [data-theme] skin from src/styles/vars/semantic.css; empty for the default.',
	},
};

/** Framework keys whose value is an object; checked field by field. */
export const STRUCTURED = {
	chrome: {
		doc: 'Persistent logo and footer drawn over every slide (see deck.config.js).',
		fields: {
			logo: {
				type: 'object',
				fields: {
					src: { type: 'string', required: true },
					alt: { type: 'string' },
					position: { type: 'enum', values: POSITIONS },
					height: { type: 'string' },
				},
			},
			footer: {
				type: 'object',
				fields: {
					text: { type: 'string', required: true },
					position: { type: 'enum', values: POSITIONS },
				},
			},
			hideOnTitle: { type: 'bool' },
		},
	},
};

/**
 * Checks one value against a spec. Returns an error message, or null when the
 * value is valid. `themes` (a Set) is needed only for type 'theme'.
 */
export function checkValue(spec, value, { themes } = /** @type {{ themes?: Set<string> }} */ ({})) {
	const show = JSON.stringify(value);
	switch (spec.type) {
		case 'int':
		case 'number': {
			if (typeof value !== 'number' || !Number.isFinite(value)) return `${show} is not a number`;
			if (spec.type === 'int' && !Number.isInteger(value)) return `${show} is not a whole number`;
			if (spec.min != null && value < spec.min) return `${show} is below the minimum ${spec.min}`;
			if (spec.max != null && value > spec.max) return `${show} is above the maximum ${spec.max}`;
			return null;
		}
		case 'bool':
			return typeof value === 'boolean' ? null : `${show} is not true or false`;
		case 'string':
			return typeof value === 'string' ? null : `${show} is not a string`;
		case 'enum':
			return spec.values.includes(value)
				? null
				: `${show} is not one of ${spec.values.map((v) => JSON.stringify(v)).join(', ')}`;
		case 'theme':
			if (value == null || value === '') return null;
			if (typeof value !== 'string' || !/^[\w-]+$/.test(value)) return `${show} is not a skin name`;
			if (themes && !themes.has(value))
				return `no [data-theme="${value}"] skin in src/styles/vars/semantic.css${
					themes.size ? ` (have: ${[...themes].join(', ')})` : ''
				}`;
			return null;
		case 'object': {
			if (value === null || typeof value !== 'object' || Array.isArray(value))
				return `${show} is not an object`;
			return null;
		}
	}
	return `unknown schema type ${spec.type}`;
}

/** Top-level option names of Reveal's own RevealConfig interface. */
export async function revealOptionNames(root) {
	const text = await readFile(resolve(root, 'vendor/reveal.js/js/config.ts'), 'utf8');
	const start = text.indexOf('interface RevealConfig {');
	if (start < 0) return new Set();
	const body = text.slice(start, text.indexOf('\n}', start));
	return new Set([...body.matchAll(/^\t(\w+)\??\s*:/gm)].map((m) => m[1]));
}

/** Skin names declared as [data-theme="..."] in semantic.css. */
export async function themeNames(root, text) {
	const source = text ?? (await readFile(resolve(root, 'src/styles/vars/semantic.css'), 'utf8'));
	const css = source.replace(/\/\*[\s\S]*?\*\//g, ''); // examples in comments are not skins
	return new Set([...css.matchAll(/\[data-theme=["']?([\w-]+)["']?\]/g)].map((m) => m[1]));
}

function distance(a, b) {
	a = a.toLowerCase();
	b = b.toLowerCase();
	const row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		let prev = row[0];
		row[0] = i;
		for (let j = 1; j <= b.length; j++) {
			const next = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
			prev = row[j];
			row[j] = next;
		}
	}
	return row[b.length];
}

/** The closest known name, if it is close enough to be a likely typo. */
export function suggest(name, known) {
	let best = null;
	let score = Infinity;
	for (const candidate of known) {
		const d = distance(name, candidate);
		if (d < score) [best, score] = [candidate, d];
	}
	return best && score <= Math.max(2, Math.floor(name.length / 3)) ? best : null;
}

/**
 * 1-based line of `key:` in the config text, for reporting; 1 when not found.
 * The last occurrence, since a repeated key in an object literal keeps its last value.
 */
function lineOf(text, key) {
	if (!text) return 1;
	const re = new RegExp(`^[ \\t]*['"]?${key}['"]?[ \\t]*:`, 'gm');
	const matches = [...text.matchAll(re)];
	const m = matches.at(-1);
	return m ? text.slice(0, m.index).split('\n').length : 1;
}

function checkFields(fields, value, where, text, issues) {
	for (const [name, spec] of Object.entries(fields)) {
		if (spec.required && value[name] == null)
			issues.push({
				key: where,
				line: lineOf(text, name),
				message: `${where}.${name} is required`,
			});
	}
	for (const [name, item] of Object.entries(value)) {
		const spec = fields[name];
		const path = `${where}.${name}`;
		if (!spec) {
			const hint = suggest(name, Object.keys(fields));
			issues.push({
				key: path,
				line: lineOf(text, name),
				message: `unknown key ${path}${hint ? ` - did you mean ${where}.${hint}?` : ''}`,
			});
			continue;
		}
		if (item == null) continue;
		const error = checkValue(spec, item);
		if (error) issues.push({ key: path, line: lineOf(text, name), message: `${path}: ${error}` });
		else if (spec.type === 'object') checkFields(spec.fields, item, path, text, issues);
	}
}

/**
 * Validates a loaded deck.config.js object. Returns
 * [{ key, line, message, severity }]. `text` (the file's source) is used only
 * to point each finding at a line.
 */
export function validateConfig(
	values,
	{
		revealOptions = new Set(),
		themes,
		text,
	} = /** @type {{ revealOptions?: Set<string>, themes?: Set<string>, text?: string }} */ ({})
) {
	const issues = [];
	if (values === null || typeof values !== 'object' || Array.isArray(values)) {
		return [
			{
				key: '',
				line: 1,
				message: `${CONFIG_FILE} must \`export default { ... }\` an object`,
				severity: 'error',
			},
		];
	}
	const known = [...Object.keys(SCHEMA), ...Object.keys(STRUCTURED), ...revealOptions];
	for (const [key, value] of Object.entries(values)) {
		const line = lineOf(text, key);
		if (SCHEMA[key]) {
			if (value === undefined) continue;
			const error = checkValue(SCHEMA[key], value, { themes });
			if (error) issues.push({ key, line, message: `${key}: ${error}` });
		} else if (STRUCTURED[key]) {
			if (value == null) continue;
			const error = checkValue({ type: 'object' }, value);
			if (error) issues.push({ key, line, message: `${key}: ${error}` });
			else checkFields(STRUCTURED[key].fields, value, key, text, issues);
		} else if (!revealOptions.has(key)) {
			const hint = suggest(key, known);
			issues.push({
				key,
				line,
				message: `unknown key ${key}${
					hint ? ` - did you mean ${hint}?` : ' - not a framework key or a Reveal option'
				}`,
			});
		}
	}
	return issues.map((issue) => ({ severity: 'error', ...issue }));
}

/**
 * Loads and validates the deck's deck.config.js. Pass `text` to check unsaved
 * source (deck studio's buffers) instead of the file on disk. Returns
 * { issues, values } - a file that fails to load is one issue.
 */
export async function lintConfig(root, { text } = /** @type {{ text?: string }} */ ({})) {
	const file = deckPaths(root).abs.config;
	let source = text;
	try {
		source ??= await readFile(file, 'utf8');
	} catch {
		return {
			values: null,
			issues: [{ key: '', line: 1, message: `${CONFIG_FILE} is missing`, severity: 'error' }],
		};
	}
	let values;
	try {
		// A data: URL evaluates exactly this text (saved or not) and sidesteps
		// Node's module cache; a config with relative imports needs the file.
		const url = /^\s*import\s/m.test(source)
			? `${pathToFileURL(file).href}?v=${Date.now()}`
			: `data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`;
		values = (await import(url)).default;
	} catch (error) {
		return {
			values: null,
			issues: [
				{
					key: '',
					line: 1,
					message: `${CONFIG_FILE} does not load: ${error.message}`,
					severity: 'error',
				},
			],
		};
	}
	const [revealOptions, themes] = await Promise.all([revealOptionNames(root), themeNames(root)]);
	return { values, issues: validateConfig(values, { revealOptions, themes, text: source }) };
}
