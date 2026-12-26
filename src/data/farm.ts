export type Zone = "A" | "B" | "C" | "D";
export type TreeState = "healthy" | "stress" | "disease";
export type SeasonId = "ambia" | "mrig" | "hastha";
export type LocationId = "nagpur" | "amravati" | "wardha" | "narkhed" | "yavatmal";
export type WeatherId = "clear" | "partly_cloudy" | "monsoon_rain" | "heat_wave" | "morning_fog";
export type FlightTypeId = "health" | "irrigation" | "spray_verify";
export type RepeatScheduleId = "once" | "daily" | "weekly" | "biweekly";

export interface TreeStateFull {
  state: TreeState;
  diseaseConfidence: number;
  flagged: boolean;
  moisture: number;
  recentlySprayed: boolean;
  pest: "leaf_miner" | "psyllid" | "aphid" | null;
}

export interface TreeSpec {
  id: string;
  zone: Zone;
  row: number;
  col: number;
  state: TreeState;
  ndvi: number;
  moisture: number;
  confidence: number;
  history: number[];
  pest?: "leaf_miner" | "psyllid" | "aphid";
  pestCount?: number;
}

export const COLS = 8;
export const ROWS = 6;
export const SPACING_X = 7;
export const SPACING_Z = 8;

/** Irregular parcel: zone membership per grid cell (row-major). */
const ZONE_MAP: Zone[][] = [
  ["A", "A", "B", "B", "B", "C", "C", "D"],
  ["A", "A", "B", "B", "B", "C", "C", "D"],
  ["A", "A", "B", "B", "C", "C", "D", "D"],
  ["A", "A", "B", "B", "C", "C", "D", "D"],
  ["A", "A", "B", "B", "C", "C", "D", "D"],
  ["A", "A", "B", "B", "C", "D", "D", "D"],
];

function buildTrees(): TreeSpec[] {
  const counters: Record<Zone, number> = { A: 0, B: 0, C: 0, D: 0 };
  const out: TreeSpec[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const zone = ZONE_MAP[r][c];
      counters[zone] += 1;
      const n = counters[zone];
      let state: TreeState = "healthy";
      if (zone === "B" && [2, 5, 7, 10, 13].includes(n)) state = "stress";
      if (zone === "C" && [4, 7, 9].includes(n)) state = "disease";
      const ndvi =
        state === "healthy"
          ? 0.74 + ((r * 3 + c) % 7) * 0.008
          : state === "stress"
            ? 0.51 + ((r + c) % 5) * 0.01
            : 0.42 + ((r * 2 + c) % 4) * 0.012;
      const moisture =
        zone === "B" ? 14 + ((r * 5 + c * 3) % 5) : 27 + ((r * 7 + c * 2) % 9);
      const history =
        state === "disease"
          ? [82, 74, 61, 44]
          : state === "stress"
            ? [78, 72, 66, 58]
            : [79 + ((r + c) % 5), 82 + ((r * 2 + c) % 4), 84 + ((r + c * 2) % 4), 86 + ((r * 3 + c) % 3)];

      // Pest mapping for visual badges during scan
      let pest: "leaf_miner" | "psyllid" | "aphid" | undefined;
      let pestCount: number | undefined;
      if (zone === "A" && (n === 3 || n === 7)) {
        pest = "leaf_miner";
        pestCount = 34;
      } else if (zone === "B" && n === 5) {
        pest = "aphid";
        pestCount = 18;
      } else if (zone === "C" && n === 4) {
        pest = "psyllid";
        pestCount = 6;
      }

      out.push({
        id: `${zone}-${String(n).padStart(2, "0")}`,
        zone,
        row: r,
        col: c,
        state,
        ndvi: Number(ndvi.toFixed(3)),
        moisture,
        confidence: state === "disease" ? 94.2 : state === "stress" ? 88.7 : 96.5,
        history,
        pest,
        pestCount,
      });
    }
  }
  return out;
}

