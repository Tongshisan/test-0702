import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

interface HubWidgetData {
  learn: { visitedCount: number; totalCount: number; lastSection: string | null };
  community: { unreadPosts: number; hotTopic: string | null };
  travel: { upcomingTrip: string | null; tripDays: number | null };
  support: { openTickets: number; lastFaultCode: string | null };
}

export default function DashboardHubWidgets() {
  const { user } = useAuth();
  const [data, setData] = useState<HubWidgetData>({
    learn: { visitedCount: 0, totalCount: 0, lastSection: null },
    community: { unreadPosts: 0, hotTopic: null },
    travel: { upcomingTrip: null, tripDays: null },
    support: { openTickets: 0, lastFaultCode: null },
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    const load = async () => {
      try {
        // Learn progress from localStorage
        let visitedCount = 0;
        let totalCount = 0;
        let lastSection: string | null = null;
        try {
          const raw = localStorage.getItem("learn_section_progress_v1");
          if (raw) {
            const parsed = safeParseJson(raw, {} as Record<string, string[]>);
            const allSections = Object.values(parsed).flat();
            visitedCount = allSections.length;
            totalCount = 50; // Approximate total
            const lastPage = Object.keys(parsed).pop();
            if (lastPage) lastSection = lastPage.replace(/^\//, "").replace(/-/g, " ");
          }
        } catch { /* ignore */ }

        // Community stats
        const { count: unreadCount } = await supabase
          .from("community_posts")
          .select("*", { count: "exact", head: true })
          .eq("is_published", true)
          .gt("created_at", new Date(Date.now() - 7 * 86400000).toISOString());

        // Travel
        const { data: tripData } = await supabase
          .from("trips")
          .select("name, start_date")
          .eq("user_id", user.id)
          .gte("start_date", new Date().toISOString())
          .order("start_date")
          .limit(1)
          .maybeSingle();

        // Support tickets
        const { count: ticketCount } = await supabase
          .from("support_tickets")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .in("status", ["open", "in_progress"]);

        setData({
          learn: { visitedCount, totalCount, lastSection },
          community: { unreadPosts: unreadCount ?? 0, hotTopic: "LiFePO4 vs AGM" },
          travel: {
            upcomingTrip: tripData?.name ?? null,
            tripDays: tripData?.start_date
              ? Math.ceil((new Date(tripData.start_date).getTime() - Date.now()) / 86400000)
              : null,
          },
          support: { openTickets: ticketCount ?? 0, lastFaultCode: null },
        });
      } catch { /* ignore */ }
      setLoading(false);
    };

    load();
  }, [user]);

  if (!user) return null;

  const widgets = [
    {
      id: "learn",
      label: "Learn",
      icon: "ri-book-open-line",
      color: "var(--color-learn)",
      to: "/learn-hub",
      stat: `${data.learn.visitedCount}/${data.learn.totalCount}`,
      statLabel: "modules",
      detail: data.learn.lastSection
        ? `Last: ${data.learn.lastSection}`
        : "Start your learning path",
    },
    {
      id: "community",
      label: "Community",
      icon: "ri-group-line",
      color: "var(--color-warning)",
      to: "/community-hub",
      stat: data.community.unreadPosts > 0 ? String(data.community.unreadPosts) : "—",
      statLabel: "new this week",
      detail: data.community.hotTopic
        ? `Hot: ${data.community.hotTopic}`
        : "Join the conversation",
    },
    {
      id: "travel",
      label: "Travel",
      icon: "ri-route-line",
      color: "var(--color-build)",
      to: "/travel",
      stat: data.travel.upcomingTrip
        ? `${data.travel.tripDays ?? 0}d`
        : "—",
      statLabel: data.travel.upcomingTrip ? "until trip" : "no trips",
      detail: data.travel.upcomingTrip
        ? `Next: ${data.travel.upcomingTrip}`
        : "Plan your next adventure",
    },
    {
      id: "support",
      label: "Support",
      icon: "ri-customer-service-2-line",
      color: "var(--color-build)",
      to: "/support-hub",
      stat: data.support.openTickets > 0 ? String(data.support.openTickets) : "—",
      statLabel: "open tickets",
      detail: data.support.openTickets > 0
        ? `${data.support.openTickets} ticket${data.support.openTickets !== 1 ? "s" : ""} need attention`
        : "All clear — ask Watt if needed",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {widgets.map((w) => (
        <Link
          key={w.id}
          to={w.to}
          className="flex flex-col p-4 rounded-xl border transition-all cursor-pointer group"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${w.color}12` }}>
              <i className={`${w.icon} text-xs`} style={{ color: w.color }} />
            </div>
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{w.label}</span>
          </div>
          <div className="flex items-baseline gap-1 mb-1">
            <span className="text-lg font-black" style={{ color: w.color }}>{w.stat}</span>
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{w.statLabel}</span>
          </div>
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{w.detail}</p>
          <div className="flex items-center gap-1 mt-auto pt-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <span className="text-[10px] font-bold" style={{ color: w.color }}>Open</span>
            <i className="ri-arrow-right-line text-[10px]" style={{ color: w.color }} />
          </div>
        </Link>
      ))}
    </div>
  );
}