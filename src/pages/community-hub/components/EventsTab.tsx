import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import CreateEventModal from "@/pages/community-hub/components/CreateEventModal";

interface EventItem {
  id: string;
  type: "ama" | "meetup" | "livestream" | "workshop";
  title: string;
  description: string;
  host: string;
  hostAvatar: string;
  hostBadge: string;
  date: string;
  time: string;
  timezone: string;
  duration: string;
  attendees: number;
  maxAttendees?: number;
  tags: string[];
  status: "upcoming" | "live" | "past";
  recordingUrl?: string;
  isRegistered?: boolean;
}

const TYPE_META: Record<string, { label: string; icon: string; color: string; bg: string }> = {
  ama:        { label: "AMA",        icon: "ri-mic-line",              color: "var(--color-build)", bg: "color-mix(in srgb, var(--color-build) 10%, transparent)" },
  livestream: { label: "Live Build", icon: "ri-live-line",             color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)" },
  meetup:     { label: "Meetup",     icon: "ri-map-pin-user-line",    color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)" },
  workshop:   { label: "Workshop",   icon: "ri-presentation-line",    color: "var(--color-info)", bg: "color-mix(in srgb, var(--color-info) 10%, transparent)" },
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
}

function daysUntil(dateStr: string): number {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

function isEventLive(start: string, end: string | null): boolean {
  const now = Date.now();
  return now >= new Date(start).getTime() && (end ? now <= new Date(end).getTime() : true);
}

function isEventSoon(start: string): boolean {
  const days = daysUntil(start);
  return days <= 3 && days >= 0;
}

function getDurationMinutes(start: string, end: string | null): number {
  if (!end) return 60;
  return Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
}

export default function EventsTab() {
  const [filter, setFilter] = useState<"all" | "upcoming" | "past">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasFetched, setHasFetched] = useState(false);
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchEvents() {
      setLoading(true);
      try {
        const now = new Date().toISOString();
        const { data: upcoming } = await supabase
          .from("community_events")
          .select("*, profiles:profiles(id, display_name)")
          .gte("start_date", now)
          .order("start_date", { ascending: true })
          .limit(20);

        const { data: past } = await supabase
          .from("community_events")
          .select("*, profiles:profiles(id, display_name)")
          .lt("start_date", now)
          .order("start_date", { ascending: false })
          .limit(10);

        if (cancelled) return;

        const all: EventItem[] = [];

        const processEvents = (rows: unknown[]) => {
          rows.forEach((row: unknown) => {
            const e = row as {
              id: string;
              event_type: string;
              title: string;
              description: string | null;
              start_date: string;
              end_date: string | null;
              max_capacity: number | null;
              rsvp_count: number | null;
              tags: string[] | null;
              is_public: boolean | null;
              status: string | null;
              profiles: { display_name: string | null } | null;
            };
            const start = e.start_date;
            const end = e.end_date ?? null;
            const live = isEventLive(start, end);
            const pastEvent = new Date(start).getTime() < Date.now();
            const profileName = e.profiles?.display_name ?? "Community member";
            const durationMins = getDurationMinutes(start, end);

            all.push({
              id: e.id,
              type: (e.event_type as EventItem["type"]) ?? "ama",
              title: e.title,
              description: e.description ?? "",
              host: profileName,
              hostAvatar: profileName.slice(0, 2).toUpperCase(),
              hostBadge: "Member",
              date: start.split("T")[0],
              time: new Date(start).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" }),
              timezone: "AEDT",
              duration: formatDuration(durationMins),
              attendees: e.rsvp_count ?? 0,
              maxAttendees: e.max_capacity ?? undefined,
              tags: e.tags ?? [],
              status: live ? "live" : pastEvent ? "past" : "upcoming",
              isRegistered: false,
            });
          });
        };

        processEvents(upcoming ?? []);
        processEvents(past ?? []);

        setEvents(all);
      } catch (err) {
        console.error("[EventsTab] Fetch error:", err);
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

  const filtered = events.filter((e) => {
    if (filter !== "all" && e.status !== filter) return false;
    if (typeFilter !== "all" && e.type !== typeFilter) return false;
    return true;
  });

  const upcoming = events.filter((e) => e.status === "upcoming" || e.status === "live");
  const past = events.filter((e) => e.status === "past");

  const handleRegister = (id: string) => {
    setEvents((prev) => prev.map((e) => e.id === id ? { ...e, isRegistered: !e.isRegistered, attendees: e.isRegistered ? e.attendees - 1 : e.attendees + 1 } : e));
  };

  // Loading
  if (loading) {
    return (
      <div className="flex flex-col gap-5">
        <div>
          <div className="h-4 w-32 skeleton-shimmer mb-2" />
          <div className="h-3 w-64 skeleton-shimmer" />
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border p-4 skeleton-shimmer" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <div className="h-4 w-3/4 mb-3" />
            <div className="h-3 w-full mb-2" />
            <div className="h-3 w-5/6" />
          </div>
        ))}
      </div>
    );
  }

  // No events at all
  if (hasFetched && events.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Member Events</p>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>AMAs, live rig builds, meetups, and workshops — learn from members in real time</p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed" style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}>
            <i className="ri-calendar-event-line text-2xl" style={{ color: "var(--color-build)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No events yet — be the first to host one</p>
          <p className="text-xs max-w-md mb-4" style={{ color: "var(--color-ink-muted)" }}>
            Events go here once community members schedule them. Want to run an AMA about your build, host a workshop, or organise a local meetup?
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-build)", color: "#fff" }}
            >
              <i className="ri-add-circle-line" />Host an Event
            </button>
          </div>
        </div>

        <CreateEventModal open={showCreateModal} onClose={() => setShowCreateModal(false)} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Member Events</p>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>AMAs, live rig builds, meetups, and workshops — learn from members in real time</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-circle-line text-[10px]" />Host Event
          </button>
          {(["all", "upcoming", "past"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={filter === f
                ? { background: "var(--color-learn-12)", color: "var(--color-learn)", border: "1px solid var(--color-learn-30)" }
                : { background: "var(--color-card)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }
              }
            >
              {f === "all" ? "All Events" : f === "upcoming" ? `Upcoming (${upcoming.length})` : `Past (${past.length})`}
            </button>
          ))}
        </div>
      </div>

      {/* Type filter chips */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setTypeFilter("all")}
          className="px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
          style={typeFilter === "all"
            ? { background: "var(--color-surface-muted)", color: "var(--color-ink)", border: "1px solid var(--color-surface-border)" }
            : { background: "var(--color-card)", color: "var(--color-ink-faint)", border: "1px solid var(--color-surface-border)" }
          }
        >
          All Types
        </button>
        {Object.entries(TYPE_META).map(([key, meta]) => (
          <button
            key={key}
            onClick={() => setTypeFilter(key)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={typeFilter === key
              ? { background: meta.bg, color: meta.color, border: `1px solid ${meta.color}30` }
              : { background: "var(--color-card)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }
            }
          >
            <i className={`${meta.icon} text-[10px]`} />
            {meta.label}
          </button>
        ))}
      </div>

      {/* Events list */}
      <div className="flex flex-col gap-3">
        {filtered.map((evt) => {
          const meta = TYPE_META[evt.type] ?? TYPE_META.ama;
          const isExpanded = expandedEvent === evt.id;
          const days = daysUntil(evt.date);
          const isSoon = isEventSoon(evt.date) && (evt.status === "upcoming" || evt.status === "live");

          return (
            <div
              key={evt.id}
              className="rounded-xl border overflow-hidden transition-all"
              style={{ background: "var(--color-card)", borderColor: isSoon ? "color-mix(in srgb, var(--color-build) 30%, transparent)" : "var(--color-border)" }}
            >
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: meta.bg }}>
                    <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.color}25` }}>
                        {meta.label}
                      </span>
                      {(evt.status === "upcoming" || evt.status === "live") && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${evt.status === "live" ? "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)] border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]" : isSoon ? "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" : "bg-[var(--color-success)]/10 text-[var(--color-success)] border border-[var(--color-success)]/20"}`}>
                          {evt.status === "live" ? "LIVE NOW" : isSoon ? `In ${days} day${days !== 1 ? "s" : ""}` : "Upcoming"}
                        </span>
                      )}
                      {evt.status === "past" && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }}>
                          Past Event
                        </span>
                      )}
                      {evt.maxAttendees && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}>
                          {evt.attendees}/{evt.maxAttendees} attending
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold leading-snug mb-1" style={{ color: "var(--color-ink)" }}>{evt.title}</h3>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{evt.description}</p>

                    <div className="flex items-center gap-2 mt-2">
                      <div className="w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-black text-white flex-shrink-0" style={{ background: "var(--color-build)" }}>
                        {evt.hostAvatar}
                      </div>
                      <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{evt.host}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-build-10)", color: "var(--color-build)", border: "1px solid var(--color-build-20)" }}>
                        {evt.hostBadge}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 mt-2 flex-wrap">
                      <span className="text-[11px] flex items-center gap-1" style={{ color: "var(--color-ink-muted)" }}>
                        <i className="ri-calendar-line text-[10px]" />
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }}>
                          {formatDate(evt.date)}
                        </span>
                      </span>
                      <span className="text-[11px] flex items-center gap-1" style={{ color: "var(--color-ink-muted)" }}>
                        <i className="ri-time-line text-[10px]" />
                        {evt.duration}
                      </span>
                      <span className="text-[11px] flex items-center gap-1" style={{ color: "var(--color-ink-muted)" }}>
                        <i className="ri-group-line text-[10px]" />
                        {evt.attendees} attending
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 mt-2">
                      {evt.tags.map((tag) => (
                        <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{tag}</span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-3 pt-3" style={{ borderTop: "1px solid var(--color-border)" }}>
                  {(evt.status === "upcoming" || evt.status === "live") && (
                    <button
                      onClick={() => handleRegister(evt.id)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                      style={evt.isRegistered
                        ? { background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }
                        : { background: "var(--color-build)", color: "var(--color-card)" }
                      }
                    >
                      <i className={`${evt.isRegistered ? "ri-check-line" : "ri-calendar-check-line"} text-[10px]`} />
                      {evt.isRegistered ? "Registered" : "Register"}
                    </button>
                  )}
                  {evt.status === "past" && evt.recordingUrl && (
                    <a href={evt.recordingUrl} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn-10)", color: "var(--color-learn)", border: "1px solid var(--color-learn-20)" }}>
                      <i className="ri-play-circle-line text-[10px]" />
                      Watch Recording
                    </a>
                  )}
                  <button
                    onClick={() => setExpandedEvent(isExpanded ? null : evt.id)}
                    className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                  >
                    <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[10px]`} />
                    {isExpanded ? "Less" : "More info"}
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="px-4 pb-4 pt-2" style={{ borderTop: "1px solid var(--color-border)", background: "var(--color-surface-subtle)" }}>
                  <div className="flex flex-col gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--color-ink-faint)" }}>What to expect</p>
                      <ul className="flex flex-col gap-1">
                        {evt.type === "ama" && [
                          "Submit your question ahead of time or ask live",
                          "Host will answer with specific numbers and component recommendations",
                          "Recording available to all registered attendees after the event",
                        ].map((item, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs" style={{ color: "var(--color-ink-muted)" }}>
                            <i className="ri-check-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
                            {item}
                          </li>
                        ))}
                        {evt.type === "livestream" && [
                          "Real-time build with live chat Q&A",
                          "Host explains every decision as they make it",
                          "Chat replay saved with the recording",
                        ].map((item, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs" style={{ color: "var(--color-ink-muted)" }}>
                            <i className="ri-check-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
                            {item}
                          </li>
                        ))}
                        {evt.type === "meetup" && [
                          "Casual — no formal presentation",
                          "Bring photos of your rig to share",
                          "Installer recommendations and local tips",
                        ].map((item, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs" style={{ color: "var(--color-ink-muted)" }}>
                            <i className="ri-check-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
                            {item}
                          </li>
                        ))}
                        {evt.type === "workshop" && [
                          "Structured session with worksheets",
                          "Bring your own specs for live review",
                          "Recording and materials provided after",
                        ].map((item, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs" style={{ color: "var(--color-ink-muted)" }}>
                            <i className="ri-check-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "1px dashed var(--color-border)" }}>
          <i className="ri-calendar-event-line text-3xl mb-3" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No events in this category</p>
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Check back soon — new events added regularly.</p>
        </div>
      )}

      <CreateEventModal open={showCreateModal} onClose={() => setShowCreateModal(false)} />
    </div>
  );
}