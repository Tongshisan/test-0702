import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

const EVENT_TYPES = [
  { id: "build_day", label: "Build Day", icon: "ri-hammer-line", color: "var(--color-success)" },
  { id: "meetup", label: "Meetup", icon: "ri-group-line", color: "#0891b2" },
  { id: "workshop", label: "Workshop", icon: "ri-presentation-line", color: "#8b5cf6" },
  { id: "camping_trip", label: "Camping Trip", icon: "ri-tent-line", color: "var(--color-warning)" },
  { id: "group_buy", label: "Group Buy", icon: "ri-shopping-basket-line", color: "#e8a020" },
  { id: "skill_share", label: "Skill Share", icon: "ri-graduation-cap-line", color: "#ec4899" },
];

const POPULAR_TAGS = ["beginner-friendly", "hands-on", "theory", "tools-provided", "BYO-gear", "family-friendly", "dog-friendly", "weekend", "evening", "free"];

export default function CreateEventPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    event_type: "meetup",
    location_name: "",
    lat: "",
    lng: "",
    start_date: "",
    start_time: "",
    end_date: "",
    end_time: "",
    max_capacity: "",
    tags: [] as string[],
    is_public: true,
  });

  const toggleTag = (tag: string) => {
    setForm((f) => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { setError("You must be signed in to create an event."); return; }
    if (!form.title.trim() || !form.location_name.trim() || !form.start_date || !form.start_time) {
      setError("Title, location, and start date/time are required.");
      return;
    }

    setLoading(true);
    setError(null);

    const start = new Date(`${form.start_date}T${form.start_time}`).toISOString();
    const end = form.end_date && form.end_time
      ? new Date(`${form.end_date}T${form.end_time}`).toISOString()
      : null;

    const { data, error: insertError } = await supabase.from("community_events").insert({
      user_id: user.id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      event_type: form.event_type,
      location_name: form.location_name.trim(),
      lat: form.lat ? Number(form.lat) : null,
      lng: form.lng ? Number(form.lng) : null,
      start_date: start,
      end_date: end,
      max_capacity: form.max_capacity ? Number(form.max_capacity) : null,
      tags: form.tags,
      is_public: form.is_public,
      status: "active",
      rsvp_count: 0,
    }).select("id").single();

    setLoading(false);
    if (insertError) {
      setError(insertError.message);
    } else if (data) {
      navigate(`/event-check-in?event=${data.id}`);
    }
  };

  const inputCls = "w-full border rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand transition-colors";
  const inputStyle = { borderColor: "#e0dbd0", background: "#f8f6f1", color: "#1c2b1e" };

  return (
    <PageShell
      seoTitle="Host an Event — Create a Build Day, Meetup or Workshop"
      seoDescription="Create and host your own off-grid builder event. Build days, workshops, camping trips and meetups."
      seoKeywords="host off-grid event, builder meetup, van life workshop, create event"
      canonical="/create-event"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Community Hub", to: "/community-hub" }, { label: "Create Event" }]}
          title="Create an Event"
          subtitle="Host a build day, workshop, meetup or camping trip for the community."
          badge={{ label: "Host", color: "var(--color-success)", icon: "ri-calendar-event-line" }}
        />
      }
    >
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Event type */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink-muted)" }}>Event Type</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {EVENT_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, event_type: t.id }))}
                    className="flex flex-col items-center gap-1.5 p-3 rounded-xl border cursor-pointer transition-all"
                    style={form.event_type === t.id
                      ? { background: `${t.color}08`, borderColor: `${t.color}40`, color: t.color }
                      : { background: "#fff", borderColor: "#e0dbd0", color: "#6b7c6e" }}
                  >
                    <i className={`${t.icon} text-base`} />
                    <span className="text-[10px] font-bold">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Event Title *</label>
              <input
                className={inputCls}
                style={inputStyle}
                placeholder="e.g. Melbourne Van Build Day — March"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                required
              />
            </div>

            {/* Description */}
            <div>
              <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Description</label>
              <textarea
                className={`${inputCls} resize-none`}
                style={{ ...inputStyle, minHeight: 80 }}
                placeholder="What&apos;s happening? Who should come? What should they bring?"
                rows={3}
                maxLength={500}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
              <p className="text-[10px] mt-1 text-right" style={{ color: "#9aab9d" }}>{form.description.length}/500</p>
            </div>

            {/* Location */}
            <div>
              <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Location *</label>
              <input
                className={inputCls}
                style={inputStyle}
                placeholder="e.g. CERES Environment Park, Brunswick East, VIC"
                value={form.location_name}
                onChange={(e) => setForm((f) => ({ ...f, location_name: e.target.value }))}
                required
              />
            </div>

            {/* Coordinates (optional) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Latitude (optional)</label>
                <input
                  className={inputCls}
                  style={inputStyle}
                  placeholder="-37.7654"
                  value={form.lat}
                  onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Longitude (optional)</label>
                <input
                  className={inputCls}
                  style={inputStyle}
                  placeholder="144.9823"
                  value={form.lng}
                  onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))}
                />
              </div>
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Start Date *</label>
                <input
                  type="date"
                  className={inputCls}
                  style={inputStyle}
                  value={form.start_date}
                  onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Start Time *</label>
                <input
                  type="time"
                  className={inputCls}
                  style={inputStyle}
                  value={form.start_time}
                  onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>End Date</label>
                <input
                  type="date"
                  className={inputCls}
                  style={inputStyle}
                  value={form.end_date}
                  onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>End Time</label>
                <input
                  type="time"
                  className={inputCls}
                  style={inputStyle}
                  value={form.end_time}
                  onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
                />
              </div>
            </div>

            {/* Capacity */}
            <div>
              <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Max Capacity</label>
              <input
                type="number"
                min={1}
                className={inputCls}
                style={inputStyle}
                placeholder="Leave blank for unlimited"
                value={form.max_capacity}
                onChange={(e) => setForm((f) => ({ ...f, max_capacity: e.target.value }))}
              />
            </div>

            {/* Tags */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink-muted)" }}>Tags</label>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className="px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                    style={form.tags.includes(tag)
                      ? { background: "var(--color-success)", color: "#fff" }
                      : { background: "#f0ece4", border: "1px solid #e0dbd0", color: "#6b7c6e" }}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Visibility */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, is_public: !f.is_public }))}
                className="flex items-center gap-2 text-xs font-semibold cursor-pointer"
                style={{ color: form.is_public ? "var(--color-success)" : "#6b7c6e" }}
              >
                <div className="w-4 h-4 rounded flex items-center justify-center border flex-shrink-0" style={form.is_public ? { background: "var(--color-success)", borderColor: "var(--color-success)" } : { borderColor: "#e0dbd0", background: "#f8f6f1" }}>
                  {form.is_public && <i className="ri-check-line text-[10px] text-white" />}
                </div>
                {form.is_public ? "Public — visible to all members" : "Private — invite only"}
              </button>
            </div>

            {error && (
              <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(220,80,60,0.08)", border: "1px solid rgba(220,80,60,0.2)", color: "#dc5040" }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
              style={{ background: "var(--color-success)" }}
            >
              {loading ? (
                <><i className="ri-loader-4-line animate-spin" />Creating...</>
              ) : (
                <><i className="ri-calendar-event-line" />Create Event</>
              )}
            </button>
          </form>
        </div>
      </div>
    </PageShell>
  );
}