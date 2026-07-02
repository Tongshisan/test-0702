/**
 * SignalMapPage — Cell signal coverage heatmap for campsites
 * Shows which campsites have good signal, Starlink support, and dead zones.
 */

import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";

interface Campsite {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: string;
  avg_signal_bars: number | null;
  starlink_success_rate: number | null;
  common_shade_level: string | null;
  is_free: boolean;
  solar_score: number | null;
  photo_url: string | null;
}

const SIGNAL_COLORS = {
  excellent: "var(--color-success)", // 4+ bars
  good: "#38bdf8",      // 3 bars
  fair: "#eab308",      // 2 bars
  poor: "var(--color-warning)",      // 1 bar
  dead: "#f43f5e",      // 0 bars
  unknown: "#94a3b8",
};

function signalColor(bars: number | null): string {
  if (bars == null) return SIGNAL_COLORS.unknown;
  if (bars >= 4) return SIGNAL_COLORS.excellent;
  if (bars >= 3) return SIGNAL_COLORS.good;
  if (bars >= 2) return SIGNAL_COLORS.fair;
  if (bars >= 1) return SIGNAL_COLORS.poor;
  return SIGNAL_COLORS.dead;
}

function signalLabel(bars: number | null): string {
  if (bars == null) return "Unknown";
  if (bars >= 4) return "Excellent";
  if (bars >= 3) return "Good";
  if (bars >= 2) return "Fair";
  if (bars >= 1) return "Poor";
  return "Dead Zone";
}

