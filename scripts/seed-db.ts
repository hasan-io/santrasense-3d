// Seeds the SantraSense `santra` schema from the bundled farm dataset.
//
// Run:  node --env-file=.env.local --experimental-strip-types scripts/seed-db.ts
// Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.local).
//
// Idempotent: deletes existing rows for each farm before re-inserting.

import { createClient } from "@supabase/supabase-js";
import {
  LOCATIONS,
  getFarmTrees,
  type LocationId,
  type Zone,
} from "../src/data/farm.ts";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.");
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false } });

function parseCoords(coords: string): { lat: number; lon: number } {
  const m = /([\d.]+)°?\s*([NS])?[^,]*,\s*([\d.]+)°?\s*([EW])?/i.exec(coords);
  if (!m) return { lat: 0, lon: 0 };
  let lat = parseFloat(m[1]);
  let lon = parseFloat(m[3]);
  if (m[2] === "S") lat = -lat;
  if (m[4] === "W") lon = -lon;
  return { lat, lon };
}

const ZONE_MOISTURE: Record<Zone, number> = { A: 34, B: 16, C: 28, D: 31 };
const ZONE_THRESHOLD = 20;

async function seedLocation(id: LocationId) {
  const loc = LOCATIONS[id];
  const { lat, lon } = parseCoords(loc.coords);

  const { data: farm, error: farmErr } = await admin
    .from("santra.farms")
    .upsert(
      {
        slug: id,
        name: loc.name,
        grower: loc.grower,
        district: loc.district,
        coords: loc.coords,
        lat,
        lon,
        temp: loc.temp,
        season_default: loc.seasonDefault,
        soil_kind: loc.soilKind,
        tree_count: loc.treeCount,
        columns: loc.columns,
        rows: loc.rows,
        spacing_x: loc.spacingX,
        spacing_z: loc.spacingZ,
        slope: loc.slope,
        default_weather: loc.defaultWeather,
        humidity: loc.humidity,
      },
      { onConflict: "slug" }
    )
    .select("id")
    .single();

  if (farmErr || !farm) {
    console.error(`Failed to upsert farm ${id}:`, farmErr?.message);
    return;
  }
  const farmId = farm.id as string;

  // Clear existing child rows for a clean re-seed.
  await admin.from("santra.trees").delete().eq("farm_id", farmId);
  await admin.from("santra.zones").delete().eq("farm_id", farmId);

  const zones = (["A", "B", "C", "D"] as Zone[]).map((z) => ({
    farm_id: farmId,
    zone: z,
    soil_moisture: ZONE_MOISTURE[z],
    threshold: ZONE_THRESHOLD,
  }));
  await admin.from("santra.zones").insert(zones);

  const trees = getFarmTrees(id).map((t) => ({
    farm_id: farmId,
    zone: t.zone,
    row: t.row,
    col: t.col,
    state: t.state,
    ndvi: t.ndvi,
    moisture: t.moisture,
    confidence: t.confidence,
    pest: t.pest ?? null,
    pest_count: t.pestCount ?? null,
  }));
  const { error: treeErr } = await admin.from("santra.trees").insert(trees);
  if (treeErr) {
    console.error(`Failed to insert trees for ${id}:`, treeErr.message);
    return;
  }
  console.log(`Seeded ${id}: ${trees.length} trees, 4 zones.`);
}

async function main() {
  const ids = Object.keys(LOCATIONS) as LocationId[];
  for (const id of ids) {
    await seedLocation(id);
  }
  console.log("Seed complete.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
