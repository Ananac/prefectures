import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import names from '../data/prefectures.json' with { type: 'json' };
import { createLookup, type Boundaries } from '../worker/geography.ts';

// Kyodo News, MLIT N03 2025 (CC BY 4.0). See worker/GEOGRAPHY.md.
const source = 'https://raw.githubusercontent.com/kyodo-official/japan-choropleth/eccecca8f37d0569e13b56f62d71b137c75ea2f5/data/topojson/prefectures.topojson';
const file = process.argv.find(arg => arg.startsWith('--source='))?.slice(9);
const raw = file ? readFileSync(file, 'utf8') : await (await fetch(source)).text();
type Point = [number, number];
type Region = { type: string; properties: { name: string }; arcs: number[][][] };
const topology = JSON.parse(raw);
assert.equal(topology.type, 'Topology');
assert.equal(topology.transform, undefined, 'Expected absolute, unquantized arcs');
const arcs: Point[][] = topology.arcs;
const regions: Region[] = topology.objects.prefectures.geometries;

// Join shared TopoJSON arcs once. Negative indices refer to reversed arcs.
const shapes = regions.map(region => {
    assert.equal(region.type, 'MultiPolygon');
    const name = region.properties.name.replace(/[都府県]$/, '');
    const id = Object.keys(names).find(key => names[key as keyof typeof names].ja === name);
    assert.ok(id, name);
    const polygons = region.arcs.map(polygon => polygon.map(indices => {
        const ring: Point[] = [];
        for (const index of indices) {
            const arc = index < 0 ? arcs[~index].slice().reverse() : arcs[index];
            if (ring.length) assert.deepEqual(ring.pop(), arc[0]);
            ring.push(...arc);
        }
        assert.deepEqual(ring.at(-1), ring[0]);
        return ring;
    }));
    return { id, polygons };
});
assert.equal(new Set(shapes.map(shape => shape.id)).size, 47);

function encode(scale: number): Boundaries {
    const regions: Boundaries['regions'] = {};
    for (const { id, polygons } of shapes) {
        regions[id] = polygons.map(polygon => polygon.map(ring => {
            const deltas: number[] = [];
            let x = 0, y = 0;
            for (const [lon, lat] of ring) {
                const a = Math.round(lon * scale), b = Math.round(lat * scale);
                if (x === a && y === b) continue;
                deltas.push(a - x, b - y);
                x = a;
                y = b;
            }
            return deltas;
        }));
    }
    return { scale, regions };
}

// Offset samples from source vertices to stress coastlines and shared boundaries.
const points = arcs.flat().filter((_, i) => i % 5 === 0).map(([x, y], i) =>
    [y + .001 * Math.sin(i), x + .001 * Math.cos(i)] as Point);
const reference = createLookup(encode(1e9));
const expected = points.map(([lat, lon]) => reference(lat, lon));
console.log('Source bytes', Buffer.byteLength(raw), 'gzip', gzipSync(raw).length, 'samples', points.length);
for (const scale of [1e3, 1e4, 1e5, 1e7]) {
    const data = encode(scale);
    const json = JSON.stringify(data);
    const start = performance.now();
    const locate = createLookup(JSON.parse(json));
    const init = performance.now() - start;
    const actual = points.map(([lat, lon]) => locate(lat, lon));
    const runs = Array.from({ length: 5 }, () => {
        const t = performance.now();
        for (const [lat, lon] of points) locate(lat, lon);
        return (performance.now() - t) * 1000 / points.length;
    }).sort((a, b) => a - b);
    const collapsed = Object.values(data.regions).flat(2).filter(r => {
        let x = 0, y = 0, area = 0;
        for (let i = 2; i < r.length; i += 2) {
            area += x * r[i + 1] - y * r[i];
            x += r[i];
            y += r[i + 1];
        }
        return !area;
    }).length;
    console.log({ scale, bytes: json.length, gzip: gzipSync(json).length,
        differences: actual.filter((id, i) => id !== expected[i]).length,
        collapsed,
        initMs: init.toFixed(2), lookupUs: runs[2].toFixed(2) });
    if (scale === 1e7 && process.argv.includes('--write')) {
        assert.equal(collapsed, 0);
        writeFileSync(new URL('../worker/boundaries.json', import.meta.url), json + '\n');
    }
}
