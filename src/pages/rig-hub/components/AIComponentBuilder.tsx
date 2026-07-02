/**
 * AIComponentBuilder — Structured intake modal for the component builder.
 *
 * 4-step wizard: Your Rig → Budget & Brand → Monitoring & Power → Review & Build
 * Then generates recommendations via ai-component-builder edge function.
 *
 * Key features:
 *  - Budget → Brand linkage (budget tier filters available brands)
 *  - Regional brand filtering (not all brands available everywhere)
 *  - Brand → Monitoring linkage (monitoring options filtered by selected brand)
 *  - Rig-aware shore power (skip if rig has no AC capability)
 *  - Driving pattern with "no charge" option
 *  - Component search animation during generation
 *  - Portal-rendered modal for proper viewport positioning
 */

import { useState, useMemo, useCallback } from "react";
import { useRegion } from "@/hooks/useRegion";
import { supabase } from "@/lib/supabase";
import { safeInventory } from "@/lib/atomicComponents";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import Portal from "@/components/base/Portal";
import ComponentSearchAnimation from "@/components/base/ComponentSearchAnimation";
import {
  runCompatibilityCheck,
  getCompatSummaryForDisplay,
  type MonitoringPreference,
  type CompatReport,
} from "@/lib/compatibilityEngine";

// ── Types ──────────────────────────────────────────────────

export type BudgetTier = "budget" | "mid" | "premium";
export type { MonitoringPreference as MonitoringStyle };
export type ShoreAccess = "never" | "sometimes" | "often";
export type DrivingPattern = "daily" | "weekend" | "stationary" | "no_charge";

interface GeneratedComponent {
  category: string;
  brand: string;
  model: string;
  specs: string;
  qty: number;
  why: string;
  estimatedPrice: string;
  priority: "critical" | "important" | "recommended";
  capCategory: string;
}

interface GeneratedSystem {
  summary: string;
  components: GeneratedComponent[];
  totalEstimatedCost: string;
  nextSteps: string[];
}

interface Props {
  system: OffGridSystem;
  locationProfile?: LocationProfile | null;
  dailyWh?: number;
  sunHours?: number;
  peakLoadW?: number;
  onClose: () => void;
  onSelectComponent?: (component: GeneratedComponent) => void;
}

// ── Rig awareness ──────────────────────────────────────────

const DRIVABLE_TYPES = new Set(["van", "rv", "truck", "rooftop_tent", "marine", "skoolie"]);
const NON_DRIVABLE_TYPES = new Set(["cabin", "caravan", "camper_trailer"]);

// ── Brand availability by region ───────────────────────────

const BRAND_REGION_MAP: Record<string, string[]> = {
  victron: ["AU", "US", "CA", "NZ", "ZA", "UK", "EU"],
  redarc: ["AU", "NZ"],
  renogy: ["AU", "US", "CA", "NZ", "ZA", "UK", "EU"],
  enerdrive: ["AU", "NZ"],
};

function getAvailableBrands(region: string): string[] {
  return Object.entries(BRAND_REGION_MAP)
    .filter(([, regions]) => regions.includes(region))
    .map(([brand]) => brand);
}

// ── Budget → Brand linkage ─────────────────────────────────

const BUDGET_BRAND_MAP: Record<BudgetTier, string[]> = {
  budget: ["renogy", "victron", "redarc", "enerdrive"],
  mid: ["renogy", "victron", "redarc", "enerdrive"],
  premium: ["victron", "redarc", "enerdrive"],
};

function getBudgetBrands(budget: BudgetTier, region: string): string[] {
  const budgetBrands = BUDGET_BRAND_MAP[budget];
  const regionBrands = getAvailableBrands(region);
  return budgetBrands.filter((b) => regionBrands.includes(b));
}

// ── Brand → Monitoring linkage ─────────────────────────────

interface MonitoringOption {
  value: MonitoringPreference;
  label: string;
  desc: string;
  brands: string[]; // "all" means available for all brands
}

const ALL_MONITORING_OPTIONS: MonitoringOption[] = [
  {
    value: "app_simple",
    label: "App-based, simple",
    desc: "Bluetooth shunt with one app — easy setup, real-time SOC",
    brands: ["victron", "renogy", "redarc", "enerdrive"],
  },
  {
    value: "app_networked",
    label: "App-based + networking",
    desc: "All components share data for accuracy — full ecosystem",
    brands: ["victron", "renogy"],
  },
  {
    value: "physical_display",
    label: "Physical display",
    desc: "Dedicated screen on the wall — always visible, no phone needed",
    brands: ["victron", "renogy", "redarc", "enerdrive"],
  },
  {
    value: "none",
    label: "None — I'll add later",
    desc: "Skip monitoring for now — Watt will still size everything",
    brands: ["all"],
  },
];

function getMonitoringOptions(brandPref: string): MonitoringOption[] {
  if (brandPref === "mixed" || brandPref === "no_preference") {
    return ALL_MONITORING_OPTIONS;
  }
  return ALL_MONITORING_OPTIONS.filter(
    (opt) => opt.brands.includes("all") || opt.brands.includes(brandPref)
  );
}

// ── Shore power rig-aware ──────────────────────────────────

function hasAcCapability(system: OffGridSystem): boolean {
  const ai = safeInventory(system.atomicInventory);
  // Has existing inverter
  if (ai.inverters && ai.inverters.length > 0) return true;
  // System type typically supports AC
  const acCapableTypes = new Set(["van", "rv", "truck", "caravan", "camper_trailer", "skoolie", "marine"]);
  if (acCapableTypes.has(system.type ?? "")) return true;
  // Rooftop tent and cabin typically don't have AC
  return false;
}

// ── Component extraction from existing rig ─────────────────

