import { publicLocation } from './rtirl.ts';

interface Env {
    TWITCH_CLIENT_ID: string;
    TWITCH_CLIENT_SECRET: string;
    TWITCH_CHANNEL?: string;
}

let token: { id: string; value: string; until: number } | undefined;
async function streams(env: Env, channel: string) {
    const id = env.TWITCH_CLIENT_ID;
    if (!token || token.id !== id || token.until <= Date.now()) {
        const response = await fetch('https://id.twitch.tv/oauth2/token', {
            method: 'POST',
            body: new URLSearchParams({
                client_id: id, client_secret: env.TWITCH_CLIENT_SECRET, grant_type: 'client_credentials',
            }),
            signal: AbortSignal.timeout(4000),
        });
        if (!response.ok) throw new Error('OAuth');
        const auth = await response.json();
        if (!auth.access_token || !auth.expires_in) throw new Error('Invalid token');
        token = { id, value: auth.access_token, until: Date.now() + (auth.expires_in - 60) * 1000 };
    }
    return fetch('https://api.twitch.tv/helix/streams?user_login=' + channel + '&type=live', {
        headers: { 'Client-Id': id, Authorization: 'Bearer ' + token.value },
        signal: AbortSignal.timeout(4000),
    });
}

async function status(env: Env, channel: string) {
    let result = await streams(env, channel);
    if (result.status === 401) {
        await result.body?.cancel();
        token = undefined;
        result = await streams(env, channel);
    }
    if (!result.ok) throw new Error('Helix');
    const { data } = await result.json();
    if (!Array.isArray(data)) throw new Error('Invalid stream list');
    const stream = data[0];
    const location = stream && channel === 'jeckon'
        ? await publicLocation(stream.user_id, stream.started_at)
        : null;
    const rtirl = { available: !!location, prefecture: location?.prefecture ?? null };
    if (!stream) return { body: { live: false, rtirl }, ttl: 60 };
    return {
        body: {
            live: true, title: stream.title, category: stream.game_name,
            viewers: stream.viewer_count, startedAt: stream.started_at, rtirl,
        },
        ttl: location?.ttl ?? 60,
    };
}

// Keep the shared edge cache, but never let a browser re-cache a late hit for another minute.
function clientResponse(response: Response) {
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-store');
    return new Response(response.body, { headers });
}

export default {
    async fetch(request: Request, env: Env, ctx: { waitUntil(task: Promise<void>): void }) {
        const url = new URL(request.url);
        if (url.pathname !== '/twitch/status') return new Response(null, { status: 404 });
        if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
        const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
        if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
            return Response.json({ error: 'not_configured' }, { headers, status: 503 });
        }
        // Ignore query strings so they cannot be used to bypass caching.
        const channel = env.TWITCH_CHANNEL === 'robcdee' ? 'robcdee' : 'jeckon';
        const key = new Request(url.origin + url.pathname + '?v=2&channel=' + channel);
        const cache = (caches as CacheStorage & { default: Cache }).default;
        const hit = await cache.match(key);
        if (hit) return clientResponse(hit);
        try {
            const result = await status(env, channel);
            headers['Cache-Control'] = 'public, max-age=' + result.ttl;
            const response = Response.json({ ...result.body, channel }, { headers });
            ctx.waitUntil(cache.put(key, response.clone()));
            return clientResponse(response);
        } catch {
            return Response.json({ error: 'twitch_unavailable' }, { headers, status: 502 });
        }
    },
};
