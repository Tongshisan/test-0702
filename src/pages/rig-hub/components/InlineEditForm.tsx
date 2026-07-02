import { type LocationProfile, type OffGridSystem } from "@/lib/systemData";
import UnifiedLocationPicker, { type LocationResult } from "@/components/feature/UnifiedLocationPicker";
import SeasonConditionCard, { SEASONS, TRAVEL_PRESETS, SHADE_OPTIONS } from "./SeasonConditionCard";

interface InlineEditFormProps {
  isAdd: boolean;
  editLoc: LocationResult | null;
  editName: string;
  editSeasons: string[];
  editSeasonalAutonomy: Record<string, number>;
  editSeasonalShade: Record<string, "low" | "medium" | "high">;
  editHome: boolean;
  editSaving: boolean;
  canSave: boolean;
  nameSuggestions: string[];
  allProfiles: LocationProfile[];
  locationProfile: LocationProfile | null;
  metaColor: string;
  onNameChange: (val: string) => void;
  onNameTouched: () => void;
  onLocSelect: (loc: LocationResult) => void;
  onLocClear: () => void;
  onSeasonToggle: (key: string) => void;
  onAutonomyChange: (key: string, days: number) => void;
  onShadeChange: (key: string, val: "low" | "medium" | "high") => void;
  onHomeToggle: () => void;
  onCancel: () => void;
  onSave: () => void;
}

const P = {
  bg: "var(--color-card)",
  surface: "var(--color-surface)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  warn: "var(--color-warning)",
};

