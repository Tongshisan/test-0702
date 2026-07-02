import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

interface ActivityItem {
  id: string;
  type: "learn" | "community" | "support" | "travel" | "build";
  title: string;
  detail: string;
  timestamp: string;
  link: string;
  icon: string;
  color: string;
}

const TYPE_CONFIG: Record<ActivityItem["type"], { icon: string; color: string; label: string }> = {
  learn:     { icon: "ri-book-open-line",     color: "var(--color-learn)", label: "Learn" },
  community: { icon: "ri-group-line",         color: "#e8a020",              label: "Community" },
  support:   { icon: "ri-customer-service-2-line", color: "var(--color-build)", label: "Support" },
  travel:    { icon: "ri-road-map-line",      color: "#f97316",              label: "Travel" },
  build:     { icon: "ri-tools-line",         color: "#0891b2",              label: "Build" },
};

function formatTimeAgo(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en", { day: "numeric", month: "short" });
}

export default function UnifiedActivityTimeline({ limit = 8 }: { limit?: number }) {
  const { user } = useAuth();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ActivityItem["type"] | "all">("all");

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    const load = async () => {
      setLoading(true);
      try {
        const [postsRes, ticketsRes, tripsRes, learnRes] = await Promise.all([
          supabase.from("community_posts").select("id, title, post_type, created_at").eq("user_id", user.id).eq("is_published", true).order("created_at", { ascending: false }).limit(limit),
          supabase.from("support_tickets").select("id, category, description, status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(limit),
          supabase.from("trips").select("id, name, status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(limit),
          // Learn progress from localStorage
          Promise.resolve().then(() => {
            try {
              const raw = localStorage.getItem("learn_section_progress_v1");
              if (!raw) return [];
              const parsed = safeParseJson(raw, {} as Record<string, string[]>);
              return Object.entries(parsed).flatMap(([page, sections]) =>
                sections.map((s) => ({
                  id: `learn-${page}-${s}`,
                  type: "learn" as const,
                  title: `Read ${s.replace(/-/g, " ")}`,
                  detail: page.replace(/^\//, "").replace(/-/g, " "),
                  timestamp: new Date().toISOString(), // localStorage has no timestamp
                  link: `${page}#${s}`,
                }))
              );
            } catch { return []; }
          }),
        ]);

        const items: ActivityItem[] = [];

        (postsRes.data ?? []).forEach((p) => {
          items.push({
            id: `post-${p.id}`,
            type: "community",
            title: p.title as string,
            detail: `Posted to ${p.post_type as string}`,
            timestamp: p.created_at as string,
            link: "/community-hub",
            ...TYPE_CONFIG.community,
          });
        });

        (ticketsRes.data ?? []).forEach((t) => {
          items.push({
            id: `ticket-${t.id}`,
            type: "support",
            title: t.category as string,
            detail: t.description as string,
            timestamp: t.created_at as string,
            link: "/support-hub?tab=tickets",
            ...TYPE_CONFIG.support,
          });
        });

        (tripsRes.data ?? []).forEach((trip) => {
          items.push({
            id: `trip-${trip.id}`,
            type: "travel",
            title: trip.name as string,
            detail: `Trip ${trip.status as string}`,
            timestamp: trip.created_at as string,
            link: "/trip-planner",
            ...TYPE_CONFIG.travel,
          });
        });

        (learnRes ?? []).forEach((l: ActivityItem) => {
          items.push({ ...l, ...TYPE_CONFIG.learn });
        });

        // Sort by timestamp desc
        items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setActivities(items.slice(0, limit));
      } catch {
        setActivities([]);
      }
      setLoading(false);
    };

    load();
  }, [user, limit]);

  const filtered = filter === "all" ? activities : activities.filter((a) => a.type === filter);

  if (!user) return null;

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "#e8e3da" }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(45,106,79,0.08)" }}>
            <i className="ri-time-line text-xs" style={{ color: "var(--color-learn)" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Recent Activity</p>
        </div>
        <div className="flex items-center gap-1">
          {(["all", "learn", "community", "support", "travel"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="text-[9px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all"
              style={filter === f
                ? { background: "var(--color-learn)", color: "#fff" }
                : { background: "#f0ece4", color: "#6b7c6e" }
              }
            >
              {f === "all" ? "All" : TYPE_CONFIG[f as ActivityItem["type"]].label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-4 space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-10 rounded-lg animate-pulse" style={{ background: "#f0ece4" }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-center">
          <i className="ri-time-line text-lg mb-2" style={{ color: "#c0c8c2" }} />
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>No recent activity yet</p>
          <p className="text-[10px] mt-1" style={{ color: "#a0b0a4" }}>Your activity across Learn, Community, Support and Travel will appear here</p>
        </div>
      ) : (
        <div className="flex flex-col">
          {filtered.map((item) => (
            <Link
              key={item.id}
              to={item.link}
              className="flex items-center gap-3 px-4 py-3 transition-all cursor-pointer group"
              style={{ borderBottom: "1px solid #f0ece4" }}
            >
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: `${item.color}12` }}
              >
                <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{item.title}</p>
                <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>{item.detail}</p>
              </div>
              <span className="text-[9px] flex-shrink-0" style={{ color: "#a0b0a4" }}>{formatTimeAgo(item.timestamp)}</span>
              <i className="ri-arrow-right-s-line text-xs flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "#a0b0a4" }} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}