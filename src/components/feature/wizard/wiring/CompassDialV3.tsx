import { useRef, useState, useCallback, useEffect } from "react";

interface Props {
  value: number | null;
  onChange: (v: number | null) => void;
  recommended: number | null;
  disabled?: boolean;
  latitude?: number | null;
}

/**
 * CompassDialV3 — hemisphere-aware half-circle compass.
 *
 * Northern hemisphere: half-circle spans W (270°) → N (0°/360°) → E (90°)
 *   optimal = S (180°) is at the centre-top of the arc
 *   Only azimuths 0–180 make sense for the northern sun
 *
 * Southern hemisphere: half-circle spans W (270°) → S (180°) → E (90°)
 *   optimal = N (0°/360°) is at the centre-top of the arc
 *   Only azimuths 180–360 make sense for the southern sun
 *
 * The draggable zone is the arc (half circle) only.
 * The drag handle sits ON the arc — so users naturally grab the needle tip.
 */

function normalize(deg: number): number {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

/** Format a compass degree as a cardinal label */
function degToCardinal(deg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const idx = Math.round(deg / 22.5) % 16;
  return dirs[idx];
}

export default function CompassDialV3({ value, onChange, recommended, disabled, latitude }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isNorthern = latitude == null || latitude >= 0;

  // Arc spans the "sun side" half:
  //   Northern: W(270) → top(0/360) → E(90)  — valid azimuths: 0–180
  //   Southern: E(90) → top(180) → W(270)    — valid azimuths: 180–360
  const arcStartDeg = isNorthern ? 270 : 90;  // W or E
  const arcEndDeg   = isNorthern ? 90  : 270; // E or W
  const optimalDeg  = recommended ?? (isNorthern ? 180 : 0);  // S or N

  // Clamp the current value to the valid half
  const clampAzimuth = useCallback((deg: number): number => {
    const n = normalize(deg);
    if (isNorthern) {
      // Northern: valid range 0–180 (N through S, facing the equator/sun)
      // Map values outside this range to the nearest endpoint
      if (n > 180 && n <= 270) return 180; // clamp to S (right edge)
      if (n > 270 || n < 0) return 0;       // clamp to N (left edge)
      return n;
    } else {
      // Southern: valid range 180–360 (S through N, facing the equator/sun)
      if (n < 180 && n >= 90) return 180;   // clamp to S (left edge)
      if (n < 90) return 360;               // clamp to N (right edge)
      return n;
    }
  }, [isNorthern]);

  const activeRaw = value ?? optimalDeg;
  const active = disabled ? optimalDeg : clampAzimuth(activeRaw);
  // Rounded integer for display — no decimals ever
  const activeDisplay = Math.round(active);

  // SVG dimensions
  const W = 200;
  const H = 140; // shorter since it's a half-circle
  const cx = 100;
  const cy = 130; // pivot at the bottom centre
  const r = 100;

  /**
   * Map compass azimuth → SVG angle (radians).
   *
   * We rotate the arc so the optimal direction (S or N) is at the very top.
   * The half-circle goes from W to E passing through the optimal direction.
   *
   * In SVG, 0 rad = right, -π/2 rad = up.
   *
   * Northern: S(180°) at top → SVG angle 0 maps to azimuth 90°
   *   svgRad = (azimuth - 90°) × π/180 - π/2
   *   simplifies to: svgRad = (azimuth - 180°) × π/180 - π/2
   *
   * Actually simpler: let topDeg = optimalDeg
   *   offset so topDeg maps to SVG -π/2 (straight up)
   *   svgRad = (azimuth - topDeg) * π/180 - π/2
   */
  const compassToSvgRad = useCallback((az: number): number => {
    return ((az - optimalDeg) * Math.PI) / 180 - Math.PI / 2;
  }, [optimalDeg]);

  /** Map SVG angle back to compass azimuth */
  const svgRadToCompass = useCallback((svgRad: number): number => {
    const rawDeg = ((svgRad + Math.PI / 2) * 180) / Math.PI + optimalDeg;
    return normalize(rawDeg);
  }, [optimalDeg]);

  const azToPoint = useCallback((az: number, radius = r) => {
    const a = compassToSvgRad(az);
    return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
  }, [compassToSvgRad]);

  // Arc endpoints (E and W)
  const arcStart = azToPoint(arcStartDeg); // W or E
  const arcEnd   = azToPoint(arcEndDeg);   // E or W
  // The arc goes the short way through the optimal direction (top)
  // Since our mapping centres optimal at top, arcStart is at -π and arcEnd is at 0 (or reverse)
  // sweepFlag=0 means counter-clockwise in SVG
  const arcPath = `M ${arcStart.x} ${arcStart.y} A ${r} ${r} 0 0 1 ${arcEnd.x} ${arcEnd.y}`;

  // Needle tip — on the arc
  const needlePt = azToPoint(active);

  // Optimal dot position
  const optimalPt = azToPoint(optimalDeg);

  // Sun band: ±45° around optimal on the arc
  const sunBandStart = azToPoint(normalize(optimalDeg - 45));
  const sunBandEnd   = azToPoint(normalize(optimalDeg + 45));
  const sunBandPath = `M ${sunBandStart.x} ${sunBandStart.y} A ${r} ${r} 0 0 1 ${sunBandEnd.x} ${sunBandEnd.y}`;

  // Tick marks every 15° along the arc
  const tickMarks = [];
  const stepDeg = isNorthern ? 1 : -1;
  for (let i = 0; i <= 12; i++) {
    const az = normalize(arcStartDeg + i * 15 * (isNorthern ? 1 : -1));
    const isMajor = i % 3 === 0;
    const isOpt = Math.abs(az - optimalDeg) < 1 || Math.abs(az - optimalDeg - 360) < 1 || Math.abs(az - optimalDeg + 360) < 1;
    const a = compassToSvgRad(az);
    const outerR = isMajor ? r + 4 : r + 2;
    const innerR = isMajor ? r - 10 : r - 5;
    tickMarks.push({
      az, isMajor, isOpt,
      x1: cx + innerR * Math.cos(a), y1: cy + innerR * Math.sin(a),
      x2: cx + outerR * Math.cos(a), y2: cy + outerR * Math.sin(a),
    });
  }

  // Cardinal labels at W, midpoint (optimal/top), E
  const cardinalPts = [
    { az: arcStartDeg, label: isNorthern ? "W" : "E", r: r + 16 },
    { az: optimalDeg, label: isNorthern ? "S" : "N", r: r + 16, isOpt: true },
    { az: normalize(optimalDeg - 90), label: isNorthern ? "SE" : "NW", r: r + 16 },
    { az: normalize(optimalDeg + 90), label: isNorthern ? "SW" : "NE", r: r + 16 },
    { az: arcEndDeg, label: isNorthern ? "E" : "W", r: r + 16 },
  ];

  // ── Drag interaction — only on the arc area ──────────────────────────────
  /** Convert client XY → azimuth, clamped to valid half */
  const clientToAzimuth = useCallback((clientX: number, clientY: number): number => {
    if (!svgRef.current) return active;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = (clientX - rect.left) * (W / rect.width);
    const svgY = (clientY - rect.top) * (H / rect.height);
    const dx = svgX - cx;
    const dy = svgY - cy;
    // Only allow drags in the upper half-plane (dy <= 0, i.e. above pivot)
    // This prevents needle from going past the arc endpoints
    const clampedDy = Math.min(dy, 0);
    const svgAngle = Math.atan2(clampedDy, dx);
    const rawAz = svgRadToCompass(svgAngle);
    return clampAzimuth(rawAz);
  }, [active, svgRadToCompass, clampAzimuth]);

  const handleMouseDown = useCallback((e: React.MouseEvent<SVGCircleElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, [disabled]);

  const handleSvgClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (disabled || isDragging) return;
    const newAz = clientToAzimuth(e.clientX, e.clientY);
    // Only register click if user clicked above the pivot (upper half of the dial)
    const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const svgY = (e.clientY - rect.top) * (H / rect.height);
    if (svgY < cy) onChange(newAz);
  }, [disabled, isDragging, clientToAzimuth, onChange]);

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: MouseEvent | TouchEvent) => {
      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
      const newAz = clientToAzimuth(clientX, clientY);
      onChange(newAz);
    };
    const onUp = () => setIsDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
    };
  }, [isDragging, onChange, clientToAzimuth]);

  // Needle line: from pivot (cx, cy) to the arc
  const needleLinePt = azToPoint(active, r - 14);

  return (
    <div className="flex flex-col items-center w-full h-full justify-between py-1">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full flex-1"
        style={{
          cursor: disabled ? "default" : "crosshair",
          userSelect: "none",
          touchAction: "none",
        }}
        onClick={handleSvgClick}
      >
        {/* Sun band glow on the arc */}
        {!disabled && (
          <>
            <path
              d={sunBandPath}
              fill="none"
              stroke="color-mix(in srgb, var(--color-season-summer) 20%, transparent)"
              strokeWidth={18}
              strokeLinecap="round"
            />
            <path
              d={sunBandPath}
              fill="none"
              stroke="var(--color-season-summer)"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeDasharray="3 3"
              opacity={0.6}
            />
          </>
        )}

        {/* Main arc (half circle) */}
        <path
          d={arcPath}
          fill="none"
          stroke="var(--color-surface-border)"
          strokeWidth={2.5}
        />

        {/* Tick marks */}
        {tickMarks.map((t, i) => (
          <line
            key={i}
            x1={t.x1} y1={t.y1}
            x2={t.x2} y2={t.y2}
            stroke={t.isOpt ? "var(--color-success)" : t.isMajor ? "var(--color-ink-muted)" : "var(--color-surface-border)"}
            strokeWidth={t.isMajor ? 1.5 : 0.8}
          />
        ))}

        {/* Cardinal labels */}
        {cardinalPts.map(({ az, label, r: lr, isOpt }) => {
          const a = compassToSvgRad(az);
          const lx = cx + lr * Math.cos(a);
          const ly = cy + lr * Math.sin(a) + 4;
          return (
            <text
              key={label}
              x={lx}
              y={ly}
              textAnchor="middle"
              fill={isOpt ? "var(--color-success)" : "var(--color-ink-muted)"}
              fontSize={isOpt ? 10 : 9}
              fontWeight={isOpt ? 800 : 600}
              fontFamily="system-ui"
            >
              {label}
              {isOpt && (
                <tspan x={lx} dy={10} fontSize={6} fill="var(--color-success)" fontWeight={700}>
                  optimal
                </tspan>
              )}
            </text>
          );
        })}

        {/* E / W labels at arc ends */}
        <text x={arcStart.x - 12} y={arcStart.y + 4} textAnchor="middle"
          fill="var(--color-ink-faint)" fontSize={8} fontWeight={600} fontFamily="system-ui">
          {isNorthern ? "W" : "E"}
        </text>
        <text x={arcEnd.x + 12} y={arcEnd.y + 4} textAnchor="middle"
          fill="var(--color-ink-faint)" fontSize={8} fontWeight={600} fontFamily="system-ui">
          {isNorthern ? "E" : "W"}
        </text>

        {/* Optimal dot on arc */}
        {!disabled && (
          <circle
            cx={optimalPt.x} cy={optimalPt.y} r={5}
            fill="var(--color-success)"
            stroke="var(--color-card)"
            strokeWidth={1.5}
          />
        )}

        {/* Needle line from pivot to arc */}
        {!disabled && (
          <line
            x1={cx} y1={cy}
            x2={needleLinePt.x} y2={needleLinePt.y}
            stroke="var(--color-build)"
            strokeWidth={2.5}
            strokeLinecap="round"
            opacity={0.85}
          />
        )}

        {/* Pivot centre */}
        <circle
          cx={cx} cy={cy} r={7}
          fill="var(--color-card)"
          stroke={disabled ? "var(--color-surface-border)" : "var(--color-build)"}
          strokeWidth={2}
        />
        <circle cx={cx} cy={cy} r={2.5} fill="var(--color-ink-muted)" />

        {/* Draggable handle — only the needle tip on the arc */}
        {!disabled && (
          <>
            {/* Wider invisible hit target */}
            <circle
              cx={needlePt.x} cy={needlePt.y} r={18}
              fill="transparent"
              style={{ cursor: isDragging ? "grabbing" : "grab" }}
              onMouseDown={handleMouseDown}
              onTouchStart={(e) => {
                e.stopPropagation();
                setIsDragging(true);
              }}
            />
            {/* Visible handle */}
            <circle
              cx={needlePt.x} cy={needlePt.y} r={10}
              fill="var(--color-build)"
              fillOpacity={0.15}
              stroke="none"
              style={{ pointerEvents: "none" }}
            />
            <circle
              cx={needlePt.x} cy={needlePt.y} r={6}
              fill="var(--color-build)"
              stroke="var(--color-card)"
              strokeWidth={2}
              style={{ pointerEvents: "none" }}
            />
          </>
        )}

        {/* Disabled overlay */}
        {disabled && (
          <>
            <path d={arcPath} fill="none" stroke="var(--color-surface-border)" strokeWidth={2} strokeDasharray="4 4" opacity={0.5} />
            <text x={cx} y={cy - 20} textAnchor="middle"
              fill="var(--color-ink-faint)" fontSize={8} fontWeight={700} fontFamily="system-ui">
              Flat mount
            </text>
          </>
        )}
      </svg>

      {/* Readout row */}
      <div className="flex flex-col items-center gap-0.5 pb-1">
        <p
          className="text-[13px] font-black tabular-nums leading-none"
          style={{ color: disabled ? "var(--color-ink-faint)" : "var(--color-ink)" }}
        >
          {activeDisplay}°
        </p>
        <p
          className="text-[8px] font-bold"
          style={{ color: disabled ? "var(--color-surface-border)" : "var(--color-ink-muted)" }}
        >
          {degToCardinal(active)}
        </p>
        {!disabled && recommended != null && Math.abs(active - recommended) > 3 && (
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onChange(clampAzimuth(recommended)); }}
            className="text-[7px] font-bold mt-0.5 px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
            style={{
              background: "color-mix(in srgb, var(--color-success) 12%, var(--color-card))",
              color: "var(--color-success)",
              border: "1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-surface-border))",
            }}
          >
            <i className="ri-compass-3-line mr-0.5 text-[6px]" />Optimal {Math.round(recommended)}°
          </button>
        )}
        {disabled && (
          <p className="text-[8px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
            Flat — direction irrelevant
          </p>
        )}
      </div>
    </div>
  );
}