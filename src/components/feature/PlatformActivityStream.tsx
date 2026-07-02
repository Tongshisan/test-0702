/**
 * PlatformActivityStream — Real-time feed of everything happening across all hubs
 * Like GitHub's global activity feed, but for the entire platform.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ActivityEvent {
  id: string;
  type: string;
  hub: string;
  hubLabel: string;
  hubIcon: string;
  hubColor: string;
  actorName: string;
  actorId: string;
  action: string;
  target: string;
  targetLink: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

const HUB_META: Record<string, { label: string; icon: string; color: string; route: string }> = {
  fact_check: { label: "Fact Check", icon: "ri-microscope-line", color: "var(--color-success)", route: "/fact-check" },
  spec_review: { label: "Specs", icon: "ri-database-2-line", color: "#a78bfa", route: "/spec-review" },
  testing: { label: "Testing", icon: "ri-test-tube-line", color: "#38bdf8", route: "/testing" },
  moderation: { label: "Community", icon: "ri-shield-user-line", color: "var(--color-warning)", route: "/moderation" },
  admin: { label: "Admin", icon: "ri-shield-user-line", color: "var(--color-danger)", route: "/admin" },
  community: { label: "Community", icon: "ri-group-line", color: "#e8a020", route: "/community-hub" },
  support: { label: "Support", icon: "ri-customer-service-2-line", color: "#4f46e5", route: "/support-hub" },
  build: { label: "Build", icon: "ri-tools-line", color: "#1a5c3a", route: "/rigs" },
  travel: { label: "Travel", icon: "ri-route-line", color: "var(--color-warning)", route: "/travel-hub" },
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 2) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

function getHubMeta(hub: string) {
  return HUB_META[hub] ?? { label: hub, icon: "ri-pulse-line", color: "#a0b0a4", route: "/" };
}

export default function PlatformActivityStream({
  limit = 50,
  filterHub,
  compact = false,
}: {
  limit?: number;
  filterHub?: string;
  compact?: boolean;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(true);
  const [filter, setFilter] = useState<string>(filterHub ?? "all");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchEvents = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);

    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const items: ActivityEvent[] = [];

    // Fact Check claims
    const { data: fcClaims } = await supabase
      .from("fact_check_claims")
      .select("id, reviewer_id, claimed_at, completed_at, verdict, notes")
      .gte("claimed_at", since)
      .order("claimed_at", { ascending: false })
      .limit(15);

    (fcClaims ?? []).forEach((c) => {
      items.push({
        id: `fc-${c.id}`,
        type: c.completed_at ? "fact_check_completed" : "fact_check_claimed",
        hub: "fact_check",
        ...getHubMeta("fact_check"),
        actorName: "Reviewer",
        actorId: c.reviewer_id as string,
        action: c.completed_at ? "verified a claim" : "claimed a claim",
        target: (c.notes as string)?.slice(0, 40) || "Fact check item",
        targetLink: "/fact-check",
        metadata: { verdict: c.verdict },
        createdAt: (c.completed_at ?? c.claimed_at) as string,
      });
    });

    // Spec corrections
    const { data: specCorrections } = await supabase
      .from("spec_pending_corrections")
      .select("id, field_label, status, first_reviewer_name, second_reviewer_name, created_at, updated_at")
      .gte("created_at", since)
      .order("updated_at", { ascending: false })
      .limit(15);

    (specCorrections ?? []).forEach((c) => {
      const isApproved = c.status === "approved";
      items.push({
        id: `spec-${c.id}`,
        type: isApproved ? "spec_approved" : "spec_submitted",
        hub: "spec_review",
        ...getHubMeta("spec_review"),
        actorName: (c.second_reviewer_name as string) ?? (c.first_reviewer_name as string) ?? "Reviewer",
        actorId: "",
        action: isApproved ? "approved a spec correction" : "submitted a spec correction",
        target: c.field_label as string,
        targetLink: "/spec-review",
        createdAt: (c.updated_at ?? c.created_at) as string,
      });
    });

    // Test case results
    const { data: testResults } = await supabase
      .from("test_result_history")
      .select("id, tester_name, result, notes, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(15);

    (testResults ?? []).forEach((t) => {
      items.push({
        id: `test-${t.id}`,
        type: t.result === "pass" ? "test_passed" : "test_failed",
        hub: "testing",
        ...getHubMeta("testing"),
        actorName: (t.tester_name as string) ?? "Tester",
        actorId: "",
        action: t.result === "pass" ? "passed a test" : "flagged a test failure",
        target: (t.notes as string)?.slice(0, 40) || "Test case",
        targetLink: "/testing",
        createdAt: t.created_at as string,
      });
    });

    // Bug reports
    const { data: bugs } = await supabase
      .from("bug_reports")
      .select("id, title, priority, status, filed_by_name, created_at, resolved_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(15);

    (bugs ?? []).forEach((b) => {
      const isResolved = b.status === "resolved";
      items.push({
        id: `bug-${b.id}`,
        type: isResolved ? "bug_resolved" : "bug_reported",
        hub: "testing",
        ...getHubMeta("testing"),
        actorName: (b.filed_by_name as string) ?? "Tester",
        actorId: "",
        action: isResolved ? "resolved a bug" : `reported a ${b.priority} bug`,
        target: b.title as string,
        targetLink: "/testing",
        createdAt: (b.resolved_at ?? b.created_at) as string,
      });
    });

    // Moderation actions
    const { data: modActions } = await supabase
      .from("community_warning_actions")
      .select("id, action_type, reason, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(10);

    (modActions ?? []).forEach((m) => {
      items.push({
        id: `mod-${m.id}`,
        type: "mod_action",
        hub: "moderation",
        ...getHubMeta("moderation"),
        actorName: "Moderator",
        actorId: "",
        action: `issued a ${m.action_type}`,
        target: (m.reason as string)?.slice(0, 40) || "Community action",
        targetLink: "/moderation",
        createdAt: m.created_at as string,
      });
    });

    // Community posts
    const { data: posts } = await supabase
      .from("community_posts")
      .select("id, title, display_name, post_type, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(15);

    (posts ?? []).forEach((p) => {
      items.push({
        id: `post-${p.id}`,
        type: "community_post",
        hub: "community",
        ...getHubMeta("community"),
        actorName: (p.display_name as string) ?? "Builder",
        actorId: "",
        action: `posted a ${p.post_type}`,
        target: (p.title as string) ?? "Post",
        targetLink: "/community-hub",
        createdAt: p.created_at as string,
      });
    });

    // Support tickets
    const { data: tickets } = await supabase
      .from("support_tickets")
      .select("id, category, status, assigned_to_name, created_at, updated_at")
      .gte("created_at", since)
      .order("updated_at", { ascending: false })
      .limit(10);

    (tickets ?? []).forEach((t) => {
      items.push({
        id: `ticket-${t.id}`,
        type: t.status === "resolved" ? "ticket_resolved" : "ticket_created",
        hub: "support",
        ...getHubMeta("support"),
        actorName: (t.assigned_to_name as string) ?? "Support",
        actorId: "",
        action: t.status === "resolved" ? "resolved a ticket" : "created a support ticket",
        target: t.category as string,
        targetLink: "/support-hub",
        createdAt: (t.updated_at ?? t.created_at) as string,
      });
    });

    // Sort by date, newest first
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setEvents(items.slice(0, limit));
    setLoading(false);
  }, [user, limit]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // Auto-refresh every 30s when live
  useEffect(() => {
    if (!live) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(fetchEvents, 30000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [live, fetchEvents]);

  const filtered = filter === "all" ? events : events.filter((e) => e.hub === filter);

  // Group by day
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const thisWeek = new Date(today); thisWeek.setDate(thisWeek.getDate() - 7);

  const groups: Record<string, ActivityEvent[]> = { Today: [], Yesterday: [], "This week": [], Earlier: [] };
  filtered.forEach((e) => {
    const d = new Date(e.createdAt);
    if (d >= today) groups["Today"].push(e);
    else if (d >= yesterday) groups["Yesterday"].push(e);
    else if (d >= thisWeek) groups["This week"].push(e);
    else groups["Earlier"].push(e);
  });

  const grouped = Object.entries(groups).filter(([, items]) => items.length > 0);

  const hubCounts = Object.entries(
    events.reduce((acc, e) => { acc[e.hub] = (acc[e.hub] ?? 0) + 1; return acc; }, {} as Record<string, number>)
  ).sort((a, b) => b[1] - a[1]);

  if (compact) {
    return (
      <div className="flex flex-col gap-2">
        {events.slice(0, 5).map((e) => (
          <button
            key={e.id}
            onClick={() => navigate(e.targetLink)}
            className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer w-full"
            style={{ background: "transparent" }}
            onMouseEnter={(ev) => { (ev.currentTarget as HTMLElement).style.background = "#f8f6f1"; }}
            onMouseLeave={(ev) => { (ev.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${e.hubColor}12` }}>
              <i className={`${e.hubIcon} text-[10px]`} style={{ color: e.hubColor }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold leading-snug" style={{ color: "#1c2b1e" }}>
                <span style={{ color: e.hubColor }}>{e.actorName}</span> {e.action}
              </p>
              <p className="text-[10px] truncate" style={{ color: "#a0b0a4" }}>{e.target}</p>
            </div>
            <span className="text-[9px] flex-shrink-0" style={{ color: "#a0b0a4" }}>{timeAgo(e.createdAt)}</span>
          </button>
        ))}
        {events.length === 0 && !loading && (
          <div className="flex flex-col items-center py-6 gap-2">
            <i className="ri-pulse-line text-lg" style={{ color: "#d6cfc4" }} />
            <p className="text-[11px]" style={{ color: "#a0b0a4" }}>No activity yet</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#1a5c3a12", border: "1px solid #1a5c3a25" }}>
              <i className="ri-pulse-line text-sm" style={{ color: "#1a5c3a" }} />
            </div>
            <h2 className="text-lg font-extrabold" style={{ color: "#1c2b1e" }}>Platform Activity</h2>
          </div>
          <p className="text-xs" style={{ color: "#6b7c6e" }}>Real-time feed across all hubs · {events.length} events in the last 7 days</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLive((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={live ? { background: "#dcfce7", color: "#16a34a", border: "1px solid #bbf7d0" } : { background: "#f8f6f1", color: "#a0b0a4", border: "1px solid #e0dbd0" }}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${live ? "animate-pulse" : ""}`} style={{ background: live ? "var(--color-success)" : "#a0b0a4" }} />
            {live ? "Live" : "Paused"}
          </button>
          <button
            onClick={fetchEvents}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#ffffff" }}
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
          </button>
        </div>
      </div>

      {/* Hub filter */}
      <div className="flex items-center gap-1 p-1 rounded-xl w-fit flex-wrap" style={{ background: "#f0ece4" }}>
        <button
          onClick={() => setFilter("all")}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
          style={filter === "all" ? { background: "#ffffff", color: "#1c2b1e", border: "1px solid #e0dbd0" } : { background: "transparent", color: "#a0b0a4", border: "1px solid transparent" }}
        >
          All
          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "#1a5c3a15", color: "#1a5c3a" }}>{events.length}</span>
        </button>
        {hubCounts.map(([hub, count]) => {
          const meta = getHubMeta(hub);
          return (
            <button
              key={hub}
              onClick={() => setFilter(hub)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
              style={filter === hub ? { background: "#ffffff", color: meta.color, border: `1px solid ${meta.color}25` } : { background: "transparent", color: "#a0b0a4", border: "1px solid transparent" }}
            >
              <i className={`${meta.icon} text-[10px]`} />
              {meta.label}
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${meta.color}12`, color: meta.color }}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Activity list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "#1a5c3a30", borderTopColor: "#1a5c3a" }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
            <i className="ri-pulse-line text-2xl" style={{ color: "#d6cfc4" }} />
          </div>
          <p className="text-sm font-semibold" style={{ color: "#6b7c6e" }}>No activity in this hub yet</p>
          <p className="text-xs" style={{ color: "#a0b0a4" }}>Events appear as team members work across hubs</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {grouped.map(([label, items]) => (
            <div key={label}>
              <div className="flex items-center gap-3 mb-3">
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>{label}</p>
                <div className="flex-1 h-px" style={{ background: "#e0dbd0" }} />
              </div>
              <div className="flex flex-col gap-1.5">
                {items.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => navigate(e.targetLink)}
                    className="group flex items-start gap-3 px-4 py-3.5 rounded-xl text-left transition-all cursor-pointer w-full"
                    style={{ background: "#ffffff", border: "1px solid #e8e3da" }}
                    onMouseEnter={(ev) => { (ev.currentTarget as HTMLElement).style.borderColor = "#d6cfc4"; }}
                    onMouseLeave={(ev) => { (ev.currentTarget as HTMLElement).style.borderColor = "#e8e3da"; }}
                  >
                    <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${e.hubColor}10` }}>
                      <i className={`${e.hubIcon} text-base`} style={{ color: e.hubColor }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold leading-snug" style={{ color: "#1c2b1e" }}>
                          <span style={{ color: e.hubColor }}>{e.actorName}</span>{" "}{e.action}
                        </p>
                        <span className="text-[10px] whitespace-nowrap flex-shrink-0" style={{ color: "#a0b0a4" }}>{timeAgo(e.createdAt)}</span>
                      </div>
                      <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "#6b7c6e" }}>{e.target}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${e.hubColor}10`, color: e.hubColor }}>{e.hubLabel}</span>
                        {e.metadata?.verdict && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#dcfce7", color: "#16a34a" }}>{e.metadata.verdict as string}</span>
                        )}
                        <span className="text-[10px] opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "#a0b0a4" }}>View &rarr;</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}