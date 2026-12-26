import { useState } from "react";
import { motion } from "framer-motion";
import {
  BarChart3,
  Bell,
  BatteryFull,
  Calendar,
  Camera,
  Check,
  Clock,
  CloudSun,
  Copy,
  Cpu,
  Droplets,
  Eye,
  FastForward,
  FileText,
  Flame,
  Info,
  MapPin,
  Plane,
  Share2,
  Sparkles,
  Sprout,
  Smartphone,
  Volume2,
  X,
} from "lucide-react";
import {
  AUTOMATION_PHASES,
  type FarmLocation,
  type FlightTypeId,
  type RepeatScheduleId,
  type TreeSpec,
  type Zone,
} from "../data/farm";
import { speakText } from "../audio";

type T = (k: string, vars?: Record<string, string | number>) => string;

export function PanelShell({
  title,
  sub,
  onClose,
  children,
}: {
  title: string;
  sub: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#0A1B11]/94 backdrop-blur-xl">
      <div className="flex items-start gap-3 border-b border-[#22402D] px-5 py-4">
        <div>
          <h2 className="font-display text-[26px] leading-none text-[#F6F2E7]">{title}</h2>
          <div className="mono mt-[6px] text-[8px] uppercase tracking-[0.22em] text-[#6D8371]">{sub}</div>
        </div>
        <button
          onClick={onClose}
          className="ml-auto border border-[#22402D] p-[6px] text-[#8FA794] transition-colors hover:border-[#F97316] hover:text-[#F97316]"
        >
          <X size={13} strokeWidth={1.8} />
        </button>
      </div>
      {children}
    </div>
  );
}

/* ---------------- Automation Intelligence Card ---------------- */

