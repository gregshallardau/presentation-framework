#!/usr/bin/env node
// `deck` - the framework's one command, the counterpart of md-doc's `md-doc`
// CLI. Every subcommand runs the same library code as the old npm scripts and
// deck studio (scripts/lib/*), so the three never disagree.
//
//   npm run deck -- <command> [options]     (or: node scripts/deck.js <command>)
//
// See `deck help` for the commands, and docs/handbook.md#commands for the full reference.

import { spawn, spawnSync } from 'node:child_process';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { basename, dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSharedVocabulary, lintSlides } from './lib/lint.js';
import { CONFIG_FILE, lintConfig } from './lib/schema.js';
import { inspectSlide, slideFiles, waitForDrawn, withDeck } from './lib/browser-deck.js';
import { localImages, parseDeck, planImport } from './lib/mddoc-import.js';
import { listSlideFiles } from './lib/slide-plan.js';
import { checkDeckName, deckPaths } from './lib/deck-dir.js';
import { applySkin, extractBrand, loadCssWithImports } from './lib/theme-import.js';
import {
	BASELINE_DIR,
	DEFAULT_TOLERANCE,
	OUTPUT_DIR,
	compareShots,
	shotName,
} from './lib/visual.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Every command, for `deck help` and for the docs test
 * (scripts/lib/docs-coverage.test.js), which fails when one of these, or one
 * of its flags, is missing from docs/handbook.md#commands.
 */
export const COMMANDS = [
	{
		name: 'start',
		aliases: ['dev'],
		usage: 'start',
		summary: 'dev server for the deck (http://localhost:8000)',
	},
	{ name: 'edit', usage: 'edit', summary: 'dev server + deck studio (/__editor/)' },
	{
		name: 'build',
		usage: 'build [--single-file]',
		flags: ['--single-file'],
		summary: 'static export of the deck -> deck-dist/ (--single-file: one deck-single/index.html)',
	},
	{
		name: 'lint',
		usage: 'lint [--json]',
		flags: ['--json'],
		summary: `check slides, shared vocabulary and ${CONFIG_FILE}`,
	},
	{
		name: 'test',
		usage: 'test [--browser]',
		flags: ['--browser'],
		summary: 'every test suite; --browser adds the deck studio smoke test',
	},
	{
		name: 'new slide',
		usage: 'new slide <options>',
		summary: 'scaffold a slide (see `deck new slide --help`)',
	},
	{
		name: 'new component',
		usage: 'new component <opts>',
		summary: 'scaffold a <deck-*> component (see `deck new component --help`)',
	},
	{
		name: 'check',
		usage: 'check [--json]',
		flags: ['--json'],
		summary: 'open every slide in Chromium: overflow, alt text, link and chart labels',
	},
	{
		name: 'pdf',
		usage: 'pdf [--out FILE]',
		flags: ['--out'],
		summary: 'print the deck to a PDF (default deck.pdf), one page per slide step',
	},
	{
		name: 'visual',
		usage: 'visual [--update] [--tolerance PCT] [--docker]',
		flags: ['--update', '--tolerance', '--docker'],
		summary: `screenshot every slide and compare with ${BASELINE_DIR}/ (--update rewrites them)`,
	},
	{
		name: 'import',
		usage: 'import <md-doc deck.md> [--append|--replace] [--dry-run]',
		flags: ['--append', '--replace', '--dry-run'],
		summary: 'turn an md-doc-pipeline slide deck into slides/ (one .md per slide)',
	},
	{
		name: 'theme import',
		usage: 'theme import <css> --name <skin> [--dry-run]',
		flags: ['--name', '--dry-run'],
		summary: 'make a [data-theme] skin from an md-doc-pipeline theme CSS (re-run to update it)',
	},
	{ name: 'doctor', usage: 'doctor', summary: 'check Node, dependencies and the optional browser' },
	{ name: 'help', usage: 'help', summary: 'this text' },
];

