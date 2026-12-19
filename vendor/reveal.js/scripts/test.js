// Runs reveal.js's own QUnit suite (vendor/reveal.js/test/*.html) in headless
// Chromium through playwright-core - the same browser deck studio's smoke test
// uses. Set CHROMIUM_PATH to a Chromium executable, or run
// `npx playwright-core install chromium` once.
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { globSync } from 'glob';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { aliases } from '../../../build/aliases.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Served from the repo root so the framework's aliases (reveal.js, reveal.css, …) apply.
const root = resolve(__dirname, '../../..');
const testFiles = globSync('vendor/reveal.js/test/*.html', { cwd: root }).sort();
const TIMEOUT = 30000;

const green = (s) => `\x1b[32m${s}\x1b[39m`;
const red = (s) => `\x1b[31m${s}\x1b[39m`;
const dim = (s) => `\x1b[2m${s}\x1b[22m`;

// Hooks QUnit the moment the page defines it, before any test is queued.
function hookQUnit(testTimeout) {
	let qunit;
	Object.defineProperty(window, 'QUnit', {
		configurable: true,
		get: () => qunit,
		set(value) {
			qunit = value;
			value.config.testTimeout = testTimeout;
			value.log((d) => {
				if (!d.result)
					window.__qunitFail({
						name: `${d.module} > ${d.name}`,
						message: d.message || '',
						expected: String(d.expected),
						actual: String(d.actual),
						source: (d.source || '').trim().split('\n')[0],
					});
			});
			value.done((stats) => window.__qunitDone(stats));
		},
	});
}

async function runFile(browser, baseUrl, file) {
	const page = await browser.newPage();
	const failures = [];
	let finish;
	let timer;
	const done = new Promise((resolveDone, reject) => {
		finish = resolveDone;
		timer = setTimeout(() => reject(new Error(`did not finish in ${TIMEOUT}ms`)), TIMEOUT);
	});
	try {
		await page.exposeFunction('__qunitDone', (stats) => finish(stats));
		await page.exposeFunction('__qunitFail', (f) => failures.push(f));
		await page.addInitScript(hookQUnit, TIMEOUT);
		await page.goto(new URL(file, baseUrl).href);
		return { stats: await done, failures };
	} finally {
		clearTimeout(timer);
		await page.close();
	}
}

const server = await createServer({
	root,
	configFile: false,
	logLevel: 'warn',
	resolve: { alias: aliases },
	server: { port: 8009 },
});
let browser;
const total = { passed: 0, failed: 0, total: 0, runtime: 0, errors: 0 };
try {
	await server.listen();
	const baseUrl = server.resolvedUrls?.local?.[0] || 'http://localhost:8009/';
	browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
	await Promise.all(
		testFiles.map(async (file) => {
			try {
				const { stats, failures } = await runFile(browser, baseUrl, file);
				total.passed += stats.passed;
				total.failed += stats.failed;
				total.total += stats.total;
				total.runtime += stats.runtime;
				const line = `${file} [${stats.passed}/${stats.total}] in ${stats.runtime}ms`;
				console.log(stats.failed ? red(`✗ ${line}`) : green(`✔ ${line}`));
				for (const f of failures) {
					console.log(red(`    ${f.name}: ${f.message}`));
					console.log(dim(`      expected ${f.expected}, actual ${f.actual} ${f.source}`));
				}
			} catch (error) {
				total.errors += 1;
				console.error(red(`✗ ${file}: ${error.message}`));
			}
		})
	);
	console.log(
		`\n${total.passed}/${total.total} tests passed, ${total.failed} failed, ${total.errors} errors, ${total.runtime}ms runtime`
	);
	process.exitCode = total.failed || total.errors ? 1 : 0;
} catch (error) {
	console.error('An error occurred:', error);
	process.exitCode = 1;
} finally {
	await browser?.close();
	await server.close();
}
