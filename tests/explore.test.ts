import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, releases, statistics } from '../src/catalog.ts';
import { regions, search, matches, snapshot, summarize } from '../src/explore.ts';

test('each name resolves in three languages', () => {
    for (const [id, place] of catalog) {
        for (const name of [place.name, place.en, place.ja]) {
            assert.ok(search(name).some(([key]) => key === id));
        }
    }
    assert.equal(search('京都府')[0][0], 'kyoto');
    assert.equal(search('  ХЕГО ')[0][0], 'hyogo');
    assert.equal(search('東京都')[0][0], 'tokyo');
});

test('eight regions cover the map and count shared videos once per region', () => {
    assert.equal(regions.length, 8);
    assert.equal(regions.reduce((n, r) => n + r.size, 0), 47);
    assert.deepEqual(summarize([...catalog.values()]), statistics);
    const shared = [catalog.get('shizuoka')!, catalog.get('yamanashi')!];
    const common = shared[0].videos.filter(v => v.prefectures.includes('yamanashi'));
    assert.ok(common.length > 0);
    assert.equal(summarize(shared).totalVideos, shared[0].videos.length + shared[1].videos.length - common.length);
    assert.ok(matches(shared[0], 'visited', 'Тюбу'));
    assert.ok(!matches(shared[0], 'remaining', 'Тюбу'));
    assert.ok(!matches(shared[0], 'all', 'Канто'));
});

test('timeline counts each release once, including simultaneous prefectures', () => {
    for (let step = 1; step <= releases.length; step++) {
        const past = snapshot(step);
        assert.equal(past.statistics.totalVideos, step);
        const current = releases[step - 1];
        for (const id of current.prefectures) {
            assert.equal(past.catalog.get(id)?.videos.at(-1)?.id, current.id);
        }
        for (const p of past.catalog.values()) {
            assert.ok(p.videos.every(v => Date.parse(v.publishedAt) <= Date.parse(current.publishedAt)));
        }
    }
    assert.deepEqual(snapshot(releases.length).statistics, statistics);
});
