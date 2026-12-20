// Ambient types for `npm run typecheck` (tsconfig.checkjs.json): the globals the
// framework's JavaScript reads, and Vite's import.meta additions.
/// <reference types="vite/client" />

interface Window {
	/** The running Reveal deck (src/main.js). */
	Reveal: any;
	/** Alpine.js, once a slide or component has loaded it (src/lib/alpine.js). */
	Alpine: any;
	/** The slide camera API (src/lib/slide-camera.js). */
	slideCamera: any;
}

declare module '*.css';
