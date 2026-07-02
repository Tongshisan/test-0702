import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem } from "@/lib/systemData";

interface Report {
  id: string;
  user_id: string;
  yield_pct: number | null;
  signal_bars: number | null;
  starlink_ok: boolean | null;
  road_condition: string | null;
  shade_level: string | null;
  notes: string | null;
  stayed_from: string | null;
  stayed_to: string | null;
  created_at: string;
  panel_watts: number | null;
  battery_ah: number | null;
  system_id: string | null;
}

interface SmartReportCardProps {
  campsiteId: string;
  campsiteName: string;
}

function getVerificationTier(reportCount: number, hasPhotos: boolean): { label: string; color: string; icon: string } {
  if (reportCount >= 10 && hasPhotos) return { label: "Gold", color: "#eab308", icon: "ri-vip-crown-line" };
  if (reportCount >= 5) return { label: "Silver", color: "#94a3b8", icon: "ri-medal-line" };
  if (reportCount >= 1) return { label: "Bronze", color: "#b45309", icon: "ri-award-line" };
  return { label: "New", color: "#c0c8c2", icon: "ri-time-line" };
}

function isOutdated(createdAt: string): boolean {
  const twoYearsAgo = new Date();
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
  return new Date(createdAt) < twoYearsAgo;
}

