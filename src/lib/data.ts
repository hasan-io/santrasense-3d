// SantraSense data access layer.
//
// Talks to the `santra` Supabase schema for real persistence. When the frontend
// build has no Supabase credentials (e.g. local preview without env), it falls
// back to the bundled farm dataset so the UI still renders. Every mutation
// writes to the DB; reads prefer the DB and fall back to static data.

import { getSupabase, supabaseEnabled } from "./supabase";
import { LOCATIONS, getFarmTrees, type LocationId, type TreeSpec, type FarmLocation, type Zone } from "../data/farm";
import { classToState, type AppClass, type AlertRow, type DetectionRow, type TreeRow } from "./types";
import { selectSprayTargets } from "./metrics";

export * from "./types";
export { classToState, type AppClass, supabaseEnabled };

type SessionUser = { id: string; email: string | null };

/** Build TreeSpec[] from DB rows using the same per-zone sequential ids the 3D
 *  scene uses (zone + row-major counter), so live states map onto the twin. */
export function treesToTreeSpecs(rows: TreeRow[], slug: LocationId): TreeSpec[] {
  const layout = getFarmTrees(slug);
  const idSet = new Set(layout.map((t) => t.id));
  const byId = new Map(layout.map((t) => [t.id, t]));
  const counters: Record<Zone, number> = { A: 0, B: 0, C: 0, D: 0 };
  const out: TreeSpec[] = [];
  // sort row-major to match the scene's numbering
  const sorted = [...rows].sort((a, b) => a.row - b.row || a.col - b.col);
  for (const r of sorted) {
    counters[r.zone] += 1;
    const n = counters[r.zone];
    const id = `${r.zone}-${String(n).padStart(2, "0")}`;
    const base = byId.get(id);
    if (!base && !idSet.has(id)) continue; // guard against layout mismatch
    out.push({
      id,
      zone: r.zone,
      row: r.row,
      col: r.col,
      state: r.state,
      ndvi: r.ndvi ?? base?.ndvi ?? 0.7,
      moisture: r.moisture ?? base?.moisture ?? 25,
      confidence: r.confidence ?? base?.confidence ?? 95,
      history: base?.history ?? [80, 84, 87, 91],
      pest: (r.pest as TreeSpec["pest"]) ?? undefined,
      pestCount: r.pest_count ?? undefined,
    });
  }
  return out;
}

export async function listFarms(): Promise<FarmLocation[]> {
  if (supabaseEnabled) {
    const sb = getSupabase();
    const { data } = await sb.from("farms").select("slug").order("slug");
    const slugs = (data ?? []).map((f: { slug: string }) => f.slug) as LocationId[];
    if (slugs.length) return slugs.map((s) => LOCATIONS[s]).filter(Boolean);
  }
  return Object.values(LOCATIONS);
}

export async function getTrees(slug: LocationId): Promise<TreeSpec[]> {
  if (supabaseEnabled) {
    const sb = getSupabase();
    const farm = await sb.from("farms").select("id").eq("slug", slug).maybeSingle();
    if (farm.data?.id) {
      const { data } = await sb.from("trees").select("*").eq("farm_id", farm.data.id);
      if (data && data.length) return treesToTreeSpecs(data as TreeRow[], slug);
    }
  }
  return getFarmTrees(slug);
}

export async function getZones(slug: LocationId): Promise<Record<Zone, number>> {
  const fallback: Record<Zone, number> = { A: 34, B: 16, C: 28, D: 31 };
  if (supabaseEnabled) {
    const sb = getSupabase();
    const farm = await sb.from("farms").select("id").eq("slug", slug).maybeSingle();
    if (farm.data?.id) {
      const { data } = await sb.from("zones").select("zone, soil_moisture").eq("farm_id", farm.data.id);
      const map = { ...fallback };
      for (const z of data ?? []) map[z.zone as Zone] = z.soil_moisture;
      return map;
    }
  }
  return fallback;
}

export async function getAlerts(slug: LocationId): Promise<AlertRow[]> {
  if (!supabaseEnabled) return [];
  const sb = getSupabase();
  const farm = await sb.from("farms").select("id").eq("slug", slug).maybeSingle();
  if (!farm.data?.id) return [];
  const { data } = await sb
    .from("alerts")
    .select("*")
    .eq("farm_id", farm.data.id)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data ?? []) as AlertRow[];
}

/** Stored detections for a farm (most recent first), used to build the report. */
export async function getDetections(slug: LocationId): Promise<DetectionRow[]> {
  if (!supabaseEnabled) return [];
  const sb = getSupabase();
  const farm = await sb.from("farms").select("id").eq("slug", slug).maybeSingle();
  if (!farm.data?.id) return [];
  const { data } = await sb
    .from("detections")
    .select("*")
    .eq("farm_id", farm.data.id)
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? []) as DetectionRow[];
}

