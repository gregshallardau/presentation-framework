// Every user-facing feature must be documented, and the docs must not rot -
// the counterpart of md-doc-pipeline's tests/test_docs_coverage.py.
//
//   config keys      scripts/lib/schema.js           -> key index in docs/cli.md
//   commands, flags  COMMANDS in scripts/deck.js     -> docs/cli.md
//   npm scripts      package.json                    -> docs/cli.md#npm-scripts
//   components       components/*/index.js           -> catalogue in components/README.md
//   guides           docs/*.md                       -> linked from docs/README.md
//   skills           .agents/skills/*/SKILL.md       -> AGENTS.md and docs/README.md
//   links            every relative link in the repo's own Markdown resolves
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { COMMANDS } from '../deck.js';
import { SCHEMA, STRUCTURED } from './schema.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const CLI_DOC = read('docs/cli.md');

/** Every config key path: scalar keys, structured keys and their nested fields. */
function configKeys() {
	const keys = Object.keys(SCHEMA);
	const walk = (prefix, fields) => {
		for (const [name, spec] of Object.entries(fields)) {
			keys.push(`${prefix}.${name}`);
			if (spec.fields) walk(`${prefix}.${name}`, spec.fields);
		}
	};
	for (const [key, spec] of Object.entries(STRUCTURED)) {
		keys.push(key);
		walk(key, spec.fields);
	}
	return keys;
}

/** The repo's own Markdown: tracked files outside vendor/ and node_modules/. */
function markdownFiles() {
	return execFileSync('git', ['ls-files', '*.md'], { cwd: ROOT, encoding: 'utf8' })
		.split('\n')
		.filter((f) => f && !f.startsWith('vendor/') && existsSync(resolve(ROOT, f)));
}

/** GitHub's heading anchor: lowercase, punctuation dropped, spaces to hyphens. */
export function slug(heading) {
	return heading
		.trim()
		.toLowerCase()
		.replace(/<[^>]+>/g, '')
		.replace(/[^\p{L}\p{N}\s_-]/gu, '')
		.replace(/\s/g, '-');
}

function anchors(markdown) {
	const seen = new Map();
	const out = new Set();
	const body = markdown.replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, '');
	for (const [, text] of body.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
		const base = slug(text);
		const n = seen.get(base) ?? 0;
		seen.set(base, n + 1);
		out.add(n ? `${base}-${n}` : base);
	}
	for (const [, id] of markdown.matchAll(/<a\s+(?:name|id)="([^"]+)"/g)) out.add(id);
	return out;
}

