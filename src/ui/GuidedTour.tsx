import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, Sparkles, X } from "lucide-react";

type T = (k: string, vars?: Record<string, string | number>) => string;

const TARGETS = [
  "farm-scene",
  "zone-health",
  "scan-button",
  "report-button",
  "precision-spray",
  "irrigation-button",
  "schedule-button",
  "farmer-view",
];

interface TourRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function GuidedTour({
  t,
  step,
  onNext,
  onSkip,
}: {
  t: T;
  step: number;
  onNext: () => void;
  onSkip: () => void;
}) {
  const [rect, setRect] = useState<TourRect | null>(null);

  useEffect(() => {
    const measure = () => {
      const target = document.querySelector<HTMLElement>(`[data-tour="${TARGETS[step]}"]`);
      if (!target) return;
      const b = target.getBoundingClientRect();
      // The canvas spans the viewport; spotlight the unobstructed orchard area instead of dimming nothing.
      if (b.width > window.innerWidth * 0.8 || b.height > window.innerHeight * 0.8) {
        const rightPanel = window.innerWidth >= 1020 ? 470 : 20;
        setRect({ left: 94, top: 74, width: Math.max(250, window.innerWidth - rightPanel - 112), height: Math.max(240, window.innerHeight - 210) });
      } else {
        const padding = 8;
        setRect({ left: Math.max(6, b.left - padding), top: Math.max(62, b.top - padding), width: b.width + padding * 2, height: b.height + padding * 2 });
      }
    };
    measure();
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step]);

  const cardPosition = (() => {
    if (!rect) return { left: "50%", top: "50%", transform: "translate(-50%,-50%)" } as const;
    const cardW = Math.min(430, window.innerWidth - 32);
    const left = Math.min(window.innerWidth - cardW - 16, Math.max(92, rect.left + rect.width / 2 - cardW / 2));
    const below = rect.top + rect.height + 18;
    const top = below + 210 < window.innerHeight ? below : Math.max(82, rect.top - 226);
    return { left, top } as const;
  })();

  return (
    <div className="fixed inset-0 z-[70]">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-[#020804]/75" />
      {rect && (
        <motion.div
          key={step}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.28 }}
          className="pointer-events-none fixed border-2 border-[#F97316] shadow-[0_0_0_9999px_rgba(2,8,4,.74),0_0_35px_rgba(249,115,22,.62)]"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height, borderRadius: 5 }}
        />
      )}

      <button onClick={onSkip} className="fixed right-5 top-4 z-[72] flex items-center gap-2 border border-white/40 bg-[#08150D]/90 px-4 py-2.5 text-[15px] font-bold text-white shadow-xl backdrop-blur-xl hover:border-[#F97316]">
        <X size={17} />{t("tour.skip")}
      </button>

      <motion.div
        key={`tour-card-${step}`}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="fixed z-[71] w-[min(430px,calc(100vw-32px))] border border-[#56775D] bg-[#07150C]/96 p-5 text-white shadow-[0_25px_80px_rgba(0,0,0,.55)] backdrop-blur-xl"
        style={cardPosition}
      >
        <div className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.2em] text-[#F97316]">
          <span>Step {step + 1} of 8</span><span className="h-px flex-1 bg-[#31583D]" />
        </div>
        <h2 className="mt-3 text-[25px] font-bold leading-tight text-white">{t(`tour.title.${step + 1}`)}</h2>
        <p className="mt-2 text-[16px] font-medium leading-relaxed text-white">{t(`tour.desc.${step + 1}`)}</p>
        <button onClick={onNext} className="mt-5 flex w-full items-center justify-center gap-2 bg-[#F97316] px-4 py-3 text-[15px] font-bold text-[#08150D] hover:bg-[#e0670f]">
          {step === 7 ? t("tour.start") : t("tour.next")} {step === 7 ? <Check size={17} /> : <ArrowRight size={17} />}
        </button>
      </motion.div>
    </div>
  );
}

export function TourCelebration({ t, onClose, onScan }: { t: T; onClose: () => void; onScan: () => void }) {
  const pieces = Array.from({ length: 54 }, (_, i) => i);
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#041008]/75 p-4 backdrop-blur-sm">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {pieces.map((i) => (
          <motion.span key={i} initial={{ y: -30, x: `${(i * 37) % 100}vw`, rotate: 0, opacity: 0 }} animate={{ y: "105vh", rotate: 520 + i * 17, opacity: [0, 1, 1, 0] }} transition={{ duration: 2.4 + (i % 12) * 0.13, delay: (i % 18) * 0.04, ease: "linear" }} className="absolute top-[-18px] h-3 w-2" style={{ backgroundColor: ["#F97316", "#5FBF74", "#F7D875", "#F3F0E7"][i % 4] }} />
        ))}
      </div>
      <motion.div initial={{ scale: 0.92, opacity: 0, y: 14 }} animate={{ scale: 1, opacity: 1, y: 0 }} className="relative z-10 max-w-[540px] border border-[#55775D] bg-[#08150D] p-8 text-center text-white shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F97316]/15 text-[#F97316]"><Sparkles size={28} /></div>
        <h2 className="mt-4 text-[29px] font-bold">{t("tour.ready")}</h2>
        <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          <button onClick={onScan} className="bg-[#F97316] px-5 py-3 text-[15px] font-bold text-[#08150D]">🚁 {t("qa.scan")}</button>
          <button onClick={onClose} className="border border-[#55775D] px-5 py-3 text-[15px] font-bold text-white">{t("tour.start")}</button>
        </div>
      </motion.div>
    </div>
  );
}