/** Store one real detection: scan + detection + auto alert, and update the tree. */
export async function storeDetection(opts: {
  slug: LocationId;
  treeId: string;
  appClass: AppClass;
  confidence: number;
  imagePath?: string | null;
  raw?: unknown;
}): Promise<{ scanId: string; detectionId: string; alertId: string | null }> {
  if (!supabaseEnabled) {
    // No persistence available — return placeholder ids so the UI flow still works.
    return { scanId: "local", detectionId: "local", alertId: null };
  }
  const sb = getSupabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  const farm = await sb.from("farms").select("id").eq("slug", opts.slug).maybeSingle();
  if (!farm.data?.id) throw new Error("Farm not found");
  const farmId = farm.data.id as string;
  const tree = await sb
    .from("trees")
    .select("id")
    .eq("farm_id", farmId)
    .eq("zone", opts.treeId[0] as Zone)
    .limit(1)
    .maybeSingle();
  const treeId = tree.data?.id ?? null;

  const scan = await sb
    .from("scans")
    .insert({ farm_id: farmId, created_by: user?.id ?? null })
    .select("id")
    .single();
  const scanId = scan.data?.id as string;

  const det = await sb
    .from("detections")
    .insert({
      scan_id: scanId,
      farm_id: farmId,
      tree_id: treeId,
      class: opts.appClass,
      confidence: opts.confidence,
      image_path: opts.imagePath ?? null,
      bbox: opts.raw ?? null,
      note: null,
      created_by: user?.id ?? null,
    })
    .select("id")
    .single();
  const detectionId = det.data?.id as string;

  // Update the tree's live state from the detection.
  if (treeId) {
    await sb.from("trees").update({ state: classToState(opts.appClass), confidence: opts.confidence }).eq("id", treeId);
  }

  // Auto-generate an alert for non-healthy detections.
  let alertId: string | null = null;
  if (opts.appClass !== "healthy") {
    const priority = opts.appClass === "citrus_canker" || opts.appClass === "leaf_miner" ? "urgent" : "moderate";
    const titleMap: Record<string, string> = {
      citrus_canker: "Citrus canker detected",
      leaf_miner: "Leaf miner activity detected",
      water_stress: "Water stress detected",
      other: "Unspecified issue detected",
    };
    const a = await sb
      .from("alerts")
      .insert({
        farm_id: farmId,
        detection_id: detectionId,
        priority,
        title: titleMap[opts.appClass] ?? "Issue detected",
        description: `${opts.treeId} classified as ${opts.appClass} with ${(opts.confidence * 100).toFixed(1)}% confidence.`,
        status: "open",
      })
      .select("id")
      .single();
    alertId = (a.data?.id as string) ?? null;
  }

  return { scanId, detectionId, alertId };
}

/** Record a precision spray mission over the flagged trees. */
export async function recordSpray(opts: {
  slug: LocationId;
  targetTreeIds: string[];
  chemical?: string;
  volumeMl?: number;
  savedMl?: number;
}): Promise<string | null> {
  if (!supabaseEnabled) return "local";
  const sb = getSupabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  const farm = await sb.from("farms").select("id").eq("slug", opts.slug).maybeSingle();
  if (!farm.data?.id) return null;
  const scan = await sb.from("scans").select("id").eq("farm_id", farm.data.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const { data } = await sb
    .from("spray_actions")
    .insert({
      farm_id: farm.data.id,
      scan_id: scan.data?.id ?? null,
      created_by: user?.id ?? null,
      target_tree_ids: opts.targetTreeIds,
      chemical: opts.chemical ?? null,
      volume_ml: opts.volumeMl ?? null,
      saved_ml: opts.savedMl ?? null,
      status: "executed",
    })
    .select("id")
    .single();
  // Mark sprayed trees back to healthy in the twin.
  if (opts.targetTreeIds.length) {
    const zones = opts.targetTreeIds.map((id) => id[0] as Zone);
    await sb.from("trees").update({ state: "healthy" }).in("zone", zones);
  }
  return (data?.id as string) ?? null;
}

export async function recordIrrigation(opts: {
  slug: LocationId;
  zone: Zone;
  durationMin?: number;
}): Promise<string | null> {
  if (!supabaseEnabled) return "local";
  const sb = getSupabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  const farm = await sb.from("farms").select("id").eq("slug", opts.slug).maybeSingle();
  if (!farm.data?.id) return null;
  const { data } = await sb
    .from("irrigation_actions")
    .insert({
      farm_id: farm.data.id,
      zone: opts.zone,
      created_by: user?.id ?? null,
      duration_min: opts.durationMin ?? 45,
      status: "executed",
    })
    .select("id")
    .single();
  // Raise the zone's soil moisture.
  await sb.from("zones").update({ soil_moisture: 30, updated_at: new Date().toISOString() }).eq("farm_id", farm.data.id).eq("zone", opts.zone);
  return (data?.id as string) ?? null;
}

/* ---------------- Auth ---------------- */

export async function signInWithMagicLink(email: string): Promise<void> {
  if (!supabaseEnabled) throw new Error("Supabase not configured");
  const sb = getSupabase();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  if (!supabaseEnabled) return;
  await getSupabase().auth.signOut();
}

export function onAuthChange(cb: (user: SessionUser | null) => void) {
  if (!supabaseEnabled) {
    cb(null);
    return () => {};
  }
  const sb = getSupabase();
  sb.auth.getUser().then(({ data }) => {
    cb(data.user ? { id: data.user.id, email: data.user.email ?? null } : null);
  });
  const { data } = sb.auth.onAuthStateChange((_event, session) => {
    cb(session?.user ? { id: session.user.id, email: session.user.email ?? null } : null);
  });
  return () => data.subscription.unsubscribe();
}

export interface ImpactSummary {
  beforeSpray: number;
  afterSpray: number;
  chemicalSavedMl: number;
  waterSavedL: number;
  yieldProtectedKg: number;
}

/** Compute before/after affected-tree counts from a tree spec list + actions. */
export function computeImpact(trees: TreeSpec[]): {
  flagged: number;
  healthy: number;
  total: number;
  targets: TreeSpec[];
} {
  const targets = selectSprayTargets(trees);
  return {
    flagged: targets.length,
    healthy: trees.filter((t) => t.state === "healthy").length,
    total: trees.length,
    targets,
  };
}
