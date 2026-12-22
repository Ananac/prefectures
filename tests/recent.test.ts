import test from 'node:test';
import assert from 'node:assert/strict';
import { recentReleases, week } from '../src/recent.ts';

const now = Date.parse('2026-12-22T00:00:00Z');
const video = (id: string, offset: number, ...prefectures: string[]) =>
    ({ id, title: id, prefectures, publishedAt: new Date(now + offset).toISOString() });

test('new labels last exactly seven days and never precede publication', () => {
    const entries = [video('expired', -week, 'kyoto'), video('recent', 1 - week, 'kyoto', 'shiga'),
        video('today', 0, 'shiga'), video('future', 1, 'aomori')];
    const fresh = recentReleases(entries, now);
    assert.deepEqual(fresh.map(r => r.video.id), ['today', 'recent']);
    assert.deepEqual(fresh.map(r => r.first), [[], ['shiga']]);
    assert.deepEqual(recentReleases(entries, now + 2 * week), []);
});
