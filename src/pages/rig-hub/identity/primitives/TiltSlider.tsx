/**
 * TiltSlider — 0–90° slider with smart default note.
 * Shows a visual panel silhouette that rotates with the value.
 */

import { P } from "../constants";

interface Props {
  value: number | null;
  onChange: (deg: number | null) => void;
  smartDefault?: number | null;
  smartDefaultNote?: string;
}

export default function TiltSlider({ value, onChange, smartDefault, smartDefaultNote }: Props) {
  const displayVal = value ?? 0;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(parseInt(e.target.value, 10));
  };

  const applySmartDefault = () => {
    if (smartDefault != null) onChange(smartDefault);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: P.inkFaint }}>
          Panel tilt
        </p>
        <span className="text-xs font-extrabold" style={{ color: P.ink }}>
          {value != null ? `${value}°` : "—"}
        </span>
      </div>

      {/* Visual panel silhouette */}
      <div className="flex items-end gap-3 mb-3">
        <div className="relative w-12 h-12 flex-shrink-0 flex items-end justify-center">
          {/* Ground line */}
          <div className="absolute bottom-0 left-0 right-0 h-px" style={{ background: P.border }} />
          {/* Panel */}
          <div
            className="w-8 h-1.5 rounded-sm origin-bottom-left transition-transform"
            style={{
              background: P.a,
              transform: `rotate(-${displayVal}deg)`,
              transformOrigin: "bottom left",
              marginBottom: "1px",
              marginLeft: "8px",
            }}
          />
        </div>

        <div className="flex-1">
          <input
            type="range"
            min={0}
            max={90}
            step={1}
            value={displayVal}
            onChange={handleChange}
            className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, ${P.a} 0%, ${P.a} ${(displayVal / 90) * 100}%, ${P.border} ${(displayVal / 90) * 100}%, ${P.border} 100%)`,
              accentColor: P.a,
            }}
          />
          <div className="flex justify-between mt-1">
            <span className="text-[9px]" style={{ color: P.inkFaint }}>0° flat</span>
            <span className="text-[9px]" style={{ color: P.inkFaint }}>45°</span>
            <span className="text-[9px]" style={{ color: P.inkFaint }}>90° wall</span>
          </div>
        </div>
      </div>

      {/* Smart default note */}
      {smartDefaultNote && (
        <div className="rounded-lg px-2.5 py-2 flex items-center justify-between gap-2" style={{ background: P.aSoft, border: `1px solid ${P.aMed}` }}>
          <p className="text-[10px]" style={{ color: P.aText }}>
            <i className="ri-lightbulb-line mr-1" />
            {smartDefaultNote}
          </p>
          {smartDefault != null && value !== smartDefault && (
            <button
              onClick={applySmartDefault}
              className="text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{ color: P.a }}
            >
              Apply {smartDefault}°
            </button>
          )}
        </div>
      )}
    </div>
  );
}