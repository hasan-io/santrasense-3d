import { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, MapPin, Minus, Plus, Volume2 } from "lucide-react";
import { STATE_COLOR, ZONE_COLOR, type FarmLocation, type TreeSpec, type Zone } from "../data/farm";

type T = (k: string, vars?: Record<string, string | number>) => string;
const W = 760;
const H = 570;

function statusKey(tree: TreeSpec) {
  return tree.state === "healthy" ? "healthy" : tree.state === "stress" ? "stress" : "disease";
}

function treeLabel(tree: TreeSpec) {
  return tree.id.replace("-0", "");
}

function baseGps(location: FarmLocation) {
  const matches = location.coords.match(/([\d.]+)°N,\s*([\d.]+)°E/);
  return matches ? { lat: Number(matches[1]), lon: Number(matches[2]) } : { lat: 21.1458, lon: 79.0882 };
}

function treeGps(tree: TreeSpec, location: FarmLocation) {
  const base = baseGps(location);
  return {
    lat: (base.lat + (tree.row - (location.rows - 1) / 2) * 0.00013).toFixed(5),
    lon: (base.lon + (tree.col - (location.columns - 1) / 2) * 0.00014).toFixed(5),
  };
}

export function MapPanel({
  t,
  selected,
  onSelect,
  onBack,
  trees,
  location,
  onSpeak,
}: {
  t: T;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onBack: () => void;
  trees: TreeSpec[];
  location: FarmLocation;
  onSpeak: (key: string) => void;
}) {
  const [hover, setHover] = useState<TreeSpec | null>(null);
  const [zoom, setZoom] = useState(1);
  const tree = trees.find((item) => item.id === selected) ?? null;
  const dx = (W - 128) / location.columns;
  const dy = (H - 130) / location.rows;
  const point = (item: TreeSpec) => ({ x: 64 + (item.col + 0.5) * dx, y: 64 + (item.row + 0.5) * dy });
  const zones = (["A", "B", "C", "D"] as Zone[]).map((zone) => {
    const cells = trees.filter((item) => item.zone === zone);
    const points = cells.map(point);
    return {
      zone,
      cells,
      x: Math.min(...points.map((p) => p.x)) - dx * 0.38,
      y: Math.min(...points.map((p) => p.y)) - dy * 0.38,
      width: Math.max(dx * 0.8, Math.max(...points.map((p) => p.x)) - Math.min(...points.map((p) => p.x)) + dx * 0.76),
      height: Math.max(dy * 0.8, Math.max(...points.map((p) => p.y)) - Math.min(...points.map((p) => p.y)) + dy * 0.76),
    };
  });

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[rgba(0,0,0,.73)] text-white backdrop-blur-xl">
      <div className="flex items-center gap-3 border-b border-[#31583D] px-5 py-4">
        <div>
          <h2 className="text-[28px] font-bold leading-none text-white">{t("map.title")}</h2>
          <p className="mt-1.5 text-[13px] font-semibold text-white">{t(`loc.name.${location.id}`)} · {trees.length} {t("scan.trees")}</p>
        </div>
        <button onClick={onBack} className="ml-auto border border-[#31583D] px-3 py-2 text-[12px] font-semibold text-white hover:border-[#F97316]">{t("common.back")}</button>
      </div>

      <div className="px-3 pt-3">
        <div className="relative border border-[#31583D] bg-[#0d2014] p-2">
          <div className="absolute right-3 top-3 z-10 flex gap-1.5">
            <button onClick={() => setZoom((v) => Math.min(1.65, v + 0.15))} title={t("map.zoomIn")} className="flex h-9 w-9 items-center justify-center border border-[#608169] bg-[#07130C]/90 text-white hover:border-[#F97316]"><Plus size={18} /></button>
            <button onClick={() => setZoom((v) => Math.max(0.75, v - 0.15))} title={t("map.zoomOut")} className="flex h-9 w-9 items-center justify-center border border-[#608169] bg-[#07130C]/90 text-white hover:border-[#F97316]"><Minus size={18} /></button>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t("map.title")}>
            <defs>
              <pattern id="orchard-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#24452F" strokeWidth="1" /></pattern>
              <filter id="treeGlow"><feGaussianBlur stdDeviation="4" /></filter>
            </defs>
            <rect x="24" y="24" width={W - 48} height={H - 48} fill="#14291A" stroke="#55705A" strokeWidth="2" />
            <rect x="24" y="24" width={W - 48} height={H - 48} fill="url(#orchard-grid)" />
            <g transform={`translate(${W / 2} ${H / 2}) scale(${zoom}) translate(${-W / 2} ${-H / 2})`}>
              {zones.map(({ zone, x, y, width, height }) => (
                <g key={zone}>
                  <rect x={x} y={y} width={width} height={height} fill={ZONE_COLOR[zone]} fillOpacity=".05" stroke={ZONE_COLOR[zone]} strokeWidth="2.5" strokeDasharray="9 5" />
                  <rect x={x + 4} y={y + 4} width="104" height="24" fill="#07130C" fillOpacity=".88" />
                  <text x={x + 10} y={y + 21} fill="#FFFFFF" fontSize="15" fontWeight="700" fontFamily="'IBM Plex Mono',monospace">{t("map.zone")} {zone}</text>
                </g>
              ))}

              {trees.map((item) => {
                const p = point(item);
                const color = STATE_COLOR[item.state];
                const isSelected = item.id === selected;
                return (
                  <g key={item.id} role="button" tabIndex={0} aria-label={`${t("map.tree")} ${treeLabel(item)} · ${t(`map.status.${statusKey(item)}`)}`} onMouseEnter={() => setHover(item)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(item)} onBlur={() => setHover(null)} onClick={() => onSelect(item.id)} onKeyDown={(event) => event.key === "Enter" && onSelect(item.id)} style={{ cursor: "pointer" }}>
                    {(item.state !== "healthy" || isSelected) && <circle cx={p.x} cy={p.y} r={20} fill={color} opacity=".32" filter="url(#treeGlow)" className={item.state === "healthy" ? "" : "map-pulse"} />}
                    <path d={`M${p.x} ${p.y + 10}v9m-5 0h10`} stroke="#7F5B3A" strokeWidth="3" strokeLinecap="round" />
                    <circle cx={p.x - 5} cy={p.y - 1} r="7" fill={color} stroke="#EAF4E7" strokeWidth="1.2" />
                    <circle cx={p.x + 5} cy={p.y - 3} r="7.5" fill={color} stroke="#EAF4E7" strokeWidth="1.2" />
                    <circle cx={p.x} cy={p.y - 9} r="7.5" fill={color} stroke="#EAF4E7" strokeWidth="1.2" />
                    {item.state === "disease" && <path d={`M${p.x - 3} ${p.y - 12}l6 6m0-6l-6 6`} stroke="#451610" strokeWidth="2" />}
                    {item.pest && <text x={p.x + 14} y={p.y - 11} fontSize="13" textAnchor="middle">{item.pest === "leaf_miner" ? "🐛" : "🦟"}</text>}
                    <title>{t("map.tree")} {treeLabel(item)} · {t(`map.status.${statusKey(item)}`)} · {t("map.lastScanned")}: {t("map.today")}</title>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* rich hover tooltip */}
          {hover && (() => {
            const p = point(hover);
            const left = Math.min(73, Math.max(22, (p.x / W) * 100));
            const top = Math.min(76, Math.max(23, (p.y / H) * 100));
            return (
              <div className="pointer-events-none absolute z-20 min-w-[210px] border border-[#65836A] bg-[#06120A]/95 px-3 py-2.5 shadow-2xl" style={{ left: `${left}%`, top: `${top}%` }}>
                <div className="text-[14px] font-bold text-white">{t("map.tree")} {treeLabel(hover)} · {t("map.zone")} {hover.zone}</div>
                <div className="mt-1 text-[13px] font-semibold" style={{ color: STATE_COLOR[hover.state] }}>{t(`map.status.${statusKey(hover)}`)}</div>
                <div className="mt-1 text-[12px] font-medium text-white">{t("map.lastScanned")}: {t("map.today")}</div>
                {hover.state === "disease" && <div className="text-[12px] font-bold text-[#FF8878]">{t("report.d1")} · {hover.confidence}%</div>}
              </div>
            );
          })()}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#31583D] py-3">
          <span className="text-[13px] font-bold text-white">{t("map.legend")}:</span>
          {(["healthy", "stress", "disease"] as const).map((state) => (
            <span key={state} className="flex items-center gap-2 text-[12px] font-semibold text-white"><i className="h-3.5 w-3.5 rounded-full" style={{ background: STATE_COLOR[state] }} />{t(`map.status.${state}`)}</span>
          ))}
        </div>
      </div>

      <div className="px-5 py-4">
        {!tree ? (
          <div className="flex items-center gap-3 py-4 text-white"><MapPin size={22} className="text-[#F97316]" /><span className="text-[15px] font-semibold">{t("map.selectHint")}</span></div>
        ) : (() => {
          const gps = treeGps(tree, location);
          const actionKey = tree.state === "healthy" ? "map.action.healthy" : tree.state === "stress" ? "map.action.stress" : "map.action.disease";
          return (
            <motion.div key={tree.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[12px] font-bold uppercase tracking-[0.16em] text-white">{t("map.zone")} {tree.zone} · {t("map.tree")}</div>
                  <div className="text-[30px] font-bold leading-tight text-white">{treeLabel(tree)}</div>
                </div>
                <span className="border px-3 py-1.5 text-[13px] font-bold text-white" style={{ borderColor: STATE_COLOR[tree.state], background: `${STATE_COLOR[tree.state]}22` }}>{t(`map.status.${statusKey(tree)}`)}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="bg-[#102719] p-3"><div className="text-[11px] font-bold uppercase text-white">{t("map.gps")}</div><div className="mt-1 text-[13px] font-semibold text-white">{gps.lat}°N</div><div className="text-[13px] font-semibold text-white">{gps.lon}°E</div></div>
                <div className="bg-[#102719] p-3"><div className="text-[11px] font-bold uppercase text-white">{t("map.confidence")}</div><div className="mt-1 text-[22px] font-bold text-white">{tree.confidence}%</div>{tree.state === "disease" && <div className="text-[12px] font-semibold text-[#FCA599]">{t("report.d1")}</div>}</div>
              </div>
              <div className="mt-3 flex items-center justify-between"><h3 className="text-[16px] font-bold text-white">{t("map.history")}</h3><span className="text-[12px] font-semibold text-white">{t("map.today")}</span></div>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {tree.history.map((value, i) => <div key={i} className="bg-[#102719] p-2 text-center"><div className="text-[12px] font-bold text-white">{value}/100</div><div className="mt-1 h-2 bg-[#263D2B]"><div className="h-full" style={{ width: `${value}%`, background: i === 3 ? STATE_COLOR[tree.state] : "#438754" }} /></div><div className="mt-1 text-[10px] font-semibold text-white">{["DEC", "JAN", "FEB", "NOW"][i]}</div></div>)}
              </div>
              <div className="mt-3 flex items-center gap-2 border-l-2 border-[#F97316] bg-[#102719] p-3 text-[14px] font-semibold leading-snug text-white"><AlertTriangle size={17} className="shrink-0 text-[#F97316]" />{t(actionKey)}</div>
              <button onClick={() => onSpeak(tree.state === "disease" ? "canker" : "water")} className="mt-2 flex items-center gap-2 text-[13px] font-bold text-white hover:text-[#F97316]"><Volume2 size={16} />{t("voice.read")}</button>
            </motion.div>
          );
        })()}
      </div>
    </div>
  );
}