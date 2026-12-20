// `deck import` (scripts/lib/mddoc-import.js): md-doc slide decks -> slides/ files.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { localImages, parseDeck, planImport, renderSlide } from './mddoc-import.js';

const DECK = `---
title: Nova — Q2
product: Nova
date: July 2026
---

# Nova — Q2

## Agenda

- Highlights

<!-- notes: Keep it short. -->

<!-- slide: section background=#1b4f72 -->

# The Numbers

<!-- slide: stat -->

## Q2 Highlights

- **47%** revenue growth
- **12.4k** workspaces

<!-- slide: columns -->

## Wins vs. Watch-outs

**Shipped**

- Ingestion

<!-- col -->

**Watch**

- Backlog

<!-- slide: quote -->

> Two days to twenty minutes.

— VP Data, Stormfront

<!-- slide: image -->

## Pipeline

\`\`\`mermaid
flowchart LR
    A --> B
\`\`\`

# Part Two

<!-- slide: center background=#000000 -->

**Questions?**
`;

describe('parseDeck', () => {
	const { slides, meta, warnings } = parseDeck(DECK);
	it('splits like md-doc: title, H2 slides, directives that the next heading names, later H1 sections', () => {
		assert.deepEqual(
			slides.map((s) => [s.kind, s.layout, s.title]),
			[
				['title', '', 'Nova — Q2'],
				['content', '', 'Agenda'],
				['section', 'section', 'The Numbers'],
				['content', 'stat', 'Q2 Highlights'],
				['content', 'columns', 'Wins vs. Watch-outs'],
				['content', 'quote', ''],
				['content', 'image', 'Pipeline'],
				['section', '', 'Part Two'],
				['content', 'center', ''],
			]
		);
		assert.equal(meta.product, 'Nova');
		assert.deepEqual(warnings, []);
	});
	it('collects notes and backgrounds, and keeps fenced code intact', () => {
		assert.deepEqual(slides[1].notes, ['Keep it short.']);
		assert.equal(slides[2].background, '#1b4f72');
		assert.ok(slides[6].body.includes('    A --> B'));
	});
	it('does not split on headings inside a code fence', () => {
		const { slides: s } = parseDeck('## One\n\n```md\n## not a slide\n```\n');
		assert.equal(s.length, 1);
	});
	it('honours slide_split and warns on unknown layouts', () => {
		const h1 = parseDeck('---\nslide_split: h1\n---\n# A\n\n## stays\n\n# B\n');
		assert.deepEqual(
			h1.slides.map((s) => s.title),
			['A', 'B']
		);
		const marker = parseDeck(
			'---\nslide_split: marker\n---\n## a\n\n## b\n\n<!-- slide -->\n\n## c\n'
		);
		assert.equal(marker.slides.length, 2);
		const bad = parseDeck('<!-- slide: sparkles -->\n\n## X\n');
		assert.match(bad.warnings[0], /unknown layout "sparkles"/);
		assert.equal(bad.slides[0].layout, '');
	});
	it('makes a title slide from `title` when there is no H1, and resolves {{ variables }}', () => {
		const { slides: s } = parseDeck(
			'---\ntitle: From meta\nversion: 2\n---\n## Release {{ version }}\n'
		);
		assert.deepEqual(
			s.map((x) => [x.kind, x.title]),
			[
				['title', 'From meta'],
				['content', 'Release 2'],
			]
		);
	});
});

describe('renderSlide', () => {
	const { slides, meta } = parseDeck(DECK);
	const text = slides.map((s) => renderSlide(s, meta));
	it('title slide carries product and date', () => {
		assert.equal(text[0], '# Nova — Q2\n\n<p class="text-muted">Nova · July 2026</p>\n');
	});
	it('notes become Reveal notes; backgrounds become slide attributes', () => {
		assert.match(text[1], /\nNote:\nKeep it short\.\n$/);
		assert.match(text[2], /^<!-- \.slide: data-background-color="#1b4f72" -->\n\n# The Numbers\n$/);
	});
	it('stat bullets become .box tiles with a .stat number', () => {
		assert.match(
			text[3],
			/<div class="flex-cols">\n<div class="box"><span class="stat">47%<\/span>revenue growth<\/div>/
		);
	});
	it('columns split on <!-- col --> into .flex-cols with Markdown still parsed', () => {
		assert.match(
			text[4],
			/<div class="flex-cols">\n\n<div>\n\n\*\*Shipped\*\*\n\n- Ingestion\n\n<\/div>\n\n<div>\n\n\*\*Watch\*\*/
		);
		assert.doesNotMatch(text[4], /<!-- col -->/);
	});
	it('quote becomes blockquote.quote with a cite', () => {
		assert.match(
			text[5],
			/<blockquote class="quote">\n\nTwo days to twenty minutes\.\n\n<cite>— VP Data, Stormfront<\/cite>/
		);
	});
	it('image and center layouts are centred; Mermaid fences get a label', () => {
		assert.match(text[6], /<div class="text-center">\n\n```mermaid label="Pipeline"\n/);
		assert.match(
			text[8],
			/data-background-color="#000000"[\s\S]*<div class="text-center">\n\n\*\*Questions\?\*\*/
		);
	});
});

describe('planImport and images', () => {
	it('numbers files in steps of 10 from startMajor, with unique slugs from titles or first words', () => {
		const parsed = parseDeck(
			'# T\n\n## Same\n\n## Same\n\n<!-- slide: quote -->\n\n> Short and sweet quote here today\n'
		);
		const plan = planImport(parsed, { startMajor: 40, takenSlugs: new Set(['same']) });
		assert.deepEqual(
			plan.map((p) => p.file),
			['040-title.md', '050-same-2.md', '060-same-3.md', '070-short-and-sweet-quote-here.md']
		);
	});
	it('finds local images only', () => {
		assert.deepEqual(
			localImages('![a](img/x.png) ![b](https://e.com/y.png) <img src="z.svg"> ![c](/abs.png)'),
			['img/x.png', 'z.svg']
		);
	});
});
