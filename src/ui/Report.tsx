import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { jsPDF } from "jspdf";
import {
  AlertTriangle,
  Bug,
  Check,
  Download,
  Droplets,
  Layers,
  MapPin,
  Plane,
  Share2,
  Sparkles,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import {
  EVIDENCE_IMAGES,
  ZONE_COLOR,
  type TreeSpec,
  type EvidenceCardData,
  type FarmLocation,
  type Zone,
} from "../data/farm";
import fruitMacro from "../../public/images/fruit-macro.jpg";

type T = (k: string, vars?: Record<string, string | number>) => string;

function ScoreDial({ score }: { score: number }) {
  const r = 58;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[148px] w-[148px] shrink-0">
      <svg viewBox="0 0 148 148" className="h-full w-full -rotate-90">
        <circle cx="74" cy="74" r={r} fill="none" stroke="#DCD0B8" strokeWidth="11" />
        <motion.circle
          cx="74"
          cy="74"
          r={r}
          fill="none"
          stroke="#F97316"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (score / 100) * c }}
          transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="font-display text-[46px] leading-[0.85] text-[#14261B]">{score}</div>
        <div className="mono mt-1 text-[8px] uppercase tracking-[0.26em] text-[#7A6A4E]">/ 100</div>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="mono text-[8px] uppercase tracking-[0.28em] text-[#8A7B5D]">{children}</span>
      <span className="h-px flex-1 bg-[#D8CCB2]" />
    </div>
  );
}

function PriorityTag({ level, label }: { level: "urgent" | "moderate" | "low" | "optimal"; label: string }) {
  const styles = {
    urgent: "bg-[#B23C2C] text-[#FFF5F2] border-[#932A1D]",
    moderate: "bg-[#D9822B] text-[#FFF9F2] border-[#B2651B]",
    low: "bg-[#3D8353] text-[#F2FFF6] border-[#2E6B41]",
    optimal: "bg-[#2563EB] text-[#EFF6FF] border-[#1D4ED8]",
  };
  return (
    <span
      className={`mono inline-flex items-center rounded-[2px] border px-[6px] py-[2px] text-[7.5px] font-semibold uppercase tracking-[0.16em] ${styles[level]}`}
    >
      {label}
    </span>
  );
}

function ndviTone(value: number) {
  if (value < 0.5) {
    const k = Math.max(0, value / 0.5);
    return `rgb(${Math.round(21 + 11 * k)},${Math.round(54 + 111 * k)},${Math.round(202 - 110 * k)})`;
  }
  if (value < 0.7) {
    const k = (value - 0.5) / 0.2;
    return `rgb(${Math.round(32 + 204 * k)},${Math.round(165 + 52 * k)},${Math.round(92 - 39 * k)})`;
  }
  const k = Math.min(1, (value - 0.7) / 0.3);
  return `rgb(${Math.round(236 - 27 * k)},${Math.round(217 - 161 * k)},${Math.round(53 + 9 * k)})`;
}

