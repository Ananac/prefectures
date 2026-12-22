# Prefecture lookup

The offline prototype in `geography.ts` takes a boundary dataset once via
`createLookup(boundaries)`. The returned function takes latitude first and
longitude second, in decimal degrees. It returns a catalog key or `null` for
unmatched points, polygon edges, ambiguous overlaps and invalid inputs.
It has no network or storage dependencies. It is separate from the schematic SVG.

## Attribution

Source: Ministry of Land, Infrastructure, Transport and Tourism of Japan
(国土交通省), [National Land Numerical Information, administrative areas 2025](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), processed by
[Kyodo News](https://github.com/kyodo-official/japan-choropleth/tree/eccecca8f37d0569e13b56f62d71b137c75ea2f5).
We expanded the TopoJSON arcs, mapped names to catalog keys, rounded to
seven decimal places and delta-encoded each ring in `boundaries.json`.
Retain attribution when distributing the data. Precision of the encoding
does not establish geographic accuracy. The source already simplifies the coast.

Office locations in the tests come from
[dataofjapan/land, prefecturalCapital.csv](https://github.com/dataofjapan/land/blob/9d753ba27254210900cb22645a55397670ba8205/prefecturalCapital.csv),
based on prefectural office addresses geocoded with Geocoding.jp in 2014.

## Reproduction

- Run `node scripts/geo-benchmark.ts` with Node 24 from the repository root.
  Use `--source=path/to/prefectures.topojson` to read a local copy of the pinned file.
  Add `--write` to regenerate the dataset. Run `node --test tests/geography.test.ts` afterwards.
- The benchmark compares four encodings with a nine-decimal reference from
  the same source. Samples lie near every fifth arc vertex. Differences measure
  quantization effects, not agreement with surveyed borders. A collapsed ring
  has zero signed area after rounding.
- Timings cover JSON parsing plus index construction, then the median of five
  warmed batches in microseconds per lookup. These are local Node results,
  not deployed Worker measurements. Gzip sizes cover only the dataset.