export default function InlineEditForm({
  isAdd,
  editLoc,
  editName,
  editSeasons,
  editSeasonalAutonomy,
  editSeasonalShade,
  editHome,
  editSaving,
  canSave,
  nameSuggestions,
  allProfiles,
  locationProfile,
  metaColor,
  onNameChange,
  onNameTouched,
  onLocSelect,
  onLocClear,
  onSeasonToggle,
  onAutonomyChange,
  onShadeChange,
  onHomeToggle,
  onCancel,
  onSave,
}: InlineEditFormProps) {
  const isOnlyLocation = allProfiles.length <= (isAdd ? 0 : 1);

  // Build per-season summary chips
  const seasonChips = SEASONS.map((s) => {
    const active = editSeasons.includes(s.key);
    const days = editSeasonalAutonomy[s.key] ?? 2;
    const shade = editSeasonalShade[s.key] ?? "medium";
    return { key: s.key, label: s.label, color: s.color, active, days, shade };
  });

  return (
    <div className="px-5 py-4 space-y-5 border-b" style={{ borderColor: P.border, background: "var(--color-surface-subtle)" }}>

      {/* ── 1. Profile Name ── */}
      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>Profile Name</label>
        <input
          type="text"
          value={editName}
          onChange={(e) => {
            onNameChange(e.target.value);
            onNameTouched();
          }}
          placeholder="e.g. Home Base, Scotland Summer"
          className="w-full rounded-xl px-4 py-3 text-sm font-medium border transition-all focus:outline-none"
          style={{ background: P.surface, borderColor: P.border, color: P.ink }}
        />
        {nameSuggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {nameSuggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => { onNameChange(s); onNameTouched(); }}
                className="px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                style={{
                  background: editName === s ? P.aSoft : P.surface,
                  color: editName === s ? P.a : P.inkMuted,
                  border: `1px solid ${editName === s ? "color-mix(in srgb, var(--color-build) 30%, transparent)" : P.border}`,
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── 2. Location Search ── */}
      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>Location</label>
        <UnifiedLocationPicker
          mode="overlay"
          value={editLoc}
          onSelect={onLocSelect}
          onClear={onLocClear}
          placeholder="Search any city, suburb or town..."
          accentColor={metaColor}
          showGPS={true}
          hideScopeToggle={true}
          hideCountryFlags={true}
        />
        {editLoc && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: P.aSoft, border: `1px solid color-mix(in srgb, var(--color-build) 20%, transparent)` }}>
            <i className="ri-map-pin-fill text-xs" style={{ color: P.a }} />
            <p className="text-xs font-bold truncate" style={{ color: P.ink }}>{editLoc.name}</p>
            {editLoc.country && (
              <span className="text-[10px] ml-auto flex-shrink-0" style={{ color: P.inkFaint }}>{editLoc.country}</span>
            )}
          </div>
        )}
      </div>

      {/* ── 3. Set as Home ── */}
      <div
        className={`flex items-center justify-between py-3 px-4 rounded-xl border transition-all ${isOnlyLocation ? "" : "cursor-pointer"}`}
        onClick={() => { if (!isOnlyLocation) onHomeToggle(); }}
        style={{
          borderColor: editHome ? "color-mix(in srgb, var(--color-success) 30%, transparent)" : P.border,
          background: editHome ? "color-mix(in srgb, var(--color-success) 5%, transparent)" : P.surface,
          opacity: isOnlyLocation ? 0.85 : 1,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: editHome ? "color-mix(in srgb, var(--color-success) 14%, transparent)" : "var(--color-surface-muted)" }}>
            <i className="ri-home-4-line text-xs" style={{ color: editHome ? "var(--color-success)" : "var(--color-ink-faint)" }} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold" style={{ color: editHome ? "var(--color-success)" : "var(--color-ink)" }}>Set as Home location</p>
            {isOnlyLocation ? (
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Your rig&apos;s only location — always Home</p>
            ) : (
              <p className="text-[9px]" style={{ color: P.inkFaint }}>Your primary base — drives regulations, voltage defaults &amp; fallback calculations</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); if (!isOnlyLocation) onHomeToggle(); }}
          className={`relative flex-shrink-0 w-11 h-6 rounded-full transition-all ml-3 ${isOnlyLocation ? "cursor-default" : "cursor-pointer"}`}
          style={{ background: editHome ? "var(--color-success)" : "var(--color-surface-border)", opacity: isOnlyLocation ? 0.7 : 1 }}
          role="switch"
          aria-checked={editHome}
        >
          <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all duration-200" style={{ left: editHome ? "calc(100% - 1.375rem)" : "0.125rem" }} />
        </button>
      </div>

      {/* ── 4. Per-season quick summary ── */}
      {editSeasons.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: P.inkFaint }}>Seasons:</span>
          {seasonChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => onSeasonToggle(chip.key)}
              className={`px-2 py-0.5 rounded-full text-[8px] font-bold border cursor-pointer transition-all whitespace-nowrap ${
                chip.active ? "" : "opacity-40"
              }`}
              style={{
                background: chip.active ? `color-mix(in srgb, ${chip.color} 12%, transparent)` : P.surface,
                borderColor: chip.active ? `color-mix(in srgb, ${chip.color} 30%, transparent)` : P.border,
                color: chip.active ? chip.color : P.inkFaint,
              }}
            >
              {chip.label} {chip.active ? `${chip.days}d · ${chip.shade}` : "—"}
            </button>
          ))}
        </div>
      )}

      {/* ── 5. Conditions of Travel ── */}
      <div className="space-y-2">
        <div>
          <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>Conditions of Travel</label>
          <p className="text-[10px] mt-0.5" style={{ color: P.inkMuted }}>Select which seasons you travel, then set duration and shade for each</p>
        </div>
        <div className="space-y-2">
          {SEASONS.map((season) => (
            <SeasonConditionCard
              key={season.key}
              seasonKey={season.key}
              isSelected={editSeasons.includes(season.key)}
              autonomy={editSeasonalAutonomy[season.key] ?? 2}
              shade={editSeasonalShade[season.key] ?? "medium"}
              onToggle={onSeasonToggle}
              onAutonomyChange={onAutonomyChange}
              onShadeChange={onShadeChange}
            />
          ))}
        </div>
        {editSeasons.length === 0 && (
          <p className="text-[10px] px-1" style={{ color: P.warn }}>Select at least one season to travel in</p>
        )}
      </div>

      {/* Save / Cancel */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-all whitespace-nowrap"
          style={{ borderColor: P.border, color: P.inkMuted, background: P.surface }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={!canSave || editSaving}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-all whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: P.a }}
        >
          {editSaving ? (
            <><i className="ri-loader-4-line animate-spin text-xs" />Saving...</>
          ) : (
            <><i className="ri-save-line text-xs" />Save Changes</>
          )}
        </button>
      </div>
    </div>
  );
}