const HELP = `deck - presentation-framework command line

Usage: npm run deck -- <command> [options]

Commands:
${COMMANDS.map((c) => `  ${c.usage.padEnd(58)}${c.summary}`).join('\n')}

Every command takes --deck <name> to work on decks/<name>/ instead of the root deck.

Exit status: 0 on success, 1 when a check fails, 2 on a usage error.`;

/**
 * Node test suites run by `deck test`, in order: [name, glob args].
 * @type {[string, string[]][]}
 */
export const SUITES = [
	['build', ['build/*.test.js']],
	['camera', ['src/lib/*.test.js']],
	['scripts', ['scripts/lib/*.test.js']],
	['editor', ['editor/tests/*.test.js']],
];

function run(cmd, args, { inherit = true } = {}) {
	return new Promise((done) => {
		const child = spawn(cmd, args, { cwd: root, stdio: inherit ? 'inherit' : 'pipe' });
		child.on('close', (code) => done(code ?? 1));
	});
}

// vite's package exports hide bin/, so run it by path (as npm's .bin shim does).
const vite = (...args) =>
	run(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), ...args]);

// ── lint ─────────────────────────────────────────────────────────────────────

export async function lintAll(dir = root) {
	const problems = [];
	const { issues, slideFiles } = await lintSlides(dir);
	for (const { file, line, message } of issues)
		problems.push({
			path: `${deckPaths(dir).rel.slides}/${file}`,
			line,
			message,
			source: 'slides',
		});
	try {
		const { drift } = await checkSharedVocabulary(dir);
		for (const { name } of drift)
			problems.push({
				path: 'deck.css',
				line: 1,
				message: `"${name}" has drifted between deck.css and src/components/shared-styles.js - fix shared-styles.js to match deck.css`,
				source: 'vocab',
			});
	} catch (error) {
		problems.push({ path: 'deck.css', line: 1, message: error.message, source: 'vocab' });
	}
	const { issues: configIssues } = await lintConfig(dir);
	for (const { line, message } of configIssues)
		problems.push({ path: CONFIG_FILE, line, message, source: 'config' });
	return { problems, slideCount: slideFiles.length };
}

