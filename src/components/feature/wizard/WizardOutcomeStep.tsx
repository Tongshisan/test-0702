import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useSeasonIntel } from "@/hooks/useSeasonIntel";
import { type WizardIntent } from "@/lib/wizardIntentCopy";
import { type BatteryChemistry } from "@/lib/solarEngine";
import { type SeasonKey } from "@/lib/seasonDetect";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type AtomicInventory } from "@/lib/atomicComponents";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { TYPE_DEFAULTS } from "@/lib/smartDefaults";
import type { SystemType } from "@/lib/systemData";
import { checkSolarCapacity, computeTripAwareSolarW } from "@/lib/solarCapacity";
import { computeDeratingFactors, type DeratingResult } from "@/lib/solarEngine";
import type { HaveType } from "@/pages/new-rig/components/HaveSelector";
import type { User } from "@supabase/supabase-js";
import CelebrationBurst from "@/components/base/CelebrationBurst";
import { CalcDataSourceStrip, type CalcDataSource } from "./DataProvenanceBadge";
import TraceabilityCard from "./outcome/TraceabilityCard";
import PlanSummaryCard from "./outcome/PlanSummaryCard";
import TripContextCard from "./outcome/TripContextCard";
import SeasonalComparisonTable from "./outcome/SeasonalComparisonTable";
import CRateCheck from "./outcome/CRateCheck";
import DefaultsAppliedCard from "./outcome/DefaultsAppliedCard";
import HandoffCard from "./outcome/HandoffCard";

function fmtWh(wh: number): string {
  return wh >= 1000 ? `${(wh / 1000).toFixed(1)}kWh` : `${Math.round(wh)}Wh`;
}

interface SizingResult {
  batteryAh: number;
  solarW: number;
  dailyWh: number;
  bufferedDailyWh?: number;
  sunHours: number;
  /** The season with highest combined load Wh — drives battery + solar sizing */
  worstLoadSeason?: "summer" | "autumn" | "winter" | "spring" | null;
}

interface WizardOutcomeStepProps {
  intent: WizardIntent | null;
  mode: "plan" | "gear" | "prebuilt";
  haveType: HaveType | null;
  sizingResult: SizingResult;
  selectedRegion: { label: string; id: string; sunHours: number } | null;
  selectedSeasons: SeasonKey[];
  selectedLoads: Set<string>;
  activeLoads: QuickLoad[];
  atomicInventory: AtomicInventory;
  rigName: string;
  systemType: string;
  voltage: number;
  autonomyDays: number;
  user: User | null;
  savedSystemId: string | null;
  saving: boolean;
  onRigNameChange: (name: string) => void;
  onFinalize: () => void;
  onGuestSignup: () => void;
  onBack: () => void;
  /** Real-world system efficiency (0–1) computed from derating. Passed from parent so it's consistent. */
  systemEfficiency?: number;
  realTempMeanC?: number | null;
  realColdTempC?: number | null;
  sunHoursSource?: "era5_satellite" | "community_measured" | "region_average" | "fallback";
  /** Battery chemistry selected in wiring step — used for DoD and C-rate checks */
  batteryChemistry?: BatteryChemistry | null;
  /** Peak concurrent load watts — used for C-rate safety check */
  peakWatts?: number;
  /** When true, hide the finalize / create CTA (used when rendering from rig hub analysis tab) */
  hideFinalize?: boolean;
  /** Maximum trip days from the season/duration step — used for trip-aware solar context */
  tripDays?: number;
  /** Real per-season daily Wh from load calc engine — used by seasonal table instead of multipliers */
  seasonalDailyWh?: Partial<Record<SeasonKey, number>>;
}

