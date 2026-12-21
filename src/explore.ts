import { catalog, releases, createCatalog, type Prefecture } from './catalog.ts';

export const modes = {
    all: 'Все',
    visited: 'Посещённые',
    remaining: 'Оставшиеся',
    density: 'По числу видео',
};
export type Mode = keyof typeof modes;

export function matches(place: Prefecture, mode: Mode, region: string) {
    if (region && place.region !== region) return false;
    if (mode === 'remaining') return !place.videos.length;
    if (mode === 'visited') return place.videos.length > 0;
    return true;
}

const normalize = (text: string) => text.toLowerCase().normalize('NFKC')
    .replaceAll('ё', 'е').replace(/[\s-]/g, '').replace(/(東京)都$/, '$1').replace(/[府県]$/, '');

export function search(query: string) {
    const term = normalize(query);
    return [...catalog].filter(([id, place]) =>
        [id, place.name, place.ja, place.en].some(name => normalize(name).includes(term))
    ).sort(([, a], [, b]) => a.name.localeCompare(b.name, 'ru'));
}

export function summarize(places: Prefecture[]) {
    return {
        totalPrefectures: places.filter(p => p.videos.length).length,
        totalVideos: new Set(places.flatMap(p => p.videos.map(video => video.id))).size,
    };
}

export const regions = [...new Set([...catalog.values()].map(p => p.region))].map(name => {
    const places = [...catalog.values()].filter(p => p.region === name);
    return { name, size: places.length, ...summarize(places) };
});

export function snapshot(count: number) {
    return createCatalog(releases.slice(0, count));
}
