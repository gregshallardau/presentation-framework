// `deck theme import`: turns an md-doc-pipeline theme CSS (_theme.css /
// _pdf-theme.css) into a deck skin, so a brand is defined once, in md-doc, and
// both tools render it. The colours are read with the rules md-doc's own diagram
// theming uses (md_doc/mermaid.py extract_theme_from_css): explicit
// --mddoc-diagram-* properties win; otherwise the cover title / h1 / th give the
// primary, h2 / a / .cover-label the accent, body the text and font, h3 / em the
// muted colour, body / @page the background. The last declaration in the merged
// CSS (after @imports) wins, as in the cascade.
//
// Output follows the deck's tier contract (docs/handbook.md#themes): raw values
// as primitives in primitives.css, and a [data-theme] block in semantic.css that
// only points at primitives. Both are fenced by marker comments, so importing
// the same name again replaces them.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const NAMED = {
	black: '#000000',
	white: '#ffffff',
	red: '#ff0000',
	green: '#008000',
	blue: '#0000ff',
	navy: '#000080',
	teal: '#008080',
	gray: '#808080',
	grey: '#808080',
	silver: '#c0c0c0',
	maroon: '#800000',
	purple: '#800080',
	olive: '#808000',
	orange: '#ffa500',
	darkblue: '#00008b',
	darkgreen: '#006400',
	darkred: '#8b0000',
	dimgray: '#696969',
	dimgrey: '#696969',
	darkgray: '#a9a9a9',
	darkgrey: '#a9a9a9',
	slategray: '#708090',
	slategrey: '#708090',
	midnightblue: '#191970',
	steelblue: '#4682b4',
	royalblue: '#4169e1',
	crimson: '#dc143c',
	firebrick: '#b22222',
	ivory: '#fffff0',
	whitesmoke: '#f5f5f5',
	gainsboro: '#dcdcdc',
	lightgray: '#d3d3d3',
	lightgrey: '#d3d3d3',
	indigo: '#4b0082',
};

/** Reads `file` with its local @imports inlined in place (remote and missing ones are skipped). */
export function loadCssWithImports(file, seen = new Set()) {
	const path = resolve(file);
	if (seen.has(path) || !existsSync(path)) return '';
	seen.add(path);
	const css = readFileSync(path, 'utf8');
	return css.replace(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/g, (_, target) =>
		/^[a-z]+:/i.test(target) ? '' : loadCssWithImports(resolve(dirname(path), target), seen)
	);
}

/** Every custom property declared anywhere in the CSS (the last declaration wins). */
function cssVariables(css) {
	const vars = {};
	for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+)/g)) vars[m[1]] = m[2].trim();
	return vars;
}

function resolveVars(value, vars, depth = 0) {
	if (depth > 10) return value;
	return value.replace(
		/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g,
		(_, name, fallback) => resolveVars(vars[name] ?? fallback ?? '', vars, depth + 1)
	);
}

const hex2 = (n) =>
	Math.round(Math.max(0, Math.min(255, n)))
		.toString(16)
		.padStart(2, '0');

