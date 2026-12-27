import { publicLocation } from './rtirl.ts';

interface Env {
    TWITCH_CLIENT_ID: string;
    TWITCH_CLIENT_SECRET: string;
    TWITCH_CHANNEL?: string;
}

let token: { id: string; value: string; until: number } | undefined;
async function helix(env: Env, path: string, retry = true): Promise<any[]> {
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
    const response = await fetch('https://api.twitch.tv/helix/' + path, {
        headers: { 'Client-Id': id, Authorization: 'Bearer ' + token.value },
        signal: AbortSignal.timeout(4000),
    });
    if (retry && response.status === 401) {
        await response.body?.cancel();
        token = undefined;
        return helix(env, path, false);
    }
    if (!response.ok) throw new Error('Helix');
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error('Invalid Helix response');
    return data;
}

async function chatBadges(env: Env) {
    const global = await helix(env, 'chat/badges/global');
    const local = await helix(env, 'chat/badges?broadcaster_id=44404558');
    const badges: Record<string, { url: string; title: string }> = {};
    for (const set of [...global, ...local]) {
        for (const version of set.versions) {
            badges[set.set_id + '/' + version.id] = {
                url: version.image_url_4x || version.image_url_2x || version.image_url_1x,
                title: version.title,
            };
        }
    }
    return { body: { badges }, ttl: 86400 };
}

async function weather(fix: { latitude: number; longitude: number } | null) {
    const { latitude, longitude } = fix ?? { latitude: 34.6864, longitude: 135.52 };
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(latitude));
    url.searchParams.set('longitude', String(longitude));
    url.searchParams.set('current', 'temperature_2m,weather_code,is_day');
    try {
        const response = await fetch(url.href, {
            cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(3000),
        });
        if (!response.ok) return null;
        // The provider also returns grid coordinates. Only forward weather values.
        const { temperature_2m, weather_code, is_day } = (await response.json()).current;
        if (!Number.isFinite(temperature_2m) || !Number.isInteger(weather_code) ||
            (is_day !== 0 && is_day !== 1)) return null;
        return { source: fix ? 'rtirl' : 'osaka', temperature_2m, weather_code, is_day };
    } catch {
        return null;
    }
}

async function status(env: Env, channel: string, overlay: boolean) {
    const data = await helix(env, 'streams?user_login=' + channel + '&type=live');
    const stream = data[0];
    const location = stream && channel === 'jeckon'
        ? await publicLocation(stream.user_id, stream.started_at)
        : null;
    const rtirl = { available: !!location, prefecture: location?.prefecture ?? null };
    if (overlay) {
        const start = Date.now();
        const conditions = await weather(location);
        const ttl = (location?.ttl ?? 60) - Math.ceil((Date.now() - start) / 1000);
        if (ttl <= 0) {
            return { body: { live: !!stream, rtirl: { available: false, prefecture: null },
                weather: await weather(null) }, ttl: 5 };
        }
        return { body: { live: !!stream, rtirl, weather: conditions }, ttl };
    }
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
        const overlay = url.pathname === '/twitch/overlay';
        const badges = url.pathname === '/twitch/badges';
        if (!badges && !overlay && url.pathname !== '/twitch/status') return new Response(null, { status: 404 });
        if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
        const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
        if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
            return Response.json({ error: 'not_configured' }, { headers, status: 503 });
        }
        // Ignore query strings so they cannot be used to bypass caching.
        const channel = !badges && env.TWITCH_CHANNEL === 'robcdee' ? 'robcdee' : 'jeckon';
        const key = new Request(url.origin + url.pathname + '?v=5&channel=' + channel);
        const cache = (caches as CacheStorage & { default: Cache }).default;
        const hit = await cache.match(key);
        if (hit) return clientResponse(hit);
        try {
            const result = badges ? await chatBadges(env) : await status(env, channel, overlay).catch(async error => {
                if (!overlay) throw error;
                return { body: { live: false, rtirl: { available: false, prefecture: null },
                    weather: await weather(null) }, ttl: 30 };
            });
            headers['Cache-Control'] = 'public, max-age=' + result.ttl;
            const response = Response.json({ ...result.body, channel }, { headers });
            ctx.waitUntil(cache.put(key, response.clone()));
            return clientResponse(response);
        } catch {
            return Response.json({ error: 'twitch_unavailable' }, { headers, status: 502 });
        }
    },
};
