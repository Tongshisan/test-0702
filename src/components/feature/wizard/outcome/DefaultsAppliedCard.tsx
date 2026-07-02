/**
 * DefaultsAppliedCard — collapsible card showing every auto-set wizard default.
 */
import { useState } from "react";
import { type SeasonKey } from "@/lib/seasonDetect";

interface SizingResult {
  sunHours: number;
  solarW: number;
  batteryAh: number;
}

interface DefaultsAppliedCardProps {
  sizingResult: SizingResult;
  voltage: number;
  systemType: string;
  selectedRegion: { label: string; id: string } | null;
  selectedSeasons: SeasonKey[];
  autonomyDays: number;
  /** Whether the vehicle has an alternator (from smart defaults) */
  hasAlternator?: boolean;
  /** Alternator amps rating (from smart defaults) */
  alternatorAmps?: number;
}

// ── Mount type defaults per rig type (mirrors RIG_MOUNT_DEFAULTS in solarEngine.ts) ──
const RIG_MOUNT_LABELS: Record<string, { mountLabel: string; shadeLabel: string }> = {
  van:            { mountLabel: "Bracket mount (~30mm gap)",             shadeLabel: "Light shade risk" },
  rv:             { mountLabel: "Flush roof mount (no air gap)",        shadeLabel: "Light shade risk" },
  cabin:          { mountLabel: "Fixed roof mount (~75mm gap)",         shadeLabel: "Light shade risk" },
  marine:         { mountLabel: "Bimini mount (~50mm gap)",             shadeLabel: "Light shade risk" },
  shed:           { mountLabel: "Bracket mount (~30mm gap)",            shadeLabel: "Light shade risk" },
  ute:            { mountLabel: "Bracket mount (~30mm gap)",            shadeLabel: "Light shade risk" },
  caravan:        { mountLabel: "Bracket mount (~30mm gap)",            shadeLabel: "Light shade risk" },
  motorhome:      { mountLabel: "Flush roof mount (no air gap)",        shadeLabel: "Light shade risk" },
  camper_trailer: { mountLabel: "Bracket mount (~30mm gap)",            shadeLabel: "Light shade risk" },
  truck:          { mountLabel: "Bracket mount (~30mm gap)",            shadeLabel: "Light shade risk" },
  skoolie:        { mountLabel: "Flush roof mount (no air gap)",        shadeLabel: "Light shade risk" },
  rooftop_tent:   { mountLabel: "Bracket mount (~30mm gap)",            shadeLabel: "Light shade risk" },
  slide_on:       { mountLabel: "Bracket mount (~30mm gap)",            shadeLabel: "Light shade risk" },
};

