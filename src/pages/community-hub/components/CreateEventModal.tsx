import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import ModalShell from "@/components/base/ModalShell";

const EVENT_TYPES = [
  { key: "ama", label: "AMA (Ask Me Anything)", icon: "ri-mic-line" },
  { key: "meetup", label: "Meetup", icon: "ri-map-pin-user-line" },
  { key: "livestream", label: "Live Build / Stream", icon: "ri-live-line" },
  { key: "workshop", label: "Workshop", icon: "ri-presentation-line" },
];

const TAG_OPTIONS = [
  "Solar",
  "Battery",
  "Wiring",
  "Installation",
  "Van Build",
  "Cabin Build",
  "Marine",
  "LiFePO4",
  "Victron",
  "Troubleshooting",
  "Beginner",
  "Advanced",
];

export default function CreateEventModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventType, setEventType] = useState("ama");
  const [locationName, setLocationName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [duration, setDuration] = useState(60);
  const [maxCapacity, setMaxCapacity] = useState<number | undefined>(undefined);
  const [isPublic, setIsPublic] = useState(true);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 5 ? [...prev, tag] : prev
    );
  };

  const handleSubmit = async () => {
    if (!user) {
      showToast("Sign in to host an event", "error");
      return;
    }
    if (!title.trim()) {
      setError("Event title is required");
      return;
    }
    if (!startDate || !startTime) {
      setError("Start date and time are required");
      return;
    }
    if (!locationName.trim()) {
      setError("Location is required");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const startDateTime = new Date(`${startDate}T${startTime}`);
      const endDateTime = new Date(startDateTime.getTime() + duration * 60000);

      const { error: insertError } = await supabase.from("community_events").insert({
        user_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        event_type: eventType,
        location_name: locationName.trim(),
        start_date: startDateTime.toISOString(),
        end_date: endDateTime.toISOString(),
        max_capacity: maxCapacity ?? null,
        is_public: isPublic,
        status: "upcoming",
        tags: selectedTags.length > 0 ? selectedTags : null,
      });

      if (insertError) {
        console.error("Create event error:", insertError);
        setError(insertError.message);
        showToast("Failed to create event", "error", insertError.message);
        return;
      }

      showToast("Event created!", "success", "Your event is now live on the community calendar.");
      onClose();
      // Reset form
      setTitle("");
      setDescription("");
      setEventType("ama");
      setLocationName("");
      setStartDate("");
      setStartTime("");
      setDuration(60);
      setMaxCapacity(undefined);
      setIsPublic(true);
      setSelectedTags([]);
    } finally {
      setSubmitting(false);
    }
  };

  const inputBase =
    "w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-colors";
  const inputStyle = {
    background: "var(--color-surface-subtle)",
    border: "1px solid var(--color-border)",
    color: "var(--color-ink)",
  };

  return (
    <ModalShell open={open} onClose={onClose} title="Host an Event" icon="ri-calendar-event-line" maxWidth="32rem">
      <div className="flex flex-col gap-4 p-5">
        {/* Title */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
            Event Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Q&A on LiFePO4 BMS Settings"
            className={inputBase}
            style={inputStyle}
            maxLength={120}
          />
        </div>

        {/* Type */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
            Event Type
          </label>
          <div className="flex flex-wrap gap-2">
            {EVENT_TYPES.map((t) => (
              <button
                key={t.key}
                onClick={() => setEventType(t.key)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={
                  eventType === t.key
                    ? {
                        background: "var(--color-learn-12)",
                        color: "var(--color-learn)",
                        border: "1px solid var(--color-learn-30)",
                      }
                    : {
                        background: "var(--color-surface-subtle)",
                        color: "var(--color-ink-muted)",
                        border: "1px solid var(--color-border)",
                      }
                }
              >
                <i className={`${t.icon} text-[10px]`} />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What will you cover? Who should attend?"
            className={inputBase}
            style={inputStyle}
            rows={3}
            maxLength={500}
          />
          <p className="text-[10px] text-right mt-1" style={{ color: "var(--color-ink-faint)" }}>
            {description.length}/500
          </p>
        </div>

        {/* Location */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
            Location
          </label>
          <input
            type="text"
            value={locationName}
            onChange={(e) => setLocationName(e.target.value)}
            placeholder="e.g., Zoom, Byron Bay, or Melbourne CBD"
            className={inputBase}
            style={inputStyle}
            maxLength={100}
          />
        </div>

        {/* Date, Time, Duration */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
              Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputBase}
              style={inputStyle}
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
              Start Time
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={inputBase}
              style={inputStyle}
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
              Duration (min)
            </label>
            <input
              type="number"
              value={duration}
              onChange={(e) => setDuration(Math.max(15, Math.min(480, Number(e.target.value))))}
              className={inputBase}
              style={inputStyle}
              min={15}
              max={480}
              step={15}
            />
          </div>
        </div>

        {/* Max capacity */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
            Max Capacity (optional)
          </label>
          <input
            type="number"
            value={maxCapacity ?? ""}
            onChange={(e) => setMaxCapacity(e.target.value ? Number(e.target.value) : undefined)}
            placeholder="Leave empty for unlimited"
            className={inputBase}
            style={inputStyle}
            min={1}
            max={500}
          />
        </div>

        {/* Tags */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
            Tags (max 5)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {TAG_OPTIONS.map((tag) => (
              <button
                key={tag}
                onClick={() => toggleTag(tag)}
                className="px-2.5 py-1 rounded-full text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={
                  selectedTags.includes(tag)
                    ? {
                        background: "var(--color-learn-12)",
                        color: "var(--color-learn)",
                        border: "1px solid var(--color-learn-30)",
                      }
                    : {
                        background: "var(--color-surface-subtle)",
                        color: "var(--color-ink-faint)",
                        border: "1px solid var(--color-border)",
                      }
                }
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Visibility */}
        <div className="flex items-center gap-2.5">
          <input
            id="event-public"
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="w-4 h-4 cursor-pointer"
          />
          <label htmlFor="event-public" className="text-xs font-semibold cursor-pointer" style={{ color: "var(--color-ink)" }}>
            Public event — visible to all community members
          </label>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
            <i className="ri-error-warning-line text-sm" />
            {error}
          </div>
        )}

        {/* Submit */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
            style={{ background: "var(--color-build)" }}
          >
            {submitting ? (
              <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <i className="ri-calendar-check-line text-[10px]" />
            )}
            {submitting ? "Creating..." : "Create Event"}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
          >
            Cancel
          </button>
        </div>
      </div>
    </ModalShell>
  );
}