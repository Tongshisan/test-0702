/**
 * NewRigWizard — 6-step rig creation wizard
 *
 * Architecture (6 macro steps):
 *   1. Location      — where you travel → solar yield / PSH
 *   2. Season        — when + how long → load defaults / battery sizing
 *   3. Rig Type      — what you're building → voltage, load presets
 *   4. Loads         — what you power → demand calc (context-aware from 1+2)
 *   5. Components    — how you power it (adaptive: recommend / gap-fill / audit)
 *   6. Outcome       — goal-resolution screen (framed through intent)
 *
 * No triad. No mode selector inside the wizard.
 * Mode + intent come from the entry flow (HaveSelector → GoalSelector → BridgePage).
 */

import { useState, useCallback, useEffect, useRef, useMemo, Suspense, lazy } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";
import type { User } from "@supabase/supabase-js";

import {
  OffGridSystem,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";
import { getSeasonAwareDefaults, getLoadDefaults, scaleSegmentsToHours, getSeasonalMinutes, getUseDefaults } from "@/components/feature/wizard/loads/utils";
import { computeWorstCaseSeasonWh, computeRealisticPeakLoad, calculateRig } from "@/components/feature/wizard/loads/calcEngine";
import { bridgeWizardLoadsToProfile } from "@/lib/wizardLoadsBridge";
import {
  getRigTypesForRegion, getSystemVoltage,
  DEFAULT_LOADS_BY_TYPE, AC_DEFAULTS_BY_TYPE,
  QUICK_LOADS_BY_TYPE, getLoadsForMode, getDefaultSelectedLoads,
  type QuickLoad,
} from "@/lib/rigTypeConfig";
import { type SeasonKey, getCurrentSeasonForHemisphere } from "@/lib/seasonDetect";
import { applyPeriodColorsForSeason } from "@/lib/palette";

import { getWorstMonthInSeasons, type SolarProfile } from "@/lib/solarApi";
import { computeDeratingFactors, type BatteryChemistry } from "@/lib/solarEngine";
import { computeTripAwareSolarW, getAcOverhead } from "@/lib/solarCapacity";
import { useDraftRig } from "@/hooks/useDraftRig";
import { useWizardAnalytics } from "@/hooks/useWizardAnalytics";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useWizardClimate } from "@/hooks/useWizardClimate";
import { useWizardDraftRig } from "@/hooks/useWizardDraftRig";

import WizardLifestyleStep, { type LifestyleProfile } from "./wizard/WizardLifestyleStep";
const WizardLocationStep = lazy(() => import("./wizard/WizardLocationStep"));
const WizardSeasonLifestyleMergedStep = lazy(() => import("./wizard/WizardSeasonLifestyleMergedStep"));
const WizardRigTypeStep = lazy(() => import("./wizard/WizardRigTypeStep"));
const LoadPlannerRig = lazy(() => import("./loadPlannerV2/LoadPlannerRig"));
const RigComponentsTab = lazy(() => import("@/pages/rig-hub/components/RigComponentsTab"));
const RigLoadsTab = lazy(() => import("@/pages/rig-hub/components/RigLoadsTab"));
const WizardOutcomeStep = lazy(() => import("./wizard/WizardOutcomeStep"));
import { EMPTY_INVENTORY, type AtomicInventory } from "@/lib/atomicComponents";
import { warmSessionCache } from "@/lib/fetchAllProducts";
import WizardCrunching from "./wizard/WizardCrunching";
import WizardShell from "./wizard/WizardShell";
import WizardErrorBoundary from "./wizard/WizardErrorBoundary";
import { type RegionPreset, REGIONS, REGION_COUNTRIES, detectHomeCountry } from "@/lib/wizardShared";
import { getModelById, type ManufacturerModel } from "@/lib/manufacturerModels";
import type { WizardIntent } from "@/lib/wizardIntentCopy";
import type { HaveType } from "@/pages/new-rig/components/HaveSelector";
import WizardStepTransition from "./wizard/WizardStepTransition";
import LoadsStepSkeleton from "./wizard/skeletons/LoadsStepSkeleton";
import WiringStepSkeleton from "./wizard/skeletons/WiringStepSkeleton";
import OutcomeStepSkeleton from "./wizard/skeletons/OutcomeStepSkeleton";
import LocationStepSkeleton from "./wizard/skeletons/LocationStepSkeleton";
import SeasonStepSkeleton from "./wizard/skeletons/SeasonStepSkeleton";
import RigTypeStepSkeleton from "./wizard/skeletons/RigTypeStepSkeleton";

// Extracted components
import { createAndSaveRig } from "./wizard/createAndSaveRig";
import { LOAD_CATALOG, instanceFromCatalog, DEFAULT_SELECTIONS_BY_TYPE } from "./loadPlannerV2/catalog";
import { instancesToLoadItems, instancesToTimeOverrides } from "./loadPlannerV2/bridge";
import type { EditableSpec } from "./wizard/EditableSpec";
import WizardBrandStep from "./wizard/WizardBrandStep";
import WizardModelStep from "./wizard/WizardModelStep";
import WizardConfirmSpecStep from "./wizard/WizardConfirmSpecStep";

// Duration → days mappings (kept in sync with WizardSeasonLifestyleMergedStep DURATION_OPTIONS)
// autonomyDays: how many zero-solar days can I survive? Drives battery sizing.
// tripDays:     how long am I away from a wall plug? Drives solar recovery factor.
//
// Autonomy is linked to the season card duration selection:
//   weekend = 1 day (leave home fully charged, back soon)
//   week    = 2 days (a few cloudy days mid-trip)
//   fulltime = 3 days (need to ride out extended cloudy weather)
const DURATION_AUTONOMY: Record<string, number> = { weekend: 1, touring: 2, fulltime: 3, custom: 2 };
const DURATION_TRIP: Record<string, number> = { weekend: 2, touring: 7, fulltime: 365, custom: 7 };
import ScoutRigLimitGate from "./wizard/ScoutRigLimitGate";
import { useHandleFinalize } from "@/hooks/useHandleFinalize";

// Draft schema version — bump when draft shape changes to gracefully ignore old-format drafts.
const DRAFT_SCHEMA_VERSION = 2;

// Module-level ref so PluggedIn seeding fires exactly once per wizard session,
// even across re-renders of the parent component.
const _pluggedInSeeded = { current: false };

/** Validate that a parsed draft object has the expected shape for schema version 1.
 *  Returns null if the draft is malformed or from an incompatible version.
 *  This prevents crashes when old drafts with different field shapes are restored. */
function validateDraftShape(draft: unknown): Record<string, unknown> | null {
  if (!draft || typeof draft !== "object") return null;
  const d = draft as Record<string, unknown>;

  // Schema version check — if draft has an explicit version that doesn't match, reject
  const draftVersion = typeof d._schemaVersion === "number" ? d._schemaVersion : 0;
  if (draftVersion > DRAFT_SCHEMA_VERSION) return null; // future version, can't restore

  // Step must be a string
  if (typeof d.step !== "string") return null;

  // Mode must be a string matching known modes
  if (typeof d.mode !== "string" || !["plan", "gear", "prebuilt"].includes(d.mode)) return null;

  // selectedLoads must be array-like (allow both Array and serialized Set-like arrays)
  if (d.selectedLoads !== undefined && !Array.isArray(d.selectedLoads)) return null;

  // wizardV2Loads must be array if present (v2+)
  if (d.wizardV2Loads !== undefined && !Array.isArray(d.wizardV2Loads)) return null;

  // selectedSeasons must be array if present
  if (d.selectedSeasons !== undefined && !Array.isArray(d.selectedSeasons)) return null;

  // atomicInventory should be an object with arrays if present
  if (d.atomicInventory !== undefined && typeof d.atomicInventory === "object") {
    const ai = d.atomicInventory as Record<string, unknown>;
    for (const key of ["batteries", "solarArrays", "chargeControllers", "inverters", "dcdcChargers"]) {
      if (ai[key] !== undefined && !Array.isArray(ai[key])) return null;
    }
  }

  return d;
}

/* ── Step union ─────────────────────────────────────────────────── */
export type NewRigStep =
  | "location"
  | "season"
  | "rigType"
  | "loads"
  | "quickLoads"
  | "pluggedIn"
  | "rigComponents"
  | "components"
  | "brand"
  | "model"
  | "confirmSpec"
  | "outcome"
  | "saving";

/* ── Props ────────────────────────────────────────────────────────── */
interface NewRigWizardProps {
  onComplete?: () => void;
  initialMode?: "plan" | "gear" | "prebuilt";
  initialIntent?: WizardIntent;
  haveType?: HaveType | null;
  onBackToEntry?: () => void;
  /** If provided, wizard preloads all state from this existing system for editing */
  existingSystem?: OffGridSystem | null;
  /** Which step to start on when editing an existing system */
  entryStep?: NewRigStep | null;
}

/* ── Step order per mode ──────────────────────────────────────────── */
const STEP_ORDER: Record<string, NewRigStep[]> = {
  plan:     ["rigType", "location", "season", "pluggedIn", "rigComponents", "outcome", "saving"],
  gear:     ["rigType", "location", "season", "pluggedIn", "rigComponents", "outcome", "saving"],
  prebuilt: ["rigType", "location", "season", "brand", "model", "confirmSpec", "pluggedIn", "outcome", "saving"],
};

/* ── Macro step labels for the progress header ─────────────────── */
const MACRO_STEP_LABELS: Record<NewRigStep, string> = {
  location:     "Location",
  season:       "Season",
  rigType:      "Rig",
  loads:        "Loads",
  quickLoads:   "Loads",
  pluggedIn:    "Seasonal Loads",
  rigComponents: "Rig Components",
  components:   "Components",
  brand:        "Brand",
  model:        "Model",
  confirmSpec:  "Spec",
  outcome:      "Outcome",
  saving:       "Outcome",
};

/* ── Intent-aware outcome step label ─────────────────────────────── */
function getOutcomeLabel(intent: WizardIntent | null): string {
  if (!intent) return "Outcome";
  const map: Record<WizardIntent, string> = {
    plan_from_scratch: "Your system design",
    build_new_rig: "Your system design",
    already_have_gear: "Compatibility check",
    upgrade_existing: "Gap analysis",
    prebuilt_kit: "Factory vs reality",
    plan_trip: "Trip handoff",
    get_help: "Diagnostic handoff",
  };
  return map[intent] ?? "Outcome";
}

function getMeta(systemType: string) {
  return SYSTEM_TYPE_META[systemType];
}

