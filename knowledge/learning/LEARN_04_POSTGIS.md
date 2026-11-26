# Learn 04: PostGIS, the spatial heart of the project

PostGIS is a Postgres **extension** that adds spatial types, functions and indexes. It is enabled by migration 0000: `CREATE EXTENSION IF NOT EXISTS postgis;`. Check that it's there with `SELECT postgis_version();`, which the health check runs.

Reference: postgis.net/docs. Read the "Spatial data model", "Geography" and "Spatial indexes" chapters, then look up each function below.

---

## 1. Core concepts

### 1.1 Geometry vs geography

|                     | `geometry`                              | `geography`                                 |
| ------------------- | --------------------------------------- | ------------------------------------------- |
| Model               | Flat plane (Cartesian)                  | Sphere / spheroid (the real Earth)          |
| Units of distance   | Units of the SRID, **degrees** for 4326 | **Metres**                                  |
| Functions available | Everything                              | A subset (distance, DWithin, area, buffer…) |
| Use when            | Projected data, heavy processing, grids | Global lat/lng data where you want metres   |

**This project stores `geography(Point, 4326)`** because "near me within 5 km" must be in metres everywhere in India. For grid operations (`ST_SnapToGrid`, `ST_Collect`, `ST_Centroid`, `ST_Extent`) it **casts to geometry** (`::geometry`), because those are planar.

### 1.2 SRID 4326 = WGS 84

- An SRID (Spatial Reference ID) says what the coordinates mean.
- 4326 is plain GPS latitude and longitude in degrees, the same system phones, EXIF, Leaflet and Google use.

### 1.3 Axis order: longitude first

PostGIS points are `(x, y)` = **(longitude, latitude)**.

```sql
ST_MakePoint(76.786, 30.765)   -- lng, lat  (Chandigarh)
```

Leaflet and most humans say (lat, lng). Swapping them is the most common spatial bug. The repo handles it in exactly two places: `geography.ts` `toDriver` and `pointSql()` in the service. Both write `ST_MakePoint(${lng}, ${lat})`.

### 1.4 How points are stored and returned (WKB/EWKB)

- **On disk:** binary.
- **When you SELECT a geography column through node-pg:** you get **hex-encoded EWKB**, e.g. `0101000020E6100000...`.

| Bytes | Hex        | Meaning                                                           |
| ----- | ---------- | ----------------------------------------------------------------- |
| 0     | `01`       | Byte order (1 = little-endian)                                    |
| 1–4   | `01000020` | Type 1 = Point, with the flag `0x20000000` meaning "SRID follows" |
| 5–8   | `E6100000` | SRID 4326 (0x10E6)                                                |
| 9–16  |            | float64 x (lng)                                                   |
| 17–24 |            | float64 y (lat)                                                   |

`api/src/db/geography.ts` `fromDriver` decodes exactly this with `Buffer.readUInt32LE/BE` and `readDoubleLE/BE`.

**The alternative** is to select `ST_X(location::geometry), ST_Y(location::geometry)` or `ST_AsGeoJSON(location)` in each query. The custom type keeps that out of every query.

### 1.5 Building and casting

