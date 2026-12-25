// Shared mapping between a pretrained PlantVillage-style image classifier and the
// five SantraSense orchard classes. The pretrained model does NOT natively output
// citrus-canker / leaf-miner / water-stress labels (see README "AI model" section),
// so the inference label is mapped heuristically. The raw model confidence is always
// preserved and surfaced to the user.

export type AppClass =
  | "healthy"
  | "citrus_canker"
  | "leaf_miner"
  | "water_stress"
  | "other";

export const APP_CLASSES: AppClass[] = [
  "healthy",
  "citrus_canker",
  "leaf_miner",
  "water_stress",
  "other",
];

export interface HFPrediction {
  label: string;
  score: number;
}

export interface MappedDetection {
  appClass: AppClass;
  confidence: number;
  raw: HFPrediction[];
  model: string;
}

// Order matters: more specific patterns first.
const KEYWORD_RULES: Array<{ re: RegExp; cls: AppClass }> = [
  { re: /canker/i, cls: "citrus_canker" },
  {
    re: /leaf[\s_-]?miner|leaf_minor|leafminer|phyllocnistis/i,
    cls: "leaf_miner",
  },
  {
    re: /(water[\s_-]?stress|drought|wilt|dryness|moisture[\s_-]?deficit)/i,
    cls: "water_stress",
  },
  { re: /(healthy|no[\s_-]?disease|good|normal|fine)/i, cls: "healthy" },
];

export function mapToAppClass(
  predictions: HFPrediction[] | null | undefined,
  model: string,
  defaultClass: AppClass = "other"
): MappedDetection {
  const raw = predictions ?? [];
  const top = raw.length ? raw[0] : null;
  if (!top) {
    return { appClass: defaultClass, confidence: 0, raw, model };
  }
  for (const { re, cls } of KEYWORD_RULES) {
    if (re.test(top.label)) {
      return { appClass: cls, confidence: top.score, raw, model };
    }
  }
  if (/healthy|good|normal/i.test(top.label)) {
    return { appClass: "healthy", confidence: top.score, raw, model };
  }
  return { appClass: "other", confidence: top.score, raw, model };
}

/** Human-readable label for a detection class. */
export function classLabel(cls: AppClass): string {
  switch (cls) {
    case "healthy":
      return "Healthy";
    case "citrus_canker":
      return "Citrus canker";
    case "leaf_miner":
      return "Leaf miner";
    case "water_stress":
      return "Water stress";
    default:
      return "Other / unknown";
  }
}
