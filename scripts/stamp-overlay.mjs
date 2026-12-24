import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

// A Git tree ID changes only when files inside the overlay change.
const version = execFileSync('git', ['rev-parse', 'HEAD:public/overlay'], { encoding: 'utf8' }).trim();
const path = 'dist/overlay/index.html';
const html = readFileSync(path, 'utf8');
if (!html.includes('__OVERLAY_VERSION__')) throw new Error('Missing OBS revision marker');
writeFileSync(path, html.replace('__OVERLAY_VERSION__', version)
    .replaceAll(/\.\/[\w-]+\.png/g, asset => asset + '?v=' + version));
writeFileSync('dist/overlay/version.json', JSON.stringify({ version }));
