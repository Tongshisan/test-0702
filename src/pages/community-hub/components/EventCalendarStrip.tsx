import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import CreateEventModal from "@/pages/community-hub/components/CreateEventModal";

interface CalendarEvent {
  id: string;
  type: "ama" | "meetup" | "livestream" | "workshop";
  title: string;
  host: string;
  date: string;
  time: string;
  timezone: string;
  attendees: number;
  maxAttendees?: number;
  isLive?: boolean;
}

const TYPE_META: Record<string, { label: string; icon: string; color: string; bg: string }> = {
  ama:        { label: "AMA",        icon: "ri-mic-line",              color: "var(--color-build)", bg: "color-mix(in srgb, var(--color-build) 10%, transparent)" },
  livestream: { label: "Live",       icon: "ri-live-line",             color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)" },
  meetup:     { label: "Meetup",     icon: "ri-map-pin-user-line",    color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)" },
  workshop:   { label: "Workshop",   icon: "ri-presentation-line",      color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 10%, transparent)" },
};

function formatDateShort(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric" });
}

function daysUntil(dateStr: string): number {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

function isEventLive(start: string, end: string | null): boolean {
  const now = Date.now();
  return now >= new Date(start).getTime() && (end ? now <= new Date(end).getTime() : true);
}

export default function EventCalendarStrip() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasFetched, setHasFetched] = useState(false);
  const [scrollRef, setScrollRef] = useState<HTMLDivElement | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchEvents() {
      setLoading(true);
      try {
        const now = new Date().toISOString();
        const { data } = await supabase
          .from("community_events")
          .select("*, profiles:profiles(id, display_name)")
          .gte("start_date", now)
          .order("start_date", { ascending: true })
          .limit(10);

        if (cancelled) return;

        if (data && data.length > 0) {
          const mapped: CalendarEvent[] = data.map((e: unknown) => {
            const row = e as {
              id: string;
              event_type: string;
              title: string;
              start_date: string;
              end_date: string | null;
              rsvp_count: number | null;
              max_capacity: number | null;
              profiles: { display_name: string | null } | null;
            };
            const profileName = row.profiles?.display_name ?? "Community member";
            return {
              id: row.id,
              type: (row.event_type as CalendarEvent["type"]) ?? "ama",
              title: row.title,
              host: profileName,
              date: row.start_date.split("T")[0],
              time: new Date(row.start_date).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" }),
              timezone: "AEDT",
              attendees: row.rsvp_count ?? 0,
              maxAttendees: row.max_capacity ?? undefined,
              isLive: isEventLive(row.start_date, row.end_date),
            };
          });
          setEvents(mapped);
        } else {
          setEvents([]);
        }
      } catch (err) {
        console.error("[EventCalendarStrip] Fetch error:", err);
        setEvents([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setHasFetched(true);
        }
      }
    }

    fetchEvents();
    return () => { cancelled = true; };
  }, []);

  const scroll = (dir: "left" | "right") => {
    if (!scrollRef) return;
    const amount = 320;
    scrollRef.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  };

  // Loading skeleton
  if (loading) {
    return (
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <i className="ri-calendar-event-line text-sm" style={{ color: "var(--color-build)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Upcoming Events</span>
          </div>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {[1, 2].map((i) => (
            <div key={i} className="flex-shrink-0 w-[280px] h-[120px] rounded-xl border skeleton-shimmer" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }} />
          ))}
        </div>
      </div>
    );
  }

  // No events — show CTA
  if (hasFetched && events.length === 0) {
    return (
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <i className="ri-calendar-event-line text-sm" style={{ color: "var(--color-build)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Upcoming Events</span>
          </div>
          <Link
            to="/community-hub?tab=events"
            className="text-[11px] font-bold cursor-pointer whitespace-nowrap"
            style={{ color: "var(--color-learn)" }}
          >
            View all →
          </Link>
        </div>
        <div
          className="flex items-center gap-4 px-5 py-4 rounded-xl border border-dashed"
          style={{ background: "color-mix(in srgb, var(--color-build) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-build) 20%, transparent)" }}
        >
          <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
            <i className="ri-calendar-event-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>No upcoming events just yet</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Want to host an AMA, workshop, or meetup? Be the first!</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-circle-line" />Host an Event
          </button>
        </div>
        <CreateEventModal open={showCreateModal} onClose={() => setShowCreateModal(false)} />
      </div>
    );
  }

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <i className="ri-calendar-event-line text-sm" style={{ color: "var(--color-build)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Upcoming Events</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
            {events.length} upcoming
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => scroll("left")}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-arrow-left-s-line text-sm" />
          </button>
          <button
            onClick={() => scroll("right")}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-arrow-right-s-line text-sm" />
          </button>
          <Link
            to="/community-hub?tab=events"
            className="text-[11px] font-bold ml-2 cursor-pointer whitespace-nowrap"
            style={{ color: "var(--color-learn)" }}
          >
            View all →
          </Link>
        </div>
      </div>

      <div
        ref={setScrollRef}
        className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide"
        style={{ scrollSnapType: "x mandatory" }}
      >
        {events.map((evt) => {
          const meta = TYPE_META[evt.type] ?? TYPE_META.ama;
          const days = daysUntil(evt.date);
          const isSoon = days <= 2 && days >= 0 && !evt.isLive;

          return (
            <Link
              to={`/community-hub?tab=events`}
              key={evt.id}
              className="flex-shrink-0 w-[280px] rounded-xl border overflow-hidden transition-all cursor-pointer"
              style={{
                background: "var(--color-card)",
                borderColor: evt.isLive ? "color-mix(in srgb, var(--color-danger) 30%, transparent)" : isSoon ? "color-mix(in srgb, var(--color-build) 30%, transparent)" : "var(--color-border)",
                scrollSnapAlign: "start",
              }}
            >
              <div className="h-1" style={{ background: evt.isLive ? "var(--color-danger)" : meta.color }} />
              <div className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: meta.bg }}>
                    <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: meta.bg, color: meta.color }}>
                      {meta.label}
                    </span>
                    {evt.isLive && (
                      <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)", color: "var(--color-danger)" }}>
                        <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-danger)" }} />
                        LIVE NOW
                      </span>
                    )}
                    {isSoon && !evt.isLive && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)", color: "var(--color-build)" }}>
                        In {days} day{days !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>

                <h4 className="text-xs font-bold leading-snug mb-1" style={{ color: "var(--color-ink)" }}>{evt.title}</h4>
                <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-muted)" }}>with {evt.host}</p>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-calendar-line text-[9px]" />
                    {formatDateShort(evt.date)} · {evt.time}
                  </span>
                  <span className="text-[10px] flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-group-line text-[9px]" />
                    {evt.attendees}{evt.maxAttendees ? `/${evt.maxAttendees}` : ""}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <CreateEventModal open={showCreateModal} onClose={() => setShowCreateModal(false)} />
    </div>
  );
}