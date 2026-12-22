import test from 'node:test';
import assert from 'node:assert/strict';
import { merged, planUploads, uploadIds, type Upload } from '../scripts/sync-plan.ts';
import { channelId } from '../scripts/youtube.ts';
import { parse } from '../scripts/classifier.ts';
import videos from '../data/videos.json' with { type: 'json' };

function upload(id: string, title = 'Проект 47 префектур. Киото'): Upload {
    return {
        id, snippet: { channelId, title, description: '', publishedAt: '2024-05-05T12:00:00Z', liveBroadcastContent: 'none' },
        status: { privacyStatus: 'public', uploadStatus: 'processed' }, contentDetails: { duration: 'PT15M' },
    };
}

test('pagination handles overlapping pages without exposing the key in the URL', async t => {
    process.env.YOUTUBE_API_KEY = 'fixture-key';
    t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
        assert.ok(!url.href.includes('fixture-key'));
        assert.equal(new Headers(init.headers).get('X-Goog-Api-Key'), 'fixture-key');
        if (url.pathname.endsWith('channels')) return Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'uploads' } } }] });
        assert.equal(url.searchParams.get('playlistId'), 'uploads');
        const next = url.searchParams.get('pageToken');
        const items = (next ? ['abcdefghijk', '12345678901'] : ['abcdefghijk']).map(videoId => ({ contentDetails: { videoId } }));
        return Response.json({ items, nextPageToken: next ? undefined : 'second' });
    });
    assert.deepEqual(await uploadIds(), ['abcdefghijk', '12345678901']);
});

test('skip known, reviewed, live, short and unrelated uploads before inference', async () => {
    const live = upload('livestream1');
    live.liveStreamingDetails = {};
    const short = upload('shortvideo1', 'Осака');
    short.contentDetails.duration = 'PT1M';
    const result = await planUploads([upload('knownvideo1'), upload('reviewed001'), live, short, upload('otherclip01', 'Осака')],
        new Set(['knownvideo1', 'reviewed001']), async () => assert.fail());
    assert.deepEqual(result.skipped, { unavailable: 1, short: 1, unrelated: 1 });
    assert.deepEqual(result.plan, { additions: [], reviews: [] });
});

test('merge once and preserve all existing metadata, including shared episodes', async () => {
    const pair = upload('newvideo001', 'Проект 47 префектур. Киото/Сига');
    const single = upload('newvideo002', 'Симабара');
    single.snippet.description = 'Выпуск проекта 47 префектур';
    const { plan } = await planUploads([pair, pair, single], new Set(), async title => title === 'Симабара' ? 'nagasaki' : 'kyoto,shiga');
    const updated = merged(videos, plan.additions);
    assert.deepEqual(updated.slice(2), videos);
    assert.deepEqual(updated[0].prefectures, ['kyoto', 'shiga']);
    assert.deepEqual(updated[1].prefectures, ['nagasaki']);
    assert.throws(() => merged(updated, plan.additions), /duplicate/);
});

test('ambiguous results and possible Shorts cannot reach the catalog', async () => {
    const short = upload('shortvideo2');
    short.contentDetails.duration = 'PT3M';
    const { plan } = await planUploads([short, upload('mismatch001'), upload('unknown0001', 'Проект 47 префектур')], new Set(), async () => 'osaka');
    assert.equal(plan.additions.length, 0);
    assert.equal(plan.reviews.length, 3);
    assert.equal(plan.reviews[0].model, null);
});

test('an API failure or malformed response cannot produce a partial update', async () => {
    await assert.rejects(planUploads([upload('failed00001')], new Set(), async () => { throw Error('HTTP 503'); }), /503/);
    assert.throws(() => parse('{"1":["invalid"]}', 1));
    assert.deepEqual(parse('{"1":["shiga","kyoto"]}', 1), ['kyoto,shiga']);
});
