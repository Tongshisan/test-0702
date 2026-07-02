/**
 * FeatureTasteStrip — A compact taste mechanic row for use in pages.
 * Shows a blurred/locked preview teaser with upgrade CTA for tier-gated features.
 * Renders nothing if user already has access.
 *
 * Usage:
 *   <FeatureTasteStrip feature="trip_planner" />
 *   <FeatureTasteStrip feature="advanced_analytics" variant="partial" />
 */

import FeatureTaste from "@/components/feature/FeatureTaste";
import { useFeatureAccess, FEATURE_MAP, type FeatureKey } from "@/hooks/useFeatureAccess";

// Visual mock previews for each feature key
const FEATURE_PREVIEW_MOCKS: Partial<Record<FeatureKey, React.ReactNode>> = {
  trip_planner: (
    <div className="px-4 py-3 space-y-2">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#f97316]/20 flex items-center justify-center">
          <i className="ri-road-map-line text-[#f97316] text-sm" />
        </div>
        <div className="flex-1">
          <div className="h-3 w-32 bg-stone-200 rounded mb-1.5" />
          <div className="h-2 w-20 bg-stone-100 rounded" />
        </div>
        <div className="h-6 w-16 bg-[#f97316]/20 rounded-lg" />
      </div>
      <div className="flex gap-2">
        {["Stop 1", "Stop 2", "Stop 3"].map((s) => (
          <div key={s} className="flex-1 h-12 bg-stone-100 rounded-xl" />
        ))}
      </div>
    </div>
  ),
  advanced_analytics: (
    <div className="px-4 py-3">
      <div className="grid grid-cols-4 gap-2 mb-3">
        {[80, 60, 90, 45].map((h, i) => (
          <div key={i} className="flex flex-col gap-1 items-center">
            <div className="w-full rounded-t" style={{ height: h, background: `rgba(34,197,94,${0.15 + i * 0.1})` }} />
            <div className="h-2 w-8 bg-stone-100 rounded" />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <div className="h-2 flex-1 bg-stone-100 rounded-full">
          <div className="h-2 w-3/4 bg-[#22c55e]/30 rounded-full" />
        </div>
        <div className="h-3 w-12 bg-stone-100 rounded" />
      </div>
    </div>
  ),
  solar_forecast: (
    <div className="px-4 py-3">
      <div className="flex gap-1.5 mb-2">
        {[4.2, 5.1, 3.8, 5.6, 4.9, 5.3, 4.7].map((v, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div className="text-[8px] text-stone-300 font-bold">
              {["M", "T", "W", "T", "F", "S", "S"][i]}
            </div>
            <div className="w-full rounded" style={{ height: Math.round(v * 8), background: `rgba(234,179,8,${0.15 + i * 0.05})` }} />
            <div className="text-[7px] text-stone-400">{v}h</div>
          </div>
        ))}
      </div>
      <div className="h-2 w-full bg-stone-100 rounded-full">
        <div className="h-2 w-2/3 bg-[#eab308]/25 rounded-full" />
      </div>
    </div>
  ),
  wire_diagram: (
    <div className="px-4 py-3">
      <div className="grid grid-cols-3 gap-2">
        {["Battery", "MPPT", "Inverter"].map((label) => (
          <div key={label} className="border border-stone-200 rounded-lg p-2 text-center">
            <div className="w-8 h-8 bg-stone-100 rounded-lg mx-auto mb-1" />
            <div className="text-[9px] text-stone-400 font-bold">{label}</div>
          </div>
        ))}
      </div>
      <div className="flex justify-center mt-2 gap-2">
        {[1, 2].map((i) => (
          <div key={i} className="h-1 w-16 bg-stone-200 rounded-full" />
        ))}
      </div>
    </div>
  ),
  monitoring_connect: (
    <div className="px-4 py-3">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-10 h-10 rounded-xl bg-stone-100" />
        <div>
          <div className="h-3 w-20 bg-stone-200 rounded mb-1" />
          <div className="h-2 w-14 bg-stone-100 rounded" />
        </div>
        <div className="ml-auto h-6 w-12 bg-[#22c55e]/15 rounded-full" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {["SOC", "Volts", "Amps"].map((m) => (
          <div key={m} className="border border-stone-100 rounded-lg p-2 text-center">
            <div className="h-4 w-8 bg-stone-100 rounded mx-auto mb-1" />
            <div className="text-[9px] text-stone-300">{m}</div>
          </div>
        ))}
      </div>
    </div>
  ),
  morning_briefing_pro: (
    <div className="px-4 py-3">
      <div className="flex items-start gap-2 mb-2">
        <div className="w-8 h-8 rounded-full bg-[#f97316]/20 flex-shrink-0" />
        <div className="flex-1">
          <div className="h-2 w-full bg-stone-100 rounded mb-1" />
          <div className="h-2 w-3/4 bg-stone-100 rounded mb-1" />
          <div className="h-2 w-1/2 bg-stone-100 rounded" />
        </div>
      </div>
      <div className="flex gap-2">
        {["Weather", "Solar", "Maintenance"].map((pill) => (
          <div key={pill} className="h-5 flex-1 bg-stone-100 rounded-full" />
        ))}
      </div>
    </div>
  ),
  upgrade_planner: (
    <div className="px-4 py-3">
      <div className="space-y-2">
        {["Battery Bank", "Solar Array", "MPPT Controller"].map((item, i) => (
          <div key={item} className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-stone-100 flex-shrink-0" />
            <div className="flex-1 h-2 bg-stone-100 rounded" />
            <div className="h-2 w-8 bg-stone-200 rounded" style={{ opacity: 1 - i * 0.2 }} />
          </div>
        ))}
      </div>
    </div>
  ),
  ai_trip_debrief: (
    <div className="px-4 py-3">
      <div className="flex items-start gap-2">
        <div className="w-8 h-8 rounded-xl bg-stone-100 flex-shrink-0" />
        <div className="flex-1 space-y-1.5">
          <div className="h-2 w-full bg-stone-100 rounded" />
          <div className="h-2 w-4/5 bg-stone-100 rounded" />
          <div className="h-2 w-3/5 bg-stone-100 rounded" />
        </div>
      </div>
      <div className="flex gap-2 mt-2">
        {["Energy Used", "Worst Stop", "Recommendations"].map((l) => (
          <div key={l} className="flex-1 h-10 bg-stone-100 rounded-lg" />
        ))}
      </div>
    </div>
  ),
  terrain_power: (
    <div className="px-4 py-3">
      <div className="h-16 bg-gradient-to-r from-stone-100 via-stone-200 to-stone-100 rounded-xl mb-2" />
      <div className="flex gap-2">
        {["Flat", "Hilly", "Mountain"].map((t) => (
          <div key={t} className="flex-1 py-1 text-center rounded-full bg-stone-100 text-[9px] text-stone-300 font-bold">{t}</div>
        ))}
      </div>
    </div>
  ),
  offline_packs: (
    <div className="px-4 py-3">
      <div className="space-y-2">
        {["Electrical Basics", "Campsite Map", "Calculators"].map((pack) => (
          <div key={pack} className="flex items-center gap-2 p-2 rounded-lg border border-stone-100">
            <div className="w-6 h-6 bg-stone-100 rounded-md flex-shrink-0" />
            <div className="flex-1 h-2 bg-stone-100 rounded" />
            <div className="h-5 w-12 bg-stone-200 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  ),
};

interface FeatureTasteStripProps {
  feature: FeatureKey;
  variant?: "blur" | "partial" | "teaser";
  className?: string;
}

export default function FeatureTasteStrip({
  feature,
  variant = "partial",
  className = "",
}: FeatureTasteStripProps) {
  const access = useFeatureAccess(feature);
  const featureDef = FEATURE_MAP[feature];
  const preview = FEATURE_PREVIEW_MOCKS[feature];

  if (access.canAccess) return null;

  // Map requiredTier to the FeatureTaste expected format
  const requiredTier = access.requiredTier === "builder" || access.requiredTier === "traveller" || access.requiredTier === "vanlifer" || access.requiredTier === "fleet"
    ? "pro" as const
    : "pro" as const;

  const iconMap: Partial<Record<FeatureKey, string>> = {
    trip_planner: "ri-road-map-line",
    advanced_analytics: "ri-bar-chart-2-line",
    solar_forecast: "ri-sun-line",
    wire_diagram: "ri-git-branch-line",
    monitoring_connect: "ri-dashboard-3-line",
    morning_briefing_pro: "ri-notification-3-line",
    upgrade_planner: "ri-arrow-up-circle-line",
    ai_trip_debrief: "ri-robot-2-line",
    terrain_power: "ri-landscape-line",
    offline_packs: "ri-wifi-off-line",
    live_dashboard: "ri-live-line",
    build_journal: "ri-book-2-line",
    trip_mode: "ri-car-line",
    smart_monitoring: "ri-radar-line",
  };

  return (
    <div className={className}>
      <FeatureTaste
        featureName={featureDef?.label ?? feature}
        description={featureDef?.upsellCopy}
        requiredTier={requiredTier}
        variant={variant}
        partialHeight={80}
        icon={iconMap[feature] ?? "ri-lock-line"}
        locked
      >
        {preview ?? (
          <div className="px-4 py-4">
            <div className="space-y-2">
              <div className="h-3 w-3/4 bg-stone-200 rounded" />
              <div className="h-3 w-full bg-stone-100 rounded" />
              <div className="h-3 w-2/3 bg-stone-100 rounded" />
            </div>
          </div>
        )}
      </FeatureTaste>
    </div>
  );
}