import { useRef, useCallback, useMemo } from "react";

const COMPASS_LABELS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

function degToLabel(deg: number): string {
  const idx = Math.round(deg / 22.5) % 16;
  return COMPASS_LABELS[idx];
}

function getDirectionNote(deg: number, lat: number | null): string {
  const label = degToLabel(deg);
  if (lat === null) {
    if (deg === 0 || deg === 360) return "North — optimal for Southern Hemisphere";
    if (deg === 180) return "South — optimal for Northern Hemisphere";
    return `${label} (${deg}°) — set your location to see hemisphere guidance`;
  }
  const isSH = lat < 0;
  if (isSH) {
    if (deg >= 337.5 || deg <= 22.5) return `${label} (${deg}°) — Optimal for Southern Hemisphere`;
    if (deg >= 157.5 && deg <= 202.5) return `${label} (${deg}°) — Facing away from sun (SH) — significant yield loss`;
    return `${label} (${deg}°) — Southern Hemisphere: NW (315°) → N (0°) → NE (45°) · Ideal: North (0°)`;
  } else {
    if (deg >= 157.5 && deg <= 202.5) return `${label} (${deg}°) — Optimal for Northern Hemisphere`;
    if (deg >= 337.5 || deg <= 22.5) return `${label} (${deg}°) — Facing away from sun (NH) — significant yield loss`;
    return `${label} (${deg}°) — Northern Hemisphere: SW (225°) → S (180°) → SE (135°) · Ideal: South (180°)`;
  }
}

function isOptimal(deg: number, lat: number | null): boolean {
  if (lat === null) return false;
  const isSH = lat < 0;
  if (isSH) return deg >= 337.5 || deg <= 22.5;
  return deg >= 157.5 && deg <= 202.5;
}

// Get optimal direction based on latitude
function getOptimalDirection(lat: number | null): number {
  if (lat === null) return 0;
  // Southern Hemisphere: face North (0°)
  // Northern Hemisphere: face South (180°)
  return lat < 0 ? 0 : 180;
}

interface Props {
  value: number; // 0–359
  onChange: (val: number) => void;
  color: string;
  lat: number | null;
}

