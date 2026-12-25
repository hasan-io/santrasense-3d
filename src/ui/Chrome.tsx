import { useState } from "react";
import {
  Bell,
  Calendar,
  CloudFog,
  CloudRain,
  CloudSun,
  Droplets,
  Flame,
  LayoutDashboard,
  Map,
  Moon,
  Pause,
  Play,
  Plane,
  FileText,
  BarChart3,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
  AudioLines,
  Clock3,
} from "lucide-react";
import {
  LOCATIONS,
  SEASONS,
  type FarmLocation,
  type LocationId,
  type SeasonId,
  type WeatherId,
} from "../data/farm";

export type Mode =
  | "dashboard"
  | "scanning"
  | "report"
  | "map"
  | "spray"
  | "irrigation"
  | "alerts"
  | "yield"
  | "schedule";

export function formatOrchardTime(value: number) {
  const totalMinutes = Math.floor((360 + value * 1440) % 1440);
  const hour24 = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour = hour24 % 12 || 12;
  return `${hour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

type T = (k: string, vars?: Record<string, string | number>) => string;

/* ---------------- brand mark ---------------- */

export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-label="SantraSense">
      <circle cx="21.5" cy="28" r="13" fill="#F97316" />
      <path
        d="M21.5 15.4c-.6-4.9 2.2-8.9 7.4-10.4 1.2 5.3-1.3 9.4-6.2 10.7-.5.1-1 .2-1.2-.3z"
        fill="#2A6B41"
      />
      <path
        d="M20.6 15.2c-1.1-3.2-4-5.3-7.6-5.6.2 3.6 2.7 6.1 6.4 6.5.6.1 1.3-.5 1.2-.9z"
        fill="#36804E"
      />
      <path
        d="M13.6 24.6c2.1-3.4 5.7-5.6 10.1-5.7"
        stroke="#FCC58C"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M32.4 19.2c2.9 1.1 5 3.4 6.1 6.6M33.6 25.4c1.7.7 2.9 2 3.6 3.7"
        stroke="#F97316"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="21.5" cy="28" r="13" stroke="#0B1F14" strokeWidth="1.2" opacity="0.35" />
    </svg>
  );
}

/* ---------------- top bar ---------------- */

export function TopBar({
  t,
  lang,
  setLang,
  location,
  setLocation,
  season,
  setSeason,
  onOpenWeather,
  onSpeak,
  voiceSlow,
  setVoiceSlow,
  timeOfDay,
}: {
  t: T;
  lang: string;
  setLang: (l: "en" | "hi" | "mr") => void;
  location: FarmLocation;
  setLocation: (locId: LocationId) => void;
  season: SeasonId;
  setSeason: (s: SeasonId) => void;
  onOpenWeather: () => void;
  onSpeak: () => void;
  voiceSlow: boolean;
  setVoiceSlow: (slow: boolean) => void;
  timeOfDay: number;
}) {
  const [locOpen, setLocOpen] = useState(false);
  const [seasonOpen, setSeasonOpen] = useState(false);

  return (
    <header className="pointer-events-auto absolute inset-x-0 top-0 z-30 flex h-[60px] sm:h-[76px] items-center gap-2 sm:gap-3 border-b border-[#31583D] bg-[rgba(0,0,0,.72)] px-3 sm:px-4 backdrop-blur-xl md:px-5">
      {/* Brand & Farm Title */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="shrink-0"><Mark size={22} /></div>
        <div className="min-w-0">
          <div className="font-display max-w-[200px] sm:max-w-[300px] text-[13px] sm:text-[16px] font-semibold leading-tight text-white truncate md:text-[18px]">
            {t(`loc.name.${location.id}`)}
          </div>
          <div className="mono mt-[2px] sm:mt-[3px] text-[7px] sm:text-[8px] font-semibold uppercase tracking-[0.12em] text-white truncate">
            {t(`loc.grower.${location.id}`)}
          </div>
        </div>
      </div>

      {/* Location Selector Dropdown - Hidden on small screens */}
      <div className="relative hidden sm:block">
        <button
          onClick={() => {
            setLocOpen(!locOpen);
            setSeasonOpen(false);
          }}
          className="flex items-center gap-1 rounded-[3px] border border-[#22402D] bg-[#0C1D12] px-2 py-1 text-[8px] sm:text-[9px] text-[#CFD9CD] transition-colors hover:border-[#F97316] hover:text-[#F6F2E7]"
        >
          <span className="mono uppercase tracking-[0.18em] text-[#F97316]">📍 {t("top.locSelect")}:</span>
          <span className="font-semibold">{t(`loc.district.${location.id}`)}</span>
          <span className="text-[6px] sm:text-[7px]">▼</span>
        </button>

        {locOpen && (
          <div className="absolute left-0 top-[110%] z-50 w-[200px] sm:w-[240px] border border-[#22402D] bg-[#0A1B11] p-1 shadow-2xl backdrop-blur-xl">
            {(Object.keys(LOCATIONS) as LocationId[]).map((id) => {
              const loc = LOCATIONS[id];
              const isSel = loc.id === location.id;
              return (
                <button
                  key={id}
                  onClick={() => {
                    setLocation(id);
                    setLocOpen(false);
                  }}
                  className={`w-full rounded px-2.5 py-2 text-left text-[10px] transition-colors ${
                    isSel ? "bg-[#1A4A2E] text-[#F97316]" : "text-[#B9C6B7] hover:bg-[#12291B] hover:text-[#F6F2E7]"
                  }`}
                >
                  <div className="font-semibold">{t(`loc.district.${loc.id}`)}</div>
                  <div className="mono mt-0.5 text-[8px] text-white">{t(`loc.name.${loc.id}`)}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Season Selector Dropdown */}
      <div className="relative hidden sm:block">
        <button
          onClick={() => {
            setSeasonOpen(!seasonOpen);
            setLocOpen(false);
          }}
          className="flex items-center gap-1 rounded-[3px] border border-[#22402D] bg-[#0C1D12] px-2 py-1 text-[8px] sm:text-[9px] text-[#CFD9CD] transition-colors hover:border-[#F97316] hover:text-[#F6F2E7]"
        >
          <span className="mono uppercase tracking-[0.18em] text-[#8FA794]">{t("top.season")}:</span>
          <span className="font-semibold">{t(`season.${season}`)}</span>
          <span className="text-[6px] sm:text-[7px]">▼</span>
        </button>

        {seasonOpen && (
          <div className="absolute left-0 top-[110%] z-50 w-[180px] sm:w-[220px] border border-[#22402D] bg-[#0A1B11] p-1 shadow-2xl backdrop-blur-xl">
            {(Object.keys(SEASONS) as SeasonId[]).map((sId) => {
              const s = SEASONS[sId];
              const isSel = s.id === season;
              return (
                <button
                  key={sId}
                  onClick={() => {
                    setSeason(sId);
                    setSeasonOpen(false);
                  }}
                  className={`w-full rounded px-2.5 py-2 text-left text-[10px] transition-colors ${
                    isSel ? "bg-[#1A4A2E] text-[#F97316]" : "text-[#B9C6B7] hover:bg-[#12291B] hover:text-[#F6F2E7]"
                  }`}
                >
                  <div className="font-semibold">{t(`season.${sId}`)}</div>
                  <div className="mono mt-0.5 text-[8px] text-white">{t(`season.sub.${sId}`)}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Weather toggle button */}
      <button
        onClick={onOpenWeather}
        className="hidden items-center gap-1 rounded-[3px] border border-[#22402D] bg-[#0C1D12] px-1.5 sm:px-2.5 py-1 text-[8px] sm:text-[9px] text-[#CFD9CD] transition-colors hover:border-[#F97316] hover:text-[#F6F2E7] lg:flex"
      >
        <CloudSun size={10} className="shrink-0 text-[#F97316]" />
        <span className="mono uppercase tracking-[0.16em]">{t("wx.weatherPresets")}</span>
      </button>

      <div className="hidden items-center gap-1 border border-[#22402D] bg-[#0C1D12] px-1.5 sm:px-2 py-1 xl:flex">
        <Clock3 size={11} className="shrink-0 text-[#F97316]" />
        <span className="mono text-[8px] sm:text-[9px] font-semibold text-white">{formatOrchardTime(timeOfDay)}</span>
      </div>

      <div className="hidden items-center gap-1 lg:flex">
        <button
          onClick={onSpeak}
          title={t("voice.label")}
          className="flex h-[28px] w-[28px] items-center justify-center border border-[#22402D] bg-[#0C1D12] text-white transition-colors hover:border-[#F97316] hover:text-[#F97316]"
        >
          <AudioLines size={14} className="shrink-0" />
        </button>
        <button
          onClick={() => setVoiceSlow(!voiceSlow)}
          className="mono border border-[#22402D] bg-[#0C1D12] px-1 py-1 text-[7px] sm:text-[8px] font-semibold text-white hover:border-[#F97316]"
          title={t("voice.label")}
        >
          {voiceSlow ? t("voice.slow") : t("voice.normal")}
        </button>
      </div>

      {/* Language Toggle & Status */}
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-[1px] rounded-[3px] border border-[#22402D] bg-[#0C1D12] p-[1px]">
          {(["en", "hi", "mr"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`mono px-1.5 sm:px-2 py-0.5 sm:py-1 text-[7px] sm:text-[8.5px] uppercase tracking-[0.16em] transition-colors ${
                lang === l
                  ? "rounded-[2px] bg-[#F97316] font-semibold text-[#12261A]"
                  : "text-[#90A491] hover:text-[#E7E0CF]"
              }`}
            >
              {l === "en" ? "EN" : l === "hi" ? "हिंदी" : "मराठी"}
            </button>
          ))}
        </div>

        <div className="hidden items-center gap-2 rounded-[3px] border border-[#22402D] px-2.5 py-1 xl:flex">
          <span className="relative flex h-[6px] w-[6px]">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#5FBF74] opacity-70" />
            <span className="relative inline-flex h-[6px] w-[6px] rounded-full bg-[#5FBF74]" />
          </span>
          <span className="mono text-[8px] uppercase tracking-[0.2em] text-[#90A491]">
            {t("status.telemetry")}
          </span>
        </div>
      </div>
    </header>
  );
}

/* ---------------- left instrument rail ---------------- */

const NAV: { key: Mode; icon: typeof Bell; label: string }[] = [
  { key: "dashboard", icon: LayoutDashboard, label: "nav.dashboard" },
  { key: "scanning", icon: Plane, label: "nav.scan" },
  { key: "map", icon: Map, label: "nav.map" },
  { key: "schedule", icon: Calendar, label: "nav.schedule" },
  { key: "irrigation", icon: Droplets, label: "nav.irrigation" },
  { key: "alerts", icon: Bell, label: "nav.alerts" },
  { key: "yield", icon: BarChart3, label: "nav.yield" },
  { key: "report", icon: FileText, label: "nav.reports" },
];

export function LeftRail({
  t,
  mode,
  onNav,
  muted,
  setMuted,
  onOpenFarmer,
}: {
  t: T;
  mode: Mode;
  onNav: (m: Mode) => void;
  muted: boolean;
  setMuted: (v: boolean) => void;
  onOpenFarmer: () => void;
}) {
  return (
    <>
      {/* Desktop: Left Rail */}
      <nav className="pointer-events-auto hidden sm:flex absolute bottom-[48px] left-0 top-[60px] sm:top-[76px] z-30 flex w-[170px] sm:w-[190px] flex-col items-center border-r border-[#31583D] bg-[rgba(0,0,0,.72)] px-2 sm:px-3 py-2 sm:py-3 text-white shadow-[0_12px_40px_rgba(0,0,0,.28)] backdrop-blur-xl">
      <div className="flex w-full flex-1 flex-col gap-[5px] overflow-y-auto">
        {NAV.map((n) => {
          const active = mode === n.key;
          return (
            <button
              key={n.key}
              onClick={() => onNav(n.key)}
              title={t(n.label)}
              className={`group relative flex min-h-[54px] w-full flex-row items-center justify-start gap-3 rounded-[3px] px-3 py-2 text-left transition-colors ${
                active ? "bg-[#1B3A26]" : "hover:bg-[#12291B]"
              }`}
            >
              <span
                className={`absolute left-0 top-[8px] h-[32px] w-[2px] rounded-full transition-all ${
                  active ? "bg-[#F97316]" : "bg-transparent group-hover:bg-[#2A6B41]"
                }`}
              />
              <n.icon
                size={20}
                strokeWidth={1.6}
                className={active ? "text-[#F97316]" : "text-[#8FA794] group-hover:text-[#D8E2D6]"}
              />
              <span
                className="mono flex-1 text-left text-[11px] font-bold uppercase leading-tight tracking-[0.04em] text-white"
              >
                {t(n.label)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Farmer Mobile View Button at Bottom */}
      <div className="mt-auto flex w-full flex-col gap-2 border-t border-[#31583D] pt-3">
        <button
          onClick={onOpenFarmer}
          title={t("farmer.btn")}
          data-tour="farmer-view"
          className="group flex min-h-[60px] w-full items-center gap-3 rounded-[3px] border border-[#F97316]/60 bg-[#000]/70 px-3 py-2 text-left text-white shadow-[0_0_12px_rgba(0,0,0,.35)] backdrop-blur-xl transition-all hover:bg-[#F97316] hover:text-[#08150D]"
        >
          <Smartphone size={16} strokeWidth={1.8} />
          <span className="mono text-[11px] font-bold uppercase leading-tight">
            {t("farmer.btn")}
          </span>
        </button>

        <button
          onClick={() => setMuted(!muted)}
          className="flex min-h-[42px] w-full items-center justify-start gap-3 rounded-[3px] border border-[#31583D] px-3 text-white transition-colors hover:border-[#F97316] hover:text-[#F97316]"
          title={t("status.sound")}
        >
          {muted ? <VolumeX size={15} strokeWidth={1.6} /> : <Volume2 size={15} strokeWidth={1.6} />}
          <span className="text-[10px] sm:text-[12px] font-bold">{t("status.sound")}</span>
        </button>
      </div>
    </nav>

    {/* Mobile: Bottom Navigation */}
    <nav className="pointer-events-auto sm:hidden fixed bottom-0 left-0 right-0 z-30 flex justify-around border-t border-[#31583D] bg-[rgba(0,0,0,.9)] px-2 py-2 backdrop-blur-xl">
      {NAV.slice(0, 4).map((n) => {
        const active = mode === n.key;
        return (
          <button
            key={n.key}
            onClick={() => onNav(n.key)}
            title={t(n.label)}
            className={`flex flex-col items-center gap-1 rounded-[3px] px-2 py-1 transition-colors ${
              active ? "bg-[#1B3A26]" : "hover:bg-[#12291B]"
            }`}
          >
            <n.icon
              size={18}
              strokeWidth={1.6}
              className={active ? "text-[#F97316]" : "text-[#8FA794] group-hover:text-[#D8E2D6]"}
            />
            <span className="mono text-[9px] font-bold uppercase leading-tight tracking-[0.04em] text-white">
              {t(n.label)}
            </span>
          </button>
        );
      })}
      <button
        onClick={onOpenFarmer}
        title={t("farmer.btn")}
        className="flex flex-col items-center gap-1 rounded-[3px] px-2 py-1 transition-colors hover:bg-[#12291B]"
      >
        <Smartphone size={18} strokeWidth={1.8} className="text-[#8FA794]" />
        <span className="mono text-[9px] font-bold uppercase leading-tight">
          {t("farmer.btn")}
        </span>
      </button>
      <button
        onClick={() => setMuted(!muted)}
        className="flex flex-col items-center gap-1 rounded-[3px] px-2 py-1 transition-colors hover:bg-[#12291B]"
        title={t("status.sound")}
      >
        {muted ? <VolumeX size={16} strokeWidth={1.6} /> : <Volume2 size={16} strokeWidth={1.6} />}
        <span className="mono text-[9px] font-bold uppercase leading-tight">
          {t("status.sound")}
        </span>
      </button>
    </nav>
  </>
  );
}

/* ---------------- bottom telemetry strip ---------------- */

export function StatusBar({ t, mode, location }: { t: T; mode: Mode; location: FarmLocation }) {
  const items = [
    [t("status.wind"), t("status.windVal")],
    [t("status.hum"), t("status.humVal")],
    [t("status.sensors"), t("status.sensorsVal")],
    ["NDVI", "0.68"],
    ["GPS", location.coords],
    ["IST", "16:42:07"],
  ];
  return (
    <footer className="pointer-events-auto absolute inset-x-0 bottom-0 z-30 hidden sm:flex h-[40px] sm:h-[48px] items-center gap-3 border-t border-[#31583D] bg-[rgba(0,0,0,.82)] px-3 sm:px-5 backdrop-blur-xl">
      <div className="hidden lg:flex items-center gap-2">
        <span className="mono text-[7px] sm:text-[8px] uppercase tracking-[0.24em] text-[#61786A]">{t("status.mode")}</span>
        <span className="mono text-[8px] sm:text-[9px] uppercase tracking-[0.16em] text-[#F97316]">{t(`mode.${mode}`)}</span>
      </div>
      <div className="h-[11px] w-px bg-[#22402D]" />
      <div className="hidden flex-1 items-center gap-4 overflow-hidden 2xl:flex">
        {items.map(([k, v]) => (
          <div key={k} className="flex items-center gap-[6px] whitespace-nowrap">
            <span className="mono text-[8px] uppercase tracking-[0.2em] text-[#5E7462]">{k}</span>
            <span className="mono text-[9px] tracking-wide text-[#B9C6B7]">{v}</span>
          </div>
        ))}
      </div>
      <div className="mono ml-auto text-[8px] uppercase tracking-[0.22em] text-[#5E7462]">
        SantraSense · AI Precision Engine
      </div>
    </footer>
  );
}

/* ---------------- Dynamic Sky & Weather Control Modal / Widget ---------------- */

export function WeatherModal({
  t,
  weather,
  setWeather,
  timeOfDay,
  setTimeOfDay,
  dayNightAuto,
  setDayNightAuto,
  season,
  setSeason,
  onClose,
}: {
  t: T;
  weather: WeatherId;
  setWeather: (w: WeatherId) => void;
  timeOfDay: number;
  setTimeOfDay: (t: number) => void;
  dayNightAuto: boolean;
  setDayNightAuto: (a: boolean) => void;
  season: SeasonId;
  setSeason: (s: SeasonId) => void;
  onClose: () => void;
}) {
  const weatherList: { id: WeatherId; label: string; icon: typeof Sun }[] = [
    { id: "clear", label: t("wx.preset.clear"), icon: Sun },
    { id: "partly_cloudy", label: t("wx.preset.partly_cloudy"), icon: CloudSun },
    { id: "monsoon_rain", label: t("wx.preset.monsoon_rain"), icon: CloudRain },
    { id: "heat_wave", label: t("wx.preset.heat_wave"), icon: Flame },
    { id: "morning_fog", label: t("wx.preset.morning_fog"), icon: CloudFog },
  ];

  return (
    <div className="pointer-events-auto w-[330px] border border-[#22402D] bg-[#0A1B11]/95 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-[#22402D] pb-2.5">
        <div className="flex items-center gap-2">
          <CloudSun size={15} className="text-[#F97316]" />
          <span className="mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#F6F2E7]">
        {t("wx.title")}
          </span>
        </div>
        <button onClick={onClose} className="text-[#7E9282] hover:text-[#F6F2E7]">
          ✕
        </button>
      </div>

      {/* Day / Night Cycle */}
      <div className="mt-3">
        <div className="flex items-center justify-between">
          <span className="mono text-[8px] uppercase tracking-[0.2em] text-[#8FA794]">
            {t("wx.dayNight")}
          </span>
          <div className="mono flex items-center gap-1 text-[12px] font-bold text-white"><Clock3 size={14} className="text-[#F97316]" />{t("wx.clock")}: {formatOrchardTime(timeOfDay)}</div>
          <button
            onClick={() => setDayNightAuto(!dayNightAuto)}
            className={`mono flex items-center gap-1 rounded border px-2 py-1 text-[12px] font-bold uppercase tracking-[0.08em] text-white transition-colors ${
              dayNightAuto
                ? "border-[#5FBF74] bg-[#5FBF74]/20 text-[#5FBF74]"
                : "border-[#22402D] text-[#8FA794]"
            }`}
          >
            {dayNightAuto ? <Pause size={9} /> : <Play size={9} />}
            {dayNightAuto ? t("wx.pause") : t("wx.resume")}
          </button>
        </div>
        <div className="mt-1 text-right text-[11px] font-semibold text-white">{t("wx.cycleDuration")}</div>

        <div className="mt-2 flex items-center gap-2">
          <Sun size={12} className="text-[#F97316]" />
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={timeOfDay}
            onChange={(e) => {
              setDayNightAuto(false);
              setTimeOfDay(parseFloat(e.target.value));
            }}
            className="h-1.5 flex-1 accent-[#F97316]"
          />
          <Moon size={12} className="text-[#7FB6E8]" />
        </div>
      </div>

      {/* Weather Presets */}
      <div className="mt-4">
        <span className="mono text-[8px] uppercase tracking-[0.2em] text-[#8FA794]">
          {t("wx.weatherPresets")}
        </span>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {weatherList.map((w) => {
            const isSel = w.id === weather;
            return (
              <button
                key={w.id}
                onClick={() => setWeather(w.id)}
                className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-left text-[9px] transition-colors ${
                  isSel
                    ? "border-[#F97316] bg-[#1A4A2E] text-[#F97316]"
                    : "border-[#22402D] bg-[#0C1D12] text-[#B9C6B7] hover:border-[#5E7462]"
                }`}
              >
                <w.icon size={12} />
                <span className="font-semibold">{w.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Heat alert if heat wave */}
      {weather === "heat_wave" && (
        <div className="mt-2.5 rounded border border-[#E2503C] bg-[#E2503C]/15 p-2 text-[9px] text-[#FCA5A5]">
          {t("wx.heatAlert")}
        </div>
      )}

      {/* Crop Season (Bahar) */}
      <div className="mt-4 border-t border-[#22402D] pt-3">
        <span className="mono text-[8px] uppercase tracking-[0.2em] text-[#8FA794]">
          {t("wx.seasonTitle")}
        </span>
        <div className="mt-2 flex gap-1">
          {(Object.keys(SEASONS) as SeasonId[]).map((sId) => {
            const s = SEASONS[sId];
            const isSel = s.id === season;
            return (
              <button
                key={sId}
                onClick={() => setSeason(sId)}
                className={`flex-1 rounded border px-1.5 py-1 text-center text-[8px] font-semibold transition-colors ${
                  isSel
                    ? "border-[#F97316] bg-[#1A4A2E] text-[#F97316]"
                    : "border-[#22402D] bg-[#0C1D12] text-[#8FA794] hover:text-[#E7E0CF]"
                }`}
              >
                {t(`season.${sId}`)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- mini weather widget ---------------- */

export function WeatherWidget({ t, location, weather }: { t: T; location: FarmLocation; weather: WeatherId }) {
  return (
    <div className="pointer-events-auto w-[286px] border border-[#22402D] bg-[#0A1B11]/88 backdrop-blur-xl">
      <div className="flex items-center gap-2 border-b border-[#22402D] px-3 py-[8px]">
        <CloudSun size={13} strokeWidth={1.7} className="text-[#F97316]" />
        <span className="mono text-[8px] uppercase tracking-[0.24em] text-[#8FA794]">{t("wx.title")}</span>
        <span className="mono ml-auto text-[11px] font-semibold tracking-[0.1em] text-white">IMD · {t(`loc.district.${location.id}`)}</span>
      </div>
      <div className="grid grid-cols-2 gap-px bg-[#22402D]">
        {[
          [t("wx.current"), t(`wx.summary.${weather}`, { temp: location.temp }), "#E7E0CF"],
          [t("wx.tomorrow"), `${location.temp + 4}°C · ${t("wx.tomorrowVal").split("·")[1] ?? t("wx.tomorrowVal")}`, "#E9B23C"],
          [t("wx.rain"), t("wx.rainVal"), "#7FB6E8"],
          [t("wx.advisory"), t("wx.advisoryText"), "#F97316"],
        ].map(([k, v, c], i) => (
          <div key={k} className={`bg-[#0A1B11] px-3 py-[9px] ${i === 3 ? "col-span-2" : ""}`}>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-white">{k}</div>
            <div className="mt-[4px] text-[14px] font-semibold leading-[1.4] text-white" style={{ color: c as string }}>
              {v}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
