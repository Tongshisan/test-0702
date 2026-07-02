/**
 * NearbyRigOwnersPanel — Community builders near your rig's location
 *
 * Shows nearby rig owners from profiles table, filtered by matching
 * system type and optionally voltage. Gives the builder a sense of
 * local community and potential help.
 */

import { useNearbyRigOwners } from "@/hooks/useNearbyRigOwners";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
};

interface Props {
  lat: number | null;
  lng: number | null;
  systemType: string | null;
  voltage: number | null;
  compact?: boolean;
  hideIfEmpty?: boolean;
}

export default function NearbyRigOwnersPanel({ lat, lng, systemType, voltage, compact, hideIfEmpty }: Props) {
  const { owners, loading } = useNearbyRigOwners(lat, lng, 100, systemType ?? undefined, voltage ?? undefined);

  if (!lat || !lng) {
    if (hideIfEmpty) return null;
    return null;
  }

  return (
    <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
      <div className={`flex items-center ${compact ? 'mb-2' : 'justify-between mb-3'}`}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-group-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Builders</p>
            {!compact && <p className="text-[9px]" style={{ color: P.inkFaint }}>{owners.length} within 100km</p>}
          </div>
        </div>
        <a href="/nearby-members" className={`flex items-center gap-1 px-2.5 ${compact ? 'py-1 text-[9px]' : 'py-1.5 text-[10px]'} font-bold cursor-pointer whitespace-nowrap`} style={{ background: `${P.a}12`, color: P.aText, border: `1px solid ${P.a}30` }}>
          <i className="ri-map-2-line text-[9px]" />Map
        </a>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      )}

      {!loading && owners.length === 0 && (
        <div className="flex flex-col items-center justify-center py-3 text-center">
          {hideIfEmpty ? null : (
            <>
              <p className="text-[10px]" style={{ color: P.inkMuted }}>No nearby builders found yet.</p>
              <a href="/nearby-members" className="text-[10px] font-bold cursor-pointer mt-1" style={{ color: P.aText }}>
                Explore
              </a>
            </>
          )}
        </div>
      )}

      {!loading && owners.length > 0 && (
        <div className="flex flex-col gap-2">
          {owners.slice(0, compact ? 2 : 4).map((o) => (
            <a
              key={o.id}
              href={`/profile/${o.id}`}
              className="flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all"
              style={{ background: "var(--color-surface)", borderColor: P.border }}
            >
              <div className="w-8 h-8 rounded-full flex-shrink-0 overflow-hidden" style={{ background: `${P.a}12` }}>
                {o.avatar_url ? (
                  <img src={o.avatar_url} alt={o.display_name} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <i className="ri-user-3-line text-xs" style={{ color: P.aText }} />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold truncate" style={{ color: P.ink }}>{o.display_name}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-[9px]" style={{ color: P.inkFaint }}>
                    <i className="ri-route-line text-[8px] mr-0.5" />{o.distance_km} km
                  </span>
                  {o.system_type && (
                    <span className="text-[9px] font-semibold" style={{ color: P.aText }}>{o.system_type}</span>
                  )}
                  {o.voltage && (
                    <span className="text-[9px]" style={{ color: P.inkFaint }}>{o.voltage}V</span>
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