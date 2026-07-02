import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  type AtomicSolarArray,
  type PanelTechnology,
  PANEL_TEMP_COEFFICIENTS,
  recommendTiltAngle,
  recommendAzimuth,
  coldVocMultiplier,
} from "@/lib/atomicComponents";
import {
  SOILING_LOSSES,
  AGE_LOSSES,
  computeArrayDerating,
  estimateSeasonalAmbientC,
  type ArrayDeratingContext,
} from "@/lib/solarEngine";
import TiltDialV2 from "./TiltDialV2";
import CompassDialV3 from "./CompassDialV3";
import SolarAnalysisPanel from "./SolarAnalysisPanel";

/* ── Smart defaults ──────────────────────────────────────────────────── */
export const RIG_TYPE_MOUNT_DEFAULTS: Record<string, AtomicSolarArray["mountType"]> = {
  van:            "standoff-brackets",
  rv:             "flush-minimal-gap",
  caravan:        "flush-minimal-gap",
  motorhome:      "flush-minimal-gap",
  camper_trailer: "standoff-brackets",
  cabin:          "tilt-rack",
  shed:           "tilt-rack",
  marine:         "elevated-bimini",
  boat:           "elevated-bimini",
  ute:            "portable-ground",
  truck:          "standoff-brackets",
  portable:       "portable-ground",
  blanket:        "portable-ground",
  folding:        "portable-ground",
  default:        "standoff-brackets",
};

export function isPortablePanel(array: AtomicSolarArray): boolean {
  const name = (array.name ?? "").toLowerCase();
  const model = (array.model ?? "").toLowerCase();
  return (
    name.includes("portable") || name.includes("blanket") || name.includes("folding") ||
    name.includes("fold") || name.includes("briefcase") ||
    model.includes("portable") || model.includes("blanket") || model.includes("folding") ||
    array.mountType === "portable-ground"
  );
}

export function getRigMountDefault(rigType: string | null | undefined): AtomicSolarArray["mountType"] {
  if (!rigType) return "standoff-brackets";
  return RIG_TYPE_MOUNT_DEFAULTS[rigType.toLowerCase()] ?? RIG_TYPE_MOUNT_DEFAULTS["default"] ?? "standoff-brackets";
}

const MOBILE_RIG_TYPES = new Set(["van", "ute", "marine", "rv", "caravan", "motorhome", "camper_trailer", "slide_on"]);

/* ── Region soiling defaults ─────────────────────────────────────────── */
export const REGION_SOILING_DEFAULTS: Record<string, AtomicSolarArray["soilingLevel"]> = {
  "au-qld": "average", "au-nsw": "average", "au-vic": "average",
  "au-sa": "dusty-red", "au-wa": "dusty-red", "au-nt": "dusty-red",
  "au-tas": "clean", "au-act": "average", "outback": "dusty-red",
  "au-coast": "coastal", "nz": "clean", "aotearoa": "clean",
  "uk": "average", "eu": "average", "nordic": "clean",
  "us-sw": "dusty-red", "us-ca": "average", "us-pnw": "clean",
  "za": "dusty-red", "default": "average",
};

export function getRegionSoilingDefault(regionId: string | null | undefined): AtomicSolarArray["soilingLevel"] {
  if (!regionId) return "average";
  const direct = REGION_SOILING_DEFAULTS[regionId.toLowerCase()];
  if (direct) return direct;
  const prefix = regionId.toLowerCase().split("-").slice(0, 2).join("-");
  return REGION_SOILING_DEFAULTS[prefix] ?? REGION_SOILING_DEFAULTS["default"] ?? "average";
}

/* ── Props ───────────────────────────────────────────────────────────── */
interface Props {
  array: AtomicSolarArray;
  systemVoltage: number;
  onChange: (array: AtomicSolarArray) => void;
  /** Called on every live state change when inside a modal — does NOT close the modal.
   *  Use this for live propagation so the parent can track current config without committing. */
  onLiveChange?: (array: AtomicSolarArray) => void;
  onClose: () => void;
  isPreAdd?: boolean;
  /** When true, the panel is rendered inside a parent modal that owns Close/Save.
   *  Hides the redundant action row at the bottom AND the panel's own X button
   *  to avoid double-button confusion. Parent modal owns the full lifecycle. */
  isInsideModal?: boolean;
  locationLat?: number | null;
  avgSunHours?: number | null;
  regionId?: string | null;
  rigType?: string | null;
  selectedSeasons?: string[];
  /** Real mean temperature from location profile */
  realTempMeanC?: number | null;
  /** Live current temperature from Open-Meteo API — overrides climate estimates */
  currentForecastTempC?: number | null;
  availableMpptList?: Array<{
    id: string; brand: string; model: string;
    maxChargeA: number; maxPvVoltage: number | null; maxPvWatts: number | null;
    isInverterCharger?: boolean; chargerMaxA?: number | null;
    linkedArrayCount?: number;
  }>;
  existingArrayNames?: string[];
  wizardDefaults?: Partial<AtomicSolarArray>;
  /** Total battery Ah for recharge viability analysis */
  batteryAhTotal?: number | null;
  /** Daily load kWh for viability analysis */
  dailyLoadKwh?: number | null;
  /** Open-Meteo forecast yield for today (kWh) — for API vs physics comparison */
  forecastYieldKwh?: number | null;
  /** Active system id for forum post context */
  activeSystemId?: string | null;
  /** Active system name for forum post context */
  activeSystemName?: string | null;
  /** Sizing target from AIComponentPicker — auto-suggests panel count */
  sizingTarget?: {
    batteryAh: number | null;
    solarW: number | null;
    inverterW: number | null;
    mpptA: number | null;
    derivation: string;
    autonomyDays: number;
    dailyWh: number;
    sunHours: number;
    voltage: number;
  } | null;
}

/* ── InfoTip ─────────────────────────────────────────────────────────── */
function InfoTip({ text }: { text: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative inline-block">
      <button
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow((s) => !s)}
        className="w-4 h-4 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
        style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
      >
        <i className="ri-question-line text-[10px]" />
      </button>
      {show && (
        <div
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-1 w-56 px-2.5 py-2 rounded-lg text-[11px] leading-relaxed"
          style={{ background: "var(--color-ink)", color: "var(--color-card)" }}
        >
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 rotate-45" style={{ background: "var(--color-ink)" }} />
        </div>
      )}
    </div>
  );
}

function estimateMinTempFromLat(lat: number | null | undefined): number {
  if (lat == null) return -10;
  const absLat = Math.abs(lat);
  if (absLat < 15) return 15;
  if (absLat < 30) return 5;
  if (absLat < 45) return -5;
  if (absLat < 55) return -15;
  if (absLat < 65) return -25;
  return -35;
}

/* ── Mount type options ───────────────────────────────────────────────── */
const MOUNT_OPTIONS: {
  key: AtomicSolarArray["mountType"];
  label: string;
  desc: string;
  riseC: number;
  gapMm: number;
}[] = [
  { key: "flush-bonded",       label: "Bonded flush",    desc: "Bonded to roof — no air gap", riseC: 45, gapMm: 0 },
  { key: "flush-minimal-gap",  label: "Flush, small gap",desc: "Close to roof, small gap",    riseC: 35, gapMm: 15 },
  { key: "standoff-brackets",  label: "Standoff brackets",desc: "~30mm gap — common RV mount",riseC: 25, gapMm: 30 },
  { key: "tilt-rack",          label: "Tilt rack",             desc: "~75mm gap, adjustable angle",             riseC: 18, gapMm: 75 },
  { key: "portable-ground",    label: "Rigid portable",        desc: "Freestanding rigid panel — coolest",       riseC: 10, gapMm: 150 },
  { key: "blanket-ground",     label: "Solar blanket — ground",desc: "Flat blanket on ground, minimal airflow",  riseC: 35, gapMm: 5 },
  { key: "elevated-bimini",    label: "Elevated / bimini",     desc: "Boat arch or elevated frame",             riseC: 20, gapMm: 50 },
];

/* ── Shade options — unified taxonomy ────────────────────────────────── */
const SHADE_OPTIONS: { key: AtomicSolarArray["shadeRisk"]; label: string; pct: number }[] = [
  { key: "none",     label: "None",     pct: 0  },
  { key: "light",    label: "Light",    pct: 2  },
  { key: "moderate", label: "Moderate", pct: 8  },
  { key: "heavy",    label: "Heavy",    pct: 15 },
];

/* ── Soiling options — aligned with SOILING_LOSSES ───────────────────── */
const SOILING_OPTIONS: { key: AtomicSolarArray["soilingLevel"]; label: string; lossPct: number; desc: string }[] = [
  { key: "clean",     label: "Clean climate",     lossPct: 2,  desc: "Rain-washed regularly, minimal dust" },
  { key: "average",   label: "Average road dust",  lossPct: 6,  desc: "Occasional dust, some road grime" },
  { key: "dusty-red", label: "Red dirt / heavy",   lossPct: 12, desc: "Outback, gravel roads, industrial dust" },
  { key: "coastal",   label: "Coastal salt",       lossPct: 9,  desc: "Sea spray residue — fresh-water rinse needed" },
];

/* ── Panel technology options ────────────────────────────────────────── */
const TECH_OPTIONS: { key: PanelTechnology; label: string; coeff: number }[] = [
  { key: "perc",      label: "Mono PERC",                  coeff: 0.38 },
  { key: "n-type",    label: "N-Type Mono (e.g. 16BB)",   coeff: 0.29 },
  { key: "topcon",    label: "TOPCon",                      coeff: 0.31 },
  { key: "hjt",       label: "HJT / Heterojunction",        coeff: 0.26 },
  { key: "poly",      label: "Polycrystalline",             coeff: 0.47 },
  { key: "thin-film", label: "Thin-film CdTe",              coeff: 0.32 },
  { key: "flexible",  label: "Flexible / amorphous",        coeff: 0.45 },
];

/* ── Age options — aligned with AGE_LOSSES ───────────────────────────── */
const AGE_OPTIONS: { key: AtomicSolarArray["panelAge"]; label: string; lossPct: number; desc: string }[] = [
  { key: "new",      label: "New (<1 yr)",       lossPct: 0,  desc: "Factory fresh, full rated output" },
  { key: "seasoned", label: "Seasoned (1–3 yr)", lossPct: 3,  desc: "Early light-induced degradation (LID)" },
  { key: "aged",     label: "Aged (3–5 yr)",      lossPct: 8,  desc: "Noticeable fade — possible snail trails" },
  { key: "very_old", label: "Very old (>5 yr)",    lossPct: 15, desc: "Significant degradation — consider replacement" },
];

