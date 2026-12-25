#!/usr/bin/env node
// Seed the SantraSense Supabase database with farms, zones, and trees.
// Run: npm run seed

import { createClient } from "@supabase/supabase-js";
import { LOCATIONS, TREES, ZONE_TREES } from "../src/data/farm.js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const sb = createClient(supabaseUrl, supabaseKey);

async function seed() {
  console.log("Seeding SantraSense database...\n");

  // Insert farms
  const farmSlugs = Object.keys(LOCATIONS) as Array<keyof typeof LOCATIONS>;
  for (const slug of farmSlugs) {
    const loc = LOCATIONS[slug];
    const { error } = await sb
      .from("farms")
      .upsert({
        slug,
        name: loc.name,
        district: loc.district,
        coords: loc.coords,
        lat: loc.lat,
        lon: loc.lon,
        temp: loc.temp,
        season_default: loc.seasonDefault,
        soil_kind: loc.soilKind,
        tree_count: loc.treeCount,
        columns: loc.cols,
        rows: loc.rows,
        spacing_x: loc.spacingX,
        spacing_z: loc.spacingZ,
        slope: loc.slope,
        default_weather: loc.defaultWeather,
        humidity: loc.humidity,
      })
      .select();
    if (error) {
      console.error(`Error inserting farm ${slug}:`, error.message);
      continue;
    }
    console.log(`✓ Farm: ${slug}`);
  }

  // Get farm IDs
  const { data: farms } = await sb.from("farms").select("id, slug");
  const farmMap = new Map(farms?.map((f) => [f.slug, f.id]) ?? []);

  // Insert zones
  const zones = ["A", "B", "C", "D"];
  for (const slug of farmSlugs) {
    const farmId = farmMap.get(slug);
    if (!farmId) continue;

    for (const zone of zones) {
      const zoneTrees = ZONE_TREES[zone];
      const { error } = await sb
        .from("zones")
        .upsert({
          farm_id: farmId,
          zone,
          soil_moisture: 100,
          threshold: 85,
        })
        .select();
      if (error) {
        console.error(`Error inserting zone ${zone} for ${slug}:`, error.message);
        continue;
      }
    }
    console.log(`✓ Zones: ${slug}`);
  }

  // Insert trees
  for (const slug of farmSlugs) {
    const farmId = farmMap.get(slug);
    if (!farmId) continue;

    const farmTrees = TREES.filter((t) => {
      // Trees are already filtered by location in the data
      return true;
    });

    // Batch insert trees
    const batchSize = 50;
    for (let i = 0; i < farmTrees.length; i += batchSize) {
      const batch = farmTrees.slice(i, i + batchSize).map((t) => ({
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

      const { error } = await sb.from("trees").insert(batch).select();
      if (error) {
        console.error(`Error inserting tree batch for ${slug}:`, error.message);
        continue;
      }
    }
    console.log(`✓ Trees: ${slug} (${farmTrees.length} trees)`);
  }

  console.log("\n✅ Database seeded successfully!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