async function lint(args) {
	const { problems, slideCount } = await lintAll();
	if (args.includes('--json')) {
		console.log(JSON.stringify({ ok: !problems.length, problems }, null, 2));
	} else if (problems.length) {
		for (const { path, line, message } of problems) console.error(`✗ ${path}:${line} — ${message}`);
		console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}`);
	} else {
		console.log(
			`✓ ${slideCount} slide file${slideCount === 1 ? '' : 's'}, shared vocabulary and ${CONFIG_FILE} clean`
		);
	}
	return problems.length ? 1 : 0;
}

// ── test ─────────────────────────────────────────────────────────────────────

function testFiles(pattern) {
	const [dir, glob] = [dirname(pattern), pattern.split('/').pop()];
	const re = new RegExp(`^${glob.replace(/\./g, '\\.').replace(/\*/g, '.*')}$`);
	const abs = resolve(root, dir);
	return existsSync(abs)
		? readdirSync(abs)
				.filter((f) => re.test(f))
				.sort()
				.map((f) => `${dir}/${f}`)
		: [];
}

async function test(args) {
	const failed = [];
	for (const [name, patterns] of SUITES) {
		const files = patterns.flatMap(testFiles);
		if (!files.length) continue;
		console.log(`\n▶ ${name} (${files.length} file${files.length === 1 ? '' : 's'})`);
		const code = await run(process.execPath, ['--test', '--test-reporter=dot', ...files]);
		if (code) failed.push(name);
	}
	console.log('\n▶ types (tsc -p tsconfig.checkjs.json: scripts/, build/, src/, editor/server/)');
	if (
		await run(process.execPath, [
			resolve(root, 'node_modules/typescript/bin/tsc'),
			'-p',
			'tsconfig.checkjs.json',
		])
	)
		failed.push('types');
	console.log('\n▶ format (prettier --check .; npm run format fixes it)');
	const prettier = resolve(root, 'node_modules/prettier/bin/prettier.cjs');
	if (await run(process.execPath, [prettier, '--check', '--log-level=warn', '.']))
		failed.push('format');
	if (args.includes('--browser')) {
		console.log('\n▶ editor browser smoke test');
		if (await run(process.execPath, ['editor/tests/browser/smoke.mjs'])) failed.push('browser');
	}
	console.log(failed.length ? `\n✗ failed: ${failed.join(', ')}` : '\n✓ all suites passed');
	return failed.length ? 1 : 0;
}

// ── check / pdf (in Chromium) ────────────────────────────────────────────────

/** Every slide's layout and accessibility problems: [{ slide, file, indices, message }]. */
export async function checkDeck(dir = root) {
	const files = slideFiles(dir);
	return withDeck(dir, '/', async ({ page, errors }) => {
		const problems = [];
		const slides = await page.evaluate(() =>
			[...document.querySelectorAll('.reveal .slides section')]
				.filter((s) => !s.querySelector('section'))
				.map((s) => ({ ...window.Reveal.getIndices(s), id: s.id }))
		);
		for (const { h, v, id } of slides) {
			await page.evaluate(([h, v]) => window.Reveal.slide(h, v, -1), [h, v]);
			await waitForDrawn(page, '.reveal .slides section.present').catch(() => {});
			// Show every fragment so the slide is measured fully built.
			await page.evaluate(() =>
				window.Reveal.getCurrentSlide()
					.querySelectorAll('.fragment')
					.forEach((f) => f.classList.add('visible'))
			);
			const base = id.replace(/-\d+$/, '');
			const file = files.get(id) || files.get(base) || null;
			for (const message of await page.evaluate(inspectSlide))
				problems.push({ slide: `${h}${v ? `.${v}` : ''}`, id, file, message });
		}
		for (const message of errors)
			problems.push({ slide: '-', id: '', file: null, message: `script error: ${message}` });
		return { problems, slideCount: slides.length };
	});
}

async function check(args) {
	const { problems, slideCount } = await checkDeck();
	if (args.includes('--json')) {
		console.log(JSON.stringify({ ok: !problems.length, problems }, null, 2));
	} else if (problems.length) {
		for (const p of problems)
			console.error(
				`✗ slide ${p.slide}${p.file ? ` (slides/${p.file})` : p.id ? ` (#${p.id})` : ''} — ${p.message}`
			);
		console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}`);
	} else {
		console.log(`✓ ${slideCount} slides fit their frame, with alt text and labels`);
	}
	return problems.length ? 1 : 0;
}

export async function printPdf(out, dir = root) {
	return withDeck(dir, '/?print-pdf', async ({ page }) => {
		await waitForDrawn(page);
		// Reveal builds the .pdf-page wrappers after start-up; wait for its layout to settle.
		await page.waitForFunction(
			() =>
				document.querySelector('.reveal .pdf-page') &&
				!document.querySelector('.loading-scroll-mode'),
			null,
			{ timeout: 30000 }
		);
		// camera slides are framed per step once the pages exist (src/lib/slide-camera.js)
		await page.waitForFunction(
			() =>
				!document.querySelector('section[data-camera]') ||
				document.documentElement.dataset.cameraPrinted,
			null,
			{ timeout: 30000 }
		);
		await page.evaluate(() => document.fonts.ready);
		await page.emulateMedia({ media: 'print' });
		await page.pdf({ path: out, printBackground: true, preferCSSPageSize: true });
	});
}

async function pdf(args) {
	const at = args.indexOf('--out');
	if (at >= 0 && !args[at + 1]) {
		console.error('Usage: deck pdf [--out FILE]');
		return 2;
	}
	const out = resolve(process.cwd(), at >= 0 ? args[at + 1] : deckPaths(root).pdf);
	await printPdf(out);
	const shown = relative(process.cwd(), out);
	console.log(`✓ wrote ${shown.startsWith('..') ? out : shown}`);
	return 0;
}

