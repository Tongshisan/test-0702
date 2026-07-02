import { useState } from "react";
import { optimizeRoute, findAlternativeCampsites, type OptimizedRoute, type AlternativeCampsite } from "@/lib/routeOptimizer";
import type { OffGridSystem } from "@/lib/systemData";

interface RouteOptimizerPanelProps {
  stops: { id: string; location_name: string; lat: number | null; lng: number | null; avg_sun_hours: number | null; nights: number | null }[];
  allCampsites: { id: string; name: string; lat: number; lng: number; avg_sun_hours: number | null; solar_score: number | null; type: string }[];
  system: OffGridSystem | null;
  onApplyOptimization: (newOrder: { id: string; location_name: string; lat: number; lng: number; avg_sun_hours: number | null; nights: number | null }[]) => void;
}

export default function RouteOptimizerPanel({ stops, allCampsites, system, onApplyOptimization }: RouteOptimizerPanelProps) {
  const [activeTab, setActiveTab] = useState<"optimize" | "alternatives">("optimize");
  const [optimized, setOptimized] = useState<OptimizedRoute | null>(null);
  const [alternatives, setAlternatives] = useState<AlternativeCampsite[]>([]);
  const [calculating, setCalculating] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const validStops = stops.filter((s) => s.lat != null && s.lng != null && s.avg_sun_hours != null) as {
    id: string; location_name: string; lat: number; lng: number; avg_sun_hours: number; nights: number;
  }[];

  const runOptimization = () => {
    if (!system || validStops.length < 3) return;
    setCalculating(true);

    const routeStops = validStops.map((s) => ({
      id: s.id,
      name: s.location_name,
      lat: s.lat,
      lng: s.lng,
      avgSunHours: s.avg_sun_hours,
      nights: s.nights ?? 1,
      type: "stop",
    }));

    const result = optimizeRoute(routeStops, system);
    setOptimized(result);
    setShowResults(true);
    setCalculating(false);
  };

  const findAlternatives = () => {
    if (!system || validStops.length < 2) return;
    setCalculating(true);

    const routeStops = validStops.map((s) => ({
      id: s.id,
      name: s.location_name,
      lat: s.lat,
      lng: s.lng,
      avgSunHours: s.avg_sun_hours,
      nights: s.nights ?? 1,
      type: "stop",
    }));

    const alts = findAlternativeCampsites(routeStops, allCampsites, system, 25);
    setAlternatives(alts);
    setShowResults(true);
    setCalculating(false);
  };

  const handleApplyOptimization = () => {
    if (!optimized) return;
    const newOrder = optimized.newOrder.map((s) => {
      const original = stops.find((os) => os.id === s.id);
      return original ?? { id: s.id, location_name: s.name, lat: s.lat, lng: s.lng, avg_sun_hours: s.avgSunHours, nights: s.nights };
    });
    onApplyOptimization(newOrder);
    setShowResults(false);
    setOptimized(null);
  };

  if (validStops.length < 3) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="flex items-center gap-2">
          <i className="ri-route-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Route Optimizer</p>
        </div>
        <p className="text-[11px] mt-1" style={{ color: "#9a9a8a" }}>Add at least 3 stops with coordinates to optimize your route for solar.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="p-4 border-b" style={{ borderColor: "#f0ece4" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="ri-route-line text-sm" style={{ color: "var(--color-warning)" }} />
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Route Optimizer</p>
          </div>
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
            {validStops.length} stops
          </span>
        </div>
        <p className="text-[11px] mt-1" style={{ color: "#9a9a8a" }}>
          Reorder stops or find alternatives to maximize your battery across the trip.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center border-b" style={{ borderColor: "#f0ece4" }}>
        <button
          onClick={() => { setActiveTab("optimize"); setShowResults(false); }}
          className="flex-1 py-2.5 text-[11px] font-bold cursor-pointer transition-all"
          style={{
            color: activeTab === "optimize" ? "var(--color-warning)" : "#9a9a8a",
            borderBottom: activeTab === "optimize" ? "2px solid var(--color-warning)" : "2px solid transparent",
          }}
        >
          <i className="ri-shuffle-line mr-1" />Reorder Stops
        </button>
        <button
          onClick={() => { setActiveTab("alternatives"); setShowResults(false); }}
          className="flex-1 py-2.5 text-[11px] font-bold cursor-pointer transition-all"
          style={{
            color: activeTab === "alternatives" ? "var(--color-warning)" : "#9a9a8a",
            borderBottom: activeTab === "alternatives" ? "2px solid var(--color-warning)" : "2px solid transparent",
          }}
        >
          <i className="ri-map-pin-add-line mr-1" />Better Campsites
        </button>
      </div>

      <div className="p-4">
        {activeTab === "optimize" ? (
          <div className="flex flex-col gap-3">
            {!showResults ? (
              <button
                onClick={runOptimization}
                disabled={calculating}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
                style={{ background: "var(--color-build, var(--color-warning))" }}
              >
                <i className={`ri-shuffle-line ${calculating ? "animate-spin" : ""}`} />
                {calculating ? "Testing permutations..." : "Optimize Route for Solar"}
              </button>
            ) : optimized ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}>
                  <div>
                    <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Route improved!</p>
                    <p className="text-[10px]" style={{ color: "#7a8a7c" }}>
                      Viability: {optimized.originalViability}% → {optimized.optimizedViability}% (+{optimized.improvementPct.toFixed(1)}%)
                    </p>
                  </div>
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                    <i className="ri-arrow-up-line text-lg" style={{ color: "var(--color-success)" }} />
                  </div>
                </div>

                {/* Swap details */}
                {optimized.swaps.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Changes</p>
                    {optimized.swaps.map((swap, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#f8f6f1" }}>
                        <i className="ri-arrow-left-right-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                        <span className="text-[11px]" style={{ color: "var(--color-ink)" }}>{swap.reason}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* New order preview */}
                <div className="flex flex-col gap-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>New Order</p>
                  {optimized.newOrder.map((s, i) => {
                    const originalIdx = validStops.findIndex((os) => os.id === s.id);
                    const moved = originalIdx !== i;
                    return (
                      <div key={s.id} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: moved ? "color-mix(in srgb, var(--color-warning) 6%, transparent)" : "#f8f6f1" }}>
                        <span className="text-[10px] font-bold w-5" style={{ color: moved ? "var(--color-warning)" : "#a0b0a4" }}>{i + 1}</span>
                        <span className="text-[11px] flex-1" style={{ color: "var(--color-ink)" }}>{s.name}</span>
                        <span className="text-[10px]" style={{ color: "#9a9a8a" }}>{s.avgSunHours.toFixed(1)}h sun</span>
                        {moved && <i className="ri-arrow-right-line text-[10px]" style={{ color: "var(--color-warning)" }} />}
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleApplyOptimization}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
                    style={{ background: "var(--color-success)" }}
                  >
                    <i className="ri-check-line" />Apply New Order
                  </button>
                  <button
                    onClick={() => setShowResults(false)}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                    style={{ background: "#f0ece4", color: "#7a8a7c" }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-4">
                <i className="ri-check-double-line text-2xl mb-2" style={{ color: "var(--color-success)" }} />
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Already optimal!</p>
                <p className="text-[11px] mt-1" style={{ color: "#9a9a8a" }}>No reordering improves your trip viability.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {!showResults ? (
              <button
                onClick={findAlternatives}
                disabled={calculating}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50"
                style={{ background: "var(--color-build, var(--color-warning))" }}
              >
                <i className={`ri-search-line ${calculating ? "animate-spin" : ""}`} />
                {calculating ? "Scanning nearby campsites..." : "Find Better Campsites Nearby"}
              </button>
            ) : alternatives.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>
                  {alternatives.length} alternative{alternatives.length !== 1 ? "s" : ""} found
                </p>
                {alternatives.map((alt) => (
                  <div key={alt.id} className="flex flex-col gap-2 p-3 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{alt.name}</p>
                        <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{alt.reason}</p>
                      </div>
                      <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                        <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>+{alt.impact.viabilityDelta}% viability</span>
                        <span className="text-[9px]" style={{ color: "#9a9a8a" }}>{alt.distanceKm}km off route</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                        {alt.avgSunHours.toFixed(1)}h sun
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                        {alt.solarScore} solar score
                      </span>
                    </div>
                  </div>
                ))}
                <button
                  onClick={() => setShowResults(false)}
                  className="text-[11px] font-semibold cursor-pointer py-1"
                  style={{ color: "var(--color-warning)" }}
                >
                  Search again
                </button>
              </div>
            ) : (
              <div className="text-center py-4">
                <i className="ri-map-pin-line text-2xl mb-2" style={{ color: "#c0c8c2" }} />
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No better alternatives found</p>
                <p className="text-[11px] mt-1" style={{ color: "#9a9a8a" }}>Your current stops have the best solar in the area.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}