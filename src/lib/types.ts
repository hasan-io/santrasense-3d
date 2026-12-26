import type { Zone } from "../data/farm";
import type { AppClass } from "./detectMapping";

export type { AppClass } from "./detectMapping";
export type { Zone } from "../data/farm";

export interface FarmRow {
  id: string;
  slug: string;
  name: string;
  grower: string | null;
  district: string | null;
  coords: string | null;
  lat: number | null;
  lon: number | null;
  temp: number | null;
  season_default: string | null;
  soil_kind: string | null;
  tree_count: number;
  columns: number;
  rows: number;
  spacing_x: number | null;
  spacing_z: number | null;
  slope: number | null;
  default_weather: string | null;
  humidity: number | null;
  created_at: string;
}

export interface TreeRow {
  id: string;
  farm_id: string;
  zone: Zone;
  row: number;
  col: number;
  state: "healthy" | "stress" | "disease";
  ndvi: number | null;
  moisture: number | null;
  confidence: number | null;
  pest: string | null;
  pest_count: number | null;
  updated_at: string;
}

export interface ZoneRow {
  id: string;
  farm_id: string;
  zone: Zone;
  soil_moisture: number;
  threshold: number;
  updated_at: string;
}

export interface ScanRow {
  id: string;
  farm_id: string;
  created_by: string | null;
  report_id: string | null;
  health_score: number | null;
  created_at: string;
}

export interface DetectionRow {
  id: string;
  scan_id: string | null;
  farm_id: string;
  tree_id: string | null;
  class: AppClass;
  confidence: number;
  image_path: string | null;
  bbox: unknown | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface AlertRow {
  id: string;
  farm_id: string;
  detection_id: string | null;
  priority: "urgent" | "moderate" | "info";
  title: string;
  description: string | null;
  status: "open" | "acknowledged" | "resolved";
  created_at: string;
}

export interface SprayActionRow {
  id: string;
  farm_id: string;
  scan_id: string | null;
  created_by: string | null;
  target_tree_ids: unknown;
  chemical: string | null;
  volume_ml: number | null;
  saved_ml: number | null;
  status: "approved" | "executed" | "cancelled";
  created_at: string;
}

export interface IrrigationActionRow {
  id: string;
  farm_id: string;
  zone: Zone;
  created_by: string | null;
  duration_min: number | null;
  status: "scheduled" | "executed" | "cancelled";
  created_at: string;
}

export interface ProfileRow {
  id: string;
  account_role: "grower" | "field_worker";
  full_name: string | null;
  created_at: string;
}

/** Detection class stored in the DB -> tree state used by the 3D twin. */
export function classToState(cls: AppClass): "healthy" | "stress" | "disease" {
  switch (cls) {
    case "citrus_canker":
      return "disease";
    case "water_stress":
      return "stress";
    case "leaf_miner":
      // treated as a stress-level pest pressure on the twin
      return "stress";
    case "healthy":
      return "healthy";
    default:
      return "healthy";
  }
}
