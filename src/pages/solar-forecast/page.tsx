import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import PageSEO from "@/components/base/PageSEO";
import {
  loadAllSystemsAsync,
  getActiveSystemId,
  type OffGridSystem,
} from "@/lib/systemData";
import { useSolarProducts } from "@/hooks/useSolarProducts";
import { useSolarForecastData } from "@/hooks/useSolarForecastData";
import { type WiringConfig, type WiringMode } from "@/lib/solarEngine";
import PageShell from "@/components/feature/PageShell";
import ConfigPanel from "./components/ConfigPanel";
import ResultsView from "./components/ResultsView";
import { useRegisterPageHelp } from "@/contexts/PageHelpContext";
import pageHelpContent from "@/lib/pageHelpContent";

// ── Types ────────────────────────────────────────────────────────────────────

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
  customBattery: {
    capacityAh: number;
    voltage: number;
    chemistry: string;
  };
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

const DEFAULT_CONFIG: ForecastConfig = {
  lat: -37.81,
  lng: 144.96,
  locationName: "Melbourne, VIC",
  panelSource: "database",
  selectedPanelId: null,
  customPanel: { wattPeak: 0, voc: 0, vmp: 0, isc: 0, efficiency: 0, tempCoeff: 0 },
  panelQty: 1,
  wiringMode: "parallel",
  wiringConfig: { mode: "parallel", seriesPerString: 1, stringsInParallel: 1 },
  systemVoltage: 12,
  batterySource: "custom",
  selectedBatteryId: null,
  customBattery: { capacityAh: 200, voltage: 12, chemistry: "lifepo4" },
  batteryAh: 200,
  batteryQty: 1,
  batteryChemistry: "lifepo4",
  mpptSource: "custom",
  selectedMpptId: null,
  customMppt: { maxPvVoltage: 100, maxChargeCurrent: 20 },
  tilt: 0,
  azimuth: 0,
  mountType: "roof_fixed",
  shadeRisk: "low",
  soilingProfile: "average",
  surfaceType: "grass",
  wiringLossPercent: 2,
  mismatchLossPercent: 0,
  degradationPercent: 0,
  vocTempCoeff: -0.003,
  mpptEfficiency: 97,
};

// ── URL serialization ────────────────────────────────────────────────────────

function configToParams(config: ForecastConfig): Record<string, string> {
  return {
    lat: String(config.lat),
    lng: String(config.lng),
    loc: config.locationName,
    ps: config.panelSource,
    pid: config.selectedPanelId || "",
    cw: String(config.customPanel.wattPeak),
    cv: String(config.customPanel.voc),
    cm: String(config.customPanel.vmp),
    ci: String(config.customPanel.isc),
    ct: String(config.customPanel.tempCoeff),
    qty: String(config.panelQty),
    wm: config.wiringMode,
    ws: String(config.wiringConfig.seriesPerString),
    wp: String(config.wiringConfig.stringsInParallel),
    sv: String(config.systemVoltage),
    bs: config.batterySource,
    bid: config.selectedBatteryId || "",
    cbah: String(config.customBattery.capacityAh),
    cbv: String(config.customBattery.voltage),
    cbc: config.customBattery.chemistry,
    bah: String(config.batteryAh),
    bqty: String(config.batteryQty),
    bc: config.batteryChemistry,
    ms: config.mpptSource,
    mid: config.selectedMpptId || "",
    mxv: String(config.customMppt.maxPvVoltage),
    mxa: String(config.customMppt.maxChargeCurrent),
    tilt: String(config.tilt),
    az: String(config.azimuth),
    mt: config.mountType,
    sr: config.shadeRisk,
    sp: config.soilingProfile,
    surf: config.surfaceType,
    wl: String(config.wiringLossPercent),
    mm: String(config.mismatchLossPercent),
    deg: String(config.degradationPercent),
    vtc: String(config.vocTempCoeff),
    meff: String(config.mpptEfficiency),
  };
}

