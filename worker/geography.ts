// Each ring stores integer longitude/latitude deltas from (0, 0).
export interface Boundaries {
    scale: number;
    regions: Record<string, number[][][]>;
}

export function createLookup({ scale, regions }: Boundaries) {
    const polygons = Object.entries(regions).flatMap(([id, shapes]) => shapes.map(shape => {
        let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
        const rings = shape.map(deltas => {
            let x = 0, y = 0;
            const points = new Float64Array(deltas.length);
            for (let i = 0; i < deltas.length; i += 2) {
                points[i] = x += deltas[i];
                points[i + 1] = y += deltas[i + 1];
                west = Math.min(west, x);
                south = Math.min(south, y);
                east = Math.max(east, x);
                north = Math.max(north, y);
            }
            return points;
        });
        return { id, rings, west, south, east, north };
    }));

    return function locate(latitude: number, longitude: number): string | null {
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
        const x = longitude * scale, y = latitude * scale;
        let result: string | null = null;
        for (const { id, rings, west, south, east, north } of polygons) {
            if (x < west || x > east || y < south || y > north) continue;
            // Even-odd rule handles interior holes regardless of winding direction.
            let inside = false;
            for (const ring of rings) {
                for (let i = 2; i < ring.length; i += 2) {
                    const ax = ring[i - 2], ay = ring[i - 1], bx = ring[i], by = ring[i + 1];
                    if (y < Math.min(ay, by) || y > Math.max(ay, by)) continue;
                    const cross = (x - ax) * (by - ay) - (y - ay) * (bx - ax);
                    if (Math.abs(cross) <= 1e-8 * (Math.abs(by - ay) + Math.abs(bx - ax))
                        && x >= Math.min(ax, bx) && x <= Math.max(ax, bx)) return null;
                    if ((ay > y) !== (by > y) && (cross < 0) === (by > ay)) inside = !inside;
                }
            }
            if (inside) {
                if (result && result !== id) return null;
                result = id;
            }
        }
        return result;
    };
}