describe('docs coverage', () => {
	it('every deck.config.js key is in the key index of docs/cli.md', () => {
		const missing = configKeys().filter((key) => !CLI_DOC.includes(`| \`${key}\` |`));
		assert.deepEqual(missing, [], 'add these to the key index in docs/cli.md');
	});

	it('every deck command and flag is in docs/cli.md', () => {
		const missing = [];
		for (const { name, aliases = [], flags = [] } of COMMANDS) {
			for (const n of [name, ...aliases])
				if (!CLI_DOC.includes(`deck ${n}`)) missing.push(`deck ${n}`);
			for (const flag of flags) if (!CLI_DOC.includes(flag)) missing.push(`deck ${name} ${flag}`);
		}
		assert.deepEqual(missing, []);
	});

	it('every command main() handles is listed in COMMANDS', () => {
		const source = read('scripts/deck.js');
		const body = source.slice(source.indexOf('export async function main'));
		const handled = [...body.matchAll(/case '([\w-]+)':/g)].map((m) => m[1]);
		const listed = new Set(
			COMMANDS.flatMap(({ name, aliases = [] }) => [name.split(' ')[0], ...aliases])
		);
		const unlisted = handled.filter((c) => !listed.has(c) && !c.startsWith('-'));
		assert.deepEqual(unlisted, [], 'add these to COMMANDS in scripts/deck.js');
	});

	it('every npm script is in docs/cli.md#npm-scripts', () => {
		const { scripts } = JSON.parse(read('package.json'));
		const section = CLI_DOC.slice(CLI_DOC.indexOf('## npm scripts'));
		const missing = Object.keys(scripts).filter(
			(name) => !section.includes(`\`npm run ${name}\``) && !section.includes(`\`npm ${name}\``)
		);
		assert.deepEqual(missing, []);
	});

	it('every `npm run <script>` the docs mention exists', () => {
		const { scripts } = JSON.parse(read('package.json'));
		const stale = [];
		for (const file of markdownFiles()) {
			for (const [, name] of read(file).matchAll(/npm run ([\w:.-]*\w)/g)) {
				if (!(name in scripts)) stale.push(`${file}: npm run ${name}`);
			}
		}
		assert.deepEqual(stale, []);
	});

	it('every component and every attribute it reads is in the components/README.md catalogue', () => {
		const catalogue = read('components/README.md');
		const rows = new Map(
			[...catalogue.matchAll(/^\| `<(deck-[\w-]+)>` \|(.*)$/gm)].map(([, tag, rest]) => [tag, rest])
		);
		const missing = [];
		for (const dir of readdirSync(resolve(ROOT, 'components'))) {
			const file = resolve(ROOT, 'components', dir, 'index.js');
			if (!existsSync(file)) continue;
			const source = readFileSync(file, 'utf8');
			const tag = /static tag = '([\w-]+)'/.exec(source)?.[1] ?? `deck-${dir}`;
			const row = rows.get(tag);
			if (!row) {
				missing.push(`<${tag}>`);
				continue;
			}
			const observed = /static observedAttributes = \[([^\]]*)\]/.exec(source)?.[1] ?? '';
			const attrs = new Set([
				...[...observed.matchAll(/'([\w-]+)'/g)].map((m) => m[1]),
				...[...source.matchAll(/this\.(?:get|has)Attribute\('([\w-]+)'\)/g)].map((m) => m[1]),
			]);
			for (const attr of attrs) if (!row.includes(`\`${attr}\``)) missing.push(`<${tag}> ${attr}`);
		}
		assert.deepEqual(missing, [], 'add these to the catalogue in components/README.md');
	});

	it('every guide in docs/ is linked from docs/README.md', () => {
		const index = read('docs/README.md');
		const unlinked = readdirSync(resolve(ROOT, 'docs'))
			.filter((f) => f.endsWith('.md') && f !== 'README.md')
			.filter((f) => !index.includes(`(./${f})`) && !index.includes(`(${f})`));
		assert.deepEqual(unlinked, []);
	});

	it('every skill is listed in AGENTS.md and docs/README.md, and Claude Code finds them', () => {
		const skills = readdirSync(resolve(ROOT, '.agents/skills')).filter((d) =>
			existsSync(resolve(ROOT, '.agents/skills', d, 'SKILL.md'))
		);
		assert.ok(skills.length, 'no skills found');
		const agents = read('AGENTS.md');
		const index = read('docs/README.md');
		const missing = skills.flatMap((s) => [
			...(agents.includes(`\`${s}\``) ? [] : [`AGENTS.md: ${s}`]),
			...(index.includes(`\`${s}\``) ? [] : [`docs/README.md: ${s}`]),
		]);
		assert.deepEqual(missing, []);
		for (const s of skills) {
			const name = /^name:\s*(.+)$/m.exec(read(`.agents/skills/${s}/SKILL.md`))?.[1].trim();
			assert.equal(name, s, `.agents/skills/${s}/SKILL.md names itself "${name}"`);
		}
		assert.equal(
			realpathSync(resolve(ROOT, '.claude/skills')),
			realpathSync(resolve(ROOT, '.agents/skills')),
			'.claude/skills must be a link to .agents/skills'
		);
	});

	it('CLAUDE.md is a shim that imports AGENTS.md', () => {
		assert.match(read('CLAUDE.md'), /^@AGENTS\.md$/m);
	});

	it('every relative link in the Markdown resolves, anchors included', () => {
		const broken = [];
		const anchorCache = new Map();
		const anchorsOf = (file) => {
			if (!anchorCache.has(file)) anchorCache.set(file, anchors(readFileSync(file, 'utf8')));
			return anchorCache.get(file);
		};
		for (const file of markdownFiles()) {
			const text = read(file)
				.replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, '')
				.replace(/`[^`\n]*`/g, '');
			for (const [, target] of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
				if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(target)) continue; // external, mailto:, data:
				const [path, anchor] = target.split('#');
				const abs = path ? resolve(ROOT, dirname(file), decodeURI(path)) : resolve(ROOT, file);
				if (!existsSync(abs)) {
					broken.push(`${file}: ${target}`);
					continue;
				}
				if (anchor && abs.endsWith('.md') && statSync(abs).isFile() && !anchorsOf(abs).has(anchor))
					broken.push(`${file}: ${target} (no such heading)`);
			}
		}
		assert.deepEqual(broken, []);
	});
});

describe('slug', () => {
	it("matches GitHub's heading anchors", () => {
		assert.equal(slug('The `deck.config.js` schema'), 'the-deckconfigjs-schema');
		assert.equal(slug('npm scripts'), 'npm-scripts');
		assert.equal(slug('1. Layout & tiers'), '1-layout--tiers');
	});
});
