# Project guide

Russian-language interactive map of Japan's 47 prefectures and curated YouTube episodes. See [README.md](README.md) for Node.js 24 setup, catalog editing and GitHub Pages deployment.

Use `npm ci` and `npm run dev` for development. Run `npm test` and `npm run build` before publishing. Keep the site static and paths relative for GitHub Pages.

## Architecture

- `index.html` and `styles.css` define the page. Vite loads the TypeScript entry point `src/main.ts`.
- `src/catalog.ts` validates `data/videos.json` and groups episodes by the keys in `data/prefectures.json`. Count distinct videos separately from visited prefectures. Preserve multi-prefecture episodes and manual assignments.
- Each release needs a `publishedAt` timestamp. The timeline uses Japan time and sorts by publication, preserving the normal catalog order outside history. `src/explore.ts` handles search, filtering, regional counts and snapshots. `src/components/explorer.ts` manages the controls, playback and URL fragments. Keep SVG slugs stable for shared links.
- `scripts/fetch_videos_yt.py` writes an independent title-filtered export to the root `videos.json`. It can omit curated episodes. Do not replace the catalog with that export.
- `src/map/map.ts` imports the trusted local `japan-map-real.svg` inline. SVG classes match catalog keys. Keep the original SVG transforms inside the D3 zoom layer. Region styles live in `src/map/prefectures.css`.
- `src/map/zoom.ts` uses D3 Zoom for gestures, controls and animated focus. `src/components/overlays.ts` uses Floating UI for desktop previews and tooltips, and a modal bottom sheet on small screens. `src/components/statistics.ts` renders counters.
- Run `npm run build` before `npm run test:browser`. Playwright tests exercise the production preview with external requests mocked.
- `src/effects/intro.ts` runs a GSAP timeline from north to south in SVG code order. `src/effects/seasons.ts` manages a single Canvas 2D loop, dynamically loading fireworks from July 15 to September 15 or particles otherwise. Respect changes to reduced motion and document visibility.
- `.github/workflows/deploy.yml` tests and builds with Vite. Only the production output in `dist/` is deployed.