/**
 * Every leaf slide as a PNG ([{ name, png }]), fully built: all fragments shown, async
 * components drawn, transitions off, CSS animations finished. A camera slide is shot at
 * its first step.
 */
export async function captureSlides(dir = root) {
	return withDeck(dir, '/', async ({ page }) => {
		await page.evaluate(() =>
			window.Reveal.configure({
				transition: 'none',
				backgroundTransition: 'none',
				controls: false,
				progress: false,
			})
		);
		const slides = await page.evaluate(() =>
			[...document.querySelectorAll('.reveal .slides section')]
				.filter((s) => !s.querySelector('section'))
				.map((s) => ({ ...window.Reveal.getIndices(s), id: s.id }))
		);
		const shots = [];
		for (const slide of slides) {
			const camera = await page.evaluate(
				([h, v]) => {
					window.Reveal.slide(h, v, -1);
					return window.Reveal.getCurrentSlide().hasAttribute('data-camera');
				},
				[slide.h, slide.v]
			);
			await waitForDrawn(page, '.reveal .slides section.present').catch(() => {});
			if (!camera)
				await page.evaluate(() =>
					window.Reveal.getCurrentSlide()
						.querySelectorAll('.fragment')
						.forEach((f) => f.classList.add('visible'))
				);
			await page.evaluate(() => document.fonts.ready);
			// let layout, the camera and any transition-free re-render settle
			await page.waitForTimeout(camera ? 1200 : 300);
			shots.push({
				name: shotName(slide),
				png: await page.screenshot({ animations: 'disabled', caret: 'hide' }),
			});
		}
		return shots;
	});
}

/** The Playwright image whose fonts and browser the baselines are made with (matches the playwright-core pin). */
export function visualImage(dir = root) {
	const { version } = JSON.parse(
		readFileSync(resolve(dir, 'node_modules/playwright-core/package.json'), 'utf8')
	);
	return `mcr.microsoft.com/playwright:v${version}-noble`;
}

/** `deck visual --docker`: the same command inside the pinned image, so fonts match CI. */
function visualInDocker(args) {
	const rest = args.filter((a) => a !== '--docker');
	const cmd = [
		'run',
		'--rm',
		'--network',
		'none',
		'-v',
		`${root}:/work`,
		'-w',
		'/work',
		'-e',
		'HOME=/tmp',
		'-e',
		`DECK=${process.env.DECK || ''}`,
	];
	let inner = `node scripts/deck.js visual ${rest.join(' ')}`;
	if (process.platform === 'linux' && process.getuid) {
		// write the baselines as you, not root
		cmd.push('--user', `${process.getuid()}:${process.getgid()}`);
	} else {
		// node_modules built for macOS/Windows cannot run in the Linux image: keep a Linux copy in a volume
		cmd.splice(cmd.indexOf('--network'), 2);
		cmd.push('-v', 'deck-visual-node-modules:/work/node_modules');
		inner = `npm ci --no-audit --no-fund >/dev/null && ${inner}`;
	}
	return run('docker', [...cmd, visualImage(), 'sh', '-c', inner]);
}

async function visual(args) {
	if (args.includes('--docker')) return visualInDocker(args);
	const at = args.indexOf('--tolerance');
	const tolerance = at >= 0 ? Number(args[at + 1]) : DEFAULT_TOLERANCE;
	if (!(tolerance >= 0 && tolerance <= 100)) {
		console.error(
			'Usage: deck visual [--update] [--tolerance PCT] [--docker]  (PCT: 0-100, share of pixels allowed to differ)'
		);
		return 2;
	}
	const update = args.includes('--update');
	const shots = await captureSlides();
	const baselineDir = deckPaths(root).baselines;
	const r = compareShots(root, shots, { update, tolerance, baselineDir });
	if (update) {
		console.log(
			`✓ ${shots.length} slides: ${r.updated} baseline${r.updated === 1 ? '' : 's'} written, ${r.removed} removed (${baselineDir}/)`
		);
		return 0;
	}
	if (!r.failures.length) {
		console.log(`✓ ${shots.length} slides match ${baselineDir}/`);
		return 0;
	}
	for (const f of r.failures) console.error(`✗ ${f.name} — ${f.message}`);
	console.error(
		`\n${r.failures.length} slide${r.failures.length === 1 ? '' : 's'} changed; actual and diff images in ${OUTPUT_DIR}/.\nIf the change is intended, run \`npm run deck -- visual --docker --update\` and commit ${baselineDir}/.`
	);
	return 1;
}