export const TREES: TreeSpec[] = buildTrees();

export const ZONE_TREES: Record<Zone, TreeSpec[]> = {
  A: TREES.filter((t) => t.zone === "A"),
  B: TREES.filter((t) => t.zone === "B"),
  C: TREES.filter((t) => t.zone === "C"),
  D: TREES.filter((t) => t.zone === "D"),
};

export const ZONE_COLOR: Record<Zone, string> = {
  A: "#5FBF74",
  B: "#E9B23C",
  C: "#E2503C",
  D: "#5FBF74",
};

export const STATE_COLOR: Record<TreeState, string> = {
  healthy: "#5FBF74",
  stress: "#E9B23C",
  disease: "#E2503C",
};

export function treeWorld(t: { row: number; col: number }) {
  return {
    x: (t.col - (COLS - 1) / 2) * SPACING_X,
    z: (t.row - (ROWS - 1) / 2) * SPACING_Z,
  };
}

export const SPRAY_TARGETS = ["C-04", "C-07", "C-09"];

export const SENSORS = [
  { zone: "A" as Zone, moisture: 34, label: "SS-A1" },
  { zone: "B" as Zone, moisture: 16, label: "SS-B2" },
  { zone: "B" as Zone, moisture: 18, label: "SS-B4" },
  { zone: "C" as Zone, moisture: 28, label: "SS-C1" },
  { zone: "D" as Zone, moisture: 31, label: "SS-D3" },
  { zone: "A" as Zone, moisture: 33, label: "SS-A4" },
];

export const YIELD_HISTORY = [
  { season: "2023", label: "Mrig Bahar", kg: 318 },
  { season: "2024", label: "Ambia Bahar", kg: 366 },
  { season: "2025", label: "Mrig Bahar", kg: 391 },
  { season: "2026", label: "Ambia Bahar", kg: 423, current: true },
];

export interface FarmLocation {
  id: LocationId;
  name: string;
  grower: string;
  coords: string;
  district: string;
  temp: number;
  seasonDefault: SeasonId;
  seasonText: string;
  soilHue: string;
  hillsColor: number;
  treeCount: number;
  columns: number;
  rows: number;
  spacingX: number;
  spacingZ: number;
  slope: number;
  soilKind: "laterite" | "dark" | "black" | "sandy" | "mixed";
  defaultWeather: WeatherId;
  humidity: number;
}

