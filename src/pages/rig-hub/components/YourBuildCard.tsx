import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { OffGridSystem, SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import { useRigMilestones } from "@/hooks/useRigMilestones";
import RigCode from "@/components/feature/RigCode";

/* ── Palette ── */
const P = {
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  ok: "#15803d",
  cardBg: "#ffffff",
  border: "#e8e3da",
};

interface Props {
  system: OffGridSystem;
}

/* ═══════════════════════════════════════════════════════════════
   YOUR BUILD CARD — Identity card only. No progress bar.
   Progress lives in the hero. This is rig identity + milestones.
   ═══════════════════════════════════════════════════════════════ */
export default function YourBuildCard({ system }: Props) {
  const navigate = useNavigate();
  const meta = SYSTEM_TYPE_META[system.type];
  const milestones = useRigMilestones();

  const ec = system.existingComponents ?? {};
  const hasBattery = !!ec.battery;
  const hasPanels = !!ec.panels;
  const hasMppt = !!ec.mppt;
  const hasInverter = !!ec.inverter;

  const buildSteps = useMemo(
    () => [
      { label: "Battery", done: hasBattery, icon: "ri-battery-2-charge-line" },
      { label: "Solar", done: hasPanels, icon: "ri-sun-line" },
      { label: "MPPT", done: hasMppt, icon: "ri-cpu-line" },
      { label: "Inverter", done: hasInverter, icon: "ri-flashlight-line" },
    ],
    [hasBattery, hasPanels, hasMppt, hasInverter]
  );

  const doneCount = buildSteps.filter((s) => s.done).length;

  // Be honest about build status — "Built" only when ALL 4 core components are present
  const statusLabel =
    doneCount >= 4 ? "Core complete" : doneCount >= 3 ? "Almost there" : doneCount >= 2 ? "Halfway" : doneCount > 0 ? "In progress" : "Not started";

  const statusColor = doneCount >= 4 ? P.ok : meta.color;

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.cardBg, borderColor: P.border }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${statusColor}12` }}>
            <i className="ri-hammer-line text-xs" style={{ color: statusColor }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Your Rig</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>
              {milestones.completedCount} of {milestones.milestones.length} milestones
            </p>
          </div>
        </div>
        <span
          className="text-[9px] font-black px-2 py-0.5 rounded-full"
          style={{ background: `${statusColor}12`, color: statusColor }}
        >
          {statusLabel}
        </span>
      </div>

      {/* Step chips — tertiary style, no card wrapper */}
      <div className="flex items-center gap-1.5 mb-3 flex-wrap">
        {buildSteps.map((s) => (
          <span
            key={s.label}
            className="inline-flex items-center gap-1 text-[8px] font-bold px-1.5 py-0.5 rounded"
            style={{
              background: s.done ? `${P.ok}10` : "#f0ece4",
              color: s.done ? P.ok : "#a0a8a0",
            }}
          >
            {s.done && <i className="ri-check-line text-[7px]" />}
            {s.label}
          </span>
        ))}
      </div>

      {/* Action */}
      <button
        onClick={() => navigate(`/build-journal?systemId=${system.id}`)}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all whitespace-nowrap"
        style={{ borderColor: P.border, color: P.inkMuted, background: "#faf8f4" }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.background = "#f0ece4";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.background = "#faf8f4";
        }}
      >
        <i className="ri-book-open-line text-xs" />
        Open Build Journal
      </button>

      {/* Rig code — compact share chip */}
      <div className="mt-3 pt-3 border-t" style={{ borderColor: P.border }}>
        <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: P.inkFaint }}>Share this rig</p>
        <RigCode
          rigId={system.id}
          rigName={getDisplayName(system)}
          rigType={system.type}
          existingCode={(system as Record<string, unknown>).rigCode as string | null}
          compact
        />
      </div>
    </div>
  );
}