// `deck import`: turns an md-doc-pipeline slide deck (one Markdown file, split
// into slides by headings and <!-- slide: ... --> directives - md-doc's
// handbook#slides) into one portable .md slide per slide in slides/. The same
// source then builds a PowerPoint in md-doc and a reveal.js deck here.
//
//   first # H1 (or `title`)  -> title slide (product / author / date underneath)
//   later # H1               -> section slide
//   ## H2                    -> content slide       (slide_split: h2 | h1 | marker)
//   <!-- slide -->           -> new slide
//   <!-- slide: LAYOUT background=#hex -->  -> new slide; the next heading titles it
//   <!-- notes: ... -->      -> speaker notes (Reveal's "Note:")
//
// Layouts map onto deck.css: columns -> .flex-cols (<!-- col --> divides),
// stat -> .box tiles with a .stat number, quote -> blockquote.quote + <cite>,
// image / center -> .text-center, section -> a section slide. Unknown layouts
// fall back to a plain slide with a warning, as in md-doc.
import YAML from 'yaml';
import { MAJOR_STEP, formatSlideFilename, kebabCase } from './slide-files.js';

const LAYOUTS = new Set(['section', 'columns', 'stat', 'quote', 'image', 'center']);
const DIRECTIVE = /^<!--\s*slide(?::\s*([\s\S]*?))?\s*-->\s*$/;
const NOTES = /^<!--\s*notes:\s*([\s\S]*?)\s*-->\s*$/;
const FENCE = /^(```|~~~)/;

/** Splits YAML front matter from the body: { meta, body }. */
export function splitFrontMatter(text) {
	const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	if (!m) return { meta: {}, body: text };
	return { meta: YAML.parse(m[1]) || {}, body: text.slice(m[0].length) };
}

/** `{{ key }}` replaced from `vars` (md-doc's Jinja variables); unknown ones are left as written. */
function substitute(text, vars) {
	return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (all, key) =>
		vars[key] != null ? String(vars[key]) : all
	);
}

/** Parses directive arguments: "stat background=#1b4f72" -> { layout, background }. */
function parseDirective(args = '') {
	const out = { layout: '', background: '' };
	for (const part of args.trim().split(/\s+/).filter(Boolean)) {
		const kv = part.match(/^background=(.+)$/);
		if (kv) out.background = kv[1];
		else if (!out.layout) out.layout = part.toLowerCase();
	}
	return out;
}

/**
 * md-doc deck text -> { meta, slides: [{ kind, layout, background, title, body, notes }], warnings }.
 * kind is 'title' | 'section' | 'content'.
 */
export function parseDeck(text) {
	const { meta, body } = splitFrontMatter(text.replace(/\r\n/g, '\n'));
	const split = String(meta.slide_split || 'h2').toLowerCase();
	const lines = substitute(body, meta).split('\n');
	const slides = [];
	const warnings = [];
	/** @type {{ kind: string, layout: string, background: string, title: string, body: string[], notes: string[] } | null} */
	let cur = null;
	let pendingTitle = false; // a directive opened this slide; the next heading names it
	let inFence = false;
	let sawTitle = false;

	const open = (props) => {
		const slide = {
			kind: 'content',
			layout: '',
			background: '',
			title: '',
			body: [],
			notes: [],
			...props,
		};
		slides.push(slide);
		return slide;
	};

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (FENCE.test(line.trim())) inFence = !inFence;
		if (inFence || FENCE.test(line.trim())) {
			(cur ??= open({})).body.push(line);
			continue;
		}
		// a multi-line comment: gather it before matching
		let block = line;
		if (/^\s*<!--/.test(line) && !/-->/.test(line)) {
			while (i + 1 < lines.length && !/-->/.test(block)) block += '\n' + lines[++i];
		}
		const trimmed = block.trim();
		const directive = trimmed.match(DIRECTIVE);
		if (directive) {
			const { layout, background } = parseDirective(directive[1]);
			if (layout && !LAYOUTS.has(layout))
				warnings.push(`unknown layout "${layout}" - imported as a plain slide`);
			cur = open({
				kind: layout === 'section' ? 'section' : 'content',
				layout: LAYOUTS.has(layout) ? layout : '',
				background,
			});
			pendingTitle = true;
			continue;
		}
		const notes = trimmed.match(NOTES);
		if (notes) {
			(cur ??= open({})).notes.push(notes[1]);
			continue;
		}
		const h = trimmed.match(/^(#{1,2})\s+(.+?)\s*#*$/);
		if (h) {
			const level = h[1].length;
			const title = h[2];
			if (pendingTitle && cur && !cur.title) {
				cur.title = title;
				if (level === 1 && !cur.layout && !sawTitle && slides.length === 1) cur.kind = 'title';
				else if (level === 1 && !cur.layout) cur.kind = 'section';
				pendingTitle = false;
				if (cur.kind === 'title') sawTitle = true;
				continue;
			}
			const splits = split === 'marker' ? false : level === 1 || split === 'h2';
			if (splits) {
				if (level === 1) {
					cur = open({ kind: sawTitle ? 'section' : 'title', title });
					sawTitle = true;
				} else cur = open({ title });
				continue;
			}
		}
		if (/^<!--[\s\S]*-->$/.test(trimmed) && !/^<!--\s*col\s*-->$/.test(trimmed)) continue; // pagebreak etc.
		if (!cur) {
			if (!trimmed) continue;
			cur = open({});
		}
		cur.body.push(block);
	}

	// md-doc: a deck with a `title` and no leading H1 still opens with a title slide
	if (meta.title && !(slides[0]?.kind === 'title'))
		slides.unshift({
			kind: 'title',
			layout: '',
			background: '',
			title: String(meta.title),
			body: [],
			notes: [],
		});
	for (const s of slides) {
		while (s.body.length && !s.body[0].trim()) s.body.shift();
		while (s.body.length && !s.body.at(-1).trim()) s.body.pop();
	}
	return {
		meta,
		slides: slides.filter((s) => s.title || s.body.length || s.notes.length),
		warnings,
	};
}

const blocks = (lines) =>
	lines
		.join('\n')
		.split(/\n{2,}/)
		.map((b) => b.trim())
		.filter(Boolean);

/** A wrapper div whose Markdown content is still parsed (blank lines around it). */
const wrap = (cls, inner) => `<div class="${cls}">\n\n${inner}\n\n</div>`;

function renderColumns(body) {
	const cols = body
		.join('\n')
		.split(/^\s*<!--\s*col\s*-->\s*$/m)
		.map((c) => c.trim());
	return wrap('flex-cols', cols.map((c) => `<div>\n\n${c}\n\n</div>`).join('\n\n'));
}

function renderStat(body) {
	const tiles = [];
	const rest = [];
	for (const line of body) {
		const m = line.match(/^\s*[-*+]\s+\*\*(.+?)\*\*\s*(.*)$/);
		if (m) tiles.push(`<div class="box"><span class="stat">${m[1]}</span>${m[2]}</div>`);
		else if (line.trim()) rest.push(line);
	}
	const grid = tiles.length ? `<div class="flex-cols">\n${tiles.join('\n')}\n</div>` : '';
	return [rest.join('\n'), grid].filter(Boolean).join('\n\n');
}

function renderQuote(body) {
	const quote = [];
	let cite = '';
	const other = [];
	for (const block of blocks(body)) {
		if (block.startsWith('>'))
			quote.push(
				block
					.split('\n')
					.map((l) => l.replace(/^>\s?/, ''))
					.join('\n')
			);
		else if (/^(—|--|-)\s/.test(block)) cite = block.replace(/^(—|--|-)\s*/, '');
		else other.push(block);
	}
	const citeHtml = cite ? `\n\n<cite>— ${cite}</cite>` : '';
	return [
		...other,
		`<blockquote class="quote">\n\n${quote.join('\n\n')}${citeHtml}\n\n</blockquote>`,
	].join('\n\n');
}

/** One slide as the text of a framework .md slide file. */
export function renderSlide(slide, meta = {}) {
	const out = [];
	const attrs = [];
	if (slide.background) attrs.push(`data-background-color="${slide.background}"`);
	if (attrs.length) out.push(`<!-- .slide: ${attrs.join(' ')} -->`, '');
	const level = slide.kind === 'content' ? '##' : '#';
	if (slide.title) out.push(`${level} ${slide.title}`, '');
	if (slide.kind === 'title') {
		const by = [meta.product, meta.author, meta.date].filter(
			(v) => v != null && v !== '' && String(v) !== slide.title
		);
		if (by.length) out.push(`<p class="text-muted">${by.join(' · ')}</p>`, '');
	}
	// <deck-mermaid> needs a label for screen readers (deck check); md-doc has none, so use the slide title
	const label = (slide.title || 'Diagram').replace(/"/g, "'");
	slide = {
		...slide,
		body: slide.body.map((l) =>
			/^\s*(```|~~~)mermaid\s*$/.test(l) ? `${l.trimEnd()} label="${label}"` : l
		),
	};
	let body = slide.body.join('\n');
	if (slide.layout === 'columns') body = renderColumns(slide.body);
	else if (slide.layout === 'stat') body = renderStat(slide.body);
	else if (slide.layout === 'quote') body = renderQuote(slide.body);
	else if ((slide.layout === 'image' || slide.layout === 'center') && body.trim())
		body = wrap('text-center', body);
	if (body.trim()) out.push(body, '');
	if (slide.notes.length) out.push('Note:', slide.notes.join('\n\n'), '');
	return (
		out
			.join('\n')
			.replace(/\n{3,}/g, '\n\n')
			.trimEnd() + '\n'
	);
}