async function importDeck(args) {
	const source = args.find((a) => !a.startsWith('--'));
	const append = args.includes('--append');
	const replace = args.includes('--replace');
	const dryRun = args.includes('--dry-run');
	if (!source || (append && replace)) {
		console.error('Usage: deck import <md-doc deck.md> [--append|--replace] [--dry-run]');
		return 2;
	}
	const file = resolve(process.cwd(), source);
	if (!existsSync(file)) {
		console.error(`✗ no such file: ${source}`);
		return 1;
	}
	const slidesDir = deckPaths(root).abs.slides;
	const existing = listSlideFiles(slidesDir);
	if (existing.length && !append && !replace) {
		console.error(
			`✗ slides/ already has ${existing.length} slide${existing.length === 1 ? '' : 's'}: pass --append to add after them, or --replace to remove them first (they stay in git history)`
		);
		return 1;
	}
	const parsed = parseDeck(readFileSync(file, 'utf8'));
	if (!parsed.slides.length) {
		console.error('✗ no slides found');
		return 1;
	}
	const keep = append ? existing : [];
	const startMajor = keep.length
		? Math.ceil((Math.max(...keep.map((s) => s.major)) + 1) / 10) * 10
		: 0;
	const plan = planImport(parsed, { startMajor, takenSlugs: new Set(keep.map((s) => s.slug)) });

	// local images: copied to public/imported/<deck>/ and linked relative to the page
	const deckName = basename(file).replace(/\.[^.]+$/, '');
	const assets = new Map();
	for (const p of plan) {
		for (const src of localImages(p.text)) {
			const from = resolve(dirname(file), decodeURI(src));
			if (!existsSync(from)) {
				parsed.warnings.push(
					`${p.file}: image ${src} not found next to the source; left as written`
				);
				continue;
			}
			const to = `imported/${deckName}/${basename(from)}`;
			assets.set(from, to);
			p.text = p.text.split(`(${src}`).join(`(${to}`).split(`"${src}"`).join(`"${to}"`);
		}
	}

	for (const w of parsed.warnings) console.warn(`! ${w}`);
	if (replace && existing.length)
		console.log(`- remove ${existing.length} existing slide${existing.length === 1 ? '' : 's'}`);
	for (const p of plan) console.log(`+ ${deckPaths(root).rel.slides}/${p.file}`);
	for (const to of assets.values()) console.log(`+ public/${to}`);
	if (dryRun) {
		console.log('\n(dry run: nothing written)');
		return 0;
	}
	if (replace) for (const s of existing) rmSync(resolve(slidesDir, s.file));
	mkdirSync(slidesDir, { recursive: true });
	for (const p of plan) writeFileSync(resolve(slidesDir, p.file), p.text);
	for (const [from, to] of assets) {
		mkdirSync(dirname(resolve(root, 'public', to)), { recursive: true });
		copyFileSync(from, resolve(root, 'public', to));
	}
	console.log(`\n✓ ${plan.length} slides imported. Next: npm run deck -- lint, then npm start.`);
	return 0;
}

const PRIMITIVES = 'src/styles/vars/primitives.css';
const SEMANTIC = 'src/styles/vars/semantic.css';

