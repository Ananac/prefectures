import videos from '../data/videos.json' with { type: 'json' };

const key = process.env.YOUTUBE_API_KEY?.trim();
if (!key) throw Error('Missing GitHub Actions secret YOUTUBE_API_KEY');

async function get(path: string, params: Record<string, string>, apiKey: string) {
    const url = new URL(path, 'https://www.googleapis.com/youtube/v3/');
    url.search = new URLSearchParams(params).toString();
    const response = await fetch(url, {
        headers: { 'X-Goog-Api-Key': apiKey },
        signal: AbortSignal.timeout(15000),
        redirect: 'error',
    });
    const body = await response.json();
    if (!response.ok) {
        const reason = body.error?.errors?.[0]?.reason ?? 'unknown';
        throw Error(`YouTube ${path}: HTTP ${response.status} (${reason})`);
    }
    return body;
}

const id = 'UC3di-sghKFACAaBn0O72xHg';
const channel = await get('channels', { id, part: 'contentDetails' }, key);
const playlistId = channel.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
if (!playlistId) throw Error('No uploads playlist found for @Tjeckon');
const uploads = await get('playlistItems', {
    playlistId, part: 'snippet,contentDetails', maxResults: '10',
}, key);
if (!uploads.items?.length) throw Error('No public uploads returned');
const known = new Set(videos.map(video => video.id));
for (const { snippet, contentDetails } of uploads.items) {
    const videoId = contentDetails?.videoId;
    if (!videoId || !snippet?.title || typeof snippet.description !== 'string') {
        throw Error('Incomplete video metadata');
    }
    console.log(videoId, known.has(videoId) ? 'in catalog' : 'not in catalog');
}
