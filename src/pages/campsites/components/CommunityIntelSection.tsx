import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface Report {
  id: string;
  user_id: string;
  yield_pct: number | null;
  signal_bars: number | null;
  signal_carrier: string | null;
  starlink_ok: boolean | null;
  road_condition: string | null;
  shade_level: string | null;
  notes: string | null;
  stayed_from: string | null;
  stayed_to: string | null;
  created_at: string;
  panel_watts: number | null;
  battery_ah: number | null;
}

interface CampsiteAgg {
  avg_yield_pct: number | null;
  avg_signal_bars: number | null;
  common_shade_level: string | null;
  starlink_success_rate: number | null;
  avg_road_condition: string | null;
  last_reported_at: string | null;
  report_count: number;
}

const SHADE_META: Record<string, { label: string; color: string; icon: string }> = {
  none:     { label: "No shade",     color: "var(--color-success)", icon: "ri-sun-line" },
  light:    { label: "Light shade",  color: "#eab308", icon: "ri-sun-cloudy-line" },
  moderate: { label: "Moderate",     color: "var(--color-warning)", icon: "ri-cloud-line" },
  heavy:    { label: "Heavy shade",  color: "#f43f5e", icon: "ri-heavy-showers-line" },
};

const ROAD_META: Record<string, { label: string; color: string }> = {
  paved:   { label: "Paved",   color: "var(--color-success)" },
  gravel:  { label: "Gravel",  color: "#eab308" },
  rough:   { label: "Rough",   color: "var(--color-warning)" },
  "4wd":   { label: "4WD only", color: "#f43f5e" },
};

function formatStayDate(d: string | null): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en", { month: "short", year: "numeric" });
}

function YieldBar({ pct }: { pct: number }) {
  const color = pct >= 80 ? "var(--color-success)" : pct >= 50 ? "var(--color-warning)" : "#f43f5e";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="text-[10px] font-bold w-8 text-right" style={{ color }}>{pct}%</span>
    </div>
  );
}

