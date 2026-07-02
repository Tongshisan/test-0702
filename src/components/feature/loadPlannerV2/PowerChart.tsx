import { type PeakCoincidenceResult, type TimeSlot, TIME_SLOTS } from "./types";
import { fmtW } from "./energy";

interface Props {
  peakCoincidence: PeakCoincidenceResult;
  inverterWatts?: number;
}

const SLOT_ICONS: Record<string, string> = {
  "early-morning": "ri-sun-foggy-line",
  morning:         "ri-sun-line",
  midday:          "ri-sun-fill",
  afternoon:       "ri-contrast-2-line",
  evening:         "ri-moon-line",
  night:           "ri-moon-fill",
  "all-day":       "ri-timer-flash-line",
};

const SLOT_BG_CLASS: Record<string, string> = {
  "early-morning": "bg-accent-100/60",
  morning:         "bg-accent-200/60",
  midday:          "bg-primary-100/60",
  afternoon:       "bg-secondary-100/60",
  evening:         "bg-primary-200/60",
  night:           "bg-secondary-200/60",
  "all-day":       "bg-background-100",
};

const SLOT_BAR_CLASS: Record<string, string> = {
  "early-morning": "bg-accent-400",
  morning:         "bg-accent-500",
  midday:          "bg-primary-500",
  afternoon:       "bg-secondary-500",
  evening:         "bg-primary-600",
  night:           "bg-secondary-600",
  "all-day":       "bg-foreground-400",
};

const SLOT_TEXT_CLASS: Record<string, string> = {
  "early-morning": "text-accent-700",
  morning:         "text-accent-700",
  midday:          "text-primary-700",
  afternoon:       "text-secondary-700",
  evening:         "text-primary-700",
  night:           "text-secondary-700",
  "all-day":       "text-foreground-600",
};

export default function PowerChart({ peakCoincidence, inverterWatts }: Props) {
  // Use non-all-day slots for charting
  const chartSlots = TIME_SLOTS.filter((s) => s.id !== "all-day");
  const maxW = Math.max(...chartSlots.map((s) => peakCoincidence.bySlot[s.id]?.coincidentW ?? 0), 100);
  const peakSlot = peakCoincidence.peakSlot;
  const peakW = peakCoincidence.peakW;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Power by time of day
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            All-day loads contribute to every slot. Peak:{" "}
            <span className="font-bold" style={{ color: peakW > (inverterWatts ?? Infinity) ? "var(--color-warning)" : "var(--color-ink)" }}>
              {fmtW(peakW)}
            </span>
            {peakSlot && (
              <span style={{ color: "var(--color-ink-faint)" }}>
                {" "}at {TIME_SLOTS.find((s) => s.id === peakSlot)?.label ?? peakSlot}
              </span>
            )}
          </p>
        </div>
        {inverterWatts && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border)" }}>
            <i className="ri-flashlight-line" />
            Inverter limit: {fmtW(inverterWatts)}
          </div>
        )}
      </div>

      {/* Bars */}
      <div className="space-y-1.5">
        {chartSlots.map((slot) => {
          const data = peakCoincidence.bySlot[slot.id];
          if (!data) return null;
          const pct = maxW > 0 ? (data.coincidentW / maxW) * 100 : 0;
          const isOverInverter = inverterWatts && data.coincidentW > inverterWatts;
          const isPeakSlot = slot.id === peakSlot;
          const hasLoads = data.loadCount > 0;

          return (
            <div key={slot.id} className={`rounded-lg overflow-hidden ${!hasLoads ? "opacity-30" : ""}`}>
              <div className={`flex items-center gap-2 px-3 py-2 ${SLOT_BG_CLASS[slot.id] || "bg-background-50"}`}>
                {/* Icon */}
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                  <i className={`${SLOT_ICONS[slot.id] || "ri-time-line"} text-[11px] ${SLOT_TEXT_CLASS[slot.id] || "text-foreground-500"}`} />
                </div>

                {/* Label + time */}
                <div className="w-28 flex-shrink-0">
                  <p className="text-[10px] font-semibold leading-none" style={{ color: "var(--color-ink)" }}>
                    {slot.label}
                  </p>
                  <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                    {slot.hours}
                  </p>
                </div>

                {/* Bar */}
                <div className="flex-1 flex items-center gap-2">
                  <div className="flex-1 h-3 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                    {hasLoads && (
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${isOverInverter ? "bg-amber-500" : SLOT_BAR_CLASS[slot.id] || "bg-foreground-400"}`}
                        style={{ width: `${Math.max(pct, 2)}%` }}
                      />
                    )}
                  </div>

                  {/* Wattage */}
                  <div className="w-14 text-right flex-shrink-0">
                    {hasLoads ? (
                      <span
                        className={`text-[10px] font-bold ${isPeakSlot && isOverInverter ? "" : ""}`}
                        style={{ color: isOverInverter ? "var(--color-warning)" : "var(--color-ink)" }}
                      >
                        {fmtW(data.coincidentW)}
                        {isOverInverter && <i className="ri-alert-fill ml-0.5 text-[8px]" />}
                      </span>
                    ) : (
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>—</span>
                    )}
                  </div>

                  {/* Load count */}
                  <div className="w-10 text-right flex-shrink-0">
                    {hasLoads && (
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                        {data.loadCount} load{data.loadCount !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Load names (only for peak slot or if ≤3 loads) */}
              {hasLoads && isPeakSlot && data.names.length > 0 && (
                <div
                  className="px-3 pb-2 pt-1 flex flex-wrap gap-1"
                  style={{ background: "var(--color-surface-subtle)" }}
                >
                  {data.names.map((name) => (
                    <span
                      key={name}
                      className="text-[9px] px-1.5 py-0.5 rounded font-medium"
                      style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                    >
                      {name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Inverter limit line note */}
      {inverterWatts && peakW > inverterWatts && (
        <div
          className="flex items-start gap-2 px-3 py-2.5 rounded-xl text-[11px]"
          style={{
            background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border))",
            color: "var(--color-ink-muted)",
          }}
        >
          <i className="ri-information-line flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
          <span>
            <span className="font-bold" style={{ color: "var(--color-warning)" }}>Stagger tip:</span>{" "}
            Move some loads to <strong>early morning</strong> or <strong>afternoon</strong> slots to lower the {TIME_SLOTS.find((s) => s.id === peakSlot)?.label ?? ""} peak.
            Each slot is typically 2–4h so loads can run back-to-back without clashing.
          </span>
        </div>
      )}
    </div>
  );
}