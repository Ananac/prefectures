import { readFileSync } from 'node:fs';
import videos from '../data/videos.json' with { type: 'json' };
import { inferPrefecture } from '../src/twitch-location.ts';
import { recognizeVideo } from './recognize-video.ts';

const reference = new Map(videos.map(v => [v.id, [...v.prefectures].sort().join(',')]));
type Entry = { id: string; title: string; description?: string };
const input: Entry[] = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : videos;
const seen = new Set<string>();
const totals = { known: 0, other: 0, baselineExact: 0, candidatesExact: 0, titleMarker: 0,
    descriptionMarker: 0, correctAdds: 0, wrongAdds: 0, review: 0, missed: 0, otherSkipped: 0 };

for (const { id, title, description } of input) {
    if (!id || !title || seen.has(id)) throw new Error('Missing title/ID or duplicate ID: ' + id);
    seen.add(id);
    const expected = reference.get(id);
    const { decision, source, prefectures } = recognizeVideo(title, description);
    const exact = expected === prefectures.join(',');
    if (expected) {
        totals.known++;
        if (inferPrefecture(title) === expected) totals.baselineExact++;
        if (exact) totals.candidatesExact++;
        if (source === 'title') totals.titleMarker++;
        if (source === 'description') totals.descriptionMarker++;
    } else totals.other++;
    if (decision === 'add') exact ? totals.correctAdds++ : totals.wrongAdds++;
    else if (decision === 'review') totals.review++;
    else if (expected) totals.missed++;
    else totals.otherSkipped++;
    if (decision === 'review' || (decision === 'add' && !exact) || (decision === 'skip' && expected)) {
        console.log({ id, title, expected, decision, prefectures });
    }
}
console.table({ ...totals, absent: reference.size - totals.known });
