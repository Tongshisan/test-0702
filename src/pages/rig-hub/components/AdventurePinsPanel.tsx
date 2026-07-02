/**
 * AdventurePinsPanel — Travel journal moments for this rig
 *
 * Shows recent adventure_pins (standalone, not tied to a specific trip)
 * with photo thumbnails, location names, and solar data.
 */

import { useAdventurePins } from "@/hooks/useAdventurePins";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aText: "var(--color-build)",
};

interface Props {
  systemId: string;
}

export default function AdventurePinsPanel({ systemId }: Props) {
  const { pins, loading } = useAdventurePins(systemId, 4);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-map-pin-add-line text-xs" style={{ color: P.aText }} />
          </div>
          <p className="text-xs font-extrabold" style={{ color: P.ink }}>Travel Journal</p>
        </div>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  if (pins.length === 0) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-map-pin-add-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Travel Journal</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>Pin campsites and spots you visit</p>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-3 text-center">
          <i className="ri-map-pin-2-line text-lg mb-1.5" style={{ color: P.inkFaint }} />
          <p className="text-[10px]" style={{ color: P.inkMuted }}>No pins yet. Visit the Travel Hub to log your first spot.</p>
        </div>
        <a href="/travel-hub" className="flex items-center justify-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: P.aText }}>
          <i className="ri-compass-3-line text-[9px]" />Open Travel Hub
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-map-pin-add-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Travel Journal</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>{pins.length} pinned locations</p>
          </div>
        </div>
        <a href="/travel-hub" className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: `${P.a}12`, color: P.aText, border: `1px solid ${P.a}30` }}>
          <i className="ri-map-2-line text-[9px]" />Travel Hub
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {pins.map((pin) => (
          <a
            key={pin.id}
            href={`/travel-hub?lat=${pin.lat}&lng=${pin.lng}`}
            className="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all"
            style={{ background: "var(--color-surface)", borderColor: P.border }}
          >
            <div className="w-10 h-10 rounded-lg flex-shrink-0 overflow-hidden" style={{ background: `${P.a}12` }}>
              {pin.photoUrl ? (
                <img src={pin.photoUrl} alt={pin.locationName} className="w-full h-full object-cover" loading="lazy" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <i className="ri-map-pin-2-line text-sm" style={{ color: P.aText }} />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold truncate" style={{ color: P.ink }}>{pin.locationName}</p>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                {pin.avgSunHours != null && (
                  <span className="text-[9px] font-semibold" style={{ color: "var(--color-warning)" }}>
                    <i className="ri-sun-line text-[8px] mr-0.5" />{pin.avgSunHours}h
                  </span>
                )}
                {pin.daysStayed != null && (
                  <span className="text-[9px]" style={{ color: P.inkFaint }}>
                    <i className="ri-time-line text-[8px] mr-0.5" />{pin.daysStayed}d
                  </span>
                )}
                {pin.visitDate && (
                  <span className="text-[9px]" style={{ color: P.inkFaint }}>
                    {new Date(pin.visitDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </span>
                )}
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}