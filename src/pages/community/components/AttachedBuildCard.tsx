interface AttachedSystem {
  id: string;
  name: string;
  type: string;
  voltage: number;
  battery_ah?: number;
  battery_chemistry?: string;
  solar_watts?: number;
  inverter?: string;
  mppt?: string;
  dc_dc?: string;
}

interface Props {
  system: AttachedSystem;
}

const TYPE_ICONS: Record<string, string> = {
  van: "ri-car-line",
  caravan: "ri-caravan-line",
  cabin: "ri-home-3-line",
  marine: "ri-ship-line",
  truck: "ri-truck-line",
  motorhome: "ri-bus-line",
};

const CHEM_COLORS: Record<string, string> = {
  LiFePO4: "#22c55e",
  AGM: "#f59e0b",
  Lithium: "#22c55e",
  Lead: "#f59e0b",
};

export default function AttachedBuildCard({ system }: Props) {
  const typeIcon = TYPE_ICONS[system.type?.toLowerCase()] ?? "ri-stack-line";
  const chemColor = CHEM_COLORS[system.battery_chemistry ?? ""] ?? "#94a3b8";

  return (
    <div className="mt-4 border rounded-xl overflow-hidden" style={{ borderColor: "rgba(249,115,22,0.2)", background: "rgba(249,115,22,0.04)" }}>
      {/* Header */}
      <div className="flex items-center gap-2.5 px-4 py-2.5 border-b" style={{ borderColor: "rgba(249,115,22,0.15)" }}>
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <i className="ri-stack-line text-[#f97316] text-sm" />
        </div>
        <span className="text-[10px] font-black text-[#f97316]/70 uppercase tracking-widest">Attached Build</span>
      </div>

      {/* Body */}
      <div className="px-4 py-3 flex flex-col gap-3">
        {/* Name + type */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg border flex-shrink-0" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
            <i className={`${typeIcon} text-ink-muted text-sm`} />
          </div>
          <div>
            <p className="text-sm font-bold text-ink">{system.name}</p>
            <p className="text-[10px] text-ink-muted capitalize">{system.type} · {system.voltage}V system</p>
          </div>
        </div>

        {/* Specs grid */}
        <div className="grid grid-cols-3 gap-2">
          {system.battery_ah && (
            <div className="rounded-lg px-3 py-2 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
              <p className="text-[9px] text-ink-faint uppercase tracking-wider mb-0.5">Battery</p>
              <p className="text-xs font-bold text-ink">{system.battery_ah}Ah</p>
              {system.battery_chemistry && (
                <p className="text-[9px] font-semibold mt-0.5" style={{ color: chemColor }}>{system.battery_chemistry}</p>
              )}
            </div>
          )}
          {system.solar_watts && (
            <div className="rounded-lg px-3 py-2 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
              <p className="text-[9px] text-ink-faint uppercase tracking-wider mb-0.5">Solar</p>
              <p className="text-xs font-bold text-ink">{system.solar_watts}W</p>
              <p className="text-[9px] text-ink-faint mt-0.5">panels</p>
            </div>
          )}
          {system.inverter && (
            <div className="rounded-lg px-3 py-2 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
              <p className="text-[9px] text-ink-faint uppercase tracking-wider mb-0.5">Inverter</p>
              <p className="text-[10px] font-bold text-ink leading-tight">{system.inverter}</p>
            </div>
          )}
        </div>

        {/* Component pills */}
        <div className="flex flex-wrap gap-1.5">
          {system.mppt && (
            <span className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full border text-ink-muted whitespace-nowrap" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
              <i className="ri-sun-line text-[9px]" />MPPT: {system.mppt}
            </span>
          )}
          {system.dc_dc && (
            <span className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full border text-ink-muted whitespace-nowrap" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
              <i className="ri-flashlight-line text-[9px]" />DC-DC: {system.dc_dc}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
