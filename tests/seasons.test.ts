import assert from 'node:assert/strict';
import test from 'node:test';
import { getSeason } from '../src/effects/seasons.ts';

test('season boundaries and the summer festival use local calendar dates', () => {
    const cases = [
        [2, 28, 'winter'], [3, 1, 'spring'], [4, 30, 'spring'], [5, 1, 'summer'],
        [7, 14, 'summer'], [7, 15, 'fireworks'], [9, 15, 'fireworks'], [9, 16, 'summer'],
        [10, 1, 'autumn'], [11, 30, 'autumn'], [12, 1, 'winter'],
    ] as const;
    for (const [month, day, expected] of cases) {
        assert.equal(getSeason(new Date(2026, month - 1, day), null), expected);
    }
});

test('only supported overrides replace the seasonal default', () => {
    const date = new Date(2026, 0, 1);
    assert.equal(getSeason(date, 'spring'), 'spring');
    assert.equal(getSeason(date, 'unknown'), 'winter');
});