function getExistingGearSummary(system: OffGridSystem): string | null {
  const ai = safeInventory(system.atomicInventory);
  const parts: string[] = [];

  if (ai.batteries.length > 0) {
    const totalAh = ai.batteries.reduce((s, b) => s + b.nominalAh * b.qty, 0);
    const brands = [...new Set(ai.batteries.map((b) => b.brand))].join(", ");
    parts.push(`${totalAh}Ah battery (${brands})`);
  }
  if (ai.solarArrays.length > 0) {
    const totalW = ai.solarArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
    const brands = [...new Set(ai.solarArrays.map((a) => a.brand))].join(", ");
    parts.push(`${totalW}W solar (${brands})`);
  }
  if (ai.chargeControllers.length > 0) {
    const ctrls = ai.chargeControllers.map((c) => `${c.brand} ${c.model}`).join(", ");
    parts.push(`MPPT: ${ctrls}`);
  }
  if (ai.inverters.length > 0) {
    const invs = ai.inverters.map((i) => `${i.brand} ${i.model} ${i.continuousW}W`).join(", ");
    parts.push(`Inverter: ${invs}`);
  }
  if (ai.dcdcChargers.length > 0) {
    const dcdcs = ai.dcdcChargers.map((d) => `${d.brand} ${d.model}`).join(", ");
    parts.push(`DC-DC: ${dcdcs}`);
  }
  if ((ai.monitoringDevices ?? []).length > 0) {
    const mons = (ai.monitoringDevices ?? []).map((m) => `${m.brand} ${m.model}`).join(", ");
    parts.push(`Monitoring: ${mons}`);
  }

  return parts.length > 0 ? parts.join(" · ") : null;
}

// ── Priority / category color helpers ──────────────────────

const PRIORITY_COLORS: Record<string, string> = {
  critical: "var(--color-danger)",
  important: "var(--color-warning)",
  recommended: "var(--color-learn)",
};

const CATEGORY_ICONS: Record<string, string> = {
  battery: "ri-battery-2-charge-line",
  solar_panel: "ri-sun-line",
  mppt_charger: "ri-cpu-line",
  inverter: "ri-flashlight-line",
  inverter_charger: "ri-plug-2-line",
  dc_dc_charger: "ri-car-line",
  monitoring: "ri-dashboard-line",
  power_hub: "ri-battery-charge-line",
  accessory: "ri-puzzle-line",
};

const BUDGET_OPTIONS: Array<{ value: BudgetTier; label: string; desc: string; brands: string[] }> = [
  { value: "budget", label: "Budget", desc: "Best value per dollar", brands: ["Renogy", "Kings", "EcoFlow"] },
  { value: "mid", label: "Mid-range", desc: "Balance of quality and price", brands: ["Renogy", "Enerdrive", "Victron"] },
  { value: "premium", label: "Premium", desc: "Top-tier reliability", brands: ["Victron", "Redarc", "Battle Born"] },
];

const BRAND_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "victron", label: "Victron ecosystem" },
  { value: "redarc", label: "Redarc" },
  { value: "renogy", label: "Renogy" },
  { value: "enerdrive", label: "Enerdrive" },
  { value: "mixed", label: "Mixed — best value per component" },
  { value: "no_preference", label: "No preference — you pick" },
];

const SHORE_OPTIONS: Array<{ value: ShoreAccess; label: string; desc: string }> = [
  { value: "never", label: "Never", desc: "Always off-grid — no powered sites" },
  { value: "sometimes", label: "Sometimes", desc: "Mix of powered sites and free camping" },
  { value: "often", label: "Often", desc: "Mostly caravan parks with hookups" },
];

const DRIVING_OPTIONS: Array<{ value: DrivingPattern; label: string; desc: string }> = [
  { value: "daily", label: "Daily driving", desc: "Commuting or road tripping — alternator charges often" },
  { value: "weekend", label: "Weekend trips", desc: "Parked most of the week, driven on weekends" },
  { value: "stationary", label: "Stationary", desc: "Parked for weeks at a time — solar is primary" },
  { value: "no_charge", label: "No charge while driving", desc: "Skip DC-DC — rely on solar and shore only" },
];

const WIZARD_STEPS = [
  { step: 1, label: "Your Rig", icon: "ri-truck-line" },
  { step: 2, label: "Budget & Brand", icon: "ri-price-tag-3-line" },
  { step: 3, label: "Monitoring & Power", icon: "ri-dashboard-line" },
  { step: 4, label: "Review & Build", icon: "ri-sparkling-2-line" },
];

// ── Schema.org structured data generator ───────────────────

function generateBuildReviewPost(system: OffGridSystem, generated: GeneratedSystem): { title: string; body: string; tags: string[] } {
  const voltage = system.voltage ?? 12;
  const rigType = system.type ?? "van";
  const brands = [...new Set(generated.components.map((c) => c.brand))];

  const title = `What would you change? ${voltage}V ${SYSTEM_TYPE_META[rigType]?.label ?? rigType} build — ${generated.components.filter((c) => c.priority === "critical").map((c) => `${c.brand} ${c.model}`).join(", ")}`;

  const componentList = generated.components
    .map((c) => `- ${c.qty}x ${c.brand} ${c.model} (${c.specs}) — ${c.estimatedPrice} [${c.priority}]`)
    .join("\n");

  const body = [
    `I'm planning a ${voltage}V ${SYSTEM_TYPE_META[rigType]?.label ?? rigType} electrical system. Here's what the AI builder recommended:\n`,
    componentList,
    `\n**Total estimated: ${generated.totalEstimatedCost}**`,
    `\n**AI summary:** ${generated.summary}`,
    `\n**What would you change?** Any components you'd swap out? Anything overkill or missing? Would love to hear from people who've actually built similar systems.`,
  ].join("\n");

  const tags = ["build-review", rigType, `${voltage}v`, ...brands.map((b) => b.toLowerCase().replace(/\s+/g, "-"))];

  return { title, body, tags };
}

