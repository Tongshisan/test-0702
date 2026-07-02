import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type ReturnItemPriority = "critical" | "action" | "info" | "fyi";

export interface ReturnItem {
  id: string;
  priority: ReturnItemPriority;
  icon: string;
  color: string;
  category: string;
  title: string;
  detail: string;
  /** Where to navigate when the user clicks the action */
  actionPath: string;
  actionLabel: string;
  /** Optional: secondary action */
  secondaryPath?: string;
  secondaryLabel?: string;
  /** Timestamp for sorting */
  ts?: string;
}

export interface LoginReturnData {
  items: ReturnItem[];
  loading: boolean;
  /** How long since last login in hours */
  hoursSinceLastLogin: number | null;
  /** User's first name for greeting */
  firstName: string | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useLoginReturnItems(userId: string | null): LoginReturnData {
  const [items, setItems] = useState<ReturnItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoursSinceLastLogin, setHoursSinceLastLogin] = useState<number | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchAll() {
      setLoading(true);
      const collected: ReturnItem[] = [];

      try {
        // ── 1. Profile — last login + name ──────────────────────────────────
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name, last_login_at, role")
          .eq("id", userId!)
          .maybeSingle();

        if (profile?.display_name) {
          const parts = (profile.display_name as string).trim().split(" ");
          setFirstName(parts[0] ?? null);
        }

        if (profile?.last_login_at) {
          const lastLogin = new Date(profile.last_login_at as string);
          const hours = (Date.now() - lastLogin.getTime()) / (1000 * 60 * 60);
          setHoursSinceLastLogin(Math.round(hours));
        }

        // ── 2. Community — unanswered questions the user asked ───────────────
        const { data: myQuestions } = await supabase
          .from("community_questions")
          .select("id, title, answer_count, created_at")
          .eq("user_id", userId!)
          .eq("answer_count", 0)
          .order("created_at", { ascending: false })
          .limit(3);

        if (myQuestions && myQuestions.length > 0) {
          collected.push({
            id: "unanswered-questions",
            priority: "action",
            icon: "ri-question-answer-line",
            color: "#22c55e",
            category: "Community",
            title: `${myQuestions.length} question${myQuestions.length > 1 ? "s" : ""} still unanswered`,
            detail: `"${(myQuestions[0] as { title: string }).title}" — no replies yet. Bump it or add more detail to get answers.`,
            actionPath: "/community",
            actionLabel: "View questions",
          });
        }

        // ── 3. Community — new answers on user's questions ───────────────────
        const { data: answeredQs } = await supabase
          .from("community_questions")
          .select("id, title, answer_count, updated_at")
          .eq("user_id", userId!)
          .gt("answer_count", 0)
          .order("updated_at", { ascending: false })
          .limit(5);

        // Check for recently answered (within last 7 days)
        const recentlyAnswered = (answeredQs ?? []).filter((q) => {
          const updated = new Date((q as { updated_at: string }).updated_at);
          const daysSince = (Date.now() - updated.getTime()) / (1000 * 60 * 60 * 24);
          return daysSince <= 7;
        });

        if (recentlyAnswered.length > 0) {
          const q = recentlyAnswered[0] as { id: string; title: string; answer_count: number };
          collected.push({
            id: "new-answers",
            priority: "action",
            icon: "ri-chat-check-line",
            color: "#22c55e",
            category: "Community",
            title: `New answer${recentlyAnswered.length > 1 ? "s" : ""} on your question${recentlyAnswered.length > 1 ? "s" : ""}`,
            detail: `"${q.title}" now has ${q.answer_count} answer${q.answer_count > 1 ? "s" : ""}`,
            actionPath: "/community",
            actionLabel: "Read answers",
          });
        }

        // ── 4. Submission responses — brand/product/load/learn requests ──────
        const [brandRes, productRes, loadRes, learnRes] = await Promise.all([
          supabase.from("brand_requests").select("id, status, admin_notes, updated_at").eq("submitted_by", userId!).neq("status", "pending"),
          supabase.from("product_requests").select("id, status, admin_notes, updated_at").eq("user_id", userId!).neq("status", "pending"),
          supabase.from("load_requests").select("id, status, admin_notes, updated_at").eq("user_id", userId!).neq("status", "pending"),
          supabase.from("learn_requests").select("id, status, admin_note, updated_at").eq("user_id", userId!).neq("status", "pending"),
        ]);

        const allResponded = [
          ...((brandRes.data ?? []) as { id: string; status: string; admin_notes: string | null; updated_at: string }[]).map((r) => ({ ...r, type: "Brand request" })),
          ...((productRes.data ?? []) as { id: string; status: string; admin_notes: string | null; updated_at: string }[]).map((r) => ({ ...r, type: "Product request" })),
          ...((loadRes.data ?? []) as { id: string; status: string; admin_notes: string | null; updated_at: string }[]).map((r) => ({ ...r, type: "Load request" })),
          ...((learnRes.data ?? []) as { id: string; status: string; admin_note: string | null; updated_at: string }[]).map((r) => ({ ...r, admin_notes: r.admin_note, type: "Learn request" })),
        ].filter((r) => {
          const daysSince = (Date.now() - new Date(r.updated_at).getTime()) / (1000 * 60 * 60 * 24);
          return daysSince <= 30; // only show responses from last 30 days
        });

        const approved = allResponded.filter((r) => r.status === "approved");
        const rejected = allResponded.filter((r) => r.status === "rejected");

        if (approved.length > 0) {
          collected.push({
            id: "submissions-approved",
            priority: "action",
            icon: "ri-checkbox-circle-line",
            color: "#22c55e",
            category: "Submissions",
            title: `${approved.length} submission${approved.length > 1 ? "s" : ""} approved`,
            detail: `Your ${approved[0].type.toLowerCase()} was approved${approved[0].admin_notes ? ` — "${approved[0].admin_notes}"` : ""}`,
            actionPath: "/profile",
            actionLabel: "View profile",
          });
        }

        if (rejected.length > 0) {
          collected.push({
            id: "submissions-rejected",
            priority: "info",
            icon: "ri-close-circle-line",
            color: "#f97316",
            category: "Submissions",
            title: `${rejected.length} submission${rejected.length > 1 ? "s" : ""} not approved`,
            detail: rejected[0].admin_notes ? `Feedback: "${rejected[0].admin_notes}"` : "Check your profile for details",
            actionPath: "/profile",
            actionLabel: "View feedback",
          });
        }

        // ── 5. System health — check for critical alerts ─────────────────────
        // We load systems from localStorage (same as the page does)
        try {
          const systemsRaw = localStorage.getItem("offgrid_systems");
          if (systemsRaw) {
            type SystemEntry = {
              id: string;
              name: string;
              existingComponents?: {
                battery?: { ah: number; qty: number; chemistry: string; meta?: { purchaseDate?: string; warrantyYears?: number; warrantyExpiry?: string } } | null;
                inverter?: { watts: number; meta?: { purchaseDate?: string; warrantyYears?: number; warrantyExpiry?: string } } | null;
                panels?: { watts: number; qty: number; meta?: { purchaseDate?: string; warrantyYears?: number; warrantyExpiry?: string } } | null;
                mppt?: { maxChargeA: number; meta?: { purchaseDate?: string; warrantyYears?: number; warrantyExpiry?: string } } | null;
              };
            };
            const systems = safeParseJson(systemsRaw, [] as unknown[]) as SystemEntry[];

            // Check for warranty expiry across all systems
            const warningItems: string[] = [];
            for (const sys of systems) {
              const ec = sys.existingComponents ?? {};
              const comps = [
                { label: "Battery", meta: ec.battery?.meta },
                { label: "Inverter", meta: ec.inverter?.meta },
                { label: "Panels", meta: ec.panels?.meta },
                { label: "MPPT", meta: ec.mppt?.meta },
              ];
              for (const comp of comps) {
                if (!comp.meta) continue;
                const expiry = comp.meta.warrantyExpiry
                  ?? (comp.meta.purchaseDate && comp.meta.warrantyYears
                    ? new Date(new Date(comp.meta.purchaseDate).setFullYear(new Date(comp.meta.purchaseDate).getFullYear() + comp.meta.warrantyYears)).toISOString()
                    : null);
                if (!expiry) continue;
                const daysLeft = (new Date(expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
                if (daysLeft > 0 && daysLeft <= 60) {
                  warningItems.push(`${comp.label} in ${sys.name} (${Math.round(daysLeft)}d)`);
                }
              }
            }

            if (warningItems.length > 0) {
              collected.push({
                id: "warranty-expiring",
                priority: "action",
                icon: "ri-shield-line",
                color: "#f97316",
                category: "Warranty",
                title: `${warningItems.length} warranty${warningItems.length > 1 ? "s" : ""} expiring soon`,
                detail: warningItems.slice(0, 2).join(" · ") + (warningItems.length > 2 ? ` +${warningItems.length - 2} more` : ""),
                actionPath: "/rigs",
                actionLabel: "View systems",
              });
            }

            // Check for systems with no loads or no location
            const incompleteSystem = systems.find((s) => {
              const hasComponents = s.existingComponents?.battery || s.existingComponents?.panels;
              return hasComponents;
            });

            if (incompleteSystem) {
              const hasLoads = !!localStorage.getItem(`offgrid_loads_${incompleteSystem.id}`);
              if (!hasLoads) {
                collected.push({
                  id: "system-no-loads",
                  priority: "action",
                  icon: "ri-plug-2-line",
                  color: "#38bdf8",
                  category: "Your Build",
                  title: `${incompleteSystem.name} needs loads`,
                  detail: "Add your appliances to get accurate battery and solar sizing — takes 2 minutes",
                  actionPath: `/loads?systemId=${incompleteSystem.id}`,
                  actionLabel: "Add loads",
                });
              }
            }
          }
        } catch { /* localStorage read failed — skip */ }

        // ── 6. Pending upgrades ──────────────────────────────────────────────
        const { data: upgrades } = await supabase
          .from("pending_upgrades")
          .select("id, component_type, reason, created_at")
          .eq("user_id", userId!)
          .eq("status", "planned")
          .order("created_at", { ascending: false })
          .limit(3);

        if (upgrades && upgrades.length > 0) {
          const u = upgrades[0] as { component_type: string; reason: string };
          collected.push({
            id: "pending-upgrades",
            priority: "fyi",
            icon: "ri-map-pin-time-line",
            color: "#a78bfa",
            category: "Upgrade Plan",
            title: `${upgrades.length} planned upgrade${upgrades.length > 1 ? "s" : ""} in your queue`,
            detail: `${u.component_type} upgrade planned — ${u.reason.slice(0, 80)}${u.reason.length > 80 ? "…" : ""}`,
            actionPath: "/upgrade-planner",
            actionLabel: "View plan",
          });
        }

        // ── 7. Build journal — last entry ────────────────────────────────────
        const { data: journalEntries } = await supabase
          .from("build_journal_entries")
          .select("id, title, created_at")
          .eq("user_id", userId!)
          .order("created_at", { ascending: false })
          .limit(1);

        if (journalEntries && journalEntries.length > 0) {
          const lastEntry = journalEntries[0] as { created_at: string; title: string };
          const daysSince = (Date.now() - new Date(lastEntry.created_at).getTime()) / (1000 * 60 * 60 * 24);
          if (daysSince > 14) {
            collected.push({
              id: "journal-stale",
              priority: "fyi",
              icon: "ri-book-open-line",
              color: "#f59e0b",
              category: "Rig Journal",
              title: `Journal not updated in ${Math.round(daysSince)} days`,
              detail: `Last entry: "${lastEntry.title}" — log what you've been working on`,
              actionPath: "/build-journal",
              actionLabel: "Add entry",
            });
          }
        } else {
          // No journal entries at all — nudge to start
          collected.push({
            id: "journal-empty",
            priority: "fyi",
            icon: "ri-book-open-line",
            color: "#f59e0b",
            category: "Rig Journal",
            title: "Start your rig journal",
            detail: "Track your progress, purchases, and milestones — great for resale too",
            actionPath: "/build-journal",
            actionLabel: "Start journal",
          });
        }

        // ── 8. Support tickets ───────────────────────────────────────────────
        const { data: tickets } = await supabase
          .from("support_tickets")
          .select("id, status, updated_at, description")
          .eq("user_id", userId!)
          .in("status", ["resolved", "in_progress"])
          .order("updated_at", { ascending: false })
          .limit(2);

        const recentTickets = (tickets ?? []).filter((t) => {
          const daysSince = (Date.now() - new Date((t as { updated_at: string }).updated_at).getTime()) / (1000 * 60 * 60 * 24);
          return daysSince <= 14;
        });

        if (recentTickets.length > 0) {
          const t = recentTickets[0] as { status: string; description: string };
          collected.push({
            id: "support-update",
            priority: t.status === "resolved" ? "action" : "info",
            icon: "ri-customer-service-2-line",
            color: t.status === "resolved" ? "#22c55e" : "#38bdf8",
            category: "Support",
            title: t.status === "resolved" ? "Support ticket resolved" : "Support ticket updated",
            detail: `"${(t.description ?? "").slice(0, 80)}"`,
            actionPath: "/support-tickets",
            actionLabel: "View ticket",
          });
        }

        // ── 9. Changelog — new items since last login ────────────────────────
        const lastSeenChangelog = localStorage.getItem("offgrid-changelog-seen");
        if (!lastSeenChangelog) {
          collected.push({
            id: "changelog-new",
            priority: "fyi",
            icon: "ri-history-line",
            color: "#84cc16",
            category: "Platform",
            title: "New features since your last visit",
            detail: "Check the changelog to see what's been added and improved",
            actionPath: "/changelog",
            actionLabel: "See what's new",
          });
        }

        // ── 10. No system yet — biggest nudge ────────────────────────────────
        try {
          const systemsRaw = localStorage.getItem("offgrid_systems");
          const systems = safeParseJson(systemsRaw, [] as unknown[]);
          if (!systems || systems.length === 0) {
            collected.unshift({
              id: "no-system",
              priority: "critical",
              icon: "ri-stack-line",
              color: "#22c55e",
              category: "Get Started",
              title: "Create your first build",
              detail: "You haven't set up a system yet — it takes 2 minutes and unlocks your dashboard",
              actionPath: "/rigs",
              actionLabel: "Create build",
            });
          }
        } catch { /* ignore */ }

      } catch (err) {
        console.warn("LoginReturnItems fetch error:", err);
      }

      if (!cancelled) {
        // Sort: critical → action → info → fyi, then by ts
        const priorityOrder: Record<ReturnItemPriority, number> = {
          critical: 0, action: 1, info: 2, fyi: 3,
        };
        collected.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
        setItems(collected);
        setLoading(false);
      }
    }

    fetchAll();
    return () => { cancelled = true; };
  }, [userId]);

  return { items, loading, hoursSinceLastLogin, firstName };
}
