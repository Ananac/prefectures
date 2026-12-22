import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inferPrefecture } from '../src/twitch-location.ts';
import worker from '../worker/twitch.ts';

test('stream title suggests a prefecture only for an unambiguous match', () => {
    assert.equal(inferPrefecture("Santa cycling day 4! | Today's goal is Kyoto! | !yt !vpn !esim !map"), 'kyoto');
    assert.equal(inferPrefecture('東京都で散歩'), 'tokyo');
    assert.equal(inferPrefecture('Катаемся по Осаке, Дотонбори'), 'osaka');
    assert.equal(inferPrefecture('Sapporo 北海道'), 'hokkaido');
    assert.equal(inferPrefecture('Kyoto → Osaka'), undefined);
    assert.equal(inferPrefecture('Нарезка из стримов'), undefined);
    assert.equal(inferPrefecture('Just chatting'), undefined);
});

test('worker caches only public metadata, retries 401 and separates channels', async t => {
    const rtirl = { available: false, prefecture: null };
    const store = new Map<string, Response>();
    const cache = {
        match: (key: Request) => store.get(key.url)?.clone(),
        put: (key: Request, value: Response) => store.set(key.url, value),
    };
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'caches');
    Object.defineProperty(globalThis, 'caches', { value: { default: cache }, configurable: true });
    t.after(() => {
        if (previous) Object.defineProperty(globalThis, 'caches', previous);
        else Reflect.deleteProperty(globalThis, 'caches');
    });
    const calls: string[] = [];
    const replies = [
        Response.json({ access_token: 'expired', expires_in: 3600 }),
        new Response('', { status: 401 }),
        Response.json({ access_token: 'renewed', expires_in: 3600 }),
        Response.json({ data: [{ title: 'Kyoto', viewer_count: 42, game_name: 'IRL', started_at: '2026-12-22T01:57:00Z', id: 'private' }] }),
        Response.json({ data: [] }),
    ];
    t.mock.method(globalThis, 'fetch', async (url: string) => {
        calls.push(url);
        return replies.shift() ?? new Response('error', { status: 500 });
    });
    const env = { TWITCH_CLIENT_ID: 'test', TWITCH_CLIENT_SECRET: 'secret', TWITCH_CHANNEL: 'robcdee' };
    const request = (suffix = '') => worker.fetch(new Request('https://worker.example/twitch/status' + suffix), env, { waitUntil() {} });
    const live = await request();
    assert.equal(live.headers.get('Cache-Control'), 'no-store');
    assert.equal([...store.values()][0].headers.get('Cache-Control'), 'public, max-age=60');
    assert.deepEqual(await live.json(), { live: true, channel: 'robcdee', title: 'Kyoto', viewers: 42, category: 'IRL', startedAt: '2026-12-22T01:57:00Z', rtirl });
    assert.match(calls[3], /user_login=robcdee/);
    await request('?channel=other');
    assert.equal(calls.length, 4);
    env.TWITCH_CHANNEL = '';
    assert.deepEqual(await (await request()).json(), { live: false, channel: 'jeckon', rtirl });
    assert.match(calls[4], /user_login=jeckon/);
    store.clear();
    assert.equal((await request()).status, 502);
    assert.equal(store.size, 0);
});