export const LOCATIONS: Record<LocationId, FarmLocation> = {
  nagpur: {
    id: "nagpur",
    name: "Patil Orange Orchard, Nagpur",
    grower: "Grower: R. Patil · Dist. Nagpur, MH",
    coords: "21.1458°N, 79.0882°E",
    district: "Nagpur",
    temp: 34,
    seasonDefault: "ambia",
    seasonText: "Ambia Bahar — Peak flowering & fruit set",
    soilHue: "#B07048",
    hillsColor: 0x51765f,
    treeCount: 48,
    columns: 8,
    rows: 6,
    spacingX: 7,
    spacingZ: 8,
    slope: 0,
    soilKind: "laterite",
    defaultWeather: "clear",
    humidity: 31,
  },
  amravati: {
    id: "amravati",
    name: "Deshmukh Orchard, Amravati",
    grower: "Grower: S. Deshmukh · Morshi-Warud Belt, MH",
    coords: "21.3197°N, 77.9258°E",
    district: "Amravati",
    temp: 28,
    seasonDefault: "mrig",
    seasonText: "Mrig Bahar — Post-monsoon growth",
    soilHue: "#80533D",
    hillsColor: 0x6e7855,
    treeCount: 52,
    columns: 8,
    rows: 7,
    spacingX: 6.6,
    spacingZ: 7.4,
    slope: 0.055,
    soilKind: "dark",
    defaultWeather: "partly_cloudy",
    humidity: 48,
  },
  wardha: {
    id: "wardha",
    name: "Thakre Farm, Wardha",
    grower: "Grower: S. Thakre · Wardha, MH",
    coords: "20.7453°N, 78.6022°E",
    district: "Wardha",
    temp: 31,
    seasonDefault: "ambia",
    seasonText: "Ambia Bahar — Silt fertile basin vegetative vigour",
    soilHue: "#35312B",
    hillsColor: 0x486b58,
    treeCount: 40,
    columns: 8,
    rows: 5,
    spacingX: 8.1,
    spacingZ: 9.0,
    slope: 0.01,
    soilKind: "black",
    defaultWeather: "partly_cloudy",
    humidity: 62,
  },
  narkhed: {
    id: "narkhed",
    name: "Kolhe Orange Farm, Narkhed",
    grower: "Grower: A. Kolhe · Narkhed, MH",
    coords: "21.4933°N, 78.5303°E",
    district: "Narkhed",
    temp: 38,
    seasonDefault: "hastha",
    seasonText: "Hastha Bahar — Pre-harvest maturation & colour break",
    soilHue: "#BD7650",
    hillsColor: 0x5a7c64,
    treeCount: 35,
    columns: 7,
    rows: 5,
    spacingX: 7.6,
    spacingZ: 8.3,
    slope: 0,
    soilKind: "sandy",
    defaultWeather: "heat_wave",
    humidity: 18,
  },
  yavatmal: {
    id: "yavatmal",
    name: "Raut Orchard, Yavatmal",
    grower: "Grower: S. Raut · Yavatmal, MH",
    coords: "20.3888°N, 78.1204°E",
    district: "Yavatmal",
    temp: 26,
    seasonDefault: "hastha",
    seasonText: "Hastha Bahar — Post-rain moisture",
    soilHue: "#6F5844",
    hillsColor: 0x60735a,
    treeCount: 45,
    columns: 9,
    rows: 5,
    spacingX: 6.8,
    spacingZ: 8.0,
    slope: -0.02,
    soilKind: "mixed",
    defaultWeather: "morning_fog",
    humidity: 74,
  },
};

export interface SeasonInfo {
  id: SeasonId;
  name: string;
  sub: string;
  months: string;
  fruitState: "budding" | "ripe_plump" | "harvest_mature";
  fruitScale: number;
  canopyGreen: number;
}

export const SEASONS: Record<SeasonId, SeasonInfo> = {
  ambia: {
    id: "ambia",
    name: "🌸 Ambia Bahar",
    sub: "Flowering & Young Fruit Set",
    months: "February – March",
    fruitState: "budding",
    fruitScale: 0.85,
    canopyGreen: 0x2f6b34,
  },
  mrig: {
    id: "mrig",
    name: "🍂 Mrig Bahar",
    sub: "Monsoon Flush & Fruit Sizing",
    months: "June – July",
    fruitState: "ripe_plump",
    fruitScale: 1.15,
    canopyGreen: 0x245e2c,
  },
  hastha: {
    id: "hastha",
    name: "❄️ Hastha Bahar",
    sub: "Autumn Flush & Harvest Maturity",
    months: "October – November",
    fruitState: "harvest_mature",
    fruitScale: 1.05,
    canopyGreen: 0x3d703b,
  },
};

export interface WeatherPreset {
  id: WeatherId;
  label: string;
  icon: string;
  temp: number;
  humidity: number;
  alert?: string;
  rain: boolean;
  heat: boolean;
  fog: boolean;
}

