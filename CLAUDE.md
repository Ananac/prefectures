# Project guide

Russian-language interactive map of Japan's 47 prefectures and curated YouTube episodes. See [README.md](README.md) for Node.js 24 setup, catalog editing and GitHub Pages deployment.

Use `npm ci` and `npm run dev` for development. Run `npm test` and `npm run build` before publishing. Keep the site static and paths relative for GitHub Pages.

## Architecture

- `index.html` and `styles.css` define the page. Vite loads the TypeScript entry point `src/main.ts`.
- `src/catalog.ts` validates `data/videos.json` and groups episodes by the keys in `data/prefectures.json`. Count distinct videos separately from visited prefectures. Preserve multi-prefecture episodes and manual assignments.
- `scripts/fetch_videos_yt.py` writes an independent title-filtered export to the root `videos.json`. It can omit curated episodes. Do not replace the catalog with that export.
- `src/map/map.ts` binds the embedded `japan-map-real.svg` after load or immediately when already complete. Keep the object in its zoom wrapper to avoid reloading its document. SVG classes match catalog keys. The embedded document uses `src/map/prefectures.css`.
- `src/map/zoom.ts` handles wheel, drag, pinch and controls. `src/components/overlays.ts` converts SVG coordinates into viewport positions for tooltips and previews. `src/components/statistics.ts` renders counters.
- `src/effects/intro.ts` runs the GSAP timeline. `src/effects/seasons.ts` picks a seasonal effect or a URL override. Fireworks use Canvas 2D from July 15 through September 15. Other seasons dynamically load Pixi.js. Respect reduced motion.
- `.github/workflows/deploy.yml` tests and builds with Vite. Only the production output in `dist/` is deployed.