function formatTimeAgo(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const days = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (days < 1) return "Today";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

function systemMatchScore(viewerSystem: OffGridSystem | null, reportPanelWatts: number | null, reportBatteryAh: number | null): number {
  if (!viewerSystem) return 0;
  let score = 0;
  const viewerPanels = viewerSystem.existingComponents.panels?.watts ?? 0;
  const viewerBattery = viewerSystem.existingComponents.battery?.ah ?? 0;

  // Panel wattage match (within 50W)
  if (reportPanelWatts != null && Math.abs(reportPanelWatts - viewerPanels) <= 50) score += 3;
  else if (reportPanelWatts != null && Math.abs(reportPanelWatts - viewerPanels) <= 100) score += 1;

  // Battery capacity match (within 50Ah)
  if (reportBatteryAh != null && Math.abs(reportBatteryAh - viewerBattery) <= 50) score += 2;
  else if (reportBatteryAh != null && Math.abs(reportBatteryAh - viewerBattery) <= 100) score += 1;

  return score;
}

export default function SmartReportCard({ campsiteId, campsiteName }: SmartReportCardProps) {
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [viewerSystem, setViewerSystem] = useState<OffGridSystem | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportCount, setReportCount] = useState(0);

  useEffect(() => {
    // Load viewer's system
    loadAllSystemsAsync().then((systems) => {
      const activeId = getActiveSystemId();
      setViewerSystem(systems.find((s) => s.id === activeId) ?? systems[0] ?? null);
    });

    // Load reports
    supabase.from("campsite_reports")
      .select("id, user_id, yield_pct, signal_bars, starlink_ok, road_condition, shade_level, notes, stayed_from, stayed_to, created_at, panel_watts, battery_ah, system_id")
      .eq("campsite_id", campsiteId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) {
          setReports(data as Report[]);
          setReportCount(data.length);
        }
        setLoading(false);
      });
  }, [campsiteId]);

  if (loading) {
    return (
      <div className="rounded-2xl p-4 animate-pulse" style={{ background: "#f0ece4" }}>
        <div className="h-4 w-32 rounded" style={{ background: "#e8e3da" }} />
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="rounded-2xl p-4 border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
        <div className="flex items-center gap-2 mb-2">
          <i className="ri-group-line text-sm" style={{ color: "#a0b0a4" }} />
          <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Community Reports</p>
        </div>
        <p className="text-[11px]" style={{ color: "#9a9a8a" }}>No reports yet. Be the first to share your experience at {campsiteName}.</p>
      </div>
    );
  }

  // Find the most relevant report for this viewer
  const scoredReports = reports.map((r) => ({
    ...r,
    matchScore: systemMatchScore(viewerSystem, r.panel_watts, r.battery_ah),
  }));

  // Sort: system match first, then recency, then yield quality
  scoredReports.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const topReport = scoredReports[0];
  const isTopMatch = topReport.matchScore > 0;
  const tier = getVerificationTier(reportCount, false);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
        <div className="flex items-center gap-2">
          <i className="ri-group-line text-sm" style={{ color: "#7a8a7c" }} />
          <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Community Reports</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${tier.color}15`, color: tier.color }}>
            <i className={`${tier.icon} mr-1`} />{tier.label}
          </span>
          <span className="text-[9px] font-semibold" style={{ color: "#9a9a8a" }}>{reportCount} report{reportCount !== 1 ? "s" : ""}</span>
        </div>
      </div>

      {/* Smart match banner */}
      {isTopMatch && viewerSystem && (
        <div className="px-4 py-2.5 flex items-center gap-2" style={{ background: "rgba(34,197,94,0.04)", borderBottom: "1px solid rgba(34,197,94,0.1)" }}>
          <i className="ri-check-double-line text-xs" style={{ color: "var(--color-success)" }} />
          <p className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>
            Someone with a similar system to yours reported from here
          </p>
        </div>
      )}

      {/* Top report */}
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 text-sm font-black"
            style={{
              background: topReport.yield_pct && topReport.yield_pct >= 80
                ? "rgba(34,197,94,0.12)"
                : topReport.yield_pct && topReport.yield_pct >= 50
                  ? "rgba(249,115,22,0.12)"
                  : "rgba(244,63,94,0.12)",
            }}
          >
            <span style={{
              color: topReport.yield_pct && topReport.yield_pct >= 80
                ? "var(--color-success)"
                : topReport.yield_pct && topReport.yield_pct >= 50
                  ? "var(--color-warning)"
                  : "#f43f5e",
            }}>
              {topReport.yield_pct ?? "?"}%
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                {topReport.yield_pct != null
                  ? topReport.yield_pct >= 80
                    ? "Excellent yield"
                    : topReport.yield_pct >= 50
                      ? "Good yield"
                      : "Poor yield"
                  : "No yield data"}
              </span>
              {isTopMatch && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.12)", color: "var(--color-success)" }}>
                  <i className="ri-links-line mr-0.5" />Similar build
                </span>
              )}
            </div>
            <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>
              {formatTimeAgo(topReport.created_at)}
              {topReport.panel_watts && ` · ${topReport.panel_watts}W panels`}
              {topReport.battery_ah && ` · ${topReport.battery_ah}Ah battery`}
            </p>
            {topReport.notes && (
              <p className="text-[11px] mt-2 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                "{topReport.notes}"
              </p>
            )}
          </div>
        </div>

        {/* Quick stats row */}
        <div className="flex items-center gap-3 mt-3 flex-wrap">
          {topReport.signal_bars != null && (
            <div className="flex items-center gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <i key={i} className={`${i < topReport.signal_bars! ? "ri-wifi-fill" : "ri-wifi-line"} text-[9px]`} style={{ color: i < topReport.signal_bars! ? "var(--color-success)" : "#e8e3da" }} />
              ))}
            </div>
          )}
          {topReport.starlink_ok != null && (
            <span className="text-[9px] font-semibold" style={{ color: topReport.starlink_ok ? "var(--color-success)" : "#f43f5e" }}>
              <i className={`${topReport.starlink_ok ? "ri-check-line" : "ri-close-line"} mr-0.5`} />
              Starlink {topReport.starlink_ok ? "works" : "no good"}
            </span>
          )}
          {topReport.road_condition && (
            <span className="text-[9px] capitalize" style={{ color: "#9a9a8a" }}>
              <i className="ri-road-map-line mr-0.5" />{topReport.road_condition}
            </span>
          )}
          {topReport.shade_level && (
            <span className="text-[9px] capitalize" style={{ color: "#9a9a8a" }}>
              <i className="ri-sun-cloudy-line mr-0.5" />{topReport.shade_level} shade
            </span>
          )}
        </div>
      </div>

      {/* Outdated warning */}
      {isOutdated(topReport.created_at) && (
        <div className="px-4 py-2.5 flex items-center gap-2" style={{ background: "rgba(234,179,8,0.04)", borderTop: "1px solid rgba(234,179,8,0.1)" }}>
          <i className="ri-time-line text-xs" style={{ color: "#eab308" }} />
          <p className="text-[10px]" style={{ color: "#eab308" }}>
            Last report is {formatTimeAgo(topReport.created_at)} — conditions may have changed
          </p>
        </div>
      )}

      {/* More reports */}
      {scoredReports.length > 1 && (
        <div className="px-4 pb-4">
          <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "#a0b0a4" }}>
            {scoredReports.length - 1} more report{scoredReports.length - 1 !== 1 ? "s" : ""}
          </p>
          <div className="flex flex-col gap-1.5">
            {scoredReports.slice(1, 4).map((r) => (
              <div key={r.id} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#f8f6f1" }}>
                <span className="text-[10px] font-bold w-8 text-right" style={{
                  color: r.yield_pct && r.yield_pct >= 80 ? "var(--color-success)" : r.yield_pct && r.yield_pct >= 50 ? "var(--color-warning)" : "#f43f5e",
                }}>
                  {r.yield_pct ?? "?"}%
                </span>
                <span className="text-[10px] flex-1 truncate" style={{ color: "#7a8a7c" }}>
                  {formatTimeAgo(r.created_at)}
                  {r.panel_watts && ` · ${r.panel_watts}W`}
                  {r.matchScore > 0 && (
                    <span className="ml-1" style={{ color: "var(--color-success)" }}>(similar build)</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}