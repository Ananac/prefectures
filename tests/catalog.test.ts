import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { catalog, createCatalog, statistics } from '../src/catalog.ts';
import videos from '../data/videos.json' with { type: 'json' };

test('each SVG region has exactly one catalog entry', () => {
    const svg = readFileSync(new URL('../japan-map-real.svg', import.meta.url), 'utf8');
    const regions = [...svg.matchAll(/<g\b[^>]*class="([^"]*\bprefecture\b[^"]*)"/g)];
    assert.equal(regions.length, 47);
    const ids = regions.map(([, classes]) => {
        const keys = classes.split(/\s+/).filter(key => catalog.has(key));
        assert.equal(keys.length, 1);
        return keys[0];
    });
    assert.deepEqual(ids.sort(), [...catalog.keys()].sort());
});

test('statistics match the catalog and count a shared episode once', () => {
    assert.equal(statistics.totalVideos, videos.length);
    assert.equal(statistics.totalPrefectures, new Set(videos.flatMap(v => v.prefectures)).size);
    const shared = { ...videos[0], prefectures: ['shizuoka', 'yamanashi'] };
    const result = createCatalog([shared]);
    assert.deepEqual(result.statistics, { totalVideos: 1, totalPrefectures: 2 });
    assert.deepEqual(result.catalog.get('tokyo')?.videos, []);
});

test('retain manual assignments, including an episode without the series title', () => {
    for (const key of ['kyoto', 'shiga']) {
        assert.ok(catalog.get(key)?.videos.some(v => v.id === '3vPj0tZAM3Q'));
    }
    for (const key of ['yamanashi', 'shizuoka']) {
        assert.ok(catalog.get(key)?.videos.some(v => v.id === 'aefbNT6BJIw'));
    }
    assert.ok(catalog.get('nagasaki')?.videos.some(v => v.id === '6cdhZerv7Ew'));
});

test('reject malformed videos and invalid assignments', () => {
    const video = videos[0];
    assert.throws(() => createCatalog([video, video]), /duplicate video/);
    assert.throws(() => createCatalog([{ ...video, id: 'bad' }]), /Invalid/);
    for (const prefectures of [[], ['unknown'], ['tokyo', 'tokyo']]) {
        assert.throws(() => createCatalog([{ ...video, prefectures }]), /prefecture/);
    }
});
