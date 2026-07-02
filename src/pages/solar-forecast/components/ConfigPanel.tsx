import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { fuzzyFilter, getFuzzySuggestion } from "@/lib/fuzzySearch";
import type { SolarPanelProduct, MpptProduct, BatteryProduct, WiringConfig, WiringMode } from "@/lib/solarEngine";
import type { OffGridSystem } from "@/lib/systemData";

interface ForecastConfig {
  lat: number;
  lng: number;
  locationName: string;
  panelSource: "database" | "custom";
  selectedPanelId: string | null;
  customPanel: {
    wattPeak: number;
    voc: number;
    vmp: number;
    isc: number;
    efficiency: number;
    tempCoeff: number;
  };
  panelQty: number;
  wiringMode: WiringMode;
  wiringConfig: WiringConfig;
  systemVoltage: 12 | 24;
  batterySource: "database" | "custom";
  selectedBatteryId: string | null;
  customBattery: { capacityAh: number; voltage: number; chemistry: string };
  batteryAh: number;
  batteryQty: number;
  batteryChemistry: string;
  mpptSource: "database" | "custom";
  selectedMpptId: string | null;
  customMppt: { maxPvVoltage: number; maxChargeCurrent: number };
  tilt: number;
  azimuth: number;
  mountType: string;
  shadeRisk: string;
  soilingProfile: string;
  surfaceType: string;
  wiringLossPercent: number;
  mismatchLossPercent: number;
  degradationPercent: number;
  vocTempCoeff: number;
  mpptEfficiency: number;
}

interface ConfigPanelProps {
  config: ForecastConfig;
  setConfig: React.Dispatch<React.SetStateAction<ForecastConfig>>;
  panels: SolarPanelProduct[];
  mppts: MpptProduct[];
  batteries: BatteryProduct[];
  systems: OffGridSystem[];
  selectedSystemId: string | null;
  onSelectSystem: (id: string | null) => void;
  hasRig: boolean;
}

// ── Theme tokens using site CSS vars ────────────────────────────────────────

const MOUNT_OPTS = [
  { value: "roof_fixed", label: "Fixed roof" },
  { value: "roof_tilting", label: "Tilting roof" },
  { value: "portable", label: "Portable" },
  { value: "flexible", label: "Flexible bonded" },
  { value: "ground_deploy", label: "Ground deploy" },
];

const SHADE_OPTS = [
  { value: "low", label: "Mostly open" },
  { value: "medium", label: "Some shade" },
  { value: "high", label: "Heavy shade" },
  { value: "very-high", label: "Very heavy shade" },
];

const SOIL_OPTS = [
  { value: "clean", label: "Clean / washed" },
  { value: "average", label: "Average dust" },
  { value: "dusty-red", label: "Red dirt" },
  { value: "coastal", label: "Coastal salt" },
];

const SURFACE_OPTS = [
  { value: "grass", label: "Grass / vegetation" },
  { value: "sand", label: "Sand / beach" },
  { value: "snow", label: "Snow / ice" },
  { value: "concrete", label: "Concrete / hardstand" },
  { value: "water", label: "Water / lake" },
  { value: "red_dirt", label: "Red dirt" },
  { value: "asphalt", label: "Asphalt / road" },
];

const CHEM_OPTS = [
  { value: "lifepo4", label: "LiFePO₄" },
  { value: "agm", label: "AGM" },
  { value: "gel", label: "Gel" },
  { value: "lead-acid", label: "Flooded lead-acid" },
];

function SectionTitle({ icon, label }: { icon: string; label: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-accent-10, rgba(245,158,11,0.10))" }}>
        <i className={`${icon} text-xs`} style={{ color: "var(--color-build, #c8860a)" }} />
      </div>
      <span className="text-xs font-black uppercase tracking-wider" style={{ color: "var(--color-ink)" }}>{label}</span>
    </div>
  );
}

