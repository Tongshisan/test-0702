/**
 * TiltDialV2 — Side-view solar panel tilt diagram
 *
 * Standard solar engineering convention:
 * - Sun on the LEFT, panel on the RIGHT tilting toward it
 * - Flat 2D panel surface with explicit angle geometry
 * - Two angle arcs: θ (panel tilt) and β (sun altitude) both from horizontal
 * - 90° perpendicular marker (⊥) at panel face when aligned
 * - Straight arrow rays — long sweep across the canvas
 * - θ + β = 90° relationship label when aligned
 */

import { useState, useCallback, useEffect, useRef } from "react";

interface Props {
  value: number | null;
  onChange: (v: number | null) => void;
  recommended: number | null;
  latitude: number | null;
  seasonProfile?: "summer" | "winter" | "year_round";
  compact?: boolean;
}

export default function TiltDialV2({
  value,
  onChange,
  recommended,
  latitude,
  seasonProfile = "year_round",
  compact = false,
}: Props) {
  const angle = value ?? 0;
  const svgRef = useRef<SVGSVGElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const latAbs = latitude != null ? Math.abs(latitude) : 35;

  // ── SVG geometry ───────────────────────────────────────────────────────
  const W = 320;
  const H = 210;

  // Panel pivot — moved left to keep panel inside canvas
  const pivotX = 185;
  const pivotY = 162;
  const panelLen = 110;
  const panelThick = 3; // flat 2D surface

  // ── Actual sun elevation for this season and latitude ──
  const summerElev = Math.min(85, 90 - latAbs + 23.5);
  const winterElev = Math.max(5, 90 - latAbs - 23.5);
  const yearElev = 90 - latAbs;
  const sunElevDeg =
    seasonProfile === "summer"
      ? summerElev
      : seasonProfile === "winter"
        ? winterElev
        : yearElev;

  // ── Panel geometry (leans LEFT toward sun) ────────────────────────────
  const toRad = (a: number) => (a * Math.PI) / 180;
  const cosA = Math.cos(toRad(angle));
  const sinA = Math.sin(toRad(angle));
  const dirX = cosA;
  const dirY = -sinA;
  const normX = -sinA;   // normal points left-up toward sun
  const normY = -cosA;

  const p0x = pivotX;
  const p0y = pivotY;
  const p1x = pivotX + panelLen * dirX;
  const p1y = pivotY + panelLen * dirY;
  const p2x = p1x + panelThick * normX;
  const p2y = p1y + panelThick * normY;
  const p3x = p0x + panelThick * normX;
  const p3y = p0y + panelThick * normY;

  // Panel face center
  const faceCx = p3x + 0.5 * (p2x - p3x);
  const faceCy = p3y + 0.5 * (p2y - p3y);

  // ── Sun position: placed along the panel normal direction from face center ──
  // This guarantees the central ray is always exactly perpendicular to the panel.
  // The sun is at the angular elevation sunElevDeg from horizontal, which is the
  // same direction as the panel normal when the panel is at the perfect angle.
  //
  // We use normX/normY as the direction (which already encodes the panel tilt),
  // but we want the sun to reflect the SEASON'S sun elevation, not just wherever
  // the panel happens to point. So we compute the sun direction from sunElevDeg
  // and shoot it from the face center outward.
  const elevRad = sunElevDeg * (Math.PI / 180);
  // Sun direction from panel face: upper-left, at angle sunElevDeg from horizontal
  const sunDirX = -Math.cos(elevRad);
  const sunDirY = -Math.sin(elevRad);

  // Shoot sun along its true direction from the face center, far enough to be
  // clearly visible, but clamp to stay inside the canvas.
  const sunMargin = 22;
  // Max distance along sunDir before hitting any canvas edge
  const maxDistLeft  = faceCx - sunMargin;       // to left edge
  const maxDistTop   = faceCy - sunMargin;        // to top edge
  const maxDistRight = (320 - faceCx - sunMargin); // to right edge (shouldn't apply)
  // sunDirX is negative (going left), sunDirY is negative (going up)
  const maxByX = Math.abs(sunDirX) > 0.001 ? maxDistLeft  / Math.abs(sunDirX) : 9999;
  const maxByY = Math.abs(sunDirY) > 0.001 ? maxDistTop   / Math.abs(sunDirY) : 9999;
  const idealDist = 155;
  const sunDist = Math.min(idealDist, maxByX * 0.92, maxByY * 0.92);

  const sunX = faceCx + sunDist * sunDirX;
  const sunY = faceCy + sunDist * sunDirY;

  // ── Alignment check ──────────────────────────────────────────────────────
  // Normal angle from horizontal = 90° − tilt
  // Sun elevation = sunElevDeg
  // Perfect alignment: normal angle == sun elevation
  const normalAngleDeg = 90 - angle;
  const misalignment = Math.abs(normalAngleDeg - sunElevDeg);
  const isAligned = misalignment < 8;
  const alignColor = isAligned ? "var(--color-success)" : "var(--color-warning)";
  const rayColor = isAligned ? "var(--color-success)" : "var(--color-warning)";

  // ── Ray targets (evenly spaced on panel face) ──
  const rayTargets = [0.22, 0.5, 0.78].map((t) => ({
    ex: p3x + t * (p2x - p3x),
    ey: p3y + t * (p2y - p3y),
  }));

  // 90° normal line: from face center, 45px along normal
  const normalLen = 45;
  const normalEndX = faceCx + normalLen * normX;
  const normalEndY = faceCy + normalLen * normY;

  // Protractor arc radii
  const thetaArcR = 56;
  const betaArcR = 78;

  // ── Arrowhead helper ──
  function arrowheadPoints(
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    size: number,
  ): string {
    const dx = ex - sx;
    const dy = ey - sy;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.1) return "";
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    const ax = ex - size * ux;
    const ay = ey - size * uy;
    const bx = ax + size * 0.5 * px;
    const by = ay + size * 0.5 * py;
    const cx = ax - size * 0.5 * px;
    const cy = ay - size * 0.5 * py;
    return `${ex},${ey} ${bx},${by} ${cx},${cy}`;
  }

  // ── 90° right-angle marker (perpendicular arc) ──
  // Drawn at the central ray intersection point on the panel face
  const centralTarget = rayTargets[1];
  const perpMarkerSize = 10;
  const perpMarkerPath = (() => {
    const tx = centralTarget.ex;
    const ty = centralTarget.ey;
    const sx = tx + perpMarkerSize * dirX;
    const sy = ty + perpMarkerSize * dirY;
    const nx = tx + perpMarkerSize * normX;
    const ny = ty + perpMarkerSize * normY;
    return `M ${tx} ${ty} L ${sx} ${sy} M ${tx} ${ty} L ${nx} ${ny}`;
  })();

  // ── Drag / click interaction ───────────────────────────────────────────
  const getAngleFromEvent = useCallback(
    (clientX: number, clientY: number): number => {
      if (!svgRef.current) return angle;
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return angle;
      const svgX = (clientX - rect.left) * (W / rect.width);
      const svgY = (clientY - rect.top) * (H / rect.height);
      // Vector from pivot to click — measure angle from horizontal right
      const dx = svgX - pivotX; // positive dx = click is RIGHT of pivot
      const dy = pivotY - svgY; // positive dy = click is ABOVE pivot
      let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
      if (deg < 0) deg = 0;
      if (deg > 90) deg = 90;
      return deg;
    },
    [angle],
  );

  const handleSvgClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      onChange(getAngleFromEvent(e.clientX, e.clientY));
    },
    [onChange, getAngleFromEvent],
  );

  const startDrag = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(true);
    },
    [],
  );

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: MouseEvent | TouchEvent) => {
      const clientX =
        "touches" in e ? e.touches[0].clientX : e.clientX;
      const clientY =
        "touches" in e ? e.touches[0].clientY : e.clientY;
      onChange(getAngleFromEvent(clientX, clientY));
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
  }, [isDragging, onChange, getAngleFromEvent]);

  const handleX = p1x;
  const handleY = p1y;

  return (
    <div className="flex flex-col h-full">
      {!compact && (
        <div className="flex items-center justify-between mb-2">
          <label
            className="text-[10px] font-bold uppercase tracking-wider"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Tilt angle
          </label>
          {recommended != null && (
            <button
              onClick={() => onChange(recommended)}
              className="text-[9px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
              style={{
                background:
                  "color-mix(in srgb, var(--color-success) 12%, var(--color-card))",
                color: "var(--color-success)",
                border:
                  "1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-border))",
              }}
            >
              <i className="ri-arrow-up-line mr-0.5" />
              Optimal{" "}
              {seasonProfile === "winter"
                ? "winter"
                : seasonProfile === "summer"
                  ? "summer"
                  : "year-round"}
              : {recommended}°
            </button>
          )}
        </div>
      )}

      <div
        className="rounded-xl overflow-hidden flex flex-col flex-1 min-h-[260px]"
        style={{
          background: "var(--color-surface-alt)",
          border: "1px solid var(--color-border)",
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto flex-1 select-none cursor-pointer"
          style={{ minHeight: 0, touchAction: isDragging ? "none" : "auto" }}
          onClick={handleSvgClick}
        >
          <defs>
            <linearGradient id="tiltPanelFaceV2" x1="0" y1="0" x2="1" y2="1">
              <stop
                offset="0%"
                stopColor="color-mix(in srgb, var(--color-build) 80%, #1a4a8a)"
              />
              <stop
                offset="100%"
                stopColor="color-mix(in srgb, var(--color-build) 50%, #0e2d5c)"
              />
            </linearGradient>
          </defs>

          {/* ── Ground line ── */}
          <line
            x1={20}
            y1={pivotY}
            x2={W - 20}
            y2={pivotY}
            stroke="var(--color-border)"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <text
            x={36}
            y={pivotY + 12}
            textAnchor="start"
            fill="var(--color-ink-faint)"
            fontSize={8}
            fontWeight={600}
            fontFamily="system-ui"
          >
            Horizontal
          </text>

          {/* ── β arc (sun altitude from horizontal, sweeps CCW from right) ── */}
          {sunElevDeg > 3 && (
            <>
              <path
                d={`M ${pivotX + betaArcR} ${pivotY} A ${betaArcR} ${betaArcR} 0 0 0 ${pivotX - betaArcR * Math.cos(elevRad)} ${pivotY - betaArcR * Math.sin(elevRad)}`}
                fill="none"
                stroke="var(--color-warning)"
                strokeWidth={1.5}
                strokeLinecap="round"
                opacity={0.5}
              />
              <text
                x={pivotX - (betaArcR + 16) * Math.cos(elevRad / 2)}
                y={pivotY - (betaArcR + 16) * Math.sin(elevRad / 2) + 3}
                textAnchor="middle"
                fill="var(--color-warning)"
                fontSize={9}
                fontWeight={700}
                fontFamily="system-ui"
                opacity={0.7}
              >
                β={Math.round(sunElevDeg)}°
              </text>
            </>
          )}

          {/* ── θ arc (panel tilt from horizontal, sweeps CW from right) ── */}
          {angle > 1 && (
            <>
              <path
                d={`M ${pivotX} ${pivotY} L ${pivotX + thetaArcR} ${pivotY} A ${thetaArcR} ${thetaArcR} 0 0 0 ${pivotX + thetaArcR * cosA} ${pivotY - thetaArcR * sinA} Z`}
                fill="color-mix(in srgb, var(--color-build) 10%, transparent)"
              />
              <path
                d={`M ${pivotX + thetaArcR} ${pivotY} A ${thetaArcR} ${thetaArcR} 0 0 0 ${pivotX + thetaArcR * cosA} ${pivotY - thetaArcR * sinA}`}
                fill="none"
                stroke="var(--color-build)"
                strokeWidth={2}
                strokeLinecap="round"
              />
              <text
                x={pivotX + (thetaArcR * 0.55) * Math.cos(toRad(angle / 2))}
                y={pivotY - (thetaArcR * 0.55) * Math.sin(toRad(angle / 2)) + 3}
                textAnchor="middle"
                fill="var(--color-build)"
                fontSize={10}
                fontWeight={700}
                fontFamily="system-ui"
              >
                θ={angle}°
              </text>
            </>
          )}

          {/* ── Protractor reference arc (0–90°) ── */}
          <path
            d={`M ${pivotX} ${pivotY - thetaArcR} A ${thetaArcR} ${thetaArcR} 0 0 0 ${pivotX + thetaArcR} ${pivotY}`}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth={1}
            strokeLinecap="round"
            opacity={0.4}
          />
          {[0, 15, 30, 45, 60, 75, 90].map((deg) => {
            const r = toRad(deg);
            const cx = Math.cos(r);
            const cy = -Math.sin(r);
            const innerR = thetaArcR - 5;
            const outerR = thetaArcR + 1;
            const labelR = thetaArcR + 12;
            // Protractor ticks go from right (0°) CCW up to top (90°)
            const tickX = pivotX + innerR * cx;
            const tickY = pivotY + innerR * cy;
            const outerX = pivotX + outerR * cx;
            const outerY = pivotY + outerR * cy;
            const lblX = pivotX + labelR * cx;
            const lblY = pivotY + labelR * cy;
            return (
              <g key={deg}>
                <line
                  x1={tickX}
                  y1={tickY}
                  x2={outerX}
                  y2={outerY}
                  stroke="var(--color-ink-faint)"
                  strokeWidth={1}
                  opacity={0.35}
                />
                <text
                  x={lblX}
                  y={lblY + 3}
                  textAnchor="middle"
                  fill="var(--color-ink-faint)"
                  fontSize={7}
                  fontWeight={600}
                  fontFamily="system-ui"
                  opacity={0.45}
                >
                  {deg}°
                </text>
              </g>
            );
          })}

          {/* ── Optimal angle marker ── */}
          {recommended != null && (
            <g opacity={0.6}>
              <line
                x1={
                  pivotX +
                  (thetaArcR - 6) * Math.cos(toRad(recommended))
                }
                y1={
                  pivotY -
                  (thetaArcR - 6) * Math.sin(toRad(recommended))
                }
                x2={
                  pivotX +
                  (thetaArcR + 3) * Math.cos(toRad(recommended))
                }
                y2={
                  pivotY -
                  (thetaArcR + 3) * Math.sin(toRad(recommended))
                }
                stroke="var(--color-success)"
                strokeWidth={2}
                strokeLinecap="round"
              />
              <circle
                cx={
                  pivotX +
                  (thetaArcR + 3) * Math.cos(toRad(recommended))
                }
                cy={
                  pivotY -
                  (thetaArcR + 3) * Math.sin(toRad(recommended))
                }
                r={2}
                fill="var(--color-success)"
              />
            </g>
          )}

          {/* ── 90° normal line (points left-up toward sun) ── */}
          <line
            x1={faceCx}
            y1={faceCy}
            x2={normalEndX}
            y2={normalEndY}
            stroke={alignColor}
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.65}
            strokeDasharray={isAligned ? "none" : "4 3"}
          />
          <circle
            cx={normalEndX}
            cy={normalEndY}
            r={2.5}
            fill={alignColor}
            opacity={0.6}
          />
          <text
            x={normalEndX + 12 * normX}
            y={normalEndY + 12 * normY + 3}
            textAnchor="middle"
            fill={alignColor}
            fontSize={8}
            fontWeight={700}
            fontFamily="system-ui"
            opacity={0.75}
          >
            90°
          </text>

          {/* ── 90° perpendicular right-angle marker (when aligned) ── */}
          {isAligned && (
            <g>
              <path
                d={perpMarkerPath}
                fill="none"
                stroke={alignColor}
                strokeWidth={1.5}
                strokeLinecap="round"
                opacity={0.85}
              />
              {/* Small square fill at corner */}
              <polygon
                points={(() => {
                  const tx = centralTarget.ex;
                  const ty = centralTarget.ey;
                  const sx = tx + perpMarkerSize * dirX;
                  const sy = ty + perpMarkerSize * dirY;
                  const nx = tx + perpMarkerSize * normX;
                  const ny = ty + perpMarkerSize * normY;
                  return `${tx},${ty} ${sx},${sy} ${sx + 4 * normX},${sy + 4 * normY} ${nx},${ny}`;
                })()}
                fill={alignColor}
                opacity={0.12}
              />
            </g>
          )}

          {/* ── Straight sun rays with arrowheads (long sweep left→right) ── */}
          {rayTargets.map((target, i) => {
            const points = arrowheadPoints(sunX, sunY, target.ex, target.ey, 5);
            return (
              <g key={i}>
                <line
                  x1={sunX}
                  y1={sunY}
                  x2={target.ex}
                  y2={target.ey}
                  stroke={rayColor}
                  strokeWidth={i === 1 ? 1.8 : 1.2}
                  strokeLinecap="round"
                  opacity={i === 1 ? 0.7 : 0.4}
                />
                {points && (
                  <polygon
                    points={points}
                    fill={rayColor}
                    opacity={i === 1 ? 0.7 : 0.4}
                  />
                )}
              </g>
            );
          })}

          {/* ── Sun (far left) ── */}
          <g opacity={0.95}>
            <circle
              cx={sunX}
              cy={sunY}
              r={18}
              fill="var(--color-warning)"
              opacity={0.08}
            />
            <circle
              cx={sunX}
              cy={sunY}
              r={12}
              fill="var(--color-season-summer)"
              opacity={0.9}
            />
          </g>

          {/* ── Flat panel body ── */}
          <polygon
            points={`${p0x},${p0y} ${p1x},${p1y} ${p2x},${p2y} ${p3x},${p3y}`}
            fill="url(#tiltPanelFaceV2)"
            stroke="color-mix(in srgb, var(--color-build) 70%, transparent)"
            strokeWidth={1}
            strokeLinejoin="round"
          />
          {/* Subtle cell grid lines on panel face */}
          {[0.25, 0.5, 0.75].map((t) => (
            <line
              key={t}
              x1={p0x + t * (p1x - p0x)}
              y1={p0y + t * (p1y - p0y)}
              x2={p3x + t * (p2x - p3x)}
              y2={p3y + t * (p2y - p3y)}
              stroke="color-mix(in srgb, var(--color-card) 40%, transparent)"
              strokeWidth={0.6}
            />
          ))}

          {/* Mount post at pivot */}
          <circle
            cx={pivotX}
            cy={pivotY}
            r={5}
            fill="var(--color-ink-muted)"
          />
          <circle
            cx={pivotX}
            cy={pivotY}
            r={2.5}
            fill="var(--color-card)"
          />

          {/* ── θ + β = 90° relationship label (when aligned) ── */}
          {isAligned && (
            <g>
              <text
                x={faceCx + 22 * normX}
                y={faceCy + 22 * normY - 8}
                textAnchor="middle"
                fill={alignColor}
                fontSize={8}
                fontWeight={800}
                fontFamily="system-ui"
                opacity={0.85}
              >
                θ + β = 90°
              </text>
              <text
                x={faceCx + 22 * normX}
                y={faceCy + 22 * normY + 4}
                textAnchor="middle"
                fill={alignColor}
                fontSize={7}
                fontWeight={600}
                fontFamily="system-ui"
                opacity={0.65}
              >
                Panel tilt = 90° − Sun altitude
              </text>
            </g>
          )}

          {/* ── Angle readout (top-left, now that pivot is on the right) ── */}
          <text
            x={36}
            y={28}
            textAnchor="start"
            fill="var(--color-ink)"
            fontSize={22}
            fontWeight={800}
            fontFamily="system-ui"
          >
            {angle}°
          </text>
          <text
            x={36}
            y={46}
            textAnchor="start"
            fill="var(--color-ink-faint)"
            fontSize={9}
            fontFamily="system-ui"
          >
            {angle === 0
              ? "Flat on surface"
              : angle === 90
                ? "Vertical"
                : "from horizontal"}
          </text>
          <text
            x={36}
            y={61}
            textAnchor="start"
            fill={alignColor}
            fontSize={8}
            fontWeight={700}
            fontFamily="system-ui"
          >
            {isAligned
              ? "✓ Sun aligned"
              : `△ ${Math.round(misalignment)}° off`}
          </text>

          {/* Drag handle at panel tip */}
          <g
            onMouseDown={startDrag}
            onTouchStart={startDrag}
            style={{ cursor: isDragging ? "grabbing" : "grab" }}
          >
            <circle
              cx={handleX}
              cy={handleY}
              r={9}
              fill="var(--color-build)"
              opacity={0.12}
            />
            <circle
              cx={handleX}
              cy={handleY}
              r={5}
              fill="var(--color-build)"
              stroke="var(--color-card)"
              strokeWidth={2}
            />
          </g>
        </svg>

        <p
          className="text-[9px] text-center pb-2"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-drag-move-line mr-0.5" />
          {isAligned
            ? "θ + β = 90° — Sun rays perpendicular to panel"
            : "Drag panel tip to align θ so that sun rays hit at 90°"}
        </p>
      </div>
    </div>
  );
}