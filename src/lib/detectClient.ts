import { mapToAppClass, type AppClass, type MappedDetection } from "./detectMapping";

/**
 * Calls the serverless /api/detect route with an image and returns the mapped
 * detection (real model confidence preserved). The HF token stays server-side.
 */
export async function detectImage(file: Blob): Promise<MappedDetection & { file: Blob }> {
  const res = await fetch("/api/detect", {
    method: "POST",
    headers: { "Content-Type": file.type || "image/jpeg" },
    body: file,
  });
  if (!res.ok) {
    let detail = "";
    try {
      const j = await res.json();
      detail = j.error || "";
    } catch {
      /* ignore */
    }
    throw new Error(detail || `Detection failed (${res.status})`);
  }
  const mapped = (await res.json()) as MappedDetection;
  return { ...mapped, file };
}

/** Convert a File/Blob to a base64 data URL (used for report embedding). */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export type { AppClass };
export { mapToAppClass };
