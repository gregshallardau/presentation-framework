// `deck theme import` (scripts/lib/theme-import.js): md-doc theme CSS -> deck skin.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, describe, it } from 'node:test';
import {
	applySkin,
	extractBrand,
	loadCssWithImports,
	luminance,
	mix,
	toHex,
} from './theme-import.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const real = {
	primitivesCss: readFileSync(join(ROOT, 'src/styles/vars/primitives.css'), 'utf8'),
	semanticCss: readFileSync(join(ROOT, 'src/styles/vars/semantic.css'), 'utf8'),
};

const tmp = mkdtempSync(join(tmpdir(), 'deck-theme-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

describe('colours', () => {
	it('reads hex, rgb(), hsl(), names and var()', () => {
		assert.equal(toHex('#1B4F72'), '#1b4f72');
		assert.equal(toHex('#abc'), '#aabbcc');
		assert.equal(toHex('rgb(27, 79, 114)'), '#1b4f72');
		assert.equal(toHex('hsl(0, 100%, 50%)'), '#ff0000');
		assert.equal(toHex('navy'), '#000080');
		assert.equal(toHex('var(--brand)', { '--brand': '#123456' }), '#123456');
		assert.equal(toHex('#222 !important'), '#222222');
		assert.equal(toHex('linear-gradient(red, blue)'), null);
	});
	it('luminance and mixing', () => {
		assert.equal(luminance('#000000'), 0);
		assert.equal(luminance('#ffffff'), 1);
		assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
	});
});

describe('extractBrand', () => {
	it('infers roles from md-doc rules, the last declaration winning', () => {
		const brand = extractBrand(`
			body { font-family: 'Brand Sans', Arial, sans-serif; color: #1a1a2e; }
			h1 { color: #111111; }
			h1 { color: #1b4f72; }
			h2 { color: #7f8c9a; }
			h3 { color: #5d6d7e; }
		`);
		assert.deepEqual(brand, {
			primary: '#1b4f72',
			accent: '#7f8c9a',
			text: '#1a1a2e',
			muted: '#5d6d7e',
			surface: null,
			font: "'Brand Sans', Arial, sans-serif",
			dark: false,
		});
	});
	it('explicit --mddoc-diagram-* properties win, and a dark surface makes a dark skin', () => {
		const brand = extractBrand(`
			:root { --brand: #e67e22; --mddoc-diagram-primary: var(--brand); --mddoc-diagram-surface: #101418; --mddoc-diagram-font: Inter, sans-serif; }
			h1 { color: #1b4f72; }
			/* h2 { color: #ff0000; } comments are ignored */
		`);
		assert.equal(brand.primary, '#e67e22');
		assert.equal(brand.surface, '#101418');
		assert.equal(brand.font, 'Inter, sans-serif');
		assert.equal(brand.accent, null);
		assert.equal(brand.dark, true);
	});
	it('follows local @imports', () => {
		writeFileSync(join(tmp, 'brand.css'), 'h1 { color: #1b4f72; }');
		writeFileSync(
			join(tmp, 'client.css'),
			'@import "brand.css";\n@import url("https://example.com/x.css");\nh2 { color: #e67e22; }'
		);
		const brand = extractBrand(loadCssWithImports(join(tmp, 'client.css')));
		assert.equal(brand.primary, '#1b4f72');
		assert.equal(brand.accent, '#e67e22');
	});
});

describe('applySkin', () => {
	const brand = {
		primary: '#1b4f72',
		accent: '#f2c94c',
		text: '#1a1a2e',
		muted: null,
		surface: null,
		font: 'Inter, sans-serif',
		dark: false,
	};

	it('adds primitives inside :root and a [data-theme] block of var() references', () => {
		const out = applySkin(real, 'acme', brand, 'acme/_theme.css');
		assert.match(
			out.primitivesCss,
			/--color-acme-primary: #1b4f72;\n[\s\S]*\/\* end deck theme import: acme \*\/\n\t\}\n\}\n?$/
		);
		const block = out.semanticCss.match(/\[data-theme="acme"\] \{([^}]*)\}/)[1];
		for (const line of block.trim().split('\n'))
			assert.match(line.trim(), /^--[\w-]+: var\(--[\w-]+\);$/);
		assert.match(block, /--primary-fg: var\(--color-paper-000\)/); // white on dark navy
		assert.match(block, /--secondary-fg: var\(--color-ink-900\)/); // ink on light yellow
		assert.match(block, /--font-body: var\(--font-acme\)/);
		assert.ok(
			out.semanticCss.startsWith(real.semanticCss.slice(0, real.semanticCss.lastIndexOf('}') - 2))
		);
	});
	it('importing again replaces the block instead of adding a second one', () => {
		const once = applySkin(real, 'acme', brand);
		const twice = applySkin(
			{ primitivesCss: once.primitivesCss, semanticCss: once.semanticCss },
			'acme',
			{ ...brand, primary: '#000080' }
		);
		assert.equal(twice.semanticCss.split('[data-theme="acme"]').length, 2);
		assert.equal(twice.primitivesCss.split('--color-acme-primary:').length, 2);
		assert.match(twice.primitivesCss, /--color-acme-primary: #000080;/);
	});
	it('refuses to overwrite a hand-written skin, and an empty brand', () => {
		assert.throws(() => applySkin(real, 'dark', brand), /not made by `deck theme import`/);
		assert.throws(() => applySkin(real, 'x', { dark: false }), /no brand colours or font/);
	});
});
