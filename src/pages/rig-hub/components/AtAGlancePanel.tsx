import { useState } from "react";
import { OffGridSystem, getDisplayName, SYSTEM_TYPE_META } from "@/lib/systemData";
import { systemHasBattery, systemHasSolar, systemHasMppt, systemHasInverter } from "@/lib/componentsBridge";
import PredictiveAlertsPanel from "./PredictiveAlertsPanel";
import IssuesSummaryRow from "@/components/feature/IssuesSummaryRow";
import UpcomingTripsPanel from "./UpcomingTripsPanel";
import SavedCampsitesPanel from "./SavedCampsitesPanel";
import HealthScoreTrendPanel from "./HealthScoreTrendPanel";
import NearbyRigOwnersPanel from "./NearbyRigOwnersPanel";
import RigCode from "@/components/feature/RigCode";
import { useRigMilestones } from "@/hooks/useRigMilestones";

/* ── Palette ── */
const P = {
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  ok: "var(--color-success)",
  cardBg: "var(--color-card)",
  border: "var(--color-surface-border)",
  surface: "var(--color-surface)",
};

type GlanceTab = "build" | "trips" | "health" | "community";

const GLANCE_TABS: { id: GlanceTab; label: string; icon: string }[] = [
  { id: "build", label: "Build", icon: "ri-hammer-line" },
  { id: "trips", label: "Trips", icon: "ri-route-line" },
  { id: "health", label: "Health", icon: "ri-heart-pulse-line" },
  { id: "community", label: "Community", icon: "ri-team-line" },
];

interface Props {
  system: OffGridSystem;
  locationProfile: { lat: number | null; lon: number | null } | null;
  totalAh: number;
  totalSolarW: number;
  dailyWh: number;
  healthScore: number;
  healthGrade: string;
}

/* ═══════════════════════════════════════════════════════════════
   AT A GLANCE — Single sidebar card with tabbed mini-nav.
   Replaces 6 stacked cards that all looked identical.
   ═══════════════════════════════════════════════════════════════ */
export default function AtAGlancePanel({
  system,
  locationProfile,
  totalAh,
  totalSolarW,
  dailyWh,
  healthScore,
  healthGrade,
}: Props) {
  const [activeTab, setActiveTab] = useState<GlanceTab>("build");
  const meta = SYSTEM_TYPE_META[system.type];
  const milestones = useRigMilestones();

  const hasBattery = systemHasBattery(system);
  const hasPanels = systemHasSolar(system);
  const hasMppt = systemHasMppt(system);
  const hasInverter = systemHasInverter(system);

  const buildSteps = [
    { label: "Battery", done: hasBattery, icon: "ri-battery-2-charge-line" },
    { label: "Solar", done: hasPanels, icon: "ri-sun-line" },
    { label: "MPPT", done: hasMppt, icon: "ri-cpu-line" },
    { label: "Inverter", done: hasInverter, icon: "ri-flashlight-line" },
  ];

  const doneCount = buildSteps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / buildSteps.length) * 100);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.cardBg, borderColor: P.border }}>
      {/* Header */}
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}12` }}>
            <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold truncate" style={{ color: P.ink }}>{getDisplayName(system)}</p>
            <p className="text-[9px] truncate" style={{ color: P.inkFaint }}>
              {milestones.completedCount} of {milestones.milestones.length} milestones
            </p>
          </div>
        </div>

        {/* Mini progress bar */}
        <div className="h-1.5 rounded-full overflow-hidden mt-2" style={{ background: "var(--color-surface-muted)" }}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: pct >= 100 ? P.ok : meta.color }} />
        </div>
        <div className="flex items-center gap-1.5 mt-1.5">
          {buildSteps.map((s) => (
            <span
              key={s.label}
              className="inline-flex items-center gap-1 text-[8px] font-bold px-1.5 py-0.5 rounded"
              style={{
                background: s.done ? `color-mix(in srgb, ${P.ok} 10%, transparent)` : "var(--color-surface-muted)",
                color: s.done ? P.ok : "var(--color-ink-faint)",
              }}
            >
              {s.done && <i className="ri-check-line text-[7px]" />}
              {s.label}
            </span>
          ))}
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-0.5 px-3 pb-2">
        {GLANCE_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
            style={{
              background: activeTab === t.id ? `${meta.color}12` : "transparent",
              color: activeTab === t.id ? meta.color : P.inkMuted,
            }}
          >
            <i className={`${t.icon} text-[10px]`} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="px-4 pb-4 pt-1" style={{ borderTop: `1px solid ${P.border}` }}>
        {activeTab === "build" && (
          <div className="space-y-3">
            {/* Share code */}
            <RigCode
              rigId={system.id}
              rigName={getDisplayName(system)}
              rigType={system.type}
              existingCode={(system as Record<string, unknown>).rigCode as string | null}
              compact
            />
          </div>
        )}

        {activeTab === "trips" && (
          <div className="space-y-3">
            <UpcomingTripsPanel
              systemId={system.id}
              systemName={getDisplayName(system)}
              batteryAh={totalAh}
              totalSolarW={totalSolarW}
              dailyWh={dailyWh}
              compact
              hideIfEmpty={false}
            />
            <SavedCampsitesPanel
              lat={locationProfile?.lat ?? null}
              lng={locationProfile?.lon ?? null}
              compact
              hideIfEmpty={false}
            />
          </div>
        )}

        {activeTab === "health" && (
          <div className="space-y-3">
            <HealthScoreTrendPanel
              systemId={system.id}
              currentScore={healthScore}
              currentGrade={healthGrade}
              compact
              hideIfEmpty={false}
            />
            <IssuesSummaryRow
              systemId={system.id}
              systemVoltage={system.voltage}
            />
          </div>
        )}

        {activeTab === "community" && (
          <div className="space-y-3">
            <NearbyRigOwnersPanel
              lat={locationProfile?.lat ?? null}
              lng={locationProfile?.lon ?? null}
              systemType={system.type}
              voltage={system.voltage}
              compact
              hideIfEmpty={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}