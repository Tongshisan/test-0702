import { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import FadeIn from "@/components/base/FadeIn";
import { normaliseJsonbArray } from "@/lib/normaliseSupabase";

interface ContinueItem {
  id: string;
  hub: "learn" | "support" | "travel" | "community" | "build";
  title: string;
  subtitle: string;
  link: string;
  icon: string;
  color: string;
  timestamp: string;
  badge?: string;
}

const HUB_COLORS: Record<string, { icon: string; color: string; label: string }> = {
  learn: { icon: "ri-book-open-line", color: "var(--color-learn)", label: "Learn" },
  support: { icon: "ri-customer-service-2-line", color: "var(--color-danger)", label: "Support" },
  travel: { icon: "ri-route-line", color: "var(--color-travel)", label: "Travel" },
  community: { icon: "ri-group-line", color: "var(--color-build)", label: "Community" },
  build: { icon: "ri-tools-line", color: "var(--color-success)", label: "Build" },
};

export default function ContinueWhereLeftOff() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [items, setItems] = useState<ContinueItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const buildItems = useCallback(async () => {
    if (!user) return [];
    const results: ContinueItem[] = [];

    // Guard: brand new users with no rigs should not see "continue" nudges
    const { data: systemsCheck } = await supabase
      .from("saved_systems")
      .select("id")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .limit(1)
      .maybeSingle();
    if (!systemsCheck) return [];

    // 1. Last learn section visited
    const { data: learnProgress } = await supabase
      .from("profiles")
      .select("learn_progress")
      .eq("id", user.id)
      .maybeSingle();

    const progress = (learnProgress as { learn_progress?: string[] } | null)?.learn_progress ?? [];
    const lastVisit = null;

    if (progress.length > 0) {
      const lastModule = progress[progress.length - 1];
      results.push({
        id: "learn-continue",
        hub: "learn",
        title: "Continue learning",
        subtitle: `Last: ${lastModule.replace(/-/g, " ")}`,
        link: "/learn-hub",
        icon: "ri-book-open-line",
        color: "var(--color-learn)",
        timestamp: lastVisit ?? new Date().toISOString(),
        badge: `${progress.length} completed`,
      });
    }

    // 2. Unanswered community questions
    const { data: myQuestions } = await supabase
      .from("community_questions")
      .select("id, title, created_at, answer_count")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(3);

    const unanswered = (myQuestions ?? []).filter((q) => (q.answer_count as number ?? 0) === 0);
    if (unanswered.length > 0) {
      results.push({
        id: "community-qa",
        hub: "community",
        title: `${unanswered.length} question${unanswered.length === 1 ? "" : "s"} waiting for answers`,
        subtitle: unanswered[0].title as string,
        link: "/community-hub?tab=qa",
        icon: "ri-question-answer-line",
        color: "var(--color-build)",
        timestamp: unanswered[0].created_at as string,
        badge: `${unanswered.length} pending`,
      });
    }

    // 3. Incomplete build wizard
    const { data: setups } = await supabase
      .from("saved_systems")
      .select("id, name, system_type, voltage, saved_at")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("saved_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (setups && (!setups.voltage || !setups.system_type)) {
      results.push({
        id: "build-continue",
        hub: "build",
        title: "Complete your rig setup",
        subtitle: setups.name as string || "Unnamed build",
        link: "/components",
        icon: "ri-tools-line",
        color: "var(--color-success)",
        timestamp: setups.saved_at as string,
        badge: "Incomplete",
      });
    }

    // 4. Upcoming trips
    const { data: trips } = await supabase
      .from("trips")
      .select("id, name, start_date")
      .eq("user_id", user.id)
      .gte("start_date", new Date().toISOString())
      .order("start_date")
      .limit(1)
      .maybeSingle();

    if (trips) {
      const days = Math.ceil((new Date(trips.start_date as string).getTime() - Date.now()) / 86400000);
      results.push({
        id: "trip-upcoming",
        hub: "travel",
        title: trips.name as string || "Upcoming trip",
        subtitle: `In ${days} day${days === 1 ? "" : "s"} — check your system`,
        link: "/trip-mode",
        icon: "ri-road-map-line",
        color: "var(--color-travel)",
        timestamp: trips.start_date as string,
        badge: days <= 3 ? "Soon" : undefined,
      });
    }

    // 5. Open support tickets
    const { data: openTickets } = await supabase
      .from("support_tickets")
      .select("id, category, updated_at")
      .eq("user_id", user.id)
      .eq("status", "open")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (openTickets) {
      results.push({
        id: "support-ticket",
        hub: "support",
        title: "Open support ticket",
        subtitle: openTickets.category as string,
        link: "/support-hub?tab=tickets",
        icon: "ri-ticket-line",
        color: "var(--color-danger)",
        timestamp: openTickets.updated_at as string,
        badge: "Open",
      });
    }

    return results.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 4);
  }, [user]);

  const load = useCallback(async () => {
    setLoading(true);
    const items = await buildItems();
    setItems(items);
    setLoading(false);
  }, [buildItems]);

  useEffect(() => {
    if (!user) return;
    load();
  }, [user, load]);

  // Don't show on certain pages
  const hideOnPaths = ["/auth"];
  if (hideOnPaths.includes(location.pathname)) return null;
  if (dismissed || items.length === 0) return null;

  return (
    <FadeIn delay={200} duration={400}>
      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-4">
        <div className="rounded-2xl p-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
                <i className="ri-time-line text-xs" style={{ color: "var(--color-build)" }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Continue where you left off</p>
            </div>
            <button
              onClick={() => setDismissed(true)}
              className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-all"
              style={{ color: "var(--color-ink-faint)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
            >
              <i className="ri-close-line text-xs" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {items.map((item) => {
              const meta = HUB_COLORS[item.hub];
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.link)}
                  className="flex items-start gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
                  style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${meta.color} 25%, var(--color-border))`; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border)"; }}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}10` }}>
                    <i className={`${item.icon} text-xs`} style={{ color: meta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold leading-snug" style={{ color: "var(--color-ink)" }}>{item.title}</p>
                    <p className="text-[10px] mt-0.5 leading-relaxed line-clamp-1" style={{ color: "var(--color-ink-faint)" }}>{item.subtitle}</p>
                    {item.badge && (
                      <span className="inline-block mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${meta.color}10`, color: meta.color }}>
                        {item.badge}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </FadeIn>
  );
}