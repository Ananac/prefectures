import test from 'node:test';
import assert from 'node:assert/strict';
import boundaries from '../worker/boundaries.json' with { type: 'json' };
import names from '../data/prefectures.json' with { type: 'json' };
import { createLookup } from '../worker/geography.ts';

const locate = createLookup(boundaries);
type Sample = [number, number, string];
// Prefectural offices from dataofjapan/land, prefecturalCapital.csv (see worker/GEOGRAPHY.md).
const offices: Sample[] = [
    [43.064359, 141.347449, 'hokkaido'],
    [40.824294, 140.740054, 'aomori'],
    [39.70353, 141.152667, 'iwate'],
    [38.268737, 140.872183, 'miyagi'],
    [39.718175, 140.103356, 'akita'],
    [38.240127, 140.362533, 'yamagata'],
    [37.750146, 140.466754, 'fukushima'],
    [36.341817, 140.446796, 'ibaraki'],
    [36.56575, 139.883526, 'tochigi'],
    [36.391205, 139.060917, 'gunma'],
    [35.857771, 139.647804, 'saitama'],
    [35.604563, 140.123179, 'chiba'],
    [35.689185, 139.691648, 'tokyo'],
    [35.447505, 139.642347, 'kanagawa'],
    [37.901699, 139.022728, 'niigata'],
    [36.695274, 137.211302, 'toyama'],
    [36.594729, 136.62555, 'ishikawa'],
    [36.06522, 136.221641, 'fukui'],
    [35.665102, 138.568985, 'yamanashi'],
    [36.651282, 138.180972, 'nagano'],
    [35.39116, 136.722204, 'gifu'],
    [34.976987, 138.383057, 'shizuoka'],
    [35.180247, 136.906698, 'aichi'],
    [34.730547, 136.50861, 'mie'],
    [35.004532, 135.868588, 'shiga'],
    [35.0209962, 135.7531135, 'kyoto'],
    [34.686492, 135.518992, 'osaka'],
    [34.69128, 135.183087, 'hyogo'],
    [34.685296, 135.832745, 'nara'],
    [34.224806, 135.16795, 'wakayama'],
    [35.503463, 134.238258, 'tottori'],
    [35.472248, 133.05083, 'shimane'],
    [34.66132, 133.934414, 'okayama'],
    [34.396033, 132.459595, 'hiroshima'],
    [34.185648, 131.470755, 'yamaguchi'],
    [34.065732, 134.559293, 'tokushima'],
    [34.34014, 134.04297, 'kagawa'],
    [33.841649, 132.76585, 'ehime'],
    [33.55969, 133.530887, 'kochi'],
    [33.606767, 130.418228, 'fukuoka'],
    [33.249367, 130.298822, 'saga'],
    [32.744542, 129.873037, 'nagasaki'],
    [32.790385, 130.742345, 'kumamoto'],
    [33.2382, 131.612674, 'oita'],
    [31.91109, 131.423855, 'miyazaki'],
    [31.560219, 130.557906, 'kagoshima'],
    [26.211538, 127.681115, 'okinawa'],
];

test('all 47 prefectural offices resolve to the corresponding catalog keys', () => {
    assert.deepEqual(Object.keys(boundaries.regions).sort(), Object.keys(names).sort());
    assert.equal(new Set(offices.map(row => row[2])).size, 47);
    for (const [lat, lon, id] of offices) assert.equal(locate(lat, lon), id, id);
});

test('islands, landmarks, and opposite sides of prefectural borders', () => {
    const places: Sample[] = [
        [35.6586, 139.7454, 'tokyo'], // Tokyo Tower
        [35.5494, 139.7798, 'tokyo'], // Haneda
        [35.6329, 139.8804, 'chiba'], // Tokyo Disneyland
        [35.78, 139.72, 'tokyo'], [35.8, 139.72, 'saitama'],
        [35.526, 139.698, 'kanagawa'], [35.549, 139.715, 'tokyo'],
        [34.9671, 135.7727, 'kyoto'], // Fushimi Inari
        [35.065, 135.83, 'kyoto'], [35.0705, 135.841, 'shiga'], // Mount Hiei
        [34.434, 135.244, 'osaka'], // Kansai airport
        [35.299, 139.48, 'kanagawa'], // Enoshima
        [27.094, 142.191, 'tokyo'], // Chichijima
        [33.11, 139.79, 'tokyo'], // Hachijojima
        [24.287, 153.98, 'tokyo'], // Minamitorishima
        [24.34, 124.16, 'okinawa'], // Ishigaki
        [24.45, 122.99, 'okinawa'], // Yonaguni
        [45.19, 141.24, 'hokkaido'], // Rishiri
        [34.2, 129.29, 'nagasaki'], // Tsushima
        [31.59, 130.657, 'kagoshima'], // Sakurajima
    ];
    for (const [lat, lon, id] of places) assert.equal(locate(lat, lon), id, String([lat, lon]));
});

test('open water, foreign locations and invalid inputs do not select a prefecture', () => {
    for (const [lat, lon] of [[35.45, 139.85], [30, 150], [37.5665, 126.978], [0, 0],
        [139.7, 35.7], [NaN, 139], [35, Infinity]]) assert.equal(locate(lat, lon), null);
});

test('holes, ambiguous overlaps and exact polygon edges return null', () => {
    const lookup = createLookup({ scale: 1, regions: {
        a: [[[0, 0, 10, 0, 0, 10, -10, 0, 0, -10], [2, 2, 2, 0, 0, 2, -2, 0, 0, -2]]],
        b: [[[8, 0, 4, 0, 0, 10, -4, 0, 0, -10]]],
    } });
    assert.equal(lookup(1, 1), 'a');
    assert.equal(lookup(1, 11), 'b');
    for (const [lat, lon] of [[3, 3], [1, 9], [0, 1], [2, 2], [5, 10]]) {
        assert.equal(lookup(lat, lon), null);
    }
});