/* ── Intent-aware headline ─────────────────────────────────────── */
function getOutcomeHeadline(intent: WizardIntent | null, haveType: HaveType | null, mode: string, systemType: string): { title: string; subtitle: string } {
  const rigLabel = SYSTEM_TYPE_META[systemType]?.label.split(" / ")[0] ?? "Rig";

  // Intents with strong personal copy that should override haveType
  if (intent === "upgrade_existing") {
    return { title: "Your upgrade gap analysis", subtitle: "Here's what's missing, by how much, and the smartest order to fix it." };
  }
  if (intent === "plan_trip") {
    return { title: "Your rig is logged", subtitle: "Here's your power budget. The trip planner is ready for you." };
  }
  if (intent === "get_help") {
    return { title: "Diagnostic summary", subtitle: "Here's what we found. Watt can take it from here." };
  }

  // haveType-driven overrides — personal, context-aware copy for gear intents
  if (haveType === "nothing") {
    return { title: "Here's your shopping list", subtitle: `Everything you need to power your ${rigLabel} off-grid, sized to your loads and travel style.` };
  }
  if (haveType === "fully_built" || haveType === "factory_built") {
    return { title: `Here's how your ${rigLabel} checks out`, subtitle: "We compared your actual gear against your loads and flagged anything that needs attention." };
  }
  if (haveType === "some_gear") {
    return { title: `Here's your ${rigLabel} snapshot`, subtitle: "What's logged, what's sized, and what needs attention." };
  }

  const map: Record<WizardIntent, { title: string; subtitle: string }> = {
    plan_from_scratch: {
      title: `Your ${rigLabel} requirements`,
      subtitle: "Every number is traceable. Here's exactly how we calculated it.",
    },
    build_new_rig: {
      title: `Your ${rigLabel} requirements`,
      subtitle: "Here's your battery, solar, and daily demand — with traceable math.",
    },
    already_have_gear: {
      title: "Compatibility snapshot",
      subtitle: "Here's what you have, what works, and what needs attention.",
    },
    upgrade_existing: {
      title: "Your upgrade gap analysis",
      subtitle: "Here's what's missing, by how much, and the smartest order to fix it.",
    },
    prebuilt_kit: {
      title: "Factory spec confirmed",
      subtitle: "Here's what the factory claims, what you confirmed, and what it means.",
    },
    plan_trip: {
      title: "Your rig is logged",
      subtitle: "Here's your power budget. The trip planner is ready for you.",
    },
    get_help: {
      title: "Diagnostic summary",
      subtitle: "Here's what we found. Watt can take it from here.",
    },
  };
  if (!intent) return { title: `Your ${rigLabel} profile is ready`, subtitle: "Review your system and give it a name." };
  return map[intent] ?? { title: `Your ${rigLabel} profile is ready`, subtitle: "Review your system and give it a name." };
}

/* ── Intent color (uses theme vars when possible) ──────────────────── */
function getIntentColor(intent: WizardIntent | null): string {
  if (!intent) return "var(--color-build)";
  const map: Record<WizardIntent, string> = {
    plan_from_scratch: "var(--color-build)",
    build_new_rig: "var(--color-learn)",
    already_have_gear: "var(--color-upgrade)",
    upgrade_existing: "var(--color-build)",
    prebuilt_kit: "var(--color-community)",
    plan_trip: "var(--color-travel)",
    get_help: "var(--color-help)",
  };
  return map[intent];
}