// ── Component ──────────────────────────────────────────────

export default function AIComponentBuilder({ system, locationProfile, dailyWh, sunHours, peakLoadW, onClose, onSelectComponent }: Props) {
  const voltage = system.voltage ?? 12;
  const rigType = system.type ?? "van";
  const isDrivable = DRIVABLE_TYPES.has(rigType);
  const isNonDrivable = NON_DRIVABLE_TYPES.has(rigType);
  const existingGearSummary = getExistingGearSummary(system);
  // Use location profile country for region detection; fall back to system location hint
  const region = useRegion(locationProfile?.country ?? system.locationHint ?? undefined);
  const acCapable = hasAcCapability(system);

  // ── Phase management ──
  const [phase, setPhase] = useState<"wizard" | "generating" | "result">("wizard");
  const [wizardStep, setWizardStep] = useState(1);

  const [budget, setBudget] = useState<BudgetTier>("mid");
  const [brandPref, setBrandPref] = useState<string>("no_preference");
  const [monitoring, setMonitoring] = useState<MonitoringPreference>("app_simple");
  const [shoreAccess, setShoreAccess] = useState<ShoreAccess>("sometimes");
  const [drivingPattern, setDrivingPattern] = useState<DrivingPattern>("weekend");

  const [generated, setGenerated] = useState<GeneratedSystem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [postingToForum, setPostingToForum] = useState(false);
  const [forumPosted, setForumPosted] = useState(false);

  // ── Derived brand filtering ──
  const availableBrands = useMemo(() => {
    const budgetBrands = getBudgetBrands(budget, region.regionCode);
    const allAvailable = getAvailableBrands(region.regionCode);
    // If budget brands are empty (edge case), fall back to all region brands
    const brands = budgetBrands.length > 0 ? budgetBrands : allAvailable;
    // Add mixed and no_preference as always available
    return [...brands, "mixed", "no_preference"];
  }, [budget, region]);

  const filteredBrandOptions = useMemo(() => {
    return BRAND_OPTIONS.filter((opt) => availableBrands.includes(opt.value));
  }, [availableBrands]);

  // If current brandPref is not in available brands, reset to "no_preference"
  const effectiveBrandPref = useMemo(() => {
    if (availableBrands.includes(brandPref)) return brandPref;
    return "no_preference";
  }, [brandPref, availableBrands]);

  // ── Derived monitoring filtering ──
  const monitoringOptions = useMemo(() => {
    return getMonitoringOptions(effectiveBrandPref);
  }, [effectiveBrandPref]);

  const effectiveMonitoring = useMemo(() => {
    if (monitoringOptions.some((opt) => opt.value === monitoring)) return monitoring;
    return monitoringOptions[0]?.value ?? "none";
  }, [monitoring, monitoringOptions]);

  // ── Compatibility check ──
  const compatReport = useMemo<CompatReport | null>(() => {
    const ai = safeInventory(system.atomicInventory);
    const mons = ai.monitoringDevices ?? [];
    const hasAnyComponents = ai.batteries.length > 0 || ai.solarArrays.length > 0 ||
      ai.chargeControllers.length > 0 || ai.inverters.length > 0 ||
      ai.dcdcChargers.length > 0 || mons.length > 0;
    if (!hasAnyComponents) return null;

    return runCompatibilityCheck({
      monitoringPreference: effectiveMonitoring,
      inventory: ai,
      systemVoltage: voltage,
      brandPreference: effectiveBrandPref !== "mixed" && effectiveBrandPref !== "no_preference" ? effectiveBrandPref : undefined,
      budgetTier: budget,
      isDrivable,
    });
  }, [effectiveMonitoring, system, voltage, effectiveBrandPref, budget, isDrivable]);

  const compatDisplay = compatReport ? getCompatSummaryForDisplay(compatReport) : null;

  // ── Autonomy: derived from location profile seasonal settings, then primaryUse, then fallback ──
  const PRIMARY_USE_AUTONOMY: Record<string, number> = {
    weekend: 1,
    touring: 2,
    fulltime: 3,
    work: 2,
    emergency: 2,
  };
  // Maps string autonomy labels (e.g. "weekend", "week") to numeric days
  const AUTONOMY_STRING_MAP: Record<string, number> = {
    weekend: 1, week: 2, fulltime: 3, work: 2, emergency: 2,
  };
  const autonomyDays = useMemo(() => {
    // 1. Location profile seasonal autonomy — may be strings ("weekend") or numbers
    const sa = locationProfile?.seasonalAutonomy;
    if (sa && typeof sa === "object") {
      const vals = Object.values(sa as Record<string, unknown>)
        .map((v) => {
          if (typeof v === "number" && v > 0) return v;
          if (typeof v === "string") return AUTONOMY_STRING_MAP[v.toLowerCase()] ?? null;
          return null;
        })
        .filter((v): v is number => v !== null && v > 0);
      if (vals.length > 0) return Math.max(1, Math.min(...vals));
    }
    // 2. Derive from primaryUse
    if (system.primaryUse) return Math.max(1, PRIMARY_USE_AUTONOMY[system.primaryUse] ?? 2);
    // 3. system.autonomyDays only if not the DB default
    if (system.autonomyDays && system.autonomyDays !== 2) return Math.max(1, system.autonomyDays);
    return 2;
  }, [locationProfile?.seasonalAutonomy, system.primaryUse, system.autonomyDays]);

  // ── Duration label from primaryUse ──
  const DURATION_LABELS: Record<string, string> = {
    weekend: "Weekend",
    touring: "Week",
    fulltime: "Long-term",
    work: "Work trip",
    emergency: "Emergency",
  };
  const durationLabel = system.primaryUse ? (DURATION_LABELS[system.primaryUse] ?? null) : null;

  // ── Peak season from locationProfile seasons or system ──
  // Uses the season with lowest sun hours (the season we size for)
  const peakSizingSeason = useMemo(() => {
    if (locationProfile?.selectedSeasons && locationProfile.selectedSeasons.length > 0) {
      const seasons = locationProfile.selectedSeasons;
      // If winter is in the seasons, we size for winter (worst case)
      if (seasons.includes("winter")) return "Winter";
      if (seasons.includes("autumn")) return "Autumn";
      // Otherwise name the first season
      const first = seasons[0];
      return first.charAt(0).toUpperCase() + first.slice(1);
    }
    return null;
  }, [locationProfile]);

  // ── Goals recap ──
  const goalsRecap = useMemo(() => {
    const meta = SYSTEM_TYPE_META[rigType];
    const parts: string[] = [];
    parts.push(`Building a ${voltage}V ${meta?.label ?? rigType}`);
    if (system.primaryUse) {
      const useLabels: Record<string, string> = {
        weekend: "for weekend trips", fulltime: "for full-time living",
        touring: "for touring", work: "as a work vehicle",
      };
      parts.push(useLabels[system.primaryUse] ?? `for ${system.primaryUse}`);
    }
    if (dailyWh && dailyWh > 0) parts.push(`with ~${Math.round(dailyWh).toLocaleString()}Wh/day of loads`);
    if (sunHours && sunHours > 0) {
      parts.push(`at ~${sunHours}h peak sun${peakSizingSeason ? ` in ${peakSizingSeason}` : ""}`);
    }
    if (system.locationHint) parts.push(`in ${system.locationHint}`);
    parts.push(`needing ~${autonomyDays} day${autonomyDays !== 1 ? "s" : ""} autonomy${durationLabel ? ` (${durationLabel})` : ""}`);
    return parts.join(" · ");
  }, [rigType, voltage, system, dailyWh, sunHours, autonomyDays, durationLabel, peakSizingSeason]);

  // ── Auto-detect existing gear ──
  const existingGearNote = useMemo(() => {
    if (!existingGearSummary) {
      const ai = safeInventory(system.atomicInventory);
      const hasAnyComponents = ai.batteries.length > 0 || ai.solarArrays.length > 0 ||
        ai.chargeControllers.length > 0 || ai.inverters.length > 0 ||
        ai.dcdcChargers.length > 0 || (ai.monitoringDevices ?? []).length > 0;
      if (!hasAnyComponents) return "You're starting from scratch — no existing components detected.";
      return null;
    }
    return `You already have: ${existingGearSummary}`;
  }, [existingGearSummary, system]);

  // ── Generate ──
  const handleGenerate = async () => {
    setPhase("generating");
    setError(null);

    try {
      const brandMap: Record<string, string[]> = {
        victron: ["Victron Energy"],
        redarc: ["Redarc"],
        renogy: ["Renogy"],
        enerdrive: ["Enerdrive"],
        mixed: [],
        no_preference: [],
      };

      const { data, error: fnError } = await supabase.functions.invoke("ai-component-builder", {
        body: {
          prompt: `Design a complete ${voltage}V off-grid electrical system for a ${SYSTEM_TYPE_META[rigType]?.label ?? rigType}.`,
          rigContext: goalsRecap,
          voltage,
          rigType,
          dailyWh,
          peakLoadW,
          sunHours,
          preferredBrands: brandMap[effectiveBrandPref] ?? [],
          budgetTier: budget,
          monitoringStyle: effectiveMonitoring,
          shorePowerAccess: acCapable ? shoreAccess : "never",
          drivingPattern: isDrivable ? drivingPattern : undefined,
          existingGear: existingGearSummary,
          autonomyDays: system.autonomyDays ?? 2,
        },
      });

      if (fnError) throw new Error(fnError.message);
      if (data?.error) throw new Error(data.error);

      setGenerated(data as GeneratedSystem);
      setPhase("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setPhase("wizard");
    }
  };

  // ── Post to forum ──
  const handlePostToForum = async () => {
    if (!generated) return;
    setPostingToForum(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please log in to post");
      const post = generateBuildReviewPost(system, generated);
      const { error: postErr } = await supabase.from("community_questions").insert({
        user_id: user.id,
        title: post.title,
        body: post.body,
        tags: post.tags,
        system_type: rigType,
        voltage,
        dailyWh,
        attached_system: {
          recommendedSystem: generated,
          rigName: system.name ?? "My Rig",
          rigType,
          voltage,
          dailyWh,
        },
        product_ids: generated.components.map((c) => `gid://shopify/Product/${c.model}`).slice(0, 10),
      });
      if (postErr) throw new Error(postErr.message);
      setForumPosted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPostingToForum(false);
    }
  };

  const TOTAL_STEPS = 4;

  // ── Brand label lookup for summary ──
  const brandLabel = BRAND_OPTIONS.find((b) => b.value === effectiveBrandPref)?.label ?? effectiveBrandPref;
  const budgetLabel = BUDGET_OPTIONS.find((b) => b.value === budget)?.label ?? budget;
  const monitoringLabel = monitoringOptions.find((m) => m.value === effectiveMonitoring)?.label ?? effectiveMonitoring;
  const shoreLabel = SHORE_OPTIONS.find((s) => s.value === shoreAccess)?.label ?? shoreAccess;
  const drivingLabel = DRIVING_OPTIONS.find((d) => d.value === drivingPattern)?.label ?? drivingPattern;

  // ── Budget card with brand preview ──
  const renderBudgetCard = useCallback((opt: typeof BUDGET_OPTIONS[0]) => {
    const isSelected = budget === opt.value;
    // Filter brands by region for the preview
    const regionBrands = getBudgetBrands(opt.value, region.regionCode);
    const brandPreview = regionBrands.length > 0
      ? regionBrands.map((b) => BRAND_OPTIONS.find((bo) => bo.value === b)?.label ?? b).join(" · ")
      : "Regional brands available";

    return (
      <button
        key={opt.value}
        onClick={() => setBudget(opt.value)}
        className="flex flex-col items-center gap-1.5 p-4 rounded-xl border cursor-pointer transition-all text-center"
        style={{
          background: isSelected ? "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))" : "var(--color-surface-alt)",
          borderColor: isSelected ? "var(--color-warning)" : "var(--color-border)",
        }}
      >
        <span className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{opt.label}</span>
        <span className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</span>
        <span className="text-[8px] font-bold px-2 py-0.5 rounded-full mt-1" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 8%, transparent)", color: "var(--color-ink-faint)" }}>
          {brandPreview}
        </span>
      </button>
    );
  }, [budget, region, setBudget]);

  // ── Modal content ──
  const modalContent = (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", maxWidth: "min(42rem, calc(100vw - 2rem))" }}>
        {/* Header */}
        <div className="flex items-center gap-3 p-5 border-b flex-shrink-0" style={{ borderColor: "var(--color-border)", background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
            <i className="ri-sparkling-2-line text-base" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-black text-white">Component Assistant</h2>
            <p className="text-[11px] text-white/60">Answer a few questions and Watt will design your complete system</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "rgba(255,255,255,0.10)" }}>
            <i className="ri-close-line text-sm text-white" />
          </button>
        </div>

        {/* Step indicator (only during wizard) */}
        {phase === "wizard" && (
          <div className="flex items-center gap-2 px-5 py-3 border-b flex-shrink-0 overflow-x-auto" style={{ borderColor: "var(--color-border)" }}>
            {WIZARD_STEPS.map((ws) => (
              <div key={ws.step} className="flex items-center gap-2 flex-shrink-0">
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all whitespace-nowrap"
                  style={{
                    background: wizardStep >= ws.step
                      ? `${wizardStep === ws.step ? "var(--color-learn)" : "color-mix(in srgb, var(--color-learn) 60%, transparent)"}`
                      : "transparent",
                    color: wizardStep < ws.step ? "var(--color-ink-faint)" : "white",
                  }}
                >
                  <i className={`${ws.icon} text-[9px]`} />
                  {ws.label}
                </div>
                {ws.step < TOTAL_STEPS && (
                  <div className="w-4 h-px flex-shrink-0" style={{ background: wizardStep > ws.step ? "var(--color-learn)" : "var(--color-border)" }} />
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto min-h-0">
          {/* ── STEP 1: Your Rig ── */}
          {phase === "wizard" && wizardStep === 1 && (
            <div className="p-5 flex flex-col gap-5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}>
                  Step 1 of 4
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Your Rig Profile</span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Here's what Watt already knows about your rig. This information was pulled from your wizard answers and current components.
              </p>

              {/* Goals recap */}
              <div className="rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))" }}>
                <div className="flex items-start gap-2.5">
                  <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-learn)" }} />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-learn)" }}>Rig Profile</p>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{goalsRecap}</p>
                  </div>
                </div>
              </div>

              {/* Region badge */}
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 8%, transparent)", color: "var(--color-ink-faint)" }}>
                  <i className="ri-global-line text-[8px] mr-0.5" />
                  {region.regionCode} region {region.detected ? "(auto-detected)" : ""}
                </span>
                {locationProfile?.country && (
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-travel) 8%, transparent)", color: "var(--color-travel)" }}>
                    <i className="ri-map-pin-line text-[8px] mr-0.5" />
                    {locationProfile.country}
                  </span>
                )}
              </div>

              {/* Existing gear */}
              {existingGearNote && (
                <div className="rounded-2xl p-4 flex items-start gap-2.5" style={{ background: existingGearSummary ? "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))" : "color-mix(in srgb, var(--color-ink-faint) 4%, var(--color-surface))", border: `1px solid ${existingGearSummary ? "color-mix(in srgb, var(--color-success) 15%, var(--color-border))" : "color-mix(in srgb, var(--color-ink-faint) 10%, var(--color-border))"}` }}>
                  <i className={`${existingGearSummary ? "ri-check-double-line" : "ri-information-line"} text-sm flex-shrink-0 mt-0.5`} style={{ color: existingGearSummary ? "var(--color-success)" : "var(--color-ink-faint)" }} />
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{existingGearNote}</p>
                </div>
              )}

              {/* Sizing context banner — season, duration, autonomy */}
              {(peakSizingSeason || durationLabel || autonomyDays) && (
                <div
                  className="rounded-xl px-3 py-2.5 flex items-center gap-2 flex-wrap"
                  style={{
                    background: "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))",
                    border: "1px solid color-mix(in srgb, var(--color-build) 20%, var(--color-border))",
                  }}
                >
                  <i className="ri-information-line text-xs flex-shrink-0" style={{ color: "var(--color-build)" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Sized for</span>
                  {peakSizingSeason && (
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: "color-mix(in srgb, var(--color-build) 14%, var(--color-surface))", color: "var(--color-build)" }}
                    >
                      <i className="ri-snowflake-line text-[8px] mr-0.5" />{peakSizingSeason}
                    </span>
                  )}
                  {durationLabel && (
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: "color-mix(in srgb, var(--color-travel) 14%, var(--color-surface))", color: "var(--color-travel)" }}
                    >
                      <i className="ri-calendar-2-line text-[8px] mr-0.5" />{durationLabel}
                    </span>
                  )}
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: "color-mix(in srgb, var(--color-success) 14%, var(--color-surface))", color: "var(--color-success)" }}
                  >
                    <i className="ri-battery-2-charge-line text-[8px] mr-0.5" />{autonomyDays}-day autonomy
                  </span>
                </div>
              )}

              {/* Quick stats */}
              <div className="grid grid-cols-4 gap-2">
                <div className="rounded-xl p-3 text-center" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[18px] font-black" style={{ color: "var(--color-ink)" }}>{voltage}V</p>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>System</p>
                </div>
                <div className="rounded-xl p-3 text-center" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[16px] font-black" style={{ color: "var(--color-ink)" }}>
                    {dailyWh ? (dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(dailyWh)}Wh`) : "—"}
                  </p>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Daily Use</p>
                </div>
                <div className="rounded-xl p-3 text-center" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[18px] font-black" style={{ color: "var(--color-ink)" }}>{sunHours ? `${sunHours}h` : "—"}</p>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                    {peakSizingSeason ? `Sun (${peakSizingSeason.slice(0, 3)})` : "Peak Sun"}
                  </p>
                </div>
                <div className="rounded-xl p-3 text-center" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
                  <p className="text-[18px] font-black" style={{ color: "var(--color-ink)" }}>{peakLoadW ? `${Math.round(peakLoadW)}W` : "—"}</p>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Peak Load</p>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                  <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 2: Budget & Brand ── */}
          {phase === "wizard" && wizardStep === 2 && (
            <div className="p-5 flex flex-col gap-5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}>
                  Step 2 of 4
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Budget & Brand</span>
              </div>

              {/* Budget tier */}
              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>How much are you planning to spend?</label>
                <div className="grid grid-cols-3 gap-2">
                  {BUDGET_OPTIONS.map((opt) => renderBudgetCard(opt))}
                </div>
              </div>

              {/* Brand preference — filtered by budget + region */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Any brand preference?</label>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 8%, transparent)", color: "var(--color-ink-faint)" }}>
                    {region.regionCode} region
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {filteredBrandOptions.map((opt) => (
                    <button key={opt.value}
                      onClick={() => setBrandPref(opt.value)}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer transition-all text-left"
                      style={{
                        background: effectiveBrandPref === opt.value ? "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))" : "var(--color-surface-alt)",
                        borderColor: effectiveBrandPref === opt.value ? "var(--color-learn)" : "var(--color-border)",
                      }}
                    >
                      <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0" style={{ borderColor: effectiveBrandPref === opt.value ? "var(--color-learn)" : "var(--color-border)" }}>
                        {effectiveBrandPref === opt.value && <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-learn)" }} />}
                      </div>
                      <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{opt.label}</span>
                    </button>
                  ))}
                </div>
                {filteredBrandOptions.length < BRAND_OPTIONS.length && (
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-information-line text-[8px] mr-0.5" />
                    Some brands aren't available in your region. Update your location in the Rig tab for more options.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ── STEP 3: Monitoring & Power ── */}
          {phase === "wizard" && wizardStep === 3 && (
            <div className="p-5 flex flex-col gap-5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}>
                  Step 3 of 4
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Monitoring & Power</span>
              </div>

              {/* Monitoring style — filtered by brand */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>How do you want to monitor your system?</label>
                  {effectiveBrandPref !== "mixed" && effectiveBrandPref !== "no_preference" && (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}>
                      {BRAND_OPTIONS.find((b) => b.value === effectiveBrandPref)?.label ?? effectiveBrandPref}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {monitoringOptions.map((opt) => (
                    <button key={opt.value}
                      onClick={() => setMonitoring(opt.value)}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer transition-all text-left"
                      style={{
                        background: effectiveMonitoring === opt.value ? "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))" : "var(--color-surface-alt)",
                        borderColor: effectiveMonitoring === opt.value ? "var(--color-learn)" : "var(--color-border)",
                      }}
                    >
                      <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0" style={{ borderColor: effectiveMonitoring === opt.value ? "var(--color-learn)" : "var(--color-border)" }}>
                        {effectiveMonitoring === opt.value && <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-learn)" }} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{opt.label}</p>
                        <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
                {effectiveBrandPref !== "mixed" && effectiveBrandPref !== "no_preference" && monitoringOptions.length < ALL_MONITORING_OPTIONS.length && (
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-information-line text-[8px] mr-0.5" />
                    Showing only {BRAND_OPTIONS.find((b) => b.value === effectiveBrandPref)?.label ?? effectiveBrandPref}-compatible monitoring options.
                  </p>
                )}
              </div>

              {/* Shore power — rig-aware */}
              {acCapable && (
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Shore Power Access</label>
                  <div className="grid grid-cols-3 gap-2">
                    {SHORE_OPTIONS.map((opt) => (
                      <button key={opt.value}
                        onClick={() => setShoreAccess(opt.value)}
                        className="flex flex-col items-center gap-1 p-3 rounded-xl border cursor-pointer transition-all text-center"
                        style={{
                          background: shoreAccess === opt.value ? "color-mix(in srgb, var(--color-community) 8%, var(--color-surface))" : "var(--color-surface-alt)",
                          borderColor: shoreAccess === opt.value ? "var(--color-community)" : "var(--color-border)",
                        }}
                      >
                        <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{opt.label}</span>
                        <span className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {!acCapable && (
                <div className="rounded-2xl p-4 flex items-start gap-2.5" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 4%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-ink-faint) 10%, var(--color-border))" }}>
                  <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
                  <div>
                    <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                      No AC capability detected — shore power skipped
                    </p>
                    <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                      {rigType === "rooftop_tent" || rigType === "cabin"
                        ? `${SYSTEM_TYPE_META[rigType]?.label ?? rigType} builds typically rely on solar and battery only.`
                        : "Watt will design a DC-only system without shore charging."}
                    </p>
                  </div>
                </div>
              )}

              {/* Driving pattern — ONLY for drivable rigs */}
              {isDrivable && (
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Driving Pattern</label>
                  <div className="grid grid-cols-2 gap-2">
                    {DRIVING_OPTIONS.map((opt) => (
                      <button key={opt.value}
                        onClick={() => setDrivingPattern(opt.value)}
                        className="flex flex-col items-center gap-1 p-3 rounded-xl border cursor-pointer transition-all text-center"
                        style={{
                          background: drivingPattern === opt.value ? "color-mix(in srgb, var(--color-travel) 8%, var(--color-surface))" : "var(--color-surface-alt)",
                          borderColor: drivingPattern === opt.value ? "var(--color-travel)" : "var(--color-border)",
                        }}
                      >
                        <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{opt.label}</span>
                        <span className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Compatibility warnings from existing inventory */}
              {compatReport && compatReport.warnings.length > 0 && (
                <div className="rounded-2xl border overflow-hidden" style={{ borderColor: `color-mix(in srgb, ${compatDisplay?.color ?? "var(--color-warning)"} 25%, var(--color-border))` }}>
                  <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ background: `color-mix(in srgb, ${compatDisplay?.color ?? "var(--color-warning)"} 6%, var(--color-surface))`, borderColor: "var(--color-border)" }}>
                    <i className={`${compatDisplay?.icon ?? "ri-alert-line"} text-sm flex-shrink-0`} style={{ color: compatDisplay?.color ?? "var(--color-warning)" }} />
                    <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: compatDisplay?.color ?? "var(--color-warning)" }}>
                      Compatibility Check
                    </span>
                    {compatDisplay?.badge && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${compatDisplay.color} 12%, transparent)`, color: compatDisplay.color }}>
                        {compatDisplay.badge}
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex flex-col gap-2">
                    {compatReport.warnings.map((w) => (
                      <div key={w.id} className="flex items-start gap-2 p-2.5 rounded-xl" style={{
                        background: w.type === "error"
                          ? "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))"
                          : w.type === "warn"
                          ? "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))"
                          : "var(--color-surface-alt)",
                        border: `1px solid ${w.type === "error" ? "color-mix(in srgb, var(--color-danger) 20%, var(--color-border))" : w.type === "warn" ? "color-mix(in srgb, var(--color-warning) 15%, var(--color-border))" : "var(--color-border)"}`,
                      }}>
                        <i className={`${w.type === "error" ? "ri-close-circle-line" : w.type === "warn" ? "ri-alert-line" : "ri-information-line"} text-xs flex-shrink-0 mt-0.5`}
                          style={{ color: w.type === "error" ? "var(--color-danger)" : w.type === "warn" ? "var(--color-warning)" : "var(--color-ink-faint)" }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{w.title}</p>
                          <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{w.message}</p>
                          {w.alternative && (
                            <p className="text-[9px] mt-1 font-semibold" style={{ color: "var(--color-success)" }}>
                              <i className="ri-lightbulb-line text-[8px] mr-0.5" />{w.alternative}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Non-drivable note */}
              {isNonDrivable && (
                <div className="rounded-2xl p-4 flex items-start gap-2.5" style={{ background: "color-mix(in srgb, var(--color-ink-faint) 4%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-ink-faint) 10%, var(--color-border))" }}>
                  <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
                  <div>
                    <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                      {rigType === "cabin" ? "No alternator charging — cabin builds rely on solar and shore power" : "No alternator charging — this rig type relies on solar and shore power"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 4: Review & Build ── */}
          {phase === "wizard" && wizardStep === 4 && (
            <div className="p-5 flex flex-col gap-5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)", color: "var(--color-warning)" }}>
                  Step 4 of 4
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Review & Build</span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Here's a summary of your choices. Watt will use these to design your system.
              </p>

              {/* Summary card */}
              <div className="rounded-2xl border p-4 flex flex-col gap-3" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
                    <i className="ri-truck-line text-sm flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Rig</p>
                      <p className="text-[11px] font-extrabold" style={{ color: "var(--color-ink)" }}>
                        {voltage}V {SYSTEM_TYPE_META[rigType]?.label ?? rigType}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
                    <i className="ri-price-tag-3-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Budget</p>
                      <p className="text-[11px] font-extrabold" style={{ color: "var(--color-ink)" }}>{budgetLabel}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
                    <i className="ri-community-line text-sm flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Brand</p>
                      <p className="text-[11px] font-extrabold" style={{ color: "var(--color-ink)" }}>{brandLabel}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
                    <i className="ri-dashboard-line text-sm flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Monitoring</p>
                      <p className="text-[11px] font-extrabold" style={{ color: "var(--color-ink)" }}>{monitoringLabel}</p>
                    </div>
                  </div>
                  {acCapable && (
                    <div className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
                      <i className="ri-plug-2-line text-sm flex-shrink-0" style={{ color: "var(--color-community)" }} />
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Shore Power</p>
                        <p className="text-[11px] font-extrabold" style={{ color: "var(--color-ink)" }}>{shoreLabel}</p>
                      </div>
                    </div>
                  )}
                  {isDrivable && (
                    <div className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
                      <i className="ri-car-line text-sm flex-shrink-0" style={{ color: "var(--color-travel)" }} />
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Driving</p>
                        <p className="text-[11px] font-extrabold" style={{ color: "var(--color-ink)" }}>{drivingLabel}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Pre-generation compatibility check */}
              {compatReport && !compatReport.isBuildable && (
                <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-danger) 25%, var(--color-border))" }}>
                  <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                  <div>
                    <p className="text-xs font-extrabold" style={{ color: "var(--color-danger)" }}>Compatibility issues detected</p>
                    <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      {compatReport.summary} Watt will try to work around them, but you may want to go back and adjust your monitoring preference.
                    </p>
                  </div>
                </div>
              )}
              {compatReport && compatReport.isBuildable && compatReport.warnings.length > 0 && (
                <div className="rounded-2xl p-3 flex items-start gap-3" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 18%, var(--color-border))" }}>
                  <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{compatReport.summary}</p>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                  <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>
                </div>
              )}
            </div>
          )}

          {/* ── Generating ── */}
          {phase === "generating" && (
            <ComponentSearchAnimation
              brandName={effectiveBrandPref !== "no_preference" && effectiveBrandPref !== "mixed" ? BRAND_OPTIONS.find((b) => b.value === effectiveBrandPref)?.label : undefined}
              systemType={rigType}
              voltage={voltage}
            />
          )}

          {/* ── Result ── */}
          {phase === "result" && generated && (
            <div className="p-5 flex flex-col gap-5">
              {/* Summary hero */}
              <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(255,255,255,0.12)" }}>
                    <i className="ri-check-double-line text-base" style={{ color: "var(--color-success)" }} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm font-black text-white">Your System Design</h3>
                    <p className="text-[11px] text-white/60 mt-1 leading-relaxed">{generated.summary}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 mt-4 pt-4 border-t" style={{ borderColor: "rgba(255,255,255,0.10)" }}>
                  <div className="flex items-center gap-1.5">
                    <i className="ri-cpu-line text-xs text-white/60" />
                    <span className="text-xs font-bold text-white">{generated.components.length} components</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <i className="ri-money-dollar-circle-line text-xs text-white/60" />
                    <span className="text-xs font-bold text-white">{generated.totalEstimatedCost}</span>
                  </div>
                </div>
              </div>

              {/* Components */}
              <div className="flex flex-col gap-3">
                <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Recommended Components</p>
                {generated.components.map((comp, idx) => (
                  <div key={idx}
                    className="rounded-2xl border p-4 flex items-start gap-3"
                    style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}
                  >
                    <div
                      className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
                      style={{ background: `color-mix(in srgb, ${PRIORITY_COLORS[comp.priority] ?? "var(--color-learn)"} 12%, var(--color-surface))` }}
                    >
                      <i className={`${CATEGORY_ICONS[comp.category] ?? "ri-box-3-line"} text-sm`} style={{ color: PRIORITY_COLORS[comp.priority] ?? "var(--color-learn)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{comp.qty}x {comp.brand} {comp.model}</p>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                          style={{
                            background: `color-mix(in srgb, ${PRIORITY_COLORS[comp.priority] ?? "var(--color-learn)"} 10%, transparent)`,
                            color: PRIORITY_COLORS[comp.priority] ?? "var(--color-learn)",
                          }}
                        >
                          {comp.priority}
                        </span>
                      </div>
                      <p className="text-[10px] leading-relaxed mb-1.5" style={{ color: "var(--color-ink-faint)" }}>{comp.specs}</p>
                      <div className="flex items-start gap-1.5 p-2 rounded-lg" style={{ background: "var(--color-surface-alt)" }}>
                        <i className="ri-lightbulb-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{comp.why}</p>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{comp.estimatedPrice}</span>
                        {onSelectComponent && (
                          <button
                            onClick={() => onSelectComponent(comp)}
                            className="text-[9px] font-bold px-2 py-1 rounded-lg border cursor-pointer transition-all hover:opacity-80 whitespace-nowrap"
                            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
                          >
                            <i className="ri-add-line text-[8px] mr-1" />Add
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Next Steps */}
              {generated.nextSteps.length > 0 && (
                <div className="rounded-2xl p-4 border" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
                  <p className="text-[10px] font-black uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>Next Steps</p>
                  <div className="flex flex-col gap-2">
                    {generated.nextSteps.map((step, i) => (
                      <div key={i} className="flex items-start gap-2.5">
                        <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}>
                          <i className="ri-check-line text-[9px]" style={{ color: "var(--color-success)" }} />
                        </div>
                        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{step}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Forum button */}
              {!forumPosted ? (
                <button
                  onClick={handlePostToForum}
                  disabled={postingToForum}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-bold cursor-pointer transition-all hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-community) 10%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-community) 25%, var(--color-border))", color: "var(--color-community)" }}
                >
                  {postingToForum ? (
                    <><i className="ri-loader-4-line animate-spin" />Posting...</>
                  ) : (
                    <><i className="ri-chat-3-line" />Post to community: What would you change?</>
                  )}
                </button>
              ) : (
                <div className="flex items-center gap-2 justify-center p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}>
                  <i className="ri-check-double-line text-sm" style={{ color: "var(--color-success)" }} />
                  <span className="text-xs font-bold" style={{ color: "var(--color-success)" }}>Posted to community!</span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                  <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t flex items-center gap-3 flex-shrink-0" style={{ borderColor: "var(--color-border)" }}>
          {phase === "wizard" && (
            <>
              <button
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                Cancel
              </button>

              {wizardStep > 1 && (
                <button
                  onClick={() => setWizardStep(wizardStep - 1)}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-arrow-left-line mr-1" />Back
                </button>
              )}

              <div className="flex-1" />

              {wizardStep < TOTAL_STEPS ? (
                <button
                  onClick={() => setWizardStep(wizardStep + 1)}
                  className="px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-learn)" }}
                >
                  Next <i className="ri-arrow-right-line ml-1" />
                </button>
              ) : (
                <button
                  onClick={handleGenerate}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "linear-gradient(135deg, var(--color-warning) 0%, var(--color-warning) 100%)" }}
                >
                  <i className="ri-sparkling-2-line" />Build My System
                </button>
              )}
            </>
          )}

          {phase === "result" && (
            <>
              <button
                onClick={() => { setPhase("wizard"); setWizardStep(1); setGenerated(null); setError(null); }}
                className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                <i className="ri-arrow-left-line mr-1.5" />Regenerate
              </button>
              <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-success)", color: "white" }}>
                <i className="ri-check-line mr-1.5" />Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return <Portal>{modalContent}</Portal>;
}