// Generates idempotent seed SQL for the `santra` schema from the bundled farm
// dataset. No network access required. Output is printed to stdout and written to
// scripts/seed.sql so it can be applied via the Supabase connector (execute_query)
// or `psql`. Fixed UUIDs keep farm references stable across re-runs.

import { writeFileSync } from "node:fs";
import {
  LOCATIONS,
  getFarmTrees,
  type LocationId,
  type Zone,
} from "../src/data/farm.ts";

function parseCoords(coords: string): { lat: number; lon: number } {
  const m = /([\d.]+)°?\s*([NS])?[^,]*,\s*([\d.]+)°?\s*([EW])?/i.exec(coords);
  if (!m) return { lat: 0, lon: 0 };
  let lat = parseFloat(m[1]);
  let lon = parseFloat(m[3]);
  if (m[2] === "S") lat = -lat;
  if (m[4] === "W") lon = -lon;
  return { lat, lon };
}
const q = (s: string | null | undefined) => {
  if (s === null || s === undefined) return "NULL";
  return `'${String(s).replace(/'/g, "''")}'`;
};
const n = (v: number | null | undefined) => (v === null || v === undefined ? "NULL" : String(v));

const UUID: Record<LocationId, string> = {
  nagpur: "11111111-1111-1111-1111-111111111101",
  amravati: "11111111-1111-1111-1111-111111111102",
  wardha: "11111111-1111-1111-1111-111111111103",
  narkhed: "11111111-1111-1111-1111-111111111104",
  yavatmal: "11111111-1111-1111-1111-111111111105",
};

const ZONE_MOISTURE: Record<Zone, number> = { A: 34, B: 16, C: 28, D: 31 };
const ZONE_THRESHOLD = 20;

function farmSql(id: LocationId): string {
  const loc = LOCATIONS[id];
  const fid = UUID[id];
  const { lat, lon } = parseCoords(loc.coords);
  const lines: string[] = [];

  // Remove any prior child rows, then (re)insert the farm.
  lines.push(`delete from santra.trees where farm_id = '${fid}';`);
  lines.push(`delete from santra.zones where farm_id = '${fid}';`);
  lines.push(
    `delete from santra.farms where id = '${fid}';`.replace(
      `where id = '${fid}';`,
      `where id = '${fid}';`
    )
  );
  lines.push(
    `insert into santra.farms (id, slug, name, grower, district, coords, lat, lon, temp, season_default, soil_kind, tree_count, columns, rows, spacing_x, spacing_z, slope, default_weather, humidity) values (` +
      `${q(fid)}, ${q(id)}, ${q(loc.name)}, ${q(loc.grower)}, ${q(loc.district)}, ${q(loc.coords)}, ` +
      `${n(lat)}, ${n(lon)}, ${n(loc.temp)}, ${q(loc.seasonDefault)}, ${q(loc.soilKind)}, ${n(loc.treeCount)}, ` +
      `${n(loc.columns)}, ${n(loc.rows)}, ${n(loc.spacingX)}, ${n(loc.spacingZ)}, ${n(loc.slope)}, ` +
      `${q(loc.defaultWeather)}, ${n(loc.humidity)});`
  );

  for (const z of ["A", "B", "C", "D"] as Zone[]) {
    lines.push(
      `insert into santra.zones (farm_id, zone, soil_moisture, threshold) values ('${fid}', '${z}', ${ZONE_MOISTURE[z]}, ${ZONE_THRESHOLD});`
    );
  }

  const trees = getFarmTrees(id);
  for (const t of trees) {
    lines.push(
      `insert into santra.trees (farm_id, zone, row, col, state, ndvi, moisture, confidence, pest, pest_count) values (` +
        `'${fid}', '${t.zone}', ${t.row}, ${t.col}, ${q(t.state)}, ${n(t.ndvi)}, ${n(t.moisture)}, ${n(t.confidence)}, ` +
        `${q(t.pest ?? null)}, ${n(t.pestCount ?? null)});`
    );
  }
  return lines.join("\n");
}

const ids = Object.keys(LOCATIONS) as LocationId[];
const sql = ids.map(farmSql).join("\n\n");
writeFileSync(new URL("./seed.sql", import.meta.url), sql);
console.log(sql);
