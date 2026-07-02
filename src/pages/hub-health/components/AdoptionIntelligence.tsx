import { useState } from "react";
import type { AdoptionData } from "@/hooks/useHubAdoption";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

const SEVERITY_STYLES: Record<string, { bg: string; text: string; border: string; icon: string }> = {
  critical: { bg: "#fef2f2", text: "#dc2626", border: "#fecaca", icon: "ri-error-warning-line" },
  warning:  { bg: "#fff7ed", text: "#c2410c", border: "#fed7aa", icon: "ri-alert-line" },
  info:     { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe", icon: "ri-information-line" },
  positive: { bg: "#f0fdf4", text: "#15803d", border: "#bbf7d0", icon: "ri-checkbox-circle-line" },
};

type TabId = "insights" | "funnel" | "region" | "knowledge" | "signals";

interface Props {
  adoption: AdoptionData;
}

export default function AdoptionIntelligence({ adoption }: Props) {
  const [activeTab, setActiveTab] = useState<TabId>("insights");

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: CARD, borderColor: BORDER }}>
      {/* Header */}
      <div className="px-5 py-4 flex items-center justify-between flex-wrap gap-3" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
            <i className="ri-user-heart-line text-sm" style={{ color: ACCENT }} />
          </div>
          <div>
            <p className="text-sm font-black" style={{ color: TEXT }}>User Adoption Intelligence</p>
            <p className="text-[10px]" style={{ color: FAINT }}>Real data from Supabase · refreshes every 5 min</p>
          </div>
        </div>
        {!adoption.loading && (
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { label: "Total Users",   value: adoption.totalUsers,                                          icon: "ri-user-line",     color: ACCENT },
              { label: "New (7d)",      value: adoption.newUsers7d,                                          icon: "ri-user-add-line", color: "#ca8a04" },
              { label: "With Systems",  value: `${adoption.usersWithSystems} (${adoption.systemAdoptionRate}%)`, icon: "ri-truck-line",    color: "#7c3aed" },
              { label: "Total Systems", value: adoption.totalSystems,                                        icon: "ri-tools-line",    color: "#0891b2" },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                <i className={`${s.icon} text-[10px]`} style={{ color: s.color }} />
                <span className="text-[10px] font-bold" style={{ color: TEXT }}>{s.value}</span>
                <span className="text-[9px]" style={{ color: FAINT }}>{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-0 px-5 overflow-x-auto" style={{ borderBottom: `1px solid ${BORDER}` }}>
        {([
          { id: "insights",  label: "Correlation Insights", icon: "ri-brain-line" },
          { id: "funnel",    label: "Signup Funnel",        icon: "ri-filter-line" },
          { id: "region",    label: "Region Breakdown",     icon: "ri-map-pin-line" },
          { id: "knowledge", label: "Knowledge Levels",     icon: "ri-graduation-cap-line" },
          { id: "signals",   label: "Hub Activity Signals", icon: "ri-pulse-line" },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className="flex items-center gap-1.5 px-4 py-3 text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
            style={{
              color: activeTab === t.id ? ACCENT : FAINT,
              borderBottom: activeTab === t.id ? `2px solid ${ACCENT}` : "2px solid transparent",
            }}
          >
            <i className={`${t.icon} text-xs`} />
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-5">
        {adoption.loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${ACCENT}30`, borderTopColor: ACCENT }} />
              <p className="text-xs" style={{ color: FAINT }}>Loading real adoption data...</p>
            </div>
          </div>
        ) : (
          <>
            {activeTab === "insights" && (
              <div className="flex flex-col gap-3">
                {adoption.correlationInsights.length === 0 ? (
                  <p className="text-sm text-center py-8" style={{ color: FAINT }}>No insights generated yet — more user data needed</p>
                ) : adoption.correlationInsights.map((insight) => {
                  const s = SEVERITY_STYLES[insight.severity];
                  return (
                    <div key={insight.id} className="rounded-xl p-4" style={{ background: s.bg, border: `1px solid ${s.border}` }}>
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${s.text}15` }}>
                          <i className={`${s.icon} text-sm`} style={{ color: s.text }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <p className="text-sm font-bold" style={{ color: TEXT }}>{insight.title}</p>
                            {insight.metric && (
                              <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: `${s.text}15`, color: s.text }}>{insight.metric}</span>
                            )}
                          </div>
                          <p className="text-xs leading-relaxed mb-2" style={{ color: MUTED }}>{insight.description}</p>
                          <div className="flex items-start gap-1.5">
                            <i className="ri-arrow-right-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: s.text }} />
                            <p className="text-xs font-semibold" style={{ color: s.text }}>{insight.action}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === "funnel" && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {adoption.stageProxies.map((s, i) => (
                    <div key={s.stage} className="flex flex-col gap-2 p-3 rounded-xl" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: FAINT }}>{i + 1}</span>
                        <span className="text-xs font-black" style={{ color: s.color }}>{s.pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
                        <div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: s.color }} />
                      </div>
                      <p className="text-xs font-bold" style={{ color: TEXT }}>{s.count.toLocaleString()}</p>
                      <p className="text-xs font-semibold" style={{ color: MUTED }}>{s.label}</p>
                      <p className="text-[9px]" style={{ color: FAINT }}>{s.description}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: FAINT }}>Weekly Signup Cohorts</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ borderBottom: `1px solid ${BORDER}` }}>
                          {["Week", "Signups", "Onboarding %", "D2 Return %", "Bar"].map((h) => (
                            <th key={h} className="text-left pb-2 pr-4 font-bold" style={{ color: FAINT }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {adoption.signupCohorts.map((c) => (
                          <tr key={c.week} style={{ borderBottom: `1px solid ${BORDER}` }}>
                            <td className="py-2 pr-4 font-semibold" style={{ color: TEXT }}>{c.week}</td>
                            <td className="py-2 pr-4 font-bold" style={{ color: ACCENT }}>{c.signups}</td>
                            <td className="py-2 pr-4">
                              <span className="font-bold" style={{ color: c.onboardingRate >= 70 ? "#16a34a" : c.onboardingRate >= 40 ? "#ca8a04" : "#dc2626" }}>{c.onboardingRate}%</span>
                            </td>
                            <td className="py-2 pr-4">
                              <span className="font-bold" style={{ color: c.returnRate >= 30 ? "#16a34a" : "#dc2626" }}>{c.returnRate}%</span>
                            </td>
                            <td className="py-2 pr-4 w-32">
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
                                <div className="h-full rounded-full" style={{ width: `${c.onboardingRate}%`, background: c.onboardingRate >= 70 ? "#16a34a" : c.onboardingRate >= 40 ? "#ca8a04" : "#dc2626" }} />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                {adoption.systemTypes.length > 0 && (
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: FAINT }}>System Types Built</p>
                    <div className="flex flex-wrap gap-2">
                      {adoption.systemTypes.map((t) => (
                        <div key={t.type} className="flex items-center gap-2 px-3 py-2 rounded-full" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                          <span className="text-xs font-bold capitalize" style={{ color: TEXT }}>{t.type}</span>
                          <span className="text-xs font-black" style={{ color: ACCENT }}>{t.count}</span>
                          <span className="text-[10px]" style={{ color: FAINT }}>({t.pct}%)</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "region" && (
              <div className="flex flex-col gap-4">
                {adoption.regionBreakdown.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-sm" style={{ color: FAINT }}>No location profiles set yet</p>
                    <p className="text-xs mt-1" style={{ color: FAINT }}>Region data populates when users set their location in Setup</p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {adoption.regionBreakdown.map((r) => (
                        <div key={r.country} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                          <span className="text-2xl flex-shrink-0">{r.flag}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold" style={{ color: TEXT }}>{r.label}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
                                <div className="h-full rounded-full" style={{ width: `${r.pct}%`, background: ACCENT }} />
                              </div>
                              <span className="text-[10px] font-bold flex-shrink-0" style={{ color: ACCENT }}>{r.pct}%</span>
                            </div>
                            <p className="text-[10px]" style={{ color: FAINT }}>{r.count} location profile{r.count !== 1 ? "s" : ""}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl p-4" style={{ background: `${ACCENT}06`, border: `1px solid ${ACCENT}20` }}>
                      <p className="text-xs font-bold mb-1" style={{ color: ACCENT }}>Region Intelligence</p>
                      <p className="text-xs" style={{ color: MUTED }}>
                        Region data comes from location profiles — users who haven&apos;t set a location won&apos;t appear here.
                        Currently AU-dominant — US and EU expansion would require localised regulation pages and pricing.
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === "knowledge" && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {adoption.knowledgeBreakdown.map((k) => (
                    <div key={k.level} className="flex flex-col gap-2 p-4 rounded-xl" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold" style={{ color: k.color }}>{k.label}</span>
                        <span className="text-lg font-black" style={{ color: k.color }}>{k.pct}%</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: BORDER }}>
                        <div className="h-full rounded-full" style={{ width: `${k.pct}%`, background: k.color }} />
                      </div>
                      <div className="flex items-center justify-between text-[10px]" style={{ color: FAINT }}>
                        <span>{k.count} users</span>
                        <span>{k.avgPoints} avg pts</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl p-4" style={{ background: "#fff7ed", border: "1px solid #fed7aa" }}>
                  <p className="text-xs font-bold mb-1" style={{ color: "#c2410c" }}>Knowledge Level → Tool Complexity Correlation</p>
                  <p className="text-xs" style={{ color: MUTED }}>
                    If beginners dominate (&gt;60%), Tool Hub calculators may be too complex. Consider adding a &apos;Guided Mode&apos;.
                    Experienced users (&lt;10%) suggests the platform needs to retain them with advanced features.
                  </p>
                </div>
              </div>
            )}

            {activeTab === "signals" && (
              <div className="flex flex-col gap-3">
                {adoption.hubSignals.map((s) => (
                  <div key={s.hubId} className="flex items-start gap-4 p-4 rounded-xl" style={{ background: BG, border: `1px solid ${BORDER}` }}>
                    <div className="flex flex-col items-center gap-1 flex-shrink-0">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${ACCENT}12` }}>
                        <i className="ri-pulse-line text-sm" style={{ color: ACCENT }} />
                      </div>
                      <span className="text-[9px] font-black" style={{ color: s.adoptionRate > 20 ? "#16a34a" : s.adoptionRate > 5 ? "#ca8a04" : "#dc2626" }}>
                        {s.adoptionRate}%
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-bold" style={{ color: TEXT }}>{s.hubName}</p>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: s.adoptionRate > 20 ? "#dcfce7" : s.adoptionRate > 5 ? "#fef9c3" : "#fee2e2", color: s.adoptionRate > 20 ? "#16a34a" : s.adoptionRate > 5 ? "#ca8a04" : "#dc2626" }}>
                          {s.totalActions} actions
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: MUTED }}>{s.signal}</p>
                      <p className="text-[10px] mt-1" style={{ color: FAINT }}>Tables: {s.primaryTable}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <div className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
                        <div className="h-full rounded-full" style={{ width: `${Math.min(s.adoptionRate * 2, 100)}%`, background: s.adoptionRate > 20 ? "#16a34a" : s.adoptionRate > 5 ? "#ca8a04" : "#dc2626" }} />
                      </div>
                      <span className="text-[9px]" style={{ color: FAINT }}>{s.activeUsers} users</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