export default function CommunityIntelSection({ campsiteId, agg }: { campsiteId: string; agg: CampsiteAgg }) {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    supabase.from("campsite_reports")
      .select("id, user_id, yield_pct, signal_bars, signal_carrier, starlink_ok, road_condition, shade_level, notes, stayed_from, stayed_to, created_at, panel_watts, battery_ah")
      .eq("campsite_id", campsiteId)
      .order("created_at", { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (data) setReports(data as Report[]);
        setLoading(false);
      });
  }, [campsiteId]);

  const hasAgg = agg.avg_yield_pct != null || agg.avg_signal_bars != null || agg.starlink_success_rate != null;
  const shadeMeta = agg.common_shade_level ? SHADE_META[agg.common_shade_level] : null;
  const roadMeta = agg.avg_road_condition ? ROAD_META[agg.avg_road_condition] : null;

  return (
    <div className="rounded-2xl p-4 flex flex-col gap-3" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <i className="ri-group-line text-sm" style={{ color: "#7a8a7c" }} />
          <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Community Intel</p>
        </div>
        {agg.report_count > 0 && (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
            {agg.report_count} report{agg.report_count !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {!hasAgg && reports.length === 0 ? (
        <p className="text-[11px]" style={{ color: "#9a9a8a" }}>No community data yet. Be the first to report your stay and help fellow travellers.</p>
      ) : (
        <>
          {/* Aggregation row */}
          {hasAgg && (
            <div className="grid grid-cols-2 gap-2">
              {agg.avg_yield_pct != null && (
                <div className="flex flex-col gap-1 p-2.5 rounded-xl" style={{ background: "#f8f6f1" }}>
                  <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Avg Yield</span>
                  <YieldBar pct={agg.avg_yield_pct} />
                </div>
              )}
              {agg.avg_signal_bars != null && (
                <div className="flex flex-col gap-1 p-2.5 rounded-xl" style={{ background: "#f8f6f1" }}>
                  <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Signal</span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <i key={i} className={`${i < Math.round(agg.avg_signal_bars!) ? "ri-wifi-fill" : "ri-wifi-line"} text-[11px]`} style={{ color: i < Math.round(agg.avg_signal_bars!) ? "var(--color-success)" : "#e8e3da" }} />
                    ))}
                    <span className="text-[10px] font-bold ml-1" style={{ color: "var(--color-ink)" }}>{agg.avg_signal_bars.toFixed(1)}/5</span>
                  </div>
                </div>
              )}
              {shadeMeta && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "#f8f6f1" }}>
                  <i className={`${shadeMeta.icon} text-sm`} style={{ color: shadeMeta.color }} />
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-wider block" style={{ color: "#a0b0a4" }}>Shade</span>
                    <span className="text-[11px] font-semibold" style={{ color: shadeMeta.color }}>{shadeMeta.label}</span>
                  </div>
                </div>
              )}
              {agg.starlink_success_rate != null && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "#f8f6f1" }}>
                  <i className="ri-broadcast-line text-sm" style={{ color: agg.starlink_success_rate >= 80 ? "var(--color-success)" : agg.starlink_success_rate >= 50 ? "var(--color-warning)" : "#f43f5e" }} />
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-wider block" style={{ color: "#a0b0a4" }}>Starlink</span>
                    <span className="text-[11px] font-semibold" style={{ color: agg.starlink_success_rate >= 80 ? "var(--color-success)" : agg.starlink_success_rate >= 50 ? "var(--color-warning)" : "#f43f5e" }}>
                      {agg.starlink_success_rate}% success
                    </span>
                  </div>
                </div>
              )}
              {roadMeta && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "#f8f6f1" }}>
                  <i className="ri-road-map-line text-sm" style={{ color: roadMeta.color }} />
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-wider block" style={{ color: "#a0b0a4" }}>Road</span>
                    <span className="text-[11px] font-semibold" style={{ color: roadMeta.color }}>{roadMeta.label}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recent reports */}
          {reports.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Recent Reports</p>
              {(expanded ? reports : reports.slice(0, 3)).map((r) => (
                <div key={r.id} className="flex flex-col gap-1.5 p-3 rounded-xl" style={{ background: "#f8f6f1" }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 flex items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ background: "#a0b0a4" }}>
                        {r.user_id?.slice(0, 2).toUpperCase() ?? "?"}
                      </div>
                      <span className="text-[10px] font-semibold" style={{ color: "#7a8a7c" }}>
                        {formatStayDate(r.stayed_from)}{r.stayed_to ? ` – ${formatStayDate(r.stayed_to)}` : ""}
                      </span>
                    </div>
                    {r.yield_pct != null && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${r.yield_pct >= 80 ? "var(--color-success)" : r.yield_pct >= 50 ? "var(--color-warning)" : "#f43f5e"}15`, color: r.yield_pct >= 80 ? "var(--color-success)" : r.yield_pct >= 50 ? "var(--color-warning)" : "#f43f5e" }}>
                        {r.yield_pct}% yield
                      </span>
                    )}
                  </div>
                  {r.notes && <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{r.notes}</p>}
                  <div className="flex items-center gap-3 flex-wrap">
                    {r.signal_bars != null && (
                      <div className="flex items-center gap-1">
                        <i className="ri-signal-wifi-line text-[9px]" style={{ color: "#a0b0a4" }} />
                        <span className="text-[9px]" style={{ color: "#9a9a8a" }}>{r.signal_bars}/5 bars</span>
                      </div>
                    )}
                    {r.starlink_ok != null && (
                      <div className="flex items-center gap-1">
                        <i className={`ri-broadcast-line text-[9px] ${r.starlink_ok ? "text-[var(--color-success)]" : "text-[var(--color-danger)]"}`} />
                        <span className="text-[9px]" style={{ color: r.starlink_ok ? "var(--color-success)" : "#f43f5e" }}>{r.starlink_ok ? "Starlink OK" : "No Starlink"}</span>
                      </div>
                    )}
                    {r.road_condition && (
                      <div className="flex items-center gap-1">
                        <i className="ri-road-map-line text-[9px]" style={{ color: "#a0b0a4" }} />
                        <span className="text-[9px] capitalize" style={{ color: "#9a9a8a" }}>{r.road_condition}</span>
                      </div>
                    )}
                    {r.shade_level && (
                      <div className="flex items-center gap-1">
                        <i className="ri-sun-cloudy-line text-[9px]" style={{ color: "#a0b0a4" }} />
                        <span className="text-[9px] capitalize" style={{ color: "#9a9a8a" }}>{r.shade_level} shade</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {reports.length > 3 && (
                <button
                  onClick={() => setExpanded(!expanded)}
                  className="text-[11px] font-semibold cursor-pointer py-1"
                  style={{ color: "var(--color-warning)" }}
                >
                  {expanded ? "Show less" : `Show ${reports.length - 3} more`}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
