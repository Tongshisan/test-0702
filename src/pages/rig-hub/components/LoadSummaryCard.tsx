/**
 * LoadSummaryCard — shows the user's loads data in the components tab
 *
 * Brings context from the loads step into the rig hub so users can see
 * their energy need while choosing components.
 */
import { formatWh } from "@/lib/formatWh";

interface Props {
  dcWh: number;
  acWh: number;
  dcCount: number;
  acCount: number;
  systemType?: string;
}

export default function LoadSummaryCard({ dcWh, acWh, dcCount, acCount, systemType }: Props) {
  const totalWh = dcWh + acWh;
  const totalCount = dcCount + acCount;

  if (totalWh === 0 && totalCount === 0) return null;

  return (
    <div className="rounded-2xl border p-4 space-y-2" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-travel) 10%, transparent)" }}>
          <i className="ri-plug-line text-xs" style={{ color: "var(--color-travel)" }} />
        </div>
        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Your Energy Need</p>
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-travel) 10%, transparent)", color: "var(--color-travel)" }}>
          {totalCount} load{totalCount !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg p-2.5" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-1.5 mb-1">
            <i className="ri-battery-2-charge-line text-[9px]" style={{ color: "var(--color-success)" }} />
            <span className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>DC Loads</span>
          </div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
            {formatWh(dcWh)}
          </p>
          <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>{dcCount} device{dcCount !== 1 ? "s" : ""} · 12V/24V direct</p>
        </div>
        <div className="rounded-lg p-2.5" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-1.5 mb-1">
            <i className="ri-flashlight-line text-[9px]" style={{ color: "var(--color-warning)" }} />
            <span className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>AC Loads</span>
          </div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
            {formatWh(acWh)}
          </p>
          <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>{acCount} device{acCount !== 1 ? "s" : ""} · via inverter</p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-lg p-2" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
        <i className="ri-bar-chart-grouped-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          Total daily need: <strong style={{ color: "var(--color-ink)" }}>{formatWh(totalWh)}</strong>
          {systemType ? ` for your ${systemType}` : ""}
        </p>
      </div>
    </div>
  );
}