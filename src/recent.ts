import type { Video } from './catalog.ts';

export const week = 7 * 24 * 60 * 60 * 1000;

export function recentReleases(chronological: Video[], now: number, demoId?: string) {
    const visited = new Set<string>();
    const recent = [];
    for (const video of chronological) {
        const age = now - Date.parse(video.publishedAt);
        if (demoId ? video.id === demoId : age >= 0 && age < week) {
            const first = video.prefectures.filter(id => !visited.has(id));
            recent.push({ video, first });
        }
        video.prefectures.forEach(id => visited.add(id));
    }
    return recent.reverse();
}
