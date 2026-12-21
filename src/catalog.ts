import names from '../data/prefectures.json' with { type: 'json' };
import videos from '../data/videos.json' with { type: 'json' };

export interface Video {
    id: string;
    title: string;
    publishedAt: string;
    prefectures: string[];
}

export interface Prefecture {
    name: string;
    en: string;
    ja: string;
    region: string;
    videos: Video[];
}

export function createCatalog(entries: Video[]) {
    const catalog = new Map<string, Prefecture>();
    for (const [id, metadata] of Object.entries(names)) {
        catalog.set(id, { ...metadata, videos: [] });
    }

    const ids = new Set<string>();
    for (const entry of entries) {
        const { id, title, prefectures } = entry;
        if (!Number.isFinite(Date.parse(entry.publishedAt))) throw new Error(`Invalid publication date: ${id}`);
        if (!/^[\w-]{11}$/.test(id) || !title.trim() || ids.has(id)) {
            throw new Error(`Invalid or duplicate video: ${id}`);
        }
        if (!prefectures.length || new Set(prefectures).size !== prefectures.length) {
            throw new Error(`Missing or duplicate prefecture for ${id}`);
        }
        ids.add(id);
        for (const key of prefectures) {
            const region = catalog.get(key);
            if (!region) throw new Error(`Unknown prefecture ${key} for ${id}`);
            region.videos.push(entry);
        }
    }

    const statistics = {
        totalVideos: ids.size,
        totalPrefectures: [...catalog.values()].filter(p => p.videos.length > 0).length,
    };
    return { catalog, statistics };
}

export const { catalog, statistics } = createCatalog(videos);
export const releases = [...videos].sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
export const releaseDate = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Tokyo',
});