export const WEATHERS: Record<WeatherId, WeatherPreset> = {
  clear: {
    id: "clear",
    label: "☀️ Clear",
    icon: "Sun",
    temp: 34,
    humidity: 31,
    rain: false,
    heat: false,
    fog: false,
  },
  partly_cloudy: {
    id: "partly_cloudy",
    label: "🌤️ Partly Cloudy",
    icon: "CloudSun",
    temp: 32,
    humidity: 42,
    rain: false,
    heat: false,
    fog: false,
  },
  monsoon_rain: {
    id: "monsoon_rain",
    label: "🌧️ Monsoon Rain",
    icon: "CloudRain",
    temp: 26,
    humidity: 88,
    rain: true,
    heat: false,
    fog: false,
  },
  heat_wave: {
    id: "heat_wave",
    label: "🌡️ Heat Wave 44°C",
    icon: "Flame",
    temp: 44,
    humidity: 18,
    alert: "⚠️ Extreme heat detected — fruit stress risk high",
    rain: false,
    heat: true,
    fog: false,
  },
  morning_fog: {
    id: "morning_fog",
    label: "🌫️ Morning Fog",
    icon: "CloudFog",
    temp: 19,
    humidity: 78,
    rain: false,
    heat: false,
    fog: true,
  },
};

/** Build a deterministic orchard dataset sized and stressed for each district. */
export function getFarmTrees(locationId: LocationId): TreeSpec[] {
  if (locationId === "nagpur") return buildTrees();

  const farm = LOCATIONS[locationId];
  const total = farm.treeCount;
  const perZone: Record<Zone, number> = {
    A: Math.round(total * 0.25),
    B: Math.round(total * 0.29),
    C: Math.round(total * 0.23),
    D: 0,
  };
  perZone.D = total - perZone.A - perZone.B - perZone.C;
  const zoneOrder: Zone[] = ["A", "B", "C", "D"];
  const quotaEnd: number[] = [];
  let accum = 0;
  for (const z of zoneOrder) {
    accum += perZone[z];
    quotaEnd.push(accum);
  }
  const zoneCount: Record<Zone, number> = { A: 0, B: 0, C: 0, D: 0 };
  const out: TreeSpec[] = [];

  for (let i = 0; i < total; i++) {
    const row = Math.floor(i / farm.columns);
    const col = i % farm.columns;
    const zIndex = quotaEnd.findIndex((end) => i < end);
    const zone = zoneOrder[Math.max(0, zIndex)];
    zoneCount[zone] += 1;
    const n = zoneCount[zone];
    let state: TreeState = "healthy";

    if (locationId === "amravati" && zone === "B" && [3, 8, 12].includes(n)) state = "stress";
    if (locationId === "wardha" && [2, 3, 5, 8, 11, 14].includes(n) && zone === "B") state = "stress";
    if (locationId === "narkhed" && zone === "B" && [2, 4, 6, 8, 10, 12, 14].includes(n)) state = "stress";
    if (locationId === "yavatmal" && zone === "C" && [3, 6, 8, 10].includes(n)) state = "disease";
    const ndvi = state === "healthy" ? 0.75 + ((row * 3 + col) % 8) * 0.014 : state === "stress" ? 0.48 + ((row + col) % 5) * 0.015 : 0.38 + ((row * 2 + col) % 4) * 0.02;
    const moisture = zone === "B" ? Math.max(12, farm.humidity / 3 + ((row * 5 + col * 3) % 7) - 3) : Math.round(farm.humidity * 0.45 + ((row * 7 + col * 2) % 10));
    const pest = locationId === "yavatmal" && zone === "C" && n === 3 ? "psyllid" : undefined;
    const count = pest === "psyllid" ? 8 : undefined;
    out.push({
      id: `${zone}-${String(n).padStart(2, "0")}`,
      zone,
      row,
      col,
      state,
      ndvi: Number(ndvi.toFixed(3)),
      moisture: Math.round(moisture),
      confidence: state === "disease" ? 94.2 : state === "stress" ? 88.7 : 96.5,
      history: state === "disease" ? [82, 74, 61, 44] : state === "stress" ? [78, 72, 66, 58] : [80, 84, 87, 91],
      pest,
      pestCount: count,
    });
  }
  return out;
}

