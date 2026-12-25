// Vercel serverless function: real AI leaf/fruit disease detection.
//
// The browser POSTs an image as either:
//   - JSON  { "image": "data:<mime>;base64,...." }
//   - raw   image/* bytes (the request body is the binary image)
// We forward it to the Hugging Face Inference API for a pretrained
// PlantVillage image-classification model. The HF token never leaves the
// server (read from HUGGINGFACE_API_KEY, set in the Vercel project environment).
// The model label is mapped to a SantraSense class and the real model confidence
// is returned so the client can persist it.

import type { VercelRequest, VercelResponse } from "@vercel/node";
import { mapToAppClass, type HFPrediction } from "../src/lib/detectMapping";

const HF_MODEL_ID = process.env.HF_MODEL_ID || "linkanjarad/plant-disease-model";
const HF_URL = `https://api-inference.huggingface.co/models/${HF_MODEL_ID}`;
const HF_TOKEN = process.env.HUGGINGFACE_API_KEY;

function readDataUrl(dataUrl: string): { mime: string; buffer: Buffer } | null {
  const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!m) return null;
  return { mime: m[1], buffer: Buffer.from(m[2], "base64") };
}

async function readBody(req: VercelRequest): Promise<{ buffer: Buffer; mime: string } | null> {
  const contentType = (req.headers["content-type"] || "").toLowerCase();

  if (contentType.includes("application/json")) {
    const json = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (json?.image) {
      const parsed = readDataUrl(json.image);
      if (parsed) return parsed;
    }
    return null;
  }

  // Raw binary image (image/jpeg, image/png, ...). Vercel exposes the raw body
  // as a Buffer for non-JSON content types.
  const buf = req.body as unknown;
  if (Buffer.isBuffer(buf) && buf.length > 0) {
    const mime = contentType.split(";")[0] || "image/jpeg";
    return { buffer: buf, mime };
  }
  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!HF_TOKEN) {
    return res
      .status(500)
      .json({ error: "Server configuration error: HUGGINGFACE_API_KEY environment variable is not set." });
  }

  const body = await readBody(req).catch(() => null);
  if (!body) {
    return res.status(400).json({
      error: "Missing image. Send JSON { image: dataUrl } or raw image/* bytes.",
    });
  }

  let hfRes: Response;
  try {
    hfRes = await fetch(HF_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${HF_TOKEN}`, "Content-Type": body.mime },
      body: body.buffer,
    });
  } catch {
    return res.status(502).json({ error: "Failed to reach Hugging Face inference API." });
  }

  if (!hfRes.ok) {
    if (hfRes.status === 503) {
      return res
        .status(503)
        .json({ error: "Model is loading on Hugging Face. Retry in a few seconds." });
    }
    const detail = await hfRes.text().catch(() => "");
    return res
      .status(502)
      .json({ error: `Hugging Face error ${hfRes.status}`, detail: detail.slice(0, 500) });
  }

  let predictions: HFPrediction[] = [];
  try {
    const json = await hfRes.json();
    if (Array.isArray(json)) predictions = json as HFPrediction[];
    else if (Array.isArray(json?.[0])) predictions = json[0] as HFPrediction[];
  } catch {
    return res.status(502).json({ error: "Could not parse model response." });
  }

  const mapped = mapToAppClass(predictions, HF_MODEL_ID);
  return res.status(200).json(mapped);
}