function paramsToConfig(params: URLSearchParams): Partial<ForecastConfig> {
  const c: Partial<ForecastConfig> = {};
  if (params.has("lat")) c.lat = parseFloat(params.get("lat") || "0");
  if (params.has("lng")) c.lng = parseFloat(params.get("lng") || "0");
  if (params.has("loc")) c.locationName = params.get("loc") || "";
  if (params.has("ps")) c.panelSource = params.get("ps") as "database" | "custom";
  if (params.has("pid")) c.selectedPanelId = params.get("pid") || null;
  if (params.has("cw")) c.customPanel = { ...DEFAULT_CONFIG.customPanel, wattPeak: parseFloat(params.get("cw") || "0") };
  if (params.has("cv")) c.customPanel = { ...(c.customPanel || DEFAULT_CONFIG.customPanel), voc: parseFloat(params.get("cv") || "0") };
  if (params.has("cm")) c.customPanel = { ...(c.customPanel || DEFAULT_CONFIG.customPanel), vmp: parseFloat(params.get("cm") || "0") };
  if (params.has("ci")) c.customPanel = { ...(c.customPanel || DEFAULT_CONFIG.customPanel), isc: parseFloat(params.get("ci") || "0") };
  if (params.has("ct")) c.customPanel = { ...(c.customPanel || DEFAULT_CONFIG.customPanel), tempCoeff: parseFloat(params.get("ct") || "0") };
  if (params.has("qty")) c.panelQty = parseInt(params.get("qty") || "1");
  if (params.has("wm")) c.wiringMode = params.get("wm") as WiringMode;
  if (params.has("ws") && params.has("wp")) {
    c.wiringConfig = {
      mode: (params.get("wm") as WiringMode) || "parallel",
      seriesPerString: parseInt(params.get("ws") || "1"),
      stringsInParallel: parseInt(params.get("wp") || "1"),
    };
  }
  if (params.has("sv")) c.systemVoltage = parseInt(params.get("sv") || "12") as 12 | 24;
  if (params.has("bs")) c.batterySource = params.get("bs") as "database" | "custom";
  if (params.has("bid")) c.selectedBatteryId = params.get("bid") || null;
  if (params.has("cbah")) c.customBattery = { ...DEFAULT_CONFIG.customBattery, capacityAh: parseFloat(params.get("cbah") || "200") };
  if (params.has("cbv")) c.customBattery = { ...(c.customBattery || DEFAULT_CONFIG.customBattery), voltage: parseInt(params.get("cbv") || "12") };
  if (params.has("cbc")) c.customBattery = { ...(c.customBattery || DEFAULT_CONFIG.customBattery), chemistry: params.get("cbc") || "lifepo4" };
  if (params.has("bah")) c.batteryAh = parseFloat(params.get("bah") || "200");
  if (params.has("bqty")) c.batteryQty = parseInt(params.get("bqty") || "1");
  if (params.has("bc")) c.batteryChemistry = params.get("bc") || "lifepo4";
  if (params.has("ms")) c.mpptSource = params.get("ms") as "database" | "custom";
  if (params.has("mid")) c.selectedMpptId = params.get("mid") || null;
  if (params.has("mxv")) c.customMppt = { ...(c.customMppt || DEFAULT_CONFIG.customMppt), maxPvVoltage: parseFloat(params.get("mxv") || "100") };
  if (params.has("mxa")) c.customMppt = { ...(c.customMppt || DEFAULT_CONFIG.customMppt), maxChargeCurrent: parseFloat(params.get("mxa") || "20") };
  if (params.has("tilt")) c.tilt = parseInt(params.get("tilt") || "0");
  if (params.has("az")) c.azimuth = parseInt(params.get("az") || "0");
  if (params.has("mt")) c.mountType = params.get("mt") || "roof_fixed";
  if (params.has("sr")) c.shadeRisk = params.get("sr") || "low";
  if (params.has("sp")) c.soilingProfile = params.get("sp") || "average";
  if (params.has("surf")) c.surfaceType = params.get("surf") || "grass";
  if (params.has("wl")) c.wiringLossPercent = parseFloat(params.get("wl") || "2");
  if (params.has("mm")) c.mismatchLossPercent = parseFloat(params.get("mm") || "0");
  if (params.has("deg")) c.degradationPercent = parseFloat(params.get("deg") || "0");
  if (params.has("vtc")) c.vocTempCoeff = parseFloat(params.get("vtc") || "-0.003");
  if (params.has("meff")) c.mpptEfficiency = parseInt(params.get("meff") || "97");
  return c;
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function SolarForecastPage() {
  useRegisterPageHelp(pageHelpContent.solarForecast, "var(--color-build)");
  const [searchParams, setSearchParams] = useSearchParams();
  const [config, setConfig] = useState<ForecastConfig>(() => {
    const fromUrl = paramsToConfig(searchParams);
    return { ...DEFAULT_CONFIG, ...fromUrl };
  });

  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);
  const [systemsLoading, setSystemsLoading] = useState(true);
  const [geoDetecting, setGeoDetecting] = useState(false);

  const { panels, mppts, batteries, loading: productsLoading } = useSolarProducts();
  const { current, forecast, historical, loading: dataLoading, error, refetch } =
    useSolarForecastData(config.lat, config.lng, config.tilt, config.azimuth);

  const hasRig = systems.length > 0;
  const selectedSystem = systems.find((s) => s.id === selectedSystemId) ?? null;

  // ── Load systems on mount ───────────────────────────────────────────────
  useEffect(() => {
    loadAllSystemsAsync().then((all) => {
      setSystems(all);
      const activeId = getActiveSystemId() ?? all[0]?.id ?? null;
      setSelectedSystemId(activeId);
      setSystemsLoading(false);
    });
  }, []);

  // ── Auto-detect location on first visit (no URL params) ─────────────────
  useEffect(() => {
    if (!searchParams.has("lat") && !searchParams.has("lng") && navigator.geolocation) {
      setGeoDetecting(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setConfig((c) => ({
            ...c,
            lat: Math.round(pos.coords.latitude * 100) / 100,
            lng: Math.round(pos.coords.longitude * 100) / 100,
            locationName: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`,
          }));
          setGeoDetecting(false);
        },
        () => setGeoDetecting(false),
        { timeout: 10000 },
      );
    }
  }, [searchParams]);

  // ── Sync config to URL ─────────────────────────────────────────────────
  useEffect(() => {
    const params = configToParams(config);
    setSearchParams(params, { replace: true });
  }, [config, setSearchParams]);

  // ── Auto-suggest wiring when panel or voltage changes ─────────────────────
  // REMOVED: wiring is now fully user-controlled via ConfigPanel to avoid
  // fighting user edits. Auto-suggest wiring was causing the wiring config
  // to reset every time panelQty or voltage changed, overwriting manual edits.
  // Suggested wiring for reference is still shown in the wiring summary line.
  // ───────────────────────────────────────────────────────────────────────────

  // ── Auto-suggest MPPT removed — user must select their own MPPT ────────────
  const handleSelectSystem = useCallback(
    (id: string | null) => {
      setSelectedSystemId(id);
    },
    [],
  );

  // ── Determine if 48V rig warning needed ────────────────────────────────
  const show48vWarning = selectedSystem && selectedSystem.voltage === 48;

  const isLoading = productsLoading || dataLoading || systemsLoading || geoDetecting;

  return (
    <PageShell
      seoTitle="Solar Reality Check — Real-Time Solar Yield Predictor"
      seoDescription="Predict your solar panel output using live weather data, real panel specs, and physics-based derating. Works for any location worldwide."
      seoKeywords="solar forecast, solar yield calculator, solar panel output, off-grid solar, vanlife solar, peak sun hours"
      canonical="/solar-forecast"
    >
      <div>
        {/* Hero */}
        <div
          className="relative overflow-hidden"
          style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
        >
          <div className="absolute inset-0 opacity-10">
            <div
              className="absolute top-0 right-0 w-96 h-96 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, #f59e0b 0%, transparent 70%)",
                transform: "translate(30%, -30%)",
              }}
            />
          </div>
          <div className="relative max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-14">
            <div className="flex items-center gap-2 mb-4">
              <span
                className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full"
                style={{
                  background: "rgba(245,158,11,0.15)",
                  color: "#f59e0b",
                  border: "1px solid rgba(245,158,11,0.25)",
                }}
              >
                Solar Reality Check
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white mb-3">
              How much solar are you getting right now?
            </h1>
            <p className="text-sm text-white/60 max-w-xl leading-relaxed mb-6">
              Pick your panel, set your location, and see real-time solar output
              plus a 7-day forecast — factoring in live weather, temperature
              derating, and your actual panel specs. No more guessing.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-full"
                style={{
                  background: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
              >
                <i
                  className="ri-sun-line text-[#f59e0b] text-xs"
                />
                <span className="text-white/70 text-xs">
                  Live weather data
                </span>
              </div>
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-full"
                style={{
                  background: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
              >
                <i
                  className="ri-cpu-line text-[#22c55e] text-xs"
                />
                <span className="text-white/70 text-xs">
                  Panel database
                </span>
              </div>
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-full"
                style={{
                  background: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
              >
                <i
                  className="ri-map-pin-line text-[#0ea5e9] text-xs"
                />
                <span className="text-white/70 text-xs">
                  Auto location detection
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 48V Warning */}
        {show48vWarning && (
          <div className="max-w-7xl mx-auto px-4 md:px-6 pt-4">
            <div
              className="rounded-xl p-3 flex items-start gap-2"
              style={{
                background: "rgba(249,115,22,0.06)",
                border: "1px solid rgba(249,115,22,0.2)",
              }}
            >
              <i
                className="ri-alert-line text-sm flex-shrink-0 mt-0.5"
                style={{ color: "var(--color-warning)" }}
              />
              <p className="text-xs" style={{ color: "var(--color-warning)" }}>
                Your rig uses 48V — this tool calculates at 24V for safety.
                Actual 48V systems require different MPPT and wiring specs.
              </p>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Left: Config */}
            <div className="w-full lg:w-[400px] flex-shrink-0">
              <div className="lg:sticky lg:top-4">
                {isLoading && !forecast && (
                  <div className="flex items-center gap-2 mb-3 px-1">
                    <div className="w-4 h-4 border-2 border-[#f59e0b] border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-semibold" style={{ color: "#a0b0a4" }}>
                      Loading data...
                    </span>
                  </div>
                )}
                <ConfigPanel
                  config={config}
                  setConfig={setConfig}
                  panels={panels}
                  mppts={mppts}
                  batteries={batteries}
                  systems={systems}
                  selectedSystemId={selectedSystemId}
                  onSelectSystem={handleSelectSystem}
                  hasRig={hasRig}
                />
              </div>
            </div>

            {/* Right: Results */}
            <div className="flex-1 min-w-0">
              <ResultsView
                config={config}
                current={current}
                forecast={forecast}
                historical={historical}
                panels={panels}
                mppts={mppts}
                loading={dataLoading}
                error={error}
              />
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}