export default function RoofDirectionDial({ value, onChange, color, lat }: Props) {
  const dialRef = useRef<SVGSVGElement>(null);

  const getAngleFromEvent = useCallback((clientX: number, clientY: number): number => {
    if (!dialRef.current) return value;
    const rect = dialRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    let angle = Math.atan2(dx, -dy) * (180 / Math.PI);
    if (angle < 0) angle += 360;
    // Snap to 15° increments
    return Math.round(angle / 15) * 15 % 360;
  }, [value]);

  const handleMouseDown = (e: React.MouseEvent) => {
    onChange(getAngleFromEvent(e.clientX, e.clientY));
    const onMove = (ev: MouseEvent) => onChange(getAngleFromEvent(ev.clientX, ev.clientY));
    const onUp = () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    onChange(getAngleFromEvent(t.clientX, t.clientY));
    const onMove = (ev: TouchEvent) => onChange(getAngleFromEvent(ev.touches[0].clientX, ev.touches[0].clientY));
    const onEnd = () => { window.removeEventListener("touchmove", onMove); window.removeEventListener("touchend", onEnd); };
    window.addEventListener("touchmove", onMove);
    window.addEventListener("touchend", onEnd);
  };

  const note = getDirectionNote(value, lat);
  const optimal = isOptimal(value, lat);
  const label = degToLabel(value);

  // SVG compass
  const R = 52;
  const cx = 65;
  const cy = 65;
  const needleRad = (value - 90) * (Math.PI / 180);
  const needleTipX = cx + R * 0.75 * Math.cos(needleRad);
  const needleTipY = cy + R * 0.75 * Math.sin(needleRad);

  // Only show cardinal direction buttons for cleaner UI
  const cardinalButtons = useMemo(() => [
    { deg: 0, label: "N" },
    { deg: 45, label: "NE" },
    { deg: 90, label: "E" },
    { deg: 135, label: "SE" },
    { deg: 180, label: "S" },
    { deg: 225, label: "SW" },
    { deg: 270, label: "W" },
    { deg: 315, label: "NW" },
  ], []);

  // Optimal direction for current location
  const optimalDir = getOptimalDirection(lat);

  return (
    <div className="bg-[#141414] border border-white/10 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-white/40 uppercase tracking-wider">Roof Direction</p>
        <span className="text-lg font-extrabold" style={{ color }}>{value}° — {label}</span>
      </div>

      {/* Compass dial */}
      <div className="flex justify-center mb-3">
        <svg
          ref={dialRef}
          width="130"
          height="130"
          viewBox="0 0 130 130"
          className="cursor-pointer select-none"
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
        >
          {/* Outer ring */}
          <circle cx={cx} cy={cy} r={R + 8} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
          {/* Inner ring */}
          <circle cx={cx} cy={cy} r={R - 8} fill="color-mix(in srgb, #000 30%, transparent)" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

          {/* Compass tick marks — every 15° */}
          {Array.from({ length: 24 }).map((_, i) => {
            const angle = (i * 15 - 90) * (Math.PI / 180);
            const isCardinal = i % 6 === 0;
            const isIntercardinal = i % 3 === 0;
            const innerR = R - 4;
            const outerR = isCardinal ? R + 4 : isIntercardinal ? R + 2 : R;
            const x1 = cx + innerR * Math.cos(angle);
            const y1 = cy + innerR * Math.sin(angle);
            const x2 = cx + outerR * Math.cos(angle);
            const y2 = cy + outerR * Math.sin(angle);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isCardinal ? color : "rgba(255,255,255,0.15)"}
                strokeWidth={isCardinal ? 1.5 : isIntercardinal ? 1 : 0.5}
              />
            );
          })}

          {/* Cardinal labels */}
          {["N", "E", "S", "W"].map((lbl, i) => {
            const angle = (i * 90 - 90) * (Math.PI / 180);
            const lx = cx + (R + 16) * Math.cos(angle);
            const ly = cy + (R + 16) * Math.sin(angle);
            return (
              <text
                key={lbl}
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10"
                fontWeight="700"
                fill="rgba(255,255,255,0.5)"
              >
                {lbl}
              </text>
            );
          })}

          {/* Optimal direction indicator */}
          {lat !== null && (
            <>
              <line
                x1={cx}
                y1={cy}
                x2={cx + R * 0.6 * Math.cos((optimalDir - 90) * (Math.PI / 180))}
                y2={cy + R * 0.6 * Math.sin((optimalDir - 90) * (Math.PI / 180))}
                stroke="#22c55e"
                strokeWidth="2"
                strokeDasharray="4 2"
                opacity="0.5"
              />
              <circle
                cx={cx + R * 0.6 * Math.cos((optimalDir - 90) * (Math.PI / 180))}
                cy={cy + R * 0.6 * Math.sin((optimalDir - 90) * (Math.PI / 180))}
                r="4"
                fill="#22c55e"
                opacity="0.4"
              />
            </>
          )}

          {/* Needle */}
          <line
            x1={cx}
            y1={cy}
            x2={needleTipX}
            y2={needleTipY}
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.9"
          />
          {/* Needle tip */}
          <circle cx={needleTipX} cy={needleTipY} r="5" fill={color} />
          <circle cx={needleTipX} cy={needleTipY} r="2.5" fill="white" opacity="0.9" />
          {/* Center */}
          <circle cx={cx} cy={cy} r="4" fill="rgba(255,255,255,0.15)" />
          <circle cx={cx} cy={cy} r="2" fill={color} opacity="0.6" />
        </svg>
      </div>

      {/* Compass buttons row */}
      <div className="flex items-center justify-center gap-1 mb-3 flex-wrap">
        {cardinalButtons.map(({ deg, label: lbl }) => {
          const isActive = value === deg;
          const isOptimalBtn = lat !== null && deg === optimalDir;
          return (
            <button
              key={deg}
              onClick={() => onChange(deg)}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-bold transition-all cursor-pointer"
              style={isActive ? {
                backgroundColor: `${color}25`,
                color,
                border: `1px solid ${color}50`,
              } : isOptimalBtn ? {
                backgroundColor: "rgba(34,197,94,0.15)",
                color: "#22c55e",
                border: "1px solid rgba(34,197,94,0.3)",
              } : {
                backgroundColor: "rgba(255,255,255,0.04)",
                color: "rgba(255,255,255,0.35)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            >
              {lbl}
            </button>
          );
        })}
      </div>

      {/* Note */}
      <div
        className="rounded-lg px-3 py-2 text-xs leading-relaxed"
        style={{
          backgroundColor: optimal ? "rgba(34,197,94,0.1)" : `${color}10`,
          color: optimal ? "#86efac" : `${color}cc`,
          border: optimal ? "1px solid rgba(34,197,94,0.2)" : "none",
        }}
      >
        {optimal && <i className="ri-checkbox-circle-fill mr-1.5 text-[var(--color-success)]" />}
        {note}
      </div>

      {/* Optimal button */}
      {lat !== null && value !== optimalDir && (
        <button
          onClick={() => onChange(optimalDir)}
          className="w-full mt-2 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5"
          style={{
            backgroundColor: "rgba(34,197,94,0.1)",
            color: "#22c55e",
            border: "1px solid rgba(34,197,94,0.2)",
          }}
        >
          <i className="ri-compass-3-line" />
          Set to optimal ({optimalDir}°)
        </button>
      )}
    </div>
  );
}
