/**
 * PlanSummaryCard — "Your plan at a glance" summary
 * Extracted from WizardOutcomeStep for maintainability.
 */
import { type SeasonKey } from "@/lib/seasonDetect";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type AtomicInventory } from "@/lib/atomicComponents";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import type { HaveType } from "@/pages/new-rig/components/HaveSelector";
import type { WizardIntent } from "@/lib/wizardIntentCopy";

function formatComponentSummaryLabel(inventory: AtomicInventory): string {
  const parts: string[] = [];
  if (inventory.solarArrays.length > 0) {
    const totalW = inventory.solarArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
    parts.push(`${totalW}W solar`);
  }
  if (inventory.batteries.length > 0) {
    const totalAh = inventory.batteries.reduce((s, b) => s + b.nominalAh * b.qty, 0);
    parts.push(`${totalAh}Ah battery`);
  }
  if (inventory.chargeControllers.length > 0) parts.push(`${inventory.chargeControllers.length} MPPT`);
  if (inventory.inverters.length > 0) {
    const maxW = inventory.inverters.reduce((m, i) => Math.max(m, i.continuousW), 0);
    parts.push(`${maxW}W inverter`);
  }
  if (inventory.dcdcChargers.length > 0) parts.push(`${inventory.dcdcChargers.length} DC-DC`);
  return parts.length === 0 ? "No components added" : parts.join(" · ");
}

interface SizingResult {
  batteryAh: number;
  solarW: number;
  dailyWh: number;
  bufferedDailyWh?: number;
  sunHours: number;
}

interface PlanSummaryCardProps {
  intent: WizardIntent | null;
  systemType: string;
  selectedRegion: { label: string; id: string; sunHours: number } | null;
  selectedSeasons: SeasonKey[];
  selectedLoads: Set<string>;
  activeLoads: QuickLoad[];
  atomicInventory: AtomicInventory;
  sizingResult: SizingResult;
  haveType?: HaveType;
  peakWatts?: number;
  batteryChemistry?: string | null;
}

