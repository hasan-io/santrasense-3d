import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { OrchardScene } from "./three/OrchardScene";
import {
  LOCATIONS,
  SPRAY_TARGETS,
  getFarmTrees,
  type LocationId,
  type SeasonId,
  type WeatherId,
  type Zone,
} from "./data/farm";
import { translate, type Lang } from "./i18n";
import {
  LeftRail,
  StatusBar,
  TopBar,
  WeatherModal,
  WeatherWidget,
  Mark,
  type Mode,
} from "./ui/Chrome";
import {
  AlertsPanel,
  DashboardPanel,
  FarmerModal,
  IrrigationConfirmModal,
  IrrigationPanel,
  QuickActions,
  ScanConfirmModal,
  ScanOverlay,
  ScheduleFlightPanel,
  SprayModal,
  Toast,
  YieldPanel,
} from "./ui/Panels";
import { ReportPanel } from "./ui/Report";
import { MapPanel } from "./ui/MapPanel";
import { GuidedTour, TourCelebration } from "./ui/GuidedTour";
import {
  playSuccessChime,
  speakText,
  startDrone,
  startRain,
  startWater,
  stopDrone,
  stopRain,
  stopWater,
} from "./audio";
import aerial from "../public/images/orchard-aerial.jpg";

const TOUR_KEY = "santrasense-guided-tour-v2";

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [locationId, setLocationId] = useState<LocationId>("nagpur");
  const [season, setSeason] = useState<SeasonId>("ambia");
  const [weather, setWeather] = useState<WeatherId>("clear");
  const [timeOfDay, setTimeOfDay] = useState(0.38);
  const [dayNightAuto, setDayNightAuto] = useState(true);
  const [weatherModalOpen, setWeatherModalOpen] = useState(false);
  const [farmerModalOpen, setFarmerModalOpen] = useState(false);
  const [scanConfirmOpen, setScanConfirmOpen] = useState(false);
  const [irrigationConfirmZone, setIrrigationConfirmZone] = useState<Zone | null>(null);
  const [voiceSlow, setVoiceSlow] = useState(false);

  const [mode, setMode] = useState<Mode>("dashboard");
  const [scanned, setScanned] = useState(0);
  const [scanTotal, setScanTotal] = useState(48);
  const [scanDone, setScanDone] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [sprayModal, setSprayModal] = useState(false);
  const [selectedTree, setSelectedTree] = useState<string | null>(null);
  const [irrigating, setIrrigating] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ text: string; tone?: string } | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [tourCelebration, setTourCelebration] = useState(false);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<OrchardScene | null>(null);
  const firstRun = useRef(true);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const location = LOCATIONS[locationId];
  const trees = useMemo(() => getFarmTrees(locationId), [locationId]);
  const t = useMemo(() => (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  const tRef = useRef(t);
  tRef.current = t;

  const showToast = useCallback((text: string, tone = "#5FBF74") => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 4600);
  }, []);

  const speak = useCallback((kind: string) => {
    let key = kind === "water" ? "voice.water" : kind === "pest" ? "voice.pest" : kind === "report" ? "report.scoreNote" : "voice.canker";
    if (kind === "canker" && lang === "hi") key = "voice.hi.canker";
    else if (kind === "canker" && lang === "mr") key = "voice.mr.canker";
    else if (kind === "water" && lang === "hi") key = "voice.hi.water";
    else if (kind === "water" && lang === "mr") key = "voice.mr.water";
    speakText(t(key), lang, voiceSlow);
  }, [lang, t, voiceSlow]);

  const completeTour = useCallback((celebrate: boolean) => {
    window.localStorage.setItem(TOUR_KEY, "done");
    setTourStep(null);
    setTourCelebration(celebrate);
  }, []);

  /* ---------- WebGL scene lifecycle ---------- */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new OrchardScene(host, {
      onScanProgress: (n) => setScanned(n),
      onScanDone: () => {
        setScanDone(true);
        setGenerating(true);
        stopDrone();
        playSuccessChime();
        window.setTimeout(() => {
          setGenerating(false);
          setMode("report");
          showToast(tRef.current("scan.doneSub"), "#5FBF74");
        }, 2100);
      },
      onSprayTree: (id) => showToast(tRef.current("spray.spraying", { id }), "#F97316"),
      onSprayDone: () => {
        stopDrone();
        setMode("dashboard");
        playSuccessChime();
        showToast(tRef.current("spray.complete"), "#5FBF74");
      },
      onSelectTree: (id) => {
        setSelectedTree(id);
        setMode("map");
      },
      onTimeChange: (time) => setTimeOfDay(time),
      onIntroDone: () => {
        if (!window.localStorage.getItem(TOUR_KEY)) setTourStep(0);
      },
    }, locationId);
    sceneRef.current = scene;
    scene.start();
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [showToast]);

  /* ---------- initialize splash ---------- */
  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 2400);
    return () => window.clearTimeout(timer);
  }, []);

  /* ---------- sync selected farm, bahar, weather and cycle ---------- */
  useEffect(() => {
    sceneRef.current?.setLocation(locationId);
    const profile = LOCATIONS[locationId];
    setSeason(profile.seasonDefault);
    setWeather(profile.defaultWeather);
  }, [locationId]);

  useEffect(() => sceneRef.current?.setSeason(season), [season]);
  useEffect(() => {
    sceneRef.current?.setWeather(weather);
    if (weather === "monsoon_rain" && !mutedRef.current) startRain();
    else stopRain();
  }, [weather]);
  useEffect(() => sceneRef.current?.setDayNightMode(dayNightAuto), [dayNightAuto]);
  useEffect(() => {
    if (muted) {
      stopDrone();
      stopWater();
      stopRain();
    } else if (weather === "monsoon_rain") startRain();
  }, [muted, weather]);

  /* ---------- camera choreography ---------- */
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (mode === "map") scene.flyTo("topdown", 1.8);
    else if (mode === "spray") scene.flyTo("zoneC", 1.2);
    else if (["irrigation", "dashboard", "report", "schedule", "alerts", "yield"].includes(mode)) scene.flyTo("dashboard", 1.6);
  }, [mode]);

  /* ---------- workflows ---------- */
  const requestScan = () => setScanConfirmOpen(true);

  const launchScan = () => {
    setScanConfirmOpen(false);
    setMode("scanning");
    setScanned(0);
    setScanTotal(location.treeCount);
    setScanDone(false);
    setGenerating(false);
    sceneRef.current?.startScan();
    if (!mutedRef.current) startDrone();
  };

  const openSprayModal = () => {
    setFarmerModalOpen(false);
    setMode("report");
    setSprayModal(true);
  };

  const approveSpray = () => {
    setSprayModal(false);
    setMode("spray");
    window.setTimeout(() => {
      sceneRef.current?.startSpray(SPRAY_TARGETS);
      if (!mutedRef.current) startDrone();
    }, 800);
  };

  const startIrrigation = () => {
    setIrrigationConfirmZone(null);
    setMode("irrigation");
    setIrrigating(true);
    sceneRef.current?.irrigate();
    if (!mutedRef.current) startWater();
    window.setTimeout(() => {
      setIrrigating(false);
      stopWater();
      showToast(tRef.current("irr.done"), "#3E8FD6");
    }, 3200);
  };

  const openIrrigation = () => {
    setMode("irrigation");
    sceneRef.current?.setMoistureOverlay(true);
  };

  const scheduleIrrigation = () => {
    setMode("irrigation");
    showToast(tRef.current("irr.scheduleDone"), "#5FBF74");
  };

  const skipToScheduledFlight = () => {
    sceneRef.current?.setTimeOfDay(0.01);
    sceneRef.current?.setDayNightMode(false);
    setTimeOfDay(0.01);
    setDayNightAuto(false);
    launchScan();
    showToast(tRef.current("sched.cardDetails"), "#5FBF74");
  };

  useEffect(() => {
    sceneRef.current?.setMoistureOverlay(mode === "irrigation");
  }, [mode]);

  const panelVisible = mode !== "scanning" && mode !== "spray";

  return (
    <div className="grain relative h-screen w-screen overflow-hidden bg-[#08150D] text-white">
      {/* 3D orchard twin / guided tour target */}
      <div ref={hostRef} data-tour="farm-scene" className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_35%,transparent_45%,rgba(6,18,11,0.45)_100%)]" />

      <TopBar
        t={t}
        lang={lang}
        setLang={setLang}
        location={location}
        setLocation={setLocationId}
        season={season}
        setSeason={setSeason}
        onOpenWeather={() => setWeatherModalOpen(true)}
        onSpeak={() => speak("canker")}
        voiceSlow={voiceSlow}
        setVoiceSlow={setVoiceSlow}
        timeOfDay={timeOfDay}
      />

      <LeftRail
        t={t}
        mode={mode}
        muted={muted}
        setMuted={setMuted}
        onNav={(nextMode) => {
          if (nextMode === "scanning") requestScan();
          else if (nextMode === "irrigation") openIrrigation();
          else setMode(nextMode);
        }}
        onOpenFarmer={() => setFarmerModalOpen(true)}
      />

      {/* transparent interaction layer for quick actions over the 3D parcel */}
      <div className="pointer-events-none absolute bottom-[64px] left-[206px] z-20 flex items-end gap-3">
        <QuickActions
          t={t}
          onScan={requestScan}
          onSchedule={() => setMode("schedule")}
          onIrrigation={openIrrigation}
          onReports={() => setMode("report")}
        />
        <div className="hidden xl:block"><WeatherWidget t={t} location={location} weather={weather} /></div>
      </div>

      <AnimatePresence>
        {weatherModalOpen && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="absolute right-5 top-[84px] z-40">
            <WeatherModal
              t={t}
              weather={weather}
              setWeather={setWeather}
              timeOfDay={timeOfDay}
              setTimeOfDay={(value) => { setTimeOfDay(value); sceneRef.current?.setTimeOfDay(value); }}
              dayNightAuto={dayNightAuto}
              setDayNightAuto={setDayNightAuto}
              season={season}
              setSeason={setSeason}
              onClose={() => setWeatherModalOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {panelVisible && (
          <motion.aside
            key={mode}
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 60, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-[48px] right-0 top-[76px] z-30 w-[500px] max-w-[50vw] border-l border-[#31583D]"
          >
            {mode === "dashboard" && <DashboardPanel t={t} location={location} trees={trees} onSpray={openSprayModal} onNav={(nextMode) => nextMode === "irrigation" ? openIrrigation() : setMode(nextMode)} />}
            {mode === "schedule" && <ScheduleFlightPanel t={t} onClose={() => setMode("dashboard")} onLaunchScheduled={skipToScheduledFlight} />}
            {mode === "report" && <ReportPanel t={t} location={location} trees={trees} onApproveSpray={openSprayModal} onIrrigate={openIrrigation} onMap={() => setMode("map")} onClose={() => setMode("dashboard")} onSpeak={speak} onShare={() => window.open(`https://wa.me/?text=${encodeURIComponent(t("alerts.urgent.desc"))}`, "_blank", "noopener,noreferrer")} />}
            {mode === "map" && <MapPanel t={t} selected={selectedTree} onSelect={setSelectedTree} onBack={() => setMode("dashboard")} trees={trees} location={location} onSpeak={speak} />}
            {mode === "irrigation" && <IrrigationPanel t={t} irrigating={irrigating} location={location} trees={trees} onIrrigate={(zone) => setIrrigationConfirmZone(zone)} onSchedule={scheduleIrrigation} />}
            {mode === "alerts" && <AlertsPanel t={t} onClose={() => setMode("dashboard")} onApprove={openSprayModal} onScheduleIrrigation={scheduleIrrigation} onViewReport={() => setMode("report")} onSpeak={speak} />}
            {mode === "yield" && <YieldPanel t={t} onClose={() => setMode("dashboard")} trees={trees} location={location} />}
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(mode === "scanning" || generating) && <ScanOverlay key="scan" t={t} n={scanned} total={scanTotal} done={scanDone} generating={generating} />}
      </AnimatePresence>

      <AnimatePresence>
        {scanConfirmOpen && <ScanConfirmModal t={t} location={location} onCancel={() => setScanConfirmOpen(false)} onLaunch={launchScan} />}
      </AnimatePresence>

      <AnimatePresence>
        {irrigationConfirmZone && <IrrigationConfirmModal t={t} zone={irrigationConfirmZone} onCancel={() => setIrrigationConfirmZone(null)} onConfirm={startIrrigation} />}
      </AnimatePresence>

      <AnimatePresence>{sprayModal && <SprayModal t={t} onCancel={() => setSprayModal(false)} onApprove={approveSpray} />}</AnimatePresence>

      <AnimatePresence>
        {farmerModalOpen && <FarmerModal t={t} lang={lang} setLang={setLang} location={location} onClose={() => setFarmerModalOpen(false)} onApproveSpray={openSprayModal} onIrrigate={() => { setFarmerModalOpen(false); setIrrigationConfirmZone("B"); }} onSaved={() => showToast(tRef.current("farmer.saved"), "#5FBF74")} />}
      </AnimatePresence>

      <AnimatePresence>{toast && <Toast key={toast.text} text={toast.text} tone={toast.tone} />}</AnimatePresence>
      <StatusBar t={t} mode={mode} location={location} />

      {/* first-visit guided tour with persistent completion */}
      <AnimatePresence>{tourStep !== null && <GuidedTour t={t} step={tourStep} onSkip={() => completeTour(false)} onNext={() => tourStep >= 7 ? completeTour(true) : setTourStep(tourStep + 1)} />}</AnimatePresence>
      <AnimatePresence>{tourCelebration && <TourCelebration t={t} onClose={() => setTourCelebration(false)} onScan={() => { setTourCelebration(false); requestScan(); }} />}</AnimatePresence>

      {/* brand-first loading splash */}
      <AnimatePresence>
        {loading && (
          <motion.div initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.85 }} className="absolute inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-[#0B1F14]">
            <img src={aerial} alt="" className="absolute inset-0 h-full w-full object-cover opacity-[0.42]" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0B1F14]/85 via-[#0B1F14]/55 to-[#0B1F14]" />
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }} className="relative flex flex-col items-center">
              <Mark size={66} />
              <h1 className="font-display mt-6 text-[62px] leading-[0.9] tracking-[-0.02em] text-[#F7F1E4]">Santra<span className="italic text-[#F97316]">Sense</span></h1>
              <div className="mono mt-5 text-[12px] font-semibold uppercase tracking-[0.32em] text-white">{t("app.tagline")}</div>
              <div className="mt-9 h-[2px] w-[240px] overflow-hidden bg-[#2A4433]"><motion.div initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 2.1 }} className="h-full bg-[#F97316]" /></div>
              <div className="mono mt-4 text-[12px] font-semibold uppercase tracking-[0.2em] text-white">{t("app.enter")}…</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}