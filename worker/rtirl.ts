import boundaries from './boundaries.json' with { type: 'json' };
import { createLookup } from './geography.ts';

// Public forStreamer feed from @rtirl/api 1.2.5. Never accept a target from the request.
const channelId = '44404558';
const endpoint = 'https://rtirl-a1d7f-default-rtdb.firebaseio.com/locations/twitch:' + channelId + '.json';
const maxAgeMs = 120_000;
let locate: ReturnType<typeof createLookup> | undefined;

export async function publicLocation(userId: string, startedAt: string) {
    const start = Date.parse(startedAt);
    if (userId !== channelId || !Number.isFinite(start)) return null;
    try {
        const response = await fetch(endpoint, {
            signal: AbortSignal.timeout(2000), cache: 'no-store', redirect: 'manual',
        });
        if (!response.ok) return null;
        const data = await response.json();
        if (!data) return null;
        const { latitude, longitude, reportedAt } = data;
        const now = Date.now();
        if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
            !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
            !Number.isSafeInteger(reportedAt) || reportedAt < start || reportedAt > now) return null;

        const ttl = Math.min(60, Math.floor((reportedAt + maxAgeMs - now) / 1000));
        if (ttl < 1) return null;
        locate ??= createLookup(boundaries);
        return { prefecture: locate(latitude, longitude), ttl, latitude, longitude };
    } catch {
        // A missing public fix must never interrupt the Twitch status or log raw data.
        return null;
    }
}
