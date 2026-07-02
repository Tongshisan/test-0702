/**
 * Hub Health Scorecard — Platform-wide health dashboard
 * Refactored: extracted HubCard, HubScoreRing, AdoptionIntelligence into sub-components.
 * Removed redundant local floating Watt button (global FloatingWattButton handles it).
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { WattExecutionStackProvider } from "@/contexts/WattExecutionStackContext";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import WattHealthAdvisor from "@/components/feature/WattHealthAdvisor";
import WattHealthChat from "@/components/feature/WattHealthChat";
import HubCard from "./components/HubCard";
import HubScoreRing, { scoreColor } from "./components/HubScoreRing";
import AdoptionIntelligence from "./components/AdoptionIntelligence";
import InteractiveHealthGrid from "./components/InteractiveHealthGrid";
import PerformanceTab from "./components/PerformanceTab";
// PRIORITY_COLORS kept for potential future use in page-level components
import {
  getRankedHubs,
  getPlatformHealth,
  getDimensionAverages,
  getQuickWins,
} from "@/lib/hubHealthData";
import { useHubAdoption } from "@/hooks/useHubAdoption";

// ── Color tokens ─────────────────────────────────────────────────────────────
const BG     = "#f8f6f1";
const CARD   = "#ffffff";
const TEXT   = "#1c2b1e";
const MUTED  = "#6b7c6e";
const FAINT  = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

// ── Mini Sparkline ────────────────────────────────────────────────────────────
function MiniSparkline({ data, color, height = 28 }: { data: number[]; color: string; height?: number }) {
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const w = 80;
  const points = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - ((v - min) / range) * height}`).join(" ");
  return (
    <svg width={w} height={height} className="flex-shrink-0">
      <polyline fill="none" stroke={color} strokeWidth="1.5" points={points} strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
    </svg>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function HubHealthPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    if (!user || profile?.role !== "admin") {
      navigate("/", { replace: true });
    }
  }, [authLoading, user, profile, navigate]);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<"score" | "priority" | "trend">("priority");
  const [showWattPanel, setShowWattPanel] = useState(false);
  const [wattPrefill, setWattPrefill] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"health" | "performance">("health");
  const autoRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const platform  = getPlatformHealth();
  const ranked    = getRankedHubs();
  const dimAvgs   = getDimensionAverages();
  const quickWins = getQuickWins();
  const adoption  = useHubAdoption();

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => { setLastRefresh(new Date()); setRefreshing(false); }, 600);
  }, []);

  useEffect(() => {
    autoRef.current = setInterval(() => setLastRefresh(new Date()), 300_000);
    return () => { if (autoRef.current) clearInterval(autoRef.current); };
  }, []);

  const sortedHubs = [...ranked].sort((a, b) => {
    if (sortBy === "score") return b.overallScore - a.overallScore;
    if (sortBy === "trend") return (b.overallScore - b.previousScore) - (a.overallScore - a.previousScore);
    return 0;
  });

  const platformTrend = platform.overall - platform.previous;

  const handleWattCommand = useCallback((command: string) => {
    setWattPrefill(command);
    setShowWattPanel(true);
  }, []);

  return (
    <WattExecutionStackProvider>
      <PageShell seoTitle="Hub Health Scorecard | DIY Off-Grid Advisor" seoDescription="Platform-wide health dashboard.">

        {/* Watt Health Chat Panel */}
        {showWattPanel && (
          <WattHealthChat
            prefillMessage={wattPrefill}
            onClose={() => setShowWattPanel(false)}
          />
        )}

        <div>
          {/* Header */}
          <div style={{ borderBottom: `1px solid ${BORDER}`, background: `linear-gradient(to bottom, ${CARD}, ${BG})` }}>
            <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: `${ACCENT}15`, border: `1px solid ${ACCENT}25` }}>
                      <i className="ri-pulse-line text-sm" style={{ color: ACCENT }} />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: `${ACCENT}90` }}>Platform Intelligence</span>
                  </div>
                  <h1 className="text-2xl font-black mb-1">Hub Health Scorecard</h1>
                  <p className="text-sm" style={{ color: MUTED }}>
                    {platform.hubCount} hubs assessed across 6 dimensions · {platform.totalFeaturesShipped} of {platform.totalFeaturesPlanned} features shipped
                  </p>
                </div>
                <div className="flex flex-col items-end gap-3">
                  {/* View toggle */}
                  <div className="flex items-center gap-1 p-1 rounded-full" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                    {(["health", "performance"] as const).map((v) => (
                      <button
                        key={v}
                        onClick={() => setActiveView(v)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                        style={activeView === v ? { background: ACCENT, color: "#fff" } : { color: MUTED, background: "transparent" }}
                      >
                        <i className={`${v === "health" ? "ri-pulse-line" : "ri-speed-line"} text-[10px]`} />
                        {v === "health" ? "Hub Health" : "Performance"}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px]" style={{ color: FAINT }}>
                      Updated {lastRefresh.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <button
                      onClick={handleRefresh}
                      disabled={refreshing}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer disabled:opacity-50"
                      style={{ border: `1px solid ${BORDER}`, color: MUTED, background: CARD }}
                    >
                      <i className={`ri-refresh-line text-[10px] ${refreshing ? "animate-spin" : ""}`} />
                      Refresh
                    </button>
                    <button
                      onClick={() => { setWattPrefill(null); setShowWattPanel(true); }}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      style={{ border: `1px solid ${ACCENT}30`, color: ACCENT, background: `${ACCENT}08` }}
                    >
                      <i className="ri-robot-line text-xs" />Ask Watt
                    </button>
                    <button
                      onClick={() => navigate("/admin")}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      style={{ border: `1px solid ${BORDER}`, color: MUTED, background: CARD }}
                    >
                      <i className="ri-shield-user-line text-xs" />Admin Hub
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">

            {/* ── Performance View ── */}
            {activeView === "performance" && <PerformanceTab />}

            {/* ── Health View ── */}
            {activeView === "health" && (
              <>
                {/* ── Interactive Health Grid (top — click to open, multi-select, send to Watt) ── */}
                <InteractiveHealthGrid
                  dimAvgs={dimAvgs}
                  topGainers={platform.topGainers}
                  biggestGaps={platform.biggestGaps}
                  quickWins={quickWins}
                  onSendToWatt={handleWattCommand}
                />

                {/* ── Watt Platform Advisor ── */}
                <WattHealthAdvisor onAskWatt={handleWattCommand} />

                {/* ── Platform Overview ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="md:col-span-2 rounded-xl border p-5 flex items-center gap-5" style={{ background: CARD, borderColor: BORDER }}>
                    <HubScoreRing score={platform.overall} size={96} stroke={8} />
                    <div className="flex-1">
                      <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: FAINT }}>Platform Health</p>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-2xl font-black" style={{ color: scoreColor(platform.overall) }}>{platform.overall}</span>
                        <span className="text-sm font-bold" style={{ color: scoreColor(platform.overall) }}>/ 100</span>
                        {platformTrend !== 0 && (
                          <span className="text-xs font-bold px-1.5 py-0.5 rounded-full" style={{ background: platformTrend > 0 ? "#dcfce7" : "#fee2e2", color: platformTrend > 0 ? "#16a34a" : "#dc2626" }}>
                            {platformTrend > 0 ? "+" : ""}{platformTrend} since last
                          </span>
                        )}
                      </div>
                      <p className="text-xs" style={{ color: MUTED }}>
                        {platform.criticalCount} critical · {platform.highCount} high priority hubs need attention
                      </p>
                    </div>
                  </div>

                  {[
                    { label: "Feature Coverage", value: platform.avgFeatureCoverage,  icon: "ri-list-check-2" },
                    { label: "Data Integration", value: platform.avgDataIntegration,  icon: "ri-database-2-line" },
                    { label: "UX Polish",         value: platform.avgUxPolish,         icon: "ri-brush-line" },
                    { label: "Mobile Ready",      value: platform.avgMobileReadiness,  icon: "ri-smartphone-line" },
                  ].map((m) => (
                    <div key={m.label} className="rounded-xl border p-4 flex flex-col" style={{ background: CARD, borderColor: BORDER }}>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `${scoreColor(m.value)}12` }}>
                          <i className={`${m.icon} text-xs`} style={{ color: scoreColor(m.value) }} />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: FAINT }}>{m.label}</span>
                      </div>
                      <div className="flex items-end gap-2 mt-auto">
                        <span className="text-xl font-black" style={{ color: scoreColor(m.value) }}>{m.value}</span>
                        <MiniSparkline data={[m.value - 8, m.value - 4, m.value - 2, m.value]} color={scoreColor(m.value)} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Dimension averages, top gainers, biggest gaps, quick wins now live in InteractiveHealthGrid above */}

                {/* ── User Adoption Intelligence ── */}
                <AdoptionIntelligence adoption={adoption} />



                {/* ── Hub Rankings ── */}
                <div className="rounded-xl border p-5" style={{ background: CARD, borderColor: BORDER }}>
                  <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                    <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: FAINT }}>Hub Rankings</p>
                    <div className="flex items-center gap-1 p-1 rounded-full" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                      {(["priority", "score", "trend"] as const).map((s) => (
                        <button
                          key={s}
                          onClick={() => setSortBy(s)}
                          className="px-3 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                          style={sortBy === s ? { background: ACCENT, color: "#fff" } : { color: MUTED, background: "transparent" }}
                        >
                          {s === "priority" ? "By Priority" : s === "score" ? "By Score" : "By Trend"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-3">
                    {sortedHubs.map((hub, i) => (
                      <HubCard key={hub.id} hub={hub} index={i} />
                    ))}
                  </div>
                </div>

                {/* ── Footer note ── */}
                <div className="text-center py-4">
                  <p className="text-[10px]" style={{ color: FAINT }}>
                    Scores are computed from static assessment data. Wire real analytics (PostHog/Amplitude) to replace mock usage data.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </PageShell>
    </WattExecutionStackProvider>
  );
}