function NdviHeatmapCanvas({ trees, location }: { trees: TreeSpec[]; location: FarmLocation }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const W = 640;
  const H = 420;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = W;
    canvas.height = H;

    // Base layer: low-frequency NDVI gradient field (so the whole canvas reads as a continuous heatmap)
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = ndviTone(0.58);
    ctx.fillRect(0, 0, W, H);

    const padX = 46;
    const padY = 38;
    const cellW = (W - padX * 2) / location.columns;
    const cellH = (H - padY * 2) / location.rows;
    const pointFor = (tree: TreeSpec) => ({
      x: padX + (tree.col + 0.5) * cellW,
      y: padY + (tree.row + 0.5) * cellH,
    });

    // Soft overlapping radial blobs per tree, blended additively then blurred for a smooth thermal look
    const blobCanvas = document.createElement("canvas");
    blobCanvas.width = W;
    blobCanvas.height = H;
    const bctx = blobCanvas.getContext("2d")!;
    bctx.filter = "blur(26px)";
    const radius = Math.max(cellW, cellH) * 1.55;
    for (const tree of trees) {
      const p = pointFor(tree);
      const jitterX = ((tree.row * 13 + tree.col * 7) % 9) - 4;
      const jitterY = ((tree.row * 17 + tree.col * 5) % 9) - 4;
      const grad = bctx.createRadialGradient(p.x + jitterX, p.y + jitterY, 0, p.x + jitterX, p.y + jitterY, radius);
      const c = ndviTone(tree.ndvi);
      grad.addColorStop(0, c);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      bctx.fillStyle = grad;
      bctx.beginPath();
      bctx.arc(p.x + jitterX, p.y + jitterY, radius, 0, Math.PI * 2);
      bctx.fill();
    }
    ctx.drawImage(blobCanvas, 0, 0);

    // Fine mottled texture so it reads as organic sensor data rather than flat color
    ctx.globalAlpha = 0.07;
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? "#ffffff" : "#000000";
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    ctx.globalAlpha = 1;

    // Location pin labels for context, styled like a real remote-sensing map legend
    const pins = [
      { x: padX + cellW * 0.6, y: padY + cellH * 0.5, label: `${location.district} Zone A` },
      { x: W - padX - cellW * 0.9, y: padY + cellH * 1.2, label: "Zone C — stress cluster" },
      { x: padX + cellW * 1.4, y: H - padY - cellH * 0.7, label: "Soil sensor" },
    ];
    ctx.font = "700 11px 'IBM Plex Mono', monospace";
    for (const pin of pins) {
      ctx.fillStyle = "#E2503C";
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      const textW = ctx.measureText(pin.label).width;
      ctx.fillStyle = "rgba(8,21,13,0.88)";
      ctx.fillRect(pin.x + 7, pin.y - 10, textW + 10, 16);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(pin.label, pin.x + 12, pin.y + 2);
    }
  }, [trees, location]);

  return <canvas ref={canvasRef} className="h-auto w-full rounded-[2px]" style={{ imageRendering: "pixelated" as const }} />;
}