export function AutomationCard({ t }: { t: T }) {
  return (
    <div data-tour="system-intelligence" className="border border-[#31583D] bg-[rgba(0,0,0,0.7)] p-4 text-white shadow-[0_14px_42px_rgba(0,0,0,.22)] backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu size={14} className="text-[#F97316]" />
          <span className="text-[18px] font-bold tracking-tight text-white">
            {t("ai.title")}
          </span>
        </div>
        <span className="mono rounded bg-[#1B3A26] px-2 py-1 text-[12px] font-bold text-white">75% {t("ai.automated")}</span>
      </div>

      <p className="mt-1.5 text-[16px] font-semibold leading-snug text-white">{t("ai.question")}</p>
      <p className="mt-1.5 text-[14px] leading-snug text-white">{t("ai.explanation")}</p>

      <div className="mt-3 space-y-3">
        {AUTOMATION_PHASES.map((p, index) => {
          const current = p.phase === 2;
          return (
            <div key={p.phase} className={`border p-3 ${current ? "border-[#F97316] bg-[#12291B]" : "border-[#294531] bg-[#08150D]/70"}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="text-[15px] font-bold text-white">{t(`ai.phase${p.phase}.title`)}</div>
                <span className={`shrink-0 rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${current ? "bg-[#F97316] text-[#0B1F14]" : "bg-[#243B2B] text-white"}`}>
                  {current ? t("ai.current") : t("ai.upcoming")}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[12px] font-semibold text-white">
                <span>{p.days}</span><span>{p.percent}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1B3324]">
                <motion.div initial={{ width: 0 }} animate={{ width: `${p.percent}%` }} transition={{ duration: 0.65, delay: index * 0.08 }} className="h-full bg-gradient-to-r from-[#2A6B41] via-[#F97316] to-[#75CF83]" />
              </div>
              <p className="mt-2 text-[14px] leading-snug text-white">{t(`ai.phase${p.phase}.text`)}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-3 border-t border-[#385642] pt-2 text-[13px] font-medium text-white">{t("ai.timeline")}</div>
      <div className="mt-2 h-[5px] rounded-full bg-[#243B2B]"><div className="h-full w-[62%] rounded-full bg-[#F97316]" /></div>
      <div className="mt-2 flex items-start gap-2 text-[13px] font-medium text-white" title={t("ai.tooltip")}>
        <Info size={15} className="mt-0.5 shrink-0 text-[#F97316]" /><span>{t("ai.tooltip")}</span>
      </div>
    </div>
  );
}

/* ---------------- dashboard ---------------- */

export function DashboardPanel({
  t,
  onNav,
  onSpray,
  location,
  trees,
}: {
  t: T;
  onNav: (m: "map" | "irrigation" | "alerts" | "yield" | "schedule") => void;
  onSpray: () => void;
  location: FarmLocation;
  trees: TreeSpec[];
}) {
  const getCount = (z: Zone) => trees.filter((tree) => tree.zone === z).length;
  const zones: {
    z: Zone;
    n: number;
    status: "healthy" | "monitor" | "attention";
    issue: string;
    bar: number;
  }[] = [
    { z: "A", n: getCount("A"), status: "healthy", issue: t("dash.issue.none"), bar: 100 },
    { z: "B", n: getCount("B"), status: "monitor", issue: t("dash.issue.water"), bar: 64 },
    { z: "C", n: getCount("C"), status: "attention", issue: t("dash.issue.canker"), bar: 72 },
    { z: "D", n: getCount("D"), status: "healthy", issue: t("dash.issue.none"), bar: 100 },
  ];
  const tone = { healthy: "#5FBF74", monitor: "#E9B23C", attention: "#E2503C" };

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="border-b border-[#22402D] px-5 py-4">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-[28px] leading-none text-[#F6F2E7]">{t("dash.title")}</h2>
          <span className="mono text-[12px] font-bold uppercase tracking-[0.14em] text-white">{location.treeCount} {t("scan.trees")} · {t("top.areaVal")}</span>
        </div>
        <p className="mt-[6px] text-[14px] font-semibold leading-[1.45] text-white">
          {t("dash.sub")}
        </p>
        <div className="mt-2 border-l-2 border-[#F97316] pl-2 text-[13px] font-semibold text-white">{t(`loc.season.${location.id}`)}</div>
      </div>

      {/* Zone Health Summary */}
      <div data-tour="zone-health" className="px-5 pt-3">
        <div className="flex items-center gap-2">
          <span className="mono text-[8px] uppercase tracking-[0.3em] text-[#6D8371]">{t("dash.zones")}</span>
          <span className="h-px flex-1 bg-[#22402D]" />
        </div>

        {zones.map((z, i) => (
          <motion.button
            key={z.z}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.05 * i, duration: 0.3 }}
            onClick={() => onNav("map")}
            className="group block w-full border-b border-[#1B3324] py-2.5 text-left"
          >
            <div className="flex items-center gap-[8px]">
              <span
                className="h-[7px] w-[7px] shrink-0 rounded-full"
                style={{ background: tone[z.status], boxShadow: `0 0 8px ${tone[z.status]}` }}
              />
              <span className="mono text-[16px] font-bold tracking-[0.14em] text-white">
                {t("map.zone")} {z.z}
              </span>
              <span className="mono text-[13px] font-semibold tracking-[0.1em] text-white">
                {z.n} {t("dash.trees")}
              </span>
              <span
                className="mono ml-auto text-[12px] font-bold uppercase tracking-[0.12em] text-white"
                style={{ textShadow: `0 1px 5px ${tone[z.status]}` }}
              >
                {t(`dash.${z.status}`)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-[8px]">
              <div className="h-[3px] flex-1 bg-[#1B3324]">
                <div className="h-full" style={{ width: `${z.bar}%`, background: tone[z.status] }} />
              </div>
              <span className="text-[13px] font-semibold text-white" style={{ textShadow: `0 1px 5px ${tone[z.status]}` }}>
                {z.issue}
              </span>
            </div>
          </motion.button>
        ))}
      </div>

      <div className="px-5 pt-3">
        <button
          data-tour="precision-spray"
          onClick={onSpray}
          className="flex w-full items-center justify-between border border-[#8C392C] bg-[#381B18]/80 px-3 py-2.5 text-left text-white shadow-[0_8px_20px_rgba(0,0,0,.18)] transition-colors hover:border-[#F97316] hover:bg-[#4B211D]"
        >
          <span>
            <span className="block text-[14px] font-bold">{t("report.approveSpray")}</span>
            <span className="mt-0.5 block text-[12px] font-semibold">{t("alerts.urgent.title")} · Zone C</span>
          </span>
          <Flame size={18} className="text-[#F97316]" />
        </button>
      </div>

      {/* System Intelligence Automation Card */}
      <div className="px-5 pt-4">
        <AutomationCard t={t} />
      </div>

      {/* Module Shortcuts */}
      <div className="px-5 pt-4">
        <div className="flex items-center gap-2">
          <span className="mono text-[8px] uppercase tracking-[0.3em] text-[#6D8371]">Modules</span>
          <span className="h-px flex-1 bg-[#22402D]" />
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-[6px]">
          {[
            { m: "schedule" as const, icon: Calendar, label: t("sched.button") },
            { m: "yield" as const, icon: BarChart3, label: t("yield.title") },
            { m: "irrigation" as const, icon: Droplets, label: t("irr.title") },
            { m: "alerts" as const, icon: Bell, label: t("alerts.title") },
          ].map((x) => (
            <button
              key={x.m}
              onClick={() => onNav(x.m)}
              className="flex items-center gap-2 border border-[#22402D] px-2.5 py-2 text-left transition-colors hover:border-[#F97316] hover:bg-[#12291B]"
            >
              <x.icon size={13} strokeWidth={1.7} className="text-[#F97316]" />
              <span className="text-[9.5px] text-[#CFD9CD]">{x.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mono mt-auto px-5 pb-4 pt-5 text-[7.5px] leading-[1.8] uppercase tracking-[0.16em] text-[#4F6555]">
        {t("dash.tip")}
      </div>
    </div>
  );
}

/* ---------------- Quick Actions (over the twin) ---------------- */

export function QuickActions({
  t,
  onScan,
  onIrrigation,
  onReports,
  onSchedule,
  onDetect,
}: {
  t: T;
  onScan: () => void;
  onIrrigation: () => void;
  onReports: () => void;
  onSchedule: () => void;
  onDetect?: () => void;
}) {
  const items = [
    { icon: Plane, label: t("qa.scan"), fn: onScan, primary: true },
    { icon: Calendar, label: t("qa.schedule"), fn: onSchedule },
    { icon: Droplets, label: t("qa.irrigation"), fn: onIrrigation },
    { icon: FileText, label: t("qa.reports"), fn: onReports },
    ...(onDetect ? [{ icon: Camera, label: t("qa.detect"), fn: onDetect }] : []),
  ];
  return (
    <div className="pointer-events-auto grid w-[280px] sm:w-[320px] grid-cols-2 sm:grid-cols-2 gap-[4px] sm:gap-[6px]">
      {items.map((it) => (
        <button
          key={it.label}
          onClick={it.fn}
          data-tour={it.primary ? "scan-button" : it.icon === Calendar ? "schedule-button" : it.icon === Droplets ? "irrigation-button" : "report-button"}
          className={`group relative flex items-center gap-[6px] sm:gap-[8px] border px-2 sm:px-3 py-[8px] sm:py-[10px] text-left transition-all ${
            it.primary
              ? "border-[#F97316] bg-[#F97316] text-[#12261A] hover:bg-[#e0670f]"
              : "border-[#22402D] bg-[#0A1B11]/88 text-[#CFD9CD] backdrop-blur-xl hover:border-[#F97316] hover:bg-[#12291B]"
          }`}
        >
          <it.icon size={12} className={`shrink-0 sm:size-[14px] ${it.primary ? "" : "text-[#F97316]"}`} strokeWidth={1.8} />
          <span className="text-[8px] sm:text-[9.5px] font-medium leading-[1.25] tracking-[0.02em] truncate">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Scan Overlay ---------------- */

export function ScanOverlay({
  t,
  n,
  total,
  done,
  generating,
}: {
  t: T;
  n: number;
  total: number;
  done: boolean;
  generating: boolean;
}) {
  const pct = Math.round((n / total) * 100);
  return (
    <motion.div
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      className="pointer-events-none absolute left-[calc(50%-270px)] top-[76px] z-20 w-[540px] border border-[#22402D] bg-[#08150D]/94 px-5 py-3.5 backdrop-blur-xl"
    >
      <div className="flex items-center gap-3">
        <span className="relative flex h-[7px] w-[7px]">
          {!done && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F97316] opacity-75" />
          )}
          <span
            className="relative inline-flex h-[7px] w-[7px] rounded-full"
            style={{ background: done ? "#5FBF74" : "#F97316" }}
          />
        </span>
        <div className="mono text-[10px] uppercase tracking-[0.22em] text-[#F6F2E7]">
          {generating ? t("scan.generating") : done ? t("scan.done") : t("scan.title")}
        </div>
        <div className="mono ml-auto text-[11px] tracking-[0.12em] text-[#F97316]">
          {generating ? "—" : t("scan.progress.trees", { n, total })}
        </div>
      </div>

      <div className="mt-[8px] h-[3px] w-full bg-[#1B3324]">
        <motion.div
          className="h-full"
          style={{ background: generating ? "#5FBF74" : "#F97316" }}
          animate={{ width: `${generating ? 100 : pct}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>

      <div className="mono mt-[8px] flex items-center gap-5 text-[8px] uppercase tracking-[0.2em] text-[#6D8371]">
        <span>
          {t("scan.flight")} <span className="text-[#B9C6B7]">{(3.1 + n * 0.11).toFixed(1)} min</span>
        </span>
        <span>
          {t("scan.alt")} <span className="text-[#B9C6B7]">12.0 m</span>
        </span>
        <span>
          {t("scan.coverage")} <span className="text-[#B9C6B7]">{pct}%</span>
        </span>
        <span className="ml-auto text-[#7E9282]">
          {generating ? t("scan.genSub") : done ? t("scan.doneSub") : t("scan.sub")}
        </span>
      </div>
    </motion.div>
  );
}

/* ---------------- Flight Scheduling Modal / Panel ---------------- */

export function ScheduleFlightPanel({
  t,
  onClose,
  onLaunchScheduled,
}: {
  t: T;
  onClose: () => void;
  onLaunchScheduled: () => void;
}) {
  const [day, setDay] = useState<"today" | "tomorrow" | "thisWeek">("tomorrow");
  const [time, setTime] = useState<string>("06:00 AM");
  const [flightType, setFlightType] = useState<FlightTypeId>("health");
  const [repeat, setRepeat] = useState<RepeatScheduleId>("daily");
  const [scheduled, setScheduled] = useState(false);

  return (
    <PanelShell title={t("sched.title")} sub={t("sched.sub")} onClose={onClose}>
      <div className="space-y-4 px-5 py-4">
        {/* Day Selector */}
        <div>
          <label className="mono text-[8px] uppercase tracking-[0.2em] text-[#8FA794]">
            {t("sched.day")}
          </label>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {[
              { id: "today", label: t("sched.today") },
              { id: "tomorrow", label: t("sched.tomorrow") },
              { id: "thisWeek", label: t("sched.thisWeek") },
            ].map((d) => (
              <button
                key={d.id}
                onClick={() => setDay(d.id as typeof day)}
                className={`rounded border px-2 py-2 text-center text-[9.5px] font-semibold transition-colors ${
                  day === d.id
                    ? "border-[#F97316] bg-[#1A4A2E] text-[#F97316]"
                    : "border-[#22402D] bg-[#0C1D12] text-[#B9C6B7] hover:border-[#5E7462]"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* Time Picker */}
        <div>
          <label className="mono flex items-center justify-between text-[8px] uppercase tracking-[0.2em] text-[#8FA794]">
            <span>{t("sched.time")}</span>
            <span className="text-[#5FBF74]">{t("sched.recommended")}</span>
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <Clock size={15} className="text-[#F97316]" />
            <input
              type="text"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mono w-full rounded border border-[#22402D] bg-[#0C1D12] px-3 py-2 text-[12px] text-[#F6F2E7] focus:border-[#F97316] focus:outline-none"
            />
          </div>
        </div>

        {/* Flight Type */}
        <div>
          <label className="mono text-[8px] uppercase tracking-[0.2em] text-[#8FA794]">
            {t("sched.type")}
          </label>
          <div className="mt-1.5 space-y-1.5">
            {[
              { id: "health", label: t("sched.type.health") },
              { id: "irrigation", label: t("sched.type.irrigation") },
              { id: "spray_verify", label: t("sched.type.sprayVerify") },
            ].map((ft) => (
              <button
                key={ft.id}
                onClick={() => setFlightType(ft.id as FlightTypeId)}
                className={`flex w-full items-center justify-between rounded border px-3 py-2 text-left text-[10px] transition-colors ${
                  flightType === ft.id
                    ? "border-[#F97316] bg-[#1A4A2E] text-[#F6F2E7]"
                    : "border-[#22402D] bg-[#0C1D12] text-[#B9C6B7] hover:border-[#5E7462]"
                }`}
              >
                <span>{ft.label}</span>
                {flightType === ft.id && <Check size={13} className="text-[#F97316]" />}
              </button>
            ))}
          </div>
        </div>

        {/* Repeat Schedule */}
        <div>
          <label className="mono text-[8px] uppercase tracking-[0.2em] text-[#8FA794]">
            {t("sched.repeat")}
          </label>
          <div className="mt-1.5 grid grid-cols-4 gap-1">
            {[
              { id: "once", label: t("sched.repeat.once") },
              { id: "daily", label: t("sched.repeat.daily") },
              { id: "weekly", label: t("sched.repeat.weekly") },
              { id: "biweekly", label: t("sched.repeat.biweekly") },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setRepeat(r.id as RepeatScheduleId)}
                className={`rounded border px-1.5 py-1.5 text-center text-[8.5px] transition-colors ${
                  repeat === r.id
                    ? "border-[#F97316] bg-[#1A4A2E] text-[#F97316]"
                    : "border-[#22402D] bg-[#0C1D12] text-[#8FA794] hover:text-[#E7E0CF]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Confirmation Card if Scheduled */}
        {scheduled && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded border border-[#5FBF74] bg-[#5FBF74]/15 p-3.5"
          >
            <div className="flex items-center gap-2">
              <Check size={15} className="text-[#5FBF74]" />
              <span className="mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#5FBF74]">
                {t("sched.cardTitle")}
              </span>
            </div>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-[#DCE5DA]">
              {t("sched.cardDetails")}
            </p>

            <button
              onClick={onLaunchScheduled}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded bg-[#F97316] px-3 py-2 text-[10.5px] font-bold text-[#12261A] transition-colors hover:bg-[#e0670f]"
            >
              <FastForward size={14} />
              {t("sched.skip")}
            </button>
            <p className="mono mt-1 text-center text-[7.5px] text-[#7E9282]">{t("sched.skipNote")}</p>
          </motion.div>
        )}
      </div>

      <div className="mt-auto border-t border-[#22402D] p-4">
        {!scheduled ? (
          <button
            onClick={() => setScheduled(true)}
            className="flex w-full items-center justify-center gap-2 rounded bg-[#F97316] px-4 py-3 text-[11px] font-bold tracking-wide text-[#12261A] transition-colors hover:bg-[#e0670f]"
          >
            <Calendar size={15} />
            {t("sched.confirm")}
          </button>
        ) : (
          <button
            onClick={onClose}
            className="w-full rounded border border-[#22402D] px-4 py-2.5 text-[10.5px] text-[#8FA794] hover:text-[#F6F2E7]"
          >
            {t("common.close")}
          </button>
        )}
      </div>
    </PanelShell>
  );
}

export function ScanConfirmModal({
  t,
  location,
  onCancel,
  onLaunch,
}: {
  t: T;
  location: FarmLocation;
  onCancel: () => void;
  onLaunch: () => void;
}) {
  const rows = [
    { icon: MapPin, key: "scan.confirm.area", value: `${location.treeCount === 48 ? "2.4 hectares" : `${(location.treeCount * 0.05).toFixed(1)} hectares`} (${location.treeCount} ${t("scan.trees")})` },
    { icon: Clock, key: "scan.confirm.flightTime", value: "8–10 min" },
    { icon: BatteryFull, key: "scan.confirm.battery", value: "94%" },
    { icon: Camera, key: "scan.confirm.camera", value: "Multispectral + RGB" },
    { icon: CloudSun, key: "scan.confirm.weather", value: `✓ ${t("scan.confirm.weatherGood")}` },
  ];
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="w-full max-w-[520px] border border-[#31583D] bg-[#08150D] text-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-[#31583D] p-5">
          <div className="flex h-11 w-11 items-center justify-center bg-[#F97316]/15 text-[#F97316]"><Plane size={24} /></div>
          <div><h2 className="text-[25px] font-bold">{t("scan.confirm.title")}</h2><p className="mt-1 text-[13px] font-semibold text-white">{t(`loc.name.${location.id}`)}</p></div>
          <button onClick={onCancel} className="ml-auto p-1 text-white hover:text-[#F97316]"><X size={19} /></button>
        </div>
        <div className="px-5 py-2">
          {rows.map((row) => (
            <div key={row.key} className="flex items-center gap-3 border-b border-[#1B3324] py-3">
              <row.icon size={18} className="text-[#F97316]" />
              <span className="flex-1 text-[14px] font-semibold text-white">{t(row.key)}</span>
              <span className="text-right text-[14px] font-bold text-white">{row.value}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-3 border-t border-[#31583D] p-5">
          <button onClick={onCancel} className="flex-1 border border-[#42614B] px-4 py-3 text-[15px] font-bold text-white hover:bg-[#12291B]">{t("scan.confirm.cancel")}</button>
          <button onClick={onLaunch} className="flex-1 bg-[#F97316] px-4 py-3 text-[15px] font-bold text-[#08150D] hover:bg-[#e0670f]">🚁 {t("scan.confirm.launch")}</button>
        </div>
      </motion.div>
    </div>
  );
}

/* ---------------- Spray Modal ---------------- */

export function SprayModal({
  t,
  onCancel,
  onApprove,
}: {
  t: T;
  onCancel: () => void;
  onApprove: () => void;
}) {
  const rows = [
    [t("spray.target"), t("spray.targetVal")],
    [t("spray.chemical"), t("spray.chemicalVal")],
    [t("spray.volume"), t("spray.volumeVal")],
    [t("spray.saving"), "81%"],
  ];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#04100A]/70 backdrop-blur-[3px]">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="w-[520px] border border-[#2A4433] bg-[#0A1B11] shadow-[0_40px_120px_rgba(0,0,0,0.6)]"
      >
        <div className="flex items-center gap-3 border-b border-[#22402D] px-5 py-4">
          <div
            className="flex h-[30px] w-[30px] items-center justify-center rounded-full"
            style={{ background: "#7A2C21" }}
          >
            <Sprout size={15} strokeWidth={1.8} className="text-[#F0B9AE]" />
          </div>
          <div>
            <div className="font-display text-[21px] leading-none text-[#F6F2E7]">{t("spray.title")}</div>
            <div className="mono mt-[5px] text-[8px] uppercase tracking-[0.22em] text-[#6D8371]">
              {t("spray.sub")}
            </div>
          </div>
        </div>

        <div className="px-5 py-3">
          {rows.map(([k, v], i) => (
            <div
              key={k}
              className="flex items-baseline justify-between gap-6 border-b border-[#1B3324] py-[11px]"
            >
              <span className="mono text-[8px] uppercase tracking-[0.22em] text-[#6D8371]">{k}</span>
              <span
                className="mono text-right text-[11px] tracking-[0.04em]"
                style={{ color: i === 3 ? "#5FBF74" : "#E7E0CF" }}
              >
                {v}
              </span>
            </div>
          ))}
          <p className="mt-3 text-[10px] leading-[1.6] text-[#7E9282]">{t("spray.note")}</p>
        </div>

        <div className="flex gap-[8px] border-t border-[#22402D] p-4">
          <button
            onClick={onCancel}
            className="flex-1 border border-[#2A4433] px-4 py-[11px] text-[11px] text-[#B9C6B7] transition-colors hover:border-[#5E7462] hover:text-[#F6F2E7]"
          >
            {t("spray.cancel")}
          </button>
          <button
            onClick={onApprove}
            className="flex flex-[1.6] items-center justify-center gap-2 bg-[#F97316] px-4 py-[11px] text-[11px] font-medium text-[#12261A] transition-colors hover:bg-[#e0670f]"
          >
            <Check size={15} strokeWidth={2} /> {t("spray.approve")}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/* ---------------- Irrigation ---------------- */

function MoistureGauge({ value, color }: { value: number; color: string }) {
  const r = 35;
  const circumference = 2 * Math.PI * r;
  return (
    <div className="relative h-[96px] w-[96px] shrink-0">
      <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90">
        <circle cx="48" cy="48" r={r} fill="none" stroke="#1B3324" strokeWidth="8" />
        <motion.circle
          cx="48" cy="48" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={circumference} initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - value / 100) }} transition={{ duration: 0.9 }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[22px] font-bold text-white">{value}%</div>
    </div>
  );
}

export function IrrigationPanel({
  t,
  irrigating,
  location,
  trees,
  onIrrigate,
  onSchedule,
}: {
  t: T;
  irrigating: boolean;
  location: FarmLocation;
  trees: TreeSpec[];
  onIrrigate: (zone: Zone) => void;
  onSchedule: () => void;
}) {
  const defaults: Record<Zone, number> = { A: 34, B: 16, C: 28, D: 31 };
  const measured: Record<Zone, number> = { ...defaults };
  if (location.id !== "nagpur") {
    for (const z of ["A", "B", "C", "D"] as Zone[]) {
      const group = trees.filter((tree) => tree.zone === z);
      if (group.length) measured[z] = Math.round(group.reduce((sum, tree) => sum + tree.moisture, 0) / group.length);
    }
  }
  const zones: Zone[] = ["A", "B", "C", "D"];
  return (
    <PanelShell title={`💧 ${t("irr.title")}`} sub={t("irr.sub")} onClose={onSchedule}>
      <div className="px-5 py-4">
        <div className="grid grid-cols-2 gap-3">
          {zones.map((zone) => {
            const value = measured[zone];
            const status = value < 12 ? "critical" : value < 20 ? "lowStatus" : "adequate";
            const tone = value < 12 ? "#E2503C" : value < 20 ? "#E9B23C" : "#5FBF74";
            const count = trees.filter((tree) => tree.zone === zone).length;
            return (
              <div key={zone} className="border border-[#31583D] bg-[rgba(0,0,0,.66)] p-3 text-white shadow-[0_8px_24px_rgba(0,0,0,.2)] backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[20px] font-bold">{t("map.zone")} {zone}</div>
                    <div className="text-[12px] font-semibold text-white">{count} {t("dash.trees")}</div>
                  </div>
                  <span className="rounded border px-2 py-1 text-[11px] font-bold text-white" style={{ borderColor: tone, color: tone }}>
                    {value >= 20 ? "✓ " : value >= 12 ? "⚠ " : "● "}{t(`irr.${status}`)}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <MoistureGauge value={value} color={tone} />
                  <div className="space-y-1 text-[12px] font-semibold leading-snug text-white">
                    <div>{t("irr.current")}: <strong className="text-[15px]">{value}%</strong></div>
                    <div>{t("irr.threshold")}: 20%</div>
                    <div className="pt-1 text-[11px] text-[#E8EFE5]">{t("irr.next")}:<br />{t("irr.nextValue")}</div>
                  </div>
                </div>
                <button
                  disabled={value >= 20 || irrigating}
                  onClick={() => onIrrigate(zone)}
                  className={`mt-2 flex w-full items-center justify-center gap-1.5 px-2 py-2 text-[12px] font-bold text-white transition-colors ${value >= 20 ? "cursor-not-allowed bg-[#26352A] text-white/60" : "bg-[#2E7FD0] hover:bg-[#2670ba]"}`}
                >
                  <Droplets size={15} />{irrigating ? t("irr.flow") : t("irr.zoneAction")}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 border border-[#31583D] bg-[#102719] p-4 text-white">
          <div className="flex items-center gap-2 text-[18px] font-bold"><Sparkles size={17} className="text-[#F97316]" />{t("irr.smartTitle")}</div>
          <p className="mt-2 text-[15px] font-medium leading-relaxed">{t("irr.smartText")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={onSchedule} className="flex items-center gap-2 bg-[#F97316] px-3 py-2 text-[13px] font-bold text-[#08150D] hover:bg-[#e0670f]"><Check size={15} />{t("irr.accept")}</button>
            <button onClick={onSchedule} className="flex items-center gap-2 border border-[#7B8E7D] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#1A4A2E]"><Clock size={15} />{t("irr.custom")}</button>
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

export function IrrigationConfirmModal({
  t,
  zone,
  onCancel,
  onConfirm,
}: {
  t: T;
  zone: Zone;
  onCancel: () => void;
  onConfirm: (zone: Zone) => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="w-full max-w-[480px] border border-[#31583D] bg-[#0A1B11] p-6 text-white shadow-2xl">
        <div className="flex items-center gap-3"><Droplets size={24} className="text-[#45A7F4]" /><h2 className="text-[24px] font-bold">{t("irr.confirm.title")}</h2></div>
        <p className="mt-4 text-[17px] leading-relaxed">{t("irr.confirm.text", { zone: `${t("map.zone")} ${zone}` })}</p>
        <div className="mt-6 flex gap-3">
          <button onClick={onCancel} className="flex-1 border border-[#3B5A45] px-4 py-3 text-[15px] font-semibold text-white">{t("irr.cancel")}</button>
          <button onClick={() => onConfirm(zone)} className="flex-1 bg-[#F97316] px-4 py-3 text-[15px] font-bold text-[#08150D]">✅ {t("irr.start")}</button>
        </div>
      </motion.div>
    </div>
  );
}

/* ---------------- Alerts ---------------- */

export function AlertsPanel({
  t,
  onClose,
  onApprove,
  onScheduleIrrigation,
  onViewReport,
  onSpeak,
}: {
  t: T;
  onClose: () => void;
  onApprove: () => void;
  onScheduleIrrigation: () => void;
  onViewReport: () => void;
  onSpeak: (key: string) => void;
}) {
  const [filter, setFilter] = useState<"all" | "urgent" | "moderate" | "info">("all");
  const [dismissed, setDismissed] = useState<string[]>([]);
  const items = [
    { id: "canker", kind: "urgent" as const, tone: "#E2503C", title: "alerts.urgent.title", desc: "alerts.urgent.desc", time: "alerts.twoHours", action: "alerts.approve", target: "spray", voice: "canker" },
    { id: "water", kind: "moderate" as const, tone: "#E9B23C", title: "alerts.moisture.title", desc: "alerts.moisture.desc", time: "alerts.twoHours", action: "alerts.scheduleIrrigation", target: "irrigation", voice: "water" },
    { id: "pest", kind: "moderate" as const, tone: "#E9B23C", title: "alerts.pest.title", desc: "alerts.pest.desc", time: "alerts.twoHours", action: "alerts.viewDetails", target: "report", voice: "pest" },
    { id: "scan", kind: "info" as const, tone: "#5FBF74", title: "alerts.scan.title", desc: "alerts.scan.desc", time: "alerts.justNow", action: "alerts.viewReport", target: "report", voice: "report" },
  ];
  const visibleItems = items.filter((item) => !dismissed.includes(item.id) && (filter === "all" || item.kind === filter));
  return (
    <PanelShell title={t("alerts.title")} sub={t("alerts.sub")} onClose={onClose}>
      <div className="grid grid-cols-4 gap-1.5 border-b border-[#22402D] px-5 py-3">
        {(["all", "urgent", "moderate", "info"] as const).map((item) => (
          <button key={item} onClick={() => setFilter(item)} className={`truncate border px-2 py-2 text-center text-[11px] font-bold transition-colors ${filter === item ? "border-[#F97316] bg-[#1A4A2E] text-white" : "border-[#31583D] bg-[#08150D] text-white hover:border-[#F97316]"}`}>
            {t(`alerts.filter.${item}`)}
          </button>
        ))}
      </div>
      <div className="space-y-3 px-5 py-4">
        {visibleItems.map((it) => (
          <motion.div key={it.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="border-l-[4px] bg-[rgba(0,0,0,.65)] p-4 text-white shadow-[0_8px_24px_rgba(0,0,0,.2)] backdrop-blur-xl" style={{ borderColor: it.tone }}>
            <div className="flex items-center gap-2">
              <span className="text-[19px]" aria-hidden="true">{it.kind === "urgent" ? "🔴" : it.kind === "moderate" ? "🟡" : "🟢"}</span>
              <span className="rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white" style={{ backgroundColor: it.tone }}>{t(`alerts.filter.${it.kind}`)}</span>
              <span className="ml-auto text-[12px] font-semibold text-white">{t(it.time)}</span>
              <button onClick={() => setDismissed((prev) => [...prev, it.id])} title={t("alerts.dismiss")} className="border border-[#3B5A45] p-1.5 text-white hover:border-[#F97316]"><X size={16} /></button>
            </div>
            <h3 className="mt-3 text-[19px] font-bold leading-tight text-white">{t(it.title)}</h3>
            <p className="mt-1.5 text-[15px] font-medium leading-relaxed text-white">{t(it.desc)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => it.target === "spray" ? onApprove() : it.target === "irrigation" ? onScheduleIrrigation() : onViewReport()}
                className="flex items-center gap-1.5 bg-[#F97316] px-3 py-2 text-[12px] font-bold text-[#08150D] hover:bg-[#e0670f]"
              >
                {it.target === "spray" ? <Check size={14} /> : it.target === "irrigation" ? <Droplets size={14} /> : <Eye size={14} />}{t(it.action)}
              </button>
              {it.target === "spray" && <button onClick={onViewReport} className="flex items-center gap-1.5 border border-[#58705D] px-3 py-2 text-[12px] font-semibold text-white hover:bg-[#1A4A2E]"><Eye size={14} />{t("alerts.viewReport")}</button>}
              {it.target !== "spray" && <button onClick={() => onSpeak(it.voice)} className="flex items-center gap-1.5 border border-[#58705D] px-3 py-2 text-[12px] font-semibold text-white hover:bg-[#1A4A2E]"><Volume2 size={14} />{t("voice.read")}</button>}
              {it.kind === "moderate" && <button onClick={() => setDismissed((prev) => [...prev, it.id])} className="border border-[#3B5A45] px-3 py-2 text-[12px] font-semibold text-white hover:border-[#F97316]">{t("alerts.dismiss")}</button>}
            </div>
            {it.target === "spray" && <button onClick={() => onSpeak(it.voice)} className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold text-white hover:text-[#F97316]"><Volume2 size={14} />{t("voice.read")}</button>}
          </motion.div>
        ))}
        {visibleItems.length === 0 && <div className="py-8 text-center text-[16px] font-semibold text-white">No active alerts in this filter.</div>}
      </div>
      <div className="mt-auto border-t border-[#22402D] px-5 py-4 text-[13px] font-semibold text-white">
        {t("alerts.channel")}
      </div>
    </PanelShell>
  );
}

/* ---------------- Yield ---------------- */

export function YieldPanel({
  t,
  onClose,
  trees,
  location,
}: {
  t: T;
  onClose: () => void;
  trees: TreeSpec[];
  location: FarmLocation;
}) {
  const chart = [
    { key: "yield.amb2023", kg: 380 },
    { key: "yield.mrig2023", kg: 290 },
    { key: "yield.amb2024", kg: 410 },
    { key: "yield.mrig2024", kg: 423, current: true },
  ];
  const fruitCount = (tree: TreeSpec) => tree.state === "disease" ? 7 + ((tree.row + tree.col) % 5) : tree.state === "stress" ? 10 + ((tree.row * 2 + tree.col) % 7) : 15 + ((tree.row * 7 + tree.col * 3) % 14);
  const max = Math.max(...chart.map((entry) => entry.kg));

  return (
    <PanelShell title={t("yield.title")} sub={t("yield.sub")} onClose={onClose}>
      <div className="grid grid-cols-2 gap-px bg-[#24402D]">
        {[
          ["🍊 847", t("yield.fruits"), "#F97316"],
          ["~423 kg", t("yield.est"), "#FFFFFF"],
          ["₹28–32/kg", t("yield.price"), "#8FE0A0"],
          [t("yield.revenueValue"), t("yield.projectedRevenue"), "#F7C46C"],
        ].map(([v, k, tone]) => (
          <div key={k} className="bg-[rgba(0,0,0,.7)] px-4 py-4">
            <div className="text-[25px] font-bold leading-none" style={{ color: tone as string }}>{v}</div>
            <div className="mt-2 text-[13px] font-semibold text-white">{k}</div>
          </div>
        ))}
      </div>

      <div className="px-5 pt-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-[18px] font-bold text-white">{t("yield.mapTitle")}</h3>
            <p className="mt-1 text-[12px] font-medium text-white">{t(`loc.name.${location.id}`)}</p>
          </div>
          <span className="rounded border border-[#31583D] px-2 py-1 text-[11px] font-bold text-white">AI RGB scan</span>
        </div>
        <div
          className="mt-3 grid gap-1.5 border border-[#31583D] bg-[#142719] p-3"
          style={{ gridTemplateColumns: `repeat(${location.columns}, minmax(0, 1fr))` }}
        >
          {trees.map((tree) => {
            const count = fruitCount(tree);
            const tone = count > 22 ? "#4FBD72" : count > 14 ? "#D8B542" : "#CF513E";
            return (
              <button key={tree.id} title={`${tree.id}: ${count} oranges`} className="group flex flex-col items-center justify-center gap-0.5 py-1 hover:bg-white/10">
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-label={`${tree.id}`}>
                  <path d="M12 10v12M8 22h8" stroke="#9C7049" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="8" cy="9" r="5" fill={tone} />
                  <circle cx="15" cy="8" r="5" fill={tone} />
                  <circle cx="12" cy="4" r="4" fill={tone} />
                </svg>
                <span className="mono rounded bg-black/40 px-1 text-[9px] font-bold text-white">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-[11px] font-semibold text-white">
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#4FBD72]" />High yield</span>
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#D8B542]" />Medium</span>
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#CF513E]" />Low yield</span>
        </div>
      </div>

      <div className="px-5 pt-5">
        <div className="flex items-center gap-2"><h3 className="text-[18px] font-bold text-white">{t("yield.chart")}</h3><span className="h-px flex-1 bg-[#31583D]" /></div>
        <div className="mt-4 flex h-[215px] items-end gap-3 border-b border-[#42604A] pb-2">
          {chart.map((item, i) => (
            <div key={item.key} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <span className="text-[13px] font-bold text-white">{item.kg} kg</span>
              <motion.div initial={{ height: 0 }} animate={{ height: `${(item.kg / max) * 146}px` }} transition={{ delay: i * 0.08 }} className="w-full rounded-t" style={{ background: item.current ? "linear-gradient(180deg,#F97316,#b74b12)" : "linear-gradient(180deg,#3E8B52,#1B3D28)", boxShadow: item.current ? "0 0 25px rgba(249,115,22,.25)" : "none" }} />
              <span className="min-h-[32px] text-center text-[11px] font-bold leading-tight text-white">{t(item.key)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 border-l-2 border-[#5FBF74] bg-[#0F2518] p-3 text-[13px] font-semibold leading-relaxed text-white">📈 {t("yield.improvement")}</div>
      </div>

      <div className="mx-5 mb-5 mt-4 border border-[#31583D] bg-[#102719] p-4 text-white">
        <div className="flex items-center gap-2 text-[18px] font-bold"><Calendar size={17} className="text-[#F97316]" />{t("yield.harvest")}</div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#20392A]"><motion.div initial={{ width: 0 }} animate={{ width: "74%" }} transition={{ duration: 0.9 }} className="h-full rounded-full bg-gradient-to-r from-[#5FBF74] to-[#F97316]" /></div>
        <div className="mt-2 flex justify-between text-[12px] font-semibold text-white"><span>{t("yield.maturity")}</span><span>74%</span></div>
      </div>

      <div className="mt-auto flex items-center gap-2 border-t border-[#22402D] px-5 py-4 text-[12px] font-semibold text-white"><BarChart3 size={16} className="text-[#F97316]" />{t("yield.mandi")}</div>
    </PanelShell>
  );
}

/* ---------------- Farmer Mobile View Modal (Realistic Phone Mockup) ---------------- */

export function FarmerModal({
  t,
  lang,
  setLang,
  onClose,
  onApproveSpray,
  onIrrigate,
  location,
  onSaved,
}: {
  t: T;
  lang: "en" | "hi" | "mr";
  setLang: (l: "en" | "hi" | "mr") => void;
  onClose: () => void;
  onApproveSpray: () => void;
  onIrrigate: () => void;
  location: FarmLocation;
  onSaved: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [stage, setStage] = useState<"link" | "phone">("link");
  const [screen, setScreen] = useState<"home" | "report" | "water" | "settings">("home");
  const [whatsapp, setWhatsapp] = useState(true);
  const [sms, setSms] = useState(false);
  const [ownerName, setOwnerName] = useState(location.grower.split("·")[0].replace("Grower:", "").trim());
  const [farmName, setFarmName] = useState(t(`loc.name.${location.id}`));
  const [saved, setSaved] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/82 p-4 backdrop-blur-md">
      {stage === "link" ? (
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="relative w-full max-w-[610px] border border-[#31583D] bg-[#08150D] p-7 text-center text-white shadow-2xl">
          <button onClick={onClose} className="absolute right-4 top-4 border border-[#31583D] p-2 text-white hover:border-[#F97316]"><X size={17} /></button>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F97316]/15 text-[#F97316]"><Smartphone size={24} /></div>
          <h2 className="mt-4 text-[27px] font-bold">📱 {t("farmer.popup.title")}</h2>
          <p className="mx-auto mt-2 max-w-[490px] text-[16px] font-medium leading-relaxed text-white">{t("farmer.popup.desc")}</p>
          <div className="mx-auto mt-5 flex h-[178px] w-[178px] items-center justify-center border-[8px] border-white bg-white p-2">
            <div className="grid h-full w-full grid-cols-11 grid-rows-11 gap-[2px] bg-white p-1">
              {Array.from({ length: 121 }, (_, i) => {
                const row = Math.floor(i / 11); const col = i % 11;
                const finder = (row < 3 && col < 3) || (row < 3 && col > 7) || (row > 7 && col < 3);
                const finderFill = finder && (row % 10 === 0 || col % 10 === 0 || row % 10 === 2 || col % 10 === 2 || (row % 10 === 1 && col % 10 === 1));
                const dark = finder ? finderFill : (i * 17 + row * 7 + col * 13) % 5 < 2;
                return <span key={i} className={dark ? "bg-[#08150D]" : "bg-white"} />;
              })}
            </div>
          </div>
          <div className="mt-3 text-[13px] font-semibold text-white">{t("farmer.scanQr")}</div>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button onClick={handleCopy} className="flex items-center justify-center gap-2 border border-[#52745A] px-4 py-3 text-[14px] font-bold text-white hover:border-[#F97316]"><Copy size={16} />{copied ? t("farmer.copied") : t("farmer.copyLink")}</button>
            <button onClick={() => setStage("phone")} className="bg-[#F97316] px-5 py-3 text-[14px] font-bold text-[#08150D] hover:bg-[#e0670f]">{t("farmer.continue")} →</button>
          </div>
        </motion.div>
      ) : (
      <div className="relative flex max-h-[95vh] w-full max-w-[480px] flex-col items-center overflow-y-auto rounded-[24px] border border-[#526B56] bg-[#101D14] p-3 shadow-[0_35px_100px_rgba(0,0,0,.8)]">
        <button
          onClick={onClose}
          className="absolute right-5 top-5 z-20 rounded-full border border-[#31583D] p-2 text-white hover:bg-[#12291B] hover:text-[#F97316]"
        >
          <X size={17} />
        </button>
        <div className="relative h-[750px] max-h-[88vh] w-[360px] max-w-full shrink-0 overflow-hidden rounded-[38px] border-[7px] border-[#2A3B30] bg-[#06120A] shadow-[0_25px_60px_rgba(0,0,0,.8)]">
          <div className="absolute left-1/2 top-2 z-20 h-5 w-28 -translate-x-1/2 rounded-full bg-[#18261E]" />
          <div className="flex h-full flex-col overflow-y-auto px-4 pb-3 pt-9 text-white">
            <div className="flex items-center justify-between border-b border-[#31583D] pb-3">
              <div><div className="text-[18px] font-bold text-white">🌿 SantraSense</div><div className="mt-0.5 text-[12px] font-semibold text-white">{farmName}</div><div className="text-[11px] font-semibold text-[#90D09C]">Nagpur · Live status 🟢</div></div>
              <div className="relative flex h-[62px] w-[62px] items-center justify-center rounded-full border-[5px] border-[#5FBF74] text-[15px] font-bold text-white">67<span className="absolute -bottom-5 text-[9px] text-white">/100</span></div>
            </div>

            <div className="mt-4 flex-1">
              {screen === "home" && <div className="space-y-3">
                <div className="rounded-xl border border-[#B23C2C] bg-[#B23C2C]/20 p-3.5"><div className="text-[14px] font-bold text-white">🔴 {t("farmer.urgentSpray")}</div><p className="mt-1 text-[12px] font-medium leading-snug text-white">{t("farmer.urgentSpraySub")}</p><div className="mt-3 flex gap-2"><button onClick={onApproveSpray} className="flex-1 rounded-lg bg-[#F97316] px-2 py-2 text-[13px] font-bold text-[#08150D]">{t("farmer.yes")}</button><button onClick={(e) => (e.currentTarget.textContent = "✓")} className="flex-1 rounded-lg border border-white/40 px-2 py-2 text-[13px] font-bold text-white">{t("farmer.no")}</button></div></div>
                <div className="rounded-xl border border-[#D6B541] bg-[#D6B541]/15 p-3.5"><div className="text-[14px] font-bold text-white">🟡 {t("farmer.waterNeed")}</div><p className="mt-1 text-[12px] font-medium text-white">{t("farmer.waterNeedSub")}</p><button onClick={onIrrigate} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#2E7FD0] py-2 text-[13px] font-bold text-white"><Droplets size={15} />{t("farmer.irrigateNow")}</button></div>
                <div className="rounded-xl border border-[#5FBF74] bg-[#5FBF74]/15 p-3.5"><div className="text-[14px] font-bold text-white">🟢 {t("farmer.allGood")}</div><p className="mt-1 text-[12px] font-medium text-white">{t("farmer.allGoodSub")}</p></div>
                <button onClick={() => speakText(t(lang === "mr" ? "voice.mr.canker" : lang === "hi" ? "voice.hi.canker" : "voice.canker"), lang)} className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#31583D] bg-[#102719] py-2.5 text-[13px] font-bold text-white"><Volume2 size={16} />{t("farmer.voiceNote")}</button>
              </div>}

              {screen === "report" && <div className="space-y-3">
                <h3 className="text-[18px] font-bold text-white">{t("alerts.title")}</h3>
                <div className="rounded-xl border border-[#B23C2C] bg-[#B23C2C]/20 p-3.5"><div className="text-[14px] font-bold text-white">🔴 {t("farmer.phone.alertsHindi")}</div><p className="mt-1 text-[12px] text-white">{t("farmer.urgentSpraySub")}</p><div className="mt-3 flex gap-2"><button onClick={onApproveSpray} className="flex-1 rounded-lg bg-[#F97316] py-2 text-[13px] font-bold text-[#08150D]">{t("farmer.yes")}</button><button onClick={(e) => (e.currentTarget.textContent = "✓")} className="flex-1 rounded-lg border border-white/40 py-2 text-[13px] font-bold text-white">{t("farmer.no")}</button></div></div>
                <div className="rounded-xl border border-[#D6B541] bg-[#D6B541]/15 p-3.5"><div className="text-[14px] font-bold text-white">🟡 {t("farmer.phone.waterHindi")}</div><button onClick={onIrrigate} className="mt-3 w-full rounded-lg bg-[#2E7FD0] py-2 text-[13px] font-bold text-white">💧 {t("farmer.irrigateNow")}</button></div>
              </div>}

              {screen === "water" && <div className="rounded-xl border border-[#31583D] bg-[#102719] p-4 text-white"><h3 className="text-[18px] font-bold">💧 {t("irr.title")}</h3><div className="mt-4 text-[36px] font-bold text-[#67BFFF]">16%</div><p className="text-[14px] font-semibold">Zone B · 20% threshold</p><button onClick={onIrrigate} className="mt-4 w-full rounded-lg bg-[#2E7FD0] py-3 text-[14px] font-bold text-white">{t("farmer.irrigateNow")}</button><p className="mt-3 text-[12px] text-white">{t("irr.smartText")}</p></div>}

              {screen === "settings" && <div className="space-y-3 text-white"><h3 className="text-[18px] font-bold">⚙️ {t("farmer.phone.settings")}</h3><div className="rounded-xl border border-[#31583D] bg-[#102719] p-3"><div className="text-[13px] font-bold">{t("common.lang")}</div><div className="mt-2 flex gap-1.5">{(["en", "hi", "mr"] as const).map((item) => <button key={item} onClick={() => setLang(item)} className={`flex-1 rounded px-1 py-2 text-[12px] font-bold ${lang === item ? "bg-[#F97316] text-[#08150D]" : "border border-[#31583D] text-white"}`}>{item === "en" ? "EN" : item === "hi" ? "हिंदी" : "मराठी"}</button>)}</div></div><label className="block text-[12px] font-bold">{t("farmer.phone.farm")}<input value={farmName} onChange={(e) => setFarmName(e.target.value)} className="mt-1 w-full rounded border border-[#31583D] bg-[#07130C] px-3 py-2 text-[13px] font-semibold text-white" /></label><label className="block text-[12px] font-bold">{t("farmer.phone.owner")}<input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="mt-1 w-full rounded border border-[#31583D] bg-[#07130C] px-3 py-2 text-[13px] font-semibold text-white" /></label><div className="rounded-xl border border-[#31583D] bg-[#102719] p-3"><div className="text-[13px] font-bold">{t("farmer.phone.notifications")}</div>{[[whatsapp, setWhatsapp, "farmer.phone.whatsapp"], [sms, setSms, "farmer.phone.sms"]].map(([checked, setChecked, key]) => <button key={key as string} onClick={() => (setChecked as (value: boolean) => void)(!checked)} className="mt-2 flex w-full items-center justify-between text-[13px] font-semibold"><span>{t(key as string)}</span><span className={`h-5 w-9 rounded-full p-0.5 ${checked ? "bg-[#5FBF74]" : "bg-[#506054]"}`}><span className={`block h-4 w-4 rounded-full bg-white transition-transform ${checked ? "translate-x-4" : ""}`} /></span></button>)}</div><button onClick={() => { setSaved(true); onSaved(); }} className="w-full rounded-lg bg-[#F97316] py-2.5 text-[13px] font-bold text-[#08150D]">{saved ? `✓ ${t("farmer.saved")}` : t("farmer.phone.save")}</button></div>}
            </div>

            <div className="mt-4 grid grid-cols-4 gap-1 border-t border-[#31583D] pt-3">
              {(["home", "report", "water", "settings"] as const).map((key) => <button key={key} onClick={() => setScreen(key)} className={`flex flex-col items-center gap-1 rounded py-2 text-[10px] font-bold ${screen === key ? "bg-[#1A4A2E] text-[#F97316]" : "text-white"}`}>{key === "home" ? "🏠" : key === "report" ? "📊" : key === "water" ? "💧" : "⚙️"}<span>{t(`farmer.phone.${key}`)}</span></button>)}
            </div>
            <a href={`https://wa.me/?text=${encodeURIComponent(t("alerts.urgent.desc"))}`} target="_blank" rel="noreferrer" className="mt-2 flex items-center justify-center gap-2 rounded-lg bg-[#25D366] py-2.5 text-[13px] font-bold text-black"><Share2 size={16} />{t("farmer.phone.whatsapp")}</a>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

/* ---------------- Toast ---------------- */

export function Toast({ text, tone = "#5FBF74" }: { text: string; tone?: string }) {
  return (
    <div className="pointer-events-none absolute bottom-[64px] left-0 right-0 z-50 flex justify-center">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="flex max-w-[560px] items-center gap-3 border border-[#2A4433] bg-[#0A1B11]/96 px-5 py-[13px] shadow-[0_24px_70px_rgba(0,0,0,0.5)] backdrop-blur-xl"
      >
        <span
          className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full"
          style={{ background: tone }}
        >
          <Check size={13} strokeWidth={2.4} className="text-[#08150D]" />
        </span>
        <span className="text-[11px] leading-[1.5] text-[#E7E0CF]">{text}</span>
      </motion.div>
    </div>
  );
}
