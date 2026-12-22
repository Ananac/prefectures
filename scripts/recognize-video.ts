import { matchPrefectures } from '../src/twitch-location.ts';

// Additional travel vocabulary for the video series only.
const landmarks: [RegExp, string][] = [
    [/сэндай|сендай|мацусима/u, 'miyagi'],
    [/(?:expo|экспо)[\s-]*2025(?!\d)/u, 'osaka'],
    [/канадзав[аеуы]/u, 'ishikawa'],
    [/[сш]иракава[\s-]+го/u, 'gifu'],
    [/шимане|идзумо|мацуэ/u, 'shimane'],
    [/водовороты\s+наруто/u, 'tokushima'],
    [/симабара|ундзэн/u, 'nagasaki'],
    [/беппу/u, 'oita'],
];
const series = /(?<!\d)47[\s_-]*префектур(?!\p{L})/iu;

export function recognizeVideo(title: string, description = '') {
    const normalized = title.normalize('NFKC').toLowerCase();
    const candidates = new Set(matchPrefectures(normalized));
    for (const [pattern, id] of landmarks) {
        if (pattern.test(normalized)) candidates.add(id);
    }
    const source = series.test(normalized) ? 'title' : series.test(description) ? 'description' : null;
    const decision = !source ? 'skip' : candidates.size === 1 ? 'add' : 'review';
    return { decision, source, prefectures: [...candidates].sort() };
}
