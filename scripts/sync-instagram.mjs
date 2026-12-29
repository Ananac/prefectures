import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const profile = 'jeckon_japan';
const postLimit = 6;
const endpoint = 'https://www.instagram.com/' + profile + '/embed/';

async function request(url) {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(url.hostname + ' returned HTTP ' + response.status);
    return response;
}

async function discover() {
    const html = await (await request(new URL(endpoint))).text();
    // Instagram embeds the public timeline in a JSON-encoded string.
    const start = html.indexOf('"{\\"context\\":{\\"username\\":\\"' + profile + '\\"');
    if (start < 0) throw new Error('Public profile missing from embed (' + html.length + ' chars)');
    const end = html.slice(start + 1).search(/(?<!\\)"/);
    if (end < 0) throw new Error('Incomplete Instagram response');
    const payload = JSON.parse(JSON.parse(html.slice(start, start + end + 2)));
    const media = payload.context.graphql_media ?? payload.graphql_media;
    if (!media?.length) throw new Error('Empty timeline');
    return media.map(entry => entry.shortcode_media)
        .sort((a, b) => b.taken_at_timestamp - a.taken_at_timestamp);
}

async function convertPhoto(photo) {
    const url = new URL(photo.display_url);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.cdninstagram.com')) {
        throw new Error('Unexpected photo host');
    }
    const response = await request(url);
    const type = response.headers.get('content-type');
    const data = await response.arrayBuffer();
    if (!type?.startsWith('image/') || !data.byteLength) throw new Error('Invalid photo response');
    return sharp(data, { limitInputPixels: 40_000_000 })
        .rotate().resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
}


const directory = 'public/overlay/instagram';
const dryRun = process.argv.includes('--dry-run');
const locationNames = new Map([
    ['小樽', 'Отару'],
    ['北海道神宮', 'Саппоро'],
    ['松島', 'Мацусима'],
    ['仙台大觀音', 'Сендай'],
    ['Osaka, Japan', 'Осака'],
    ['天橋立', 'Аманохасидатэ'],
]);
const albums = [];
const files = new Set();
const downloads = new Map();
const posts = await discover();
for (const post of posts) {
    const code = post.shortcode;
    if (!/^[\w-]+$/.test(code) || !Number.isFinite(post.taken_at_timestamp)) {
        throw new Error('Invalid Instagram post');
    }
    if (albums.some(album => album.code === code)) throw new Error('Duplicate Instagram post');
    const frames = post.edge_sidecar_to_children?.edges.map(edge => edge.node) ?? [post];
    const photos = [];
    for (const [index, frame] of frames.entries()) {
        if (frame.is_video === true) continue;
        if (frame.is_video !== false || !/^\d+$/.test(frame.id)) throw new Error('Invalid media');
        const file = frame.id + '.webp';
        files.add(file);
        photos.push({ file, position: index + 1 });
        if (!existsSync(directory + '/' + file)) downloads.set(file, frame);
    }
    if (!photos.length) continue;
    const text = post.edge_media_to_caption?.edges[0]?.node.text ?? '';
    const caption = text.replace(/(?:\s*#[\p{L}\p{M}\p{N}_]+)+\s*$/u, '').trim();
    const location = post.location?.name?.trim() || '';
    albums.push({ code, city: locationNames.get(location) ?? location, caption, photos });
    console.log(code, photos.length, 'photos, skipped videos:', frames.length - photos.length);
    if (albums.length === postLimit) break;
}
if (posts.length < postLimit || !albums.length) throw new Error('Incomplete timeline; keeping previous gallery');

// Finish every download and decode before replacing the published selection.
const converted = new Map();
for (const [file, frame] of downloads) converted.set(file, await convertPhoto(frame));
console.log('Photos:', files.size, 'New downloads:', converted.size);
if (!dryRun) {
    mkdirSync(directory, { recursive: true });
    for (const [file, image] of converted) writeFileSync(directory + '/' + file, image);
    writeFileSync(directory + '/albums.json', JSON.stringify(albums, null, 2) + '\n');
    for (const file of readdirSync(directory)) {
        if (/^\d+\.webp$/.test(file) && !files.has(file)) unlinkSync(directory + '/' + file);
    }
}
