import { useState, useEffect } from "react";
import { type LoadInstance } from "./types";
import { type SeasonKey } from "@/lib/seasonDetect";
import { getCategoryColor, getCatalogEntry, getCategoryBgClass, getCategoryTextClass, getSeasonColor } from "./catalog";
import { loadDailyWh, fmtWh } from "./energy";

interface Props {
  load: LoadInstance;
  activeSeason: SeasonKey;
  onToggle: () => void;
  onEdit: (patch: Partial<LoadInstance>) => void;
  onRemove: () => void;
  showSeasonBadge?: boolean;
  availableSeasons?: SeasonKey[];
}

const ALL_SEASONS: SeasonKey[] = ["summer", "autumn", "winter", "spring"];

function fmtHour(h: number): string {
  const ampm = h >= 12 ? "pm" : "am";
  const hr = Math.floor(h) % 12 || 12;
  const min = Math.round((h % 1) * 60);
  return min === 0 ? `${hr}${ampm}` : `${hr}:${min.toString().padStart(2, "0")}${ampm}`;
}

function describeSegments(segs: { startHour: number; endHour: number }[]): string {
  if (!segs || segs.length === 0) return "All day";
  if (segs.some((s) => s.startHour === 0 && s.endHour === 24)) return "All day";
  if (segs.some((s) => s.startHour === s.endHour)) return "All day";
  return segs.map((s) => `${fmtHour(s.startHour)}–${fmtHour(s.endHour)}`).join(", ");
}

function totalSegDuration(segs: { startHour: number; endHour: number }[]): number {
  return segs.reduce((sum, s) => {
    if (s.endHour === s.startHour) return sum + 24;
    const dur = s.endHour >= s.startHour ? s.endHour - s.startHour : (24 - s.startHour) + s.endHour;
    return sum + dur;
  }, 0);
}