/* ── Intent-aware outcome step label ─────────────────────────────── */
export default function NewRigWizard({
  onComplete,
  initialMode,
  initialIntent,
  haveType,
  onBackToEntry,
  existingSystem,
  entryStep,
}: NewRigWizardProps) {
  const navigate = useNavigate();
  const { user, isAnonymous } = useAuth();
  const { showToast } = useToast();
  const { saveDraft, loadDraft, deleteDraft } = useDraftRig();
  const wizardAnalytics = useWizardAnalytics();
  const homeCountry = detectHomeCountry();

  const { allRigs } = useActiveRig();
  const mode = initialMode ?? "plan";
  const intent = initialIntent ?? null;

  // ── DB-backed draft rig (anonymous auth for guests) ──────────────────
  const {
    draftSystem,
    draftRigId,
    creating: draftCreating,
    error: draftError,
    onComplete: onDraftComplete,
    onAbandon: onDraftAbandon,
    updateDraftSystem,
    persistDraft,
  } = useWizardDraftRig();

  const baseStepOrder = STEP_ORDER[mode] ?? STEP_ORDER.plan;
  const stepOrder = useMemo(() => {
    if (haveType === "nothing") {
      return baseStepOrder.filter((s) => s !== "rigComponents");
    }
    return baseStepOrder;
  }, [baseStepOrder, haveType]);
  const [step, setStep] = useState<NewRigStep>(entryStep ?? stepOrder[0]);
  const [direction, setDirection] = useState<"forward" | "back">("forward");

  // Pre-populate from existing system when editing
  const [selectedType, setSelectedType] = useState<OffGridSystem["type"] | null>(existingSystem?.type ?? null);
  const [selectedRegion, setSelectedRegion] = useState<RegionPreset | null>(null);
  // For guests, start with no season selected — we auto-pick based on hemisphere + month
  // when they reach the season step (see useEffect below).
  // For signed-up, default to all four so existing systems are preserved.
  const [selectedSeasons, setSelectedSeasons] = useState<SeasonKey[]>(
    existingSystem?.existingComponents ? ["summer", "autumn", "winter", "spring"] : []
  );
  // primarySeason removed — the guest flow accomplishes the same UX intent with single-select.
  const [seasonDurations, setSeasonDurations] = useState<Record<SeasonKey, LifestyleProfile | null>>({
    summer: "weekend", autumn: "weekend", winter: "weekend", spring: "weekend",
  });
  const [seasonSunHours, setSeasonSunHours] = useState<number | null>(null);
  const [solarProfileLoading, setSolarProfileLoading] = useState(false);
  // useWizardClimate manages solar + climate fetching with built-in retry
  const wizardClimate = useWizardClimate(
    selectedRegion ? { id: selectedRegion.id, lat: selectedRegion.lat, lon: selectedRegion.lon } : null,
    selectedSeasons,
  );
  const solarProfile = wizardClimate.solarProfile;
  const solarProfileError = wizardClimate.error;
  const climateRealTempC = wizardClimate.climateRealTempC;
  const climateColdTempC = wizardClimate.climateColdTempC;
  // setSolarProfileLoading driven by wizardClimate.loading
  useEffect(() => { setSolarProfileLoading(wizardClimate.loading); }, [wizardClimate.loading]);
  const [selectedLoads, setSelectedLoads] = useState<Set<string>>(new Set());
  // V2 loads planner state — parallel with selectedLoads for new wizard UI
  const [wizardV2Loads, setWizardV2Loads] = useState<import("./loadPlannerV2/types").LoadInstance[]>([]);
  /** Loads the user has explicitly REMOVED. These must never be re-added by auto-preselection. */
  const [manuallyDeselectedLoads, setManuallyDeselectedLoads] = useState<Set<string>>(new Set());
  const [rigName, setRigName] = useState(existingSystem?.name ?? "");
  const [wizardVoltage, setWizardVoltage] = useState<number>(existingSystem?.voltage ?? 12);
  const [currentSetup, setCurrentSetup] = useState<{ batteryAh: number; solarW: number; inverterW: number | null } | null>(null);
  const [atomicInventory, setAtomicInventory] = useState<AtomicInventory>(existingSystem?.atomicInventory ?? EMPTY_INVENTORY);
  const [timeOverrides, setTimeOverrides] = useState<Record<string, { segments: { startHour: number; endHour: number }[] }> | undefined>();
  const [loadEdits, setLoadEdits] = useState<Record<string, { watts?: number; dutyCycle?: number; variantLabel?: string; hours?: number }> | undefined>();

  // Auto-select smart-default season for guests when region is picked
  const hasAutoSetSeasonRef = useRef(false);
  useEffect(() => {
    if (!selectedRegion || user || hasAutoSetSeasonRef.current) return;
    // Only auto-set if seasons are still empty (no draft restore yet)
    if (selectedSeasons.length > 0) return;
    const defaultSeason = getCurrentSeasonForHemisphere(selectedRegion.lat);
    setSelectedSeasons([defaultSeason]);
    setSeasonDurations((prev) => ({ ...prev, [defaultSeason]: "weekend" }));
    hasAutoSetSeasonRef.current = true;
  }, [selectedRegion, user, selectedSeasons]);

  // Reset auto-set flag when region changes (allows re-computation if user goes back)
  useEffect(() => {
    if (!selectedRegion) {
      hasAutoSetSeasonRef.current = false;
    }
  }, [selectedRegion?.id]);

  // ── Hemisphere-aware period color tinting ────────────────────────────────
  // When the user selects a region and/or season, update the CSS day-period vars
  // so Morning/Afternoon/Evening/Overnight colors match the region's actual season.
  // This is the fix: we use the region's LAT to determine hemisphere, then compute
  // the correct season — instead of relying on the device's local hemisphere.
  useEffect(() => {
    if (selectedSeasons.length === 0 && !selectedRegion) return;
    // Compute the hemisphere-correct season for the selected region
    const regionLat = selectedRegion?.lat ?? null;
    // If user has selected specific seasons, use the first one (most relevant)
    // Otherwise fall back to hemisphere + date detection
    if (selectedSeasons.length > 0) {
      applyPeriodColorsForSeason(selectedSeasons[0]);
    } else {
      const season = getCurrentSeasonForHemisphere(regionLat);
      applyPeriodColorsForSeason(season);
    }
  }, [selectedRegion?.id, selectedSeasons]);

  // Derive currentSetup from existing system components
  useEffect(() => {
    if (!existingSystem) return;
    const ec = existingSystem.existingComponents ?? {};
    const batteryAh = ec.battery ? ec.battery.ah * (ec.battery.qty ?? 1) : 0;
    const solarW = ec.panels ? ec.panels.watts * (ec.panels.qty ?? 1) : 0;
    const inverterW = ec.inverter ? ec.inverter.watts : null;
    if (batteryAh > 0 || solarW > 0 || inverterW) {
      setCurrentSetup({ batteryAh, solarW, inverterW });
    }
  }, [existingSystem]);

  // When editing an existing system, try to restore its load profile from Supabase
  useEffect(() => {
    if (!existingSystem || !user) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: profiles } = await supabase
          .from("load_profiles")
          .select("*")
          .eq("system_id", existingSystem.id)
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(1);
        if (cancelled) return;
        const profile = profiles?.[0] ?? null;
        if (profile && profile.dc_loads) {
          const dcIds = (profile.dc_loads as Array<{ presetId?: string; id?: string }>)
            .map((l) => l.presetId ?? l.id)
            .filter(Boolean) as string[];
          const acIds = (profile.ac_loads as Array<{ presetId?: string; id?: string }>)
            .map((l) => l.presetId ?? l.id)
            .filter(Boolean) as string[];
          if (dcIds.length > 0 || acIds.length > 0) {
            setSelectedLoads(new Set([...dcIds, ...acIds]));
          }
        }
      } catch { /* non-critical */ }
    })();
    return () => { cancelled = true; };
  }, [existingSystem, user]);

  const [selectedBrand, setSelectedBrand] = useState<string | null>(existingSystem?.manufacturerBrand ?? null);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(existingSystem?.manufacturerModelId ?? null);
  const [selectedYear, setSelectedYear] = useState<number | null>(existingSystem?.manufacturerYear ?? null);
  const [editableSpec, setEditableSpec] = useState<EditableSpec | null>(null);

  const [batteryChemistryOverride, setBatteryChemistryOverride] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showCrunching, setShowCrunching] = useState(false);
  const [savedSystemId, setSavedSystemId] = useState<string | null>(null);
  // Scout rig limit enforcement
  const [showScoutLimitModal, setShowScoutLimitModal] = useState(false);
  const [scoutExistingRig, setScoutExistingRig] = useState<{ id: string; name: string; type: string } | null>(null);
  // Draft restoration state
  const [draftDetected, setDraftDetected] = useState(false);
  const [draftStep, setDraftStep] = useState<string | null>(null);
  // draftDismissed kept for any future use but banner is removed — auto-jump instead
  const [draftDismissed, setDraftDismissed] = useState(false);
  void draftDetected; void draftStep; void draftDismissed;

  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRestored = useRef(false);
  // Suppress rendering until draft restoration check is complete so we don't flash the first step
  const [draftCheckComplete, setDraftCheckComplete] = useState(!!entryStep);

  const buildTypes = selectedRegion
    ? getRigTypesForRegion(selectedRegion.country)
    : getRigTypesForRegion();
  const systemType = selectedType ?? "van";
  const meta = SYSTEM_TYPE_META[systemType];
  const baseQuickLoads = QUICK_LOADS_BY_TYPE[systemType] ?? QUICK_LOADS_BY_TYPE.van;
  const quickLoads = getLoadsForMode(baseQuickLoads, "build", selectedRegion?.id ?? "");

  const groupedRegions = REGION_COUNTRIES.map((c) => ({
    ...c,
    regions: REGIONS.filter((r) => r.country === c.code),
  })).filter((g) => g.regions.length > 0);
  const otherRegions = REGIONS.filter((r) => r.country === "");

  // Normalize scroll on mount so the wizard always starts at the top
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    // Reset the pluggedIn seeding ref so a fresh wizard session always seeds defaults
    _pluggedInSeeded.current = false;
    // Cleanup: mark draft as abandoned if user leaves without completing
    return () => {
      onDraftAbandon();
      // Reset on unmount too so the next wizard session is clean
      _pluggedInSeeded.current = false;
    };
  }, []);

  // Pre-fetch product catalog so the "+ Add Component" modal opens instantly.
  // Warming the session cache on wizard mount means products are ready before the user clicks.
  useEffect(() => {
    warmSessionCache(wizardVoltage).catch(() => { /* non-critical */ });
  }, [wizardVoltage]);
  // useWizardClimate handles all fetching — no inline useEffect needed.

  // Auto-set rig name and voltage when type changes.
  // IMPORTANT: do NOT include buildTypes in deps — buildTypes reference changes when region
  // changes, which would re-fire this effect and silently reset the user's 24V selection.
  // We memoize the label lookup directly from SYSTEM_TYPE_META to avoid the dependency.
  useEffect(() => {
    if (!selectedType) return;
    const label = SYSTEM_TYPE_META[selectedType]?.label?.split(" / ")[0] ?? "Rig";
    setRigName(`My ${label}`);
    // Only set the voltage when rig type is first picked — never overwrite a voltage
    // the user has already changed (e.g. selecting 24V in the wiring step).
    // We check the wizardVoltage via the setter's function form to avoid stale closure.
    setWizardVoltage((prev) => {
      // If already set to non-default, preserve it.
      // Default for every type is 12V, so if user picked 24V don't reset.
      const defaultV = getSystemVoltage(selectedType);
      // Only reset to default if the previous value WAS also the default for the OLD type.
      // Since we can't easily compare without the old type, we use a ref to track
      // whether the voltage has ever been user-modified.
      if (prev !== 12 && prev !== 24) return defaultV;
      // If the user hasn't touched it (still at 12 which is universal default), update to new rig's default.
      // If they explicitly chose 24V on a prior step, keep it.
      return prev === 12 ? defaultV : prev;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType]); // intentionally excludes buildTypes — see comment above

  // ── DB seasonal defaults sync ────────────────────────────────────────────
  // Query DB for both DC and AC appliances. Merge their seasonal_defaults into:
  //   1. quickLoads.seasonalHours — load cards + calc engine use DB per-season hours
  //   2. loadEdits[id].hours — worst-case season hours for wizard sizing
  // This replaces the hardcoded QUICK_LOADS_BY_TYPE seasonalHours with live DB data.
  // Quick loads are used directly — no DB seasonalDefaults enrichment needed.
  // Seasonal variation is handled by loadClass/activeSeasons on the QuickLoad
  // presets (from DEFAULT_SEASONAL_BY_TYPE in rigTypeConfig.ts).

  // Pre-select default loads when type changes (intent + region aware)
  // Uses the unified getDefaultSelectedLoads() helper so all three wizard
  // entry points (plan, gear, prebuilt) use exactly the same logic.
  useEffect(() => {
    if (!selectedType) return;
    if (selectedLoads.size > 0) return; // preserve user selections

    const defaults = getDefaultSelectedLoads(
      selectedType,
      quickLoads,
      selectedRegion?.country ?? "",
      intent,
      manuallyDeselectedLoads,
    );
    setSelectedLoads(defaults);
  }, [selectedType, quickLoads, selectedRegion?.country, intent]);

  // Load draft on mount
  useEffect(() => {
    if (draftRestored.current) return;

    const loadDraftData = async () => {
      let rawDraft = null;
      if (user) {
        rawDraft = await loadDraft();
      } else {
        try {
          const raw = localStorage.getItem("offgrid_guest_wizard_draft");
          if (raw) rawDraft = JSON.parse(raw);
        } catch (_err) { /* noop */ }
      }

      // Validate draft shape before restoring — prevents crashes from old/ malformed drafts
      const draft = validateDraftShape(rawDraft);

      if (draft && draft.mode && draft.mode === mode) {
        const baseOrder = STEP_ORDER[draft.mode] ?? STEP_ORDER.plan;
        // Validate against the current haveType-filtered order — not raw STEP_ORDER.
        // If the user previously had a draft at rigComponents but is now on the
        // "nothing" path (which skips components), we must not restore that step.
        const filteredOrder = haveType === "nothing"
          ? baseOrder.filter((s) => s !== "rigComponents")
          : baseOrder;
        if (draft.step && filteredOrder.includes(draft.step as NewRigStep) && draft.step !== "saving") {
          // Auto-jump to the draft step immediately — no banner shown inside the wizard
          setDraftDetected(true);
          setDraftStep(draft.step as string);
          setDraftDismissed(true);
          // Restore all state first, THEN set the step so the user lands at the right place
          if (draft.selectedType) setSelectedType(draft.selectedType as OffGridSystem["type"]);
          if (draft.selectedRegionId) {
            const found = REGIONS.find((r) => r.id === draft.selectedRegionId);
            if (found) setSelectedRegion(found);
          }
          if (draft.selectedSeasons?.length) setSelectedSeasons(draft.selectedSeasons as SeasonKey[]);
          if (draft.seasonDurations) setSeasonDurations(draft.seasonDurations as Record<SeasonKey, LifestyleProfile | null>);
          if (draft.selectedLoads?.length) setSelectedLoads(new Set(draft.selectedLoads));
          if (draft.rigName) setRigName(draft.rigName);
          if (draft.voltage) setWizardVoltage(draft.voltage);
          if (draft.currentSetup) setCurrentSetup(draft.currentSetup);
          if (draft.atomicInventory?.batteries) setAtomicInventory(draft.atomicInventory);
          if (draft.timeOverrides) setTimeOverrides(draft.timeOverrides);
          if (draft.loadEdits) setLoadEdits(draft.loadEdits);
          if (draft.manuallyDeselectedLoads?.length) {
            setManuallyDeselectedLoads(new Set(draft.manuallyDeselectedLoads as string[]));
          }
          if (draft.wizardV2Loads?.length) {
            setWizardV2Loads(draft.wizardV2Loads as import("./loadPlannerV2/types").LoadInstance[]);
          }
          // Auto-jump to the step they were on
          setStep(draft.step as NewRigStep);
        } else {
          if (draft.selectedType) setSelectedType(draft.selectedType as OffGridSystem["type"]);
          if (draft.selectedRegionId) {
            const found = REGIONS.find((r) => r.id === draft.selectedRegionId);
            if (found) setSelectedRegion(found);
          }
          if (draft.selectedSeasons?.length) setSelectedSeasons(draft.selectedSeasons as SeasonKey[]);
          if (draft.seasonDurations) setSeasonDurations(draft.seasonDurations as Record<SeasonKey, LifestyleProfile | null>);
          if (draft.selectedLoads?.length) setSelectedLoads(new Set(draft.selectedLoads));
          if (draft.rigName) setRigName(draft.rigName);
          if (draft.voltage) setWizardVoltage(draft.voltage);
          if (draft.currentSetup) setCurrentSetup(draft.currentSetup);
          if (draft.atomicInventory?.batteries) setAtomicInventory(draft.atomicInventory);
          if (draft.timeOverrides) setTimeOverrides(draft.timeOverrides);
          if (draft.loadEdits) setLoadEdits(draft.loadEdits);
          if (draft.manuallyDeselectedLoads?.length) {
            setManuallyDeselectedLoads(new Set(draft.manuallyDeselectedLoads as string[]));
          }
          if (draft.wizardV2Loads?.length) {
            setWizardV2Loads(draft.wizardV2Loads as import("./loadPlannerV2/types").LoadInstance[]);
          }
        }
      }
      draftRestored.current = true;
      setDraftCheckComplete(true);
    };

    loadDraftData();
  }, [user, loadDraft, mode]);

  // Auto-save
  const queueAutoSave = useCallback(() => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      if (step === "saving" || step === "outcome") return;

      const draft = {
        _schemaVersion: DRAFT_SCHEMA_VERSION,
        step,
        mode,
        intent: intent ?? null,
        selectedType,
        selectedRegionId: selectedRegion?.id ?? null,
        selectedSeasons,
        seasonDurations,
        selectedLoads: Array.from(selectedLoads),
        wizardV2Loads: wizardV2Loads.length > 0 ? wizardV2Loads : undefined,
        manuallyDeselectedLoads: Array.from(manuallyDeselectedLoads),
        rigName,
        currentSetup,
        voltage: wizardVoltage,
        atomicInventory,
        timeOverrides: timeOverrides ?? {},
        loadEdits: loadEdits ?? {},
        savedAt: new Date().toISOString(),
      };

      if (user) {
        saveDraft(draft).catch(() => { /* silent */ });
      } else {
        try { localStorage.setItem("offgrid_guest_wizard_draft", JSON.stringify(draft)); } catch (_err) { /* silent */ }
      }
    }, 200);
  }, [user, step, mode, intent, selectedType, selectedRegion, selectedSeasons, selectedLoads, rigName, currentSetup, wizardVoltage, atomicInventory, saveDraft]);

  useEffect(() => {
    queueAutoSave();
    return () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current); };
  }, [queueAutoSave]);

  // ── Convert V2 loads to QuickLoad[] for the sizing engine ──────────────────
  // When wizardV2Loads has data (user visited the loads step), we prefer those
  // over the old selectedLoads+quickLoads system so sizing is always in sync
  // with what the V2 planner shows. This is the source-of-truth bridge.
  const v2LoadsAsQuickLoads = useMemo((): import("@/lib/rigTypeConfig").QuickLoad[] => {
    if (wizardV2Loads.length === 0) return [];
    return wizardV2Loads
      .filter((l) => l.enabled)
      .map((l): import("@/lib/rigTypeConfig").QuickLoad => {
        const segs = l.segments;
        let hours = l.hoursPerDay;
        if (segs && segs.length > 0 && !(segs.length === 1 && segs[0].startHour === 0 && segs[0].endHour === 24)) {
          const fromSegs = segs.reduce((sum, s) => {
            const d = s.endHour === s.startHour
              ? 24
              : s.endHour >= s.startHour
                ? s.endHour - s.startHour
                : (24 - s.startHour) + s.endHour;
            return sum + d;
          }, 0);
          if (Math.abs(fromSegs - l.hoursPerDay) >= 1 / 3600) hours = fromSegs;
        }
        const seasonalHours: Partial<Record<import("@/lib/seasonDetect").SeasonKey, number>> = {};
        if (l.activeSeasons.length > 0) {
          (["summer", "autumn", "winter", "spring"] as import("@/lib/seasonDetect").SeasonKey[]).forEach((s) => {
            seasonalHours[s] = l.activeSeasons.includes(s) ? hours : 0;
          });
        }
        return {
          id: l.id,
          label: l.label,
          icon: l.icon,
          watts: l.watts,
          hours,
          qty: l.qty,
          isAc: l.isAc,
          tier: "comfort" as const,
          dutyCycle: l.dutyCycle,
          seasonalHours: Object.keys(seasonalHours).length > 0 ? seasonalHours : undefined,
        };
      });
  }, [wizardV2Loads]);

  // Active loads helper — when V2 loads are populated (user visited loads step),
  // use those. Otherwise fall back to the old selectedLoads + quickLoads system.
  const getAllActiveLoads = useCallback(() => {
    if (v2LoadsAsQuickLoads.length > 0) return v2LoadsAsQuickLoads;
    const base = quickLoads.filter((l) => selectedLoads.has(l.id));
    const hasAc = base.some((l) => l.isAc);
    return base.filter((l) => l.id !== "inverter" || hasAc);
  }, [v2LoadsAsQuickLoads, quickLoads, selectedLoads]);

  // Autonomy days — drives battery sizing
  const autonomyDays = useMemo(() => {
    if (selectedSeasons.length === 0) return 1;
    let max = 1;
    for (const s of selectedSeasons) {
      const d = seasonDurations[s] ?? "weekend";
      const days = DURATION_AUTONOMY[d] ?? 1;
      if (days > max) max = days;
    }
    return max;
  }, [selectedSeasons, seasonDurations]);

  // Trip days — drives solar trip-awareness factor
  const maxTripDays = useMemo(() => {
    if (selectedSeasons.length === 0) return 2;
    let max = 2;
    for (const s of selectedSeasons) {
      const d = seasonDurations[s] ?? "weekend";
      const days = DURATION_TRIP[d] ?? 2;
      if (days > max) max = days;
    }
    return max;
  }, [selectedSeasons, seasonDurations]);

  // Primary use label — derived from season durations so the wizard component step
  // shows the correct trip label (e.g. "Week trip" when "Week" duration is selected,
  // not always "Weekend trip"). Maps season duration keys to OffGridSystem.primaryUse values.
  const primaryUseFromDurations = useMemo((): OffGridSystem["primaryUse"] => {
    if (selectedSeasons.length === 0) return "weekend";
    let maxDays = 0;
    let bestDuration: OffGridSystem["primaryUse"] = "weekend";
    for (const s of selectedSeasons) {
      const d = seasonDurations[s] ?? "weekend";
      const days = DURATION_AUTONOMY[d] ?? 1;
      if (days > maxDays) {
        maxDays = days;
        // "custom" maps to "touring" in primaryUse since both have similar autonomy needs
        bestDuration = d === "custom" ? "touring" : (d as OffGridSystem["primaryUse"]);
      }
    }
    return bestDuration;
  }, [selectedSeasons, seasonDurations]);

  // ── Single canonical RigCalculation — ONE source of truth for all energy math ──
  // All downstream steps (loads, wiring, outcome) read from this. Nothing re-derives.
  const rigCalc = useMemo(() => {
    const loads = getAllActiveLoads();
    return calculateRig(
      loads,
      quickLoads,
      selectedSeasons,
      loadEdits ?? {},
      timeOverrides ?? {},
      wizardVoltage,
    );
  }, [getAllActiveLoads, quickLoads, selectedSeasons, loadEdits, timeOverrides, wizardVoltage]);

  // Legacy aliases — keep existing consumers working without touching every call site
  const worstCaseLoad = useMemo(() => ({
    dailyWh: rigCalc.dailyWh,
    season: rigCalc.worstSeason,
    peakWatts: rigCalc.peakW,
  }), [rigCalc]);

  // Compute actual per-season daily Wh — fed into the seasonal energy chart so it uses
  // real numbers (actual load seasonal hours) instead of flat multipliers.
  // Each season is computed independently so heater shows 0Wh in summer, etc.
  const seasonalDailyWh = useMemo((): Partial<Record<import("@/lib/seasonDetect").SeasonKey, number>> => {
    const loads = getAllActiveLoads();
    const result: Partial<Record<import("@/lib/seasonDetect").SeasonKey, number>> = {};
    for (const season of (["summer", "autumn", "winter", "spring"] as import("@/lib/seasonDetect").SeasonKey[])) {
      const { dailyWh: wh } = computeWorstCaseSeasonWh(
        loads,
        [season],
        loadEdits ?? {},
        timeOverrides ?? {},
      );
      result[season] = wh;
    }
    return result;
  }, [getAllActiveLoads, loadEdits, timeOverrides]);

  // Compute derating from wizard-gathered data — the single source of truth for solar efficiency.
  // Uses whatever the wizard knows at any point: rig type, region, seasons, + ERA5 climate temp.
  // Mount/tilt/shade can be refined in Rig Hub Location Profile.
  const wizardDerating = useMemo(() => computeDeratingFactors({
    system_type: systemType,
    voltage: wizardVoltage,
    avg_sun_hours: seasonSunHours ?? selectedRegion?.sunHours ?? 5.0,
    selected_seasons: selectedSeasons,
    autonomy_days: autonomyDays,
    mount_type: null,
    tilt_angle: null,
    roof_direction: null,
    shade_risk: null,
    // Pass real geographic latitude so tilt calculations use correct location, not PSH estimator
    latitude: selectedRegion?.lat ?? null,
    real_temp_mean_c: climateRealTempC,
    real_cold_temp_c: climateColdTempC,
    battery_chemistry: (batteryChemistryOverride as BatteryChemistry) ?? null,
  }), [systemType, wizardVoltage, seasonSunHours, selectedRegion, selectedSeasons, autonomyDays, climateRealTempC, climateColdTempC, batteryChemistryOverride]);

  // System efficiency: 1 - total solar loss fraction, clamped to [0.45, 0.90]
  const wizardSystemEfficiency = useMemo(() => {
    const retention = 1 - (wizardDerating.totalSolarLossPercent / 100);
    return Math.max(0.45, Math.min(0.90, retention));
  }, [wizardDerating]);

  const calculateSizing = useCallback(() => {
    const { dailyWh: rawDailyWh } = worstCaseLoad;
    // Use raw daily Wh — all real-world losses are explicitly modelled by computeDeratingFactors.
    // No additional 15% buffer here; the derating engine covers temperature, tilt, shade, soiling, etc.
    const sunHours = seasonSunHours ?? selectedRegion?.sunHours ?? 5.0;
    const voltage = wizardVoltage;
    // Use DoD from derating result (95% LiFePO4, 50% AGM, 30% lead-acid)
    const effectiveDod = (wizardDerating.batteryDodPct ?? 95) / 100;
    const batteryAh = Math.ceil(
      (rawDailyWh * autonomyDays * wizardDerating.batteryCapacityFactor) / (voltage * effectiveDod)
    );
    // Phase 2: Trip-aware solar sizing.
    // Short trips (within autonomy buffer) → size for daily load coverage + light recovery.
    // Long trips / full-time → size to stay net-positive across the trip.
    const solarW = computeTripAwareSolarW(
      rawDailyWh,
      batteryAh,
      voltage,
      sunHours,
      wizardSystemEfficiency,
      maxTripDays,
      autonomyDays,
    );
    const dailyWh = rawDailyWh;
    const bufferedDailyWh = rawDailyWh; // kept for API compatibility, no separate buffer

    // Use the single canonical rigCalc.peakW — no timeline re-computation here.
    const effectivePeakW = rigCalc.peakW;
    const maxDischargeA = effectivePeakW > 0 ? Math.ceil(effectivePeakW / voltage) : 0;
    return { batteryAh, solarW, dailyWh, bufferedDailyWh, sunHours, maxDischargeA, peakLoadW: effectivePeakW, worstLoadSeason: rigCalc.worstSeason ?? null };
  }, [worstCaseLoad, selectedRegion, seasonSunHours, wizardVoltage, autonomyDays, wizardSystemEfficiency, quickLoads, getAllActiveLoads, timeOverrides, loadEdits, selectedSeasons]);

  const getLiveEstimate = useCallback(() => {
    if (!selectedRegion) return null;
    const rawDailyWh = rigCalc.dailyWh;
    const sunHours = seasonSunHours ?? selectedRegion?.sunHours ?? 5.0;
    const effectiveDod = (wizardDerating.batteryDodPct ?? 95) / 100;
    const batteryAh = Math.ceil(
      (rawDailyWh * autonomyDays * wizardDerating.batteryCapacityFactor) / (wizardVoltage * effectiveDod)
    );
    const solarW = computeTripAwareSolarW(
      rawDailyWh,
      batteryAh,
      wizardVoltage,
      sunHours,
      wizardSystemEfficiency,
      maxTripDays,
      autonomyDays,
    );
    const maxDischargeA = rigCalc.peakA;
    return { batteryAh, solarW, dailyWh: rawDailyWh, maxDischargeA };
  }, [rigCalc, selectedRegion, seasonSunHours, wizardVoltage, autonomyDays, wizardSystemEfficiency, wizardDerating]);

  const liveEstimate = getLiveEstimate();

  /* ── Rich help context with computed sizing values for drawer tips ── */
  const wizardHelpContext = useMemo(() => {
    const activeLoads = getAllActiveLoads();
    const biggest = activeLoads.reduce((b, l) => {
      const watts = loadEdits?.[l.id]?.watts ?? l.watts;
      const hours = loadEdits?.[l.id]?.hours ?? l.hours;
      const duty = loadEdits?.[l.id]?.dutyCycle ?? l.dutyCycle ?? 1;
      const acOverhead = l.isAc ? getAcOverhead() : 1;
      const wh = watts * hours * duty * acOverhead;
      return wh > b.wh ? { name: l.label, wh } : b;
    }, { name: "fridge", wh: 0 });

    return {
      regionLabel: selectedRegion?.label,
      systemType,
      seasonCount: selectedSeasons.length,
      loadCount: v2LoadsAsQuickLoads.length > 0 ? v2LoadsAsQuickLoads.length : selectedLoads.size,
      worstCasePsh: seasonSunHours ?? selectedRegion?.sunHours ?? 5.0,
      activeSeasonLabel: rigCalc.worstSeason
        ? rigCalc.worstSeason.charAt(0).toUpperCase() + rigCalc.worstSeason.slice(1)
        : undefined,
      lifestyleLabel: autonomyDays >= 4 ? "full-time living"
        : autonomyDays >= 3 ? "week-long trips"
        : "weekend trips",
      autonomyDays,
      totalDailyWh: rigCalc.dailyWh,
      peakLoadWatts: rigCalc.peakW,
      batteryAh: liveEstimate?.batteryAh ?? 0,
      solarW: liveEstimate?.solarW ?? 0,
      maxDischargeA: liveEstimate?.maxDischargeA ?? 0,
      voltage: wizardVoltage,
      systemEfficiency: wizardSystemEfficiency,
      sunHours: seasonSunHours ?? selectedRegion?.sunHours ?? 5.0,
      biggestLoadName: biggest.name,
      biggestLoadWh: Math.round(biggest.wh),
    };
  }, [selectedRegion, systemType, selectedSeasons, selectedLoads.size, seasonSunHours, worstCaseLoad, autonomyDays, liveEstimate, wizardVoltage, wizardSystemEfficiency, getAllActiveLoads, loadEdits]);

  // Navigation
  const prevStepRef = useRef<NewRigStep | null>(null);

  const goToStep = useCallback((nextStep: NewRigStep, dir: "forward" | "back" = "forward") => {
    prevStepRef.current = step;
    setDirection(dir);
    setStep(nextStep);
    wizardAnalytics.trackStepEntry(nextStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [wizardAnalytics, step]);

  const goNext = useCallback(() => {
    const idx = stepOrder.indexOf(step);
    if (idx < stepOrder.length - 1) goToStep(stepOrder[idx + 1], "forward");
  }, [step, stepOrder, goToStep]);

  const goBack = useCallback(() => {
    const idx = stepOrder.indexOf(step);
    if (idx > 0) {
      goToStep(stepOrder[idx - 1], "back");
    } else if (onBackToEntry) {
      onBackToEntry();
    } else {
      navigate("/");
    }
  }, [step, stepOrder, goToStep, navigate, onBackToEntry]);

  // Handlers
  const handleRegionSelect = useCallback((region: RegionPreset) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("buttonClick");
    setSelectedRegion(region);
  }, []);

  const handleSeasonToggle = useCallback((season: SeasonKey) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("toggle");
    setSelectedSeasons((prev) => {
      const has = prev.includes(season);
      let next: SeasonKey[];
      if (!user) {
        // Guest: single-select — clicking a season deselects any other
        next = has ? [] : [season];
      } else {
        // Signed-up: multi-select toggle
        next = has ? prev.filter((s) => s !== season) : [...prev, season];
      }
      if (!has) setSeasonDurations((d) => ({ ...d, [season]: "weekend" }));
      if (next.length === 0) setSeasonSunHours(null);
      else if (solarProfile) {
        const worst = getWorstMonthInSeasons(solarProfile, next);
        setSeasonSunHours(worst?.psh ?? selectedRegion?.sunHours ?? 5.0);
      } else {
        setSeasonSunHours(selectedRegion?.sunHours ?? 5.0);
      }
      return next;
    });
  }, [selectedRegion, solarProfile, user]);

  const handleTypeSelect = useCallback((id: string) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("buttonClick");
    setSelectedType(id as OffGridSystem["type"]);
    // Reset exclusions when switching rig type — new rig type = fresh slate
    setManuallyDeselectedLoads(new Set());
  }, []);

  const handleSetSeasonDuration = useCallback((season: SeasonKey, duration: LifestyleProfile) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("toggle");
    setSeasonDurations((prev) => ({ ...prev, [season]: duration }));
  }, []);

  const toggleLoad = useCallback((id: string) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("toggle");
    setSelectedLoads((prev) => {
      const next = new Set(prev);
      const wasAdded = !next.has(id);
      if (next.has(id)) {
        next.delete(id);
        // Record this as a deliberate removal so it isn't re-added by auto-preselection
        setManuallyDeselectedLoads((excl) => new Set([...excl, id]));
      } else {
        next.add(id);
        // If user is re-adding it, remove from the exclusion list
        setManuallyDeselectedLoads((excl) => {
          const next2 = new Set(excl);
          next2.delete(id);
          return next2;
        });
        // Pre-populate edit.hours from season-aware per-minute defaults so the
        // Wh calculation never falls back to the coarse whole-hour load.hours value.
        // Only do this when there is NO existing edit (first-time toggle).
        setLoadEdits((prev) => {
          if (prev?.[id]?.hours != null) return prev; // already has a user edit
          const load = quickLoads.find((l) => l.id === id);
          if (!load) return prev;
          const defs = getUseDefaults(load.id, load.hours, load.watts);
          const targetUses = Math.max(1, defs.usesPerDay);
          const seasonalMins = Math.round(getSeasonalMinutes(load.id, selectedSeasons, load.hours));
          const perUse = Math.min(defs.maxMins, Math.max(1, Math.round(Math.min(1440, seasonalMins) / targetUses)));
          const totalHours = (perUse * targetUses) / 60;
          return {
            ...(prev ?? {}),
            [id]: { ...prev?.[id], hours: totalHours, minutesPerUse: perUse, usesPerDay: targetUses },
          };
        });
      }
      wizardAnalytics.trackLoadToggle(id, wasAdded && next.has(id));
      return next;
    });
  }, [wizardAnalytics, quickLoads, selectedSeasons]);

  const setLoads = useCallback((ids: string[]) => {
    setSelectedLoads(new Set(ids));
  }, []);

  const toggleCategory = useCallback((ids: string[], active: boolean) => {
    setSelectedLoads((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (active) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);

  const handleSelectBrand = useCallback((brand: string) => {
    hapticManager.trigger("buttonPress");
    setSelectedBrand(brand);
    setSelectedModelId(null);
    goToStep("model", "forward");
  }, [goToStep]);

  const handleSelectModel = useCallback((model: ManufacturerModel) => {
    hapticManager.trigger("buttonPress");
    setSelectedModelId(model.id);
    const f = model.factory;
    setEditableSpec({
      batteryAh: f.batteryAh,
      batteryQty: f.batteryQty,
      batteryChemistry: f.batteryChemistry,
      panelWatts: f.panelWatts,
      panelQty: f.panelQty,
      hasMppt: !!(f.mpptBrand || f.mpptModel || f.mpptMaxChargeA),
      mpptMaxChargeA: f.mpptMaxChargeA ?? 20,
      hasDcdc: !!(f.dcdcBrand || f.dcdcModel || f.dcdcOutputA),
      dcdcOutputA: f.dcdcOutputA ?? 25,
      hasInverter: !!(f.inverterBrand || f.inverterWatts),
      inverterWatts: f.inverterWatts ?? 1000,
      hasShorepower: f.hasShorepower,
    });
    setSelectedYear(model.yearFrom);
    const defaults = getDefaultSelectedLoads(
      model.rigType,
      quickLoads,
      selectedRegion?.country ?? "",
      intent,
      manuallyDeselectedLoads,
    );
    setSelectedLoads(defaults);
    goToStep("confirmSpec", "forward");
  }, [goToStep, quickLoads, selectedRegion?.country, intent, manuallyDeselectedLoads]);

  const canAdvance = useCallback(() => {
    switch (step) {
      case "location": return selectedRegion !== null;
      // Season: guest must pick exactly one, signed-up can advance with 1+
      case "season": return selectedSeasons.length >= 1;
      case "rigType": return selectedType !== null;
      case "quickLoads": return true;
      case "pluggedIn": return true;

      case "rigComponents": return true;
      case "loads": return true;
      case "components": return true;
      case "brand": return selectedBrand !== null;
      case "model": return selectedModelId !== null;
      case "confirmSpec": return true;
      case "outcome": return true;
      default: return false;
    }
  }, [step, selectedRegion, selectedSeasons, selectedType, selectedBrand, selectedModelId]);

  // Save & Exit
  const handleSaveExit = useCallback(async () => {
    hapticManager.trigger("notification");
    if (user) {
      await saveDraft({
        step, mode, intent: intent ?? null, selectedType,
        selectedRegionId: selectedRegion?.id ?? null, selectedSeasons,
        seasonDurations,
        selectedLoads: Array.from(selectedLoads),
        wizardV2Loads: wizardV2Loads.length > 0 ? wizardV2Loads : undefined,
        manuallyDeselectedLoads: Array.from(manuallyDeselectedLoads),
        rigName, currentSetup,
        voltage: wizardVoltage, atomicInventory,
        timeOverrides: timeOverrides ?? {},
        loadEdits: loadEdits ?? {},
      });
    } else {
      try {
        localStorage.setItem("offgrid_guest_wizard_draft", JSON.stringify({
          _schemaVersion: DRAFT_SCHEMA_VERSION,
          step, mode, intent: intent ?? null, selectedType,
          selectedRegionId: selectedRegion?.id ?? null, selectedSeasons,
          seasonDurations,
          selectedLoads: Array.from(selectedLoads),
          wizardV2Loads: wizardV2Loads.length > 0 ? wizardV2Loads : undefined,
          manuallyDeselectedLoads: Array.from(manuallyDeselectedLoads),
          rigName, currentSetup,
          voltage: wizardVoltage, atomicInventory,
          timeOverrides: timeOverrides ?? {},
          loadEdits: loadEdits ?? {},
          savedAt: new Date().toISOString(),
        }));
      } catch (_err) { /* silent */ }
    }
    showToast("Your progress is saved — continue anytime from your Rig Hub.", "success");
    onComplete?.();
    navigate("/rigs");
  }, [step, mode, selectedType, selectedRegion, selectedSeasons, selectedLoads, rigName, currentSetup, wizardVoltage, atomicInventory, saveDraft, showToast, onComplete, navigate, user]);

  // Finalize — save rig and navigate to intent-aware destination for logged-in users
  const handlingSizing = useMemo(() => calculateSizing(), [calculateSizing]);
  const handlePostSaveHandoff = useHandleFinalize({
    rigName,
    regionLabel: selectedRegion?.label ?? "",
    batteryAh: handlingSizing.batteryAh,
    solarW: handlingSizing.solarW,
    autonomyDays,
    intent,
    isLoggedIn: !!user,
  });

  const handleFinalize = useCallback(async () => {
    hapticManager.trigger("heavyClick");
    soundManager.playSequence(["buttonClick", "success"], 120);

    // Scout tier limit check — 1 rig max (skip for anonymous users)
    if (user && !isAnonymous) {
      try {
        const { data: existingSystems } = await supabase
          .from("saved_systems")
          .select("id, name, type")
          .eq("user_id", user.id)
          .limit(2);

        const { data: profileData } = await supabase
          .from("profiles")
          .select("role, stripe_subscription_tier, stripe_subscription_status")
          .eq("id", user.id)
          .maybeSingle();

        const role = profileData?.role ?? "scout";
        const paidTiers = ["builder", "traveller", "vanlifer", "fleet", "installer", "admin"];
        const isPaidTier = paidTiers.includes(role);
        const isScoutWithExistingRig = !isPaidTier && (existingSystems?.length ?? 0) >= 1;

        if (isScoutWithExistingRig && existingSystems && existingSystems.length > 0) {
          // Show replace modal instead of saving
          setScoutExistingRig(existingSystems[0] as { id: string; name: string; type: string });
          setShowScoutLimitModal(true);
          return;
        }
      } catch {
        // Non-critical check — proceed with save if check fails
      }
    }

    try {
      const systemId = await executeSaveRig();
      handlePostSaveHandoff(systemId);
    } catch (err: unknown) {
      setSaving(false);
      setShowCrunching(false);
      const message = err instanceof Error ? err.message : "Something went wrong creating your rig";
      showToast(message, "error");
      console.error("handleFinalize error:", err);
    }
  }, [
    mode, wizardVoltage, rigName, meta, systemType, selectedRegion, selectedSeasons,
    selectedLoads, selectedBrand, selectedModelId, selectedYear, editableSpec,
    atomicInventory, calculateSizing, getAllActiveLoads, seasonSunHours,
    seasonDurations, autonomyDays, currentSetup, user,
    deleteDraft, navigate, showToast, wizardAnalytics, intent, timeOverrides, loadEdits,
  ]);

  // Guest signup flow — rig is already saved under anonymous account, just prompt to create real account
  const handleGuestSignup = useCallback(async () => {
    setSaving(true);
    try {
      // Save all wizard state to the draft rig first
      const { systemId: savedId } = await createAndSaveRig({
        mode, wizardVoltage, rigName, meta, systemType, selectedRegion,
        selectedSeasons, selectedLoads, selectedBrand, selectedModelId,
        selectedYear, editableSpec, atomicInventory, calculateSizing,
        getAllActiveLoads, seasonSunHours, solarProfile, seasonDurations, autonomyDays,
        currentSetup, user, intent, haveType,
        existingSystemId: draftRigId,
      });
      await onDraftComplete();
      localStorage.setItem("offgrid_guest_rig_needs_migration", "1");
      if (savedId) localStorage.setItem("offgrid_guest_last_rig_id", savedId);
      sessionStorage.removeItem("watt_preview_data");
      sessionStorage.removeItem("watt_preview_active");
      const returnTo = intent
        ? `/?continueIntent=${intent}&fromWizard=true`
        : "/";
      navigate(`/auth?intent=signup&returnTo=${encodeURIComponent(returnTo)}`);
    } catch (_err) {
      setSaving(false);
      showToast("Couldn&apos;t save your rig — but you can still sign up", "warning");
      const returnTo = intent
        ? `/?continueIntent=${intent}&fromWizard=true`
        : "/";
      navigate(`/auth?intent=signup&returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [mode, wizardVoltage, rigName, meta, systemType, selectedRegion, selectedSeasons, selectedLoads, selectedBrand, selectedModelId, selectedYear, editableSpec, atomicInventory, calculateSizing, getAllActiveLoads, seasonSunHours, seasonDurations, autonomyDays, currentSetup, navigate, showToast, intent, draftRigId, onDraftComplete, user]);

  // ── Shared save execution — updates the existing draft rig instead of creating new ──
  const executeSaveRig = useCallback(async () => {
    setStep("saving");
    setShowCrunching(true);
    setSaving(true);
    wizardAnalytics.trackComplete(systemType, selectedLoads.size);
    await new Promise((resolve) => setTimeout(resolve, 1800));
    setShowCrunching(false);

    if (!draftRigId) {
      setSaving(false);
      showToast("Something went wrong — no draft rig found", "error");
      return "";
    }

    try {
      // Update the draft rig with all wizard data instead of creating a new one
      const { systemId } = await createAndSaveRig({
        mode, wizardVoltage, rigName, meta, systemType, selectedRegion,
        selectedSeasons, selectedLoads, selectedBrand, selectedModelId,
        selectedYear, editableSpec, atomicInventory, calculateSizing,
        getAllActiveLoads, seasonSunHours, solarProfile, seasonDurations, autonomyDays,
        currentSetup, user, timeOverrides, loadEdits, intent, haveType,
        existingSystemId: draftRigId,
      });

      if (!systemId) throw new Error("System update returned no ID");

      await onDraftComplete();
      await deleteDraft();
      try { localStorage.removeItem("offgrid_guest_wizard_draft"); } catch { /* noop */ }
      hapticManager.trigger("milestone");
      soundManager.playSequence(["notification", "success", "milestone"], 200);
      sessionStorage.removeItem("watt_preview_active");
      sessionStorage.removeItem("watt_preview_data");
      sessionStorage.removeItem("watt_preview_save_intent");
      sessionStorage.setItem("watt_wizard_just_created", systemId);
      setSavedSystemId(systemId);
      setSaving(false);
      setStep("outcome");
      return systemId;
    } catch (err: unknown) {
      setSaving(false);
      setShowCrunching(false);
      const message = err instanceof Error ? err.message : "Something went wrong creating your rig";
      showToast(message, "error");
      console.error("executeSaveRig error:", err);
      return "";
    }
  }, [
    mode, wizardVoltage, rigName, meta, systemType, selectedRegion,
    selectedSeasons, selectedLoads, selectedBrand, selectedModelId,
    selectedYear, editableSpec, atomicInventory, calculateSizing,
    getAllActiveLoads, seasonSunHours, seasonDurations, autonomyDays,
    currentSetup, user, deleteDraft, wizardAnalytics, timeOverrides, loadEdits, solarProfile,
    draftRigId, onDraftComplete, showToast,
  ]);

  // ── Rig name change: update local state + persist to DB if already saved ──
  const nameDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleRigNameChange = useCallback((name: string) => {
    setRigName(name);
    if (savedSystemId && user) {
      if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
      nameDebounceRef.current = setTimeout(async () => {
        await supabase
          .from("saved_systems")
          .update({ name: name.trim() || "My Rig" })
          .eq("id", savedSystemId)
          .eq("user_id", user.id);
      }, 800);
    }
  }, [savedSystemId, user]);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    };
  }, []);

  // Build the step order labels for the header (deduplicate quickLoads/loads)
  const headerStepOrder = useMemo(() => {
    return stepOrder.filter((s) => s !== "saving" && s !== "loads");
  }, [stepOrder]);

  // Outcome label override
  const headerLabels = useMemo(() => {
    const base: Record<string, string> = { ...MACRO_STEP_LABELS };
    base.outcome = getOutcomeLabel(intent);
    return base;
  }, [intent]);

  // Auto-compute seasonSunHours whenever solarProfile or selectedSeasons changes
  // (covers initial mount, draft restore, and async solar profile arrival)
  useEffect(() => {
    if (!solarProfile || selectedSeasons.length === 0) {
      setSeasonSunHours(null);
      return;
    }
    const worst = getWorstMonthInSeasons(solarProfile, selectedSeasons);
    setSeasonSunHours(worst?.psh ?? selectedRegion?.sunHours ?? 5.0);
  }, [solarProfile, selectedSeasons, selectedRegion]);

  /* ── Render step ─────────────────────────────────────────────── */
  const renderStep = () => {
    const isCinematicTransition = step === "pluggedIn" && prevStepRef.current === "season" && direction === "forward";
    const wrap = (content: React.ReactNode) => (
      <div key={step} className={isCinematicTransition ? "wizard-cinematic-enter" : direction === "forward" ? "wizard-slide-in-right" : "wizard-slide-in-left"}>
        {content}
      </div>
    );

    switch (step) {
      case "location":
        return wrap(
          <WizardStepTransition skeleton={<LocationStepSkeleton />} holdMs={100}>
          <Suspense fallback={<LocationStepSkeleton />}>
          <WizardLocationStep
            selectedRegion={selectedRegion}
            onSelect={handleRegionSelect}
            onBack={goBack}
            onNext={() => canAdvance() && goNext()}
            canAdvance={canAdvance()}
            mode={"build"}
            homeCountry={homeCountry}
            groupedRegions={groupedRegions}
            otherRegions={otherRegions}
            systemType={systemType}
            selectedSeasons={selectedSeasons}
            seasonSunHours={seasonSunHours}
            showContextCard={false}
            intent={intent}
          />
          </Suspense>
          </WizardStepTransition>
        );

      case "season":
        return wrap(
          <WizardStepTransition skeleton={<SeasonStepSkeleton />} holdMs={100}>
          <Suspense fallback={<SeasonStepSkeleton />}>
          <WizardSeasonLifestyleMergedStep
            selectedRegion={selectedRegion}
            selectedType={selectedType}
            selectedSeasons={selectedSeasons}
            seasonDurations={seasonDurations}
            onToggleSeason={handleSeasonToggle}
            onSetSeasonDuration={handleSetSeasonDuration}
            onBack={goBack}
            onNext={() => canAdvance() && goNext()}
            canAdvance={canAdvance()}
            mode={"build"}
            showContextCard={false}
            intent={intent}
            isGuest={!user}
          />
          </Suspense>
          </WizardStepTransition>
        );

      case "rigType":
        return wrap(
          <WizardStepTransition skeleton={<RigTypeStepSkeleton />} holdMs={100}>
          <Suspense fallback={<RigTypeStepSkeleton />}>
          <WizardRigTypeStep
            buildTypes={buildTypes}
            selectedType={selectedType}
            onSelect={handleTypeSelect}
            onBack={goBack}
            onNext={() => canAdvance() && goNext()}
            canAdvance={canAdvance()}
            selectedRegion={selectedRegion}
            selectedSeasons={selectedSeasons}
            mode={"build"}
            intent={intent}
            backLabel={onBackToEntry ? "Change goal" : "Back"}
          />
          </Suspense>
          </WizardStepTransition>
        );

      case "pluggedIn": {
        const inverterW = editableSpec?.inverterWatts ?? (atomicInventory.inverters.length > 0 ? Math.max(...atomicInventory.inverters.map((i) => i.continuousW)) : undefined);
        // Build a minimal OffGridSystem shell so RigLoadsTab has what it needs
        const loadsSystem: import("@/lib/systemData").OffGridSystem = draftSystem ? {
          ...draftSystem,
          type: systemType,
          voltage: wizardVoltage,
          name: rigName || draftSystem.name,
          primaryUse: primaryUseFromDurations,
          existingComponents: {
            ...draftSystem.existingComponents,
            inverter: inverterW ? { watts: inverterW, brand: null, model: null, qty: 1 } : draftSystem.existingComponents?.inverter ?? null,
          },
        } : {
          id: draftRigId ?? "wizard-draft-loads",
          name: rigName || "My Rig",
          type: systemType,
          color: meta?.color ?? "#2d6a4f",
          voltage: wizardVoltage as 12 | 24,
          powerMode: "ac-dc" as const,
          vehicleMake: null, vehicleModel: null, vehicleYear: null, vehicleColor: null,
          vehicleLengthM: null, vehicleHeightM: null, vehicleWidthM: null, vehicleWeightKg: null,
          alternator: null,
          existingComponents: {
            battery: null, panels: null,
            inverter: inverterW ? { watts: inverterW, brand: null, model: null, qty: 1 } : null,
            mppt: null, dcdc: null,
          },
          atomicInventory,
          locationProfileIds: [], activeLocationProfileId: null,
          photoUrl: null, sortOrder: 0, buildStatus: "planning" as const,
          primaryUse: primaryUseFromDurations, locationHint: null, autonomyDays,
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
          motto: null, manufacturerBrand: null, manufacturerModel: null,
          manufacturerModelId: null, manufacturerYear: null, rigOrigin: "diy" as const,
          isDemo: !user,
        } as import("@/lib/systemData").OffGridSystem;
        // Build location profile from wizard region
        const loadsLocation: import("@/lib/systemData").LocationProfile | null = selectedRegion ? {
          id: "wizard-loc-loads", systemId: loadsSystem.id, name: selectedRegion.label,
          locationName: selectedRegion.label, lat: selectedRegion.lat, lon: selectedRegion.lon,
          country: selectedRegion.country, selectedSeasons,
          avgSunHours: seasonSunHours ?? selectedRegion.sunHours ?? 5, tilt: null,
          roofDirection: null, shadeRisk: null, selectedMount: "roof_fixed" as const,
          selectedCharging: ["solar"], installationZones: [], autonomyDays,
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        } : null;
        // Build a seed loadProfile from wizardV2Loads so RigLoadsTab starts populated.
        // Priority: 1) restored wizardV2Loads (v2 draft)  2) selectedLoads from catalog (v1 draft fallback)  3) DEFAULT_SELECTIONS_BY_TYPE
        // Computed synchronously so RigLoadsTab gets the right data on first render — no microtask race.
        const seedInstancesToUse: import("./loadPlannerV2/types").LoadInstance[] = wizardV2Loads.length > 0
          ? wizardV2Loads
          : selectedLoads.size > 0
            ? (() => {
                const fromSelected: import("./loadPlannerV2/types").LoadInstance[] = [];
                for (const id of selectedLoads) {
                  const entry = LOAD_CATALOG.find((e) => e.id === id);
                  if (entry && !fromSelected.some((l) => l.presetId === id)) {
                    fromSelected.push(instanceFromCatalog(entry));
                  }
                }
                return fromSelected.length > 0 ? fromSelected : [];
              })()
            : (DEFAULT_SELECTIONS_BY_TYPE[systemType] ?? DEFAULT_SELECTIONS_BY_TYPE.van ?? []).reduce(
                (acc: import("./loadPlannerV2/types").LoadInstance[], id: string) => {
                  const entry = LOAD_CATALOG.find((e) => e.id === id);
                  if (entry && !acc.some((l) => l.presetId === id)) acc.push(instanceFromCatalog(entry));
                  return acc;
                },
                []
              );

        // ── Seed wizardV2Loads from selectedLoads on first entry ──
        // Only fires when wizardV2Loads is empty AND seedInstancesToUse was derived from
        // selectedLoads (not from a v2 draft restore). After the microtask, wizardV2Loads
        // is populated and subsequent renders use the first branch of seedInstancesToUse.
        if (wizardV2Loads.length === 0 && seedInstancesToUse.length > 0 && !_pluggedInSeeded.current) {
          _pluggedInSeeded.current = true;
          const toSeed = seedInstancesToUse;
          Promise.resolve().then(() => {
            setWizardV2Loads(toSeed);
            const ids = new Set(toSeed.filter((l) => l.enabled).map((l) => l.presetId));
            setSelectedLoads(ids);
            setTimeOverrides(instancesToTimeOverrides(toSeed));
          });
        }
        const seedLoadProfile: import("@/pages/rig-hub/loads/data").SavedLoadProfile | null =
          seedInstancesToUse.length > 0 ? {
            id: `wizard-seed-${loadsSystem.id}`,
            setupId: loadsSystem.id,
            name: "Wizard Loads",
            ...instancesToLoadItems(seedInstancesToUse),
            savedAt: new Date().toISOString(),
          } : null;
        return wrap(
          <WizardStepTransition skeleton={<LoadsStepSkeleton />} holdMs={110}>
          <Suspense fallback={<LoadsStepSkeleton />}>
          <div className="wizard-step-enter">
            {/* Back nav */}
            <div className="flex items-center justify-between mb-4">
              <button onClick={goBack} className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:opacity-70 whitespace-nowrap" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-arrow-left-line" /> Back
              </button>
            </div>
            <RigLoadsTab
              system={loadsSystem}
              loadProfile={seedLoadProfile}
              locationProfile={loadsLocation}
              activeSeason={selectedSeasons[0]}
              totalConcurrentPeakW={rigCalc.peakW > 0 ? rigCalc.peakW : undefined}
              onLoadsChange={(loads) => {
                setWizardV2Loads(loads);
                const ids = new Set(loads.filter((l) => l.enabled).map((l) => l.presetId));
                setSelectedLoads(ids);
                setTimeOverrides(instancesToTimeOverrides(loads));
              }}
            />
            {/* Continue button */}
            <div className="mt-5">
              <button
                onClick={() => goNext()}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-check-line" /> Continue to Components
              </button>
            </div>
          </div>
          </Suspense>
          </WizardStepTransition>
        );
      }

      case "rigComponents": {
        const sizing = calculateSizing();
        const activeLoadsForWiring = getAllActiveLoads();
        const hasAlt = ["van", "campervan", "4wd", "ute", "truck", "motorhome"].includes(systemType);
        // AC-only concurrent peak from Power Planner timeline (time-aware, not sum of all AC loads)
        // Uses computeRealisticPeakLoad with only AC loads so the timeline overlap accounts
        // for staggered scheduling (e.g. kettle at 6am, coffee at 6:05am = not concurrent).
        const acOnlyQuickLoads = v2LoadsAsQuickLoads.filter((l) => l.isAc);
        const acTimelinePeakResult = acOnlyQuickLoads.length > 0
          ? computeRealisticPeakLoad(
              acOnlyQuickLoads,
              acOnlyQuickLoads,
              selectedSeasons,
              loadEdits ?? {},
              timeOverrides ?? {},
            )
          : { peakW: 0, sumOfAllW: 0 };
        const wizardAcConcurrentPeakW = acTimelinePeakResult.peakW;
        const wizardAcUnscheduledPeakW = acTimelinePeakResult.sumOfAllW;
        // Compute AC/DC Wh breakdown from V2 loads for ScratchBuildAdvisor (inverter card visibility)
        const wizardAcWh = wizardV2Loads
          .filter((l) => l.enabled && l.isAc)
          .reduce((sum, l) => sum + l.watts * l.hoursPerDay * l.dutyCycle * l.qty * 1.10, 0);
        const wizardDcWh = wizardV2Loads
          .filter((l) => l.enabled && !l.isAc)
          .reduce((sum, l) => sum + l.watts * l.hoursPerDay * l.dutyCycle * l.qty, 0);
        const wizardAcCount = wizardV2Loads.filter((l) => l.enabled && l.isAc).length;
        // Build a live system object from wizard state for RigComponentsTab
        const liveSystem: OffGridSystem = draftSystem ? {
          ...draftSystem,
          type: systemType,
          voltage: wizardVoltage,
          name: rigName || draftSystem.name,
          primaryUse: primaryUseFromDurations,
          autonomyDays,
          atomicInventory: atomicInventory.batteries.length > 0 ? atomicInventory : draftSystem.atomicInventory,
        } : {
          id: draftRigId ?? "wizard-draft",
          name: rigName || "My Rig",
          type: systemType,
          color: meta?.color ?? "#2d6a4f",
          voltage: wizardVoltage as 12 | 24,
          powerMode: "ac-dc" as const,
          vehicleMake: null, vehicleModel: null, vehicleYear: null, vehicleColor: null,
          vehicleLengthM: null, vehicleHeightM: null, vehicleWidthM: null, vehicleWeightKg: null,
          shorePower: hasAlt ? { hasInlet: true, inletAmps: 15, inletType: "15a_standard" } : null,
          existingComponents: { battery: null, panels: null, inverter: null, mppt: null, dcdc: null },
          atomicInventory,
          locationProfileIds: [], activeLocationProfileId: null,
          photoUrl: null, sortOrder: 0, buildStatus: "planning" as const,
          primaryUse: primaryUseFromDurations, locationHint: null, autonomyDays,
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
          motto: null, manufacturerBrand: null, manufacturerModel: null,
          manufacturerModelId: null, manufacturerYear: null, rigOrigin: "diy" as const,
          isDemo: !user,
        } as OffGridSystem;
        // Build location profile from wizard region
        const liveLocation: import("@/lib/systemData").LocationProfile | null = selectedRegion ? {
          id: "wizard-loc", systemId: liveSystem.id, name: selectedRegion.label,
          locationName: selectedRegion.label, lat: selectedRegion.lat, lon: selectedRegion.lon,
          country: selectedRegion.country, selectedSeasons,
          avgSunHours: seasonSunHours ?? selectedRegion.sunHours ?? 5, tilt: null,
          roofDirection: null, shadeRisk: null, selectedMount: "roof_fixed" as const,
          selectedCharging: ["solar"], installationZones: [], autonomyDays,
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        } : null;
        return wrap(
          <WizardStepTransition skeleton={<WiringStepSkeleton />} holdMs={110}>
          <Suspense fallback={<WiringStepSkeleton />}>
          <div className="wizard-step-enter">
            {/* Back button */}
            <div className="flex items-center justify-between mb-4">
              <button onClick={goBack} className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:opacity-70 whitespace-nowrap" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-arrow-left-line" /> Back
              </button>
            </div>
            <RigComponentsTab
              system={liveSystem}
              locationProfile={liveLocation}
              wizardRegionCode={selectedRegion?.country ?? null}
              onSystemChanged={() => {
                // Refetch atomic inventory from DB since RigComponentsTab persisted it
                if (draftRigId && user) {
                  supabase.from("saved_systems").select("*").eq("id", draftRigId).maybeSingle().then(({ data }) => {
                    if (data?.atomic_inventory) {
                      setAtomicInventory(data.atomic_inventory as AtomicInventory);
                      // Detect battery chemistry from the first bank so derating uses the right DoD
                      const batts = (data.atomic_inventory as AtomicInventory).batteries;
                      if (batts.length > 0 && batts[0].chemistry) {
                        setBatteryChemistryOverride(batts[0].chemistry);
                      }
                    }
                  }).catch(() => {});
                }
              }}
              dailyWh={sizing.dailyWh}
              sunHours={seasonSunHours ?? selectedRegion?.sunHours ?? 5}
              peakLoadW={rigCalc.peakW}
              activeSeason={selectedSeasons[0] ?? undefined}
              concurrentPeakW={rigCalc.peakW}
              acConcurrentPeakW={wizardAcConcurrentPeakW}
              acUnscheduledPeakW={wizardAcUnscheduledPeakW}
              acWh={wizardAcWh}
              dcWh={wizardDcWh}
              acCount={wizardAcCount}
            />
            {/* Continue button */}
            <div className="mt-5">
              <button
                onClick={() => goToStep("outcome", "forward")}
                className="w-full flex items-center justify-center gap-2 py-3.5 md:py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{ background: "var(--color-learn)" }}
              >
                {atomicInventory.batteries.length > 0 ? <>Continue <i className="ri-arrow-right-line" /></> : <>Skip — no gear yet <i className="ri-arrow-right-line" /></>}
              </button>
            </div>
          </div>
          </Suspense>
          </WizardStepTransition>
        );
      }





      case "brand": {
        return wrap(
          <WizardBrandStep
            selectedType={selectedType}
            selectedRegion={selectedRegion}
            homeCountry={homeCountry}
            meta={meta}
            onBack={goBack}
            onSelectBrand={handleSelectBrand}
            onSkipToLoads={() => goToStep("quickLoads", "forward")}
          />
        );
      }

      case "model": {
        if (!selectedBrand) return null;
        return wrap(
          <WizardModelStep
            selectedBrand={selectedBrand}
            onBack={goBack}
            onSelectModel={handleSelectModel}
          />
        );
      }

      case "confirmSpec": {
        if (!editableSpec || !selectedModelId) return null;
        return wrap(
          <WizardConfirmSpecStep
            editableSpec={editableSpec}
            selectedModelId={selectedModelId}
            onBack={goBack}
            onContinue={() => goToStep("pluggedIn", "forward")}
          />
        );
      }

      case "outcome":
        return wrap(
          <WizardStepTransition skeleton={<OutcomeStepSkeleton />} holdMs={150}>
          <Suspense fallback={<OutcomeStepSkeleton />}>
          <WizardOutcomeStep
            intent={intent}
            mode={mode}
            haveType={haveType ?? null}
            sizingResult={calculateSizing()}
            selectedRegion={selectedRegion ? { label: selectedRegion.label, id: selectedRegion.id, sunHours: selectedRegion.sunHours } : null}
            selectedSeasons={selectedSeasons}
            selectedLoads={selectedLoads}
            activeLoads={getAllActiveLoads()}
            seasonalDailyWh={seasonalDailyWh}
            atomicInventory={atomicInventory}
            rigName={rigName}
            systemType={systemType}
            voltage={wizardVoltage}
            autonomyDays={autonomyDays}
            user={user}
            savedSystemId={savedSystemId}
            saving={saving}
            onRigNameChange={handleRigNameChange}
            onFinalize={handleFinalize}
            onGuestSignup={handleGuestSignup}
            onBack={goBack}
            systemEfficiency={wizardSystemEfficiency}
            realTempMeanC={climateRealTempC}
            realColdTempC={climateColdTempC}
            sunHoursSource={solarProfile ? "era5_satellite" : "region_average"}
            batteryChemistry={(batteryChemistryOverride as BatteryChemistry) ?? null}
            peakWatts={rigCalc.peakW}
            tripDays={maxTripDays}
          />
          </Suspense>
          </WizardStepTransition>
        );

      case "saving":
        return (
          <div className="flex flex-col items-center text-center py-8">
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 30%, transparent)" }}>
              <i className="ri-loader-4-line animate-spin text-2xl" style={{ color: "var(--color-success)" }} />
            </div>
            <h3 className="text-lg font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Building your rig...</h3>
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Crunching the numbers</p>
          </div>
        );

      default:
        return null;
    }
  };

  // While checking for a saved draft, show a neutral loading spinner so we don't
  // flash the first wizard step before jumping to the user's actual draft step.
  if (!draftCheckComplete || draftCreating) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3" style={{ background: "var(--color-surface)" }}>
        <i className="ri-loader-4-line animate-spin text-3xl" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
          {draftCreating ? "Setting up your workspace..." : "Loading..."}
        </p>
      </div>
    );
  }

  // Draft creation failed — show error with retry
  if (draftError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8" style={{ background: "var(--color-surface)" }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, var(--color-surface))" }}>
          <i className="ri-error-warning-line text-2xl" style={{ color: "var(--color-danger)" }} />
        </div>
        <h3 className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>Couldn&apos;t start wizard</h3>
        <p className="text-sm text-center max-w-sm" style={{ color: "var(--color-ink-muted)" }}>{draftError}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer"
          style={{ background: "var(--color-learn)" }}
        >
          <i className="ri-refresh-line mr-2" /> Try again
        </button>
      </div>
    );
  }

  return (
    <>
      <WizardShell
        step={step}
        stepOrder={headerStepOrder}
        stepLabels={headerLabels}
        selectedSeasons={selectedSeasons}
        selectedRegion={selectedRegion ? { label: selectedRegion.label, lat: selectedRegion.lat } : null}
        showSaveExit={!!user && step !== "saving" && step !== "outcome"}
        onSaveExit={handleSaveExit}
        isGuestFlow={!user}
        firstStepHidden={false}
        wizardMode={mode}
        helpContext={wizardHelpContext}
      >
        {/* Draft banner removed — wizard now auto-jumps to draft step on load */}

        {/* Solar profile fetch failed — show subtle warning that we're using fallback data */}
        {solarProfileError && selectedRegion && (
          <div
            className="mx-4 mb-4 rounded-xl px-4 py-2.5 flex items-center gap-2.5"
            style={{
              background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))",
            }}
          >
            <i className="ri-cloud-off-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <span className="font-bold" style={{ color: "var(--color-warning)" }}>Solar data unavailable</span>{" "}
              for {selectedRegion.label}. Using regional averages — your sizing will still be accurate, just less precise.
            </p>
            <button
              onClick={wizardClimate.retry}
              className="ml-auto text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap flex-shrink-0 transition-all hover:opacity-80"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))",
                color: "var(--color-warning)",
              }}
            >
              <i className="ri-refresh-line mr-1" />Retry
            </button>
          </div>
        )}

        <WizardErrorBoundary onReset={() => {
          const pane = document.getElementById("wizard-scroll-pane");
          if (pane) pane.scrollTo({ top: 0, behavior: "smooth" });
        }}>
          {renderStep()}
        </WizardErrorBoundary>
      </WizardShell>

      {showCrunching && (
        <WizardCrunching
          regionLabel={selectedRegion?.label}
          rigLabel={meta?.label.split(" / ")[0]}
          selectedSeasons={selectedSeasons}
          selectedLoads={Array.from(selectedLoads)}
        />
      )}

      {/* Scout rig limit modal */}
      {showScoutLimitModal && scoutExistingRig && (
        <ScoutRigLimitGate
          show={showScoutLimitModal}
          existingRig={scoutExistingRig}
          newRigName={rigName.trim() || `My ${meta?.label.split(" / ")[0] ?? "Rig"}`}
          onReplace={async () => {
            setShowScoutLimitModal(false);
            setScoutExistingRig(null);
            try {
              await executeSaveRig();
            } catch (err: unknown) {
              setSaving(false);
              setShowCrunching(false);
              const message = err instanceof Error ? err.message : "Something went wrong creating your rig";
              showToast(message, "error");
            }
          }}
          onClose={() => { setShowScoutLimitModal(false); setScoutExistingRig(null); }}
        />
      )}
    </>
  );
}

/**
 * PluggedInStep — wraps LoadPlannerRig with automatic seeding of default loads.
 *
 * On first render (loads === []), converts `seedLoadIds` (the old selectedLoads Set)
 * into LoadInstance[] via instanceFromCatalog, ensuring the Loads step is never blank.
 * After that, all changes are driven by LoadPlannerRig's onLoadsChange.
 */
interface PluggedInStepProps {
  systemType: string;
  selectedSeasons: import("@/lib/seasonDetect").SeasonKey[];
  voltage: number;
  sunHours: number;
  autonomyDays: number;
  inverterWatts?: number;
  /** Pre-selected load IDs from the old wizard flow (selectedLoads Set) */
  seedLoadIds: Set<string>;
  loads: import("./loadPlannerV2/types").LoadInstance[];
  onLoadsChange: (loads: import("./loadPlannerV2/types").LoadInstance[]) => void;
}

function PluggedInStep({
  systemType,
  selectedSeasons,
  voltage,
  sunHours,
  autonomyDays,
  inverterWatts,
  seedLoadIds,
  loads,
  onLoadsChange,
}: PluggedInStepProps) {
  // Seed default loads on first render when the loads array is empty.
  // We fire this synchronously via a ref so it runs exactly once.
  const seeded = useRef(false);

  if (!seeded.current && loads.length === 0 && seedLoadIds.size > 0) {
    seeded.current = true;
    const seeded_instances: import("./loadPlannerV2/types").LoadInstance[] = [];
    // Try to match each selected ID against the LoadPlannerV2 catalog
    for (const id of seedLoadIds) {
      const entry = LOAD_CATALOG.find((e) => e.id === id);
      if (entry && !seeded_instances.some((l) => l.presetId === id)) {
        // Mark seasonal loads based on their naturalSeasons
        const inst = instanceFromCatalog(entry);
        seeded_instances.push(inst);
      }
    }
    // If seedLoadIds contained nothing matching the V2 catalog, fall back to
    // DEFAULT_SELECTIONS_BY_TYPE for the rig type so the step is never blank.
    if (seeded_instances.length === 0) {
      const defaults = DEFAULT_SELECTIONS_BY_TYPE[systemType] ?? DEFAULT_SELECTIONS_BY_TYPE.van ?? [];
      for (const id of defaults) {
        const entry = LOAD_CATALOG.find((e) => e.id === id);
        if (entry && !seeded_instances.some((l) => l.presetId === id)) {
          seeded_instances.push(instanceFromCatalog(entry));
        }
      }
    }
    if (seeded_instances.length > 0) {
      // Call onLoadsChange synchronously during render is not safe in React — defer
      // to a microtask so we stay within rules of React.
      Promise.resolve().then(() => onLoadsChange(seeded_instances));
    }
  }

  // If loads is still empty (before microtask fires), render a brief skeleton indicator
  // so the panel isn't visually blank on first render.
  return (
    <LoadPlannerRig
      systemType={systemType}
      selectedSeasons={selectedSeasons}
      voltage={voltage}
      sunHours={sunHours}
      autonomyDays={autonomyDays}
      inverterWatts={inverterWatts}
      loads={loads}
      onLoadsChange={onLoadsChange}
      hideHeader
    />
  );
}