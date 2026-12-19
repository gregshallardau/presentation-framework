// The agent skills pack in .agents/skills/ stays in step with the handbook -
// the counterpart of md-doc-pipeline's tests/test_skills_pack.py.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import YAML from 'yaml';
import {
	GENERATED,
	PACK,
	ROOT,
	SKILLS_DIR,
	WHOLE_FILES,
	collisions,
	stale,
	uncoveredLines,
	unpackedSections,
} from '../build-skills.js';

const skillDirs = () =>
	readdirSync(SKILLS_DIR)
		.filter((d) => existsSync(join(SKILLS_DIR, d, 'SKILL.md')))
		.sort();

const frontmatter = (skill) => {
	const text = readFileSync(join(SKILLS_DIR, skill, 'SKILL.md'), 'utf8');
	const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
	assert.ok(m, `${skill}: SKILL.md has no frontmatter`);
	return { meta: YAML.parse(m[1]), body: text.slice(m[0].length) };
};

describe('skills pack', () => {
	it('references are generated from the current handbook', () => {
		const out = stale().map((p) => p.slice(ROOT.length + 1));
		assert.deepEqual(out, [], 'run `npm run skills`');
	});

	it('every handbook line is in a skill', () => {
		const missing = uncoveredLines();
		assert.deepEqual(
			missing.slice(0, 10),
			[],
			`docs/handbook.md lines in no skill: add their section to PACK in scripts/build-skills.js`
		);
	});

	it('every top-level handbook section starts a span of its own', () => {
		assert.deepEqual(unpackedSections(), [], 'add the section to PACK in scripts/build-skills.js');
	});

	it('no generated reference would overwrite a hand-written file', () => {
		assert.deepEqual(collisions(), []);
	});

	it('every skill in PACK or WHOLE_FILES has a recipe, and every recipe is packed', () => {
		const packed = new Set([...Object.keys(PACK), ...Object.keys(WHOLE_FILES)]);
		assert.deepEqual(skillDirs(), [...packed].sort());
	});

	it('SKILL.md frontmatter follows the Agent Skills format', () => {
		for (const skill of skillDirs()) {
			const { meta } = frontmatter(skill);
			assert.equal(meta.name, skill, `${skill}: name must match the folder`);
			assert.match(meta.name, /^[a-z0-9-]{1,64}$/);
			assert.ok(
				meta.description?.length > 0 && meta.description.length <= 1024,
				`${skill}: description length`
			);
			// agentskills.io: only these top-level keys, nothing tool-specific.
			for (const key of Object.keys(meta))
				assert.ok(
					['name', 'description', 'license', 'compatibility', 'metadata'].includes(key),
					`${skill}: ${key}`
				);
			assert.ok((meta.compatibility ?? '').length <= 500, `${skill}: compatibility too long`);
		}
	});

	it('SKILL.md links resolve, and every reference file is linked from its recipe', () => {
		for (const skill of skillDirs()) {
			const { body } = frontmatter(skill);
			const linked = new Set();
			for (const [, target] of body.matchAll(
				/(?<!!)\[[^\]]*\]\((?!https?:|mailto:|#)([^)#\s]+)(?:#[^)]*)?\)/g
			)) {
				const abs = resolve(SKILLS_DIR, skill, target);
				assert.ok(existsSync(abs), `${skill}/SKILL.md links to missing ${target}`);
				linked.add(abs);
			}
			const refs = join(SKILLS_DIR, skill, 'references');
			if (!existsSync(refs)) continue;
			for (const file of readdirSync(refs)) {
				assert.ok(
					linked.has(join(refs, file)),
					`${skill}/references/${file} is not linked from SKILL.md`
				);
			}
		}
	});

	it('generated references carry the header; hand-written ones do not pretend to', () => {
		const generated = new Set(
			[...Object.entries(PACK), ...Object.entries(WHOLE_FILES)].flatMap(([skill, files]) =>
				Object.keys(files).map((name) => join(SKILLS_DIR, skill, 'references', name))
			)
		);
		for (const skill of skillDirs()) {
			const refs = join(SKILLS_DIR, skill, 'references');
			if (!existsSync(refs)) continue;
			for (const file of readdirSync(refs)) {
				const path = join(refs, file);
				const marked = readFileSync(path, 'utf8').startsWith(GENERATED);
				assert.equal(marked, generated.has(path), `${skill}/references/${file}`);
			}
		}
	});

	it('the pack index lists every skill, and Claude Code finds them', () => {
		const index = readFileSync(join(SKILLS_DIR, 'README.md'), 'utf8');
		for (const skill of skillDirs())
			assert.ok(index.includes(`(${skill}/SKILL.md)`), `README.md: ${skill}`);
		assert.equal(realpathSync(join(ROOT, '.claude/skills')), realpathSync(SKILLS_DIR));
		assert.ok(existsSync(dirname(SKILLS_DIR)));
	});
});