export interface EvidenceCardData {
  id: string;
  treeId: string;
  zone: Zone;
  title: string;
  issue: string;
  confidence: number;
  image: string;
  type: "disease" | "stress" | "fruit" | "pest";
  overlayColor: string;
  bbox: { x: number; y: number; w: number; h: number };
  note: string;
}

export const EVIDENCE_IMAGES: EvidenceCardData[] = [
  {
    id: "ev-1",
    treeId: "C-07",
    zone: "C",
    title: "Citrus Canker Lesions",
    issue: "Xanthomonas citri necrotic spot with chlorotic halo",
    confidence: 94.2,
    image: "/images/leaf-canker-drone.jpg",
    type: "disease",
    overlayColor: "#E2503C",
    bbox: { x: 28, y: 32, w: 44, h: 38 },
    note: "Raised corky lesions detected on 14 leaves across canopy. Immediate copper spray recommended.",
  },
  {
    id: "ev-2",
    treeId: "B-05",
    zone: "B",
    title: "Canopy Water Stress & Wilting",
    issue: "Severe moisture deficit (Soil moisture 14.8%)",
    confidence: 88.7,
    image: "/images/water-stress-drone.jpg",
    type: "stress",
    overlayColor: "#E9B23C",
    bbox: { x: 22, y: 20, w: 56, h: 60 },
    note: "Leaf curl angle > 35° with stomatal closure thermal signature. 45 min drip required.",
  },
  {
    id: "ev-3",
    treeId: "A-04",
    zone: "A",
    title: "Fruit Sizing & Maturity Index",
    issue: "73% fruits at optimal diameter (58–64 mm)",
    confidence: 96.5,
    image: "/images/fruit-maturity-drone.jpg",
    type: "fruit",
    overlayColor: "#5FBF74",
    bbox: { x: 30, y: 26, w: 40, h: 48 },
    note: "AI fruit detection counted 24 prime fruits on this branch. Harvest projected in ~3 weeks.",
  },
  {
    id: "ev-4",
    treeId: "A-07",
    zone: "A",
    title: "Leaf Miner Insect Trails",
    issue: "Phyllocnistis citrella serpentine infestation",
    confidence: 91.5,
    image: "/images/leaf-miner-drone.jpg",
    type: "pest",
    overlayColor: "#F97316",
    bbox: { x: 24, y: 28, w: 52, h: 44 },
    note: "Active serpentine mines on tender flush. Smart pheromone trap reading: 34 insects/day.",
  },
];

export interface AutomationPhase {
  phase: number;
  days: string;
  title: string;
  percent: number;
  description: string;
  irrigation: "Manual" | "Semi-Auto" | "Fully Autonomous";
  spray: "Manual" | "Human Approval" | "Human Approval";
  scheduling: "Manual" | "Adaptive" | "Fully Autonomous";
}

export const AUTOMATION_PHASES: AutomationPhase[] = [
  {
    phase: 1,
    days: "Day 1 – 30",
    title: "Learning Phase",
    percent: 40,
    description: "System collecting baseline orchard microclimate data. Manual oversight recommended for all decisions.",
    irrigation: "Manual",
    spray: "Manual",
    scheduling: "Manual",
  },
  {
    phase: 2,
    days: "Day 31 – 90",
    title: "Calibrating",
    percent: 75,
    description: "Microclimate patterns established for this orchard. Irrigation & scheduling now fully automatic.",
    irrigation: "Fully Autonomous",
    spray: "Human Approval",
    scheduling: "Adaptive",
  },
  {
    phase: 3,
    days: "Day 90+",
    title: "Full Intelligence",
    percent: 92,
    description: "Orchard fully profiled across seasonal bahars. Only spray approvals require human tap; all other operations run autonomously.",
    irrigation: "Fully Autonomous",
    spray: "Human Approval",
    scheduling: "Fully Autonomous",
  },
];
