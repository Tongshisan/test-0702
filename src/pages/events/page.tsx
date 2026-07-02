import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface CommunityEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  start_date: string;
  end_date: string | null;
  max_capacity: number | null;
  rsvp_count: number;
  photo_url: string | null;
  tags: string[];
  status: string;
}

const EVENT_TYPE_META: Record<string, { icon: string; color: string; label: string }> = {
  build_day: { icon: "ri-hammer-line", color: "var(--color-success)", label: "Build Day" },
  meetup: { icon: "ri-group-line", color: "#0891b2", label: "Meetup" },
  workshop: { icon: "ri-presentation-line", color: "#8b5cf6", label: "Workshop" },
  camping_trip: { icon: "ri-tent-line", color: "var(--color-warning)", label: "Camping Trip" },
  group_buy: { icon: "ri-shopping-basket-line", color: "#e8a020", label: "Group Buy" },
  skill_share: { icon: "ri-graduation-cap-line", color: "#ec4899", label: "Skill Share" },
};

function formatDateRange(start: string, end: string | null): string {
  const s = new Date(start);
  const e = end ? new Date(end) : null;
  const fmt = (d: Date) => d.toLocaleDateString("en", { month: "short", day: "numeric", year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined });
  if (!e || s.toDateString() === e.toDateString()) return fmt(s);
  return `${fmt(s)} – ${fmt(e)}`;
}

function daysUntil(start: string): number {
  return Math.ceil((new Date(start).getTime() - Date.now()) / 86400000);
}

function EventCard({ event }: { event: CommunityEvent }) {
  const meta = EVENT_TYPE_META[event.event_type] ?? EVENT_TYPE_META.meetup;
  const days = daysUntil(event.start_date);
  const isSoon = days >= 0 && days <= 7;
  const isPast = days < 0;

  return (
    <div className="rounded-2xl border overflow-hidden flex flex-col" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      {event.photo_url && (
        <div className="w-full h-36 overflow-hidden">
          <img src={event.photo_url} alt={event.title} className="w-full h-full object-cover object-top" loading="lazy" />
        </div>
      )}
      <div className="p-4 flex flex-col gap-2.5 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: `${meta.color}12`, color: meta.color, border: `1px solid ${meta.color}25` }}>
            <i className={`${meta.icon} text-[8px] mr-0.5`} />{meta.label}
          </span>
          {isSoon && !isPast && (
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#ef444412", color: "#ef4444", border: "1px solid #ef444425" }}>
              {days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}
            </span>
          )}
          {isPast && (
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#a0b0a412", color: "#a0b0a4", border: "1px solid #a0b0a425" }}>Past</span>
          )}
        </div>
        <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{event.title}</h3>
        {event.description && (
          <p className="text-[11px] line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{event.description}</p>
        )}
        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "#a0b0a4" }}>
          <i className="ri-map-pin-line" />
          {event.location_name}
        </div>
        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "#a0b0a4" }}>
          <i className="ri-calendar-line" />
          {formatDateRange(event.start_date, event.end_date)}
        </div>
        {event.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {event.tags.map((tag) => (
              <span key={tag} className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "#f5f2ec", color: "#7a8a7c" }}>{tag}</span>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between mt-auto pt-2">
          <span className="text-[10px] font-semibold" style={{ color: "#7a8a7c" }}>
            <i className="ri-user-line mr-0.5" />{event.rsvp_count}{event.max_capacity ? ` / ${event.max_capacity}` : ""} going
          </span>
          <Link to={`/event-check-in?event=${event.id}`} className="text-[11px] font-bold cursor-pointer whitespace-nowrap" style={{ color: meta.color }}>
            Details <i className="ri-arrow-right-line text-[10px]" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function EventsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    const load = async () => {
      let q = supabase
        .from("community_events")
        .select("*")
        .eq("is_public", true)
        .eq("status", "active")
        .order("start_date", { ascending: true });
      if (filter !== "all") q = q.eq("event_type", filter);
      const { data, error } = await q;
      if (!error && data) {
        setEvents(data.map((e) => e as unknown as CommunityEvent));
      }
      setLoading(false);
    };
    load();
  }, [filter]);

  return (
    <PageShell
      seoTitle="Events & Meetups — Off-Grid Builder Community | DIY Off-Grid Advisor"
      seoDescription="Find build days, workshops, camping trips, and meetups with other off-grid members in your area."
      seoKeywords="off-grid events, van life meetup, builder workshop, camping trip"
      canonical="/events"
    >
      <div>
        {/* Hero */}
        <div className="border-b py-10 px-6" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderColor: "#e0dbd0" }}>
          <div className="max-w-5xl mx-auto flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-full" style={{ background: "#0891b212", color: "#0891b2", border: "1px solid #0891b225" }}>Community</span>
              </div>
              <h1 className="text-3xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Events & Meetups</h1>
              <p className="text-sm max-w-lg" style={{ color: "var(--color-ink-muted)" }}>
                Build days, workshops, camping trips, and meetups with other off-grid members.
              </p>
            </div>
            {user && (
              <button
                onClick={() => navigate("/create-event")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-success)" }}
              >
                <i className="ri-add-line text-sm" />Host an Event
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex gap-2 mt-6 flex-wrap">
            {[{ id: "all", label: "All" }, { id: "build_day", label: "Build Days" }, { id: "meetup", label: "Meetups" }, { id: "workshop", label: "Workshops" }, { id: "camping_trip", label: "Trips" }].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                style={filter === f.id ? { background: "var(--color-learn)", color: "#fff" } : { background: "#fff", border: "1px solid #e0dbd0", color: "#6b7c6e" }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="max-w-5xl mx-auto px-6 py-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <i className="ri-loader-4-line text-3xl animate-spin mb-3" style={{ color: "#a0b0a4" }} />
              <p className="text-sm" style={{ color: "#7a8a7c" }}>Loading events...</p>
            </div>
          ) : events.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "2px dashed #e0dbd0" }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e8e3da" }}>
                <i className="ri-calendar-event-line text-2xl" style={{ color: "#c0c8c2" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No events yet</p>
              <p className="text-xs mb-4 max-w-xs" style={{ color: "#9a9a8a" }}>Be the first to host a build day or meetup in your area.</p>
              {user && (
                <button
                  onClick={() => navigate("/create-event")}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-success)" }}
                >
                  Host an Event
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}