async function theme(args) {
	const [sub, ...rest] = args;
	const at = rest.indexOf('--name');
	const name = at >= 0 ? rest[at + 1] : undefined;
	const css = rest.find((a, i) => !a.startsWith('--') && i !== at + 1);
	const usage = 'Usage: deck theme import <path/to/_theme.css> --name <skin> [--dry-run]';
	if (sub !== 'import' || !css || !name) {
		console.error(usage);
		return 2;
	}
	if (!/^[a-z][a-z0-9-]*$/.test(name)) {
		console.error(`--name must be kebab-case (a-z, 0-9, -), got "${name}"`);
		return 2;
	}
	const file = resolve(process.cwd(), css);
	if (!existsSync(file)) {
		console.error(`✗ no such file: ${css}`);
		return 1;
	}
	const brand = extractBrand(loadCssWithImports(file));
	let out;
	try {
		out = applySkin(
			{
				primitivesCss: readFileSync(resolve(root, PRIMITIVES), 'utf8'),
				semanticCss: readFileSync(resolve(root, SEMANTIC), 'utf8'),
			},
			name,
			brand,
			relative(root, file).startsWith('..') ? css : relative(root, file)
		);
	} catch (e) {
		console.error(`✗ ${e.message}`);
		return 1;
	}
	for (const [prop, value] of out.semantics) console.log(`  ${prop.padEnd(20)}${value}`);
	if (args.includes('--dry-run')) {
		console.log(`\n(dry run: ${PRIMITIVES} and ${SEMANTIC} not changed)`);
		return 0;
	}
	writeFileSync(resolve(root, PRIMITIVES), out.primitivesCss);
	writeFileSync(resolve(root, SEMANTIC), out.semanticCss);
	console.log(
		`\n✓ [data-theme="${name}"] written to ${SEMANTIC} (colours in ${PRIMITIVES}).\n  Use it: set theme: '${name}' in ${CONFIG_FILE}.`
	);
	// deck.css is the highest layer: an uncommented font knob there beats any skin.
	const deckCss = existsSync(resolve(root, 'deck.css'))
		? readFileSync(resolve(root, 'deck.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
		: '';
	const knobs = brand.font
		? ['--font-heading', '--font-body'].filter((p) => new RegExp(`${p}\\s*:`).test(deckCss))
		: [];
	if (knobs.length)
		console.log(
			`  Note: deck.css sets ${knobs.join(' and ')}, which win over the skin's font; comment ${knobs.length > 1 ? 'them' : 'it'} out to use ${brand.font}.`
		);
	return 0;
}

// ── doctor ───────────────────────────────────────────────────────────────────

async function doctor() {
	const rows = [];
	const add = (ok, label, detail, optional = false) => rows.push({ ok, label, detail, optional });

	const [major, minor] = process.versions.node.split('.').map(Number);
	add(
		major > 20 || (major === 20 && minor >= 19),
		'Node',
		`${process.versions.node} (needs >= 20.19)`
	);
	const missing = [
		'vite',
		'd3',
		'gsap',
		'alpinejs',
		'vega',
		'vega-lite',
		'mermaid',
		'monaco-editor',
	].filter((pkg) => !existsSync(resolve(root, 'node_modules', pkg, 'package.json')));
	add(
		!missing.length,
		'Dependencies',
		missing.length ? `missing ${missing.join(', ')} - run \`npm ci\`` : 'installed'
	);
	add(
		existsSync(resolve(root, 'vendor/reveal.js/dist/reveal.mjs')),
		'Reveal build',
		'vendor/reveal.js/dist/reveal.mjs (rebuild with `npm run build`)'
	);
	add(existsSync(deckPaths(root).abs.slides), 'Slides', `${deckPaths(root).rel.slides}/`);
	const { issues } = await lintConfig(root);
	add(!issues.length, CONFIG_FILE, issues.length ? issues[0].message : 'loads and validates');
	const git = spawnSync('git', ['--version'], { encoding: 'utf8' });
	add(
		git.status === 0,
		'Git',
		git.status === 0 ? git.stdout.trim() : 'not found (deck studio history needs it)',
		true
	);

	let chromium = process.env.CHROMIUM_PATH;
	if (!chromium) {
		try {
			const { chromium: pw } = await import('playwright-core');
			chromium = pw.executablePath();
		} catch {
			chromium = '';
		}
	}
	add(
		Boolean(chromium && existsSync(chromium)),
		'Chromium',
		chromium && existsSync(chromium)
			? relative(root, chromium).startsWith('..')
				? chromium
				: relative(root, chromium)
			: 'not found - `deck check`, `deck pdf` and `deck test --browser` need it: set CHROMIUM_PATH or run `npx playwright-core install chromium`',
		true
	);

	for (const { ok, label, detail, optional } of rows)
		console.log(`${ok ? '✓' : optional ? '–' : '✗'} ${label.padEnd(16)} ${detail}`);
	return rows.some((r) => !r.ok && !r.optional) ? 1 : 0;
}

/** The `// Usage:` block of a scaffolder's header comment. */
function usageFromHeader(file) {
	const lines = readFileSync(file, 'utf8').split('\n');
	const start = lines.findIndex((l) => /^\/\/ Usage:/.test(l));
	const out = [];
	for (const line of lines.slice(start)) {
		if (!line.startsWith('//') || (out.length && line.trim() === '//')) break;
		out.push(line.replace(/^\/\/ ?/, ''));
	}
	return out.join('\n');
}

// ── main ─────────────────────────────────────────────────────────────────────

/** Options every command takes, for `deck help` and the docs test. */
export const GLOBAL_FLAGS = ['--deck'];

export async function main(argv) {
	// `--deck <name>`, anywhere: work on decks/<name>/ instead of the root deck (scripts/lib/deck-dir.js)
	argv = [...argv];
	const at = argv.indexOf('--deck');
	if (at >= 0) {
		const name = argv[at + 1] || '';
		const problem = checkDeckName(root, name);
		if (problem) {
			console.error(problem);
			return 2;
		}
		process.env.DECK = name;
		argv.splice(at, 2);
	}
	const [command, ...args] = argv;
	switch (command) {
		case 'start':
		case 'dev':
			return vite(...args);
		case 'edit':
			if (process.env.DECK) {
				console.error(
					'deck studio edits the root deck (slides/); --deck is not supported by `deck edit`'
				);
				return 2;
			}
			return vite('-c', 'vite.config.editor.js', '--open', '/__editor/', ...args);
		case 'build': {
			const single = args.includes('--single-file');
			if (single) process.env.DECK_SINGLE_FILE = '1';
			return vite(
				'build',
				'-c',
				'vite.config.deck.js',
				...args.filter((a) => a !== '--single-file')
			);
		}
		case 'lint':
			return lint(args);
		case 'test':
			return test(args);
		case 'check':
			return check(args);
		case 'pdf':
			return pdf(args);
		case 'visual':
			return visual(args);
		case 'theme':
			return theme(args);
		case 'import':
			return importDeck(args);
		case 'doctor':
			return doctor();
		case 'new': {
			const [kind, ...rest] = args;
			const script = { slide: 'make-slide.js', component: 'make-component.js' }[kind];
			if (!script) {
				console.error('Usage: deck new slide|component [options]');
				return 2;
			}
			const file = resolve(root, 'scripts', script);
			if (!rest.length || rest.includes('--help') || rest.includes('-h')) {
				console.log(usageFromHeader(file).replaceAll(`node scripts/${script}`, `deck new ${kind}`));
				return rest.length ? 0 : 2;
			}
			return run(process.execPath, [file, ...rest]);
		}
		case undefined:
		case 'help':
		case '-h':
		case '--help':
			console.log(HELP);
			return 0;
		default:
			console.error(`Unknown command "${command}".\n\n${HELP}`);
			return 2;
	}
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = await main(process.argv.slice(2));
}
