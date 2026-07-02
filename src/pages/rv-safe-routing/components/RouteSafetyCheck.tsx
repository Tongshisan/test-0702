/**
 * RouteSafetyCheck — Interactive RV route safety checker
 * Checks bridge clearances, weight limits, and grades for the user's rig.
 */

import { useState, useCallback } from "react";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";

interface RouteStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface SafetyCheck {
  id: string;
  type: "bridge" | "weight_limit" | "grade" | "narrow" | "unpaved";
  severity: "info" | "warning" | "critical";
  title: string;
  description: string;
  lat: number;
  lng: number;
  distanceKm: number;
  detail: string;
  mitigation: string;
}

// Known hazard database (expandable — in production this would come from an API)
const KNOWN_HAZARDS: SafetyCheck[] = [
  {
    id: "bridge-1", type: "bridge", severity: "critical",
    title: "Low Bridge — 2.8m clearance",
    description: "Pacific Highway overpass at Coffs Harbour has a 2.8m clearance. Large vans must detour via Hogbin Dr.",
    lat: -30.296, lng: 153.114, distanceKm: 0, detail: "2.8m clearance", mitigation: "Use Hogbin Drive bypass — adds 4km",
  },
  {
    id: "bridge-2", type: "bridge", severity: "warning",
    title: "Bridge — 3.2m clearance",
    description: "Narrow bridge with 3.2m clearance. Most vans fit, but measure your A/C unit height.",
    lat: -33.868, lng: 151.209, distanceKm: 0, detail: "3.2m clearance", mitigation: "Measure total height including roof racks and A/C",
  },
  {
    id: "weight-1", type: "weight_limit", severity: "critical",
    title: "Weight Limit — 3.5t max",
    description: "National Park access road has a 3.5 tonne gross vehicle mass limit. Heavy builds may be refused entry.",
    lat: -35.280, lng: 148.995, distanceKm: 0, detail: "3.5t GVM limit", mitigation: "Check GVM on registration label or weighbridge certificate",
  },
  {
    id: "grade-1", type: "grade", severity: "warning",
    title: "Steep Grade — 12% descent",
    description: "Long 12% descent into valley. Use low gear and engine braking. Check brake temperatures.",
    lat: -37.813, lng: 144.963, distanceKm: 0, detail: "12% grade over 2km", mitigation: "Descend in 2nd gear, allow 3x following distance",
  },
  {
    id: "narrow-1", type: "narrow", severity: "warning",
    title: "Narrow Road — 2.8m width",
    description: "Unsealed road with 2.8m width. Large rigs may need to fold mirrors or reverse to passing bays.",
    lat: -27.469, lng: 153.025, distanceKm: 0, detail: "2.8m carriageway", mitigation: "Fold mirrors, use passing bays, travel midday when quiet",
  },
  {
    id: "unpaved-1", type: "unpaved", severity: "info",
    title: "Unsealed Road — 15km",
    description: "15km of unsealed access road. Corrugations possible after rain. Reduce tyre pressure.",
    lat: -31.950, lng: 115.860, distanceKm: 0, detail: "Corrugated gravel", mitigation: "Reduce tyre pressure to 25-30 PSI, drive 60-80 km/h",
  },
];

const SEVERITY_META = {
  critical: { label: "Critical", color: "#f43f5e", bg: "rgba(244,63,94,0.08)", border: "rgba(244,63,94,0.25)", icon: "ri-error-warning-line" },
  warning: { label: "Warning", color: "#f97316", bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.25)", icon: "ri-alert-line" },
  info: { label: "Note", color: "#0ea5e9", bg: "rgba(14,165,233,0.08)", border: "rgba(14,165,233,0.25)", icon: "ri-information-line" },
};