export default function SignalMapPage() {
  const [campsites, setCampsites] = useState<Campsite[]>([]);
  const [loading, setLoading] = useState(true);
  const [signalFilter, setSignalFilter] = useState<"all" | "excellent" | "good" | "fair" | "poor" | "dead">("all");
  const [starlinkOnly, setStarlinkOnly] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  const fetchCampsites = useCallback(async () => {
    setLoading(true);
    const { count } = await supabase.from("campsites").select("*", { count: "exact", head: true });
    setTotalCount(count ?? 0);

    let query = supabase.from("campsites").select("id, name, lat, lng, type, avg_signal_bars, starlink_success_rate, common_shade_level, is_free, solar_score, photo_url").limit(500);
    if (starlinkOnly) query = query.gte("starlink_success_rate", 70);
    if (freeOnly) query = query.eq("is_free", true);

    const { data, error } = await query;
    if (!error && data) {
      setCampsites(data as Campsite[]);
    }
    setLoading(false);
  }, [starlinkOnly, freeOnly]);

  useEffect(() => { fetchCampsites(); }, [fetchCampsites]);

  const filtered = campsites.filter((c) => {
    if (signalFilter === "all") return true;
    const bars = c.avg_signal_bars ?? 0;
    switch (signalFilter) {
      case "excellent": return bars >= 4;
      case "good": return bars >= 3;
      case "fair": return bars >= 2;
      case "poor": return bars >= 1;
      case "dead": return bars === 0;
    }
    return true;
  });

  const counts = {
    excellent: campsites.filter((c) => (c.avg_signal_bars ?? 0) >= 4).length,
    good: campsites.filter((c) => (c.avg_signal_bars ?? 0) === 3).length,
    fair: campsites.filter((c) => (c.avg_signal_bars ?? 0) === 2).length,
    poor: campsites.filter((c) => (c.avg_signal_bars ?? 0) === 1).length,
    dead: campsites.filter((c) => c.avg_signal_bars === 0).length,
    unknown: campsites.filter((c) => c.avg_signal_bars == null).length,
    starlink: campsites.filter((c) => (c.starlink_success_rate ?? 0) >= 70).length,
  };

  // Build Google Maps embed with signal markers
  const mapCenter = { lat: -25.27, lng: 133.77 };
  const buildMapSrc = () => {
    const markers = filtered.slice(0, 50).map((c) => {
      const color = signalColor(c.avg_signal_bars).replace("#", "0x");
      return `&markers=color:${color}%7C${c.lat},${c.lng}`;
    }).join("");
    return `https://maps.google.com/maps?q=${mapCenter.lat},${mapCenter.lng}&z=4&output=embed${markers}`;
  };

  return (
    <PageShell
      seoTitle="Signal Map — Cell Coverage & Starlink for Campsites"
      seoDescription="Find campsites with reliable cell signal and Starlink support. Filter by signal strength, coverage type, and cost."
      seoKeywords="cell signal map, campsite signal, Starlink camping, off-grid connectivity"
      canonical="/signal-map"
      showFooter={false}
      contentPadding=""
      padding=""
    >

      <div className="flex-1 flex flex-col lg:flex-row pt-[72px]" style={{ height: "calc(100vh - 72px)" }}>
        {/* Sidebar */}
        <div className="lg:w-80 flex-shrink-0 flex flex-col border-r overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
          <div className="p-4 border-b" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(14,165,233,0.1)" }}>
                <i className="ri-signal-wifi-line text-sm" style={{ color: "#0ea5e9" }} />
              </div>
              <div>
                <h1 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Signal Map</h1>
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{totalCount} campsites · Signal data</p>
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-col gap-2">
              <select
                value={signalFilter}
                onChange={(e) => setSignalFilter(e.target.value as typeof signalFilter)}
                className="px-3 py-2 rounded-xl text-xs border outline-none cursor-pointer"
                style={{ background: "#f8f6f1", borderColor: "#e8e3da", color: "#1c2b1e" }}
              >
                <option value="all">All signal levels</option>
                <option value="excellent">Excellent (4+ bars)</option>
                <option value="good">Good (3 bars)</option>
                <option value="fair">Fair (2 bars)</option>
                <option value="poor">Poor (1 bar)</option>
                <option value="dead">Dead zone (0 bars)</option>
              </select>

              <div className="flex gap-2">
                <button
                  onClick={() => setStarlinkOnly(!starlinkOnly)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                  style={starlinkOnly
                    ? { background: "#0ea5e9", color: "#fff" }
                    : { background: "#f5f2ec", color: "#7a8a7c", border: "1px solid #e8e3da" }
                  }
                >
                  <i className="ri-radar-line text-[9px]" />Starlink
                </button>
                <button
                  onClick={() => setFreeOnly(!freeOnly)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                  style={freeOnly
                    ? { background: "var(--color-success)", color: "#fff" }
                    : { background: "#f5f2ec", color: "#7a8a7c", border: "1px solid #e8e3da" }
                  }
                >
                  <i className="ri-price-tag-3-line text-[9px]" />Free
                </button>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="p-3 border-b" style={{ borderColor: "#f0ece4" }}>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: "Excellent", count: counts.excellent, color: SIGNAL_COLORS.excellent },
                { label: "Good", count: counts.good, color: SIGNAL_COLORS.good },
                { label: "Fair", count: counts.fair, color: SIGNAL_COLORS.fair },
                { label: "Poor", count: counts.poor, color: SIGNAL_COLORS.poor },
                { label: "Dead Zone", count: counts.dead, color: SIGNAL_COLORS.dead },
                { label: "Starlink", count: counts.starlink, color: "#0ea5e9" },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#f8f6f1" }}>
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: s.color }} />
                  <div>
                    <p className="text-[9px] font-bold" style={{ color: "#a0b0a4" }}>{s.label}</p>
                    <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{s.count}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-1.5">
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: "#f5f2ec" }} />
              ))
            ) : filtered.length === 0 ? (
              <div className="text-center py-8">
                <i className="ri-signal-wifi-line text-2xl mb-2 block" style={{ color: "#c0c8c2" }} />
                <p className="text-xs" style={{ color: "#9a9a8a" }}>No campsites match your filters</p>
              </div>
            ) : (
              filtered.slice(0, 50).map((c) => {
                const color = signalColor(c.avg_signal_bars);
                const label = signalLabel(c.avg_signal_bars);
                return (
                  <Link
                    key={c.id}
                    to={`/campsites?highlight=${c.id}`}
                    className="flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all"
                    style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
                  >
                    <div
                      className="w-7 h-7 flex items-center justify-center rounded-full text-[9px] font-black text-white flex-shrink-0"
                      style={{ background: color }}
                    >
                      {c.avg_signal_bars ?? "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{c.name}</p>
                      <p className="text-[10px] truncate" style={{ color: "#9a9a8a" }}>
                        {label} signal
                        {c.starlink_success_rate != null && c.starlink_success_rate >= 70 && " · Starlink OK"}
                      </p>
                    </div>
                    {c.is_free && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>Free</span>
                    )}
                  </Link>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-3 border-t" style={{ borderColor: "#f0ece4" }}>
            <Link
              to="/campsites"
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-warning)", color: "#fff" }}
            >
              <i className="ri-list-check text-xs" />Full Campsite List
            </Link>
          </div>
        </div>

        {/* Map */}
        <div className="flex-1 relative">
          <iframe
            title="Signal coverage map"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            src={buildMapSrc()}
            allowFullScreen
            loading="lazy"
          />

          {/* Legend */}
          <div className="absolute bottom-4 left-4 flex flex-col gap-1.5 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.95)", border: "1px solid #e8e3da", backdropFilter: "blur(8px)" }}>
            <p className="text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "#a0b0a4" }}>Signal Strength</p>
            {[
              { color: SIGNAL_COLORS.excellent, label: "Excellent (4+ bars)" },
              { color: SIGNAL_COLORS.good, label: "Good (3 bars)" },
              { color: SIGNAL_COLORS.fair, label: "Fair (2 bars)" },
              { color: SIGNAL_COLORS.poor, label: "Poor (1 bar)" },
              { color: SIGNAL_COLORS.dead, label: "Dead zone" },
            ].map((l) => (
              <div key={l.label} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ background: l.color }} />
                <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{l.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  );
}