export default function LoadCard({ load, activeSeason, onToggle, onEdit, onRemove, showSeasonBadge, availableSeasons }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const categoryColor = getCategoryColor(load.category);
  const dailyWh = loadDailyWh(load, activeSeason);
  const entry = getCatalogEntry(load.presetId);
  const isInactiveSeason = load.activeSeasons.length > 0 && !load.activeSeasons.includes(activeSeason);
  const segDesc = describeSegments(load.segments);
  const segCount = load.segments?.length ?? 0;

  // Effective available seasons — if not provided, all are available
  const availSeasons = availableSeasons ?? ALL_SEASONS;
  const canAssignSeasons = availSeasons.length > 1;

  // Derived h/m from hoursPerDay — use string state to allow clearing
  const durHoursNum = Math.floor(load.hoursPerDay);
  const durMinsNum = Math.round((load.hoursPerDay - durHoursNum) * 60);
  const [hourStr, setHourStr] = useState(String(durHoursNum));
  const [minStr, setMinStr] = useState(String(durMinsNum));

  // Sync string state when load changes externally
  useEffect(() => {
    setHourStr(String(Math.floor(load.hoursPerDay)));
    setMinStr(String(Math.round((load.hoursPerDay - Math.floor(load.hoursPerDay)) * 60)));
  }, [load.hoursPerDay]);

  function applyDuration(h: number, m: number) {
    const newHours = Math.max(0.017, h + m / 60); // min ~1 minute
    const segs = load.segments && load.segments.length > 0
      ? load.segments
      : [{ startHour: 0, endHour: 24 }];
    const oldTotal = totalSegDuration(segs);
    const ratio = oldTotal > 0 ? newHours / oldTotal : 1;
    const newSegs = segs.map((s) => {
      const baseDur = s.startHour === s.endHour ? 24 : (s.endHour >= s.startHour ? s.endHour - s.startHour : (24 - s.startHour) + s.endHour);
      const dur = baseDur * ratio;
      const clampedDur = Math.max(0.017, dur);
      return { startHour: s.startHour, endHour: (s.startHour + clampedDur) % 24 };
    });
    onEdit({ hoursPerDay: newHours, segments: newSegs });
  }

  // Handle mode switch
  const hasModes = load.modes && load.modes.length > 1;
  function handleModeSwitch(modeId: string) {
    const mode = load.modes?.find((m) => m.id === modeId);
    if (!mode) return;
    onEdit({
      activeModeId: modeId,
      watts: mode.watts,
      isAc: mode.isAc,
    });
  }

  return (
    <div
      className={`rounded-xl border transition-all duration-200 overflow-hidden ${load.enabled && !isInactiveSeason ? "" : "opacity-50"}`}
      style={{
        borderColor: load.enabled ? `color-mix(in srgb, ${categoryColor} 25%, var(--color-border))` : "var(--color-border)",
        background: "var(--color-card)",
      }}
    >
      {/* Main row */}
      <div className="flex items-center gap-2.5 p-3">
        {/* Icon */}
        <div
          className={`w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 ${getCategoryBgClass(load.category)}`}
        >
          <i className={`${load.icon} text-sm ${getCategoryTextClass(load.category)}`} />
        </div>

        {/* Label + meta */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
              {load.label}
            </span>
            {/* Mode pills */}
            {hasModes && load.modes?.map((mode) => {
              const isActive = load.activeModeId === mode.id;
              return (
                <button
                  key={mode.id}
                  onClick={(e) => { e.stopPropagation(); handleModeSwitch(mode.id); }}
                  className="text-[8px] font-bold px-1.5 py-0.5 rounded cursor-pointer transition-all hover:opacity-80"
                  style={{
                    background: isActive
                      ? mode.isAc
                        ? "color-mix(in srgb, var(--color-build) 15%, var(--color-surface))"
                        : "color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))"
                      : "var(--color-surface-muted)",
                    color: isActive
                      ? mode.isAc
                        ? "var(--color-build)"
                        : "var(--color-learn)"
                      : "var(--color-ink-faint)",
                    border: isActive
                      ? `1px solid ${mode.isAc ? "var(--color-build)" : "var(--color-learn)"}`
                      : "1px solid var(--color-border)",
                  }}
                  title={mode.isAc ? "Runs via inverter (AC) — incurs ~10% overhead" : "Runs direct from battery (DC) — most efficient"}
                >
                  {mode.label}
                </button>
              );
            })}
            {/* Single AC/DC indicator when no modes */}
            {!hasModes && load.isAc && (
              <span className="text-[8px] font-bold px-1 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}>
                AC
              </span>
            )}
            {!hasModes && !load.isAc && (
              <span className="text-[8px] font-bold px-1 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)" }}>
                DC
              </span>
            )}
            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md flex items-center gap-0.5" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
              <i className="ri-time-line text-[8px]" />
              {segDesc}
            </span>
            {segCount > 1 && (
              <span className="text-[8px] font-bold px-1 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}>
                {segCount} blocks
              </span>
            )}
            {isInactiveSeason && (
              <span className="text-[8px] font-bold px-1 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                off this season
              </span>
            )}
            {/* Season pills — always visible on collapsed row */}
            {showSeasonBadge && (
              <span className="flex items-center gap-0.5 ml-1">
                {ALL_SEASONS.map((s) => {
                  const isInPlan = availSeasons.includes(s);
                  const isActive = load.activeSeasons.length === 0 || load.activeSeasons.includes(s);
                  const sColor = getSeasonColor(s);
                  return (
                    <span
                      key={s}
                      className="text-[7px] font-black px-1 py-0.5 rounded-sm leading-none"
                      style={{
                        background: isActive && isInPlan ? `color-mix(in srgb, ${sColor} 18%, var(--color-surface))` : "var(--color-surface-muted)",
                        color: isActive && isInPlan ? sColor : "var(--color-ink-faint)",
                        border: isActive && isInPlan ? `1px solid ${sColor}` : "1px solid var(--color-border)",
                        opacity: isInPlan ? 1 : 0.4,
                      }}
                      title={`${s.charAt(0).toUpperCase() + s.slice(1)}${isInPlan ? (isActive ? " — active" : " — off") : " — not in plan"}`}
                    >
                      {s.charAt(0).toUpperCase()}
                    </span>
                  );
                })}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {load.watts}W · {load.hoursPerDay < 1 ? `${Math.round(load.hoursPerDay * 60)}m` : `${load.hoursPerDay.toFixed(1)}h`}/day
              {load.dutyCycle < 1 ? ` · ${Math.round(load.dutyCycle * 100)}% duty` : ""}
            </span>
            {dailyWh > 0 && (
              <span className="text-[10px] font-semibold" style={{ color: categoryColor }}>
                {fmtWh(dailyWh)}
              </span>
            )}
          </div>
        </div>

        {/* Actions — expand / toggle / remove */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {/* Inline remove confirmation — appears next to the bin icon */}
          {confirmingRemove && (
            <div className="flex items-center gap-1.5 mr-1">
              <span className="text-[10px] font-semibold" style={{ color: "var(--color-danger)" }}>Remove?</span>
              <button
                onClick={(e) => { e.stopPropagation(); onRemove(); setConfirmingRemove(false); }}
                className="text-[10px] font-bold px-2 py-1 rounded cursor-pointer transition-all hover:opacity-80"
                style={{ background: "var(--color-danger)", color: "var(--color-surface)" }}
              >
                Yes
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setConfirmingRemove(false); }}
                className="text-[10px] font-bold px-2 py-1 rounded cursor-pointer transition-all hover:opacity-80"
                style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
              >
                Cancel
              </button>
            </div>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); setConfirmingRemove(true); }}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-70"
            style={{ color: "var(--color-danger)" }}
            title="Remove this load"
          >
            <i className="ri-delete-bin-line text-xs" />
          </button>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-70"
            style={{ background: expanded ? "color-mix(in srgb, var(--color-ink) 8%, var(--color-surface))" : "transparent", color: "var(--color-ink-faint)" }}
          >
            <i className="ri-settings-3-line text-xs" />
          </button>
        </div>
      </div>

      {/* Expanded editing panel */}
      {expanded && (
        <div
          className="px-3 pb-3 space-y-3 border-t"
          style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-ink) 2%, var(--color-surface))" }}
        >
          {/* Tip */}
          {entry?.tip && (
            <p className="text-[10px] leading-relaxed pt-2" style={{ color: "var(--color-ink-muted)" }}>
              <i className="ri-information-line mr-1" style={{ color: categoryColor }} />
              {entry.tip}
            </p>
          )}

          {/* Mode selector in expanded panel */}
          {hasModes && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                Power mode
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {load.modes?.map((mode) => {
                  const isActive = load.activeModeId === mode.id;
                  return (
                    <button
                      key={mode.id}
                      onClick={() => handleModeSwitch(mode.id)}
                      className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer transition-all hover:opacity-80"
                      style={{
                        background: isActive
                          ? mode.isAc
                            ? "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))"
                            : "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))"
                          : "var(--color-surface-muted)",
                        color: isActive
                          ? mode.isAc
                            ? "var(--color-build)"
                            : "var(--color-learn)"
                          : "var(--color-ink-faint)",
                        border: isActive
                          ? `1.5px solid ${mode.isAc ? "var(--color-build)" : "var(--color-learn)"}`
                          : "1px solid var(--color-border)",
                      }}
                    >
                      <span className={`w-2 h-2 rounded-full ${mode.isAc ? "bg-amber-500" : "bg-emerald-500"}`} />
                      {mode.label} ({mode.watts}W)
                    </button>
                  );
                })}
              </div>
              <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                {load.isAc
                  ? "AC mode runs via inverter — adds ~10% battery overhead"
                  : "DC mode runs direct from battery — most efficient"}
              </p>
            </div>
          )}

          {/* Watts + Duration — same row */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Watts & Duration</span>
              <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                {load.watts}W · {durHoursNum > 0 ? `${durHoursNum}h ` : ""}{durMinsNum > 0 ? `${durMinsNum}m` : durHoursNum === 0 ? "1m" : ""}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Watts */}
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={load.watts}
                  onChange={(e) => { const v = parseInt(e.target.value); if (!isNaN(v) && v > 0) onEdit({ watts: v }); }}
                  className="w-24 px-2 py-1.5 rounded-lg text-xs text-center outline-none"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}
                />
                <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>W</span>
              </div>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>·</span>
              {/* Hours — wider, allows clearing to empty then typing 0-24 */}
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="numeric"
                  value={hourStr}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setHourStr(raw);
                    if (raw === "" || raw === "-") return;
                    const h = parseInt(raw, 10);
                    if (!isNaN(h) && h >= 0 && h <= 24) {
                      applyDuration(h, parseInt(minStr || "0", 10) || 0);
                    }
                  }}
                  onBlur={() => {
                    const h = Math.max(0, Math.min(24, parseInt(hourStr, 10) || 0));
                    setHourStr(String(h));
                    applyDuration(h, parseInt(minStr || "0", 10) || 0);
                  }}
                  placeholder="0"
                  className="px-2 py-1.5 rounded-lg text-xs text-center outline-none"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)", width: "52px" }}
                />
                <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>h</span>
              </div>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>:</span>
              {/* Minutes — wider, allows clearing to empty then typing 0-59 */}
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="numeric"
                  value={minStr}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setMinStr(raw);
                    if (raw === "" || raw === "-") return;
                    const m = parseInt(raw, 10);
                    if (!isNaN(m) && m >= 0 && m <= 59) {
                      applyDuration(parseInt(hourStr || "0", 10) || 0, m);
                    }
                  }}
                  onBlur={() => {
                    const m = Math.max(0, Math.min(59, parseInt(minStr, 10) || 0));
                    setMinStr(String(m));
                    applyDuration(parseInt(hourStr || "0", 10) || 0, m);
                  }}
                  placeholder="0"
                  className="px-2 py-1.5 rounded-lg text-xs text-center outline-none"
                  style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)", width: "52px" }}
                />
                <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>m</span>
              </div>
            </div>
          </div>

          {/* Season assignment — always visible when showSeasonBadge, all 4 seasons shown */}
          {showSeasonBadge && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                Active seasons
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {ALL_SEASONS.map((s) => {
                  const isAvailable = availSeasons.includes(s);
                  const isActive = load.activeSeasons.length === 0 || load.activeSeasons.includes(s);
                  const sColor = getSeasonColor(s);
                  return (
                    <button
                      key={s}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isAvailable) return;
                        const current = load.activeSeasons.length === 0 ? ALL_SEASONS : [...load.activeSeasons];
                        const next = isActive ? current.filter((x) => x !== s) : [...current, s];
                        onEdit({ activeSeasons: next.length === 4 ? [] : next });
                      }}
                      className="text-[9px] font-bold px-2 py-1 rounded-lg transition-all"
                      style={{
                        background: isActive && isAvailable ? `color-mix(in srgb, ${sColor} 15%, var(--color-surface))` : "var(--color-surface-muted)",
                        color: isActive && isAvailable ? sColor : "var(--color-ink-faint)",
                        border: isActive && isAvailable ? `1px solid ${sColor}` : "1px solid var(--color-border)",
                        cursor: isAvailable ? "pointer" : "not-allowed",
                        opacity: isAvailable ? 1 : 0.45,
                      }}
                      title={isAvailable ? `Toggle ${s} season` : `${s} not selected in this plan`}
                    >
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </button>
                  );
                })}
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  {load.activeSeasons.length === 0 ? "(all)" : `(${load.activeSeasons.length})`}
                </span>
              </div>
            </div>
          )}

          {/* Close button — collapses the card */}
          <div className="pt-1">
            <button
              onClick={() => setExpanded(false)}
              className="w-full flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all hover:opacity-80"
              style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }}
            >
              <i className="ri-arrow-up-s-line" /> Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}