export default function DefaultsAppliedCard({
  sizingResult,
  voltage: _voltage,
  systemType,
  selectedRegion,
  selectedSeasons: _selectedSeasons,
  autonomyDays: _autonomyDays,
  hasAlternator = false,
  alternatorAmps = 0,
}: DefaultsAppliedCardProps) {
  const [expanded, setExpanded] = useState(false);

  const isNorthern = (() => {
    const latMap: Record<string, number> = {
      "au-vic": -37, "au-nsw": -34, "au-qld": -27, "au-wa": -32,
      "au-sa": -35, "au-nt": -12, "au-tas": -42, "au-act": -35,
      "nz-ni": -38, "nz-si": -44, "uk-eng": 52, "uk-sct": 57,
      "us-east": 40, "us-west": 37, "us-sw": 35, "us-nw": 47,
      "ca-bc": 50, "ca-on": 44, "eu-west": 48, "eu-south": 40,
      "sc-norway": 60, "sc-norway-north": 70, "sc-sweden": 60,
      "sc-finland": 60, "sc-finland-north": 67, "sc-iceland": 64,
    };
    const lat = latMap[selectedRegion?.id ?? ""] ?? 0;
    return lat >= 0;
  })();

  const tiltDefault = (() => {
    const FLUSH = ["van", "rv", "caravan", "camper_trailer", "truck", "skoolie", "rooftop_tent"];
    if (FLUSH.includes(systemType)) return 0;
    if (["cabin", "shed"].includes(systemType)) return 35;
    if (systemType === "marine") return 20;
    return 15;
  })();

  const azimuthDefault = isNorthern ? 180 : 0;
  const azimuthLabel = azimuthDefault === 0 ? "North" : azimuthDefault === 180 ? "South" : `${azimuthDefault}°`;

  const soilingDefault = (() => {
    if (systemType === "marine") return "Coastal";
    if (["truck", "rooftop_tent", "camper_trailer"].includes(systemType)) return "Moderate–Heavy";
    return "Moderate";
  })();

  // ── Charging sources (alternator + shore power from smart defaults) ──
  const chargingSourcesValue = (() => {
    const vehicleTypes = ["van", "rv", "caravan", "ute", "truck", "motorhome", "camper_trailer", "rooftop_tent", "skoolie", "slide_on"];
    const isVehicle = vehicleTypes.includes(systemType);
    if (isVehicle && hasAlternator && alternatorAmps > 0) {
      return `DC-DC alternator (${alternatorAmps}A) + 15A shore power inlet`;
    }
    if (isVehicle && hasAlternator) {
      return `DC-DC alternator + 15A shore power inlet`;
    }
    if (systemType === "marine") {
      return `DC-DC alternator (60A) — shore power at marina`;
    }
    if (systemType === "cabin") {
      return `No alternator — shore power inlet assumed (15A)`;
    }
    return `No alternator or shore power assumed — solar only`;
  })();
  const chargingSourcesNote = (() => {
    if (["van", "rv", "caravan", "ute", "truck", "motorhome"].includes(systemType)) {
      return "These assumptions drive your charging strategy — verify in Rig Hub → Charging";
    }
    if (systemType === "marine") {
      return "Marine alternators are typically lower output";
    }
    if (systemType === "cabin") {
      return "Cabins rely on shore power or generator for backup charging";
    }
    return "Add shore power or DC-DC in Rig Hub if you plan to use them";
  })();

  // ── Mount & conditions (from rig type defaults) ──
  const mountInfo = RIG_MOUNT_LABELS[systemType] ?? RIG_MOUNT_LABELS.van;
  const mountValue = `${mountInfo.mountLabel} · ${mountInfo.shadeLabel}`;
  const mountNote = "These affect real-world solar efficiency — update in Rig Hub → Location";

  const defaults: Array<{ icon: string; label: string; value: string; color: string; note?: string }> = [
    { icon: "ri-charging-pile-2-line", label: "Charging sources", value: chargingSourcesValue, color: "#6b8e5a", note: chargingSourcesNote },
    { icon: "ri-home-smile-line", label: "Mount & conditions", value: mountValue, color: "#8b7355", note: mountNote },
    { icon: "ri-dashboard-line", label: "Panel tilt", value: `${tiltDefault}°${tiltDefault === 0 ? " — flat mount" : ""}`, color: "var(--color-warning)", note: tiltDefault === 0 ? "Flat matches your roof mount" : undefined },
    { icon: "ri-compass-3-line", label: "Panel direction", value: `${azimuthDefault}° — ${azimuthLabel}`, color: "#5a7a96", note: "Faces the equator for max yield" },
    { icon: "ri-leaf-line", label: "Soiling", value: soilingDefault, color: "#c8860a" },
    { icon: "ri-sun-line", label: "Solar sizing", value: `${sizingResult.sunHours}h sun/day (${selectedRegion?.label ?? "your region"})`, color: "#c8860a", note: "Go to Rig Hub → Location to set your exact coordinates for precise solar forecasts" },
  ];

  return (
    <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3.5 cursor-pointer hover:opacity-80"
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
            <i className="ri-settings-3-line text-xs" style={{ color: "var(--color-build)" }} />
          </div>
          <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Defaults applied to your rig</span>
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}>
            {defaults.length} auto-set
          </span>
        </div>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-2" style={{ borderTop: "1px solid var(--color-border-light)" }}>
          <p className="text-[10px] leading-relaxed pt-3 mb-2" style={{ color: "var(--color-ink-muted)" }}>
            These defaults were auto-calculated from your rig type and region. You can verify or change each one in your Rig Hub after saving.
          </p>
          {defaults.map((d) => (
            <div key={d.label} className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
              <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${d.color}12` }}>
                <i className={`${d.icon} text-[10px]`} style={{ color: d.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{d.label}</p>
                  <span className="text-[8px] font-bold px-1 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>auto</span>
                </div>
                <p className="text-[10px]" style={{ color: d.color }}>{d.value}</p>
                {d.note && <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{d.note}</p>}
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2 mt-2 px-2 py-2 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))" }}>
            <i className="ri-shield-check-line text-xs flex-shrink-0" style={{ color: "var(--color-learn)" }} />
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-learn)" }}>Accept or edit these in Rig Hub</strong> — go to Dashboard → Verify your defaults to confirm each one.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}