/* ── Main component ──────────────────────────────────────────────── */
export default function WizardOutcomeStep({
  intent,
  mode,
  haveType: _haveType,
  sizingResult,
  selectedRegion,
  selectedSeasons,
  selectedLoads,
  activeLoads,
  atomicInventory,
  rigName,
  systemType,
  voltage,
  autonomyDays,
  user,
  savedSystemId,
  saving,
  onRigNameChange,
  onFinalize,
  onGuestSignup,
  onBack,
  systemEfficiency: externalSystemEfficiency,
  realTempMeanC,
  realColdTempC,
  sunHoursSource = "region_average",
  batteryChemistry,
  peakWatts = 0,
  hideFinalize = false,
  tripDays,
  seasonalDailyWh,
}: WizardOutcomeStepProps) {
  const navigate = useNavigate();
  const [celebrate, setCelebrate] = useState(savedSystemId !== null);

  // Real ERA5 PSH data for seasonal table — replaces hardcoded multipliers when available
  const seasonIntel = useSeasonIntel(selectedRegion?.id ?? null, systemType);

  // Compute dynamic system efficiency — use externally provided value if available,
  // otherwise compute from rig type + seasons. This ensures all traceability and
  // adequacy warnings use the same efficiency factor as the sizing math.
  const { systemEfficiency, deratingBreakdown } = useMemo(() => {
    if (externalSystemEfficiency != null) {
      return { systemEfficiency: externalSystemEfficiency, deratingBreakdown: null as DeratingResult | null };
    }
    const d = computeDeratingFactors({
      system_type: systemType,
      voltage,
      avg_sun_hours: sizingResult.sunHours,
      selected_seasons: selectedSeasons,
      autonomy_days: autonomyDays,
      mount_type: null,
      tilt_angle: null,
      roof_direction: null,
      shade_risk: null,
      real_temp_mean_c: realTempMeanC ?? null,
      real_cold_temp_c: realColdTempC ?? null,
    });
    const retention = 1 - (d.totalSolarLossPercent / 100);
    return { systemEfficiency: Math.max(0.45, Math.min(0.90, retention)), deratingBreakdown: d };
  }, [externalSystemEfficiency, systemType, voltage, sizingResult.sunHours, selectedSeasons, autonomyDays, realTempMeanC, realColdTempC]);

  // Use the raw dailyWh — physics losses are handled by computeDeratingFactors, no 1.15 multiplier
  const displayDailyWh = sizingResult.bufferedDailyWh ?? sizingResult.dailyWh;

  const { title, subtitle } = getOutcomeHeadline(intent, _haveType, mode, systemType);
  const intentColor = getIntentColor(intent);
  const meta = SYSTEM_TYPE_META[systemType];
  const rigLabel = meta?.label.split(" / ")[0] ?? "Rig";

  const SEASON_META_OUTCOME: Record<string, { label: string; icon: string; color: string }> = {
    summer: { label: "Summer", icon: "ri-sun-line",       color: "#c8860a" },
    autumn: { label: "Autumn", icon: "ri-leaf-line",      color: "#a0522d" },
    winter: { label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
    spring: { label: "Spring", icon: "ri-flower-line",    color: "#6b8e5a" },
  };
  const worstLoadSeason = sizingResult.worstLoadSeason;
  const worstLoadSeasonMeta = worstLoadSeason ? SEASON_META_OUTCOME[worstLoadSeason] : null;
  const isGuest = !user;
  const isAlreadySaved = savedSystemId !== null;

  // Derive shore power and effective chemistry from atomic inventory
  const hasShorePower = atomicInventory.inverters.some((i) => i.hasCharger) || atomicInventory.dcdcChargers.length > 0;
  const effectiveBatteryChemistry: BatteryChemistry | null = batteryChemistry ?? (
    atomicInventory.batteries.length > 0
      ? (atomicInventory.batteries[0].chemistry as BatteryChemistry)
      : null
  );

  // Derive alternator defaults from rig type (from smartDefaults TYPE_DEFAULTS)
  const typeDefaults = TYPE_DEFAULTS[systemType as SystemType] ?? TYPE_DEFAULTS.van;
  const defaultHasAlternator = typeDefaults.hasAlternator;
  const defaultAlternatorAmps = typeDefaults.alternatorAmps;

  // Actual battery capacity from logged gear — used for C-rate check (not sizing recommendation)
  const actualBatteryAh = atomicInventory.batteries.reduce((sum, b) => sum + b.nominalAh * b.qty, 0);

  const capacityCheck = checkSolarCapacity(systemType, sizingResult.solarW);
  const displaySolarW = capacityCheck.cappedSolarW;

  // Is this a "fresh plan" intent where sizing story matters?
  const isFreshPlan = intent === "plan_from_scratch" || intent === "build_new_rig" || _haveType === "nothing";
  // Is this a gear/upgrade/prebuilt intent where compatibility matters?
  const isGearIntent = intent === "already_have_gear" || intent === "upgrade_existing" || intent === "prebuilt_kit" || intent === "plan_trip" || intent === "get_help";

  // Intent-aware exit routes — land on home (/) with contextual continuation params
  const getExitRoute = () => {
    if (!savedSystemId) return "/";
    const base = `/?rigId=${savedSystemId}&fromWizard=true`;
    const routes: Record<WizardIntent, string> = {
      build_new_rig: `${base}&continueIntent=build_new_rig`,
      plan_trip: `/trip-planner?rigId=${savedSystemId}&fromWizard=true`,
      get_help: `/support?rigId=${savedSystemId}&fromWizard=true&context=troubleshoot`,
      upgrade_existing: `${base}&continueIntent=upgrade_existing`,
      plan_from_scratch: `${base}&continueIntent=plan_from_scratch`,
      already_have_gear: `${base}&continueIntent=already_have_gear`,
      prebuilt_kit: `${base}&continueIntent=prebuilt_kit`,
    };
    return intent ? routes[intent] : `${base}&continueIntent=complete`;
  };

  const handleGoToDashboard = () => navigate(getExitRoute());

  // CTA copy
  const ctaCopy = (() => {
    if (!intent) return { primary: "Go to my rig", icon: "ri-dashboard-line" };
    const map: Record<WizardIntent, { primary: string; icon: string }> = {
      plan_from_scratch: { primary: "See my rig dashboard", icon: "ri-dashboard-line" },
      build_new_rig: { primary: "See my rig dashboard", icon: "ri-dashboard-line" },
      already_have_gear: { primary: "See compatibility details", icon: "ri-shield-check-line" },
      upgrade_existing: { primary: "See upgrade roadmap", icon: "ri-arrow-up-circle-line" },
      prebuilt_kit: { primary: "See my rig hub", icon: "ri-file-list-3-line" },
      plan_trip: { primary: "Open trip planner", icon: "ri-route-line" },
      get_help: { primary: "Start diagnosis with Watt", icon: "ri-customer-service-line" },
    };
    return map[intent];
  })();

  return (
    <div className="wizard-step-enter pb-8">
      <CelebrationBurst trigger={celebrate} onComplete={() => setCelebrate(false)} particleCount={12} />

      {/* Back */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> {_haveType === "nothing" ? "Back" : "Back to wiring"}
        </button>
      </div>

      {/* Intent badge + headline */}
      <div className="mb-5">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${intentColor}15` }}>
            <i className="ri-check-double-line text-lg" style={{ color: intentColor }} />
          </div>
          <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full" style={{ background: `${intentColor}12`, color: intentColor }}>
            {intent?.replace(/_/g, " ") ?? "Complete"}
          </span>
        </div>
        <h2 className="text-xl md:text-2xl font-black mb-1.5" style={{ color: "var(--color-ink)" }}>
          {title}
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {subtitle}
        </p>
      </div>

      {/* Worst-season driver banner — only for fresh-plan intents where sizing story matters */}
      {worstLoadSeasonMeta && worstLoadSeason && selectedSeasons.length > 1 && isFreshPlan && (
        <div
          className="rounded-xl p-3 mb-4 flex items-start gap-3"
          style={{
            background: `color-mix(in srgb, ${worstLoadSeasonMeta.color} 6%, var(--color-surface))`,
            border: `1px solid color-mix(in srgb, ${worstLoadSeasonMeta.color} 20%, var(--color-border))`,
          }}
        >
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${worstLoadSeasonMeta.color}15` }}>
            <i className={`${worstLoadSeasonMeta.icon} text-sm`} style={{ color: worstLoadSeasonMeta.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold mb-0.5" style={{ color: worstLoadSeasonMeta.color }}>
              <i className="ri-shield-check-line mr-1" />
              Sized for {worstLoadSeasonMeta.label} — your highest-demand season
            </p>
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Your {worstLoadSeasonMeta.label.toLowerCase()} loads draw the most energy per day ({Math.round(sizingResult.dailyWh)}Wh/day).
              Battery capacity is sized for the season that demands the most, and autonomy ({autonomyDays} day{autonomyDays !== 1 ? "s" : ""}) ensures you ride through cloudy stretches.
              Your shorter seasons will have surplus — that&apos;s by design.
            </p>
          </div>
        </div>
      )}

      {/* Plan summary — shows rig type first since that's now step 1 */}
      <PlanSummaryCard
        intent={intent}
        systemType={systemType}
        selectedRegion={selectedRegion}
        selectedSeasons={selectedSeasons}
        selectedLoads={selectedLoads}
        activeLoads={activeLoads}
        atomicInventory={atomicInventory}
        sizingResult={{ ...sizingResult, dailyWh: displayDailyWh }}
        meta={meta}
        haveType={_haveType}
        peakWatts={peakWatts}
        batteryChemistry={batteryChemistry}
      />

      {/* Trip context card — only for fresh-plan intents where trip-aware sizing matters */}
      {tripDays != null && tripDays < 30 && isFreshPlan && (
        <TripContextCard
          tripDays={tripDays}
          autonomyDays={autonomyDays}
          solarW={sizingResult.solarW}
          batteryAh={sizingResult.batteryAh}
          systemEfficiency={systemEfficiency}
          sunHours={sizingResult.sunHours}
          dailyWh={displayDailyWh}
          voltage={voltage}
        />
      )}

      {/* Solar reality check — prominent when roof space limits solar */}
      {!capacityCheck.fits && (
        <div
          className="rounded-2xl p-4 mb-5"
          style={{ background: "color-mix(in srgb, var(--color-help) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-help) 20%, var(--color-border))" }}
        >
          <div className="flex items-start gap-3">
            <i className="ri-alert-line text-lg mt-0.5 flex-shrink-0" style={{ color: "var(--color-help)" }} />
            <div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-help)" }}>
                Reality check: {sizingResult.solarW}W won&apos;t fit on a {systemType}
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                We&apos;ve capped the recommendation at {displaySolarW}W. You&apos;ll need additional charging sources (DC-DC, shore power) to make up the {capacityCheck.overByW}W gap.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* C-rate safety check — uses ACTUAL battery Ah from logged gear, not sizing recommendation */}
      {peakWatts > 0 && atomicInventory.batteries.length > 0 && (
        <CRateCheck
          batteryAh={actualBatteryAh || sizingResult.batteryAh}
          peakWatts={peakWatts}
          voltage={voltage}
          batteryChemistry={batteryChemistry ?? "lifepo4"}
        />
      )}

      {/* Sizing / traceability card */}
      <TraceabilityCard
        sizingResult={{ ...sizingResult, dailyWh: displayDailyWh }}
        activeLoads={activeLoads}
        selectedRegion={selectedRegion}
        selectedSeasons={selectedSeasons}
        autonomyDays={autonomyDays}
        voltage={voltage}
        systemType={systemType}
        systemEfficiency={systemEfficiency}
        tripDays={tripDays}
        batteryChemistry={batteryChemistry}
        deratingBreakdown={deratingBreakdown}
      />

      {/* Seasonal comparison table — only meaningful with 2+ seasons */}
      {selectedSeasons.length > 1 && (
        <SeasonalComparisonTable
          selectedSeasons={selectedSeasons}
          baseSunHours={sizingResult.sunHours}
          dailyWh={displayDailyWh}
          batteryAh={sizingResult.batteryAh}
          voltage={voltage}
          systemEfficiency={systemEfficiency}
          realPsh={Object.keys(seasonIntel.era5SunHours).length > 0 ? seasonIntel.era5SunHours : undefined}
          seasonalDailyWh={seasonalDailyWh}
        />
      )}

      {/* Solar adequacy warning — skip when CompatibilityReport already covers it for gear intents */}
      {!(isGearIntent && atomicInventory.solarArrays.length > 0) && (
        <SolarAdequacyWarning
          sizingResult={sizingResult}
          atomicInventory={atomicInventory}
          systemType={systemType}
          selectedRegion={selectedRegion}
          selectedSeasons={selectedSeasons}
          systemEfficiency={systemEfficiency}
        />
      )}

      {/* Defaults applied — only relevant for gear/intent flows, not plan-from-scratch */}
      {isGearIntent && (
        <DefaultsAppliedCard
          sizingResult={{ ...sizingResult, dailyWh: displayDailyWh }}
          voltage={voltage}
          systemType={systemType}
          selectedRegion={selectedRegion}
          selectedSeasons={selectedSeasons}
          autonomyDays={autonomyDays}
          hasAlternator={defaultHasAlternator}
          alternatorAmps={defaultAlternatorAmps}
        />
      )}

      {/* Handoff card for trip/help */}
      {(intent === "plan_trip" || intent === "get_help") && (
        <HandoffCard
          intent={intent}
          savedSystemId={savedSystemId}
          onNavigate={(path) => navigate(path)}
        />
      )}

      {/* Rig name + save section */}
      {!isAlreadySaved && !hideFinalize && (
        <div
          className="rounded-2xl border p-5 mb-5"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <div className="mb-4">
            <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink)" }}>Name your rig</label>
            <input
              type="text"
              value={rigName}
              onChange={(e) => onRigNameChange(e.target.value)}
              placeholder={`My ${rigLabel}`}
              className="w-full rounded-xl px-4 py-3 text-sm border outline-none transition-all focus:ring-2 focus:ring-[var(--color-learn)] focus:border-[var(--color-learn)]"
              style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
            <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
              You can change this anytime in your rig profile
            </p>
          </div>

          {isGuest ? (
            <div className="space-y-3">
              <button
                onClick={onGuestSignup}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-base font-black text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-60"
                style={{
                  background: intentColor,
                  boxShadow: `0 4px 20px ${intentColor}30`,
                }}
              >
                {saving ? (
                  <><i className="ri-loader-4-line animate-spin" /> Saving...</>
                ) : (
                  <><i className="ri-user-add-line" /> Save my rig — free account</>
                )}
              </button>
              {/* Multi-season teaser — the key CTA hook for guest->signup conversion */}
              <div
                className="rounded-xl p-3 flex items-start gap-2.5"
                style={{
                  background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))",
                  border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-border))",
                }}
              >
                <i className="ri-calendar-2-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-learn)" }} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>
                    Sign up to plan all four seasons
                  </p>
                  <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    You're sized for one season. Sign up free to configure winter loads, summer cooling, and spring trips separately — one rig, sized for every adventure.
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    {(["summer","autumn","winter","spring"] as const).map((s) => {
                      const icons: Record<string, string> = { summer: "ri-sun-line", autumn: "ri-leaf-line", winter: "ri-snowflake-line", spring: "ri-flower-line" };
                      const colors: Record<string, string> = { summer: "#c8860a", autumn: "#a0522d", winter: "#5a7a96", spring: "#6b8e5a" };
                      const labels: Record<string, string> = { summer: "Summer", autumn: "Autumn", winter: "Winter", spring: "Spring" };
                      const isActive = selectedSeasons.includes(s);
                      return (
                        <span
                          key={s}
                          className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold"
                          style={{
                            background: isActive ? `${colors[s]}15` : "var(--color-surface-muted)",
                            color: isActive ? colors[s] : "var(--color-ink-faint)",
                            border: isActive ? `1px solid ${colors[s]}30` : "1px solid var(--color-border)",
                            opacity: isActive ? 1 : 0.6,
                          }}
                        >
                          <i className={icons[s]} style={{ fontSize: "8px" }} />
                          {labels[s]}
                          {!isActive && <i className="ri-lock-line" style={{ fontSize: "8px" }} />}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
              <p className="text-center text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                No credit card required · Your {sizingResult.batteryAh}Ah · {displaySolarW}W preview carries over instantly
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                onClick={onFinalize}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 py-4 rounded-xl text-base font-black text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-60"
                style={{
                  background: intentColor,
                  boxShadow: `0 4px 20px ${intentColor}30`,
                }}
              >
                {saving ? (
                  <><i className="ri-loader-4-line animate-spin" /> Creating your rig...</>
                ) : (
                  <><i className="ri-check-line" /> Create my rig</>
                )}
              </button>
              <p className="text-center text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-heart-pulse-line mr-1" style={{ color: intentColor }} />
                Rig Hub unlocks health scoring, seasonal forecasts, and full compatibility analysis.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Already saved — success state */}
      {isAlreadySaved && !hideFinalize && (
        <div className="space-y-5 mb-5">
          <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${intentColor}15` }}>
                <i className="ri-check-double-line text-xl" style={{ color: intentColor }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Rig saved successfully</p>
                <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                  {sizingResult.batteryAh}Ah battery · {displaySolarW}W solar · {fmtWh(displayDailyWh)}/day
                </p>
              </div>
            </div>
            {/* Editable rig name even after saving */}
            <div>
              <label className="text-xs font-bold mb-1.5 block" style={{ color: "var(--color-ink)" }}>Rig name</label>
              <input
                type="text"
                value={rigName}
                onChange={(e) => onRigNameChange(e.target.value)}
                placeholder={`My ${rigLabel}`}
                className="w-full rounded-xl px-4 py-3 text-sm border outline-none transition-all focus:ring-2 focus:ring-[var(--color-learn)] focus:border-[var(--color-learn)]"
                style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              />
              <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
                You can rename this anytime in your rig profile
              </p>
            </div>
          </div>

          <button
            onClick={handleGoToDashboard}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl text-base font-black text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
            style={{
              background: intentColor,
              boxShadow: `0 4px 20px ${intentColor}30`,
            }}
          >
            <i className={ctaCopy.icon} />
            {ctaCopy.primary}
          </button>

          <button
            onClick={() => navigate(`/?rigId=${savedSystemId}&fromWizard=true`)}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-dashboard-line" /> View home dashboard
          </button>
        </div>
      )}

      {/* What&apos;s unlocked */}
      {isAlreadySaved && !hideFinalize && (
        <div
          className="rounded-2xl border p-4"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-lock-unlock-line mr-1.5" />
            Now unlocked for your rig
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: "ri-sun-line", label: "Solar forecast", desc: "By destination + season", color: "var(--color-learn)" },
              { icon: "ri-route-line", label: "Trip planner", desc: "Autonomy-aware routing", color: "var(--color-travel)" },
              { icon: "ri-git-branch-line", label: "Cable checker", desc: "Cable + fuse sizing", color: "var(--color-build)" },
              { icon: "ri-customer-service-line", label: "Watt AI", desc: "Knows your exact setup", color: "var(--color-ink)" },
              { icon: "ri-group-2-line", label: "Community", desc: "Compare with similar rigs", color: "var(--color-help)" },
              { icon: "ri-bar-chart-box-line", label: "Health score", desc: "Track your system over time", color: "var(--color-learn)" },
            ].map((item) => (
              <div key={item.label} className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
                <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${item.color}12` }}>
                  <i className={`${item.icon} text-[10px]`} style={{ color: item.color }} />
                </div>
                <div>
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}

/* ── Solar adequacy check — compares calculated need vs installed panels ── */
function SolarAdequacyWarning({
  sizingResult,
  atomicInventory,
  systemType,
  selectedRegion,
  selectedSeasons,
  systemEfficiency,
}: {
  sizingResult: SizingResult;
  atomicInventory: AtomicInventory;
  systemType: string;
  selectedRegion: { label: string } | null;
  selectedSeasons?: SeasonKey[];
  systemEfficiency: number;
}) {
  const installedW = atomicInventory.solarArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
  if (installedW === 0) return null; // no panels — handled elsewhere

  // Compare against actual calculated need, not roof-capped value.
  const targetW = sizingResult.solarW;
  const shortfallW = Math.max(0, targetW - installedW);
  
  if (shortfallW === 0) return null; // installed covers the need

  // Use the same dynamic efficiency factor as sizing used — no hardcoded 0.80
  const installedDailyYield = installedW * sizingResult.sunHours * systemEfficiency;
  const requiredDailyWh = sizingResult.dailyWh;
  const dailyShortfallWh = Math.max(0, requiredDailyWh - installedDailyYield);

  // Express as days until battery depletes (if no other charging)
  const batteryUsableWh = atomicInventory.batteries.reduce((s, b) => {
    const bankWh = b.nominalVoltage * b.seriesCount * b.nominalAh * b.parallelCount;
    return s + (b.chemistry === "lifepo4" ? bankWh * 0.9 : bankWh * 0.5);
  }, 0);
  const daysToEmpty = dailyShortfallWh > 0 && batteryUsableWh > 0
    ? Math.floor(batteryUsableWh / dailyShortfallWh)
    : null;

  const hasAlternator = atomicInventory.dcdcChargers.length > 0;
  const hasShore = atomicInventory.inverters.some((i) => i.hasCharger);

  return (
    <div
      className="rounded-2xl p-4 mb-5"
      style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}
    >
      <div className="flex items-start gap-3">
        <i className="ri-alert-line text-lg mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
        <div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-warning)" }}>
            Your {installedW}W of solar may not fully cover your needs
          </p>
          <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
            Your loads need <strong>{Math.round(requiredDailyWh)}Wh/day</strong>. 
            At {installedW}W with {sizingResult.sunHours}h sun and <strong>{Math.round(systemEfficiency * 100)}% real-world efficiency</strong>, you&apos;ll generate ~<strong>{Math.round(installedDailyYield)}Wh/day</strong> — 
            a <strong>{Math.round(dailyShortfallWh)}Wh/day shortfall</strong>.
            {daysToEmpty !== null && daysToEmpty > 0 && ` Battery depletes in ~${daysToEmpty} cloudy day${daysToEmpty !== 1 ? "s" : ""}.`}
          </p>
          <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
            {!hasAlternator && !hasShore ? (
              <>You need <strong>{shortfallW}W more solar</strong>, a DC-DC alternator charger (charges while driving), or shore power access to avoid running flat. 
              {selectedRegion && ` This is especially important for ${selectedRegion.label} — sun hours vary significantly by season.`}</>
            ) : (
              <>Your DC-DC charger and/or shore power charger can bridge the gap — ensure you&apos;re driving or on shore power regularly enough to top up.</>
            )}
          </p>
          {!hasAlternator && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: "color-mix(in srgb, #6b8e5a 10%, var(--color-surface))", color: "#6b8e5a", border: "1px solid #6b8e5a25" }}>
                <i className="ri-car-line mr-1" />DC-DC Charger
              </span>
              <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: "color-mix(in srgb, #f97316 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid #f9731625" }}>
                <i className="ri-sun-line mr-1" />Portable Solar
              </span>
              <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: "color-mix(in srgb, #5a7a96 10%, var(--color-surface))", color: "#5a7a96", border: "1px solid #5a7a9625" }}>
                <i className="ri-plug-line mr-1" />Shore Power
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}