# Project guide

Russian-language interactive map of Japan's 47 prefectures and curated YouTube episodes.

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

## Development and publication

- Use Node.js 24 with npm. Run `npm run check` for TypeScript checks and `npm run preview` to serve the built site.
- Install Chromium with `npx playwright install chromium` or select an installed Edge in PowerShell with `$env:BROWSER_CHANNEL = 'msedge'`.
- Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. Pull requests run tests and build. Pushes to `main` and manual runs on `main` also deploy. Keep `dist/` out of Git.

## YouTube catalog

- Add entries to [data/videos.json](data/videos.json) in display order, newest first. Use the YouTube video ID, exact title, all matching keys from [data/prefectures.json](data/prefectures.json), and an ISO 8601 publication time with timezone. Example from the catalog

```json
{
  "id": "aefbNT6BJIw",
  "title": "Проект 47 префектур: Яманаси/Сидзуока (Хаякава/Аокигахара)",
  "prefectures": ["yamanashi", "shizuoka"],
  "publishedAt": "2023-05-30T08:08:03Z"
}
```

- Run `npm run audit:videos` to compare title recognition against curated assignments. An optional JSON array passed via `npm run audit:videos -- path/to/sample.json` accepts `id`, `title` and optional `description`. Compare full sets of prefectures by video ID.
- For an independent export, install `yt-dlp` and run `python scripts/fetch_videos_yt.py https://www.youtube.com/@Tjeckon/videos`. This overwrites only the root export.
- [Sync YouTube episodes](.github/workflows/sync-youtube.yml) requires Actions secrets `YOUTUBE_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN`. Set the repository variable `YOUTUBE_SYNC_ENABLED=true` to enable writes and scheduled checks at 00:17, 06:17, 12:17 and 18:17 UTC. Remove it to disable both. The publish job needs write access to contents, issues and actions. It pushes to `main` and dispatches the Pages workflow.
- Review ambiguous matches and possible Shorts in Issues. To approve, add the episode manually before closing the issue. To reject, just close it. The sync considers closed bot issues when skipping previously reviewed video IDs.

## Twitch integration

- Register a confidential app in the [Twitch Developer Console](https://dev.twitch.tv/console/apps) with two-factor authentication enabled. The required OAuth redirect URL can be `http://localhost:3000` for the client credentials flow.
- Run `npm run build:worker` to bundle [worker/twitch.ts](worker/twitch.ts) and the offline boundaries into `worker/dist/twitch.js`. Deploy this single ES module separately to Cloudflare Workers. The Pages workflow does not publish it. Keep the dataset credit in the bundle. Store `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` as Worker secrets only.
- For a live Jeckon session the Worker checks the public RTIRL feed. Never log, persist or return raw coordinates. Only `rtirl.available` and `rtirl.prefecture` leave the Worker. A fresh public fix can exist outside the polygons, so the map switch depends on availability alone. Missing, hidden, malformed, previous-session or expired fixes must not suppress Twitch metadata. The edge cache lasts at most 60 seconds, capped by the remaining two-minute freshness window. See [worker/GEOGRAPHY.md](worker/GEOGRAPHY.md).
- The frontend polls [the status endpoint](https://prefectures-twitch.6ananas9.workers.dev/twitch/status) once per minute while visible. To change it, set `VITE_TWITCH_STATUS_URL` to the full public endpoint including `/twitch/status` in `.env.local` or GitHub Actions repository variables. Restart Vite or rebuild Pages after a change.
