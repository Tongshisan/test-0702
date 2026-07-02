import { type LocationProfile } from "@/lib/systemData";

export const SEASONS = [
  { key: "summer", label: "Summer", icon: "ri-sun-line", color: "var(--color-season-summer)", bgColor: "var(--color-season-summer-10)", borderColor: "var(--color-season-summer-20)" },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line", color: "var(--color-season-autumn)", bgColor: "var(--color-season-autumn-10)", borderColor: "var(--color-season-autumn-20)" },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "var(--color-season-winter)", bgColor: "var(--color-season-winter-10)", borderColor: "var(--color-season-winter-20)" },
  { key: "spring", label: "Spring", icon: "ri-flower-line", color: "var(--color-season-spring)", bgColor: "var(--color-season-spring-10)", borderColor: "var(--color-season-spring-20)" },
];

export const SHADE_OPTIONS: { value: "low" | "medium" | "high"; label: string; icon: string }[] = [
  { value: "low", label: "Low", icon: "ri-sun-line" },
  { value: "medium", label: "Medium", icon: "ri-cloud-line" },
  { value: "high", label: "High", icon: "ri-heavy-showers-line" },
];

export const TRAVEL_PRESETS: { key: string; label: string; days: number }[] = [
  { key: "weekend", label: "Weekend", days: 1 },
  { key: "week", label: "1 Week", days: 7 },
  { key: "fortnight", label: "2 Weeks", days: 14 },
  { key: "month", label: "Month+", days: 30 },
];

const P = {
  bg: "var(--color-card)",
  surface: "var(--color-surface)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
};

interface SeasonConditionCardProps {
  seasonKey: string;
  isSelected: boolean;
  autonomy: number;
  shade: "low" | "medium" | "high";
  onToggle: (key: string) => void;
  onAutonomyChange: (key: string, days: number) => void;
  onShadeChange: (key: string, val: "low" | "medium" | "high") => void;
}

export default function SeasonConditionCard({
  seasonKey,
  isSelected,
  autonomy,
  shade,
  onToggle,
  onAutonomyChange,
  onShadeChange,
}: SeasonConditionCardProps) {
  const season = SEASONS.find((s) => s.key === seasonKey);
  if (!season) return null;

  return (
    <div
      className="rounded-xl border overflow-hidden transition-all"
      style={{
        background: isSelected ? season.bgColor : P.surface,
        borderColor: isSelected ? season.borderColor : P.border,
        opacity: isSelected ? 1 : 0.5,
      }}
    >
      {/* Season header row — click to toggle */}
      <button
        type="button"
        onClick={() => onToggle(seasonKey)}
        className="w-full flex items-center justify-between px-3 py-2.5 cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <i className={`${season.icon} text-sm`} style={{ color: season.color }} />
          <span className="text-xs font-bold" style={{ color: isSelected ? season.color : P.inkMuted }}>{season.label}</span>
          {isSelected && (
            <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: season.borderColor, color: season.color }}>Active</span>
          )}
        </div>
        <div
          className="w-4 h-4 rounded border-2 flex items-center justify-center transition-all flex-shrink-0"
          style={{
            background: isSelected ? season.color : "transparent",
            borderColor: isSelected ? season.color : P.border,
          }}
        >
          {isSelected && <i className="ri-check-line text-[8px] text-white" />}
        </div>
      </button>

      {/* Conditions — only visible when selected */}
      {isSelected && (
        <div className="px-3 pb-3 space-y-2.5 border-t" style={{ borderColor: season.borderColor }}>
          {/* Travel duration */}
          <div className="pt-2">
            <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: P.inkFaint }}>Trip Duration</p>
            <div className="flex gap-1 flex-wrap">
              {TRAVEL_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => onAutonomyChange(seasonKey, preset.days)}
                  className="px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                  style={{
                    background: autonomy === preset.days ? season.bgColor : P.surface,
                    borderColor: autonomy === preset.days ? season.borderColor : P.border,
                    color: autonomy === preset.days ? season.color : P.inkFaint,
                  }}
                >
                  {preset.label}
                </button>
              ))}
              {/* Custom input */}
              <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg border" style={{ background: P.surface, borderColor: P.border }}>
                <button
                  type="button"
                  onClick={() => onAutonomyChange(seasonKey, Math.max(1, autonomy - 1))}
                  className="w-4 h-4 flex items-center justify-center cursor-pointer rounded"
                  style={{ color: P.inkFaint }}
                >
                  <i className="ri-subtract-line text-[9px]" />
                </button>
                <span className="text-[9px] font-bold min-w-[2ch] text-center" style={{ color: P.ink }}>{autonomy}d</span>
                <button
                  type="button"
                  onClick={() => onAutonomyChange(seasonKey, Math.min(60, autonomy + 1))}
                  className="w-4 h-4 flex items-center justify-center cursor-pointer rounded"
                  style={{ color: P.inkFaint }}
                >
                  <i className="ri-add-line text-[9px]" />
                </button>
              </div>
            </div>
          </div>

          {/* Shade risk for this season */}
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: P.inkFaint }}>Shade Risk</p>
            <div className="flex gap-1.5">
              {SHADE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onShadeChange(seasonKey, opt.value)}
                  className="flex-1 flex flex-col items-center gap-1 py-1.5 rounded-lg border transition-all cursor-pointer"
                  style={{
                    background: shade === opt.value ? season.bgColor : P.surface,
                    borderColor: shade === opt.value ? season.borderColor : P.border,
                  }}
                >
                  <i className={`${opt.icon} text-xs`} style={{ color: shade === opt.value ? season.color : P.inkFaint }} />
                  <span className="text-[8px] font-bold" style={{ color: shade === opt.value ? season.color : P.inkMuted }}>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}