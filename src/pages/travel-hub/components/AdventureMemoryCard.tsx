import { useState } from "react";

interface AdventurePin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  location_name: string;
  country: string | null;
  region: string | null;
  visit_date: string | null;
  notes: string | null;
  mood: string | null;
  photo_url: string | null;
  soc_on_arrival: number | null;
  soc_on_departure: number | null;
  avg_sun_hours: number | null;
  days_stayed: number | null;
}

interface AdventureMemoryCardProps {
  pin: AdventurePin;
  onDelete?: (id: string) => void;
}

const MOOD_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  epic: { icon: "ri-fire-line", color: "var(--color-danger)", label: "Epic" },
  peaceful: { icon: "ri-leaf-line", color: "var(--color-success)", label: "Peaceful" },
  adventurous: { icon: "ri-compass-3-line", color: "var(--color-warning)", label: "Adventurous" },
  challenging: { icon: "ri-flashlight-line", color: "#8b5cf6", label: "Challenging" },
  relaxing: { icon: "ri-sun-line", color: "var(--color-warning)", label: "Relaxing" },
};

export default function AdventureMemoryCard({ pin, onDelete }: AdventureMemoryCardProps) {
  const [showDelete, setShowDelete] = useState(false);
  const moodCfg = pin.mood ? MOOD_CONFIG[pin.mood] : null;
  const isBeen = pin.pin_type === "been_there";

  const socDelta = pin.soc_on_arrival != null && pin.soc_on_departure != null
    ? pin.soc_on_departure - pin.soc_on_arrival
    : null;

  return (
    <div
      className="rounded-2xl border overflow-hidden flex flex-col"
      style={{ background: "var(--color-card)", borderColor: isBeen ? "var(--color-surface-border)" : "color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
    >
      {/* Top color bar */}
      <div
        className="h-1.5 w-full"
        style={{ background: isBeen ? "var(--color-connect)" : "var(--color-warning)" }}
      />

      {/* Photo or placeholder */}
      {pin.photo_url ? (
        <div className="h-32 overflow-hidden">
          <img src={pin.photo_url} alt={pin.location_name} className="w-full h-full object-cover object-top" />
        </div>
      ) : (
        <div className="h-20 flex items-center justify-center" style={{ background: isBeen ? "color-mix(in srgb, var(--color-connect) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
          <i className={`${isBeen ? "ri-map-pin-fill" : "ri-bookmark-line"} text-2xl`} style={{ color: isBeen ? "var(--color-connect)" : "var(--color-warning)", opacity: 0.4 }} />
        </div>
      )}

      <div className="p-4 flex flex-col gap-2 flex-1">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{pin.location_name}</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {[pin.region, pin.country].filter(Boolean).join(", ")}
            </p>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {moodCfg && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold" style={{ background: `${moodCfg.color}15`, color: moodCfg.color }}>
                <i className={`${moodCfg.icon} text-[9px]`} />
                {moodCfg.label}
              </span>
            )}
            {!isBeen && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                Wishlist
              </span>
            )}
          </div>
        </div>

        {/* Date + days */}
        {isBeen && (pin.visit_date || pin.days_stayed) && (
          <div className="flex items-center gap-3">
            {pin.visit_date && (
              <span className="flex items-center gap-1 text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-calendar-line text-[10px]" />
                {new Date(pin.visit_date).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}
              </span>
            )}
            {pin.days_stayed && pin.days_stayed > 0 && (
              <span className="flex items-center gap-1 text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-moon-line text-[10px]" />
                {pin.days_stayed} night{pin.days_stayed !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        )}

        {/* Rig stats */}
        {isBeen && (pin.soc_on_arrival != null || pin.avg_sun_hours != null) && (
          <div className="flex items-center gap-3 p-2 rounded-lg" style={{ background: "var(--color-surface)" }}>
            {pin.soc_on_arrival != null && (
              <div className="flex items-center gap-1">
                <i className="ri-battery-line text-[10px]" style={{ color: "var(--color-connect)" }} />
                <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>{pin.soc_on_arrival}%</span>
                {socDelta !== null && (
                  <span className="text-[10px]" style={{ color: socDelta >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                    {socDelta >= 0 ? "+" : ""}{socDelta}%
                  </span>
                )}
              </div>
            )}
            {pin.avg_sun_hours != null && (
              <div className="flex items-center gap-1">
                <i className="ri-sun-line text-[10px]" style={{ color: "var(--color-warning)" }} />
                <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>{pin.avg_sun_hours}h sun</span>
              </div>
            )}
          </div>
        )}

        {/* Notes */}
        {pin.notes && (
          <p className="text-xs leading-relaxed line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>
            &ldquo;{pin.notes}&rdquo;
          </p>
        )}

        {/* Delete */}
        {onDelete && (
          <div className="mt-auto pt-2 border-t" style={{ borderColor: "var(--color-surface-muted)" }}>
            {showDelete ? (
              <div className="flex gap-2">
                <button
                  onClick={() => setShowDelete(false)}
                  className="flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                >
                  Keep
                </button>
                <button
                  onClick={() => onDelete(pin.id)}
                  className="flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" }}
                >
                  Delete
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowDelete(true)}
                className="text-[10px] cursor-pointer"
                style={{ color: "var(--color-ink-faint)" }}
              >
                <i className="ri-delete-bin-line mr-1" />Remove pin
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
