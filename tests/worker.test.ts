import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../worker/twitch.ts';

const now = Date.parse('2026-01-01T12:00:00Z');
const stream = {
    user_id: '44404558', title: 'Walk', game_name: 'Travel', viewer_count: 100,
    started_at: new Date(now - 90_000).toISOString(),
};
const fix = { latitude: 35.6586, longitude: 139.7454, reportedAt: now - 10_000 };
const unavailable = { available: false, prefecture: null };

test('Twitch status exposes only coarse RTIRL data from the current public session', async t => {
    t.mock.method(Date, 'now', () => now);
    const entries = new Map<string, Response>();
    const cache = {
        match: (key: Request) => entries.get(key.url)?.clone(),
        put: async (key: Request, value: Response) => { entries.set(key.url, value); },
    };
    const original = Object.getOwnPropertyDescriptor(globalThis, 'caches');
    Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: cache } });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, 'caches', original);
        else Reflect.deleteProperty(globalThis, 'caches');
    });
    let streams = [stream];
    let feed = () => Response.json(fix);
    let requests = 0;
    let forecastUrl: URL | undefined;
    const conditions = { temperature_2m: 14.3, weather_code: 2, is_day: 1 };
    t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
        switch (new URL(url).hostname) {
            case 'id.twitch.tv': return Response.json({ access_token: 'mock', expires_in: 3600 });
            case 'api.twitch.tv': return Response.json({ data: streams });
            case 'api.open-meteo.com':
                assert.equal(init.redirect, 'manual');
                forecastUrl = new URL(url);
                return Response.json({ latitude: 35.6, longitude: 139.7, current: conditions });
            default:
                requests++;
                assert.equal(url, 'https://rtirl-a1d7f-default-rtdb.firebaseio.com/locations/twitch:44404558.json');
                assert.equal(init.cache, 'no-store');
                assert.equal(init.redirect, 'manual');
                return feed();
        }
    });
    async function status(channel = 'jeckon', query = '', path = 'status') {
        const response = await worker.fetch(new Request('https://example.org/twitch/' + path + query), {
            TWITCH_CHANNEL: channel, TWITCH_CLIENT_ID: 'id', TWITCH_CLIENT_SECRET: 'secret',
        }, { waitUntil() {} });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        const body = await response.json();
        const cached = [...entries.values()].at(-1)!;
        assert.deepEqual(await cached.clone().json(), body);
        return body;
    }

    const live = await status();
    assert.deepEqual(live, {
        live: true, channel: 'jeckon', title: 'Walk', category: 'Travel', viewers: 100,
        startedAt: stream.started_at, rtirl: { available: true, prefecture: 'tokyo' },
    });
    assert.deepEqual(await status('jeckon', '?channel=another'), live);
    assert.equal(requests, 1);

    entries.clear();
    feed = () => Response.json({ ...fix, latitude: 37.5665, longitude: 126.978, reportedAt: now - 80_000 });
    assert.deepEqual((await status()).rtirl, { available: true, prefecture: null });
    assert.equal([...entries.values()][0].headers.get('cache-control'), 'public, max-age=40');

    for (const bad of [
        null, {}, { ...fix, latitude: '35' }, { ...fix, longitude: 181 },
        { ...fix, reportedAt: now + 5000 }, { ...fix, reportedAt: now - 95_000 },
    ]) {
        entries.clear();
        feed = () => Response.json(bad);
        assert.deepEqual(await status(), { ...live, rtirl: unavailable });
    }
    streams = [{ ...stream, started_at: new Date(now - 600_000).toISOString() }];
    for (const failure of [
        () => Response.json({ ...fix, reportedAt: now - 121_000 }),
        () => Response.error(), () => new Response('invalid'), () => { throw new Error('timeout'); },
    ]) {
        entries.clear();
        feed = failure;
        const body = await status();
        assert.equal(body.live, true);
        assert.deepEqual(body.rtirl, unavailable);
    }

    const before = requests;
    entries.clear();
    assert.deepEqual((await status('robcdee')).rtirl, unavailable);
    streams = [{ ...stream, user_id: 'other' }];
    assert.deepEqual((await status()).rtirl, unavailable);
    entries.clear();
    streams = [];
    assert.deepEqual(await status(), { live: false, channel: 'jeckon', rtirl: unavailable });
    assert.equal(requests, before);
    assert.equal(forecastUrl, undefined);
    const overlay = () => status('jeckon', '?latitude=1', 'overlay');
    const coordinates = () => ['latitude', 'longitude'].map(k => Number(forecastUrl?.searchParams.get(k)));
    assert.deepEqual((await overlay()).weather, { source: 'osaka', ...conditions });
    assert.deepEqual(coordinates(), [34.6864, 135.52]);
    entries.clear();
    streams = [stream];
    feed = () => Response.json(fix);
    assert.deepEqual(await overlay(), { channel: 'jeckon', live: true,
        rtirl: { available: true, prefecture: 'tokyo' }, weather: { source: 'rtirl', ...conditions } });
    assert.deepEqual(coordinates(), [fix.latitude, fix.longitude]);
    entries.clear();
    feed = () => Response.json(null);
    assert.deepEqual((await overlay()).weather, { source: 'osaka', ...conditions });
    assert.deepEqual(coordinates(), [34.6864, 135.52]);
});
