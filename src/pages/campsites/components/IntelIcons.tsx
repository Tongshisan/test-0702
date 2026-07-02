import { useState } from "react";

interface IntelData {
  signalBars: number | null;        // 0-5
  starlinkRate: number | null;      // 0-100
  roadCondition: string | null;     // "paved" | "gravel" | "rough" | "4wd"
  shadeLevel: string | null;        // "no_shade" | "light" | "moderate" | "heavy"
}

const SIGNAL_META: Record<number, { icon: string; color: string; label: string }> = {
  0: { icon: "ri-wifi-off-line", color: "#f43f5e", label: "No signal" },
  1: { icon: "ri-signal-wifi-1-line", color: "#f43f5e", label: "Weak signal" },
  2: { icon: "ri-signal-wifi-2-line", color: "#eab308", label: "Fair signal" },
  3: { icon: "ri-signal-wifi-3-line", color: "#f97316", label: "Good signal" },
  4: { icon: "ri-signal-wifi-line", color: "#22c55e", label: "Strong signal" },
  5: { icon: "ri-wifi-line", color: "#22c55e", label: "Excellent signal" },
};

const ROAD_META: Record<string, { icon: string; color: string; label: string }> = {
  paved:  { icon: "ri-road-map-line", color: "#22c55e", label: "Paved road" },
  gravel: { icon: "ri-road-map-line", color: "#eab308", label: "Gravel road" },
  rough:  { icon: "ri-road-map-line", color: "#f97316", label: "Rough track" },
  "4wd":  { icon: "ri-road-map-line", color: "#f43f5e", label: "4WD only" },
};

const SHADE_META: Record<string, { icon: string; color: string; label: string }> = {
  no_shade:  { icon: "ri-sun-line", color: "#22c55e", label: "No shade — full sun" },
  light:     { icon: "ri-cloud-line", color: "#eab308", label: "Light shade" },
  moderate:  { icon: "ri-cloudy-line", color: "#f97316", label: "Moderate shade" },
  heavy:     { icon: "ri-heavy-showers-line", color: "#f43f5e", label: "Heavy shade" },
};

function starlinkMeta(rate: number | null): { icon: string; color: string; label: string } {
  if (rate == null) return { icon: "ri-radar-line", color: "#c0c8c2", label: "Starlink unknown" };
  if (rate >= 80) return { icon: "ri-radar-line", color: "#22c55e", label: `Starlink: ${rate}% success` };
  if (rate >= 50) return { icon: "ri-radar-line", color: "#eab308", label: `Starlink: ${rate}% success` };
  return { icon: "ri-radar-line", color: "#f43f5e", label: `Starlink: ${rate}% success` };
}

export function IntelIcons({ data, size = "sm" }: { data: IntelData; size?: "sm" | "md" }) {
  const items = [
    data.signalBars != null ? { ...SIGNAL_META[Math.min(5, Math.max(0, Math.round(data.signalBars)))], key: "signal" } : null,
    data.starlinkRate != null ? { ...starlinkMeta(data.starlinkRate), key: "starlink" } : null,
    data.roadCondition ? { ...ROAD_META[data.roadCondition.toLowerCase()], key: "road" } : null,
    data.shadeLevel ? { ...SHADE_META[data.shadeLevel.toLowerCase()], key: "shade" } : null,
  ].filter(Boolean) as { icon: string; color: string; label: string; key: string }[];

  const iconSize = size === "md" ? "text-sm" : "text-[11px]";
  const containerSize = size === "md" ? "w-6 h-6" : "w-5 h-5";

  return (
    <div className="flex items-center gap-1">
      {items.map((item) => (
        <div
          key={item.key}
          className={`${containerSize} flex items-center justify-center rounded-md cursor-help`}
          style={{ background: `${item.color}12` }}
          title={item.label}
        >
          <i className={`${item.icon} ${iconSize}`} style={{ color: item.color }} />
        </div>
      ))}
    </div>
  );
}

export function IntelLegend() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-all"
        style={{ background: "#f5f2ec", color: "#7a8a7c", border: "1px solid #e8e3da" }}
      >
        <i className="ri-information-line text-[10px]" />
        Intel key
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute top-full right-0 mt-1 z-50 rounded-xl border p-3 w-56"
            style={{ background: "#fff", borderColor: "#e8e3da", boxShadow: "0 8px 24px color-mix(in srgb, #0000.12)" }}
          >
            <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "#a0b0a4" }}>Signal</p>
            <div className="flex flex-col gap-1 mb-3">
              {[5, 4, 3, 2, 1, 0].map((bars) => (
                <div key={bars} className="flex items-center gap-2">
                  <i className={`${SIGNAL_META[bars].icon} text-[11px]`} style={{ color: SIGNAL_META[bars].color }} />
                  <span className="text-[10px]" style={{ color: "#7a8a7c" }}>{SIGNAL_META[bars].label}</span>
                </div>
              ))}
            </div>
            <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "#a0b0a4" }}>Starlink</p>
            <div className="flex flex-col gap-1 mb-3">
              {[
                { color: "#22c55e", label: "80%+ success rate" },
                { color: "#eab308", label: "50–79% success" },
                { color: "#f43f5e", label: "< 50% success" },
              ].map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <i className="ri-radar-line text-[11px]" style={{ color: s.color }} />
                  <span className="text-[10px]" style={{ color: "#7a8a7c" }}>{s.label}</span>
                </div>
              ))}
            </div>
            <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "#a0b0a4" }}>Road</p>
            <div className="flex flex-col gap-1 mb-3">
              {Object.entries(ROAD_META).map(([key, meta]) => (
                <div key={key} className="flex items-center gap-2">
                  <i className={`${meta.icon} text-[11px]`} style={{ color: meta.color }} />
                  <span className="text-[10px]" style={{ color: "#7a8a7c" }}>{meta.label}</span>
                </div>
              ))}
            </div>
            <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "#a0b0a4" }}>Shade</p>
            <div className="flex flex-col gap-1">
              {Object.entries(SHADE_META).map(([key, meta]) => (
                <div key={key} className="flex items-center gap-2">
                  <i className={`${meta.icon} text-[11px]`} style={{ color: meta.color }} />
                  <span className="text-[10px]" style={{ color: "#7a8a7c" }}>{meta.label}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}