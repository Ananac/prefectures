// ES module for Cloudflare Workers. Only public stream metadata enters the edge cache.
let token;
async function streams(env, channel) {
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

async function status(env, channel) {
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
    if (!stream) return { live: false };
    return {
        live: true, title: stream.title, category: stream.game_name,
        viewers: stream.viewer_count, startedAt: stream.started_at,
    };
}

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        if (url.pathname !== '/twitch/status') return new Response(null, { status: 404 });
        if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
        const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
        if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
            return Response.json({ error: 'not_configured' }, { headers, status: 503 });
        }
        // Ignore query strings so they cannot be used to bypass caching.
        const channel = env.TWITCH_CHANNEL === 'robcdee' ? 'robcdee' : 'jeckon';
        const key = new Request(url.origin + url.pathname + '?channel=' + channel);
        const cache = caches.default;
        const hit = await cache.match(key);
        if (hit) return hit;
        try {
            const result = await status(env, channel);
            headers['Cache-Control'] = 'public, max-age=60';
            const response = Response.json({ ...result, channel }, { headers });
            ctx.waitUntil(cache.put(key, response.clone()));
            return response;
        } catch {
            return Response.json({ error: 'twitch_unavailable' }, { headers, status: 502 });
        }
    },
};
