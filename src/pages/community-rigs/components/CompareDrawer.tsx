import { SYSTEM_TYPE_META } from "@/lib/systemData";

interface CompareBuild {
  id: string;
  name: string;
  system_type: string;
  voltage: number;
  system_snapshot?: {
    existingComponents?: {
      battery?: { brand?: string; ah: number; qty: number; chemistry?: string; voltageV?: number } | null;
      panels?: { brand?: string; watts: number; qty: number } | null;
      mppt?: { brand?: string; maxChargeA: number; maxPvV?: number } | null;
      inverter?: { brand?: string; watts: number; type?: string } | null;
      dcdc?: { brand?: string; outputA: number } | null;
    } | null;
    name?: string;
  } | null;
  tags?: string[];
  upvotes?: number;
  is_verified?: boolean;
}

interface Props {
  builds: CompareBuild[];
  isPreview: boolean;
  onClose: () => void;
  onRemove: (id: string) => void;
  onUseTemplate: (build: CompareBuild) => void;
}

function SpecValue({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="py-2 px-3 rounded-lg" style={{ background: highlight ? "#f0ece4" : "transparent" }}>
      <p className="text-[9px] font-black uppercase tracking-wider" style={{ color: "#a0a89e" }}>{label}</p>
      <p className="text-xs font-semibold mt-0.5" style={{ color: "#1c2b1e" }}>{value}</p>
    </div>
  );
}

export default function CompareDrawer({ builds, isPreview, onClose, onRemove, onUseTemplate }: Props) {
  if (builds.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[400] flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full sm:w-[calc(100%-2rem)] sm:max-w-4xl max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border bg-white"
        style={{ borderColor: "#e0dbd0" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0 bg-white z-10" style={{ borderColor: "#e0dbd0" }}>
          <div>
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>
              Compare Builds
            </p>
            <p className="text-[11px]" style={{ color: "#a0a89e" }}>
              {builds.length} selected · Side-by-side component comparison
              {isPreview && (
                <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                  Sample Data
                </span>
              )}
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0a89e" }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5">
          {/* Build name row */}
          <div className="grid gap-3 mb-4" style={{ gridTemplateColumns: `120px repeat(${builds.length}, minmax(180px, 1fr))` }}>
            <div />
            {builds.map((build) => {
              const meta = SYSTEM_TYPE_META[build.system_type as keyof typeof SYSTEM_TYPE_META] ?? SYSTEM_TYPE_META.van;
              return (
                <div key={build.id} className="text-center">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg mx-auto mb-1" style={{ background: `${meta.color}15` }}>
                    <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                  </div>
                  <p className="text-xs font-bold truncate px-1" style={{ color: "#1c2b1e" }}>{build.name || "Unnamed"}</p>
                  <p className="text-[10px]" style={{ color: "#a0a89e" }}>{meta.label} · {build.voltage}V</p>
                  {isPreview && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 mt-1 inline-block">
                      Sample
                    </span>
                  )}
                  <button
                    onClick={() => onRemove(build.id)}
                    className="text-[10px] mt-1 cursor-pointer hover:underline"
                    style={{ color: "#a0a89e" }}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>

          {/* Specs table */}
          {[
            {
              label: "Battery",
              get: (b: CompareBuild) => {
                const bat = b.system_snapshot?.existingComponents?.battery;
                if (!bat) return "—";
                const totalAh = bat.ah * bat.qty;
                return `${bat.brand ?? ""} ${totalAh}Ah ${String(bat.chemistry ?? "").toUpperCase()}`;
              },
            },
            {
              label: "Solar",
              get: (b: CompareBuild) => {
                const p = b.system_snapshot?.existingComponents?.panels;
                if (!p) return "—";
                return `${p.qty}× ${p.watts}W = ${p.qty * p.watts}W`;
              },
            },
            {
              label: "MPPT",
              get: (b: CompareBuild) => {
                const m = b.system_snapshot?.existingComponents?.mppt;
                if (!m) return "—";
                return `${m.brand ?? ""} ${m.maxChargeA}A`;
              },
            },
            {
              label: "Inverter",
              get: (b: CompareBuild) => {
                const inv = b.system_snapshot?.existingComponents?.inverter;
                if (!inv) return "—";
                return `${inv.brand ?? ""} ${inv.watts}W`;
              },
            },
            {
              label: "DC-DC",
              get: (b: CompareBuild) => {
                const d = b.system_snapshot?.existingComponents?.dcdc;
                if (!d) return "—";
                return `${d.brand ?? ""} ${d.outputA}A`;
              },
            },
            {
              label: "Voltage",
              get: (b: CompareBuild) => `${b.voltage}V`,
            },
          ].map((row) => (
            <div
              key={row.label}
              className="grid gap-3 border-t py-2"
              style={{ gridTemplateColumns: `120px repeat(${builds.length}, minmax(180px, 1fr))`, borderColor: "#f0ece4" }}
            >
              <div className="flex items-center">
                <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0a89e" }}>{row.label}</span>
              </div>
              {builds.map((build) => (
                <div key={build.id} className="flex items-center justify-center">
                  <span className="text-xs font-medium text-center" style={{ color: "#1c2b1e" }}>{row.get(build)}</span>
                </div>
              ))}
            </div>
          ))}

          {/* Tags row */}
          <div
            className="grid gap-3 border-t py-3"
            style={{ gridTemplateColumns: `120px repeat(${builds.length}, minmax(180px, 1fr))`, borderColor: "#f0ece4" }}
          >
            <div className="flex items-center">
              <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0a89e" }}>Tags</span>
            </div>
            {builds.map((build) => (
              <div key={build.id} className="flex flex-wrap gap-1 justify-center">
                {(build.tags ?? []).slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full border"
                    style={{ background: "#f0ece4", borderColor: "#d0c9bc", color: "#7a8a7c" }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ))}
          </div>

          {/* Actions */}
          <div
            className="grid gap-3 border-t pt-4 mt-2"
            style={{ gridTemplateColumns: `120px repeat(${builds.length}, minmax(180px, 1fr))`, borderColor: "#f0ece4" }}
          >
            <div />
            {builds.map((build) => (
              <button
                key={build.id}
                onClick={() => onUseTemplate(build)}
                className="py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "var(--color-build, #d97706)" }}
              >
                <i className="ri-file-copy-line mr-1" />
                Use as Template
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}