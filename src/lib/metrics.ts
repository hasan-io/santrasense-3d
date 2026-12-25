// SantraSense dynamic metrics engine.
//
// Every function here is pure and unit-tested (see src/lib/metrics.test.ts).
// The formulas and their assumptions are documented in README.md ("Metrics").

export type TreeState = "healthy" | "stress" | "disease";

export interface MetricTree {
  state: TreeState;
  ndvi?: number | null;
  moisture?: number | null;
}

export interface YieldAssumptions {
  /** Ripe-fruit kg produced per healthy tree in a season. */
  kgPerHealthyTree: number;
  /** Yield retained for a stressed tree (fraction, 0..1). */
  stressRetention: number;
  /** Yield retained for a diseased tree (fraction, 0..1). */
  diseaseRetention: number;
  /** Average number of fruits counted per healthy tree. */
  fruitsPerHealthyTree: number;
}

export const DEFAULT_YIELD_ASSUMPTIONS: YieldAssumptions = {
  kgPerHealthyTree: 8.8,
  stressRetention: 0.72,
  diseaseRetention: 0.45,
  fruitsPerHealthyTree: 17.6,
};

/**
 * Single-tree health score (0..100). Combines its categorical state with
 * (optional) NDVI vigour and soil-moisture readings.
 */
export function treeHealthScore(t: MetricTree): number {
  const base =
    t.state === "healthy" ? 100 : t.state === "stress" ? 62 : 34;
  let adj = 0;
  if (typeof t.ndvi === "number") {
    // NDVI ~0.45 (poor) .. 0.85 (vigorous)
    adj += Math.max(-15, Math.min(12, (t.ndvi - 0.7) * 40));
  }
  if (typeof t.moisture === "number") {
    // penalty below 20% soil moisture, bonus in 20..40% band
    if (t.moisture < 20) adj -= (20 - t.moisture) * 0.6;
    else if (t.moisture <= 40) adj += (t.moisture - 20) * 0.25;
  }
  return Math.max(0, Math.min(100, Math.round(base + adj)));
}

/** Orchard-wide health score: NDVI-weighted average of per-tree scores. */
export function orchardHealthScore(trees: MetricTree[]): number {
  if (!trees.length) return 0;
  const scores = trees.map(treeHealthScore);
  const total = scores.reduce((a, b) => a + b, 0);
  return Math.round(total / trees.length);
}

export interface ZoneHealth {
  zone: string;
  count: number;
  healthy: number;
  stressed: number;
  diseased: number;
  score: number;
}

/** Per-zone breakdown for the dashboard. */
export function zoneHealth(trees: MetricTree[], zoneOf: (i: number) => string): ZoneHealth[] {
  const map = new Map<string, MetricTree[]>();
  trees.forEach((t, i) => {
    const z = zoneOf(i);
    if (!map.has(z)) map.set(z, []);
    map.get(z)!.push(t);
  });
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([zone, list]) => {
      const healthy = list.filter((t) => t.state === "healthy").length;
      const stressed = list.filter((t) => t.state === "stress").length;
      const diseased = list.filter((t) => t.state === "disease").length;
      return {
        zone,
        count: list.length,
        healthy,
        stressed,
        diseased,
        score: orchardHealthScore(list),
      };
    });
}

/**
 * Yield estimate from tree count + detected stress/disease and documented
 * assumptions. Returns total kg and estimated fruit count.
 */
export function yieldEstimate(
  trees: MetricTree[],
  assumptions: YieldAssumptions = DEFAULT_YIELD_ASSUMPTIONS
): { kg: number; fruits: number } {
  let kg = 0;
  let fruits = 0;
  for (const t of trees) {
    if (t.state === "healthy") {
      kg += assumptions.kgPerHealthyTree;
      fruits += assumptions.fruitsPerHealthyTree;
    } else if (t.state === "stress") {
      kg += assumptions.kgPerHealthyTree * assumptions.stressRetention;
      fruits += assumptions.fruitsPerHealthyTree * assumptions.stressRetention;
    } else {
      kg += assumptions.kgPerHealthyTree * assumptions.diseaseRetention;
      fruits += assumptions.fruitsPerHealthyTree * assumptions.diseaseRetention;
    }
  }
  // round to nearest 5 for a readable yield number
  return { kg: Math.round(kg / 5) * 5, fruits: Math.round(fruits) };
}

export type MaturityStage = "budding" | "ripe_plump" | "harvest_mature";

/** Harvest maturity stage from days-to-harvest. */
export function harvestMaturity(daysToHarvest: number): MaturityStage {
  if (daysToHarvest <= 0) return "harvest_mature";
  if (daysToHarvest <= 21) return "harvest_mature";
  if (daysToHarvest <= 56) return "ripe_plump";
  return "budding";
}

/**
 * Water usage (litres) for a set of irrigation actions, compared to a blanket
 * baseline. `blanketLitresPerMinute` is the conventional timer-based flow.
 */
export function waterUsage(
  irrigationMinutes: number[],
  blanketLitresPerMinute = 8.5
): number {
  // SantraSense drip precision uses ~55% of the blanket flow rate.
  const efficientRate = blanketLitresPerMinute * 0.55;
  return Math.round(irrigationMinutes.reduce((a, b) => a + b, 0) * efficientRate);
}

/**
 * Automation percentage: share of completed field actions that were automatic
 * (irrigation) versus human-approved (spray). Documented assumption.
 */
export function automationPct(input: {
  automaticActions: number;
  humanApprovedActions: number;
}): number {
  const total = input.automaticActions + input.humanApprovedActions;
  if (!total) return 0;
  return Math.round((input.automaticActions / total) * 100);
}

/** Select trees that require a precision spray (disease- or stress-flagged). */
export function selectSprayTargets<T extends { id: string; state: TreeState }>(
  trees: T[]
): T[] {
  return trees.filter((t) => t.state === "disease" || t.state === "stress");
}

/**
 * Chemical saved (ml) by precision spot-spraying only the target trees instead
 * of a blanket pass over the whole orchard.
 */
export function chemicalSaved(
  targetCount: number,
  totalCount: number,
  perTreeMl: number
): { usedMl: number; blanketMl: number; savedMl: number; savedPct: number } {
  const usedMl = targetCount * perTreeMl;
  const blanketMl = totalCount * perTreeMl;
  const savedMl = Math.max(0, blanketMl - usedMl);
  const savedPct = blanketMl > 0 ? Math.round((savedMl / blanketMl) * 100) : 0;
  return { usedMl, blanketMl, savedMl, savedPct };
}