export default function PlanSummaryCard({
  intent,
  systemType,
  selectedRegion,
  selectedSeasons,
  selectedLoads,
  activeLoads,
  atomicInventory,
  sizingResult,
  haveType,
  peakWatts,
  batteryChemistry,
}: PlanSummaryCardProps) {
  const meta = SYSTEM_TYPE_META[systemType];
  const rigLabel = meta?.label.split(" / ")[0] ?? "Rig";

  const seasonLabels: Record<SeasonKey, string> = {
    summer: "Summer", autumn: "Autumn", winter: "Winter", spring: "Spring",
  };
  const seasonText = selectedSeasons.length === 4
    ? "All year"
    : selectedSeasons.map((s) => seasonLabels[s]).join(", ");

  const totalPanelW = atomicInventory.solarArrays.reduce((sum, a) => sum + a.wattsPerPanel * a.qty, 0);
  const totalBatteryAh = atomicInventory.batteries.reduce((sum, b) => sum + b.nominalAh * b.qty, 0);
  const loadsCount = activeLoads.length > 0 ? activeLoads.length : selectedLoads.size;
  const displayDailyWh = sizingResult.bufferedDailyWh ?? sizingResult.dailyWh;

  const isFreshPlan = intent === "plan_from_scratch" || intent === "build_new_rig" || haveType === "nothing";

  const steps = isFreshPlan
    ? [
        {
          num: "1",
          icon: "ri-caravan-line",
          label: rigLabel,
          sub: meta?.label ?? systemType,
          color: "var(--color-learn)",
        },
        {
          num: "2",
          icon: "ri-map-pin-line",
          label: selectedRegion?.label ?? "Location",
          sub: selectedRegion ? `${selectedRegion.sunHours}h sun/day` : "Set your region",
          color: "var(--color-travel)",
        },
        {
          num: "3",
          icon: "ri-calendar-line",
          label: seasonText,
          sub: `${selectedSeasons.length} season${selectedSeasons.length !== 1 ? "s" : ""}`,
          color: "var(--color-build)",
        },
        {
          num: "4",
          icon: "ri-plug-2-line",
          label: loadsCount > 0 ? `${loadsCount} load${loadsCount !== 1 ? "s" : ""}` : "No loads added",
          sub: `${Math.round(displayDailyWh)}Wh/day`,
          color: "var(--color-help)",
        },
      ]
    : [];

  // Only show the components step if the user actually went through it
  if (isFreshPlan && haveType !== "nothing") {
    steps.push({
      num: "5",
      icon: "ri-tools-line",
      label: formatComponentSummaryLabel(atomicInventory),
      sub: [totalPanelW > 0 ? `${totalPanelW}W solar` : "", totalBatteryAh > 0 ? `${totalBatteryAh}Ah battery` : ""].filter(Boolean).join(" · ") || "See component details",
      color: "var(--color-learn)",
    });
  }

  if (atomicInventory.integratedSystems.length > 0) {
    steps.push({
      num: "+",
      icon: "ri-function-line",
      label: `${atomicInventory.integratedSystems.length} integrated`,
      sub: atomicInventory.integratedSystems.map((s) => `${s.brand} ${s.model}`).join(", "),
      color: "#8a6a2a",
    });
  }

  return (
    <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--color-border-light)" }}>
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-clipboard-line mr-1.5" />
          Your plan at a glance
        </p>
      </div>

      {/* Wizard journey steps — only for fresh-plan intents */}
      {steps.length > 0 && (
        <div className="p-3 space-y-1.5">
          {steps.map((s) => (
            <div key={s.num} className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${s.color}15` }}>
                <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{s.label}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{s.sub}</p>
              </div>
              <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 text-[9px] font-black" style={{ background: `${s.color}15`, color: s.color }}>
                {s.num}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* For gear intents, show a compact component summary instead of journey steps */}
      {!isFreshPlan && (
        <div className="p-3">
          <div className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-learn)15" }}>
              <i className="ri-tools-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{formatComponentSummaryLabel(atomicInventory)}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {selectedRegion?.label ?? "Location"} · {seasonText} · {loadsCount} load{loadsCount !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Key metrics — Battery, Daily, Solar, Peak load — 4-box grid */}
      <div className="grid gap-0 divide-x" style={{ gridTemplateColumns: (peakWatts != null && peakWatts > 0) ? "repeat(4, 1fr)" : "repeat(3, 1fr)", borderColor: "var(--color-border-light)", borderTop: "1px solid var(--color-border-light)", borderBottom: "1px solid var(--color-border-light)" }}>
        {[
          { icon: "ri-battery-line", label: "Battery", value: `${Math.round(sizingResult.batteryAh)}Ah`, color: "var(--color-build)" },
          { icon: "ri-flashlight-line", label: "Daily target", value: displayDailyWh >= 1000 ? `${(displayDailyWh / 1000).toFixed(1)}kWh` : `${Math.round(displayDailyWh)}Wh`, color: "var(--color-travel)" },
          { icon: "ri-sun-line", label: "If solar", value: `${sizingResult.solarW}W`, color: "var(--color-learn)" },
          ...(peakWatts != null && peakWatts > 0 ? [{ icon: "ri-flashlight-line", label: "Peak load", value: `${Math.round(peakWatts)}W`, color: "var(--color-warning)" }] : []),
        ].map((m) => (
          <div key={m.label} className="flex flex-col items-center py-3 px-1.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg mb-1" style={{ background: `${m.color}12` }}>
              <i className={`${m.icon} text-xs`} style={{ color: m.color }} />
            </div>
            <p className="text-sm font-black leading-tight" style={{ color: m.label === "Peak load" ? "var(--color-warning)" : "var(--color-ink)" }}>{m.value}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider mt-0.5 text-center" style={{ color: "var(--color-ink-faint)" }}>{m.label}</p>
          </div>
        ))}
      </div>

      {/* Battery chemistry quick stat — only shown if no peak watts inline */}
      {batteryChemistry ? (
        <div className="px-4 py-2.5" style={{ borderTop: "1px solid var(--color-border-light)", background: "var(--color-surface-alt)" }}>
          <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))" }}>
            <i className="ri-battery-line text-sm flex-shrink-0" style={{ color: "var(--color-build)" }} />
            <div className="min-w-0">
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>Chemistry</p>
              <p className="text-[10px]" style={{ color: "var(--color-build)" }}>
                {batteryChemistry === "lifepo4" ? "LiFePO4 (90% DoD)" : batteryChemistry === "agm" ? "AGM (50% DoD)" : batteryChemistry === "gel" ? "Gel (50% DoD)" : batteryChemistry === "lead-acid" ? "Lead-acid (50% DoD)" : batteryChemistry === "lithium-ion" ? "Li-ion NMC (80% DoD)" : batteryChemistry}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Refine hint */}
      <div className="px-4 py-2.5 flex items-center gap-2" style={{ borderTop: "1px solid var(--color-border-light)", background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))" }}>
        <i className="ri-edit-line text-[10px] flex-shrink-0" style={{ color: "var(--color-learn)" }} />
        <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          Everything above can be refined in <strong style={{ color: "var(--color-learn)" }}>Rig Hub</strong> after saving — change loads, components, location, and seasons anytime.
        </p>
      </div>
    </div>
  );
}