/* ── Severity helpers ────────────────────────────────────────────────── */
function lossSeverityColor(val: number, thresholdWarn: number, thresholdBad: number): string {
  if (val <= 0) return "var(--color-success)";
  if (val < thresholdWarn) return "var(--color-success)";
  if (val < thresholdBad) return "var(--color-warning)";
  return "var(--color-danger)";
}

function lossSeverityBg(val: number, thresholdWarn: number, thresholdBad: number): string {
  if (val <= 0) return "color-mix(in srgb, var(--color-success) 8%, var(--color-card))";
  if (val < thresholdWarn) return "color-mix(in srgb, var(--color-success) 8%, var(--color-card))";
  if (val < thresholdBad) return "color-mix(in srgb, var(--color-warning) 8%, var(--color-card))";
  return "color-mix(in srgb, var(--color-danger) 8%, var(--color-card))";
}

/* ── Compat row ───────────────────────────────────────────────────────── */
function CompatRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <i className={`${ok ? "ri-check-line" : "ri-close-line"} text-[10px]`} style={{ color: ok ? "var(--color-success)" : "var(--color-danger)" }} />
      <span className="text-[9px]" style={{ color: ok ? "var(--color-success)" : "var(--color-danger)" }}>{label}</span>
    </div>
  );
}