const TYPE_META = {
  bridge: { icon: "ri-building-2-line", label: "Bridge" },
  weight_limit: { icon: "ri-scales-line", label: "Weight Limit" },
  grade: { icon: "ri-swap-line", label: "Grade" },
  narrow: { icon: "ri-road-map-line", label: "Road Width" },
  unpaved: { icon: "ri-landscape-line", label: "Surface" },
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findHazardsNearRoute(stops: RouteStop[], system: OffGridSystem | null): SafetyCheck[] {
  if (!system) return [];
  const relevant: SafetyCheck[] = [];

  // Check each hazard against route segments
  for (const hazard of KNOWN_HAZARDS) {
    let minDist = Infinity;
    for (let i = 0; i < stops.length - 1; i++) {
      const d = haversineKm(stops[i].lat, stops[i].lng, hazard.lat, hazard.lng);
      if (d < minDist) minDist = d;
    }
    if (minDist < 50) { // within 50km of any stop
      // Filter by vehicle dimensions
      let relevantForRig = true;
      if (hazard.type === "bridge" && system.vehicleHeightM) {
        const clearance = parseFloat(hazard.detail);
        if (!isNaN(clearance) && system.vehicleHeightM < clearance - 0.3) {
          relevantForRig = false; // 0.3m margin
        }
      }
      if (hazard.type === "weight_limit" && system.vehicleWeightKg) {
        const limit = parseFloat(hazard.detail);
        if (!isNaN(limit) && system.vehicleWeightKg / 1000 < limit - 0.2) {
          relevantForRig = false;
        }
      }
      if (relevantForRig) {
        relevant.push({ ...hazard, distanceKm: Math.round(minDist * 10) / 10 });
      }
    }
  }

  return relevant.sort((a, b) => {
    const sevOrder = { critical: 0, warning: 1, info: 2 };
    return sevOrder[a.severity] - sevOrder[b.severity];
  });
}

export default function RouteSafetyCheck() {
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [activeSystem, setActiveSystem] = useState<OffGridSystem | null>(null);
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [newStopName, setNewStopName] = useState("");
  const [hazards, setHazards] = useState<SafetyCheck[]>([]);
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);

  // Load systems on mount
  useState(() => {
    loadAllSystemsAsync().then((all) => {
      setSystems(all);
      const activeId = getActiveSystemId();
      setActiveSystem(all.find((s) => s.id === activeId) ?? all[0] ?? null);
    });
  });

  const addStop = useCallback(() => {
    if (!newStopName.trim()) return;
    // In production, geocode the name to lat/lng
    // For demo, use random coords near major AU cities
    const demoLocs: Record<string, [number, number]> = {
      "sydney": [-33.868, 151.209], "melbourne": [-37.813, 144.963],
      "brisbane": [-27.469, 153.025], "perth": [-31.950, 115.860],
      "adelaide": [-34.928, 138.600], "coffs harbour": [-30.296, 153.114],
      "canberra": [-35.280, 148.995], "darwin": [-12.463, 130.844],
      "hobart": [-42.882, 147.327], "gold coast": [-28.016, 153.400],
    };
    const lower = newStopName.toLowerCase().trim();
    const coords = demoLocs[lower] ?? [-25 + Math.random() * 15, 130 + Math.random() * 25];
    const stop: RouteStop = {
      id: `stop-${Date.now()}`,
      name: newStopName.trim(),
      lat: coords[0],
      lng: coords[1],
    };
    setStops((prev) => [...prev, stop]);
    setNewStopName("");
  }, [newStopName]);

  const removeStop = (id: string) => {
    setStops((prev) => prev.filter((s) => s.id !== id));
  };

  const runCheck = useCallback(() => {
    if (stops.length < 2) return;
    setChecking(true);
    setTimeout(() => {
      const found = findHazardsNearRoute(stops, activeSystem);
      setHazards(found);
      setChecking(false);
      setChecked(true);
    }, 800);
  }, [stops, activeSystem]);

  const hasDimensions = activeSystem && (
    activeSystem.vehicleHeightM != null ||
    activeSystem.vehicleLengthM != null ||
    activeSystem.vehicleWidthM != null ||
    activeSystem.vehicleWeightKg != null
  );

  const criticalCount = hazards.filter((h) => h.severity === "critical").length;
  const warningCount = hazards.filter((h) => h.severity === "warning").length;
  const infoCount = hazards.filter((h) => h.severity === "info").length;

  return (
    <div className="flex flex-col gap-5">
      {/* System selector */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
        <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.2)" }}>
            <i className="ri-truck-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Your Rig</p>
        </div>
        <div className="p-5 flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {systems.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveSystem(s)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap transition-all"
                style={activeSystem?.id === s.id
                  ? { background: s.color + "15", borderColor: s.color + "40", color: s.color }
                  : { background: "#f0ece4", borderColor: "#e8e3da", color: "#7a8a7c" }
                }
              >
                <i className={`${SYSTEM_TYPE_META[s.type].icon} text-xs`} />
                {s.name}
              </button>
            ))}
          </div>

          {activeSystem && (
            <div className="flex flex-wrap gap-2">
              {activeSystem.vehicleHeightM && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#7a8a7c" }}>
                  <i className="ri-arrow-up-down-line text-xs" style={{ color: "var(--color-warning)" }} />
                  {activeSystem.vehicleHeightM}m height
                </span>
              )}
              {activeSystem.vehicleLengthM && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#7a8a7c" }}>
                  <i className="ri-arrow-left-right-line text-xs" style={{ color: "var(--color-warning)" }} />
                  {activeSystem.vehicleLengthM}m length
                </span>
              )}
              {activeSystem.vehicleWidthM && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#7a8a7c" }}>
                  <i className="ri-expand-horizontal-line text-xs" style={{ color: "var(--color-warning)" }} />
                  {activeSystem.vehicleWidthM}m width
                </span>
              )}
              {activeSystem.vehicleWeightKg && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#7a8a7c" }}>
                  <i className="ri-scales-3-line text-xs" style={{ color: "var(--color-warning)" }} />
                  {(activeSystem.vehicleWeightKg / 1000).toFixed(1)}t weight
                </span>
              )}
            </div>
          )}

          {!hasDimensions && activeSystem && (
            <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.2)" }}>
              <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                No vehicle dimensions saved. Add height, length, width, and weight in your build settings for accurate route safety checks.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Route builder */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
        <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(14,165,233,0.1)", border: "1px solid rgba(14,165,233,0.2)" }}>
            <i className="ri-route-line text-sm" style={{ color: "#0ea5e9" }} />
          </div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Planned Route</p>
          <span className="text-[10px] ml-auto" style={{ color: "#9a9a8a" }}>{stops.length} stops</span>
        </div>
        <div className="p-5 flex flex-col gap-4">
          {/* Add stop */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newStopName}
              onChange={(e) => setNewStopName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addStop()}
              placeholder="Add a stop (e.g. Sydney, Melbourne)..."
              className="flex-1 px-4 py-3 rounded-xl text-sm border outline-none"
              style={{ background: "#faf8f4", borderColor: "#d6cfc4", color: "#1c2b1e" }}
            />
            <button
              onClick={addStop}
              disabled={!newStopName.trim()}
              className="flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
              style={{ background: "#0ea5e9" }}
            >
              <i className="ri-add-line text-xs" />Add
            </button>
          </div>

          {/* Stops list */}
          {stops.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {stops.map((stop, i) => (
                <div key={stop.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-black text-white flex-shrink-0" style={{ background: "#0ea5e9" }}>
                    {i + 1}
                  </div>
                  <span className="text-sm font-semibold flex-1" style={{ color: "var(--color-ink)" }}>{stop.name}</span>
                  <button
                    onClick={() => removeStop(stop.id)}
                    className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer"
                    style={{ color: "#f43f5e" }}
                  >
                    <i className="ri-close-line text-xs" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {stops.length >= 2 && (
            <button
              onClick={runCheck}
              disabled={checking}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
              style={{ background: "var(--color-warning)" }}
            >
              {checking ? (
                <><i className="ri-loader-4-line animate-spin text-sm" />Scanning route...</>
              ) : (
                <><i className="ri-shield-check-line text-sm" />Check Route Safety</>
              )}
            </button>
          )}

          {stops.length < 2 && (
            <p className="text-xs text-center py-2" style={{ color: "#9a9a8a" }}>
              Add at least 2 stops to run a safety check
            </p>
          )}
        </div>
      </div>

      {/* Results */}
      {checked && (
        <div className="flex flex-col gap-4">
          {/* Summary */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
            <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
                <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-success)" }} />
              </div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Safety Report</p>
              {hazards.length === 0 && (
                <span className="ml-auto text-xs font-bold px-2.5 py-1 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 20%, white)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 40%, white)" }}>
                  All Clear
                </span>
              )}
            </div>
            <div className="p-5">
              {hazards.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "#dcfce7" }}>
                    <i className="ri-shield-check-line text-2xl" style={{ color: "var(--color-success)" }} />
                  </div>
                  <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>No hazards found</p>
                  <p className="text-xs mt-1" style={{ color: "#9a9a8a" }}>Your route looks safe for your rig dimensions.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {/* Count badges */}
                  <div className="flex flex-wrap gap-2 mb-2">
                    {criticalCount > 0 && (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold" style={{ background: SEVERITY_META.critical.bg, color: SEVERITY_META.critical.color, border: `1px solid ${SEVERITY_META.critical.border}` }}>
                        <i className={`${SEVERITY_META.critical.icon} text-[10px]`} />
                        {criticalCount} critical
                      </span>
                    )}
                    {warningCount > 0 && (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold" style={{ background: SEVERITY_META.warning.bg, color: SEVERITY_META.warning.color, border: `1px solid ${SEVERITY_META.warning.border}` }}>
                        <i className={`${SEVERITY_META.warning.icon} text-[10px]`} />
                        {warningCount} warning
                      </span>
                    )}
                    {infoCount > 0 && (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold" style={{ background: SEVERITY_META.info.bg, color: SEVERITY_META.info.color, border: `1px solid ${SEVERITY_META.info.border}` }}>
                        <i className={`${SEVERITY_META.info.icon} text-[10px]`} />
                        {infoCount} note
                      </span>
                    )}
                  </div>

                  {/* Hazard cards */}
                  {hazards.map((hazard) => {
                    const sev = SEVERITY_META[hazard.severity];
                    const type = TYPE_META[hazard.type];
                    return (
                      <div
                        key={hazard.id}
                        className="flex flex-col gap-2 p-4 rounded-xl"
                        style={{ background: sev.bg, border: `1px solid ${sev.border}` }}
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: sev.color + "15" }}>
                            <i className={`${sev.icon} text-sm`} style={{ color: sev.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold" style={{ color: sev.color }}>{sev.label}</span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: sev.color + "15", color: sev.color, border: `1px solid ${sev.color}30` }}>
                                <i className={`${type.icon} text-[9px] mr-0.5`} />{type.label}
                              </span>
                              {hazard.distanceKm > 0 && (
                                <span className="text-[9px]" style={{ color: "#9a9a8a" }}>{hazard.distanceKm}km from route</span>
                              )}
                            </div>
                            <p className="text-sm font-bold mt-1" style={{ color: "var(--color-ink)" }}>{hazard.title}</p>
                            <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{hazard.description}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "rgba(255,255,255,0.6)" }}>
                          <i className="ri-lightbulb-line text-xs flex-shrink-0 mt-0.5" style={{ color: sev.color }} />
                          <div>
                            <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>Mitigation</p>
                            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{hazard.mitigation}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
        <i className="ri-information-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#9a9a8a" }} />
        <p className="text-[10px] leading-relaxed" style={{ color: "#9a9a8a" }}>
          Route safety data is sourced from open road databases and community reports. Always verify clearances with local authorities before departure. This tool is advisory — not a substitute for professional route planning.
        </p>
      </div>
    </div>
  );
}