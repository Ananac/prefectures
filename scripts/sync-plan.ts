import { createCatalog, type Video } from '../src/catalog.ts';
import { recognizeVideo } from './recognize-video.ts';
import { channelId, get, uploadsPlaylist } from './youtube.ts';
import { parse, predict, qwen, singlePrompt } from './classifier.ts';

export interface Upload {
    id: string;
    snippet: { channelId: string; title: string; description: string; publishedAt: string; liveBroadcastContent: string };
    contentDetails: { duration: string };
    status: { privacyStatus: string; uploadStatus: string };
    liveStreamingDetails?: object;
}

export interface Review {
    id: string;
    reason: string;
    dictionary: string[];
    model: string | null;
}

export interface Plan {
    additions: Video[];
    reviews: Review[];
}

export function merged(catalog: Video[], additions: Video[]) {
    const result = [...additions, ...catalog];
    createCatalog(result);
    return result;
}

export async function uploadIds() {
    const playlistId = await uploadsPlaylist();
    const ids = new Set<string>();
    let pageToken = '';
    do {
        const page = await get('playlistItems', {
            playlistId, part: 'contentDetails', maxResults: '50', ...(pageToken ? { pageToken } : {}),
        });
        for (const item of page.items) {
            const id = item.contentDetails?.videoId;
            if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id)) throw Error('Invalid upload ID');
            ids.add(id);
        }
        pageToken = page.nextPageToken;
    } while (pageToken);
    if (!ids.size) throw Error('Uploads playlist is empty');
    return [...ids];
}

export async function details(ids: string[]) {
    const items: Upload[] = [];
    for (let i = 0; i < ids.length; i += 50) {
        const page = await get('videos', {
            id: ids.slice(i, i + 50).join(','),
            part: 'snippet,status,contentDetails,liveStreamingDetails',
        });
        items.push(...page.items);
    }
    return items;
}

async function classify(title: string, description: string) {
    const body = await predict(qwen, singlePrompt, [{ number: 1, title, description }], true);
    return parse(body.choices[0].message.content, 1)[0];
}

export async function planUploads(uploads: Upload[], excluded: Set<string>, infer = classify) {
    const plan: Plan = { additions: [], reviews: [] };
    const seen = new Set(excluded);
    const skipped = { unavailable: 0, short: 0, unrelated: 0 };
    for (const { id, snippet, status, contentDetails, liveStreamingDetails } of uploads) {
        if (seen.has(id)) continue;
        seen.add(id);
        if (!/^[\w-]{11}$/.test(id) || snippet.channelId !== channelId) throw Error('Unexpected video or channel');
        if (status.privacyStatus !== 'public' || status.uploadStatus !== 'processed' ||
            snippet.liveBroadcastContent !== 'none' || liveStreamingDetails || Date.parse(snippet.publishedAt) > Date.now()) {
            skipped.unavailable++;
            continue;
        }
        const { title, description, publishedAt } = snippet;
        const rules = recognizeVideo(title, description);
        // The public API does not expose a reliable Shorts flag. Short series candidates need review.
        const duration = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(contentDetails.duration);
        const seconds = duration ? Number(duration[1] || 0) * 3600 + Number(duration[2] || 0) * 60 + Number(duration[3] || 0) : 0;
        const short = seconds <= 180 || /#shorts?\b/i.test(title + ' ' + description);
        if (!rules.source) {
            if (short) skipped.short++;
            else skipped.unrelated++;
            continue;
        }
        const dictionary = rules.prefectures;
        const model = short ? null : await infer(title, description);
        if (model && model === dictionary.join(',') && (dictionary.length === 1 || rules.source === 'title')) {
            plan.additions.push({ id, title, publishedAt, prefectures: dictionary });
        } else {
            const reason = short ? 'Короткий ролик или неизвестная длительность' :
                !dictionary.length ? 'Нет однозначной привязки по словарю' : 'Требуется сверка префектур';
            plan.reviews.push({ id, reason, dictionary, model });
        }
    }
    plan.additions.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    return { plan, skipped };
}
