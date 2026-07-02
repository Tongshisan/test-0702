import { type LocationProfile } from "@/lib/systemData";

export interface Era5CardData {
  psh: number;
  monthName: string;
}

interface CompactLocationCardProps {
  profile: LocationProfile;
  isActive: boolean;
  isHome: boolean;
  era5Data?: Era5CardData | null;
  isLoadingEra5: boolean;
  seasonalPsh?: Record<string, number> | null;
  metaColor: string;
  onSetActive: (id: string) => void;
  onDelete: () => void;
  confirmDelete: boolean;
  setConfirmDelete: (v: boolean) => void;
  palette: {
    bg: string;
    surface: string;
    border: string;
    ink: string;
    inkMuted: string;
    inkFaint: string;
    critical: string;
    criticalBg: string;
  };
}

const SEASON_ABBR: Record<string, string> = { winter: "W", spring: "Sp", summer: "Su", autumn: "Au" };
const SEASON_ORDER = ["winter", "spring", "summer", "autumn"];

export default function CompactLocationCard({
  profile,
  isActive,
  isHome,
  era5Data,
  isLoadingEra5,
  seasonalPsh,
  metaColor,
  onSetActive,
  onDelete,
  confirmDelete,
  setConfirmDelete,
  palette: P,
}: CompactLocationCardProps) {
  const hasEra5 = era5Data != null;

  return (
    <div
      className="p-3 rounded-xl border transition-all cursor-pointer"
      style={{
        background: "var(--color-card)",
        borderColor: isActive
          ? `color-mix(in srgb, ${metaColor} 30%, var(--color-border))`
          : isHome
            ? "color-mix(in srgb, var(--color-success) 25%, var(--color-border))"
            : "var(--color-border)",
        borderLeft: isActive
          ? `3px solid ${metaColor}`
          : isHome
            ? "3px solid var(--color-success)"
            : undefined,
      }}
      onClick={() => !isActive && onSetActive(profile.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") !isActive && onSetActive(profile.id); }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{
              background: isActive
                ? `color-mix(in srgb, ${metaColor} 10%, transparent)`
                : isHome
                  ? "color-mix(in srgb, var(--color-success) 10%, transparent)"
                  : "var(--color-surface-muted)",
            }}
          >
            <i
              className={`${isHome ? "ri-home-4-fill" : "ri-map-pin-2-line"} text-[10px]`}
              style={{
                color: isActive ? metaColor : isHome ? "var(--color-success)" : "var(--color-ink-faint)",
              }}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{profile.name}</p>
              {isHome && !isActive && (
                <span
                  className="text-[8px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}
                >
                  Home
                </span>
              )}
              {isActive && (
                <span
                  className="text-[8px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap"
                  style={{ background: `color-mix(in srgb, ${metaColor} 12%, transparent)`, color: metaColor }}
                >
                  Active
                </span>
              )}
            </div>
            <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>{profile.locationName || profile.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {confirmDelete ? (
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                className="text-[8px] font-bold px-1.5 py-0.5 rounded text-white cursor-pointer whitespace-nowrap"
                style={{ background: P.critical }}
              >
                Delete
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setConfirmDelete(false); }}
                className="text-[8px] cursor-pointer"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
              className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
              style={{ background: "var(--color-surface-muted)" }}
              title="Remove location"
            >
              <i className="ri-delete-bin-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
            </button>
          )}
        </div>
      </div>

      {/* Info row: ERA5 / sun hours + seasons + shade */}
      <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap mt-1.5">
        {hasEra5 ? (
          <span className="flex items-center gap-1 text-[9px] font-semibold animate-fade-up" style={{ color: "var(--color-warning)" }}>
            <i className="ri-sun-line text-[8px]" />
            <span className="text-[7px] font-bold px-1 py-0.5 rounded whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}>ERA5</span>
            {era5Data!.psh}h PSH
          </span>
        ) : isLoadingEra5 ? (
          <span className="flex items-center gap-1.5">
            <div className="h-2 w-16 rounded-full animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
          </span>
        ) : profile.avgSunHours != null ? (
          <span className="flex items-center gap-1 text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-sun-line text-[8px]" />{profile.avgSunHours}h/day
          </span>
        ) : (
          <div className="h-2 w-12 rounded-full" style={{ background: "var(--color-surface-muted)" }} />
        )}
        {profile.selectedSeasons.length > 0 && (
          <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{profile.selectedSeasons.join("·")}</span>
        )}
        {profile.shadeRisk && (
          <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{profile.shadeRisk} shade</span>
        )}
      </div>

      {/* Per-season ERA5 micro-row — always show all seasons if we have ANY data */}
      {seasonalPsh && Object.keys(seasonalPsh).length > 0 && (
        <div className="flex items-center gap-1.5 mt-1.5">
          {SEASON_ORDER.map((sk) => {
            const val = seasonalPsh[sk];
            const isSelected = profile.selectedSeasons.includes(sk);
            if (val == null) return null;
            return (
              <span
                key={sk}
                className="text-[8px] font-bold flex items-center gap-0.5 whitespace-nowrap flex-1 justify-center py-1 rounded-md"
                style={{
                  background: isSelected ? "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface-muted))" : "var(--color-surface-subtle)",
                  color: isSelected ? "var(--color-ink)" : "var(--color-ink-faint)",
                  opacity: isSelected ? 1 : 0.55,
                  border: isSelected ? "1px solid color-mix(in srgb, var(--color-warning) 15%, var(--color-surface-border))" : "1px solid transparent",
                }}
              >
                <span className="text-[7px] opacity-60 mr-0.5">{SEASON_ABBR[sk]}</span>
                {val.toFixed(1)}h
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}