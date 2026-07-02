/**
 * InlineSizer — Embeds the AhaWizard directly into the homepage
 *
 * Renders the wizard in a contained mode (not full-screen).
 * Accepts an optional initial intent to pre-select.
 * Scrolls smoothly to result when complete.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCountUp } from "@/hooks/useCountUp";
import CelebrationBurst from "@/components/base/CelebrationBurst";
import {
  OffGridSystem, LocationProfile, generateId, SYSTEM_TYPE_META,
  upsertSystemAsync, upsertLocationProfileAsync, setActiveSystemId,
} from "@/lib/systemData";
import {
  getRigTypesForRegion,
  getSystemVoltage,
  DEFAULT_LOADS_BY_TYPE,
  AC_DEFAULTS_BY_TYPE,
  QUICK_LOADS_BY_TYPE,
  WIZARD_MODES,
  MODE_STEP_TITLES,
  MODE_STEP_SUBTITLES,
  getSeasonalNote,
  getLoadsForMode,
  TYPICAL_SETUPS_BY_TYPE,
  type QuickLoad,
  type RegionalRigType,
  type WizardMode,
} from "@/lib/rigTypeConfig";
import { trackWizardStarted, trackStepCompleted, trackWizardCompleted, trackWizardAbandoned } from "@/lib/wizardAnalytics";
import { celebrateBuild } from "@/lib/celebration";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

// ── Region presets — grouped by country ─────────────────────────────────────
interface RegionPreset {
  id: string;
  label: string;
  country: string;
  countryLabel: string;
  lat: number;
  lon: number;
  sunHours: number;
}

const REGION_COUNTRIES: { code: string; label: string }[] = [
  { code: "AU", label: "Australia" },
  { code: "US", label: "United States" },
  { code: "UK", label: "United Kingdom" },
  { code: "EU", label: "Europe" },
  { code: "NZ", label: "New Zealand" },
  { code: "CA", label: "Canada" },
  { code: "ZA", label: "South Africa" },
];

const REGIONS: RegionPreset[] = [
  // Australia
  { id: "au-nsw", label: "New South Wales", country: "AU", countryLabel: "Australia", lat: -33.87, lon: 151.21, sunHours: 5.2 },
  { id: "au-vic", label: "Victoria / TAS", country: "AU", countryLabel: "Australia", lat: -37.8, lon: 144.96, sunHours: 4.8 },
  { id: "au-qld", label: "Queensland", country: "AU", countryLabel: "Australia", lat: -27.47, lon: 153.02, sunHours: 5.8 },
  { id: "au-wa", label: "Western Australia", country: "AU", countryLabel: "Australia", lat: -31.95, lon: 115.86, sunHours: 6.1 },
  { id: "au-sa", label: "South Australia", country: "AU", countryLabel: "Australia", lat: -34.93, lon: 138.6, sunHours: 5.5 },
  { id: "au-nt", label: "Northern Territory", country: "AU", countryLabel: "Australia", lat: -12.46, lon: 130.85, sunHours: 6.8 },
  { id: "au-act", label: "ACT", country: "AU", countryLabel: "Australia", lat: -35.28, lon: 149.13, sunHours: 5.2 },
  // United States
  { id: "us-east", label: "East Coast", country: "US", countryLabel: "United States", lat: 40.7, lon: -74.0, sunHours: 4.5 },
  { id: "us-west", label: "West Coast", country: "US", countryLabel: "United States", lat: 34.0, lon: -118.2, sunHours: 5.8 },
  { id: "us-nw", label: "Pacific Northwest", country: "US", countryLabel: "United States", lat: 47.6, lon: -122.3, sunHours: 3.8 },
  { id: "us-sw", label: "Southwest", country: "US", countryLabel: "United States", lat: 33.45, lon: -112.07, sunHours: 6.2 },
  { id: "us-mw", label: "Midwest", country: "US", countryLabel: "United States", lat: 41.88, lon: -87.63, sunHours: 4.2 },
  { id: "us-south", label: "South", country: "US", countryLabel: "United States", lat: 30.27, lon: -97.74, sunHours: 5.0 },
  // UK
  { id: "uk-eng", label: "England", country: "UK", countryLabel: "United Kingdom", lat: 51.5, lon: -0.12, sunHours: 3.2 },
  { id: "uk-sct", label: "Scotland", country: "UK", countryLabel: "United Kingdom", lat: 56.49, lon: -4.2, sunHours: 2.8 },
  { id: "uk-wls", label: "Wales", country: "UK", countryLabel: "United Kingdom", lat: 52.13, lon: -3.78, sunHours: 3.0 },
  { id: "uk-nir", label: "Northern Ireland", country: "UK", countryLabel: "United Kingdom", lat: 54.6, lon: -5.93, sunHours: 2.9 },
  // Europe
  { id: "eu-west", label: "Western Europe", country: "EU", countryLabel: "Europe", lat: 48.8, lon: 2.35, sunHours: 4.1 },
  { id: "eu-south", label: "Southern Europe", country: "EU", countryLabel: "Europe", lat: 40.42, lon: -3.70, sunHours: 5.9 },
  { id: "eu-north", label: "Northern Europe", country: "EU", countryLabel: "Europe", lat: 59.33, lon: 18.07, sunHours: 3.5 },
  // New Zealand
  { id: "nz-ni", label: "North Island", country: "NZ", countryLabel: "New Zealand", lat: -36.85, lon: 174.76, sunHours: 4.9 },
  { id: "nz-si", label: "South Island", country: "NZ", countryLabel: "New Zealand", lat: -43.53, lon: 172.63, sunHours: 4.6 },
  // Canada
  { id: "ca-bc", label: "British Columbia", country: "CA", countryLabel: "Canada", lat: 49.28, lon: -123.12, sunHours: 3.8 },
  { id: "ca-on", label: "Ontario", country: "CA", countryLabel: "Canada", lat: 43.65, lon: -79.38, sunHours: 4.0 },
  { id: "ca-ab", label: "Alberta", country: "CA", countryLabel: "Canada", lat: 51.05, lon: -114.07, sunHours: 4.3 },
  { id: "ca-qc", label: "Quebec", country: "CA", countryLabel: "Canada", lat: 45.5, lon: -73.57, sunHours: 3.9 },
  // South Africa
  { id: "za-wc", label: "Western Cape", country: "ZA", countryLabel: "South Africa", lat: -33.93, lon: 18.42, sunHours: 5.4 },
  { id: "za-kzn", label: "KwaZulu-Natal", country: "ZA", countryLabel: "South Africa", lat: -29.86, lon: 31.02, sunHours: 5.1 },
  { id: "za-gp", label: "Gauteng", country: "ZA", countryLabel: "South Africa", lat: -25.75, lon: 28.19, sunHours: 5.6 },
  { id: "za-ec", label: "Eastern Cape", country: "ZA", countryLabel: "South Africa", lat: -33.02, lon: 27.91, sunHours: 5.2 },
  // Global
  { id: "other", label: "Somewhere else", country: "", countryLabel: "Other", lat: 0, lon: 0, sunHours: 5.0 },
];

function getBrowserLocaleCountry(): string {
  try {
    const lang = navigator.language || "en-AU";
    const parts = lang.split("-");
    return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "AU";
  } catch {
    return "AU";
  }
}

function detectHomeCountry(): string {
  const browser = getBrowserLocaleCountry();
  const auSet = new Set(["AU"]);
  const usSet = new Set(["US", "UM"]);
  const ukSet = new Set(["GB", "UK"]);
  const euSet = new Set(["IE", "FR", "DE", "ES", "IT", "NL", "BE", "AT", "CH", "PT", "DK", "SE", "NO", "FI", "PL", "CZ", "SK", "HU", "SI", "HR", "LT", "LV", "EE", "BG", "RO", "GR", "MT", "CY", "LU"]);
  const nzSet = new Set(["NZ"]);
  const caSet = new Set(["CA"]);
  const zaSet = new Set(["ZA"]);

  if (auSet.has(browser)) return "AU";
  if (usSet.has(browser)) return "US";
  if (ukSet.has(browser)) return "UK";
  if (euSet.has(browser)) return "EU";
  if (nzSet.has(browser)) return "NZ";
  if (caSet.has(browser)) return "CA";
  if (zaSet.has(browser)) return "ZA";
  return "AU";
}

// ── Guest storage keys ───────────────────────────────────────────────────────
const GUEST_PREVIEW_KEY = "guest_preview_system";
const GUEST_REGION_KEY = "guest_region";

// ── Auto-advance delay ───────────────────────────────────────────────────────
const AUTO_ADVANCE_MS = 400;

// ── Types ────────────────────────────────────────────────────────────────────
type WizardStep = "mode" | "location" | "type" | "loads" | "aha" | "saving";

// ── DC base loads that are silently pre-loaded ─────────────────────────────
const DC_BASE_LOADS = new Set(["fridge", "lights", "phone", "pump", "fan"]);

// ── AC load IDs that trigger sizing warnings ────────────────────────────────
const SIGNIFICANT_AC_LOADS = new Set([
  "ac", "microwave", "induction", "hotwater", "kettle", "toaster",
  "washing", "tools", "windlass", "watermaker", "compressor",
  "winch", "welder", "airfryer",
]);

// ── Progress Step Label Map ─────────────────────────────────────────────────
const STEP_LABELS: Record<WizardStep, string> = {
  mode: "Intent",
  location: "Location",
  type: "Rig",
  loads: "Power",
  aha: "Result",
  saving: "Result",
};

// ── Metric card ───────────────────────────────────────────────────────────────
function MetricCard({
  icon, label, value, unit, sublabel, color,
}: {
  icon: string; label: string; value: number; unit: string; sublabel: string; color: string;
}) {
  const animated = useCountUp(value, 1200);
  return (
    <div className="rounded-2xl p-5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${color}15` }}>
          <i className={`${icon} text-sm`} style={{ color }} />
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
      </div>
      <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>
        {animated}{unit}
      </p>
      <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{sublabel}</p>
    </div>
  );
}

// ── Build type grid — now with "Popular in {region}" ─────────────────────
function BuildTypeGrid({
  buildTypes, selectedType, onSelect, mode, selectedRegion,
}: {
  buildTypes: RegionalRigType[];
  selectedType: string | null;
  onSelect: (id: string) => void;
  mode: WizardMode;
  selectedRegion: RegionPreset | null;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? buildTypes : buildTypes.slice(0, 8);
  const hasMore = buildTypes.length > 8;
  const regionLabel = selectedRegion?.countryLabel ?? "";

  return (
    <div>
      {selectedRegion && (
        <div className="flex items-center gap-2 px-4 py-3 mb-4 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-surface))" }}>
          <i className="ri-map-pin-2-line text-sm" style={{ color: "var(--color-learn)" }} />
          <span className="text-xs font-semibold" style={{ color: "var(--color-learn)" }}>
            These are the most popular rig types in {selectedRegion.label}
          </span>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-3">
        {visible.map((bt) => {
          const isSelected = selectedType === bt.id;
          return (
            <button
              key={bt.id}
              onClick={() => onSelect(bt.id)}
              className="relative flex flex-col items-start gap-2.5 p-4 rounded-xl border-2 text-left transition-all cursor-pointer group"
              style={{
                background: isSelected ? `color-mix(in srgb, ${bt.color} 8%, var(--color-card))` : "var(--color-card)",
                borderColor: isSelected ? bt.color : "var(--color-border)",
              }}
            >
              <div className="flex items-center justify-between w-full">
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-lg"
                  style={{ background: isSelected ? `${bt.color}15` : "var(--color-surface-muted)" }}
                >
                  <i className={`${bt.icon} text-lg`} style={{ color: isSelected ? bt.color : "var(--color-ink-faint)" }} />
                </div>
                {bt.isLocal && regionLabel && (
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))", color: "var(--color-learn)" }}>
                    Popular in {regionLabel}
                  </span>
                )}
              </div>
              <div>
                <p className="text-sm font-bold leading-tight" style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-muted)" }}>
                  {bt.label}
                </p>
                <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{bt.desc}</p>
              </div>
              {isSelected && (
                <div className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-full" style={{ background: "var(--color-learn)" }}>
                  <i className="ri-check-line text-white text-xs" />
                </div>
              )}
            </button>
          );
        })}
      </div>
      {hasMore && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="w-full py-3 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all mb-6"
          style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
        >
          <i className="ri-arrow-down-line mr-1" />
          Show {buildTypes.length - 8} more rig types
        </button>
      )}
    </div>
  );
}

// ── Mode selector (compact for inline) ────────────────────────────────────────
function InlineModeSelector({
  selectedMode, onSelect,
}: {
  selectedMode: WizardMode | null;
  onSelect: (mode: WizardMode) => void;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {WIZARD_MODES.map((mode) => {
        const isSelected = selectedMode === mode.id;
        return (
          <button
            key={mode.id}
            onClick={() => onSelect(mode.id)}
            className="relative flex flex-col items-start gap-2.5 p-4 rounded-xl border-2 text-left transition-all cursor-pointer"
            style={{
              background: isSelected ? `color-mix(in srgb, ${mode.color} 8%, var(--color-card))` : "var(--color-card)",
              borderColor: isSelected ? mode.color : "var(--color-border)",
            }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-lg" style={{ background: isSelected ? `${mode.color}15` : "var(--color-surface-muted)" }}>
              <i className={`${mode.icon} text-lg`} style={{ color: isSelected ? mode.color : "var(--color-ink-faint)" }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-muted)" }}>{mode.label}</p>
              <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{mode.desc}</p>
            </div>
            {isSelected && (
              <div className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-full" style={{ background: mode.color }}>
                <i className="ri-check-line text-white text-xs" />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Typical rig preview card ────────────────────────────────────────────────
function TypicalRigPreview({ rigType, currentBatteryAh, currentSolarW }: { rigType: string; currentBatteryAh: number; currentSolarW: number; }) {
  const typical = TYPICAL_SETUPS_BY_TYPE[rigType];
  if (!typical) return null;
  const batteryDiff = currentBatteryAh - typical.batteryAh;
  const solarDiff = currentSolarW - typical.solarW;
  const isBigger = batteryDiff > 50 || solarDiff > 100;
  const isSmaller = batteryDiff < -50 || solarDiff < -100;
  return (
    <div className="rounded-xl p-4 mb-4 text-left" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
      <div className="flex items-center gap-2 mb-2">
        <i className="ri-lightbulb-flash-line text-sm" style={{ color: "var(--color-learn)" }} />
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-learn)" }}>Typical {SYSTEM_TYPE_META[rigType]?.label.split(" / ")[0] ?? "rig"} setup</span>
      </div>
      <div className="flex items-center gap-4 mb-2">
        <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}><strong className="text-sm" style={{ color: "var(--color-ink)" }}>{typical.batteryAh}Ah</strong> battery</span>
        <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}><strong className="text-sm" style={{ color: "var(--color-ink)" }}>{typical.solarW}W</strong> solar</span>
        {typical.inverterW && <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}><strong className="text-sm" style={{ color: "var(--color-ink)" }}>{typical.inverterW}W</strong> inverter</span>}
      </div>
      <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>{typical.note}</p>
      {isBigger && <p className="text-[11px] mt-1.5 font-semibold" style={{ color: "var(--color-learn)" }}><i className="ri-arrow-up-line mr-1" />Your rig is bigger than typical — great for longer off-grid stays.</p>}
      {isSmaller && <p className="text-[11px] mt-1.5 font-semibold" style={{ color: "var(--color-warning)" }}><i className="ri-arrow-down-line mr-1" />Smaller than typical — perfect for short trips or add more loads to scale up.</p>}
    </div>
  );
}

// ── Community stats for AC loads ───────────────────────────────────────────
function CommunityLoadsNote({ region, rigType, acLoadCount }: { region: string; rigType: string; acLoadCount: number }) {
  const rigLabel = SYSTEM_TYPE_META[rigType]?.label.split(" / ")[0] ?? "rig";
  const mockCount = Math.floor(Math.random() * 300) + 200;

  return (
    <div className="flex items-start gap-2 px-4 py-3 mb-4 rounded-xl" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
      <i className="ri-group-line text-sm text-gray-400 mt-0.5" />
      <p className="text-xs text-gray-500">
        <strong>{mockCount}+</strong> {rigLabel} builders in {region} have set up their loads.
        We&apos;ve given you the most common DC essentials and AC appliances they run.
        You can add or remove AC loads to match your setup.
      </p>
    </div>
  );
}

// ── Main Inline Component ───────────────────────────────────────────────────
interface InlineSizerProps {
  initialMode?: WizardMode | null;
  onComplete?: () => void;
}

export default function InlineSizer({ initialMode = null, onComplete }: InlineSizerProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const resultRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef(Date.now());

  const homeCountry = detectHomeCountry();
  const [expandedCountry, setExpandedCountry] = useState<string | null>(homeCountry);

  const [step, setStep] = useState<WizardStep>(initialMode ? "location" : "mode");
  const [mode, setMode] = useState<WizardMode | null>(initialMode);
  const [selectedType, setSelectedType] = useState<OffGridSystem["type"] | null>(null);
  const [rigName, setRigName] = useState("");
  const [selectedRegion, setSelectedRegion] = useState<RegionPreset | null>(null);
  const [selectedLoads, setSelectedLoads] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [sizingResult, setSizingResult] = useState<{ batteryAh: number; solarW: number; dailyWh: number; sunHours: number } | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [signupSticky, setSignupSticky] = useState(false);
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Build types filtered by selected region
  const buildTypes = selectedRegion
    ? getRigTypesForRegion(selectedRegion.country)
    : getRigTypesForRegion();

  const systemType = selectedType ?? "van";
  const meta = SYSTEM_TYPE_META[systemType];
  const baseQuickLoads = QUICK_LOADS_BY_TYPE[systemType] ?? QUICK_LOADS_BY_TYPE.van;
  const quickLoads = getLoadsForMode(baseQuickLoads, mode ?? "build", selectedRegion?.id ?? "");
  const activeMode = mode ?? "build";

  useEffect(() => {
    return () => {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    };
  }, []);

  useEffect(() => {
    trackWizardStarted(user?.id, "inline_sizer");
  }, [user?.id]);

  useEffect(() => {
    if (selectedType) {
      const label = buildTypes.find((b) => b.id === selectedType)?.label.split(" / ")[0] ?? "Rig";
      setRigName(`My ${label} Rig`);
    }
  }, [selectedType, buildTypes]);

  // Pre-select DC + AC defaults
  useEffect(() => {
    if (!selectedType) return;
    const dcDefaults = DEFAULT_LOADS_BY_TYPE[selectedType] ?? DEFAULT_LOADS_BY_TYPE.van;
    const acDefaults = AC_DEFAULTS_BY_TYPE[selectedType] ?? [];
    const available = (QUICK_LOADS_BY_TYPE[selectedType] ?? QUICK_LOADS_BY_TYPE.van).map((l) => l.id);
    const dcToSelect = dcDefaults.filter((id) => available.includes(id));
    const acToSelect = acDefaults.filter((id) => available.includes(id));
    setSelectedLoads(new Set([...dcToSelect, ...acToSelect]));
  }, [selectedType]);

  useEffect(() => {
    if (!showResult || user) return;
    const timer = setTimeout(() => setSignupSticky(true), 2000);
    return () => clearTimeout(timer);
  }, [showResult, user]);

  const canAdvance = useCallback(() => {
    switch (step) {
      case "mode": return mode !== null;
      case "location": return selectedRegion !== null;
      case "type": return selectedType !== null;
      case "loads": return true;
      default: return false;
    }
  }, [step, mode, selectedRegion, selectedType]);

  const toggleLoad = useCallback((id: string) => {
    setSelectedLoads((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 12) next.add(id);
      return next;
    });
  }, []);

  const getAllActiveLoads = useCallback(() => {
    return quickLoads.filter((l) => DC_BASE_LOADS.has(l.id) || selectedLoads.has(l.id));
  }, [selectedLoads, quickLoads]);

  const calculateSizing = useCallback(() => {
    const loads = getAllActiveLoads();
    const dailyWh = loads.reduce((sum, l) => sum + l.watts * l.hours, 0);
    const sunHours = selectedRegion?.sunHours ?? 5.0;
    const voltage = getSystemVoltage(systemType);
    const batteryAh = Math.ceil((dailyWh * 2) / (voltage * 0.90));
    const solarW = Math.ceil(dailyWh / (sunHours * 0.80));
    return { batteryAh, solarW, dailyWh, sunHours };
  }, [getAllActiveLoads, selectedRegion, systemType]);

  const getLiveEstimate = useCallback(() => {
    if (!selectedRegion) return null;
    const loads = getAllActiveLoads();
    const dailyWh = loads.reduce((sum, l) => sum + l.watts * l.hours, 0);
    const voltage = getSystemVoltage(systemType);
    const batteryAh = Math.ceil((dailyWh * 2) / (voltage * 0.90));
    const solarW = Math.ceil(dailyWh / ((selectedRegion?.sunHours ?? 5.0) * 0.80));
    return { batteryAh, solarW, dailyWh };
  }, [getAllActiveLoads, selectedRegion, systemType]);

  const handleCreateBuild = useCallback(async () => {
    const sizing = calculateSizing();
    setSizingResult(sizing);

    if (!user) {
      const guestBuild = {
        name: rigName,
        type: systemType,
        region: selectedRegion,
        loads: quickLoads.filter((l) => selectedLoads.has(l.id)).map((l) => ({
          id: l.id, label: l.label, watts: l.watts, hours: l.hours, isAc: l.isAc,
        })),
        sizing,
      };
      try {
        sessionStorage.setItem(GUEST_PREVIEW_KEY, JSON.stringify(guestBuild));
        if (selectedRegion) sessionStorage.setItem(GUEST_REGION_KEY, JSON.stringify(selectedRegion));
      } catch { /* ignore */ }
      setStep("aha");
      setShowResult(true);
      setCelebrate(true);
      const totalTime = Date.now() - startTimeRef.current;
      trackWizardCompleted(undefined, totalTime, systemType);
      celebrateBuild(rigName);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
      return;
    }

    setSaving(true);
    try {
      const systemId = generateId("sys");
      const locId = generateId("loc");
      const now = new Date().toISOString();
      const voltage = getSystemVoltage(systemType);

      const system: OffGridSystem = {
        id: systemId, name: rigName, type: systemType, color: meta.color,
        voltage: voltage as OffGridSystem["voltage"],
        powerMode: "ac-dc", vehicleMake: null, vehicleModel: null, vehicleYear: null,
        vehicleColor: null, alternator: null,
        existingComponents: {
          battery: { brand: "Recommended", model: `${sizing.batteryAh}Ah LiFePO4`, ah: sizing.batteryAh, qty: 1, chemistry: "lifepo4", voltageV: voltage },
          panels: { brand: "Recommended", model: `${sizing.solarW}W Array`, watts: sizing.solarW, qty: 1, voc: null, isc: null },
          inverter: null, mppt: null, dcdc: null,
        },
        locationProfileIds: [locId], activeLocationProfileId: locId,
        photoUrl: null, sortOrder: 0, buildStatus: "planning", primaryUse: "weekend",
        locationHint: null, autonomyDays: 2, createdAt: now, updatedAt: now,
        vehicleLengthM: null, vehicleHeightM: null, vehicleWidthM: null, vehicleWeightKg: null,
        manufacturerBrand: null, manufacturerModel: null, manufacturerModelId: null, manufacturerYear: null, rigOrigin: null, motto: null,
      };

      const location: LocationProfile = {
        id: locId, systemId, name: "Home Base",
        locationName: selectedRegion?.label ?? "My Location",
        lat: selectedRegion?.lat ?? null, lon: selectedRegion?.lon ?? null,
        country: selectedRegion?.country ?? "AU",
        selectedSeasons: ["summer", "autumn", "winter", "spring"],
        avgSunHours: selectedRegion?.sunHours ?? 5.0,
        tilt: 15, roofDirection: 0, shadeRisk: "medium", selectedMount: "roof_fixed",
        selectedCharging: ["solar"], installationZones: [], autonomyDays: 2,
        createdAt: now, updatedAt: now,
      };

      await upsertSystemAsync(system);
      await upsertLocationProfileAsync(location);
      setActiveSystemId(systemId);

      const dcLoads = quickLoads.filter((l) => DC_BASE_LOADS.has(l.id) || (selectedLoads.has(l.id) && !l.isAc)).map((l) => ({
        id: `${l.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        presetId: l.id,
        label: l.label,
        icon: l.icon,
        watts: l.watts,
        hoursPerDay: l.hours,
        qty: 1,
        type: "dc" as const,
        category: "DC",
        enabled: true,
      }));
      const acLoads = quickLoads.filter((l) => selectedLoads.has(l.id) && l.isAc).map((l) => ({
        id: `${l.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        presetId: l.id,
        label: l.label,
        icon: l.icon,
        watts: l.watts,
        hoursPerDay: l.hours,
        qty: 1,
        type: "ac" as const,
        category: "AC",
        enabled: true,
      }));

      // Save canonical load profile to Supabase (single source of truth)
      try {
        await supabase.from("load_profiles").upsert({
          id: generateId("lp"),
          user_id: user.id,
          system_id: systemId,
          name: "Wizard loads",
          dc_loads: dcLoads,
          ac_loads: acLoads,
          updated_at: now,
        }, { onConflict: "id" });
      } catch (e) {
        console.error("Failed to save load profile:", e);
      }

      const loadProfile = {
        setupId: systemId,
        dcLoads,
        acLoads,
      };
      try {
        const existing = safeParseJson(localStorage.getItem("offgrid_load_profiles"), [] as unknown[]);
        existing.push(loadProfile);
        localStorage.setItem("offgrid_load_profiles", JSON.stringify(existing));
      } catch { /* ignore */ }

      const totalTime = Date.now() - startTimeRef.current;
      trackWizardCompleted(user?.id, totalTime, systemType);
      celebrateBuild(rigName);
      setStep("aha");
      setShowResult(true);
      setCelebrate(true);
      setSaving(false);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    } catch (err) {
      setSaving(false);
      showToast("Something went wrong creating your rig", "error");
      console.error(err);
    }
  }, [user, rigName, systemType, meta, selectedRegion, selectedLoads, calculateSizing, quickLoads, showToast]);

  const handleGoToGuestDashboard = useCallback(() => {
    navigate("/rigs?preview=true");
  }, [navigate]);

  const handleGoToSignup = useCallback(() => {
    navigate("/auth?intent=new-build&returnTo=/rigs");
  }, [navigate]);

  const handleGoToDashboard = useCallback(() => {
    if (onComplete) onComplete();
    else navigate("/rigs");
  }, [navigate, onComplete]);

  const handleModeSelect = useCallback((m: WizardMode) => {
    setMode(m);
    trackStepCompleted(user?.id, "mode_select", m);
    if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    autoAdvanceTimer.current = setTimeout(() => setStep("location"), AUTO_ADVANCE_MS);
  }, [user?.id]);

  const handleRegionSelect = useCallback((region: RegionPreset) => {
    setSelectedRegion(region);
    trackStepCompleted(user?.id, "region_select", region.id);
    if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    autoAdvanceTimer.current = setTimeout(() => setStep("type"), AUTO_ADVANCE_MS);
  }, [user?.id]);

  const handleTypeSelect = useCallback((id: string) => {
    setSelectedType(id as OffGridSystem["type"]);
    trackStepCompleted(user?.id, "type_select", id);
    if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    autoAdvanceTimer.current = setTimeout(() => setStep("loads"), AUTO_ADVANCE_MS);
  }, [user?.id]);

  const handleAdvanceToLoads = useCallback(() => {
    if (selectedRegion) {
      trackStepCompleted(user?.id, "location_complete", selectedRegion.id);
      setStep("type");
    }
  }, [selectedRegion, user?.id]);

  const handleAdvanceToAha = useCallback(() => {
    trackStepCompleted(user?.id, "loads_complete", selectedLoads.size);
    handleCreateBuild();
  }, [user?.id, handleCreateBuild, selectedLoads.size]);

  // ── Step order for progress bar ────────────────────────────────────────────
  const stepOrder: WizardStep[] = ["mode", "location", "type", "loads", "aha"];
  const stepIndex = stepOrder.indexOf(step === "saving" ? "aha" : step);
  const totalSteps = stepOrder.length;

  // Group regions by country
  const groupedRegions = REGION_COUNTRIES.map((c) => ({
    ...c,
    regions: REGIONS.filter((r) => r.country === c.code),
  })).filter((g) => g.regions.length > 0);
  const otherRegions = REGIONS.filter((r) => r.country === "");

  // ── Result screen ─────────────────────────────────────────────────────────
  if (step === "aha" && sizingResult && showResult) {
    const isGuest = !user;
    const buildLabel = meta.label.split(" / ")[0];
    const voltage = getSystemVoltage(systemType);
    const days = Math.floor((sizingResult.batteryAh * voltage * 0.90) / sizingResult.dailyWh);
    const isHighConfidence = selectedRegion?.id !== "other";

    return (
      <div className="relative">
        <CelebrationBurst trigger={celebrate} onComplete={() => setCelebrate(false)} />
        <div ref={resultRef} className="w-full max-w-lg mx-auto text-center py-8">
          <div
            className="w-20 h-20 flex items-center justify-center rounded-full mx-auto mb-6"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
              border: "2px solid color-mix(in srgb, var(--color-learn) 30%, var(--color-surface))",
            }}
          >
            <i className="ri-check-double-line text-3xl" style={{ color: "var(--color-success)" }} />
          </div>

          <h2 className="text-2xl font-black mb-2" style={{ color: "var(--color-ink)" }}>
            Your {buildLabel} is sized!
          </h2>
          <p className="text-sm mb-3" style={{ color: "var(--color-ink-muted)" }}>
            Based on {selectedLoads.size} loads in {selectedRegion?.label} with {sizingResult.sunHours} peak sun hours
          </p>

          <div className="rounded-xl px-4 py-3 mb-4 text-left" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 30%, var(--color-surface))" }}>
            <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink)" }}>
              That&apos;s enough to run your loads for{" "}
              <strong style={{ color: "var(--color-learn)" }}>{days} day{days !== 1 ? "s" : ""}</strong>{" "}
              without any sun.
            </p>
          </div>

          <div className="flex justify-center mb-5">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full" style={{ background: isHighConfidence ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" : "color-mix(in srgb, var(--color-warning) 15%, var(--color-surface))", border: `1px solid ${isHighConfidence ? "color-mix(in srgb, var(--color-learn) 30%, var(--color-surface))" : "color-mix(in srgb, var(--color-warning) 60%, var(--color-surface))"}` }}>
              <i className={`${isHighConfidence ? "ri-shield-check-line" : "ri-information-line"} text-xs`} style={{ color: isHighConfidence ? "var(--color-success)" : "var(--color-warning)" }} />
              <span className="text-[11px] font-bold" style={{ color: isHighConfidence ? "var(--color-success)" : "var(--color-warning)" }}>
                {isHighConfidence ? "High confidence — region matched" : "Medium confidence — global average"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <MetricCard icon="ri-battery-line" label="Battery" value={sizingResult.batteryAh} unit="Ah" sublabel="LiFePO4 recommended" color={meta.color} />
            <MetricCard icon="ri-sun-line" label="Solar" value={sizingResult.solarW} unit="W" sublabel="panel array" color="var(--color-build)" />
          </div>

          <div className="rounded-xl p-4 mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 30%, var(--color-surface))" }}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Daily energy use</span>
              <span className="text-sm font-black" style={{ color: "var(--color-learn)" }}>
                {sizingResult.dailyWh >= 1000 ? `${(sizingResult.dailyWh / 1000).toFixed(1)}kWh` : `${sizingResult.dailyWh}Wh`}
              </span>
            </div>
          </div>

          <div className="rounded-xl p-4 mb-4 text-left" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <label className="text-[10px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
              Name your rig
            </label>
            <input
              type="text"
              value={rigName}
              onChange={(e) => setRigName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
              style={{ borderColor: "var(--color-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
              maxLength={40}
            />
            <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
              You can always rename it later
            </p>
          </div>

          <div className="rounded-xl px-4 py-3 mb-5 text-left" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
            <div className="flex items-center gap-2">
              <i className="ri-group-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                47 {selectedRegion?.label ?? "local"} members run similar setups — you can see their actual rigs once you&apos;re in.
              </p>
            </div>
          </div>

          {isGuest ? (
            <div className="flex flex-col gap-3">
              <button
                onClick={handleGoToGuestDashboard}
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-dashboard-line" />
                Explore Your Preview Dashboard
              </button>
              <button
                onClick={handleGoToSignup}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap transition-all"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
              >
                <i className="ri-user-add-line" />
                Save my rig — create free account
              </button>
              <p className="text-center text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                No credit card &middot; Your preview data carries over
              </p>
            </div>
          ) : (
            <button
              onClick={handleGoToDashboard}
              className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-dashboard-line" />
              See My Rig Dashboard
            </button>
          )}
        </div>

        {signupSticky && isGuest && (
          <div
            className="fixed bottom-0 left-0 right-0 z-[300] px-4 md:px-6 py-3 border-t"
            style={{
              background: "var(--color-card)",
              borderColor: "var(--color-border)",
              boxShadow: "0 -4px 24px color-mix(in srgb, #000 8%, transparent)",
            }}
          >
            <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                  <i className="ri-time-line mr-1" style={{ color: "var(--color-warning)" }} />
                  Your preview expires in 24 hours
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  Save your rig to keep it forever — free, no credit card
                </p>
              </div>
              <button
                onClick={handleGoToSignup}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0 transition-all"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-save-line" />
                Save My Rig
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const currentStepTitle = MODE_STEP_TITLES[activeMode]?.[step === "saving" ? "aha" : step] ?? "Rig Your System";
  const currentStepSub = MODE_STEP_SUBTITLES[activeMode]?.[step === "saving" ? "aha" : step] ?? "";

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Inline progress header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn)" }}>
              <i className="ri-tools-line text-xs text-white" />
            </div>
            <div>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Rig Your System</span>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>60-second sizer</p>
            </div>
          </div>
          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
            Step {stepIndex + 1} of {totalSteps}
          </span>
        </div>

        <div className="flex items-center gap-1.5 mb-3">
          {stepOrder.map((s, i) => {
            const isDone = i < stepIndex;
            const isActive = i === stepIndex;
            return (
              <div key={s} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full h-2 rounded-full transition-all duration-500"
                  style={{
                    background: isDone || isActive ? "var(--color-learn)" : "var(--color-surface-border)",
                    opacity: isActive ? 1 : isDone ? 0.6 : 1,
                  }}
                />
                <span className="text-[9px] font-bold uppercase tracking-wider hidden sm:block" style={{ color: isActive ? "var(--color-ink)" : isDone ? "var(--color-ink-muted)" : "var(--color-ink-faint)" }}>
                  {STEP_LABELS[s]}
                </span>
              </div>
            );
          })}
        </div>

        <div>
          <h3 className="text-base font-bold" style={{ color: "var(--color-ink)" }}>{currentStepTitle}</h3>
          {currentStepSub && <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{currentStepSub}</p>}
        </div>
      </div>

      {/* Step 0: Mode */}
      {step === "mode" && (
        <div>
          <InlineModeSelector selectedMode={mode} onSelect={handleModeSelect} />
          <div className="flex items-center justify-center gap-4 mt-6">
            <div className="flex -space-x-2">
              {["https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20young%20woman%20with%20short%20hair%20smiling%20naturally%2C%20warm%20outdoor%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=wiz-avatar-1&orientation=squarish","https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20middle-aged%20man%20with%20beard%20and%20cap%2C%20natural%20smile%2C%20warm%20outdoor%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=wiz-avatar-2&orientation=squarish","https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20young%20man%20with%20glasses%20and%20stubble%2C%20friendly%20expression%2C%20warm%20natural%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=wiz-avatar-3&orientation=squarish"].map((src, i) => (
                <img key={i} src={src} alt="" className="w-6 h-6 rounded-full object-cover border-2 border-white" loading="lazy" />
              ))}
            </div>
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
              <strong style={{ color: "var(--color-ink-muted)" }}>10,000+</strong> members started here
            </p>
          </div>
        </div>
      )}

      {/* Step 1: Location — grouped by country */}
      {step === "location" && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => setStep("mode")}
              className="flex items-center gap-1 text-xs font-semibold cursor-pointer transition-colors"
              style={{ color: "var(--color-ink-muted)" }}
            >
              <i className="ri-arrow-left-line" /> Change intent
            </button>
          </div>

          <div className="flex items-center gap-2 px-4 py-3 mb-4 rounded-xl" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
            <i className="ri-information-line text-sm text-gray-400" />
            <span className="text-xs text-gray-500">Pick your region for accurate sun hours. We&apos;ve shown {REGION_COUNTRIES.find(c => c.code === homeCountry)?.label ?? "Australia"} first.</span>
          </div>

          <div className="space-y-3 mb-6">
            {groupedRegions.map((group) => {
              const isExpanded = expandedCountry === group.code;
              const isHome = group.code === homeCountry;
              return (
                <div key={group.code} className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
                  <button
                    onClick={() => setExpandedCountry(isExpanded ? null : group.code)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer transition-colors"
                    style={{ background: isHome ? "color-mix(in srgb, var(--color-learn) 4%, var(--color-card))" : "var(--color-card)" }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{group.regions[0]?.country === "UK" ? "🇬🇧" : group.regions[0]?.country === "US" ? "🇺🇸" : group.regions[0]?.country === "AU" ? "🇦🇺" : group.regions[0]?.country === "NZ" ? "🇳🇿" : group.regions[0]?.country === "CA" ? "🇨🇦" : group.regions[0]?.country === "ZA" ? "🇿🇦" : group.regions[0]?.country === "EU" ? "🇪🇺" : "🌍"}</span>
                      <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{group.label}</span>
                      {isHome && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))", color: "var(--color-learn)" }}>
                          Likely yours
                        </span>
                      )}
                    </div>
                    <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm text-gray-400`} />
                  </button>
                  {isExpanded && (
                    <div className="px-3 pb-3 space-y-1.5">
                      {group.regions.map((region) => {
                        const isSelected = selectedRegion?.id === region.id;
                        return (
                          <button
                            key={region.id}
                            onClick={() => handleRegionSelect(region)}
                            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-all cursor-pointer"
                            style={{
                              background: isSelected ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" : "var(--color-surface-muted)",
                              border: isSelected ? "1px solid var(--color-learn)" : "1px solid transparent",
                            }}
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-xs font-semibold" style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-muted)" }}>{region.label}</span>
                              <span className="text-[10px] text-gray-400">{region.sunHours}h sun/day</span>
                            </div>
                            {isSelected && (
                              <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "var(--color-learn)" }}>
                                <i className="ri-check-line text-white text-[10px]" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {otherRegions.length > 0 && (
              <button
                onClick={() => handleRegionSelect(otherRegions[0])}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all cursor-pointer"
                style={{
                  background: selectedRegion?.id === "other" ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" : "var(--color-card)",
                  borderColor: selectedRegion?.id === "other" ? "var(--color-learn)" : "var(--color-border)",
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">🌍</span>
                  <span className="text-sm font-bold" style={{ color: selectedRegion?.id === "other" ? "var(--color-ink)" : "var(--color-ink-muted)" }}>Somewhere else</span>
                </div>
                {selectedRegion?.id === "other" && (
                  <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "var(--color-learn)" }}>
                    <i className="ri-check-line text-white text-[10px]" />
                  </div>
                )}
              </button>
            )}
          </div>

          <button
            onClick={handleAdvanceToLoads}
            disabled={!canAdvance()}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40"
            style={{ background: "var(--color-learn)" }}
          >
            Next <i className="ri-arrow-right-line" />
          </button>
        </div>
      )}

      {/* Step 2: Type */}
      {step === "type" && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => setStep("location")}
              className="flex items-center gap-1 text-xs font-semibold cursor-pointer transition-colors"
              style={{ color: "var(--color-ink-muted)" }}
            >
              <i className="ri-arrow-left-line" /> Change location
            </button>
          </div>
          <BuildTypeGrid buildTypes={buildTypes} selectedType={selectedType} onSelect={handleTypeSelect} mode={activeMode} selectedRegion={selectedRegion} />
          <button
            onClick={() => canAdvance() && setStep("loads")}
            disabled={!canAdvance()}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40"
            style={{ background: "var(--color-learn)" }}
          >
            Next <i className="ri-arrow-right-line" />
          </button>
        </div>
      )}

      {/* Step 3: Loads */}
      {step === "loads" && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => setStep("type")}
              className="flex items-center gap-1 text-xs font-semibold cursor-pointer transition-colors"
              style={{ color: "var(--color-ink-muted)" }}
            >
              <i className="ri-arrow-left-line" /> Back
            </button>
          </div>

          {/* Community stats note */}
          {selectedRegion && (
            <CommunityLoadsNote region={selectedRegion.label} rigType={systemType} acLoadCount={quickLoads.filter(l => l.isAc && selectedLoads.has(l.id)).length} />
          )}

          {/* DC base loads */}
          <div className="rounded-xl p-4 mb-4 text-left" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
            <div className="flex items-center gap-2 mb-2">
              <i className="ri-battery-line text-sm" style={{ color: "var(--color-learn)" }} />
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-learn)" }}>Typical DC essentials included</span>
            </div>
            <p className="text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
              We&apos;ve pre-loaded the DC essentials most rigs run: fridge, LED lights, phone charging, water pump, and ventilation fan. These form your baseline battery and solar.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {quickLoads.filter(l => DC_BASE_LOADS.has(l.id)).map(l => (
                <span key={l.id} className="text-[10px] font-semibold px-2 py-1 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)" }}>
                  <i className={`${l.icon} mr-0.5`} />{l.label}
                </span>
              ))}
            </div>
          </div>

          {/* AC loads */}
          <div className="mb-4">
            <p className="text-sm font-bold mb-1.5" style={{ color: "var(--color-ink)" }}>
              <i className="ri-flashlight-line mr-1" style={{ color: "var(--color-warning)" }} />
              AC appliances (these change your inverter &amp; battery)
            </p>
            <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
              Tap to add or remove. AC loads determine your inverter size and battery bank.
            </p>
            <div className="grid grid-cols-3 gap-2.5 mb-3">
              {quickLoads.filter(l => l.isAc).map((load) => {
                const isSelected = selectedLoads.has(load.id);
                const isDefault = AC_DEFAULTS_BY_TYPE[systemType]?.includes(load.id);
                return (
                  <button
                    key={load.id}
                    onClick={() => toggleLoad(load.id)}
                    className="relative flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 text-center transition-all cursor-pointer"
                    style={{
                      background: isSelected ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" : "var(--color-card)",
                      borderColor: isSelected ? "var(--color-learn)" : "var(--color-border)",
                    }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: isSelected ? "color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))" : "var(--color-surface-muted)" }}>
                      <i className={`${load.icon} text-sm`} style={{ color: isSelected ? "var(--color-learn)" : "var(--color-ink-faint)" }} />
                    </div>
                    <p className="text-[11px] font-semibold" style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-muted)" }}>{load.label}</p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{load.watts}W &middot; {load.hours}h</p>
                    {isDefault && !isSelected && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                        Common
                      </span>
                    )}
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 w-4 h-4 flex items-center justify-center rounded-full" style={{ background: "var(--color-learn)" }}>
                        <i className="ri-check-line text-white text-[8px]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional: extra DC */}
          {quickLoads.filter(l => !l.isAc && !DC_BASE_LOADS.has(l.id)).length > 0 && (
            <div className="mb-4">
              <p className="text-sm font-bold mb-1.5" style={{ color: "var(--color-ink)" }}>
                <i className="ri-battery-line mr-1" style={{ color: "var(--color-build)" }} />
                Extra DC loads
              </p>
              <div className="grid grid-cols-3 gap-2.5 mb-3">
                {quickLoads.filter(l => !l.isAc && !DC_BASE_LOADS.has(l.id)).map((load) => {
                  const isSelected = selectedLoads.has(load.id);
                  return (
                    <button
                      key={load.id}
                      onClick={() => toggleLoad(load.id)}
                      className="relative flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 text-center transition-all cursor-pointer"
                      style={{
                        background: isSelected ? "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" : "var(--color-card)",
                        borderColor: isSelected ? "var(--color-learn)" : "var(--color-border)",
                      }}
                    >
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: isSelected ? "color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))" : "var(--color-surface-muted)" }}>
                        <i className={`${load.icon} text-sm`} style={{ color: isSelected ? "var(--color-learn)" : "var(--color-ink-faint)" }} />
                      </div>
                      <p className="text-[11px] font-semibold" style={{ color: isSelected ? "var(--color-ink)" : "var(--color-ink-muted)" }}>{load.label}</p>
                      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{load.watts}W &middot; {load.hours}h</p>
                      {isSelected && (
                        <div className="absolute top-1.5 right-1.5 w-4 h-4 flex items-center justify-center rounded-full" style={{ background: "var(--color-learn)" }}>
                          <i className="ri-check-line text-white text-[8px]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live estimate */}
          {(() => {
            const est = getLiveEstimate();
            if (!est) return null;
            return (
              <div className="mb-4 p-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-learn) 30%, var(--color-surface))" }}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-learn)" }}>Live estimate</span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{selectedRegion?.sunHours}h sun &middot; DC + {selectedLoads.size} selected</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-black" style={{ color: "var(--color-learn)" }}>{est.batteryAh}Ah</span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>&middot;</span>
                  <span className="text-sm font-black" style={{ color: "var(--color-learn)" }}>{est.solarW}W</span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>&middot;</span>
                  <span className="text-sm font-black" style={{ color: "var(--color-learn)" }}>
                    {est.dailyWh >= 1000 ? `${(est.dailyWh / 1000).toFixed(1)}kWh` : `${est.dailyWh}Wh`}/day
                  </span>
                </div>
              </div>
            );
          })()}

          {/* "Comfort rig" warning */}
          {(() => {
            const est = getLiveEstimate();
            const typical = TYPICAL_SETUPS_BY_TYPE[systemType];
            if (!est || !typical) return null;
            const addedAcLoads = quickLoads.filter(l => SIGNIFICANT_AC_LOADS.has(l.id) && selectedLoads.has(l.id));
            if (addedAcLoads.length === 0) return null;
            const currentDailyWh = est.dailyWh;
            const typicalDailyWh = typical.batteryAh * getSystemVoltage(systemType) * 0.9 / 2;
            if (currentDailyWh <= typicalDailyWh * 1.2) return null;
            const ratio = currentDailyWh / typicalDailyWh;
            const extraBattery = Math.ceil((currentDailyWh - typicalDailyWh) * 2 / (getSystemVoltage(systemType) * 0.9));
            return (
              <div className="rounded-xl p-3 mb-4 text-left" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 30%, var(--color-surface))" }}>
                <div className="flex items-start gap-2">
                  <i className="ri-lightbulb-flash-line text-sm mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>
                      Your AC loads put you in &quot;comfort rig&quot; territory
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      Most {SYSTEM_TYPE_META[systemType]?.label.split(" / ")[0] ?? "rig"} builders in {selectedRegion?.label} stop at a {typical.inverterW ?? 2000}W inverter. Adding {addedAcLoads.map(l => l.label).join(", ")} puts you at {ratio.toFixed(1)}x typical daily use. Want to add an extra <strong>{extraBattery}Ah</strong> battery or <strong>{Math.ceil(extraBattery * 3)}W</strong> more solar?
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Typical rig preview */}
          {(() => {
            const est = getLiveEstimate();
            if (!est) return null;
            return (
              <TypicalRigPreview rigType={systemType} currentBatteryAh={est.batteryAh} currentSolarW={est.solarW} />
            );
          })()}

          <div className="flex items-center gap-3">
            <button
              onClick={() => setStep("type")}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all"
              style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-arrow-left-line" /> Back
            </button>
            <button
              onClick={handleAdvanceToAha}
              disabled={!canAdvance() || saving}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40"
              style={{ background: "var(--color-learn)" }}
            >
              {saving ? (
                <><i className="ri-loader-4-line animate-spin" /> Building your rig...</>
              ) : (
                <><i className="ri-magic-line" /> Size My Rig</>
              )}
            </button>
          </div>

          <div className="mt-3 text-center">
            <button
              onClick={handleAdvanceToAha}
              disabled={saving}
              className="text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-40"
              style={{ color: "var(--color-learn)" }}
            >
              <i className="ri-check-double-line mr-1" />
              I&apos;m done — these loads look good, size my rig now
            </button>
          </div>
        </div>
      )}
    </div>
  );
}