import videos from '../data/videos.json' with { type: 'json' };

import { get, uploadsPlaylist } from './youtube.ts';

const playlistId = await uploadsPlaylist();
const uploads = await get('playlistItems', {
    playlistId, part: 'snippet,contentDetails', maxResults: '10',
});
if (!uploads.items?.length) throw Error('No public uploads returned');
const known = new Set(videos.map(video => video.id));
for (const { snippet, contentDetails } of uploads.items) {
    const videoId = contentDetails?.videoId;
    if (!videoId || !snippet?.title || typeof snippet.description !== 'string') {
        throw Error('Incomplete video metadata');
    }
    console.log(videoId, known.has(videoId) ? 'in catalog' : 'not in catalog');
}