function InputWrap({ label, children, tooltip }: { label: string; children: React.ReactNode; tooltip?: string }) {
  return (
    <div>
      <div className="flex items-center gap-1 mb-1">
        <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{label}</label>
        {tooltip && (
          <div className="group relative">
            <i className="ri-information-line text-xs cursor-help" style={{ color: "var(--color-ink-faint)" }} />
            <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-56 px-3 py-2 rounded-lg text-[10px] z-50"
              style={{ background: "var(--color-ink)", color: "#fff" }}>
              {tooltip}
              <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 rotate-45" style={{ background: "var(--color-ink)" }} />
            </div>
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

function booleanPanelFilter(query: string, panels: SolarPanelProduct[]): SolarPanelProduct[] {
  const raw = query.toLowerCase().trim();
  if (!raw) return panels;
  const tokens = raw.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return panels;
  return panels.filter((p) => {
    const fields = [p.brand.toLowerCase(), p.modelName.toLowerCase(), String(p.wattPeakWp), (p.panelType || "").toLowerCase()];
    return tokens.every((token) => fields.some((f) => f.includes(token)));
  });
}

function fuzzyPanelFilter(query: string, panels: SolarPanelProduct[]): SolarPanelProduct[] {
  return fuzzyFilter(query, panels, (p) => [p.brand, p.modelName, String(p.wattPeakWp), p.panelType || ""], 0.35);
}

function booleanMpptFilter(query: string, mppts: MpptProduct[]): MpptProduct[] {
  const raw = query.toLowerCase().trim();
  if (!raw) return mppts;
  const tokens = raw.split(/\s+/).filter((t) => t.length >= 2);
  return mppts.filter((m) => {
    const fields = [m.brand.toLowerCase(), m.modelName.toLowerCase(), String(m.maxPvVoltageV ?? ""), String(m.mpptChargeCurrentA ?? "")];
    return tokens.every((token) => fields.some((f) => f.includes(token)));
  });
}

function fuzzyMpptFilter(query: string, mppts: MpptProduct[]): MpptProduct[] {
  return fuzzyFilter(query, mppts, (m) => [m.brand, m.modelName, String(m.maxPvVoltageV ?? ""), String(m.mpptChargeCurrentA ?? "")], 0.35);
}

function booleanBatteryFilter(query: string, batteries: BatteryProduct[]): BatteryProduct[] {
  const raw = query.toLowerCase().trim();
  if (!raw) return batteries;
  const tokens = raw.split(/\s+/).filter((t) => t.length >= 2);
  return batteries.filter((b) => {
    const fields = [b.brand.toLowerCase(), b.modelName.toLowerCase(), String(b.capacityAh), (b.chemistry || "").toLowerCase()];
    return tokens.every((token) => fields.some((f) => f.includes(token)));
  });
}

function fuzzyBatteryFilter(query: string, batteries: BatteryProduct[]): BatteryProduct[] {
  return fuzzyFilter(query, batteries, (b) => [b.brand, b.modelName, String(b.capacityAh), b.chemistry || ""], 0.35);
}

/** Controlled number input that allows clearing (backspace to empty) */
function NumberInput({
  value,
  onChange,
  step = 1,
  className = "",
  min,
  max,
}: {
  value: number;
  onChange: (val: number) => void;
  step?: number;
  className?: string;
  min?: number;
  max?: number;
}) {
  const [raw, setRaw] = useState<string>(value === 0 ? "" : String(value));

  useEffect(() => {
    if (document.activeElement !== document.querySelector("[data-num-active]")) {
      setRaw(value === 0 ? "" : String(value));
    }
  }, [value]);

  return (
    <input
      type="number"
      step={step}
      min={min}
      max={max}
      value={raw}
      onChange={(e) => {
        setRaw(e.target.value);
        const n = parseFloat(e.target.value);
        onChange(isNaN(n) ? 0 : n);
      }}
      onBlur={() => {
        if (raw === "" || raw === "-") {
          setRaw("");
          onChange(0);
        }
      }}
      onFocus={(e) => e.currentTarget.setAttribute("data-num-active", "1")}
      className={`w-full text-sm px-3 py-2 rounded-lg border outline-none ${className}`}
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
    />
  );
}

function Stepper({
  value,
  onChange,
  min = 1,
  max = 20,
  label,
}: {
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  label?: string;
}) {
  const inputStyle = { background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" } as React.CSSProperties;
  return (
    <div>
      {label && <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>{label}</label>}
      <div className="flex items-center gap-2">
        <button
          onClick={() => onChange(Math.max(min, value - 1))}
          className="w-8 h-8 flex items-center justify-center rounded-lg border cursor-pointer"
          style={inputStyle}
        >
          <i className="ri-subtract-line text-xs" />
        </button>
        <span className="text-sm font-bold w-8 text-center" style={{ color: "var(--color-ink)" }}>{value}</span>
        <button
          onClick={() => onChange(Math.min(max, value + 1))}
          className="w-8 h-8 flex items-center justify-center rounded-lg border cursor-pointer"
          style={inputStyle}
        >
          <i className="ri-add-line text-xs" />
        </button>
      </div>
    </div>
  );
}

export default function ConfigPanel({
  config,
  setConfig,
  panels,
  mppts,
  batteries,
  systems,
  selectedSystemId,
  onSelectSystem,
  hasRig,
}: ConfigPanelProps) {
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ name: string; lat: number; lon: number; country: string }>>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showCustomPanel, setShowCustomPanel] = useState(config.panelSource === "custom");
  const [showCustomMppt, setShowCustomMppt] = useState(config.mpptSource === "custom");
  const [showCustomBattery, setShowCustomBattery] = useState(config.batterySource === "custom");
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Panel search
  const [panelQuery, setPanelQuery] = useState("");
  const [panelFocused, setPanelFocused] = useState(false);
  const [panelSearchDebounce, setPanelSearchDebounce] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const panelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // MPPT search
  const [mpptQuery, setMpptQuery] = useState("");
  const [mpptFocused, setMpptFocused] = useState(false);
  const [mpptSearchDebounce, setMpptSearchDebounce] = useState("");
  const mpptRef = useRef<HTMLDivElement>(null);
  const mpptTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Battery search
  const [batteryQuery, setBatteryQuery] = useState("");
  const [batteryFocused, setBatteryFocused] = useState(false);
  const [batterySearchDebounce, setBatterySearchDebounce] = useState("");
  const batteryRef = useRef<HTMLDivElement>(null);
  const batteryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) { setSearchResults([]); setSearchFocused(false); }
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setPanelFocused(false);
      if (mpptRef.current && !mpptRef.current.contains(e.target as Node)) setMpptFocused(false);
      if (batteryRef.current && !batteryRef.current.contains(e.target as Node)) setBatteryFocused(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (!searchQuery.trim() || searchQuery.length < 2) { setSearchResults([]); return; }
    setSearchLoading(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchQuery)}&count=8&language=en&format=json`;
        const res = await fetch(url);
        const data = await res.json();
        const results = (data.results || []).map((r: Record<string, unknown>) => ({
          name: `${r.name}${r.admin1 ? `, ${r.admin1}` : ""}${r.country ? `, ${r.country}` : ""}`,
          lat: r.latitude as number,
          lon: r.longitude as number,
          country: (r.country as string) || "",
        }));
        setSearchResults(results);
      } catch { setSearchResults([]); }
      setSearchLoading(false);
    }, 250);
    return () => { if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current); };
  }, [searchQuery]);

  useEffect(() => {
    if (panelTimeoutRef.current) clearTimeout(panelTimeoutRef.current);
    panelTimeoutRef.current = setTimeout(() => setPanelSearchDebounce(panelQuery), 150);
    return () => { if (panelTimeoutRef.current) clearTimeout(panelTimeoutRef.current); };
  }, [panelQuery]);

  useEffect(() => {
    if (mpptTimeoutRef.current) clearTimeout(mpptTimeoutRef.current);
    mpptTimeoutRef.current = setTimeout(() => setMpptSearchDebounce(mpptQuery), 150);
    return () => { if (mpptTimeoutRef.current) clearTimeout(mpptTimeoutRef.current); };
  }, [mpptQuery]);

  useEffect(() => {
    if (batteryTimeoutRef.current) clearTimeout(batteryTimeoutRef.current);
    batteryTimeoutRef.current = setTimeout(() => setBatterySearchDebounce(batteryQuery), 150);
    return () => { if (batteryTimeoutRef.current) clearTimeout(batteryTimeoutRef.current); };
  }, [batteryQuery]);

  const filteredPanels = useMemo(() => {
    if (!panelSearchDebounce.trim()) return panels.slice(0, 50);
    const exact = booleanPanelFilter(panelSearchDebounce, panels);
    return (exact.length > 0 ? exact : fuzzyPanelFilter(panelSearchDebounce, panels)).slice(0, 50);
  }, [panelSearchDebounce, panels]);

  const panelDidYouMean = useMemo(() => {
    if (!panelSearchDebounce.trim() || filteredPanels.length > 0) return null;
    return getFuzzySuggestion(panelSearchDebounce, panels.map((p) => `${p.brand} ${p.modelName}`), 0.4);
  }, [panelSearchDebounce, filteredPanels.length, panels]);

  const filteredMppts = useMemo(() => {
    if (!mpptSearchDebounce.trim()) return mppts.slice(0, 50);
    const exact = booleanMpptFilter(mpptSearchDebounce, mppts);
    return (exact.length > 0 ? exact : fuzzyMpptFilter(mpptSearchDebounce, mppts)).slice(0, 50);
  }, [mpptSearchDebounce, mppts]);

  const mpptDidYouMean = useMemo(() => {
    if (!mpptSearchDebounce.trim() || filteredMppts.length > 0) return null;
    return getFuzzySuggestion(mpptSearchDebounce, mppts.map((m) => `${m.brand} ${m.modelName}`), 0.4);
  }, [mpptSearchDebounce, filteredMppts.length, mppts]);

  const filteredBatteries = useMemo(() => {
    if (!batterySearchDebounce.trim()) return batteries.slice(0, 50);
    const exact = booleanBatteryFilter(batterySearchDebounce, batteries);
    return (exact.length > 0 ? exact : fuzzyBatteryFilter(batterySearchDebounce, batteries)).slice(0, 50);
  }, [batterySearchDebounce, batteries]);

  const batteryDidYouMean = useMemo(() => {
    if (!batterySearchDebounce.trim() || filteredBatteries.length > 0) return null;
    return getFuzzySuggestion(batterySearchDebounce, batteries.map((b) => `${b.brand} ${b.modelName}`), 0.4);
  }, [batterySearchDebounce, filteredBatteries.length, batteries]);

  const handleDetectLocation = useCallback(() => {
    if (!navigator.geolocation) { setGeoError("Geolocation not supported"); return; }
    setGeoLoading(true); setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setConfig((c) => ({ ...c, lat: Math.round(pos.coords.latitude * 100) / 100, lng: Math.round(pos.coords.longitude * 100) / 100, locationName: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}` }));
        setGeoLoading(false);
      },
      (err) => { setGeoError(err.message); setGeoLoading(false); },
    );
  }, [setConfig]);

  const handleSelectSearchResult = useCallback((result: { name: string; lat: number; lon: number }) => {
    setConfig((c) => ({ ...c, lat: Math.round(result.lat * 100) / 100, lng: Math.round(result.lon * 100) / 100, locationName: result.name }));
    setSearchResults([]); setSearchQuery(""); setSearchFocused(false);
  }, [setConfig]);

  const selectedPanel = panels.find((p) => p.id === config.selectedPanelId);
  const selectedMppt = mppts.find((m) => m.id === config.selectedMpptId);
  const selectedBattery = batteries.find((b) => b.id === config.selectedBatteryId);
  const isNorthernHemisphere = config.lat >= 0;
  const optimalAzimuth = isNorthernHemisphere ? 180 : 0;

  const handleSeriesChange = (val: number) => {
    const series = Math.max(1, Math.min(20, val));
    const strings = Math.max(1, config.wiringConfig.stringsInParallel);
    const newQty = series * strings;
    const mode: WiringMode = series === 1 ? "parallel" : strings === 1 ? "series" : "series_parallel";
    setConfig((c) => ({ ...c, panelQty: newQty, wiringMode: mode, wiringConfig: { mode, seriesPerString: series, stringsInParallel: strings } }));
  };

  const handleParallelChange = (val: number) => {
    const strings = Math.max(1, Math.min(20, val));
    const series = Math.max(1, config.wiringConfig.seriesPerString);
    const newQty = series * strings;
    const mode: WiringMode = series === 1 ? "parallel" : strings === 1 ? "series" : "series_parallel";
    setConfig((c) => ({ ...c, panelQty: newQty, wiringMode: mode, wiringConfig: { mode, seriesPerString: series, stringsInParallel: strings } }));
  };

  const handleQtyChange = (delta: number) => {
    setConfig((c) => {
      const strings = Math.max(1, Math.min(10, c.wiringConfig.stringsInParallel + delta));
      const series = c.wiringConfig.seriesPerString;
      const newQty = series * strings;
      const mode: WiringMode = series === 1 ? "parallel" : strings === 1 ? "series" : "series_parallel";
      return { ...c, panelQty: newQty, wiringMode: mode, wiringConfig: { mode, seriesPerString: series, stringsInParallel: strings } };
    });
  };

  const handleSelectPanel = useCallback((panel: SolarPanelProduct) => {
    setConfig((c) => ({
      ...c,
      selectedPanelId: panel.id,
      panelSource: "database",
      vocTempCoeff: panel.vocTempCoefficient ?? -0.003,
    }));
    setPanelQuery(""); setPanelFocused(false);
  }, [setConfig]);

  const handleClearPanel = useCallback(() => {
    setConfig((c) => ({ ...c, selectedPanelId: null }));
    setPanelQuery("");
  }, [setConfig]);

  const handleSelectMppt = useCallback((mppt: MpptProduct) => {
    setConfig((c) => ({
      ...c,
      selectedMpptId: mppt.id,
      mpptSource: "database",
      mpptEfficiency: mppt.efficiencyPercent ?? 97,
    }));
    setMpptQuery(""); setMpptFocused(false);
  }, [setConfig]);

  const handleClearMppt = useCallback(() => {
    setConfig((c) => ({ ...c, selectedMpptId: null }));
    setMpptQuery("");
  }, [setConfig]);

  const handleSelectBattery = useCallback((battery: BatteryProduct) => {
    setConfig((c) => ({
      ...c,
      selectedBatteryId: battery.id,
      batterySource: "database",
      batteryAh: battery.capacityAh,
      batteryChemistry: battery.chemistry,
      systemVoltage: (battery.voltage === 24 ? 24 : 12) as 12 | 24,
    }));
    setBatteryQuery(""); setBatteryFocused(false);
  }, [setConfig]);

  const handleClearBattery = useCallback(() => {
    setConfig((c) => ({ ...c, selectedBatteryId: null, batterySource: "custom" }));
    setBatteryQuery("");
  }, [setConfig]);

  const stringVoc = selectedPanel ? ((selectedPanel.vocV || selectedPanel.wattPeakWp / 10) * config.wiringConfig.seriesPerString).toFixed(1) : (config.customPanel.voc * config.wiringConfig.seriesPerString).toFixed(1);
  const totalIsc = selectedPanel ? ((selectedPanel.iscA || selectedPanel.wattPeakWp / 20) * config.wiringConfig.stringsInParallel).toFixed(1) : (config.customPanel.isc * config.wiringConfig.stringsInParallel).toFixed(1);

  const inputStyle = { background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" } as React.CSSProperties;
  const cardStyle = { background: "var(--color-card)", borderColor: "var(--color-surface-border)" } as React.CSSProperties;
  const accentColor = "var(--color-build, #c8860a)";
  const accentBg = "var(--color-build-20, rgba(200,134,10,0.15))";
  const inkColor = "var(--color-ink)";
  const mutedColor = "var(--color-ink-muted)";
  const faintColor = "var(--color-ink-faint)";

  function pillBtn(active: boolean) {
    return {
      background: active ? accentColor : "var(--color-card)",
      borderColor: active ? accentColor : "var(--color-surface-border)",
      color: active ? "#fff" : inkColor,
    } as React.CSSProperties;
  }

  // Mount thermal helper text
  const mountThermalNote = useMemo(() => {
    switch (config.mountType) {
      case "roof_fixed": return "Fixed roof runs hottest — panels bonded to metal with no airflow underneath.";
      case "roof_tilting": return "Tilting roof allows some airflow when raised.";
      case "portable": return "Portable panels get good airflow all around.";
      case "flexible": return "Flexible panels bond directly to roof — worst cooling, highest temps.";
      case "ground_deploy": return "Ground deploy gets the best natural cooling.";
      default: return "";
    }
  }, [config.mountType]);

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black" style={{ color: inkColor }}>Solar Forecast</h2>
        {hasRig && (
          <select
            value={selectedSystemId ?? ""}
            onChange={(e) => onSelectSystem(e.target.value || null)}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer outline-none"
            style={inputStyle}
          >
            <option value="">No rig selected</option>
            {systems.map((s) => (<option key={s.id} value={s.id}>{s.name || "Unnamed rig"}</option>))}
          </select>
        )}
      </div>

      {/* ── Location ── */}
      <div className="rounded-xl border p-4" style={cardStyle}>
        <SectionTitle icon="ri-map-pin-line" label="Location" />
        <div className="relative mb-2" ref={searchRef}>
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: faintColor }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              placeholder="Search city, town, or campsite..."
              className="w-full text-sm pl-8 pr-10 py-2.5 rounded-lg border outline-none"
              style={inputStyle}
            />
            {searchLoading && (<div className="absolute right-3 top-1/2 -translate-y-1/2"><div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: `${accentColor} transparent transparent transparent` }} /></div>)}
            {searchQuery && !searchLoading && (
              <button onClick={() => { setSearchQuery(""); setSearchResults([]); }} className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-surface-muted)" }}>
                <i className="ri-close-line text-xs" style={{ color: mutedColor }} />
              </button>
            )}
          </div>
          {searchFocused && (searchResults.length > 0 || (searchQuery.length >= 2 && !searchLoading)) && (
            <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border z-30 overflow-hidden max-h-64 overflow-y-auto" style={cardStyle}>
              {searchResults.length === 0 && searchQuery.length >= 2 && !searchLoading && (<div className="px-3 py-2.5 text-xs" style={{ color: faintColor }}>No locations found. Try a larger city name.</div>)}
              {searchResults.map((r, i) => (
                <button key={i} onClick={() => handleSelectSearchResult(r)} className="w-full text-left px-3 py-2.5 text-sm cursor-pointer border-b last:border-b-0 flex items-center gap-2 hover:bg-[var(--color-surface-subtle)]" style={{ borderColor: "var(--color-surface-border)", color: inkColor }}>
                  <i className="ri-map-pin-line text-xs flex-shrink-0" style={{ color: faintColor }} />
                  <div className="min-w-0">
                    <span className="font-semibold block truncate">{r.name}</span>
                    <span className="text-[10px]" style={{ color: faintColor }}>{r.lat.toFixed(2)}°, {r.lon.toFixed(2)}°</span>
                  </div>
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2 mt-2">
            <button onClick={handleDetectLocation} disabled={geoLoading} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap" style={{ background: accentColor, color: "#fff" }}>
              {geoLoading ? <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <i className="ri-crosshair-line" />}
              Use my location
            </button>
          </div>
        </div>
        {geoError && <p className="text-xs mb-2" style={{ color: "var(--color-danger)" }}>{geoError}</p>}
        {config.locationName && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
            <i className="ri-map-pin-2-line text-xs" style={{ color: faintColor }} />
            <span className="text-sm font-semibold truncate" style={{ color: inkColor }}>{config.locationName}</span>
            <span className="text-xs ml-auto flex-shrink-0" style={{ color: faintColor }}>{config.lat.toFixed(2)}°, {config.lng.toFixed(2)}°</span>
          </div>
        )}
      </div>

      {/* ── Solar Panel ── */}
      <div className="rounded-xl border p-4" style={cardStyle}>
        <SectionTitle icon="ri-sun-line" label="Solar Panel" />
        <div className="flex gap-2 mb-3">
          <button onClick={() => { setShowCustomPanel(false); setConfig((c) => ({ ...c, panelSource: "database" })); }} className="flex-1 text-xs font-semibold py-2 rounded-lg border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(!showCustomPanel)}>From database</button>
          <button onClick={() => { setShowCustomPanel(true); setConfig((c) => ({ ...c, panelSource: "custom" })); }} className="flex-1 text-xs font-semibold py-2 rounded-lg border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(showCustomPanel)}>Custom specs</button>
        </div>

        {!showCustomPanel ? (
          <div className="relative mb-2" ref={panelRef}>
            {selectedPanel ? (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border mb-2" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                <i className="ri-sun-line text-sm" style={{ color: accentColor }} />
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-semibold block truncate" style={{ color: inkColor }}>{selectedPanel.brand} {selectedPanel.modelName}</span>
                  <span className="text-[10px]" style={{ color: mutedColor }}>{selectedPanel.wattPeakWp}W{selectedPanel.vocV ? ` · Voc ${selectedPanel.vocV}V` : ""}{selectedPanel.vmpV ? ` · Vmp ${selectedPanel.vmpV}V` : ""}</span>
                </div>
                <button onClick={handleClearPanel} className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                  <i className="ri-close-line text-xs" style={{ color: mutedColor }} />
                </button>
              </div>
            ) : (
              <div className="relative mb-2">
                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: faintColor }} />
                <input type="text" value={panelQuery} onChange={(e) => setPanelQuery(e.target.value)} onFocus={() => setPanelFocused(true)} placeholder={`Search ${panels.length} panels... e.g. "Renogy 200W"`} className="w-full text-sm pl-8 pr-8 py-2.5 rounded-lg border outline-none" style={inputStyle} />
                {panelQuery && (<button onClick={() => setPanelQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-surface-muted)" }}><i className="ri-close-line text-xs" style={{ color: mutedColor }} /></button>)}
              </div>
            )}
            {panelFocused && !selectedPanel && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border z-30 overflow-hidden max-h-72 overflow-y-auto" style={cardStyle}>
                {panels.length === 0 && (<div className="px-3 py-2.5 text-xs" style={{ color: faintColor }}>Loading panels...</div>)}
                {panelDidYouMean && filteredPanels.length === 0 && (
                  <div className="px-3 py-2.5 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                    <p className="text-[10px] mb-1" style={{ color: faintColor }}>Did you mean:</p>
                    <button onClick={() => setPanelQuery(panelDidYouMean)} className="text-xs font-semibold cursor-pointer" style={{ color: accentColor }}>{panelDidYouMean}</button>
                  </div>
                )}
                {filteredPanels.length === 0 && panelSearchDebounce && !panelDidYouMean && (<div className="px-3 py-2.5 text-xs" style={{ color: faintColor }}>No panels match &quot;{panelSearchDebounce}&quot;</div>)}
                {filteredPanels.map((p) => {
                  const incomplete = !p.vocV || !p.vmpV || !p.iscA;
                  return (
                    <button key={p.id} onClick={() => handleSelectPanel(p)} className="w-full text-left px-3 py-2.5 cursor-pointer border-b last:border-b-0 flex items-center gap-2.5 hover:bg-[var(--color-surface-subtle)]" style={{ borderColor: "var(--color-surface-border)", background: config.selectedPanelId === p.id ? accentBg : undefined }}>
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                        <i className="ri-sun-line text-xs" style={{ color: accentColor }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold truncate" style={{ color: inkColor }}>{p.brand} {p.modelName}</span>
                          {incomplete && (<span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "var(--color-warning-light)", color: "var(--color-warning)" }}>Limited data</span>)}
                        </div>
                        <div className="flex flex-wrap gap-x-2 text-[10px]" style={{ color: mutedColor }}>
                          <span>{p.wattPeakWp}W</span>
                          {p.vocV && <span>Voc {p.vocV}V</span>}
                          {p.vmpV && <span>Vmp {p.vmpV}V</span>}
                          {p.iscA && <span>Isc {p.iscA}A</span>}
                          {p.efficiencyPercent && <span>{p.efficiencyPercent}% eff</span>}
                        </div>
                      </div>
                      {config.selectedPanelId === p.id && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: accentColor }} />}
                    </button>
                  );
                })}
              </div>
            )}
            {selectedPanel && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {[
                  `${selectedPanel.wattPeakWp}W`,
                  selectedPanel.vocV ? `Voc ${selectedPanel.vocV}V` : null,
                  selectedPanel.vmpV ? `Vmp ${selectedPanel.vmpV}V` : null,
                  selectedPanel.iscA ? `Isc ${selectedPanel.iscA}A` : null,
                  selectedPanel.efficiencyPercent ? `${selectedPanel.efficiencyPercent}% eff` : null,
                  selectedPanel.panelType || null,
                ].filter(Boolean).map((tag) => (
                  <span key={tag} className="text-[10px] font-semibold px-2 py-1 rounded-full" style={{ background: "var(--color-surface-muted)", color: mutedColor }}>{tag}</span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 mb-3">
            <InputWrap label="Watt peak (W)"><NumberInput value={config.customPanel.wattPeak} onChange={(v) => setConfig((c) => ({ ...c, customPanel: { ...c.customPanel, wattPeak: v } }))} /></InputWrap>
            <InputWrap label="Voc (V)"><NumberInput value={config.customPanel.voc} onChange={(v) => setConfig((c) => ({ ...c, customPanel: { ...c.customPanel, voc: v } }))} step={0.1} /></InputWrap>
            <InputWrap label="Vmp (V)"><NumberInput value={config.customPanel.vmp} onChange={(v) => setConfig((c) => ({ ...c, customPanel: { ...c.customPanel, vmp: v } }))} step={0.1} /></InputWrap>
            <InputWrap label="Isc (A)"><NumberInput value={config.customPanel.isc} onChange={(v) => setConfig((c) => ({ ...c, customPanel: { ...c.customPanel, isc: v } }))} step={0.1} /></InputWrap>
            <InputWrap label="Temp coeff (%/°C)" tooltip="Power temperature coefficient. Typical mono: -0.004 /°C"><NumberInput value={config.customPanel.tempCoeff} onChange={(v) => setConfig((c) => ({ ...c, customPanel: { ...c.customPanel, tempCoeff: v } }))} step={0.0001} /></InputWrap>
            <InputWrap label="Voc temp coeff (%/°C)" tooltip="Voltage temperature coefficient. Slightly less than power coeff. Typical: -0.003 /°C"><NumberInput value={config.vocTempCoeff} onChange={(v) => setConfig((c) => ({ ...c, vocTempCoeff: v }))} step={0.0001} /></InputWrap>
          </div>
        )}

        {/* Quantity */}
        <div className="mb-3">
          <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: faintColor }}>Quantity</label>
          <div className="flex items-center gap-2 mb-2">
            <button onClick={() => handleQtyChange(-1)} className="w-8 h-8 flex items-center justify-center rounded-lg border cursor-pointer" style={inputStyle}><i className="ri-subtract-line text-xs" /></button>
            <span className="text-sm font-bold w-8 text-center" style={{ color: inkColor }}>{config.panelQty}</span>
            <button onClick={() => handleQtyChange(1)} className="w-8 h-8 flex items-center justify-center rounded-lg border cursor-pointer" style={inputStyle}><i className="ri-add-line text-xs" /></button>
          </div>
        </div>

        {/* Wiring */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <InputWrap label="Series qty" tooltip="Panels in series per string — increases voltage.">
            <input type="number" min={1} max={config.panelQty} value={config.wiringConfig.seriesPerString} onChange={(e) => handleSeriesChange(parseInt(e.target.value) || 1)} className="w-full text-sm px-3 py-2 rounded-lg border outline-none" style={inputStyle} />
          </InputWrap>
          <InputWrap label="Parallel qty" tooltip="Strings in parallel — increases current.">
            <input type="number" min={1} max={config.panelQty} value={config.wiringConfig.stringsInParallel} onChange={(e) => handleParallelChange(parseInt(e.target.value) || 1)} className="w-full text-sm px-3 py-2 rounded-lg border outline-none" style={inputStyle} />
          </InputWrap>
        </div>
        <p className="text-[10px] mb-3" style={{ color: mutedColor }}>
          {config.wiringConfig.seriesPerString}S × {config.wiringConfig.stringsInParallel}P → {stringVoc}V string, {totalIsc}A total · {config.panelQty} panels
        </p>
      </div>

      {/* ── System ── */}
      <div className="rounded-xl border p-4" style={cardStyle}>
        <SectionTitle icon="ri-battery-charge-line" label="System" />

        {/* System voltage */}
        <div className="mb-4">
          <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: faintColor }}>System voltage</label>
          <div className="flex gap-2">
            {([12, 24] as const).map((v) => (
              <button key={v} onClick={() => setConfig((c) => ({ ...c, systemVoltage: v }))} className="flex-1 text-xs font-semibold py-2 rounded-lg border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(config.systemVoltage === v)}>{v}V</button>
            ))}
          </div>
        </div>

        {/* Battery */}
        <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: faintColor }}>Battery Bank</label>
        <div className="flex gap-2 mb-3">
          <button onClick={() => { setShowCustomBattery(false); setConfig((c) => ({ ...c, batterySource: "database" })); }} className="flex-1 text-[10px] font-semibold py-1.5 rounded-lg border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(!showCustomBattery && config.batterySource === "database")}>From database</button>
          <button onClick={() => { setShowCustomBattery(true); setConfig((c) => ({ ...c, batterySource: "custom" })); }} className="flex-1 text-[10px] font-semibold py-1.5 rounded-lg border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(showCustomBattery || config.batterySource === "custom")}>Custom specs</button>
        </div>

        {!showCustomBattery && config.batterySource === "database" ? (
          <div className="relative mb-3" ref={batteryRef}>
            {selectedBattery ? (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border mb-2" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                <i className="ri-battery-charge-line text-sm" style={{ color: accentColor }} />
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-semibold block truncate" style={{ color: inkColor }}>{selectedBattery.brand} {selectedBattery.modelName}</span>
                  <span className="text-[10px]" style={{ color: mutedColor }}>{selectedBattery.capacityAh}Ah · {selectedBattery.voltage}V · {selectedBattery.chemistry.toUpperCase()}</span>
                </div>
                <button onClick={handleClearBattery} className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                  <i className="ri-close-line text-xs" style={{ color: mutedColor }} />
                </button>
              </div>
            ) : (
              <div className="relative mb-2">
                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: faintColor }} />
                <input type="text" value={batteryQuery} onChange={(e) => setBatteryQuery(e.target.value)} onFocus={() => setBatteryFocused(true)} placeholder={`Search ${batteries.length} batteries... e.g. "Renogy 200Ah"`} className="w-full text-sm pl-8 pr-8 py-2.5 rounded-lg border outline-none" style={inputStyle} />
                {batteryQuery && (<button onClick={() => setBatteryQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-surface-muted)" }}><i className="ri-close-line text-xs" style={{ color: mutedColor }} /></button>)}
              </div>
            )}
            {batteryFocused && !selectedBattery && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border z-30 overflow-hidden max-h-72 overflow-y-auto" style={cardStyle}>
                {batteries.length === 0 && (<div className="px-3 py-2.5 text-xs" style={{ color: faintColor }}>Loading batteries...</div>)}
                {batteryDidYouMean && filteredBatteries.length === 0 && (<div className="px-3 py-2.5 border-b" style={{ borderColor: "var(--color-surface-border)" }}><p className="text-[10px] mb-1" style={{ color: faintColor }}>Did you mean:</p><button onClick={() => setBatteryQuery(batteryDidYouMean)} className="text-xs font-semibold cursor-pointer" style={{ color: accentColor }}>{batteryDidYouMean}</button></div>)}
                {filteredBatteries.length === 0 && batterySearchDebounce && !batteryDidYouMean && (<div className="px-3 py-2.5 text-xs" style={{ color: faintColor }}>No batteries match &quot;{batterySearchDebounce}&quot;</div>)}
                {filteredBatteries.map((b) => (
                  <button key={b.id} onClick={() => handleSelectBattery(b)} className="w-full text-left px-3 py-2.5 cursor-pointer border-b last:border-b-0 flex items-center gap-2.5 hover:bg-[var(--color-surface-subtle)]" style={{ borderColor: "var(--color-surface-border)", background: config.selectedBatteryId === b.id ? accentBg : undefined }}>
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                      <i className="ri-battery-charge-line text-xs" style={{ color: accentColor }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-semibold block truncate" style={{ color: inkColor }}>{b.brand} {b.modelName}</span>
                      <div className="flex flex-wrap gap-x-2 text-[10px]" style={{ color: mutedColor }}>
                        <span>{b.capacityAh}Ah</span>
                        <span>{b.voltage}V</span>
                        <span>{b.chemistry.toUpperCase()}</span>
                        {b.cycleLife && <span>{b.cycleLife} cycles</span>}
                        {b.bmsIncluded && <span>BMS incl.</span>}
                      </div>
                    </div>
                    {config.selectedBatteryId === b.id && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: accentColor }} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 mb-3">
            <InputWrap label="Capacity (Ah)">
              <NumberInput value={config.batteryAh} onChange={(v) => setConfig((c) => ({ ...c, batteryAh: v, customBattery: { ...c.customBattery, capacityAh: v } }))} />
            </InputWrap>
            <InputWrap label="Chemistry">
              <select value={config.batteryChemistry} onChange={(e) => setConfig((c) => ({ ...c, batteryChemistry: e.target.value, customBattery: { ...c.customBattery, chemistry: e.target.value } }))} className="w-full text-sm px-3 py-2 rounded-lg border outline-none cursor-pointer" style={inputStyle}>
                {CHEM_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </InputWrap>
          </div>
        )}

        {/* Battery quantity */}
        <div className="mb-4">
          <Stepper
            label="Battery quantity (parallel bank)"
            value={config.batteryQty}
            onChange={(v) => setConfig((c) => ({ ...c, batteryQty: v }))}
            min={1}
            max={10}
          />
          <p className="text-[10px] mt-1" style={{ color: mutedColor }}>
            {config.batteryQty} × {config.batteryAh}Ah = {config.batteryQty * config.batteryAh}Ah total bank
          </p>
        </div>

        {/* MPPT */}
        <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: faintColor }}>MPPT Controller</label>
        <div className="flex gap-2 mb-3">
          <button onClick={() => { setShowCustomMppt(false); setConfig((c) => ({ ...c, mpptSource: "database" })); }} className="flex-1 text-[10px] font-semibold py-1.5 rounded-lg border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(!showCustomMppt && config.mpptSource === "database")}>From database</button>
          <button onClick={() => { setShowCustomMppt(true); setConfig((c) => ({ ...c, mpptSource: "custom" })); }} className="flex-1 text-[10px] font-semibold py-1.5 rounded-lg border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(showCustomMppt || config.mpptSource === "custom")}>Custom</button>
        </div>

        {!showCustomMppt && config.mpptSource === "database" && (
          <div className="relative mb-3" ref={mpptRef}>
            {selectedMppt ? (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border mb-2" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                <i className="ri-flashlight-line text-sm" style={{ color: accentColor }} />
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-semibold block truncate" style={{ color: inkColor }}>{selectedMppt.brand} {selectedMppt.modelName}</span>
                  <span className="text-[10px]" style={{ color: mutedColor }}>{selectedMppt.maxPvVoltageV}V max · {selectedMppt.mpptChargeCurrentA}A charge{selectedMppt.efficiencyPercent ? ` · ${selectedMppt.efficiencyPercent}% eff` : ""}</span>
                </div>
                <button onClick={handleClearMppt} className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                  <i className="ri-close-line text-xs" style={{ color: mutedColor }} />
                </button>
              </div>
            ) : (
              <div className="relative mb-2">
                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: faintColor }} />
                <input type="text" value={mpptQuery} onChange={(e) => setMpptQuery(e.target.value)} onFocus={() => setMpptFocused(true)} placeholder={`Search ${mppts.length} MPPTs... e.g. "Victron 100/20"`} className="w-full text-sm pl-8 pr-8 py-2.5 rounded-lg border outline-none" style={inputStyle} />
                {mpptQuery && (<button onClick={() => setMpptQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "var(--color-surface-muted)" }}><i className="ri-close-line text-xs" style={{ color: mutedColor }} /></button>)}
              </div>
            )}
            {mpptFocused && !selectedMppt && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border z-30 overflow-hidden max-h-72 overflow-y-auto" style={cardStyle}>
                {mppts.length === 0 && (<div className="px-3 py-2.5 text-xs" style={{ color: faintColor }}>Loading MPPTs...</div>)}
                {mpptDidYouMean && filteredMppts.length === 0 && (<div className="px-3 py-2.5 border-b" style={{ borderColor: "var(--color-surface-border)" }}><p className="text-[10px] mb-1" style={{ color: faintColor }}>Did you mean:</p><button onClick={() => setMpptQuery(mpptDidYouMean)} className="text-xs font-semibold cursor-pointer" style={{ color: accentColor }}>{mpptDidYouMean}</button></div>)}
                {filteredMppts.length === 0 && mpptSearchDebounce && !mpptDidYouMean && (<div className="px-3 py-2.5 text-xs" style={{ color: faintColor }}>No MPPTs match &quot;{mpptSearchDebounce}&quot;</div>)}
                {filteredMppts.map((m) => (
                  <button key={m.id} onClick={() => handleSelectMppt(m)} className="w-full text-left px-3 py-2.5 cursor-pointer border-b last:border-b-0 flex items-center gap-2.5 hover:bg-[var(--color-surface-subtle)]" style={{ borderColor: "var(--color-surface-border)", background: config.selectedMpptId === m.id ? accentBg : undefined }}>
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                      <i className="ri-flashlight-line text-xs" style={{ color: accentColor }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-semibold block truncate" style={{ color: inkColor }}>{m.brand} {m.modelName}</span>
                      <div className="flex flex-wrap gap-x-2 text-[10px]" style={{ color: mutedColor }}>
                        {m.maxPvVoltageV && <span>{m.maxPvVoltageV}V max PV</span>}
                        {m.mpptChargeCurrentA && <span>{m.mpptChargeCurrentA}A charge</span>}
                        {m.batteryVoltageRange && <span>{m.batteryVoltageRange}</span>}
                        {m.efficiencyPercent && <span>{m.efficiencyPercent}% eff</span>}
                      </div>
                    </div>
                    {config.selectedMpptId === m.id && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: accentColor }} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {(showCustomMppt || config.mpptSource === "custom") && (
          <div className="grid grid-cols-2 gap-2 mb-3">
            <InputWrap label="Max PV voltage (V)"><NumberInput value={config.customMppt.maxPvVoltage} onChange={(v) => setConfig((c) => ({ ...c, customMppt: { ...c.customMppt, maxPvVoltage: v } }))} /></InputWrap>
            <InputWrap label="Max charge current (A)"><NumberInput value={config.customMppt.maxChargeCurrent} onChange={(v) => setConfig((c) => ({ ...c, customMppt: { ...c.customMppt, maxChargeCurrent: v } }))} /></InputWrap>
            <InputWrap label="MPPT efficiency (%)" tooltip="Typical MPPT: 95–99%. Cheap controllers may be 93%."><NumberInput value={config.mpptEfficiency} onChange={(v) => setConfig((c) => ({ ...c, mpptEfficiency: Math.min(99.9, Math.max(50, v)) }))} min={50} max={99.9} /></InputWrap>
          </div>
        )}
      </div>

      {/* ── Conditions ── */}
      <div className="rounded-xl border p-4" style={cardStyle}>
        <SectionTitle icon="ri-settings-3-line" label="Conditions" />

        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: faintColor }}>Tilt angle</label>
            <span className="text-xs font-bold" style={{ color: accentColor }}>{config.tilt}°</span>
          </div>
          <input type="range" min="0" max="90" value={config.tilt} onChange={(e) => setConfig((c) => ({ ...c, tilt: parseInt(e.target.value) }))} className="w-full accent-amber-500" />
          <div className="flex justify-between text-[9px] mt-0.5" style={{ color: faintColor }}><span>Flat (0°)</span><span>Vertical (90°)</span></div>
          <button onClick={() => setConfig((c) => ({ ...c, tilt: Math.abs(c.lat) }))} className="text-[10px] font-semibold mt-1 cursor-pointer" style={{ color: accentColor }}>
            Set optimal for my latitude ({Math.abs(config.lat).toFixed(0)}°)
          </button>
        </div>

        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: faintColor }}>Azimuth (facing)</label>
            <span className="text-xs font-bold" style={{ color: accentColor }}>{config.azimuth}°</span>
          </div>
          <input type="range" min="0" max="360" value={config.azimuth} onChange={(e) => setConfig((c) => ({ ...c, azimuth: parseInt(e.target.value) }))} className="w-full accent-amber-500" />
          <div className="flex justify-between text-[9px] mt-0.5" style={{ color: faintColor }}><span>N</span><span>E</span><span>S</span><span>W</span><span>N</span></div>
          <button onClick={() => setConfig((c) => ({ ...c, azimuth: optimalAzimuth }))} className="text-[10px] font-semibold mt-1 cursor-pointer" style={{ color: accentColor }}>
            Face equator ({optimalAzimuth}°)
          </button>
        </div>

        <div className="mb-3">
          <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: faintColor }}>Mount type</label>
          <div className="flex flex-wrap gap-1.5">
            {MOUNT_OPTS.map((o) => (<button key={o.value} onClick={() => setConfig((c) => ({ ...c, mountType: o.value }))} className="text-[10px] font-semibold px-2.5 py-1.5 rounded-full border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(config.mountType === o.value)}>{o.label}</button>))}
          </div>
          {mountThermalNote && (
            <p className="text-[10px] mt-1.5" style={{ color: mutedColor }}>
              <i className="ri-temp-hot-line mr-1" />{mountThermalNote}
            </p>
          )}
        </div>

        <div className="mb-3">
          <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: faintColor }}>Surface type (ground reflectance)</label>
          <div className="flex flex-wrap gap-1.5">
            {SURFACE_OPTS.map((o) => (<button key={o.value} onClick={() => setConfig((c) => ({ ...c, surfaceType: o.value }))} className="text-[10px] font-semibold px-2.5 py-1.5 rounded-full border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(config.surfaceType === o.value)}>{o.label}</button>))}
          </div>
          <p className="text-[10px] mt-1" style={{ color: mutedColor }}>
            Snow can add 50%+ to tilted panel output via reflected light. Sand adds ~15%.
          </p>
        </div>

        <div className="mb-3">
          <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: faintColor }}>Shade risk</label>
          <div className="flex flex-wrap gap-1.5">
            {SHADE_OPTS.map((o) => (<button key={o.value} onClick={() => setConfig((c) => ({ ...c, shadeRisk: o.value }))} className="text-[10px] font-semibold px-2.5 py-1.5 rounded-full border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(config.shadeRisk === o.value)}>{o.label}</button>))}
          </div>
        </div>

        <div className="mb-3">
          <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: faintColor }}>Soiling</label>
          <div className="flex flex-wrap gap-1.5">
            {SOIL_OPTS.map((o) => (<button key={o.value} onClick={() => setConfig((c) => ({ ...c, soilingProfile: o.value }))} className="text-[10px] font-semibold px-2.5 py-1.5 rounded-full border cursor-pointer whitespace-nowrap transition-colors" style={pillBtn(config.soilingProfile === o.value)}>{o.label}</button>))}
          </div>
        </div>

        {/* Advanced losses collapsible */}
        <div>
          <button
            onClick={() => setShowAdvanced((s) => !s)}
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider cursor-pointer mb-2"
            style={{ color: accentColor }}
          >
            <i className={`ri-${showAdvanced ? "arrow-down-s" : "arrow-right-s"}-line text-xs`} />
            Advanced derating factors
          </button>
          {showAdvanced && (
            <div className="flex flex-col gap-3 pl-3 border-l-2" style={{ borderColor: "var(--color-surface-border)" }}>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: faintColor }}>Wiring loss</label>
                  <span className="text-xs font-bold" style={{ color: accentColor }}>{config.wiringLossPercent}%</span>
                </div>
                <input type="range" min="0" max="15" step="0.5" value={config.wiringLossPercent} onChange={(e) => setConfig((c) => ({ ...c, wiringLossPercent: parseFloat(e.target.value) }))} className="w-full accent-amber-500" />
                <p className="text-[9px] mt-0.5" style={{ color: faintColor }}>Cable resistance + connectors. 12V systems lose more than 24V.</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: faintColor }}>Mismatch loss</label>
                  <span className="text-xs font-bold" style={{ color: accentColor }}>{config.mismatchLossPercent}%</span>
                </div>
                <input type="range" min="0" max="10" step="0.5" value={config.mismatchLossPercent} onChange={(e) => setConfig((c) => ({ ...c, mismatchLossPercent: parseFloat(e.target.value) }))} className="w-full accent-amber-500" />
                <p className="text-[9px] mt-0.5" style={{ color: faintColor }}>Zero for identical new panels. Higher for mixed brands/ages.</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: faintColor }}>Degradation loss</label>
                  <span className="text-xs font-bold" style={{ color: accentColor }}>{config.degradationPercent}%</span>
                </div>
                <input type="range" min="0" max="15" step="0.5" value={config.degradationPercent} onChange={(e) => setConfig((c) => ({ ...c, degradationPercent: parseFloat(e.target.value) }))} className="w-full accent-amber-500" />
                <p className="text-[9px] mt-0.5" style={{ color: faintColor }}>Panel age — 0% brand new, ~2.5% at 5 years, ~5% at 10 years.</p>
              </div>

              <InputWrap label="Voc temp coeff (%/°C)" tooltip="Separate from power coeff. Used for cold Voc safety check only. Typical: -0.003 /°C">
                <NumberInput value={config.vocTempCoeff} onChange={(v) => setConfig((c) => ({ ...c, vocTempCoeff: v }))} step={0.0001} />
              </InputWrap>
            </div>
          )}
        </div>
      </div>

      {/* Auto-update note */}
      <div className="flex items-center justify-center gap-1.5 py-2">
        <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
        <span className="text-[10px] font-semibold" style={{ color: faintColor }}>Results update automatically as you adjust settings</span>
      </div>
    </div>
  );
}