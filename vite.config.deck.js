/**
 * App-mode build config for publishing a finished deck: `deck build`.
 * Outputs a static site to deck-dist/ (or one file in deck-single/). NOT used by `npm start`
 * (that uses vite.config.ts, Reveal's own dev server).
 */
import { defineConfig } from 'vite';
import slides from './build/vite-plugin-slides.js';
import { aliases } from './build/aliases.js';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `deck build --single-file`: one self-contained deck-single/index.html, every
// script, style, font and lazily loaded library inlined (opens from disk, emails).
const single = process.env.DECK_SINGLE_FILE === '1';

export default defineConfig({
	build: {
		outDir: single ? 'deck-single' : 'deck-dist',
		emptyOutDir: true,
		target: 'es2020',
	},
	resolve: {
		alias: aliases,
	},
	plugins: [slides(), ...(single ? [viteSingleFile({ removeViteModuleLoader: true })] : [])],
	css: {
		preprocessorOptions: {
			scss: {
				api: 'modern-compiler',
			},
		},
	},
});