function NdviHeatmapCard({ t, trees, location }: { t: T; trees: TreeSpec[]; location: FarmLocation }) {
  const mean = trees.length ? trees.reduce((sum, item) => sum + item.ndvi, 0) / trees.length : 0.68;
  return (
    <div className="border border-[#D8CCB2] bg-[#EFE7D5] p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers size={13} className="text-[#2F7D43]" />
          <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-[#14261B]">
            {t("report.ndviTitle")}
          </span>
        </div>
        <span className="text-[11px] font-semibold tracking-[0.1em] text-[#4C5C46]">Mean: {mean.toFixed(2)}</span>
      </div>
      <p className="mt-1 text-[11px] font-medium text-[#5A6B5B]">{t("report.ndviSub")}</p>

      {/* True aerial NDVI heatmap: smooth blurred thermal blobs with sensor pin labels */}
      <div className="relative mt-3 overflow-hidden border border-[#BFB18E] shadow-inner">
        <NdviHeatmapCanvas trees={trees} location={location} />
      </div>

      <div className="mt-3 h-[12px] w-full border border-[#A89979]" style={{ background: "linear-gradient(90deg,#1537CF 0%,#20A35A 50%,#ECDD37 70%,#ED3C37 100%)" }} />
      <div className="mt-1 flex justify-between text-[11px] font-semibold text-[#344434]">
        <span>0.0 · {t("report.ndvi.severe")}</span><span>0.5 · {t("report.ndvi.healthy")}</span><span>1.0 · {t("report.ndvi.dense")}</span>
      </div>
    </div>
  );
}

function EvidenceModal({
  card,
  onClose,
}: {
  card: EvidenceCardData;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative max-w-[620px] overflow-hidden border border-[#D8CCB2] bg-[#F7F1E4] shadow-2xl"
      >
        <div className="relative h-[320px] w-full overflow-hidden bg-black">
          <img src={card.image} alt={card.title} className="h-full w-full object-cover" />

          {/* AI Bounding Box Overlay */}
          <div
            className="pointer-events-none absolute border-2 border-dashed"
            style={{
              left: `${card.bbox.x}%`,
              top: `${card.bbox.y}%`,
              width: `${card.bbox.w}%`,
              height: `${card.bbox.h}%`,
              borderColor: card.overlayColor,
              backgroundColor: `${card.overlayColor}25`,
              boxShadow: `0 0 18px ${card.overlayColor}60`,
            }}
          >
            <div
              className="mono absolute -top-5 left-0 flex items-center gap-1 px-1.5 py-0.5 text-[8px] font-bold uppercase text-white shadow"
              style={{ backgroundColor: card.overlayColor }}
            >
              <Sparkles size={9} /> AI Detect: {card.confidence}%
            </div>

            {card.type === "fruit" && (
              <>
                <div className="absolute left-[20%] top-[30%] h-7 w-7 rounded-full border border-green-300 bg-green-500/20" />
                <div className="absolute left-[55%] top-[45%] h-8 w-8 rounded-full border border-green-300 bg-green-500/20" />
              </>
            )}
          </div>

          <button
            onClick={onClose}
            className="absolute right-3 top-3 rounded-full bg-black/60 p-1.5 text-white hover:bg-black"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-5 text-[#14261B]">
          <div className="flex items-center justify-between">
            <div className="mono text-[9px] uppercase tracking-[0.2em] text-[#8A7B5D]">
              Target: Tree {card.treeId} (Zone {card.zone})
            </div>
            <PriorityTag
              level={
                card.type === "disease"
                  ? "urgent"
                  : card.type === "stress"
                    ? "moderate"
                    : card.type === "pest"
                      ? "moderate"
                      : "optimal"
              }
              label={card.type}
            />
          </div>
          <h3 className="font-display mt-1 text-[22px] leading-tight text-[#14261B]">{card.title}</h3>
          <p className="mt-1 text-[11px] font-medium text-[#B23C2C]">{card.issue}</p>
          <p className="mt-3 text-[11.5px] leading-relaxed text-[#4A5B4B]">{card.note}</p>
        </div>
      </motion.div>
    </div>
  );
}

async function evidenceDataUrl(path: string, bbox: EvidenceCardData["bbox"], color: string) {
  try {
    const response = await fetch(new URL(`/${path}`, window.location.origin));
    if (!response.ok) return null;
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.src = url;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Evidence image could not be decoded"));
    });
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 620;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = `${color}32`;
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.setLineDash([12, 8]);
    ctx.fillRect((bbox.x / 100) * canvas.width, (bbox.y / 100) * canvas.height, (bbox.w / 100) * canvas.width, (bbox.h / 100) * canvas.height);
    ctx.strokeRect((bbox.x / 100) * canvas.width, (bbox.y / 100) * canvas.height, (bbox.w / 100) * canvas.width, (bbox.h / 100) * canvas.height);
    ctx.setLineDash([]);
    URL.revokeObjectURL(url);
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

async function buildPdf(t: T, location: FarmLocation, trees: TreeSpec[]) {
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 15;
  let y = 18;
  const addHeading = (text: string) => {
    if (y > pageH - 26) { pdf.addPage(); y = 18; }
    pdf.setTextColor(20, 48, 31);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(15);
    pdf.text(text, margin, y);
    y += 8;
    pdf.setDrawColor(61, 115, 75);
    pdf.setLineWidth(0.45);
    pdf.line(margin, y, pageW - margin, y);
    y += 6;
  };
  const addWrapped = (text: string, size = 9, indent = 0) => {
    pdf.setTextColor(45, 58, 44);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(text, pageW - margin * 2 - indent);
    if (y + lines.length * 4.8 > pageH - 15) { pdf.addPage(); y = 18; }
    pdf.text(lines, margin + indent, y);
    y += lines.length * 4.8 + 2;
  };

  pdf.setFillColor(11, 31, 20);
  pdf.rect(0, 0, pageW, 42, "F");
  pdf.setTextColor(249, 115, 22);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text("SantraSense · AI Orchard Intelligence", margin, 14);
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(21);
  pdf.text(t("report.title"), margin, 25);
  pdf.setFontSize(9);
  pdf.setFont("helvetica", "normal");
  pdf.text(t(`loc.name.${location.id}`), margin, 34);
  y = 51;

  addWrapped(`${t("report.id")}: SSR-${location.id.toUpperCase()}-2026-0842    ${t("report.gps")}: ${location.coords}`, 9);
  addWrapped(`${t("report.droneModel")}: AeroSpec-4 T40    ${t("report.flight")}: 8.3 min    ${t("report.covered")}: ${trees.length} trees`, 9);
  addWrapped(`${t("report.date")}: ${new Date().toLocaleString()}    ${t("report.score")}: 67 / 100`, 9);

  addHeading(t("report.zoneWise"));
  pdf.setFillColor(226, 234, 221);
  pdf.rect(margin, y - 4, pageW - margin * 2, 7, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(28, 54, 34);
  pdf.text(t("report.col.zone"), margin + 2, y);
  pdf.text(t("report.col.trees"), margin + 35, y);
  pdf.text(t("report.col.status"), margin + 92, y);
  pdf.text(t("report.col.issue"), margin + 130, y);
  y += 7;
  for (const z of ["A", "B", "C", "D"] as Zone[]) {
    const group = trees.filter((tree) => tree.zone === z);
    const diseased = group.filter((tree) => tree.state === "disease").length;
    const stressed = group.filter((tree) => tree.state === "stress").length;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(37, 49, 38);
    pdf.text(`${t("map.zone")} ${z}`, margin + 2, y);
    pdf.text(`${group.length} trees`, margin + 35, y);
    pdf.text(diseased ? t("report.critical") : stressed ? t("dash.monitor") : t("report.good"), margin + 92, y);
    pdf.text(diseased ? t("report.d1") : stressed ? t("dash.issue.water") : t("dash.issue.none"), margin + 130, y);
    y += 7;
  }

  addHeading(t("report.detections"));
  addWrapped(`• ${t("report.d1")}: ${t("report.d1v")} (${t("report.d1c")})`);
  addWrapped(`• ${t("report.d2")}: ${t("report.d2v")} (${t("report.d2c")})`);
  addWrapped(`• ${t("report.d3")}: ${t("report.d3v")} — ${t("report.d3c")}`);
  addWrapped(`• ${t("report.d4")}: ${t("report.d4v")}`);

  addHeading(t("report.evidence"));
  for (let i = 0; i < EVIDENCE_IMAGES.length; i++) {
    const evidence = EVIDENCE_IMAGES[i];
    const img = await evidenceDataUrl(evidence.image, evidence.bbox, evidence.overlayColor);
    if (y > pageH - 69) { pdf.addPage(); y = 18; }
    if (img) {
      pdf.addImage(img, "JPEG", margin, y, 84, 49, undefined, "FAST");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.setTextColor(26, 53, 34);
      pdf.text(`${evidence.title} — ${evidence.confidence}% ${t("report.evidence.confidence")}`, margin + 90, y + 7, { maxWidth: 86 });
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8.5);
      pdf.setTextColor(55, 68, 53);
      pdf.text(pdf.splitTextToSize(`${t("map.tree")} ${evidence.treeId} · ${evidence.issue}`, 86), margin + 90, y + 19);
      pdf.text(pdf.splitTextToSize(evidence.note, 86), margin + 90, y + 31);
    } else {
      addWrapped(`${evidence.title} — ${evidence.confidence}% ${t("report.evidence.confidence")}: ${evidence.note}`);
    }
    y += 56;
  }

  addHeading(t("report.recs"));
  for (const key of ["report.rec1", "report.rec2", "report.rec3", "report.rec4"]) addWrapped(`• ${t(key)}`, 9);
  pdf.save(`SantraSense_${location.id}_Health_Report.pdf`);
}

export function ReportPanel({
  t,
  location,
  trees,
  onApproveSpray,
  onIrrigate,
  onMap,
  onClose,
  onSpeak,
  onShare,
}: {
  t: T;
  location: FarmLocation;
  trees: TreeSpec[];
  onApproveSpray: () => void;
  onIrrigate: () => void;
  onMap: () => void;
  onClose: () => void;
  onSpeak: (key: string) => void;
  onShare: () => void;
}) {
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceCardData | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfReady, setPdfReady] = useState(false);

  const zones = (["A", "B", "C", "D"] as Zone[]).map((z) => {
    const group = trees.filter((tree) => tree.zone === z);
    const infected = group.filter((tree) => tree.state === "disease").length;
    const stressed = group.filter((tree) => tree.state === "stress").length;
    const healthy = group.length - infected - stressed;
    return {
      z,
      trees: infected ? t("report.infectedOf", { a: infected, b: group.length }) : stressed ? t("report.stressedOf", { a: stressed, b: group.length }) : t("report.healthyOf", { a: healthy, b: group.length }),
      status: infected ? "critical" as const : stressed ? "monitor" as const : "good" as const,
      issue: infected ? t("dash.issue.canker") : stressed ? t("dash.issue.water") : t("dash.issue.none"),
      tone: infected ? "#B23C2C" : stressed ? "#B4802A" : "#2F7D43",
    };
  });
  const downloadPdf = async () => {
    setPdfBusy(true);
    try {
      await buildPdf(t, location, trees);
      setPdfReady(true);
      window.setTimeout(() => setPdfReady(false), 4000);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#F7F1E4] text-[#14261B]">
      {/* Header Band */}
      <div className="relative h-[124px] shrink-0 overflow-hidden">
        <img src={fruitMacro} alt="" className="h-full w-full object-cover object-[50%_62%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#14261B]/95 via-[#14261B]/65 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-5">
          <div className="mono text-[8px] uppercase tracking-[0.3em] text-[#F97316]">{t("report.kicker")}</div>
          <h2 className="font-display mt-1 text-[28px] leading-[0.95] text-[#F7F1E4]">{t("report.title")}</h2>
          <div className="mono mt-1 text-[13px] font-semibold text-white">{t(`loc.name.${location.id}`)}</div>
        </div>
        <button
          onClick={onClose}
          className="mono absolute right-3 top-3 border border-[#F7F1E4]/40 px-2 py-1 text-[8px] uppercase tracking-[0.2em] text-[#F7F1E4] hover:bg-[#F7F1E4] hover:text-[#14261B]"
        >
          {t("common.close")}
        </button>
      </div>

      {/* Meta Strip: Report ID, GPS, Drone Model, Time */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-b border-[#D8CCB2] bg-[#EFE7D5] px-5 py-2.5">
        <div className="flex items-center gap-1.5">
          <Zap size={11} className="text-[#F97316]" />
          <span className="mono text-[7.5px] uppercase tracking-[0.2em] text-[#8A7B5D]">{t("report.id")}:</span>
          <span className="mono text-[11px] font-semibold text-[#14261B]">SSR-{location.id.toUpperCase()}-2026-0842</span>
        </div>
        <div className="flex items-center gap-1.5">
          <MapPin size={11} className="text-[#2F7D43]" />
          <span className="mono text-[7.5px] uppercase tracking-[0.2em] text-[#8A7B5D]">{t("report.gps")}:</span>
          <span className="mono text-[9px] font-semibold text-[#14261B]">{location.coords}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Plane size={11} className="text-[#2563EB]" />
          <span className="mono text-[7.5px] uppercase tracking-[0.2em] text-[#8A7B5D]">{t("report.droneModel")}:</span>
          <span className="mono text-[11px] text-[#2C3F30]">AeroSpec-4 T40</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="mono text-[7.5px] uppercase tracking-[0.2em] text-[#8A7B5D]">{t("report.flight")}:</span>
          <span className="mono text-[11px] text-[#2C3F30]">8.3 min · {trees.length} trees</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="mono text-[10px] font-semibold text-[#8A7B5D]">{t("report.date")}:</span>
          <span className="mono text-[11px] text-[#2C3F30]">{new Date().toLocaleString()}</span>
        </div>
      </div>

      <div className="border-b border-[#D8CCB2] bg-[#F0E4CB] px-5 py-3">
        <button onClick={downloadPdf} disabled={pdfBusy} className="flex w-full items-center justify-center gap-2 bg-[#1A4A2E] px-4 py-3 text-[15px] font-bold text-white shadow-sm hover:bg-[#235D39] disabled:opacity-70">
          <Download size={18} />{pdfBusy ? "Preparing PDF…" : pdfReady ? `✓ ${t("report.pdf.ready")}` : `📥 ${t("report.pdf")}`}
        </button>
      </div>

      {/* Health Score Dial */}
      <div className="flex items-center gap-5 border-b border-[#D8CCB2] px-5 py-4">
        <ScoreDial score={67} />
        <div className="flex-1">
          <div className="mono text-[8px] uppercase tracking-[0.26em] text-[#8A7B5D]">{t("report.score")}</div>
          <div className="font-display mt-1 text-[20px] leading-[1.05] text-[#14261B]">
            {t("report.scoreNote")}
          </div>
          <div className="mt-2.5 flex gap-[3px]">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
              <div
                key={i}
                className="h-[18px] flex-1"
                style={{
                  background: i < 3 ? "#B23C2C" : i < 5 ? "#E0A02F" : i < 7 ? "#F97316" : "#E2DAC4",
                }}
              />
            ))}
          </div>
          <div className="mono mt-[4px] flex justify-between text-[7px] uppercase tracking-[0.16em] text-[#8A7B5D]">
            <span>0</span>
            <span>critical</span>
            <span>fair</span>
            <span>good</span>
            <span>100</span>
          </div>
        </div>
      </div>

      {/* Zone Table */}
      <div className="px-5 pt-4">
        <SectionLabel>{t("report.zoneWise")}</SectionLabel>
        <div className="mono mt-2 grid grid-cols-[48px_1fr_72px_1fr] gap-2 border-b-2 border-[#14261B] pb-[5px] text-[7.5px] uppercase tracking-[0.2em] text-[#8A7B5D]">
          <div>{t("report.col.zone")}</div>
          <div>{t("report.col.trees")}</div>
          <div>{t("report.col.status")}</div>
          <div>{t("report.col.issue")}</div>
        </div>
        {zones.map((z) => (
          <div
            key={z.z}
            className="grid grid-cols-[48px_1fr_72px_1fr] items-center gap-2 border-b border-[#DCD0B6] py-2"
          >
            <div className="flex items-center gap-[5px]">
              <span className="h-[8px] w-[8px] rounded-sm" style={{ background: ZONE_COLOR[z.z] }} />
              <span className="mono text-[11px] font-semibold text-[#14261B]">{z.z}</span>
            </div>
            <div className="mono text-[9.5px] text-[#2C3F30]">{z.trees}</div>
            <div className="flex items-center gap-[4px]">
              <span className="h-[6px] w-[6px] rounded-full" style={{ background: z.tone }} />
              <span className="mono text-[8.5px] uppercase tracking-[0.1em]" style={{ color: z.tone }}>
                {z.status === "good" ? t("report.good") : z.status === "monitor" ? t("dash.monitor") : t("report.critical")}
              </span>
            </div>
            <div className="text-[10px] leading-[1.3]" style={{ color: z.tone }}>
              {z.issue}
            </div>
          </div>
        ))}
      </div>

      {/* Evidence Images Section (MOST IMPORTANT) */}
      <div className="px-5 pt-5">
        <SectionLabel>{t("report.evidence")}</SectionLabel>
        <p className="mt-1 text-[9.5px] text-[#6A7B6B]">{t("report.evidenceSub")}</p>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {EVIDENCE_IMAGES.map((ev) => (
            <div
              key={ev.id}
              onClick={() => setSelectedEvidence(ev)}
              className="group cursor-pointer overflow-hidden border border-[#D8CCB2] bg-[#EFE7D5] transition-all hover:border-[#F97316] hover:shadow-md"
            >
                <div className="relative h-[152px] w-full overflow-hidden bg-black">
                <img
                  src={ev.image}
                  alt={ev.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />

                {/* Scaled Bounding Box highlight */}
                <div
                  className="pointer-events-none absolute border"
                  style={{
                    left: `${ev.bbox.x}%`,
                    top: `${ev.bbox.y}%`,
                    width: `${ev.bbox.w}%`,
                    height: `${ev.bbox.h}%`,
                    borderColor: ev.overlayColor,
                    backgroundColor: `${ev.overlayColor}20`,
                  }}
                >
                  <span
                    className="absolute bottom-1 left-1 rounded bg-black/80 px-2 py-1 text-[11px] font-bold text-white shadow"
                    style={{ borderLeft: `3px solid ${ev.overlayColor}` }}
                  >
                    {ev.title} — {ev.confidence}% {t("report.evidence.confidence")}
                  </span>
                </div>
              </div>

              <div className="p-2.5">
                <div className="flex items-center justify-between">
                  <span className="mono text-[8px] font-semibold text-[#8A7B5D]">Tree {ev.treeId}</span>
                  <PriorityTag
                    level={
                      ev.type === "disease"
                        ? "urgent"
                        : ev.type === "stress"
                          ? "moderate"
                          : ev.type === "pest"
                            ? "moderate"
                            : "optimal"
                    }
                    label={ev.type}
                  />
                </div>
                <div className="mt-1 line-clamp-1 text-[13px] font-bold text-[#14261B]">{ev.title}</div>
                <div className="mt-0.5 line-clamp-2 text-[12px] font-semibold text-[#364A38]">{ev.issue}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* NDVI Heatmap Section */}
      <div className="px-5 pt-5">
        <NdviHeatmapCard t={t} trees={trees} location={location} />
      </div>

      {/* Pest Pressure Section */}
      <div className="px-5 pt-5">
        <SectionLabel>{t("report.pestTitle")}</SectionLabel>
        <p className="mt-1 text-[9.5px] text-[#6A7B6B]">{t("report.pestSub")}</p>

        <div className="mt-2.5 space-y-2">
          {[
            { name: t("report.pest1"), desc: t("report.pest1Val"), tag: "urgent" as const, icon: Bug },
            { name: t("report.pest2"), desc: t("report.pest2Val"), tag: "moderate" as const, icon: Bug },
            { name: t("report.pest3"), desc: t("report.pest3Val"), tag: "low" as const, icon: Bug },
          ].map((p, i) => (
            <div key={i} className="flex gap-2.5 border border-[#D8CCB2] bg-[#EFE7D5] p-3">
              <p.icon size={14} className="mt-0.5 shrink-0 text-[#B23C2C]" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-bold text-[#14261B]">{p.name}</span>
                  <PriorityTag level={p.tag} label={t(`report.tag.${p.tag}`)} />
                </div>
                <p className="mt-1 text-[13px] font-medium text-[#314331]">{p.desc}</p>
                <button onClick={() => onSpeak(i === 0 ? "pest" : "canker")} className="mt-2 flex items-center gap-1.5 text-[12px] font-bold text-[#1A4A2E]"><Volume2 size={14} />{t("voice.read")}</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Nutrient Analysis Section */}
      <div className="px-5 pt-5">
        <SectionLabel>{t("report.nutrientTitle")}</SectionLabel>
        <p className="mt-1 text-[9.5px] text-[#6A7B6B]">{t("report.nutrientSub")}</p>

        <div className="mt-2.5 space-y-2">
          <div className="border border-[#D8CCB2] bg-[#EFE7D5] p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold text-[#14261B]">{t("report.nut1")}</span>
              <PriorityTag level="moderate" label={t("report.tag.moderate")} />
            </div>
            <p className="mt-1 text-[13px] font-medium text-[#314331]">{t("report.nut1Val")}</p>
            <button onClick={() => onSpeak("pest")} className="mt-2 flex items-center gap-1.5 text-[12px] font-bold text-[#1A4A2E]"><Volume2 size={14} />{t("voice.read")}</button>
          </div>

          <div className="border border-[#D8CCB2] bg-[#EFE7D5] p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold text-[#14261B]">{t("report.nut2")}</span>
              <PriorityTag level="optimal" label={t("report.tag.optimal")} />
            </div>
            <p className="mt-1 text-[13px] font-medium text-[#314331]">{t("report.nut2Val")}</p>
          </div>
        </div>
      </div>

      {/* Prioritised Recommendations */}
      <div className="px-5 pb-6 pt-5">
        <SectionLabel>{t("report.recs")}</SectionLabel>
        <div className="mt-2.5 space-y-2">
          {[
            { text: t("report.rec1"), level: "urgent" as const, num: "01" },
            { text: t("report.rec2"), level: "moderate" as const, num: "02" },
            { text: t("report.rec3"), level: "moderate" as const, num: "03" },
            { text: t("report.rec4"), level: "low" as const, num: "04" },
          ].map((r) => (
            <div key={r.num} className="flex gap-2.5 border-l-2 border-[#14261B] bg-[#EFE7D5] p-2.5">
              <span className="mono text-[9.5px] font-bold text-[#8A7B5D]">{r.num}</span>
              <div className="flex-1">
                <div className="mb-1">
                  <PriorityTag level={r.level} label={t(`report.tag.${r.level}`)} />
                </div>
                <div className="text-[13px] font-medium leading-snug text-[#22331F]">{r.text}</div>
                <button onClick={() => onSpeak(r.num === "01" ? "canker" : r.num === "02" ? "water" : "pest")} className="mt-2 flex items-center gap-1.5 text-[12px] font-bold text-[#1A4A2E]"><Volume2 size={14} />{t("voice.read")}</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-auto grid grid-cols-2 gap-2 border-t border-[#D8CCB2] bg-[#EFE7D5] p-4">
        <button
          onClick={onApproveSpray}
          className="col-span-2 flex items-center justify-center gap-2 bg-[#B23C2C] px-4 py-3 text-[15px] font-bold tracking-wide text-white transition-colors hover:bg-[#993122]"
        >
          <Check size={14} strokeWidth={2} /> {t("report.approveSpray")}
        </button>
        <button
          onClick={onIrrigate}
          className="flex items-center justify-center gap-2 border border-[#14261B] px-3 py-2.5 text-[13px] font-bold transition-colors hover:bg-[#14261B] hover:text-[#F7F1E4]"
        >
          <Droplets size={13} strokeWidth={1.8} /> {t("report.activateIrr")}
        </button>
        <button
          onClick={onMap}
          className="flex items-center justify-center gap-2 border border-[#14261B] px-3 py-2.5 text-[13px] font-bold transition-colors hover:bg-[#14261B] hover:text-[#F7F1E4]"
        >
          <AlertTriangle size={13} strokeWidth={1.8} /> {t("report.viewMap")}
        </button>
        <button onClick={downloadPdf} disabled={pdfBusy} className="flex items-center justify-center gap-2 border border-[#B9AA8B] px-3 py-2.5 text-[12px] font-bold text-[#243B2B] transition-colors hover:border-[#14261B] hover:text-[#14261B] disabled:opacity-60">
          <Download size={15} strokeWidth={1.8} /> {pdfBusy ? "Preparing PDF…" : t("report.pdf")}
        </button>
        <button onClick={onShare} className="flex items-center justify-center gap-2 border border-[#B9AA8B] px-3 py-2.5 text-[12px] font-bold text-[#243B2B] transition-colors hover:border-[#14261B] hover:text-[#14261B]">
          <Share2 size={13} strokeWidth={1.8} /> {t("report.share")}
        </button>
      </div>

      {/* Evidence Image Zoom Modal */}
      <AnimatePresence>
        {selectedEvidence && (
          <EvidenceModal card={selectedEvidence} onClose={() => setSelectedEvidence(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}