- `ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography`: a point from numbers.
- `ST_MakeEnvelope(minLng, minLat, maxLng, maxLat, 4326)`: a rectangle polygon (the map's visible box).
- `::geometry` / `::geography` casts between the two.

---

## 2. Every PostGIS function used in the project

| Function / operator                                    | What it does                                      | Where                                                      | Index-assisted?              |
| ------------------------------------------------------ | ------------------------------------------------- | ---------------------------------------------------------- | ---------------------------- |
| `postgis_version()`                                    | Extension version                                 | health.ts                                                  | —                            |
| `ST_MakePoint(x, y)`                                   | Builds a point                                    | geography.ts, service, challenges                          | —                            |
| `ST_SetSRID(geom, 4326)`                               | Tags it with an SRID                              | same                                                       | —                            |
| `ST_MakeEnvelope(...)`                                 | Bbox polygon                                      | `insideBbox`                                               | —                            |
| `a && b`                                               | **Bounding boxes overlap**                        | `insideBbox` (map, area list)                              | ✅ GIST                      |
| `ST_DWithin(a, b, metres)`                             | Within distance (geography → metres)              | near me, challenges                                        | ✅ GIST                      |
| `a <-> b`                                              | Distance operator, used in `ORDER BY` for **KNN** | near me ordering                                           | ✅ GIST (index-ordered scan) |
| `ST_Distance(a, b)`                                    | Exact distance (metres on geography)              | near me `distanceMeters`                                   | ✗ (per row)                  |
| `ST_SnapToGrid(geom, size)`                            | Rounds coordinates to a grid                      | clustering `GROUP BY`; migration 0003 backfill (size 0.03) | ✗                            |
| `ST_Collect(geom)` (aggregate)                         | Collects points into a multipoint                 | clustering                                                 | —                            |
| `ST_Centroid(geom)`                                    | Centre point                                      | cluster position                                           | —                            |
| `ST_Extent(geom)` (aggregate)                          | Bounding box of a group                           | cluster zoom bounds                                        | —                            |
| `ST_X / ST_Y`, `ST_XMin / ST_YMin / ST_XMax / ST_YMax` | Read coordinates from a point or box              | clustering                                                 | —                            |

### Why `ST_DWithin` and not `ST_Distance(...) < r`?

`ST_DWithin` first does an index bounding-box check, then the exact distance only for the candidates. `ST_Distance < r` must compute the distance for **every** row, and can't use the index. **Rule:** filter with `ST_DWithin`, and compute `ST_Distance` only for the rows you return.

### Why `ORDER BY a <-> b`?

With a GIST index, Postgres can walk the index in distance order and stop after `LIMIT 50`. This is called K-nearest-neighbour search.

---

## 3. Spatial indexes (GIST)

```sql
CREATE INDEX sightings_public_location_idx ON sightings USING gist (public_location);
CREATE INDEX sightings_location_idx        ON sightings USING gist (location);
```

- **What GIST stores:** a tree of bounding boxes (an R-tree). A query box quickly skips whole branches that can't overlap.
- **Two-step evaluation:** the index finds candidates by box, then the exact check filters them. It's called "lossy".
- **Measured in Phase 3:** small boxes and near-me used the index. A box covering the whole city chose a sequential scan, which is cheaper when most rows match.
- **Which column each query needs:** public search queries must use `public_location`, so that column needs its own index. Challenge counting uses `location`.

---

## 4. The project's spatial features, explained

### 4.1 Location privacy: grid snapping

- **The rule:** sensitive species are shown at `round(coord / 0.03) * 0.03`.
  - 0.03° of latitude ≈ 3.34 km.
  - 0.03° of longitude ≈ 3.34 km × cos(latitude): about 2.9 km at Chandigarh (30.7°N), about 3.3 km at the equator.
- **Same spot, same cell:** a repeat post of the same owl lands on the same snapped point, so averaging many posts reveals nothing.
- **In SQL** (the 0003 backfill): `ST_SnapToGrid(location::geometry, 0.03)::geography`. **In JS:** `publicLocationFor()`. Both give the same grid.

### 4.2 Why searching must use the snapped column (the leak)

Suppose search used the exact column and only responses were rounded:

- `bbox` of 10 m around a guess: is the owl in the results? Narrow it down, binary-search style.
- `nearby` radius r from three different points: is it included? Intersect the circles and you have triangulated it.

Running the search on `public_location` means the results only depend on the rounded point, so no query can reveal more than the 3 km cell.

### 4.3 Map clustering by grid

- **Cell size per zoom:** `cell = 360 / 2^zoom / 4` degrees. A 256 px Web Mercator tile spans `360 / 2^zoom` degrees of longitude, so a quarter of that is about 64 px.
- **Grouping:** `GROUP BY ST_SnapToGrid(public_location::geometry, cell)`.
- **Per group:**
  - `count(*)`
  - `ST_Centroid(ST_Collect(p))`, where the bubble is drawn
  - `ST_Extent(p)`, the box to zoom into on click
  - `(array_agg(id))[1]`, so a single-point group can be returned as that sighting
- **Why at the server:** the browser never receives thousands of points, it's one query, and it uses the bbox index.
- **Limitation:** fixed cells can split a natural cluster at a cell border. Client libraries such as Supercluster use distance-based grouping instead.

### 4.4 Near me

```sql
SELECT ..., ST_Distance(public_location, :here) AS distance
FROM sightings ...
WHERE ST_DWithin(public_location, :here, :radius_m) AND <filters>
ORDER BY public_location <-> :here
LIMIT 50;
```

The user's position is only a query parameter and is never stored.

### 4.5 Challenges: circle membership

`ST_DWithin(location, center, radius_m)` uses the **exact** location so sensitive species count. Only totals and names are returned; the pins go through the privacy-aware DTO.

---

## 5. Leaflet ↔ PostGIS glue (client side)

- `map.getBounds()` gives West, South, East and North, which become `minLng,minLat,maxLng,maxLat`. That's the same order as `ST_MakeEnvelope`.
- The values are **clamped** to ±180/±90, because Leaflet reports longitudes beyond ±180 when you're zoomed far out, and the API's Zod schema rejects those.
- Cluster `bounds` are returned as `[[minLat, minLng], [maxLat, maxLng]]`, which is Leaflet's `LatLngBounds` format.

---

## 6. Exercises

Run these in psql against the dev database after `pnpm db:seed:demo`:

1. `SELECT ST_AsText(location::geometry), ST_AsText(public_location::geometry) FROM sightings LIMIT 5;`
2. The distance in metres from Sukhna Lake (30.7421, 76.8188) to Panjab University (30.7605, 76.768):
   `SELECT ST_Distance(ST_MakePoint(76.8188,30.7421)::geography, ST_MakePoint(76.768,30.7605)::geography);` (≈ 5.2 km)
3. Count the sightings within 1 km of Sukhna Lake with `ST_DWithin`. Then `EXPLAIN ANALYZE` it.
4. Write the clustering query by hand for zoom 12 over Chandigarh's bbox. Check that the counts add up.
5. Swap lat and lng on purpose and see where the point lands (somewhere in the Indian Ocean or Antarctica).
6. Snap a point to a 0.03 grid with `ST_SnapToGrid` and compare it with the JS `snapToGrid`.
7. Decode a hex EWKB by hand: `SELECT location FROM sightings LIMIT 1;`, then walk the bytes with the table in §1.4.
