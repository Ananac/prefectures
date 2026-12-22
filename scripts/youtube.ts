export async function get(path: string, params: Record<string, string>) {
    const apiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (!apiKey) throw Error('Missing GitHub Actions secret YOUTUBE_API_KEY');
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

export const channelId = 'UC3di-sghKFACAaBn0O72xHg';
export async function uploadsPlaylist(): Promise<string> {
    const channel = await get('channels', { id: channelId, part: 'contentDetails' });
    const playlistId = channel.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!playlistId) throw Error('No uploads playlist found for @Tjeckon');
    return playlistId;
}
