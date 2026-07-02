/**
 * SavedCampsitesPanel — "Near This Rig" campsite intelligence
 *
 * Shows nearby campsites using the active location profile lat/lng.
 * Displays solar scores, shade risk, and free/paid badges.
 */

import { useNearbyCampsites } from "@/hooks/useNearbyCampsites";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  watch: "var(--color-warning)",
  critical: "var(--color-danger)",
};

interface Props {
  lat: number | null;
  lng: number | null;
  compact?: boolean;
  hideIfEmpty?: boolean;
}

export default function SavedCampsitesPanel({ lat, lng, compact, hideIfEmpty }: Props) {
  const { campsites, loading } = useNearbyCampsites(lat, lng, 100, 0, false);

  if (!lat || !lng) {
    if (hideIfEmpty) return null;
    return (
      <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-map-pin-2-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Campsites</p>
            {!compact && <p className="text-[9px]" style={{ color: P.inkFaint }}>Set a location first</p>}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-3 text-center">
          <p className="text-[10px]" style={{ color: P.inkMuted }}>Add a location with lat/lng to see nearby campsites.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
      <div className={`flex items-center ${compact ? 'mb-2' : 'justify-between mb-3'}`}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-map-pin-2-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Campsites</p>
            {!compact && <p className="text-[9px]" style={{ color: P.inkFaint }}>{campsites.length} within 100km</p>}
          </div>
        </div>
        <a href="/campsites" className={`flex items-center gap-1 px-2.5 ${compact ? 'py-1 text-[9px]' : 'py-1.5 text-[10px]'} font-bold cursor-pointer whitespace-nowrap`} style={{ background: `${P.a}12`, color: P.aText, border: `1px solid ${P.a}30` }}>
          <i className="ri-map-2-line text-[9px]" />Explore
        </a>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      )}

      {!loading && campsites.length === 0 && (
        <div className="flex flex-col items-center justify-center py-3 text-center">
          {hideIfEmpty ? null : (
            <>
              <p className="text-[10px]" style={{ color: P.inkMuted }}>No campsites found in this area yet.</p>
              <a href="/campsites" className="text-[10px] font-bold cursor-pointer mt-1" style={{ color: P.aText }}>
                Browse all
              </a>
            </>
          )}
        </div>
      )}

      {(!loading && campsites.length > 0) && (
        <div className="flex flex-col gap-2">
          {campsites.slice(0, compact ? 2 : 4).map((c) => (
            <a
              key={c.id}
              href={`/campsites?lat=${c.lat}&lng=${c.lng}`}
              className="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all"
              style={{ background: "var(--color-surface)", borderColor: P.border }}
            >
              <div className="w-10 h-10 rounded-lg flex-shrink-0 overflow-hidden" style={{ background: `${P.a}12` }}>
                {c.photo_url ? (
                  <img src={c.photo_url} alt={c.name} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <i className="ri-map-pin-2-line text-sm" style={{ color: P.aText }} />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-[11px] font-bold truncate" style={{ color: P.ink }}>{c.name}</p>
                  <span className="text-[8px] font-black px-1 py-0.5 rounded flex-shrink-0" style={{ background: c.is_free ? P.okBg : P.watchBg, color: c.is_free ? P.ok : P.watch }}>
                    {c.is_free ? "FREE" : "PAID"}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-[9px]" style={{ color: P.inkFaint }}>
                    <i className="ri-route-line text-[8px] mr-0.5" />{c.distance_km} km
                  </span>
                  {c.solar_score != null && (
                    <span className="text-[9px] font-semibold" style={{ color: c.solar_score >= 70 ? P.ok : c.solar_score >= 40 ? P.aText : P.critical }}>
                      <i className="ri-sun-line text-[8px] mr-0.5" />{c.solar_score}/100
                    </span>
                  )}
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}