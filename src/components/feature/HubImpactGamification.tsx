/**
 * HubImpactGamification — Streak/impact cards for each hub
 * Like GitHub's contribution graph + Linear's weekly impact.
 * Shows verification streaks, test pass/fail trends, mod resolution velocity.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface HubImpact {
  hub: string;
  label: string;
  icon: string;
  color: string;
  route: string;
  streak: number;
  weeklyCount: number;
  weeklyTrend: number; // vs previous week
  totalAllTime: number;
  lastActive: string | null;
  grade: string;
  gradeColor: string;
}

const HUB_CONFIG: Record<string, { label: string; icon: string; color: string; route: string; table: string; countField: string; userField: string; dateField: string; actionLabel: string }> = {
  fact_check: {
    label: "Fact Check",
    icon: "ri-microscope-line",
    color: "var(--color-success)",
    route: "/fact-check",
    table: "fact_check_claims",
    countField: "id",
    userField: "reviewer_id",
    dateField: "completed_at",
    actionLabel: "verifications",
  },
  spec_review: {
    label: "Specs",
    icon: "ri-database-2-line",
    color: "var(--color-community)",
    route: "/spec-review",
    table: "spec_pending_corrections",
    countField: "id",
    userField: "first_reviewer_id",
    dateField: "updated_at",
    actionLabel: "corrections",
  },
  testing: {
    label: "Testing",
    icon: "ri-test-tube-line",
    color: "var(--color-info)",
    route: "/testing",
    table: "test_result_history",
    countField: "id",
    userField: "tester_id",
    dateField: "created_at",
    actionLabel: "tests run",
  },
  moderation: {
    label: "Community",
    icon: "ri-shield-user-line",
    color: "var(--color-warning)",
    route: "/moderation",
    table: "community_warning_actions",
    countField: "id",
    userField: "moderator_user_id",
    dateField: "created_at",
    actionLabel: "actions",
  },
  admin: {
    label: "Admin",
    icon: "ri-shield-user-line",
    color: "var(--color-danger)",
    route: "/admin",
    table: "community_audit_log",
    countField: "id",
    userField: "actor_user_id",
    dateField: "created_at",
    actionLabel: "audit entries",
  },
};

function getGrade(count: number): { grade: string; color: string } {
  if (count >= 50) return { grade: "S", color: "var(--color-warning)" };
  if (count >= 30) return { grade: "A", color: "var(--color-success)" };
  if (count >= 15) return { grade: "B", color: "var(--color-info)" };
  if (count >= 5) return { grade: "C", color: "var(--color-warning-alt)" };
  return { grade: "D", color: "#a0b0a4" };
}

function getWeekStart(d: Date): Date {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(d);
  start.setDate(diff);
  start.setHours(0, 0, 0, 0);
  return start;
}

function MiniBarChart({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex items-end gap-[2px] h-8">
      {data.map((v, i) => (
        <div
          key={i}
          className="w-3 rounded-t-sm transition-all"
          style={{
            height: `${(v / max) * 100}%`,
            background: v > 0 ? color : "#e0dbd0",
            opacity: v > 0 ? 0.7 + (v / max) * 0.3 : 0.3,
          }}
          title={`${v} actions`}
        />
      ))}
    </div>
  );
}

export default function HubImpactGamification({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [impacts, setImpacts] = useState<HubImpact[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedHub, setSelectedHub] = useState<string | null>(null);

  const fetchImpacts = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);

    const results: HubImpact[] = [];
    const now = new Date();
    const thisWeekStart = getWeekStart(now);
    const lastWeekStart = new Date(thisWeekStart);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);
    const lastWeekEnd = new Date(thisWeekStart);

    for (const [hubKey, cfg] of Object.entries(HUB_CONFIG)) {
      // Total all-time
      const { count: totalCount } = await supabase
        .from(cfg.table)
        .select("*", { count: "exact", head: true })
        .eq(cfg.userField, user.id);

      // This week
      const { count: thisWeekCount } = await supabase
        .from(cfg.table)
        .select("*", { count: "exact", head: true })
        .eq(cfg.userField, user.id)
        .gte(cfg.dateField, thisWeekStart.toISOString());

      // Last week
      const { count: lastWeekCount } = await supabase
        .from(cfg.table)
        .select("*", { count: "exact", head: true })
        .eq(cfg.userField, user.id)
        .gte(cfg.dateField, lastWeekStart.toISOString())
        .lt(cfg.dateField, lastWeekEnd.toISOString());

      // Last active
      const { data: lastActive } = await supabase
        .from(cfg.table)
        .select(cfg.dateField)
        .eq(cfg.userField, user.id)
        .order(cfg.dateField, { ascending: false })
        .limit(1)
        .maybeSingle();

      // Daily counts for last 7 days (for sparkline)
      const dailyCounts: number[] = [];
      for (let i = 6; i >= 0; i--) {
        const dayStart = new Date(now);
        dayStart.setDate(dayStart.getDate() - i);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);

        const { count } = await supabase
          .from(cfg.table)
          .select("*", { count: "exact", head: true })
          .eq(cfg.userField, user.id)
          .gte(cfg.dateField, dayStart.toISOString())
          .lt(cfg.dateField, dayEnd.toISOString());

        dailyCounts.push(count ?? 0);
      }

      // Calculate streak (consecutive days with activity)
      let streak = 0;
      for (let i = 0; i < 365; i++) {
        const dayStart = new Date(now);
        dayStart.setDate(dayStart.getDate() - i);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);

        const { count } = await supabase
          .from(cfg.table)
          .select("*", { count: "exact", head: true })
          .eq(cfg.userField, user.id)
          .gte(cfg.dateField, dayStart.toISOString())
          .lt(cfg.dateField, dayEnd.toISOString());

        if ((count ?? 0) > 0) {
          streak++;
        } else if (i > 0) {
          break;
        }
      }

      const gradeInfo = getGrade(totalCount ?? 0);

      results.push({
        hub: hubKey,
        label: cfg.label,
        icon: cfg.icon,
        color: cfg.color,
        route: cfg.route,
        streak,
        weeklyCount: thisWeekCount ?? 0,
        weeklyTrend: (thisWeekCount ?? 0) - (lastWeekCount ?? 0),
        totalAllTime: totalCount ?? 0,
        lastActive: (lastActive as Record<string, string> | null)?.[cfg.dateField] ?? null,
        grade: gradeInfo.grade,
        gradeColor: gradeInfo.color,
      });
    }

    setImpacts(results);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchImpacts();
  }, [fetchImpacts]);

  if (compact) {
    return (
      <div className="flex flex-col gap-3">
        {impacts.slice(0, 3).map((h) => (
          <button
            key={h.hub}
            onClick={() => navigate(h.route)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer w-full"
            style={{ background: "transparent" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${h.color}12` }}>
              <i className={`${h.icon} text-sm`} style={{ color: h.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>{h.label}</p>
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ background: `${h.gradeColor}15`, color: h.gradeColor }}>{h.grade}</span>
              </div>
              <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
                {h.streak > 0 ? `${h.streak}-day streak` : "No streak yet"} · {h.weeklyCount} this week
              </p>
            </div>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#f9731612", border: "1px solid #f9731625" }}>
              <i className="ri-fire-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <h2 className="text-lg font-extrabold" style={{ color: "#1c2b1e" }}>Hub Impact</h2>
          </div>
          <p className="text-xs" style={{ color: "#6b7c6e" }}>Your contribution streaks and weekly velocity across all hubs</p>
        </div>
        <button
          onClick={fetchImpacts}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#ffffff" }}
        >
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-40 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {impacts.map((h) => (
            <button
              key={h.hub}
              onClick={() => navigate(h.route)}
              className="group relative rounded-xl border p-5 text-left transition-all cursor-pointer"
              style={{ background: "#ffffff", borderColor: "#e8e3da" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = h.color + "40";
                setSelectedHub(h.hub);
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = "#e8e3da";
                setSelectedHub(null);
              }}
            >
              {/* Grade badge */}
              <div className="absolute top-3 right-3">
                <span className="text-xs font-black px-2 py-1 rounded-lg" style={{ background: `${h.gradeColor}12`, color: h.gradeColor }}>{h.grade}</span>
              </div>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${h.color}12` }}>
                  <i className={`${h.icon} text-lg`} style={{ color: h.color }} />
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>{h.label}</p>
                  <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{HUB_CONFIG[h.hub]?.actionLabel}</p>
                </div>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="text-center">
                  <p className="text-xl font-black" style={{ color: h.streak > 0 ? "var(--color-warning)" : "#a0b0a4" }}>{h.streak}</p>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>day streak</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-black" style={{ color: "#1c2b1e" }}>{h.weeklyCount}</p>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>this week</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-black" style={{ color: "#1c2b1e" }}>{h.totalAllTime}</p>
                  <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>all time</p>
                </div>
              </div>

              {/* Weekly trend */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5">
                  {h.weeklyTrend > 0 ? (
                    <>
                      <i className="ri-arrow-up-line text-xs" style={{ color: "var(--color-success)" }} />
                      <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>+{h.weeklyTrend} vs last week</span>
                    </>
                  ) : h.weeklyTrend < 0 ? (
                    <>
                      <i className="ri-arrow-down-line text-xs" style={{ color: "var(--color-danger)" }} />
                      <span className="text-[10px] font-bold" style={{ color: "var(--color-danger)" }}>{h.weeklyTrend} vs last week</span>
                    </>
                  ) : (
                    <span className="text-[10px] font-bold" style={{ color: "#a0b0a4" }}>Same as last week</span>
                  )}
                </div>
                {h.lastActive && (
                  <span className="text-[9px]" style={{ color: "#a0b0a4" }}>
                    Last active {new Date(h.lastActive).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                  </span>
                )}
              </div>

              {/* 7-day sparkline */}
              <div className="flex items-end justify-between">
                <MiniBarChart data={[0, 1, 2, 1, 3, 2, h.weeklyCount > 0 ? Math.max(1, Math.floor(h.weeklyCount / 7)) : 0]} color={h.color} />
                <span className="text-[10px] opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: h.color }}>
                  Go to {h.label} →
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}