function hslToRgb(h, s, l) {
	s /= 100;
	l /= 100;
	const k = (n) => (n + h / 30) % 12;
	const a = s * Math.min(l, 1 - l);
	const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
	return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** A CSS colour (hex, rgb(), hsl(), a common name, var()) as #rrggbb, or null. */
export function toHex(raw, vars = {}) {
	if (!raw) return null;
	const value = resolveVars(String(raw), vars)
		.trim()
		.replace(/\s*!important$/, '')
		.toLowerCase();
	let m = value.match(/^#([0-9a-f]{3,8})$/);
	if (m) {
		let h = m[1];
		if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map((c) => c + c).join('');
		return h.length >= 6 ? `#${h.slice(0, 6)}` : null;
	}
	m = value.match(/^rgba?\(\s*([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?/);
	if (m)
		return `#${m
			.slice(1, 4)
			.map((n) => hex2(Number(n)))
			.join('')}`;
	m = value.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/);
	if (m) return `#${hslToRgb(Number(m[1]), Number(m[2]), Number(m[3])).map(hex2).join('')}`;
	return NAMED[value] || null;
}

/** WCAG relative luminance of #rrggbb (0 black - 1 white). */
export function luminance(hex) {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** #rrggbb mixed toward `toward` (#rrggbb) by `amount` (0-1). */
export function mix(hex, toward, amount) {
	const ch = (h, i) => parseInt(h.slice(i, i + 2), 16);
	return `#${[1, 3, 5].map((i) => hex2(ch(hex, i) + (ch(toward, i) - ch(hex, i)) * amount)).join('')}`;
}

/**
 * The brand an md-doc theme declares: { primary, accent, text, muted, surface, font, dark }.
 * Any of them may be missing; `dark` is true for a dark background (or --mddoc-diagram-mode: dark).
 */
export function extractBrand(css) {
	const vars = cssVariables(css);
	const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
	const latest = (alternatives, colour = true) => {
		let best = null;
		for (const [rule, prop] of alternatives) {
			const re = new RegExp(`${rule}[^{}]*\\{[^}]*?(?:^|[;{\\s])${prop}\\s*:\\s*([^;{}]+)`, 'gi');
			for (const m of clean.matchAll(re)) {
				const got = colour ? toHex(m[1], vars) : resolveVars(m[1], vars).trim();
				if (got && (!best || m.index >= best.at)) best = { at: m.index, got };
			}
		}
		return best?.got ?? null;
	};
	const bg = '(?:background-color|background)';
	const explicit = (name) => toHex(vars[`--mddoc-diagram-${name}`], vars);
	const brand = {
		primary:
			explicit('primary') ||
			latest([
				['\\.cover-title\\b', 'color'],
				['\\bh1\\b', 'color'],
				['\\bth\\b', bg],
			]),
		accent:
			explicit('accent') ||
			latest([
				['\\bh2\\b', 'color'],
				['\\ba\\b', 'color'],
				['\\.cover-label\\b', 'color'],
			]),
		text: explicit('text') || latest([['\\bbody\\b', 'color']]),
		muted:
			explicit('muted') ||
			latest([
				['\\bh3\\b', 'color'],
				['\\bem\\b', 'color'],
			]),
		surface:
			explicit('surface') ||
			latest([
				['\\bbody\\b', bg],
				['@page', bg],
			]),
		font: vars['--mddoc-diagram-font']
			? resolveVars(vars['--mddoc-diagram-font'], vars).trim()
			: latest([['\\bbody\\b', 'font-family']], false),
	};
	const mode = (vars['--mddoc-diagram-mode'] || '').trim().toLowerCase();
	brand.dark =
		mode === 'dark' || (mode !== 'light' && !!brand.surface && luminance(brand.surface) < 0.2);
	if (brand.font) brand.font = brand.font.replace(/\s*!important$/, '');
	return brand;
}

/** Text colour primitive that reads on a `hex` fill. */
const onFill = (hex) => (luminance(hex) > 0.4 ? 'var(--color-ink-900)' : 'var(--color-paper-000)');

/**
 * The primitives and semantic declarations for skin `name` from `brand`:
 * { primitives: [[prop, value]], semantics: [[prop, value]] }.
 */
export function skinFor(name, brand) {
	const primitives = [];
	const semantics = [];
	const prim = (suffix, value) => {
		const prop = `--color-${name}-${suffix}`;
		primitives.push([prop, value]);
		return `var(${prop})`;
	};
	const darken = brand.dark ? '#ffffff' : '#000000';
	if (brand.primary) {
		semantics.push(['--primary', prim('primary', brand.primary)]);
		semantics.push(['--primary-strong', prim('primary-strong', mix(brand.primary, darken, 0.18))]);
		semantics.push(['--primary-fg', onFill(brand.primary)]);
	}
	if (brand.accent) {
		semantics.push(['--secondary', prim('accent', brand.accent)]);
		semantics.push(['--secondary-strong', prim('accent-strong', mix(brand.accent, darken, 0.18))]);
		semantics.push(['--secondary-fg', onFill(brand.accent)]);
	}
	if (brand.surface) semantics.push(['--bg', prim('surface', brand.surface)]);
	else if (brand.dark) semantics.push(['--bg', 'var(--color-ink-900)']);
	if (brand.text) semantics.push(['--fg', prim('text', brand.text)]);
	else if (brand.dark) semantics.push(['--fg', 'var(--color-paper-100)']);
	if (brand.muted) semantics.push(['--muted', prim('muted', brand.muted)]);
	const base = brand.surface || (brand.dark ? '#0b0c0e' : '#ffffff');
	const ink = brand.text || (brand.dark ? '#f6f7f9' : '#0b0c0e');
	if (brand.surface || brand.text || brand.dark)
		semantics.push(['--line', prim('line', mix(base, ink, 0.2))]);
	if (brand.font) {
		const prop = `--font-${name}`;
		primitives.push([prop, brand.font]);
		semantics.push(['--font-heading', `var(${prop})`], ['--font-body', `var(${prop})`]);
	}
	return { primitives, semantics };
}

const fence = (name) => [
	`/* deck theme import: ${name} (generated - re-run to update) */`,
	`/* end deck theme import: ${name} */`,
];

/**
 * `css` with the fenced block for `name` replaced by `block`, or inserted before the
 * `depth`-th closing brace from the end (1: the @layer's, 2: the :root's inside it).
 */
function upsert(css, name, block, indent, depth) {
	const [open, close] = fence(name);
	const body = `${indent}${open}\n${block}\n${indent}${close}`;
	const start = css.indexOf(open);
	if (start >= 0) {
		const lineStart = css.lastIndexOf('\n', start) + 1;
		const end = css.indexOf(close, start) + close.length;
		return css.slice(0, lineStart) + body + css.slice(end);
	}
	let last = css.length;
	for (let i = 0; i < depth; i++) last = css.lastIndexOf('}', last - 1);
	const before = css.slice(0, last).replace(/\s*$/, '');
	return `${before}\n\n${body}\n${css.slice(last).replace(/^\}/, depth === 2 ? '\t}' : '}')}`;
}

/**
 * New contents of primitives.css and semantic.css with skin `name` imported.
 * Throws when `name` is a hand-written skin (a [data-theme] block not made by this command).
 */
export function applySkin({ primitivesCss, semanticCss }, name, brand, source) {
	const [open] = fence(name);
	if (semanticCss.includes(`[data-theme="${name}"]`) && !semanticCss.includes(open))
		throw new Error(
			`[data-theme="${name}"] already exists in semantic.css and was not made by \`deck theme import\`; choose another --name`
		);
	const { primitives, semantics } = skinFor(name, brand);
	if (!semantics.length) throw new Error('no brand colours or font found in the theme');
	const note = (indent) => (source ? `${indent}/* from ${source} */\n` : '');
	const prims = `${note('\t\t')}${primitives.map(([p, v]) => `\t\t${p}: ${v};`).join('\n')}`;
	const sem = `${note('\t')}\t[data-theme="${name}"] {\n${semantics.map(([p, v]) => `\t\t${p}: ${v};`).join('\n')}\n\t}`;
	return {
		primitivesCss: upsert(primitivesCss, name, prims, '\t\t', 2),
		semanticCss: upsert(semanticCss, name, sem, '\t', 1),
		semantics,
	};
}
