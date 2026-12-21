import { catalog, statistics } from '../catalog';

const videos = document.getElementById('video-count')!;
const visited = document.getElementById('prefecture-count')!;
const label = document.getElementById('prefecture-word')!;
const progress = document.querySelector<HTMLProgressElement>('#visit-progress')!;
const plural = new Intl.PluralRules('ru');

export function updateStatistics(fraction = 1, totals = statistics, size = catalog.size) {
    const count = Math.round(totals.totalPrefectures * fraction);
    videos.textContent = String(Math.round(totals.totalVideos * fraction));
    visited.textContent = String(count);
    const form = plural.select(count);
    label.textContent = form === 'one' ? 'префектура' : form === 'few' ? 'префектуры' : 'префектур';
    progress.max = size;
    progress.value = totals.totalPrefectures * fraction;
    progress.title = `${count} из ${size}`;
}
