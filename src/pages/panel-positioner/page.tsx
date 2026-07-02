import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { calcSunAzimuth, calcSunElevation, azimuthToCompass } from "@/lib/solarApi";
import { usePalette } from "@/hooks/usePalette";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import { useActiveRig } from "@/hooks/useActiveRig";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getOptimalTilt(lat: number): number {
  return Math.round(Math.abs(lat) * 0.76 + 3.1);
}

function getOptimalAzimuth(lat: number): number {
  return lat >= 0 ? 180 : 0; // South for NH, North for SH
}

function degreeDiff(a: number, b: number): number {
  let diff = ((a - b + 540) % 360) - 180;
  return Math.abs(diff);
}

function compassLabel(deg: number): string {
  return azimuthToCompass(deg);
}

function formatTime(h: number): string {
  const ampm = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:00 ${ampm}`;
}

// ─── Compass Rose ─────────────────────────────────────────────────────────────

function CompassRose({
  heading,
  targetAzimuth,
  sunAzimuth,
  color,
}: {
  heading: number | null;
  targetAzimuth: number;
  sunAzimuth: number;
  color: string;
}) {
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const r = 90;

  const toXY = (deg: number, radius: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  const cardinals = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const targetPt = toXY(targetAzimuth, r - 12);
  const sunPt = toXY(sunAzimuth, r - 12);
  const headingPt = heading !== null ? toXY(heading, r - 8) : null;

  const diff = heading !== null ? degreeDiff(heading, targetAzimuth) : null;
  const aligned = diff !== null && diff < 15;

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Outer ring */}
        <circle cx={cx} cy={cy} r={r} fill="color-mix(in srgb, #000 4%, transparent)" stroke="color-mix(in srgb, #000 10%, transparent)" strokeWidth="1.5" />

        {/* Cardinal labels */}
        {cardinals.map((c, i) => {
          const deg = i * 45;
          const pt = toXY(deg, r + 14);
          const isMajor = i % 2 === 0;
          return (
            <text
              key={c}
              x={pt.x}
              y={pt.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={isMajor ? 11 : 8}
              fontWeight={isMajor ? "800" : "600"}
              fill={isMajor ? "#1c2b1e" : "#a0b0a4"}
            >
              {c}
            </text>
          );
        })}

        {/* Tick marks */}
        {Array.from({ length: 36 }).map((_, i) => {
          const deg = i * 10;
          const inner = toXY(deg, r - 6);
          const outer = toXY(deg, r);
          const isMajor = i % 9 === 0;
          return (
            <line
              key={i}
              x1={inner.x} y1={inner.y}
              x2={outer.x} y2={outer.y}
              stroke={isMajor ? "#6b7c6e" : "color-mix(in srgb, #000 12%, transparent)"}
              strokeWidth={isMajor ? 2 : 1}
            />
          );
        })}

        {/* Sun position arc */}
        <circle cx={sunPt.x} cy={sunPt.y} r={8} fill="var(--color-warning)" opacity={0.85} />
        <text x={sunPt.x} y={sunPt.y} textAnchor="middle" dominantBaseline="middle" fontSize={9} fill="white" fontWeight="800">&#9728;</text>

        {/* Target direction arrow */}
        <line
          x1={cx} y1={cy}
          x2={targetPt.x} y2={targetPt.y}
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.9}
        />
        <circle cx={targetPt.x} cy={targetPt.y} r={6} fill={color} />

        {/* Device heading arrow */}
        {headingPt && (
          <line
            x1={cx} y1={cy}
            x2={headingPt.x} y2={headingPt.y}
            stroke={aligned ? "var(--color-success)" : "#f43f5e"}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeDasharray="4 3"
            opacity={0.8}
          />
        )}

        {/* Center dot */}
        <circle cx={cx} cy={cy} r={5} fill={color} />
        <circle cx={cx} cy={cy} r={2.5} fill="white" />
      </svg>

      {/* Alignment indicator */}
      {heading !== null && (
        <div
          className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold"
          style={aligned
            ? { background: "rgba(34,197,94,0.1)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.25)" }
            : { background: "rgba(244,63,94,0.08)", color: "#f43f5e", border: "1px solid rgba(244,63,94,0.2)" }
          }
        >
          <i className={`${aligned ? "ri-checkbox-circle-line" : "ri-arrow-right-circle-line"} text-base`} />
          {aligned
            ? "Aligned! Great position"
            : `Rotate ${diff !== null ? Math.round(diff) : "?"}° to face ${compassLabel(targetAzimuth)}`
          }
        </div>
      )}
    </div>
  );
}

// ─── Tilt Meter ───────────────────────────────────────────────────────────────

function TiltMeter({
  currentTilt,
  targetTilt,
  color,
}: {
  currentTilt: number | null;
  targetTilt: number;
  color: string;
}) {
  const diff = currentTilt !== null ? Math.abs(currentTilt - targetTilt) : null;
  const aligned = diff !== null && diff < 5;

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Visual tilt bar */}
      <div className="relative w-full h-10 rounded-xl overflow-hidden" style={{ background: "color-mix(in srgb, #000 5%, transparent)", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
        {/* Target marker */}
        <div
          className="absolute top-0 bottom-0 w-0.5"
          style={{ left: `${Math.min(90, targetTilt)}%`, background: color, opacity: 0.5 }}
        />
        {/* Target label */}
        <div
          className="absolute top-1 text-[9px] font-bold"
          style={{ left: `${Math.min(90, targetTilt)}%`, color, transform: "translateX(-50%)" }}
        >
          {targetTilt}°
        </div>

        {/* Current tilt indicator */}
        {currentTilt !== null && (
          <div
            className="absolute top-0 bottom-0 rounded-xl transition-all duration-300"
            style={{
              left: 0,
              width: `${Math.min(90, Math.max(0, currentTilt))}%`,
              background: aligned ? "rgba(34,197,94,0.3)" : "rgba(249,115,22,0.3)",
            }}
          />
        )}

        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
            {currentTilt !== null ? `${Math.round(currentTilt)}°` : "—"}
          </span>
        </div>
      </div>

      <div className="flex justify-between w-full text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
        <span>0° (flat)</span>
        <span>45°</span>
        <span>90° (vertical)</span>
      </div>

      {currentTilt !== null && (
        <div
          className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold"
          style={aligned
            ? { background: "rgba(34,197,94,0.1)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.25)" }
            : { background: "rgba(249,115,22,0.08)", color: "var(--color-warning)", border: "1px solid rgba(249,115,22,0.2)" }
          }
        >
          <i className={`${aligned ? "ri-checkbox-circle-line" : "ri-arrow-up-line"} text-base`} />
          {aligned
            ? `Perfect tilt — ${Math.round(currentTilt)}° is spot on`
            : currentTilt < targetTilt
            ? `Tilt up ${Math.round(targetTilt - currentTilt)}° more`
            : `Tilt down ${Math.round(currentTilt - targetTilt)}°`
          }
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PanelPositionerPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const palette = usePalette();
  const color = palette.meta?.color ?? "var(--color-success)";
  const { activeRig } = useActiveRig();

  // URL params from QR code
  const lat = parseFloat(searchParams.get("lat") ?? "-37.81");
  const lon = parseFloat(searchParams.get("lon") ?? "144.96");
  const panelWatts = parseInt(searchParams.get("pw") ?? "0");
  const panelQty = parseInt(searchParams.get("pq") ?? "1");
  const systemName = searchParams.get("name") ?? activeRig?.name ?? "My System";
  const locationName = searchParams.get("loc") ?? activeRig?.location_name ?? "Your Location";

  const targetTilt = getOptimalTilt(lat);
  const targetAzimuth = getOptimalAzimuth(lat);

  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [deviceTilt, setDeviceTilt] = useState<number | null>(null);
  const [compassSupported, setCompassSupported] = useState<boolean | null>(null);
  const [tiltSupported, setTiltSupported] = useState<boolean | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [currentHour, setCurrentHour] = useState(new Date().getHours());
  const [selectedHour, setSelectedHour] = useState(new Date().getHours());
  const [activeTab, setActiveTab] = useState<"compass" | "tilt" | "sun">("compass");

  const sunAzimuth = calcSunAzimuth(lat, lon, new Date().toISOString().split("T")[0], selectedHour);
  const sunElevation = calcSunElevation(lat, lon, new Date().toISOString().split("T")[0], selectedHour);

  // Update current hour every minute
  useEffect(() => {
    const interval = setInterval(() => setCurrentHour(new Date().getHours()), 60000);
    return () => clearInterval(interval);
  }, []);

  // Request device orientation permission (iOS 13+)
  const requestPermission = useCallback(async () => {
    if (typeof (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission === "function") {
      try {
        const result = await (DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }).requestPermission();
        if (result === "granted") setPermissionGranted(true);
      } catch {
        setPermissionGranted(false);
      }
    } else {
      setPermissionGranted(true);
    }
  }, []);

  // Device orientation listener
  useEffect(() => {
    if (!permissionGranted) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      // Compass heading (alpha = rotation around Z axis)
      if (e.alpha !== null) {
        setCompassHeading(Math.round(e.alpha));
        setCompassSupported(true);
      }
      // Tilt (beta = front-back tilt, 0=flat, 90=vertical)
      if (e.beta !== null) {
        setDeviceTilt(Math.round(Math.abs(e.beta)));
        setTiltSupported(true);
      }
    };

    window.addEventListener("deviceorientation", handleOrientation, true);
    return () => window.removeEventListener("deviceorientation", handleOrientation, true);
  }, [permissionGranted]);

  // Check if device supports orientation
  useEffect(() => {
    if ("DeviceOrientationEvent" in window) {
      setCompassSupported(null); // unknown until we get data
    } else {
      setCompassSupported(false);
    }
  }, []);

  // Sun hours for each hour of the day
  const hourlyData = Array.from({ length: 24 }).map((_, h) => ({
    hour: h,
    elevation: calcSunElevation(lat, lon, new Date().toISOString().split("T")[0], h),
    azimuth: calcSunAzimuth(lat, lon, new Date().toISOString().split("T")[0], h),
  })).filter((h) => h.elevation > 0);

  const peakHour = hourlyData.reduce((best, h) => h.elevation > best.elevation ? h : best, hourlyData[0] ?? { hour: 12, elevation: 0, azimuth: 180 });

  const locationHint = lat < 0 ? "Southern Hemisphere" : "Northern Hemisphere";

  return (
    <div className="min-h-screen" style={{ background: "#f8f7f4" }}>
      {/* Rig context bar */}
      <div className="max-w-lg mx-auto px-4 pt-3">
        <UnifiedRigShell mode="compact" showCode={false} showActions={false} />
      </div>

      {/* Header */}
      <div className="sticky top-0 z-20 px-4 py-3 flex items-center gap-3" style={{ background: "#ffffff", borderBottom: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 flex items-center justify-center rounded-xl cursor-pointer"
          style={{ background: "color-mix(in srgb, #000 4%, transparent)" }}
        >
          <i className="ri-arrow-left-line text-base" style={{ color: "var(--color-ink)" }} />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black truncate" style={{ color: "var(--color-ink)" }}>Panel Positioner</p>
          <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>{systemName} · {locationName}</p>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: `${color}12` }}>
          <i className="ri-sun-line text-[10px]" style={{ color }} />
          <span className="text-[10px] font-bold" style={{ color }}>{sunElevation}° elevation</span>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-5 flex flex-col gap-4">

        {/* Location + target summary */}
        <div className="rounded-2xl p-4" style={{ background: "#ffffff", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${color}12` }}>
              <i className="ri-map-pin-2-line text-lg" style={{ color }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{locationName}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{lat.toFixed(2)}°, {lon.toFixed(2)}° · {locationHint}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Optimal Tilt", value: `${targetTilt}°`, icon: "ri-arrow-up-line", desc: "from horizontal" },
              { label: "Face Direction", value: compassLabel(targetAzimuth), icon: "ri-compass-3-line", desc: `${targetAzimuth}° azimuth` },
              { label: "Peak Sun", value: formatTime(peakHour?.hour ?? 12), icon: "ri-sun-line", desc: `${peakHour?.elevation ?? 0}° elevation` },
            ].map((s) => (
              <div key={s.label} className="flex flex-col gap-1 p-3 rounded-xl" style={{ background: `${color}06`, border: `1px solid ${color}15` }}>
                <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${color}15` }}>
                  <i className={`${s.icon} text-xs`} style={{ color }} />
                </div>
                <p className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{s.label}</p>
                <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Permission request */}
        {!permissionGranted && (
          <div className="rounded-2xl p-5 flex flex-col items-center gap-3 text-center" style={{ background: "#ffffff", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: `${color}12` }}>
              <i className="ri-compass-3-line text-2xl" style={{ color }} />
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Enable compass &amp; tilt sensor</p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              This tool uses your device&apos;s compass and tilt sensor to guide you to the optimal panel position. Works best on a phone held near your panels.
            </p>
            <button
              onClick={requestPermission}
              className="px-6 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
              style={{ background: color, color: "white" }}
            >
              <i className="ri-compass-3-line mr-2" />
              Enable Sensors
            </button>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Or use the manual sun chart below without sensors
            </p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1.5 p-1 rounded-xl" style={{ background: "color-mix(in srgb, #0000.04)" }}>
          {(["compass", "tilt", "sun"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
              style={activeTab === tab
                ? { background: "#ffffff", color, boxShadow: "0 1px 3px color-mix(in srgb, #000 8%, transparent)" }
                : { color: "#a0b0a4" }
              }
            >
              <i className={`${tab === "compass" ? "ri-compass-3-line" : tab === "tilt" ? "ri-arrow-up-line" : "ri-sun-line"} mr-1`} />
              {tab === "compass" ? "Direction" : tab === "tilt" ? "Tilt" : "Sun Path"}
            </button>
          ))}
        </div>

        {/* Compass tab */}
        {activeTab === "compass" && (
          <div className="rounded-2xl p-5 flex flex-col items-center gap-4" style={{ background: "#ffffff", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              Face panels toward <span style={{ color }}>{compassLabel(targetAzimuth)}</span>
            </p>
            <CompassRose
              heading={compassHeading}
              targetAzimuth={targetAzimuth}
              sunAzimuth={sunAzimuth}
              color={color}
            />
            <div className="flex items-center gap-4 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ background: color }} />
                <span>Target direction</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ background: "var(--color-warning)" }} />
                <span>Sun position</span>
              </div>
              {compassHeading !== null && (
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full border-2" style={{ borderColor: "var(--color-success)" }} />
                  <span>Your device</span>
                </div>
              )}
            </div>
            {compassSupported === false && (
              <p className="text-xs text-center" style={{ color: "var(--color-warning)" }}>
                Compass not available on this device — use the sun path chart instead
              </p>
            )}
          </div>
        )}

        {/* Tilt tab */}
        {activeTab === "tilt" && (
          <div className="rounded-2xl p-5 flex flex-col gap-4" style={{ background: "#ffffff", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              Tilt panels to <span style={{ color }}>{targetTilt}°</span> from horizontal
            </p>
            <TiltMeter
              currentTilt={deviceTilt}
              targetTilt={targetTilt}
              color={color}
            />
            <div className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "color-mix(in srgb, #000 3%, transparent)", border: "1px solid color-mix(in srgb, #000 6%, transparent)" }}>
              <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Hold your phone flat against the panel surface to measure tilt. The optimal angle of <strong>{targetTilt}°</strong> is calculated for your latitude ({lat.toFixed(1)}°).
              </p>
            </div>
            {tiltSupported === false && (
              <p className="text-xs text-center" style={{ color: "var(--color-warning)" }}>
                Tilt sensor not available — use a physical angle gauge or estimate visually
              </p>
            )}
          </div>
        )}

        {/* Sun path tab */}
        {activeTab === "sun" && (
          <div className="rounded-2xl p-5 flex flex-col gap-4" style={{ background: "#ffffff", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Today&apos;s Sun Path</p>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: `${color}12`, color }}>
                {new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
              </span>
            </div>

            {/* Hour selector */}
            <div>
              <p className="text-[10px] font-semibold mb-2" style={{ color: "var(--color-ink-faint)" }}>Select hour to see sun position</p>
              <div className="flex gap-1 overflow-x-auto pb-1">
                {hourlyData.map((h) => (
                  <button
                    key={h.hour}
                    onClick={() => setSelectedHour(h.hour)}
                    className="flex-shrink-0 flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all"
                    style={{ background: selectedHour === h.hour
                      ? color
                      : h.hour === currentHour
                      ? `${color}15`
                      : "color-mix(in srgb, #000 4%, transparent)", color: selectedHour === h.hour ? "white" : h.hour === currentHour ? color : "#6b7c6e" }}
                  >
                    <span className="text-[9px] font-bold">{h.hour}:00</span>
                    <span className="text-[8px]">{h.elevation}°</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Selected hour details */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl" style={{ background: `${color}06`, border: `1px solid ${color}15` }}>
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Sun Direction</p>
                <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{compassLabel(sunAzimuth)}</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{sunAzimuth}° azimuth</p>
              </div>
              <div className="p-3 rounded-xl" style={{ background: `${color}06`, border: `1px solid ${color}15` }}>
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Sun Elevation</p>
                <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{sunElevation}°</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>above horizon</p>
              </div>
            </div>

            {/* Sun arc chart */}
            <div className="rounded-xl overflow-hidden" style={{ background: "color-mix(in srgb, #000 3%, transparent)", border: "1px solid color-mix(in srgb, #000 6%, transparent)" }}>
              <div className="px-3 pt-3 pb-1">
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Elevation throughout the day</p>
              </div>
              <svg viewBox={`0 0 ${hourlyData.length * 20} 60`} className="w-full" style={{ height: 70 }} preserveAspectRatio="none">
                {hourlyData.length > 1 && (() => {
                  const maxEl = Math.max(...hourlyData.map((h) => h.elevation), 1);
                  const toX = (i: number) => i * 20 + 10;
                  const toY = (el: number) => 55 - (el / maxEl) * 48;
                  const linePath = hourlyData.map((h, i) => `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(h.elevation)}`).join(" ");
                  const areaPath = `${linePath} L ${toX(hourlyData.length - 1)} 60 L ${toX(0)} 60 Z`;
                  const selIdx = hourlyData.findIndex((h) => h.hour === selectedHour);
                  return (
                    <>
                      <defs>
                        <linearGradient id="sun-arc-grad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--color-warning)" stopOpacity="0.3" />
                          <stop offset="100%" stopColor="var(--color-warning)" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      <path d={areaPath} fill="url(#sun-arc-grad)" />
                      <path d={linePath} fill="none" stroke="var(--color-warning)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      {selIdx >= 0 && (
                        <circle
                          cx={toX(selIdx)}
                          cy={toY(hourlyData[selIdx].elevation)}
                          r={5}
                          fill="var(--color-warning)"
                          stroke="white"
                          strokeWidth="2"
                        />
                      )}
                    </>
                  );
                })()}
              </svg>
              <div className="flex justify-between px-3 pb-2">
                {hourlyData.filter((_, i) => i % Math.ceil(hourlyData.length / 4) === 0).map((h) => (
                  <span key={h.hour} className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>{h.hour}:00</span>
                ))}
              </div>
            </div>

            {/* Best window */}
            {peakHour && (
              <div className="flex items-center gap-2.5 p-3 rounded-xl" style={{ background: `${color}06`, border: `1px solid ${color}18` }}>
                <i className="ri-time-line text-sm flex-shrink-0" style={{ color }} />
                <div>
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                    Best window: {formatTime(Math.max(6, peakHour.hour - 2))} – {formatTime(Math.min(18, peakHour.hour + 2))}
                  </p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    Peak sun at {formatTime(peakHour.hour)} · {peakHour.elevation}° elevation · face {compassLabel(peakHour.azimuth)}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Panel info */}
        {panelWatts > 0 && (
          <div className="rounded-2xl p-4" style={{ background: "#ffffff", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>Your Panels</p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${color}12` }}>
                <i className="ri-sun-line text-lg" style={{ color }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{panelQty}× {panelWatts}W = {panelWatts * panelQty}W total</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  At optimal position: ~{Math.round(panelWatts * panelQty * 0.95 * (peakHour?.elevation ?? 45) / 90)}W peak output
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tips */}
        <div className="rounded-2xl p-4" style={{ background: "#ffffff", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>Positioning Tips</p>
          <div className="flex flex-col gap-2">
            {[
              { icon: "ri-compass-3-line", tip: `Face panels toward ${compassLabel(targetAzimuth)} (${targetAzimuth}°) for maximum daily yield` },
              { icon: "ri-arrow-up-line", tip: `Tilt at ${targetTilt}° from horizontal — optimal for your latitude (${lat.toFixed(1)}°)` },
              { icon: "ri-sun-line", tip: `Best output between ${formatTime(Math.max(6, (peakHour?.hour ?? 12) - 2))} and ${formatTime(Math.min(18, (peakHour?.hour ?? 12) + 2))}` },
              { icon: "ri-cloud-line", tip: "Even on cloudy days, diffuse light still charges — don't skip positioning" },
              { icon: "ri-leaf-line", tip: "Avoid shade from trees, buildings, or your own vehicle — even partial shade cuts output significantly" },
            ].map((t, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${color}12` }}>
                  <i className={`${t.icon} text-[10px]`} style={{ color }} />
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{t.tip}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Back to dashboard */}
        <button
          onClick={() => navigate("/rigs")}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
          style={{ background: `${color}12`, color, border: `1px solid ${color}25` }}
        >
          <i className="ri-arrow-left-line" />
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}