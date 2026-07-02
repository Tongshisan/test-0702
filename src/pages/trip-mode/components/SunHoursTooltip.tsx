import { useState } from "react";

interface SunHoursTooltipProps {
  avgSunHours: number;
  daylightHours: number;
}

export default function SunHoursTooltip({ avgSunHours, daylightHours }: SunHoursTooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-[10px] font-bold cursor-pointer transition-colors"
        style={{ color: "var(--color-warning)" }}
      >
        <i className="ri-question-line" />
        What's a "peak sun hour"?
      </button>

      {open && (
        <div
          className="absolute z-20 left-0 top-6 w-72 rounded-xl p-4"
          style={{ background: "#fff", border: "1px solid #e0dbd0", boxShadow: "0 4px 20px color-mix(in srgb, #0000.08)" }}
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>Peak Sun Hours Explained</p>
            <button onClick={() => setOpen(false)} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ color: "#a0b0a4" }}>
              <i className="ri-close-line text-xs" />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(249,115,22,0.08)" }}>
                <i className="ri-sun-line text-xs" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-[10px] font-bold" style={{ color: "#1c2b1e" }}>Peak Sun Hour (PSH)</p>
                <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
                  One hour of sunlight at 1000W/m² intensity — the standard for measuring solar panel output. Your {avgSunHours}h PSH means your panels produce their rated output for {avgSunHours} equivalent hours per day.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(56,189,248,0.08)" }}>
                <i className="ri-time-line text-xs" style={{ color: "#38bdf8" }} />
              </div>
              <div>
                <p className="text-[10px] font-bold" style={{ color: "#1c2b1e" }}>Daylight Hours</p>
                <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
                  Total hours the sun is above the horizon: ~{daylightHours}h here. But early morning and late afternoon light is weak — only the middle hours count as "peak."
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(34,197,94,0.08)" }}>
                <i className="ri-calculator-line text-xs" style={{ color: "var(--color-success)" }} />
              </div>
              <div>
                <p className="text-[10px] font-bold" style={{ color: "#1c2b1e" }}>The Math</p>
                <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>
                  {avgSunHours}h PSH × panel watts × 0.80 efficiency = your daily yield. That's why {avgSunHours}h PSH is more useful than {daylightHours}h of daylight for planning.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