/** Local image paths in a slide's Markdown or HTML (not URLs, data: or root-absolute). */
export function localImages(text) {
	const found = new Set();
	for (const m of text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g))
		found.add(m[1]);
	for (const m of text.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)) found.add(m[1]);
	return [...found].filter((p) => !/^([a-z]+:|\/|#)/i.test(p));
}

/**
 * The files to write: [{ file, text, title }]. `startMajor` is the first slide's number;
 * slugs are unique against `takenSlugs` (a Set, updated).
 */
export function planImport(parsed, { startMajor = 0, takenSlugs = new Set() } = {}) {
	return parsed.slides.map((slide, i) => {
		const words = (slide.title || slide.body.join(' ').replace(/<[^>]+>|[*_`>#\[\]()!-]/g, ' '))
			.trim()
			.split(/\s+/)
			.slice(0, 5)
			.join(' ');
		const base = slide.kind === 'title' ? 'title' : kebabCase(words) || `slide-${i + 1}`;
		let slug = base;
		for (let n = 2; takenSlugs.has(slug); n++) slug = `${base}-${n}`;
		takenSlugs.add(slug);
		const file = formatSlideFilename({
			major: startMajor + i * MAJOR_STEP,
			minor: null,
			slug,
			ext: 'md',
		});
		return { file, slug, title: slide.title || slug, text: renderSlide(slide, parsed.meta) };
	});
}
