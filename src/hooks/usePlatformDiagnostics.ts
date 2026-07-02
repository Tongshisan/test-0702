/**
 * usePlatformDiagnostics — pulls real Supabase signals for platform health
 *
 * Surfaces:
 *   - Table bloat & orphan records
 *   - User churn signals
 *   - Edge function health
 *   - Error & bug report velocity
 *   - Data quality issues
 *   - Competitive gap analysis
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface TableHealth {
  name: string;
  rowCount: number;
  growth7d: number;
  orphanPct: number;
  lastWrite: string | null;
  signal: string;
}

export interface UserChurnSignal {
  segment: string;
  count: number;
  pct: number;
  severity: "critical" | "warning" | "info";
  why: string;
  fix: string;
  command: string;
}

export interface ErrorVelocity {
  source: string;
  count7d: number;
  count30d: number;
  trend: "up" | "down" | "stable";
  topIssue: string;
}

export interface CompetitiveGap {
  feature: string;
  competitor: string;
  ourStatus: "shipped" | "partial" | "missing";
  impact: "high" | "medium" | "low";
  effort: "small" | "medium" | "large";
  why: string;
  command: string;
}

export interface PlatformDiagnostic {
  tableHealth: TableHealth[];
  churnSignals: UserChurnSignal[];
  errorVelocity: ErrorVelocity[];
  competitiveGaps: CompetitiveGap[];
  totalOrphans: number;
  staleUsers: number;
  loading: boolean;
  lastRefresh: Date;
}

export function usePlatformDiagnostics(): PlatformDiagnostic {
  const [data, setData] = useState<PlatformDiagnostic>({
    tableHealth: [],
    churnSignals: [],
    errorVelocity: [],
    competitiveGaps: [],
    totalOrphans: 0,
    staleUsers: 0,
    loading: true,
    lastRefresh: new Date(),
  });

  const fetchAll = useCallback(async () => {
    try {
      // ── 1. Table health ───────────────────────────────────────────────────
      const tableNames = [
        "profiles", "saved_systems", "community_questions", "community_posts",
        "project_tasks", "trips", "monitoring_connections", "build_journal_entries",
        "ai_interactions", "bug_reports", "support_tickets", "usage_logs",
      ];

      const tableHealth: TableHealth[] = [];
      let totalOrphans = 0;

      for (const table of tableNames) {
        const { count } = await supabase
          .from(table)
          .select("id", { count: "exact", head: true });

        const { count: count7d } = await supabase
          .from(table)
          .select("id", { count: "exact", head: true })
          .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString());

        // Orphan check for key tables
        let orphanPct = 0;
        if (table === "saved_systems") {
          const { data: orphanSystems } = await supabase
            .from("saved_systems")
            .select("id")
            .not("user_id", "in", (
              supabase.from("profiles").select("id")
            ));
          orphanPct = count && count > 0
            ? Math.round(((orphanSystems?.length ?? 0) / count) * 100)
            : 0;
          totalOrphans += orphanSystems?.length ?? 0;
        }

        let signal = "Healthy";
        if ((count7d ?? 0) === 0 && (count ?? 0) > 10) signal = "No new data in 7 days";
        if (orphanPct > 5) signal = `${orphanPct}% orphan records`;
        if ((count ?? 0) > 5000) signal = "Large table — consider archiving";

        tableHealth.push({
          name: table,
          rowCount: count ?? 0,
          growth7d: count7d ?? 0,
          orphanPct,
          lastWrite: count7d && count7d > 0 ? "Recent" : count && count > 0 ? "Stale" : null,
          signal,
        });
      }

      // ── 2. User churn signals ───────────────────────────────────────────────
      const { count: totalUsers } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true });

      const { count: staleUsers } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .lt("last_login_at", new Date(Date.now() - 30 * 86400000).toISOString());

      const { count: noSystemUsers } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .not("id", "in", (
          supabase.from("saved_systems").select("user_id")
        ));

      const { count: noActivityUsers } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .not("id", "in", (
          supabase.from("usage_logs").select("user_id")
        ));

      const tu = totalUsers ?? 0;

      const churnSignals: UserChurnSignal[] = [
        {
          segment: "Signed up, never created a system",
          count: noSystemUsers ?? 0,
          pct: tu > 0 ? Math.round(((noSystemUsers ?? 0) / tu) * 100) : 0,
          severity: (noSystemUsers ?? 0) > tu * 0.5 ? "critical" : "warning",
          why: "The biggest funnel drop. Users complete onboarding but don't start building.",
          fix: "Add a 'Create your first rig' gate right after onboarding completion.",
          command: "Add a first-rig creation nudge to the onboarding flow with a prominent CTA on the dashboard for users with 0 systems",
        },
        {
          segment: "No activity in 30 days",
          count: staleUsers ?? 0,
          pct: tu > 0 ? Math.round(((staleUsers ?? 0) / tu) * 100) : 0,
          severity: (staleUsers ?? 0) > tu * 0.3 ? "critical" : "warning",
          why: "Users who were active but haven't returned. Re-engagement opportunity.",
          fix: "Send a 'We miss you' email with a personalized system health check or trip suggestion.",
          command: "Build a re-engagement email system that triggers after 14 days of inactivity with personalized content based on their last activity",
        },
        {
          segment: "Never interacted with any feature",
          count: noActivityUsers ?? 0,
          pct: tu > 0 ? Math.round(((noActivityUsers ?? 0) / tu) * 100) : 0,
          severity: "info",
          why: "Users who signed up but never clicked anything meaningful. Likely bot or accidental signup.",
          fix: "Add a welcome email sequence with clear first-action guidance.",
          command: "Create a 3-email welcome sequence: Day 0 (welcome + first rig), Day 3 (tool demo), Day 7 (community invite) for users with zero activity",
        },
        {
          segment: "Built system, no monitoring",
          count: 0, // computed below
          pct: 0,
          severity: "critical",
          why: "Users who completed the build loop but stopped before monitoring. Missing the 'live' value prop.",
          fix: "Add a persistent monitoring connection nudge on the dashboard for built systems.",
          command: "Add a MonitoringNudgeCard to the dashboard that appears for all users with a built system but no monitoring_connections record",
        },
      ];

      // Compute built-but-no-monitoring
      const { data: builtSystems } = await supabase
        .from("saved_systems")
        .select("user_id")
        .eq("build_mode", "built");
      const builtUserIds = new Set((builtSystems ?? []).map((s) => s.user_id));
      const { data: monitoringUsers } = await supabase
        .from("monitoring_connections")
        .select("user_id");
      const monitoringUserIds = new Set((monitoringUsers ?? []).map((m) => m.user_id));
      const builtNoMonitor = Array.from(builtUserIds).filter((id) => !monitoringUserIds.has(id)).length;

      churnSignals[3].count = builtNoMonitor;
      churnSignals[3].pct = builtUserIds.size > 0 ? Math.round((builtNoMonitor / builtUserIds.size) * 100) : 0;

      // ── 3. Error velocity ─────────────────────────────────────────────────
      const { count: bugs7d } = await supabase
        .from("bug_reports")
        .select("id", { count: "exact", head: true })
        .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString());

      const { count: bugs30d } = await supabase
        .from("bug_reports")
        .select("id", { count: "exact", head: true })
        .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString());

      const { data: topBug } = await supabase
        .from("bug_reports")
        .select("category, count")
        .order("count", { ascending: false })
        .limit(1);

      const errorVelocity: ErrorVelocity[] = [
        {
          source: "Bug Reports",
          count7d: bugs7d ?? 0,
          count30d: bugs30d ?? 0,
          trend: (bugs7d ?? 0) > 3 ? "up" : "stable",
          topIssue: topBug?.[0]?.category ?? "Unknown",
        },
      ];

      // ── 4. Competitive gaps ─────────────────────────────────────────────────
      const competitiveGaps: CompetitiveGap[] = [
        {
          feature: "Push Notifications (SOC alerts)",
          competitor: "Victron VRM, Renogy DC Home",
          ourStatus: "missing",
          impact: "high",
          effort: "medium",
          why: "Every monitoring app sends push notifications for low SOC. We have the data (monitoring_readings) but no notification layer.",
          command: "Build a push notification system using Supabase realtime + web push API for SOC threshold alerts, daily energy summaries, and trip reminders",
        },
        {
          feature: "Offline Mode / PWA",
          competitor: "iOverlander, Park4Night",
          ourStatus: "partial",
          impact: "high",
          effort: "large",
          why: "Users camp where there's no signal. Our calculators and campsite data should work offline.",
          command: "Implement full PWA offline support with service worker caching for calculators, campsite data, and saved systems using IndexedDB",
        },
        {
          feature: "3D System Visualisation",
          competitor: "None in off-grid space",
          ourStatus: "missing",
          impact: "medium",
          effort: "large",
          why: "Would be a massive differentiator. Users could see their system layout in 3D before buying components.",
          command: "Add a 3D system visualiser using Three.js or React Three Fiber that renders the user's components in a van layout with wiring paths",
        },
        {
          feature: "Barcode Scanner for Components",
          competitor: "None",
          ourStatus: "partial",
          effort: "small",
          why: "BarcodeScanner component exists but isn't wired into the component wizard. Quick win for data entry.",
          command: "Integrate the existing BarcodeScanner component into the component wizard so users can scan product barcodes to auto-fill specs",
        },
        {
          feature: "Trip Sharing / Social",
          competitor: "iOverlander, Wikicamps",
          ourStatus: "partial",
          impact: "medium",
          effort: "medium",
          why: "Users want to share trips and campsites with friends. We have trip data but no social sharing layer.",
          command: "Add trip sharing with public trip pages, social media embed cards, and invite-collaborator functionality for trip planning",
        },
        {
          feature: "AI-Powered Component Recommendations",
          competitor: "None",
          ourStatus: "partial",
          impact: "high",
          effort: "medium",
          why: "Watt can already suggest components in chat. We should surface these as cards in the component wizard.",
          command: "Add AI component recommendations to the component wizard results step — show 'Watt suggests these alternatives' with reasoning",
        },
        {
          feature: "Real-Time Multi-User Collaboration",
          competitor: "Figma, Notion",
          ourStatus: "missing",
          impact: "medium",
          effort: "large",
          why: "Couples and build teams want to collaborate on the same system plan. Real-time cursors + live edits.",
          command: "Add real-time collaboration to project tasks and system editing using Supabase realtime channels with presence cursors",
        },
        {
          feature: "Mobile Widgets (iOS/Android)",
          competitor: "Victron VRM",
          ourStatus: "missing",
          impact: "medium",
          effort: "large",
          why: "Users want SOC at a glance on their home screen. Widgets drive daily engagement.",
          command: "Build iOS and Android home screen widgets that show SOC, solar yield, and battery health from monitoring data",
        },
        {
          feature: "Video Course Integration",
          competitor: "Skillshare, YouTube",
          ourStatus: "missing",
          impact: "medium",
          effort: "large",
          why: "Video is the #1 learning format. Embedding Will Prowse and custom content would boost learn hub engagement.",
          command: "Add video course support to the learn hub with progress tracking, note-taking, and Watt Q&A per video segment",
        },
        {
          feature: "Community Challenges / Gamification",
          competitor: "Strava, Duolingo",
          ourStatus: "missing",
          impact: "medium",
          effort: "medium",
          why: "Gamification drives retention. Weekly challenges like 'Most efficient system' or 'Longest off-grid streak' would create viral loops.",
          command: "Add community challenges with leaderboards, badges, and weekly themes like 'Solar Sunday' or 'Efficiency Week'",
        },
      ];

      setData({
        tableHealth,
        churnSignals,
        errorVelocity,
        competitiveGaps,
        totalOrphans,
        staleUsers: staleUsers ?? 0,
        loading: false,
        lastRefresh: new Date(),
      });
    } catch (err) {
      console.error("usePlatformDiagnostics error:", err);
      setData((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return data;
}