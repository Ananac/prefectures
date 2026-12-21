import { catalog, statistics } from '../catalog';

const videos = document.getElementById('video-count')!;
const visited = document.getElementById('prefecture-count')!;
const label = document.getElementById('prefecture-word')!;
const progress = document.querySelector<HTMLProgressElement>('#visit-progress')!;
const plural = new Intl.PluralRules('ru');
progress.max = catalog.size;

export function updateStatistics(fraction = 1) {
    const count = Math.round(statistics.totalPrefectures * fraction);
    videos.textContent = String(Math.round(statistics.totalVideos * fraction));
    visited.textContent = String(count);
    const form = plural.select(count);
    label.textContent = form === 'one' ? 'префектура' : form === 'few' ? 'префектуры' : 'префектур';
    progress.value = statistics.totalPrefectures * fraction;
    progress.title = `${count} из ${catalog.size}`;
}