/* ── Season-aware Vmp/Voc calc for MPPT compat ──────────────────────── */
function MpptCompatCard({
  mppt, array, systemVoltage, locationLat, mountType, panelTech, seasonalAmbientC, isSelected, onSelect,
}: {
  mppt: {
    id: string; brand: string; model: string;
    maxChargeA: number; maxPvVoltage: number | null; maxPvWatts: number | null;
    linkedArrayCount?: number;
  };
  array: AtomicSolarArray;
  systemVoltage: number;
  locationLat?: number | null;
  mountType: AtomicSolarArray["mountType"];
  panelTech: PanelTechnology;
  seasonalAmbientC: number;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const minTemp = estimateMinTempFromLat(locationLat);
  const stringVoc = (array.voc ?? 0) * array.seriesCount;
  const vocCoeff = PANEL_TEMP_COEFFICIENTS[panelTech].pct * 0.85;
  const coldVoc = stringVoc * (1 + (vocCoeff / 100) * Math.abs(minTemp - 25));
  const arrayW = array.wattsPerPanel * array.qty;
  const vmp = ((array.vmp ?? 0) || (array.voc ?? 0) * 0.8) * array.seriesCount;
  const mountInfo = MOUNT_OPTIONS.find((m) => m.key === mountType);
  const heatRise = mountInfo?.riseC ?? 25;
  const panelTempForVmp = seasonalAmbientC + heatRise;
  const vmpCoeff = PANEL_TEMP_COEFFICIENTS[panelTech].pct * 0.95;
  const hotVmp = vmp * (1 - (vmpCoeff / 100) * (panelTempForVmp - 25));

  const maxPvOk = mppt.maxPvVoltage != null ? coldVoc <= mppt.maxPvVoltage : true;
  const minVmpOk = hotVmp >= systemVoltage + 5;
  const wattOk = mppt.maxPvWatts != null ? arrayW <= mppt.maxPvWatts * 1.3 : true;
  const allOk = maxPvOk && minVmpOk && wattOk;
  const mostlyOk = maxPvOk && (minVmpOk || wattOk);

  const borderColor = isSelected
    ? (allOk ? "var(--color-success)" : mostlyOk ? "var(--color-warning)" : "var(--color-danger)")
    : "var(--color-border)";

  const bg = isSelected
    ? (allOk
        ? "color-mix(in srgb, var(--color-success) 6%, var(--color-card))"
        : mostlyOk
          ? "color-mix(in srgb, var(--color-warning) 6%, var(--color-card))"
          : "color-mix(in srgb, var(--color-danger) 6%, var(--color-card))")
    : "var(--color-surface-alt)";

  return (
    <button
      onClick={onSelect}
      className="w-full flex flex-col gap-1.5 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
      style={{ background: bg, borderColor, borderWidth: isSelected ? 2 : 1 }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{mppt.brand} {mppt.model}</span>
        <div className="flex items-center gap-1.5">
          {(mppt.linkedArrayCount ?? 0) > 0 && (
            <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-card))", color: "var(--color-warning)" }}>
              <i className="ri-link-m mr-0.5" />{mppt.linkedArrayCount} linked
            </span>
          )}
          {isSelected && <i className="ri-check-line text-xs" style={{ color: allOk ? "var(--color-success)" : "var(--color-warning)" }} />}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{mppt.maxChargeA}A output</span>
        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{mppt.maxPvVoltage}V PV max</span>
        {mppt.maxPvWatts && <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{mppt.maxPvWatts}W PV</span>}
      </div>
      <div className="space-y-1 mt-1">
        <CompatRow ok={maxPvOk} label={`Cold Voc ${coldVoc.toFixed(1)}V ≤ ${mppt.maxPvVoltage}V PV max`} />
        <CompatRow ok={minVmpOk} label={`Hot Vmp ${hotVmp.toFixed(1)}V ≥ ${systemVoltage + 5}V tracking min`} />
        <CompatRow ok={wattOk} label={`Array ${arrayW}W ≤ ${mppt.maxPvWatts}W (30% overpanel ok)`} />
      </div>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════════════ */
export default function SolarArrayConfigPanel({
  array,
  systemVoltage,
  onChange,
  onLiveChange,
  onClose,
  isPreAdd,
  isInsideModal,
  locationLat,
  avgSunHours,
  regionId,
  rigType,
  selectedSeasons = [],
  realTempMeanC,
  currentForecastTempC,
  availableMpptList,
  existingArrayNames,
  wizardDefaults,
  batteryAhTotal,
  dailyLoadKwh,
  forecastYieldKwh,
  activeSystemId,
  activeSystemName,
  sizingTarget,
}: Props) {
  /* ── Progressive disclosure ────────────────────────────────────────── */
  const [advancedExpanded, setAdvancedExpanded] = useState(false);

  /* ── Seasonal scenario toggle ──────────────────────────────────────── */
  type SeasonScenario = "year-round" | "summer" | "winter" | "spring" | "autumn";
  const [seasonScenario, setSeasonScenario] = useState<SeasonScenario>("year-round");

  /* ── Smart defaults inline/modal toggles ─────────────────────────────── */
  const [showTiltDirection, setShowTiltDirection] = useState(false);
  const [showMountShadeModal, setShowMountShadeModal] = useState(false);

  /* ── Swap confirmation for controller reassignment ─────────────────── */
  const [pendingCtrlSwap, setPendingCtrlSwap] = useState<{
    newCtrlId: string | undefined;
    newCtrlLabel: string;
    oldCtrlId: string;
    oldCtrlLabel: string;
    oldCtrlArrayCount: number;
  } | null>(null);

  /* ── Smart mount default ───────────────────────────────────────────── */
  const smartMountDefault = useMemo(() => {
    if (isPortablePanel(array)) return "portable-ground" as AtomicSolarArray["mountType"];
    return getRigMountDefault(rigType);
  }, [array, rigType]);

  const smartSoilingDefault = getRegionSoilingDefault(regionId);

  /* ── Derived season profile from user's setup ─────────────────────── */
  const seasonProfile: "summer" | "winter" | "year_round" = useMemo(() => {
    if (selectedSeasons.length === 0) return "year_round";
    const hasWinter = selectedSeasons.includes("winter");
    const hasSummer = selectedSeasons.includes("summer");
    if (hasWinter && !hasSummer) return "winter";
    if (hasSummer && !hasWinter) return "summer";
    return "year_round";
  }, [selectedSeasons]);

  /* ── Local config state ────────────────────────────────────────────── */
  const [series, setSeries]         = useState(array.seriesCount);
  const [parallel, setParallel]     = useState(array.parallelCount);
  const qty = series * parallel;

  // ── Auto-suggest panel count from sizing target ──
  const [solarAutoConfigured, setSolarAutoConfigured] = useState(false);
  useEffect(() => {
    if (!solarAutoConfigured && isPreAdd && sizingTarget?.solarW && array.wattsPerPanel > 0) {
      const suggestedParallel = Math.max(1, Math.ceil(sizingTarget.solarW / array.wattsPerPanel));
      // For 12V systems, keep series at 1; for 24V, can go to 2
      const suggestedSeries = systemVoltage >= 24 ? Math.max(1, Math.min(2, Math.round(systemVoltage / (array.vmp ?? array.voc ?? 18)))) : 1;
      setSeries(suggestedSeries);
      setParallel(suggestedParallel);
      setSolarAutoConfigured(true);
    }
  }, [solarAutoConfigured, isPreAdd, sizingTarget, array.wattsPerPanel, array.vmp, array.voc, systemVoltage]);

  // Reset auto-configure when array changes
  useEffect(() => {
    setSolarAutoConfigured(false);
  }, [array.id]);

  const [name, setName]             = useState(array.name || "");
  const [isActive, setIsActive]     = useState(array.isActive !== false);
  const [panelTech, setPanelTech]   = useState<PanelTechnology>(array.panelTechnology ?? "perc");
  const [mountType, setMountType]   = useState<AtomicSolarArray["mountType"]>(array.mountType ?? smartMountDefault);
  const isPortable = isPortablePanel(array);
  const [shadeRisk, setShadeRisk]   = useState<AtomicSolarArray["shadeRisk"]>(
    isPortable ? "none" : (array.shadeRisk || "light")
  );
  const [soilingLevel, setSoilingLevel] = useState<AtomicSolarArray["soilingLevel"]>(
    isPreAdd ? (array.soilingLevel ?? smartSoilingDefault) : (array.soilingLevel ?? "average")
  );
  const [panelAge, setPanelAge]     = useState<AtomicSolarArray["panelAge"]>(array.panelAge || "new");
  const [linkedMpptId, setLinkedMpptId] = useState(array.linkedMpptId);

  /* ── Dropdown state ────────────────────────────────────────────────── */
  const [mountDropdownOpen, setMountDropdownOpen] = useState(false);
  const mountDropdownRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mountDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (mountDropdownRef.current && !mountDropdownRef.current.contains(e.target as Node)) {
        setMountDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [mountDropdownOpen]);

  /* ── Tilt auto-initialised from lat + season + mount ──────────────── */
  const recTilt    = recommendTiltAngle(locationLat, array.mounting, seasonProfile);
  const recAzimuth = recommendAzimuth(locationLat);

  const isFlatRoofRig = MOBILE_RIG_TYPES.has(rigType ?? "");

  const [tiltAngle, setTiltAngle] = useState<number | null>(() => {
    if (array.tiltAngle != null) return array.tiltAngle;
    const mount = array.mountType ?? smartMountDefault;
    if (mount === "flush-bonded" || mount === "flush-minimal-gap") return 0;
    if (mount === "standoff-brackets" && (isFlatRoofRig || MOBILE_RIG_TYPES.has((rigType ?? "van").toLowerCase()))) return 0;
    if (mount === "portable-ground") return 0;
    if (mount === "elevated-bimini") return 5;
    if ((mount === "tilt-rack") && locationLat != null) {
      const base = Math.abs(locationLat);
      const offset = seasonProfile === "winter" ? 23.5 : seasonProfile === "summer" ? -23.5 : 0;
      return Math.max(0, Math.min(90, Math.round(base + offset)));
    }
    return 0;
  });

  const [azimuth, setAzimuth] = useState<number | null>(() => {
    if (array.azimuth != null) return array.azimuth;
    if (isPreAdd && locationLat != null) return locationLat < 0 ? 0 : 180;
    return null;
  });

  const isFlatMount = mountType === "flush-bonded" || mountType === "flush-minimal-gap";
  const isManual    = array.source === "manual";
  const hasMissingSpecs = (array.voc == null || array.isc == null || array.vmp == null);

  /* ── String specs ─────────────────────────────────────────────────── */
  const stringVoc  = (array.voc ?? 0) * series;
  const stringIsc  = (array.isc ?? 0) * parallel;
  const arrayVmp   = ((array.vmp ?? 0) || (array.voc ?? 0) * 0.8) * series;
  const arrayImp   = ((array.imp ?? 0) || (array.isc ?? 0) * 0.9) * parallel;
  const totalW     = array.wattsPerPanel * qty;
  const minTemp    = estimateMinTempFromLat(locationLat);
  const vocCoeffForCold = PANEL_TEMP_COEFFICIENTS[panelTech].pct * 0.85;
  const coldVoc    = stringVoc * (1 + (vocCoeffForCold / 100) * Math.abs(minTemp - 25));

  /* ── CASCADE: build the derating context for current scenario ─────── */
  const effectiveRealTempMeanC = useMemo(() => {
    if (currentForecastTempC != null) return currentForecastTempC;
    return realTempMeanC ?? null;
  }, [currentForecastTempC, realTempMeanC]);

  const buildContext = useCallback((scenario: SeasonScenario): ArrayDeratingContext => ({
    systemType: rigType ?? "van",
    latitude: locationLat ?? null,
    avgSunHours: avgSunHours ?? null,
    selectedSeasons,
    seasonScenario: scenario,
    realTempMeanC: effectiveRealTempMeanC,
    systemVoltage,
  }), [rigType, locationLat, avgSunHours, selectedSeasons, effectiveRealTempMeanC, systemVoltage]);

  const buildArraySpec = useCallback(() => ({
    ...array,
    qty,
    seriesCount: series,
    parallelCount: parallel,
    panelTechnology: panelTech,
    mountType,
    tiltAngle: isFlatMount ? 0 : tiltAngle,
    azimuth,
    shadeRisk,
    soilingLevel,
    panelAge,
  }), [array, qty, series, parallel, panelTech, mountType, isFlatMount, tiltAngle, azimuth, shadeRisk, soilingLevel, panelAge]);

  /* ── Live derating — current scenario ───────────────────────────────── */
  const derating = useMemo(
    () => computeArrayDerating(buildArraySpec(), buildContext(seasonScenario)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qty, series, parallel, panelTech, mountType, tiltAngle, azimuth, shadeRisk, soilingLevel, panelAge, seasonScenario, locationLat, avgSunHours, rigType, effectiveRealTempMeanC, systemVoltage, selectedSeasons]
  );

  /* ── Seasonal comparison — all five scenarios ─────────────────────── */
  const seasonalComparison = useMemo(() => {
    const spec = buildArraySpec();
    return {
      year: computeArrayDerating(spec, buildContext("year-round")),
      summer: computeArrayDerating(spec, buildContext("summer")),
      winter: computeArrayDerating(spec, buildContext("winter")),
      spring: computeArrayDerating(spec, buildContext("spring")),
      autumn: computeArrayDerating(spec, buildContext("autumn")),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qty, series, parallel, panelTech, mountType, tiltAngle, azimuth, shadeRisk, soilingLevel, panelAge, locationLat, avgSunHours, rigType, effectiveRealTempMeanC, systemVoltage, selectedSeasons]);

  /* ── Season-aware ambient for MPPT compat display ────────────────── */
  const scenarioSeasonProfile: "summer" | "winter" | "year_round" = 
    seasonScenario === "summer" ? "summer" : seasonScenario === "winter" ? "winter" : "year_round";
  const scenarioAmbientC = useMemo(
    () => estimateSeasonalAmbientC(locationLat ?? null, scenarioSeasonProfile, effectiveRealTempMeanC ?? null),
    [locationLat, scenarioSeasonProfile, effectiveRealTempMeanC]
  );

  /* ── Handle mount change → auto-suggest tilt ──────────────────────── */
  const handleMountTypeChange = useCallback((newMount: AtomicSolarArray["mountType"]) => {
    setMountType(newMount);
    if (newMount === "flush-bonded" || newMount === "flush-minimal-gap") {
      setTiltAngle(0);
    } else if (newMount === "standoff-brackets" && isFlatRoofRig) {
      setTiltAngle(0);
    } else if (newMount === "elevated-bimini") {
      setTiltAngle(5);
    } else if (newMount === "portable-ground") {
      setTiltAngle(0);
    } else {
      const base = locationLat != null ? Math.abs(locationLat) : 30;
      const offset = seasonProfile === "winter" ? 23.5 : seasonProfile === "summer" ? -23.5 : 0;
      const suggested = Math.max(0, Math.min(90, Math.round(base + offset)));
      setTiltAngle(suggested);
    }
  }, [locationLat, seasonProfile, isFlatRoofRig]);

  /* ── Sync on external edit ────────────────────────────────────────── */
  const arrayIdRef = useRef(array.id);
  useEffect(() => {
    if (isPreAdd) return;
    if (array.id === arrayIdRef.current && isInsideModal) return;
    arrayIdRef.current = array.id;
    setSeries(array.seriesCount);
    setParallel(array.parallelCount);
    setName(array.name || "");
    setTiltAngle(array.tiltAngle);
    setAzimuth(array.azimuth);
    setShadeRisk(array.shadeRisk || "light");
    setLinkedMpptId(array.linkedMpptId);
    setMountType(array.mountType ?? smartMountDefault);
    setSoilingLevel(array.soilingLevel ?? "average");
    setPanelAge(array.panelAge || "new");
    setPanelTech(array.panelTechnology ?? "perc");
    setIsActive(array.isActive !== false);
  }, [array.id, array, isPreAdd, isInsideModal, smartMountDefault]);

  /* ── Save ─────────────────────────────────────────────────────────── */
  const handleApply = useCallback(() => {
    const finalName = name.trim() || `Array ${(existingArrayNames?.length ?? 0) + 1}`;
    // Derive legacy mounting from mountType for backward compatibility
    const derivedMounting = (() => {
      if (!mountType) return "roof_fixed" as const;
      if (mountType.startsWith("blanket-") || mountType === "portable-ground") return "portable" as const;
      if (mountType === "tilt-rack") return "tilt" as const;
      if (mountType === "elevated-bimini") return "ground" as const;
      return "roof_fixed" as const;
    })();
    onChange({
      ...array,
      qty,
      seriesCount: series,
      parallelCount: parallel,
      name: finalName,
      tiltAngle: isFlatMount ? 0 : tiltAngle,
      azimuth,
      shadeRisk: isPortable ? "none" : shadeRisk,
      linkedMpptId,
      mountType,
      mounting: derivedMounting,
      soilingLevel,
      panelAge,
      panelTechnology: panelTech,
      isActive,
    });
  }, [array, qty, series, parallel, name, isFlatMount, tiltAngle, azimuth, shadeRisk, linkedMpptId, mountType, soilingLevel, panelAge, panelTech, isActive, onChange, existingArrayNames]);

  /* ── When in modal mode, propagate ALL changes live so parent Save button works ── */
  useEffect(() => {
    if (!isInsideModal) return;
    const finalName = name.trim() || `Array ${(existingArrayNames?.length ?? 0) + 1}`;
    // Derive legacy mounting from mountType for backward compatibility
    const derivedMounting = (() => {
      if (!mountType) return "roof_fixed" as const;
      if (mountType.startsWith("blanket-") || mountType === "portable-ground") return "portable" as const;
      if (mountType === "tilt-rack") return "tilt" as const;
      if (mountType === "elevated-bimini") return "ground" as const;
      return "roof_fixed" as const;
    })();
    const updated = {
      ...array,
      qty,
      seriesCount: series,
      parallelCount: parallel,
      name: finalName,
      tiltAngle: isFlatMount ? 0 : tiltAngle,
      azimuth,
      shadeRisk: isPortable ? "none" : shadeRisk,
      linkedMpptId,
      mountType,
      mounting: derivedMounting,
      soilingLevel,
      panelAge,
      panelTechnology: panelTech,
      isActive,
    };
    if (onLiveChange) {
      onLiveChange(updated);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInsideModal, qty, series, parallel, name, isFlatMount, tiltAngle, azimuth, shadeRisk, linkedMpptId, mountType, soilingLevel, panelAge, panelTech, isActive]);

  const handleResetToWizardDefaults = useCallback(() => {
    if (!wizardDefaults) return;
    if (wizardDefaults.mountType) setMountType(wizardDefaults.mountType);
    if (wizardDefaults.tiltAngle != null) setTiltAngle(wizardDefaults.tiltAngle);
    if (wizardDefaults.azimuth != null) setAzimuth(wizardDefaults.azimuth);
    if (wizardDefaults.shadeRisk) setShadeRisk(wizardDefaults.shadeRisk);
    if (wizardDefaults.soilingLevel) setSoilingLevel(wizardDefaults.soilingLevel);
    if (wizardDefaults.panelAge) setPanelAge(wizardDefaults.panelAge);
    if (wizardDefaults.panelTechnology) setPanelTech(wizardDefaults.panelTechnology);
    setIsActive(true);
  }, [wizardDefaults]);

  /* ── Shade wiring advice ───────────────────────────────────────────── */
  const shadeAdvice = useMemo(() => {
    if (shadeRisk === "none" || shadeRisk === "light") {
      return { ok: true, title: "Series strings work well here", text: "Lower current = smaller cables + better MPPT efficiency.", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, var(--color-card))", border: "color-mix(in srgb, var(--color-success) 25%, var(--color-border))" };
    }
    if (series > 1 && (shadeRisk === "moderate" || shadeRisk === "heavy")) {
      return { ok: false, title: shadeRisk === "heavy" ? "High shade — series is risky" : "Moderate shade — consider parallel", text: shadeRisk === "heavy" ? `Heavy shade with ${series}S means one shaded panel kills the string.` : `Moderate shade with ${series}S — partial shade drops the whole string.`, color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, var(--color-card))", border: "color-mix(in srgb, var(--color-danger) 25%, var(--color-border))" };
    }
    return { ok: true, title: "Parallel handles shade well", text: "Shade only affects one string — the others keep producing.", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, var(--color-card))", border: "color-mix(in srgb, var(--color-success) 25%, var(--color-border))" };
  }, [shadeRisk, series]);

  /* ── Colours from theme ────────────────────────────────────────────── */
  const SOLAR_COLOR  = "var(--color-build)";
  const SOLAR_BG     = "color-mix(in srgb, var(--color-build) 6%, var(--color-card))";
  const SOLAR_BORDER = "color-mix(in srgb, var(--color-build) 25%, var(--color-border))";

  /* ── Render ────────────────────────────────────────────────────────── */
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: SOLAR_BORDER }}>
      {/* Header */}
      <div className="px-5 pt-5 pb-3 flex items-center justify-between" style={{ background: SOLAR_BG, borderBottom: `1px solid ${SOLAR_BORDER}` }}>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, var(--color-build) 12%, var(--color-card))` }}>
            <i className="ri-sun-line text-sm" style={{ color: SOLAR_COLOR }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{isPreAdd ? "Configure Solar Array" : "Solar Array Configuration"}</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {array.brand} {array.model}
              {isManual && <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, var(--color-card))", color: "var(--color-danger)" }}>unverified</span>}
              {!isActive && <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>inactive</span>}
            </p>
          </div>
        </div>
        {!isInsideModal && (
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-close-line text-sm" />
          </button>
        )}
      </div>

      {/* Specs missing warning */}
      {hasMissingSpecs && (
        <div className="mx-5 mt-4 px-3 py-2.5 rounded-xl flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-danger) 25%, var(--color-border))" }}>
          <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Panel specs incomplete</p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>Voc, Vmp, or Isc are missing. MPPT compatibility checks are estimates only. Add specs manually or search the database.</p>
          </div>
        </div>
      )}

      <div className="p-5 space-y-4">
        {/* Product identity */}
        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-2 px-3 py-2" style={{ background: "color-mix(in srgb, var(--color-build) 6%, var(--color-card))", borderBottom: "1px solid var(--color-border)" }}>
            <i className="ri-database-2-line text-xs" style={{ color: "var(--color-build)" }} />
            <p className="text-xs font-bold flex-1 truncate" style={{ color: "var(--color-ink)" }}>{array.brand} {array.model}</p>
            <p className="text-[9px] font-semibold" style={{ color: isManual ? "var(--color-ink-muted)" : "var(--color-success)" }}>
              {isManual ? "Manual entry" : "DB verified"}
            </p>
          </div>
          <div className="px-3 py-2 flex flex-wrap gap-1.5" style={{ background: "var(--color-surface-alt)" }}>
            <span className="text-[10px] font-black px-2.5 py-1.5 rounded-lg" style={{ background: SOLAR_BG, color: SOLAR_COLOR, border: `1px solid ${SOLAR_BORDER}` }}>{array.wattsPerPanel}W</span>
            {array.voc != null && <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>{array.voc}V Voc</span>}
            {array.isc != null && <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>{array.isc}A Isc</span>}
            {array.vmp != null && <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>{array.vmp}V Vmp</span>}
            {array.imp != null && <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>{array.imp}A Imp</span>}
          </div>
        </div>

        {/* Array name + series/parallel */}
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Array name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`e.g. "Roof Fixed", "Portable Blanket"`}
            className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none mb-3"
            style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />

          {/* ── Solar traffic light — inline above S/P controls ── */}
          {sizingTarget?.solarW && sizingTarget.solarW > 0 && (() => {
            const targetW = sizingTarget.solarW;
            const meetsTarget = totalW >= targetW * 0.85;
            const isOver = totalW > targetW * 1.25;
            const color = meetsTarget ? "var(--color-success)" : totalW >= targetW * 0.5 ? "var(--color-warning)" : "var(--color-danger)";
            return (
              <div className="rounded-lg p-2.5 mb-3 flex items-start gap-2.5" style={{
                background: meetsTarget
                  ? "color-mix(in srgb, var(--color-success) 7%, var(--color-surface))"
                  : totalW >= targetW * 0.5
                    ? "color-mix(in srgb, var(--color-warning) 7%, var(--color-surface))"
                    : "color-mix(in srgb, var(--color-danger) 7%, var(--color-surface))",
                border: `1.5px solid ${color}40`,
              }}>
                <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: color }}>
                  <i className={`${meetsTarget ? "ri-check-line" : totalW >= targetW * 0.5 ? "ri-alert-line" : "ri-error-warning-line"} text-[9px] text-white`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-black" style={{ color: "var(--color-ink)" }}>
                      {qty}× {array.wattsPerPanel}W = {totalW}W
                    </span>
                    <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>vs ~{targetW}W target</span>
                    {meetsTarget && !isOver && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>✓ meets target</span>
                    )}
                    {isOver && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>
                        {Math.round(((totalW / targetW) - 1) * 100)}% over
                      </span>
                    )}
                    {!meetsTarget && totalW >= targetW * 0.5 && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>
                        {Math.ceil((targetW - totalW) / array.wattsPerPanel)} more panel{Math.ceil((targetW - totalW) / array.wattsPerPanel) !== 1 ? "s" : ""} needed
                      </span>
                    )}
                    {!meetsTarget && totalW < targetW * 0.5 && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, var(--color-surface))", color: "var(--color-danger)" }}>significantly under</span>
                    )}
                  </div>
                  {sizingTarget.derivation && (
                    <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                      <i className="ri-lightbulb-flash-line mr-0.5" />{sizingTarget.derivation}
                    </p>
                  )}
                  {solarAutoConfigured && (
                    <p className="text-[9px] mt-0.5 flex items-center gap-1" style={{ color: "var(--color-success)" }}>
                      <i className="ri-sparkling-2-line" style={{ fontSize: 9 }} />
                      Auto-configured: {series}S × {parallel}P to meet target
                    </p>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                Series <InfoTip text="Panels end-to-end: adds voltage. Higher voltage = smaller cables + better MPPT tracking." />
              </label>
              <div className="flex items-center gap-2">
                <button onClick={() => setSeries((s) => Math.max(1, s - 1))} className="w-8 h-9 flex items-center justify-center rounded-lg border cursor-pointer font-bold" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)" }}>−</button>
                <div className="flex-1 px-3 py-2 rounded-lg text-sm text-center font-bold" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>{series}</div>
                <button onClick={() => setSeries((s) => Math.min(16, s + 1))} className="w-8 h-9 flex items-center justify-center rounded-lg border cursor-pointer font-bold" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)" }}>+</button>
              </div>
              <p className="text-[9px] mt-1 text-center" style={{ color: "var(--color-ink-faint)" }}>Vmp: {(((array.vmp ?? 0) || (array.voc ?? 0) * 0.8) * series).toFixed(1)}V</p>
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                Parallel <InfoTip text="Strings side-by-side: adds current. Shade on one string doesn't kill the others." />
              </label>
              <div className="flex items-center gap-2">
                <button onClick={() => setParallel((p) => Math.max(1, p - 1))} className="w-8 h-9 flex items-center justify-center rounded-lg border cursor-pointer font-bold" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)" }}>−</button>
                <div className="flex-1 px-3 py-2 rounded-lg text-sm text-center font-bold" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>{parallel}</div>
                <button onClick={() => setParallel((p) => Math.min(8, p + 1))} className="w-8 h-9 flex items-center justify-center rounded-lg border cursor-pointer font-bold" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)" }}>+</button>
              </div>
              <p className="text-[9px] mt-1 text-center" style={{ color: "var(--color-ink-faint)" }}>Isc: {(((array.isc ?? 0)) * parallel).toFixed(1)}A</p>
            </div>
          </div>
          <div className="mt-2.5 space-y-2">
            {(qty > 1 || series > 1 || parallel > 1) && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
                <div className="rounded-lg px-2.5 py-2 flex flex-col gap-0.5" style={{ background: SOLAR_BG, border: `1px solid ${SOLAR_BORDER}` }}>
                  <p className="text-[8px] font-bold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>W</p>
                  <p className="text-sm font-black" style={{ color: SOLAR_COLOR }}>{totalW}W</p>
                </div>
                <div className="rounded-lg px-2.5 py-2 flex flex-col gap-0.5" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[8px] font-bold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>VOC</p>
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{stringVoc.toFixed(1)}V</p>
                </div>
                <div className="rounded-lg px-2.5 py-2 flex flex-col gap-0.5" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[8px] font-bold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>ISC</p>
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{stringIsc.toFixed(1)}A</p>
                </div>
                <div className="rounded-lg px-2.5 py-2 flex flex-col gap-0.5" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[8px] font-bold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>VMP</p>
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{arrayVmp.toFixed(1)}V</p>
                </div>
                <div className="rounded-lg px-2.5 py-2 flex flex-col gap-0.5" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[8px] font-bold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>IMP</p>
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{arrayImp.toFixed(1)}A</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════
            CONTENT: isPreAdd (wizard) vs normal (edit in rig hub)
            ════════════════════════════════════════════════════════════════ */}
        {isPreAdd ? (
          /* ── isPreAdd: wizard "add new array" simplified view ────────── */
          <div className="space-y-4">
            {availableMpptList && availableMpptList.length > 0 && (
              <div className="rounded-xl border p-4 space-y-3" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
                <div className="flex items-center gap-2">
                  <i className="ri-charging-pile-line text-sm" style={{ color: "var(--color-success)" }} />
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Connect to a charge controller?</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 10%, var(--color-surface))", color: "var(--color-ink-faint)" }}>Optional</span>
                </div>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>A panel can only connect to one controller at a time. Leave unconnected to wire up later.</p>
                <div className="space-y-2">
                  <button
                    onClick={() => setLinkedMpptId(undefined)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                    style={{
                      background: linkedMpptId == null ? "color-mix(in srgb, var(--color-ink-faint) 6%, var(--color-surface))" : "var(--color-surface-alt)",
                      borderColor: linkedMpptId == null ? "var(--color-border)" : "var(--color-border)",
                      borderWidth: linkedMpptId == null ? 2 : 1,
                    }}
                  >
                    <div
                      className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                      style={{
                        borderColor: linkedMpptId == null ? "var(--color-ink-muted)" : "var(--color-ink-faint)",
                        background: linkedMpptId == null ? "var(--color-ink-muted)" : "transparent",
                      }}
                    >
                      {linkedMpptId == null && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>No controller — add later</p>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Panel will appear unlinked in your rig</p>
                    </div>
                  </button>
                  {availableMpptList.map((mppt) => {
                    const isSelected = linkedMpptId === mppt.id;
                    const linkedCount = mppt.linkedArrayCount ?? 0;
                    return (
                      <button
                        key={mppt.id}
                        onClick={() => setLinkedMpptId(mppt.id)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                        style={{
                          background: isSelected ? "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" : "var(--color-surface-alt)",
                          borderColor: isSelected ? "var(--color-success)" : "var(--color-border)",
                          borderWidth: isSelected ? 2 : 1,
                        }}
                      >
                        <div
                          className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                          style={{
                            borderColor: isSelected ? "var(--color-success)" : "var(--color-ink-faint)",
                            background: isSelected ? "var(--color-success)" : "transparent",
                          }}
                        >
                          {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold" style={{ color: isSelected ? "var(--color-success)" : "var(--color-ink)" }}>
                            {mppt.brand} {mppt.model}
                          </p>
                          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                            {mppt.maxChargeA}A max
                            {mppt.maxPvVoltage != null ? ` · ${mppt.maxPvVoltage}V PV max` : ""}
                            {linkedCount > 0 ? ` · ${linkedCount} array${linkedCount > 1 ? "s" : ""} already linked` : " · no arrays linked yet"}
                          </p>
                        </div>
                        {isSelected && (
                          <i className="ri-check-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: SOLAR_BORDER, background: SOLAR_BG }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <i className="ri-magic-line text-sm" style={{ color: SOLAR_COLOR }} />
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Smart defaults applied</span>
                </div>
                <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full flex items-center gap-1" style={{ background: `color-mix(in srgb, ${SOLAR_COLOR} 12%, var(--color-card))`, color: SOLAR_COLOR }}>
                  <i className="ri-pencil-line text-[8px]" /> Click to edit
                </span>
              </div>
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Based on your <strong style={{ color: "var(--color-ink)" }}>{rigType ?? "rig"}</strong>
                {regionId && <> in <strong style={{ color: "var(--color-ink)" }}>{regionId.toUpperCase().replace(/-/g, " ")}</strong></>}.
                Fine-tune these values below.
              </p>

              {/* Row 1: Tilt + Direction */}
              {isPortable ? (
                <div className="rounded-xl p-3 border" style={{ background: SOLAR_BG, borderColor: SOLAR_BORDER }}>
                  <div className="flex items-start gap-2">
                    <i className="ri-information-line text-[10px] mt-0.5" style={{ color: SOLAR_COLOR }} />
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      Portable / blanket panel — tilt and direction are managed when you set up camp
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Sizing suggestion banner */}
                  {sizingTarget?.solarW && solarAutoConfigured && (
                    <div className="rounded-lg p-2.5 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 18%, var(--color-border))" }}>
                      <i className="ri-sparkling-2-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                      <div>
                        <p className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
                          Suggested by sizing: {series}S × {parallel}P = {qty} panel{qty !== 1 ? "s" : ""}
                        </p>
                        <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                          Target ~{sizingTarget.solarW}W with {array.wattsPerPanel}W panels
                          {sizingTarget.derivation ? ` — ${sizingTarget.derivation}` : ""}
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {/* Tilt box */}
                    <button
                      onClick={() => setShowTiltDirection((s) => !s)}
                      className="relative rounded-xl p-2.5 text-left cursor-pointer transition-all hover:shadow-sm group"
                      style={{ background: "var(--color-card)", border: `1.5px solid ${SOLAR_BORDER}` }}
                      title="Click to adjust tilt and direction"
                    >
                      <p className="text-[9px] font-bold uppercase" style={{ color: SOLAR_COLOR }}>Tilt</p>
                      <div className="flex items-center gap-1 mt-0.5">
                        <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                          {tiltAngle != null ? `${tiltAngle}°` : "Auto"}
                        </p>
                        {recTilt != null && tiltAngle != null && Math.abs(tiltAngle - recTilt) <= 5 && (
                          <span className="text-[8px] font-bold px-1 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>optimal</span>
                        )}
                      </div>
                      <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <i className="ri-pencil-line text-[9px]" style={{ color: SOLAR_COLOR }} />
                      </div>
                    </button>
                    {/* Direction box */}
                    <button
                      onClick={() => setShowTiltDirection((s) => !s)}
                      className="relative rounded-xl p-2.5 text-left cursor-pointer transition-all hover:shadow-sm group"
                      style={{ background: "var(--color-card)", border: `1.5px solid ${SOLAR_BORDER}` }}
                      title="Click to adjust tilt and direction"
                    >
                      <p className="text-[9px] font-bold uppercase" style={{ color: SOLAR_COLOR }}>Direction</p>
                      <div className="flex items-center gap-1 mt-0.5">
                        <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                          {MOBILE_RIG_TYPES.has(rigType ?? "")
                            ? "Mobile — follows rig"
                            : azimuth != null
                              ? `${azimuth}°`
                              : "Equator-facing"}
                        </p>
                      </div>
                      <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <i className="ri-pencil-line text-[9px]" style={{ color: SOLAR_COLOR }} />
                      </div>
                    </button>
                  </div>

                  {/* Inline tilt + direction dials */}
                  {showTiltDirection && (
                    <div className="rounded-xl border p-3 space-y-3 animate-fade-up" style={{ background: "var(--color-card)", borderColor: SOLAR_BORDER }}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                        {isFlatMount ? (
                          <div className="rounded-xl p-4 border h-full flex flex-col justify-center" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[10px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>Tilt angle</span>
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: SOLAR_BG, color: SOLAR_COLOR }}>Locked 0°</span>
                            </div>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Flush panels are fixed flat. Consider upgrading soiling level — flat panels accumulate more dirt.</p>
                          </div>
                        ) : (
                          <TiltDialV2 value={tiltAngle} onChange={setTiltAngle} recommended={recTilt} latitude={locationLat} seasonProfile={seasonProfile} />
                        )}
                        <CompassDialV3 value={azimuth} onChange={setAzimuth} recommended={recAzimuth} disabled={tiltAngle === 0 || tiltAngle == null} latitude={locationLat} />
                      </div>
                      {recTilt != null && tiltAngle != null && !isFlatMount && (
                        (() => {
                          const latAbs = locationLat != null ? Math.abs(locationLat) : null;
                          const seasonalAngles = {
                            flat: 0,
                            summer: latAbs != null ? Math.max(0, Math.round(latAbs - 23.5)) : null,
                            year: latAbs != null ? Math.round(latAbs) : null,
                            winter: latAbs != null ? Math.min(90, Math.round(latAbs + 23.5)) : null,
                            wall: 90,
                          };
                          const entries = Object.entries(seasonalAngles).filter(([, v]) => v != null) as [string, number][];
                          let closest = entries[0]?.[0] ?? "year";
                          let minDiff = Infinity;
                          const angle = tiltAngle ?? 0;
                          for (const [key, a] of entries) {
                            const diff = Math.abs(angle - a);
                            if (diff < minDiff) { minDiff = diff; closest = key; }
                          }
                          const activePreset = closest;
                          return (
                            <div className="grid grid-cols-5 gap-1.5">
                              {[
                                { key: "flat", label: "Flat", angle: seasonalAngles.flat, icon: "ri-dashboard-line", desc: "0° — flat" },
                                { key: "summer", label: "Summer", angle: seasonalAngles.summer, icon: "ri-sun-line", desc: "Lat − 23.5°" },
                                { key: "year", label: "Year-Round", angle: seasonalAngles.year, icon: "ri-calendar-line", desc: "Latitude" },
                                { key: "winter", label: "Winter", angle: seasonalAngles.winter, icon: "ri-snowflake-line", desc: "Lat + 23.5°" },
                                { key: "wall", label: "Wall", angle: seasonalAngles.wall, icon: "ri-building-line", desc: "90° — vertical" },
                              ].map((preset) => {
                                const isActive = activePreset === preset.key;
                                const isDisabled = preset.angle == null && preset.key !== "flat" && preset.key !== "wall";
                                return (
                                  <button
                                    key={preset.key}
                                    onClick={() => preset.angle != null && setTiltAngle(preset.angle)}
                                    disabled={isDisabled}
                                    className="flex flex-col items-center gap-0.5 px-1 py-2 rounded-lg border text-center cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                                    style={{
                                      background: isActive ? "color-mix(in srgb, var(--color-build) 8%, var(--color-card))" : "var(--color-surface-alt)",
                                      borderColor: isActive ? "var(--color-build)" : "var(--color-border)",
                                      borderWidth: isActive ? 2 : 1,
                                    }}
                                  >
                                    <i className={`${preset.icon} text-xs`} style={{ color: isActive ? "var(--color-build)" : "var(--color-ink-faint)" }} />
                                    <span className="text-[9px] font-bold" style={{ color: isActive ? "var(--color-build)" : "var(--color-ink)" }}>{preset.label}</span>
                                    <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                                      {preset.angle != null ? `${preset.angle}°` : preset.desc}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()
                      )}
                      <div className="flex justify-end">
                        <button onClick={() => setShowTiltDirection(false)} className="text-[10px] font-semibold cursor-pointer flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
                          <i className="ri-arrow-up-s-line" /> Close
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Row 2: Mount + Shade — hidden for portables, managed at camp */}
              {isPortable ? (
                <div className="rounded-xl p-3 border" style={{ background: SOLAR_BG, borderColor: SOLAR_BORDER }}>
                  <div className="flex items-start gap-2">
                    <i className="ri-information-line text-[10px] mt-0.5" style={{ color: SOLAR_COLOR }} />
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      Portable / blanket panel — mount type and shade are managed when you set up camp. Shade is set to None for portables.
                    </p>
                  </div>
                </div>
              ) : (
                <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setShowMountShadeModal(true)}
                  className="relative rounded-xl p-2.5 text-left cursor-pointer transition-all hover:shadow-sm group"
                  style={{ background: "var(--color-card)", border: `1.5px solid ${SOLAR_BORDER}` }}
                  title="Click to change mount and shade"
                >
                  <p className="text-[9px] font-bold uppercase" style={{ color: SOLAR_COLOR }}>Mount</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                      {MOUNT_OPTIONS.find((m) => m.key === mountType)?.label ?? mountType}
                    </p>
                  </div>
                  <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <i className="ri-pencil-line text-[9px]" style={{ color: SOLAR_COLOR }} />
                  </div>
                </button>
                <button
                  onClick={() => setShowMountShadeModal(true)}
                  className="relative rounded-xl p-2.5 text-left cursor-pointer transition-all hover:shadow-sm group"
                  style={{ background: "var(--color-card)", border: `1.5px solid ${SOLAR_BORDER}` }}
                  title="Click to change mount and shade"
                >
                  <p className="text-[9px] font-bold uppercase" style={{ color: SOLAR_COLOR }}>Shade</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                      {SHADE_OPTIONS.find((s) => s.key === shadeRisk)?.label ?? shadeRisk}
                    </p>
                    {shadeRisk !== "none" && (
                      <span className="text-[8px] font-bold px-1 py-0.5 rounded-full" style={{ background: lossSeverityBg(SHADE_OPTIONS.find((s) => s.key === shadeRisk)?.pct ?? 0, 3, 10), color: lossSeverityColor(SHADE_OPTIONS.find((s) => s.key === shadeRisk)?.pct ?? 0, 3, 10) }}>
                        ~{SHADE_OPTIONS.find((s) => s.key === shadeRisk)?.pct ?? 0}% loss
                      </span>
                    )}
                  </div>
                  <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <i className="ri-pencil-line text-[9px]" style={{ color: SOLAR_COLOR }} />
                  </div>
                </button>
              </div>

              {/* Mount + Shade Modal */}
              {showMountShadeModal && (
                <div className="rounded-xl border p-4 space-y-4 animate-fade-up" style={{ background: "var(--color-card)", borderColor: SOLAR_BORDER }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <i className="ri-settings-3-line text-sm" style={{ color: SOLAR_COLOR }} />
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Mount &amp; Shade</p>
                    </div>
                    <button onClick={() => setShowMountShadeModal(false)} className="w-6 h-6 flex items-center justify-center rounded cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                      <i className="ri-close-line text-xs" />
                    </button>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Mount type</p>
                    <div className="grid grid-cols-2 gap-2">
                      {MOUNT_OPTIONS.map((opt) => {
                        const isSelected = mountType === opt.key;
                        const riseColor = lossSeverityColor(opt.riseC, 20, 35);
                        return (
                          <button
                            key={opt.key}
                            onClick={() => { handleMountTypeChange(opt.key); }}
                            className="flex flex-col items-start gap-1 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                            style={{ background: isSelected ? SOLAR_BG : "var(--color-surface-alt)", borderColor: isSelected ? SOLAR_BORDER : "var(--color-border)", borderWidth: isSelected ? 2 : 1 }}
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className="text-xs font-bold" style={{ color: isSelected ? SOLAR_COLOR : "var(--color-ink)" }}>{opt.label}</span>
                              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: lossSeverityBg(opt.riseC, 20, 35), color: riseColor }}>
                                +{opt.riseC}°C
                              </span>
                            </div>
                            <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{opt.desc}</span>
                            {isSelected && <i className="ri-check-line text-xs" style={{ color: SOLAR_COLOR }} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Shade risk</p>
                    <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                      {SHADE_OPTIONS.map((opt) => {
                        const isSelected = shadeRisk === opt.key;
                        const c = lossSeverityColor(opt.pct, 3, 10);
                        return (
                          <button
                            key={opt.key}
                            onClick={() => setShadeRisk(opt.key)}
                            className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                            style={{
                              background: isSelected ? "var(--color-card)" : "transparent",
                              color: isSelected ? c : "var(--color-ink-faint)",
                              border: isSelected ? `1px solid ${c}40` : "1px solid transparent",
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    {shadeAdvice && (
                      <div className="rounded-md p-2 mt-2" style={{ background: shadeAdvice.bg, border: `1px solid ${shadeAdvice.border}` }}>
                        <p className="text-[10px] font-bold" style={{ color: shadeAdvice.color }}>
                          <i className={`${shadeAdvice.ok ? "ri-check-line" : "ri-error-warning-line"} mr-1`} />
                          {shadeAdvice.title} — {shadeAdvice.text}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          </div>
        ) : (
          /* ── NORMAL: progressive disclosure — quick setup → advanced ── */
          <div className="space-y-4">
            {/* ── Controller selector — show in edit mode too ── */}
            {availableMpptList && availableMpptList.length > 0 && (
              <div className="rounded-xl border p-4 space-y-3" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
                <div className="flex items-center gap-2">
                  <i className="ri-charging-pile-line text-sm" style={{ color: "var(--color-success)" }} />
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Connect to a charge controller?</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 10%, var(--color-surface))", color: "var(--color-ink-faint)" }}>Optional</span>
                </div>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>A panel can only connect to one controller at a time. Leave unconnected to wire up later.</p>
                <div className="space-y-2">
                  <button
                    onClick={() => setLinkedMpptId(undefined)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                    style={{
                      background: linkedMpptId == null ? "color-mix(in srgb, var(--color-ink-faint) 6%, var(--color-surface))" : "var(--color-surface-alt)",
                      borderColor: linkedMpptId == null ? "var(--color-border)" : "var(--color-border)",
                      borderWidth: linkedMpptId == null ? 2 : 1,
                    }}
                  >
                    <div
                      className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                      style={{
                        borderColor: linkedMpptId == null ? "var(--color-ink-muted)" : "var(--color-ink-faint)",
                        background: linkedMpptId == null ? "var(--color-ink-muted)" : "transparent",
                      }}
                    >
                      {linkedMpptId == null && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>No controller — add later</p>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Panel will appear unlinked in your rig</p>
                    </div>
                  </button>
                  {availableMpptList.map((mppt) => {
                    const isSelected = linkedMpptId === mppt.id;
                    const linkedCount = mppt.linkedArrayCount ?? 0;
                    return (
                      <button
                        key={mppt.id}
                        onClick={() => setLinkedMpptId(mppt.id)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                        style={{
                          background: isSelected ? "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" : "var(--color-surface-alt)",
                          borderColor: isSelected ? "var(--color-success)" : "var(--color-border)",
                          borderWidth: isSelected ? 2 : 1,
                        }}
                      >
                        <div
                          className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                          style={{
                            borderColor: isSelected ? "var(--color-success)" : "var(--color-ink-faint)",
                            background: isSelected ? "var(--color-success)" : "transparent",
                          }}
                        >
                          {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold" style={{ color: isSelected ? "var(--color-success)" : "var(--color-ink)" }}>
                            {mppt.brand} {mppt.model}
                          </p>
                          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                            {mppt.maxChargeA}A max
                            {mppt.maxPvVoltage != null ? ` · ${mppt.maxPvVoltage}V PV max` : ""}
                            {linkedCount > 0 ? ` · ${linkedCount} array${linkedCount > 1 ? "s" : ""} already linked` : " · no arrays linked yet"}
                          </p>
                        </div>
                        {isSelected && (
                          <i className="ri-check-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Quick Setup ── */}
            <div className="rounded-xl border p-4 space-y-4" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Quick Setup</p>

              {/* Mount type — dropdown */}
              <div ref={mountDropdownRef} className="relative">
                <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                  Mounting type
                </label>
                <button
                  onClick={() => setMountDropdownOpen(!mountDropdownOpen)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm cursor-pointer"
                  style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                >
                  <span className="text-xs font-bold">{MOUNT_OPTIONS.find((m) => m.key === mountType)?.label ?? mountType}</span>
                  <i className={`ri-arrow-${mountDropdownOpen ? "up" : "down"}-s-line text-sm`} style={{ color: "var(--color-ink-faint)" }} />
                </button>
                {mountDropdownOpen && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 rounded-xl border shadow-lg max-h-60 overflow-y-auto" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
                    {MOUNT_OPTIONS.map((opt) => {
                      const isSelected = mountType === opt.key;
                      const riseColor = lossSeverityColor(opt.riseC, 20, 35);
                      return (
                        <button
                          key={opt.key}
                          onClick={() => { handleMountTypeChange(opt.key); setMountDropdownOpen(false); }}
                          className="w-full flex flex-col items-start gap-0.5 px-3 py-2.5 text-left cursor-pointer hover:opacity-80"
                          style={{ background: isSelected ? SOLAR_BG : "transparent" }}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-bold" style={{ color: isSelected ? SOLAR_COLOR : "var(--color-ink)" }}>{opt.label}</span>
                            <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: lossSeverityBg(opt.riseC, 20, 35), color: riseColor }}>
                              +{opt.riseC}°C
                            </span>
                          </div>
                          <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Shade risk — compact selector */}
              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                  Shade risk
                </label>
                <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                  {SHADE_OPTIONS.map((opt) => {
                    const isSelected = shadeRisk === opt.key;
                    const c = lossSeverityColor(opt.pct, 3, 10);
                    return (
                      <button
                        key={opt.key}
                        onClick={() => setShadeRisk(opt.key)}
                        className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                        style={{
                          background: isSelected ? "var(--color-card)" : "transparent",
                          color: isSelected ? c : "var(--color-ink-faint)",
                          border: isSelected ? `1px solid ${c}40` : "1px solid transparent",
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {shadeAdvice && (
                  <div className="rounded-md p-2 mt-2" style={{ background: shadeAdvice.bg, border: `1px solid ${shadeAdvice.border}` }}>
                    <p className="text-[10px] font-bold" style={{ color: shadeAdvice.color }}>
                      <i className={`${shadeAdvice.ok ? "ri-check-line" : "ri-error-warning-line"} mr-1`} />
                      {shadeAdvice.title} — {shadeAdvice.text}
                    </p>
                  </div>
                )}
              </div>

              {/* Active toggle */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Array active</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Inactive arrays excluded from power calculations</p>
                </div>
                <button
                  onClick={() => setIsActive((v) => !v)}
                  className="w-11 h-6 rounded-full relative cursor-pointer transition-all flex-shrink-0"
                  style={{ background: isActive ? SOLAR_COLOR : "var(--color-border)" }}
                >
                  <div className="absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all" style={{ left: isActive ? "calc(100% - 22px)" : "2px" }} />
                </button>
              </div>
            </div>

            {/* ── Advanced Settings Expander ── */}
            <button
              onClick={() => setAdvancedExpanded(!advancedExpanded)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl border cursor-pointer transition-all"
              style={{
                background: advancedExpanded ? SOLAR_BG : "var(--color-surface-alt)",
                borderColor: advancedExpanded ? SOLAR_BORDER : "var(--color-border)",
              }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, var(--color-build) 12%, var(--color-card))` }}>
                  <i className="ri-settings-3-line text-xs" style={{ color: SOLAR_COLOR }} />
                </div>
                <span className="text-xs font-bold" style={{ color: advancedExpanded ? SOLAR_COLOR : "var(--color-ink)" }}>Advanced Settings</span>
              </div>
              <i className={`ri-arrow-${advancedExpanded ? "up" : "down"}-s-line text-sm`} style={{ color: advancedExpanded ? SOLAR_COLOR : "var(--color-ink-faint)" }} />
            </button>

            {advancedExpanded && (
              <div className="space-y-5 pt-1">
                {/* Tilt & Direction — hidden for portable/blanket */}
                {isPortable ? (
                  <div className="rounded-xl p-4 border" style={{ background: SOLAR_BG, borderColor: SOLAR_BORDER }}>
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, var(--color-build) 12%, var(--color-card))` }}>
                        <i className="ri-information-line text-sm" style={{ color: SOLAR_COLOR }} />
                      </div>
                      <div>
                        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Portable / blanket panel</p>
                        <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                          Tilt and orientation are managed at the rig level — you position this panel manually when you set up camp.
                          Adjust your location profile's tilt and direction settings in the Identity tab for derating calculations.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>Tilt &amp; Direction</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                        {isFlatMount ? (
                          <div className="rounded-xl p-4 border h-full flex flex-col justify-center" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[10px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>Tilt angle</span>
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: SOLAR_BG, color: SOLAR_COLOR }}>Locked 0°</span>
                            </div>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Flush panels are fixed flat. Consider upgrading soiling level — flat panels accumulate more dirt.</p>
                          </div>
                        ) : (
                          <TiltDialV2 value={tiltAngle} onChange={setTiltAngle} recommended={recTilt} latitude={locationLat} seasonProfile={seasonScenario === "summer" ? "summer" : seasonScenario === "winter" ? "winter" : "year_round"} />
                        )}
                        <CompassDialV3 value={azimuth} onChange={setAzimuth} recommended={recAzimuth} disabled={tiltAngle === 0 || tiltAngle == null} latitude={locationLat} />
                      </div>
                      {!isFlatMount && (() => {
                        const latAbs = locationLat != null ? Math.abs(locationLat) : null;
                        const seasonalAngles = {
                          flat: 0,
                          summer: latAbs != null ? Math.max(0, Math.round(latAbs - 23.5)) : null,
                          year: latAbs != null ? Math.round(latAbs) : null,
                          winter: latAbs != null ? Math.min(90, Math.round(latAbs + 23.5)) : null,
                          wall: 90,
                        };
                        const entries = Object.entries(seasonalAngles).filter(([, v]) => v != null) as [string, number][];
                        let closest = entries[0]?.[0] ?? "year";
                        let minDiff = Infinity;
                        const angle = tiltAngle ?? 0;
                        for (const [key, a] of entries) {
                          const diff = Math.abs(angle - a);
                          if (diff < minDiff) { minDiff = diff; closest = key; }
                        }
                        const activePreset = closest;
                        return (
                          <div className="grid grid-cols-5 gap-1.5 mt-3">
                            {[
                              { key: "flat", label: "Flat", angle: seasonalAngles.flat, icon: "ri-dashboard-line", desc: "0° — flat" },
                              { key: "summer", label: "Summer", angle: seasonalAngles.summer, icon: "ri-sun-line", desc: "Lat − 23.5°" },
                              { key: "year", label: "Year-Round", angle: seasonalAngles.year, icon: "ri-calendar-line", desc: "Latitude" },
                              { key: "winter", label: "Winter", angle: seasonalAngles.winter, icon: "ri-snowflake-line", desc: "Lat + 23.5°" },
                              { key: "wall", label: "Wall", angle: seasonalAngles.wall, icon: "ri-building-line", desc: "90° — vertical" },
                            ].map((preset) => {
                              const isActive = activePreset === preset.key;
                              const isDisabled = preset.angle == null && preset.key !== "flat" && preset.key !== "wall";
                              return (
                                <button
                                  key={preset.key}
                                  onClick={() => preset.angle != null && setTiltAngle(preset.angle)}
                                  disabled={isDisabled}
                                  className="flex flex-col items-center gap-0.5 px-1 py-2 rounded-lg border text-center cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                                  style={{
                                    background: isActive ? "color-mix(in srgb, var(--color-build) 8%, var(--color-card))" : "var(--color-surface-alt)",
                                    borderColor: isActive ? "var(--color-build)" : "var(--color-border)",
                                    borderWidth: isActive ? 2 : 1,
                                  }}
                                >
                                  <i className={`${preset.icon} text-xs`} style={{ color: isActive ? "var(--color-build)" : "var(--color-ink-faint)" }} />
                                  <span className="text-[9px] font-bold" style={{ color: isActive ? "var(--color-build)" : "var(--color-ink)" }}>{preset.label}</span>
                                  <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                                    {preset.angle != null ? `${preset.angle}°` : preset.desc}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                      {recTilt != null && tiltAngle != null && !isFlatMount && (
                        (() => {
                          const dev = Math.abs(tiltAngle - recTilt);
                          const isOptimal = dev <= 5;
                          const isMobile = MOBILE_RIG_TYPES.has(rigType ?? "");
                          const statusColor = isOptimal ? "var(--color-success)" : dev <= 15 ? "var(--color-warning)" : "var(--color-danger)";
                          const bg = isOptimal ? "color-mix(in srgb, var(--color-success) 8%, var(--color-card))" : "color-mix(in srgb, var(--color-warning) 8%, var(--color-card))";
                          const border = isOptimal ? "color-mix(in srgb, var(--color-success) 25%, var(--color-border))" : "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))";
                          const recAzimuthDeg = recAzimuth;
                          const hasAzimuth = azimuth != null;
                          const azDev = hasAzimuth && recAzimuthDeg != null ? Math.abs((azimuth! - recAzimuthDeg + 360) % 360) : null;
                          const azDeviationCapped = azDev != null ? Math.min(azDev, 360 - azDev) : null;
                          const azIsOptimal = isMobile || azDeviationCapped == null || azDeviationCapped <= 15;
                          const seasonLabel = seasonProfile === "winter" ? "winter" : seasonProfile === "summer" ? "summer" : "year-round";
                          return (
                            <div className="rounded-lg px-3 py-2.5 flex items-start gap-2" style={{ background: bg, border: `1px solid ${border}` }}>
                              <i className={isOptimal ? "ri-sun-fill" : "ri-sun-line"} style={{ color: statusColor, fontSize: 12, marginTop: 2 }} />
                              <div className="flex-1">
                                <p className="text-[10px] font-bold" style={{ color: statusColor }}>
                                  {isOptimal ? `${tiltAngle}° tilt — optimal for ${seasonLabel}` : `${tiltAngle}° vs ${recTilt}° optimal (${seasonLabel}) — ${derating.tiltLoss}% tilt loss`}
                                </p>
                                {hasAzimuth && (
                                  <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                                    {azimuth}° facing {[
                                      [0, "North"], [45, "NE"], [90, "East"], [135, "SE"],
                                      [180, "South"], [225, "SW"], [270, "West"], [315, "NW"],
                                    ].reduce((best, [d, l]) =>
                                      Math.abs(azimuth! - (d as number)) < Math.abs(azimuth! - (best[0] as number)) ? [d, l] : best
                                    )[1]} — {isMobile ? "mobile rig (no direction penalty)" : azIsOptimal ? "optimal direction" : `${derating.azimuthLoss}% direction loss`}
                                  </p>
                                )}
                                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                                  Combined panel losses: {derating.tiltLoss + derating.azimuthLoss}% — {isOptimal && azIsOptimal ? "great setup for your latitude" : "adjust tilt or direction to recover yield"}
                                </p>
                              </div>
                              {!isOptimal && !isMobile && mountType === "tilt-rack" && (
                                <button onClick={() => setTiltAngle(recTilt)} className="text-[9px] font-bold px-2 py-1 rounded-md cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 15%, var(--color-card))", color: "var(--color-success)" }}>
                                  Set {recTilt}°
                                </button>
                              )}
                              {!isOptimal && !isMobile && mountType !== "tilt-rack" && (
                                <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-card))", color: "var(--color-warning)" }}>
                                  tilt rack needed
                                </span>
                              )}
                            </div>
                          );
                        })()
                      )}
                    </div>
                  </>
                )}

                {/* Soiling level */}
                <div>
                  <label className="text-[9px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-faint)" }}>Dirt accumulation</label>
                  <div className="grid grid-cols-2 gap-2">
                    {SOILING_OPTIONS.map((opt) => {
                      const isSelected = soilingLevel === opt.key;
                      const c = lossSeverityColor(opt.lossPct, 4, 10);
                      const bg = isSelected ? lossSeverityBg(opt.lossPct, 4, 10) : "var(--color-card)";
                      return (
                        <button
                          key={opt.key}
                          onClick={() => setSoilingLevel(opt.key)}
                          className="flex flex-col items-start gap-1 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                          style={{ background: bg, borderColor: isSelected ? c : "var(--color-border)", borderWidth: isSelected ? 2 : 1 }}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold" style={{ color: isSelected ? c : "var(--color-ink)" }}>{opt.label}</span>
                            {isSelected && <i className="ri-check-line text-xs" style={{ color: c }} />}
                          </div>
                          <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{opt.desc}</span>
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: lossSeverityBg(opt.lossPct, 4, 10), color: c }}>~{opt.lossPct}% yield loss</span>
                        </button>
                      );
                    })}
                  </div>
                  {isFlatMount && (
                    <div className="rounded-md p-2 mt-2" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" }}>
                      <p className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>
                        <i className="ri-error-warning-line mr-1" />
                        Flat panels accumulate more dirt. Consider upgrading soiling setting by one level.
                      </p>
                    </div>
                  )}
                </div>

                {/* Panel age */}
                <div>
                  <label className="text-[9px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-faint)" }}>Panel age</label>
                  <div className="grid grid-cols-2 gap-2">
                    {AGE_OPTIONS.map((opt) => {
                      const isSelected = panelAge === opt.key;
                      const c = lossSeverityColor(opt.lossPct, 3, 10);
                      const bg = isSelected ? lossSeverityBg(opt.lossPct, 3, 10) : "var(--color-card)";
                      return (
                        <button
                          key={opt.key}
                          onClick={() => setPanelAge(opt.key)}
                          className="flex flex-col items-start gap-1 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                          style={{ background: bg, borderColor: isSelected ? c : "var(--color-border)", borderWidth: isSelected ? 2 : 1 }}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold" style={{ color: isSelected ? c : "var(--color-ink)" }}>{opt.label}</span>
                            {isSelected && <i className="ri-check-line text-xs" style={{ color: c }} />}
                          </div>
                          <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{opt.desc}</span>
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: lossSeverityBg(opt.lossPct, 3, 10), color: c }}>~{opt.lossPct}% degradation</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Season scenario + yield analysis */}
                <div className="space-y-4">
                  <div className="border-t pt-4" style={{ borderColor: "var(--color-border)" }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>Yield scenario &amp; seasonal cascade</p>
                  </div>

                  {/* Seasonal scenario selector */}
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Active scenario</p>
                      <InfoTip text="Changing season updates ambient temperature, sun hours, optimal tilt, and heat rise — cascading through every calculation." />
                    </div>
                    <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                      {([
                        { key: "year-round" as SeasonScenario, label: "Year-round", icon: "ri-calendar-line", color: SOLAR_COLOR },
                        { key: "summer" as SeasonScenario, label: "Summer", icon: "ri-sun-fill", color: "var(--color-season-summer)" },
                        { key: "winter" as SeasonScenario, label: "Winter", icon: "ri-snowy-line", color: "var(--color-season-winter)" },
                        { key: "spring" as SeasonScenario, label: "Spring", icon: "ri-flower-line", color: "var(--color-season-spring)" },
                        { key: "autumn" as SeasonScenario, label: "Autumn", icon: "ri-leaf-line", color: "var(--color-season-autumn)" },
                      ]).map((s) => (
                        <button
                          key={s.key}
                          onClick={() => setSeasonScenario(s.key)}
                          className="flex-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 transition-all"
                          style={{
                            background: seasonScenario === s.key ? "var(--color-card)" : "transparent",
                            color: seasonScenario === s.key ? s.color : "var(--color-ink-faint)",
                            border: seasonScenario === s.key ? "1px solid var(--color-border)" : "1px solid transparent",
                          }}
                        >
                          <i className={s.icon} />
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="mt-1.5 px-3 py-1.5 rounded-lg flex items-center gap-1.5" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                      <i className="ri-information-line text-[10px] flex-shrink-0" style={{ color: SOLAR_COLOR }} />
                      <p className="text-[9px] flex-1" style={{ color: "var(--color-ink-muted)" }}>
                        {derating.psh.toFixed(1)}h PSH · {derating.notes.ambientC}°C ambient · {Math.round(derating.panelTempC)}°C panel · {PANEL_TEMP_COEFFICIENTS[panelTech].pct}%/°C ({panelTech.toUpperCase()}) · Optimal {derating.notes.optimalTilt}° ({seasonScenario})
                      </p>
                      {currentForecastTempC != null && (
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 15%, var(--color-card))", color: "var(--color-success)" }}>
                          <i className="ri-wifi-line mr-0.5" />Live temp
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Yield cards */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl p-3 text-center" style={{ background: SOLAR_BG, border: `2px solid ${SOLAR_BORDER}` }}>
                      <p className="text-lg font-black" style={{ color: SOLAR_COLOR }}>{derating.instantPeakW}W</p>
                      <p className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>DC peak</p>
                    </div>
                    <div className="rounded-xl p-3 text-center" style={{ background: "color-mix(in srgb, var(--color-success) 8%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-border))" }}>
                      <p className="text-lg font-black" style={{ color: "var(--color-success)" }}>{derating.bestCaseKwh.toFixed(2)}</p>
                      <p className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>Panel out (kWh)</p>
                    </div>
                    <div className="rounded-xl p-3 text-center" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                      <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{derating.realisticKwh.toFixed(2)}</p>
                      <p className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>Realistic (kWh)</p>
                    </div>
                  </div>

                  {derating.totalLossPct > 60 && (
                    <div className="px-3 py-2 rounded-lg flex items-center gap-2" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-danger) 25%, var(--color-border))" }}>
                      <i className="ri-alert-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                      <p className="text-[10px] font-semibold" style={{ color: "var(--color-danger)" }}>
                        {derating.totalLossPct}% total losses — severe. Consider better mount, cleaning panels, or upgrading panel tech.
                      </p>
                    </div>
                  )}
                </div>

                {/* Core analysis — health score, loss breakdown, annual yield, recommendations */}
                <SolarAnalysisPanel
                  derating={derating}
                  seasonalComparison={seasonalComparison}
                  selectedSeasons={selectedSeasons}
                  seasonProfile={seasonProfile}
                  isMobile={MOBILE_RIG_TYPES.has(rigType ?? "")}
                  tiltAngle={tiltAngle}
                  mountType={mountType}
                  solarColor={SOLAR_COLOR}
                  solarBg={SOLAR_BG}
                  solarBorder={SOLAR_BORDER}
                />

                {/* Live array specs */}
                <div className="rounded-xl p-3" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Live array specs</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "Array Vmp", value: `${arrayVmp.toFixed(1)}V`, sub: "operating" },
                      { label: "Array Voc", value: `${stringVoc.toFixed(1)}V`, sub: "open circuit" },
                      { label: "Array Imp", value: `${arrayImp.toFixed(1)}A`, sub: "operating" },
                      { label: "Array Isc", value: `${stringIsc.toFixed(1)}A`, sub: "short circuit" },
                    ].map((s) => (
                      <div key={s.label} className="rounded-lg p-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                        <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
                        <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{s.label} <span className="font-normal">({s.sub})</span></p>
                      </div>
                    ))}
                  </div>
                  {coldVoc > 0 && (
                    <div className="rounded-md p-2 mt-2" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))" }}>
                      <p className="text-[10px] font-semibold" style={{ color: "var(--color-warning)" }}>
                        <i className="ri-temp-cold-line mr-1" />
                        Cold Voc at {minTemp}°C = <strong>{coldVoc.toFixed(1)}V</strong> — MPPT max PV must exceed this. (Using {panelTech.toUpperCase()} Voc coeff.)
                      </p>
                    </div>
                  )}
                </div>

                {/* MPPT compat */}
                {availableMpptList && availableMpptList.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <i className="ri-plug-line text-xs" style={{ color: SOLAR_COLOR }} />
                      <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Connect to MPPT</p>
                      <InfoTip text="Vmp check uses seasonal ambient temperature — changes with scenario. Summer = hotter panels = lower Vmp. Winter = colder panels = higher Vmp." />
                    </div>
                    <div className="space-y-2">
                      {availableMpptList.map((mppt) => (
                        <MpptCompatCard
                          key={mppt.id}
                          mppt={mppt}
                          array={{ ...array, panelTechnology: panelTech }}
                          systemVoltage={systemVoltage}
                          locationLat={locationLat}
                          mountType={mountType}
                          panelTech={panelTech}
                          seasonalAmbientC={scenarioAmbientC}
                          isSelected={linkedMpptId === mppt.id}
                          onSelect={() => setLinkedMpptId(mppt.id)}
                        />
                      ))}
                    </div>
                    <p className="text-[9px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
                      <i className="ri-information-line mr-0.5" />
                      Cold Voc uses {minTemp}°C min (lat-estimated). Hot Vmp uses {Math.round(scenarioAmbientC)}°C ({seasonScenario}) ambient{currentForecastTempC != null ? " — live forecast" : ""} + mount rise. Tech: {PANEL_TEMP_COEFFICIENTS[panelTech].pct}%/°C.
                    </p>
                  </div>
                )}

                {/* Reset to wizard defaults */}
                {wizardDefaults && (
                  <div className="flex justify-end">
                    <button
                      onClick={handleResetToWizardDefaults}
                      className="text-[10px] font-semibold underline cursor-pointer whitespace-nowrap"
                      style={{ color: "var(--color-ink-faint)" }}
                    >
                      Reset to wizard defaults
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Actions — hidden when inside parent modal ── */}
        {!isInsideModal && (
          <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--color-border)" }}>
            <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
              Back
            </button>
            <button
              onClick={handleApply}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
              style={{ background: SOLAR_COLOR }}
            >
              {isPreAdd ? "Add to Rig" : "Save Changes"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}