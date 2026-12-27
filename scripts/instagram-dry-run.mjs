import { appendFileSync } from 'node:fs';

const profile = 'jeckon_japan';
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

async function checkPhoto(photo) {
    const url = new URL(photo.display_url);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.cdninstagram.com')) {
        throw new Error('Unexpected photo host');
    }
    const response = await request(url);
    const type = response.headers.get('content-type');
    const data = await response.arrayBuffer();
    if (!type?.startsWith('image/') || !data.byteLength) throw new Error('Invalid photo response');
    return data.byteLength;
}

const posts = await discover();
console.log('Timeline posts:', posts.length);
let albums = 0, downloaded = 0, skipped = 0, bytes = 0, failures = 0;
for (const post of posts) {
    const frames = post.edge_sidecar_to_children?.edges.map(edge => edge.node) ?? [post];
    const photos = frames.filter(frame => frame.is_video === false);
    skipped += frames.length - photos.length;
    if (!photos.length) continue;
    const date = new Date(post.taken_at_timestamp * 1000).toISOString();
    console.log(date, post.shortcode, photos.length, 'photos');
    for (const photo of photos) {
        try {
            bytes += await checkPhoto(photo);
            downloaded++;
        } catch (error) {
            console.error(post.shortcode, error.message);
            failures++;
        }
    }
    if (++albums === 3) break;
}
const summary = [
    'Albums: ' + albums, 'Photos downloaded: ' + downloaded, 'Skipped videos: ' + skipped,
    'Bytes: ' + bytes, 'Failures: ' + failures,
].join(' | ');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
if (!downloaded || failures) process.exitCode = 1;
