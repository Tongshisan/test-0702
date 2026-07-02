import { useState, useCallback, useMemo, useEffect } from "react";
import type { LocationProfile } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { Season } from "@/hooks/useSeasonalProfile";
import CompassDialV3 from "@/components/feature/wizard/wiring/CompassDialV3";
import TiltDialV2 from "@/components/feature/wizard/wiring/TiltDialV2";
import { computeArrayDerating } from "@/lib/solarEngine";
import AnimatedNumber from "@/components/base/AnimatedNumber";

export interface SeasonalPortableConfig {
  arrayId: string;
  season: string;
  azimuth: number;
  tilt: number;
  deployed: boolean;
}

interface Props {
  array: NonNullable<AtomicInventory["solarArrays"]>[number];
  season: string;
  locationProfile: LocationProfile | null;
  system: OffGridSystem;
  psh: number;
  tempMeanC: number | null;
  activeSeason: Season;
  /** Saved per-season config — used for initial values so reopening shows what was saved */
  savedConfig?: SeasonalPortableConfig | null;
  onChange: (config: SeasonalPortableConfig) => void;
}

/** Full-circle gauge showing % of max watts using panel-level derating */
function SolarOutputGauge({
  retainedPct,
  arrW,
  deployed,
  tiltLoss,
  azimuthLoss,
}: {
  retainedPct: number;
  arrW: number;
  deployed: boolean;
  tiltLoss: number;
  azimuthLoss: number;
}) {
  const pct = deployed ? Math.round(retainedPct * 100) : 0;
  const actualW = deployed ? Math.round(arrW * retainedPct) : 0;
  const maxW = arrW;
  const size = 160;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  // Full circle
  const activeDash = deployed ? (Math.min(pct, 100) / 100) * circumference : 0;

  const gaugeColor = deployed
    ? pct >= 80 ? "var(--color-success)" : pct >= 55 ? "var(--color-warning)" : "var(--color-danger)"
    : "var(--color-border)";

  return (
    <div className="flex flex-col items-center justify-center w-full h-full gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
          {/* Background full circle */}
          <circle
            cx={cx} cy={cy} r={radius}
            fill="none"
            stroke="var(--color-surface-border)"
            strokeWidth="8"
            opacity={deployed ? 0.35 : 0.2}
          />
          {/* Active full circle — sweep from top (rotate -90) */}
          {deployed && activeDash > 0 && (
            <circle
              cx={cx} cy={cy} r={radius}
              fill="none"
              stroke={gaugeColor}
              strokeWidth="8"
              strokeDasharray={`${activeDash} ${circumference}`}
              strokeDashoffset={0}
              strokeLinecap="round"
              transform={`rotate(-90 ${cx} ${cy})`}
              style={{ transition: "stroke-dasharray 400ms cubic-bezier(0.4,0,0.2,1), stroke 300ms ease" }}
            />
          )}
        </svg>
        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="text-[26px] font-black tabular-nums leading-none"
            style={{ color: deployed ? gaugeColor : "var(--color-ink-faint)" }}
          >
            <AnimatedNumber value={pct} />%
          </span>
          <span className="text-[9px] font-bold mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            {deployed ? (pct >= 80 ? "Great" : pct >= 55 ? "Okay" : "Poor") : "stowed"}
          </span>
        </div>
      </div>

      {/* Watts row */}
      {deployed && (
        <div className="flex flex-col items-center gap-0.5 mt-1">
          <span className="text-[13px] font-black tabular-nums leading-none" style={{ color: gaugeColor }}>
            <AnimatedNumber value={actualW} />W
          </span>
          <span className="text-[8px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
            of {maxW}W nameplate
          </span>
          {tiltLoss > 0 && (
            <span className="text-[7px] font-bold px-1 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
              -{Math.round(tiltLoss)}% tilt
            </span>
          )}
          {azimuthLoss > 0 && (
            <span className="text-[7px] font-bold px-1 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
              -{Math.round(azimuthLoss)}% direction
            </span>
          )}
          {tiltLoss === 0 && azimuthLoss === 0 && (
            <span className="text-[7px] font-bold px-1.5 py-0.5 rounded-full mt-0.5" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
              ✓ Optimal
            </span>
          )}
        </div>
      )}
      {!deployed && (
        <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
          No output
        </span>
      )}
    </div>
  );
}

export default function PortableDeployPanel({
  array,
  season,
  locationProfile,
  system,
  psh,
  tempMeanC,
  activeSeason,
  savedConfig,
  onChange,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const arrW = array.wattsPerPanel * array.qty;
  const isBlank = (array.name ?? "").toLowerCase().includes("blanket");

  const lat = locationProfile?.lat ?? null;
  const recommendedAzimuth = lat != null && lat < 0 ? 0 : 180;
  // Season-aware optimal tilt: winter sun is 23.5° lower, summer sun is 23.5° higher
  const recommendedTilt = lat != null
    ? Math.round(Math.abs(lat) + (activeSeason === "winter" ? 23.5 : activeSeason === "summer" ? -23.5 : 0))
    : 30;

  // Initial values: saved config takes priority, then array defaults, then location fallbacks
  const initialAzimuth = savedConfig?.azimuth ?? array.azimuth ?? locationProfile?.roofDirection ?? 180;
  const initialTilt = savedConfig?.tilt ?? array.tiltAngle ?? 0;
  const initialDeployed = savedConfig?.deployed ?? (array as Record<string, unknown>).deployed ?? true;

  const [localAzimuth, setLocalAzimuth] = useState(initialAzimuth);
  const [localTilt, setLocalTilt] = useState(initialTilt);
  const [localDeployed, setLocalDeployed] = useState(!!initialDeployed);

  // Track the last saved state so we can compare for dirty
  const [committedAzimuth, setCommittedAzimuth] = useState(initialAzimuth);
  const [committedTilt, setCommittedTilt] = useState(initialTilt);
  const [committedDeployed, setCommittedDeployed] = useState(!!initialDeployed);

  // When savedConfig changes (after system re-fetch or initial load from DB), reset all states
  useEffect(() => {
    const az = savedConfig?.azimuth ?? array.azimuth ?? locationProfile?.roofDirection ?? 180;
    const ti = savedConfig?.tilt ?? array.tiltAngle ?? 0;
    const dp = savedConfig?.deployed ?? (array as Record<string, unknown>).deployed ?? true;
    setLocalAzimuth(az);
    setLocalTilt(ti);
    setLocalDeployed(!!dp);
    setCommittedAzimuth(az);
    setCommittedTilt(ti);
    setCommittedDeployed(!!dp);
  }, [savedConfig?.azimuth, savedConfig?.tilt, savedConfig?.deployed, array.azimuth, array.tiltAngle, locationProfile?.roofDirection]);

  const isDirty = localTilt !== committedTilt || localAzimuth !== committedAzimuth || localDeployed !== committedDeployed;

  // ── What changed summary ──
  const changeSummary = useMemo(() => {
    const changes: string[] = [];
    if (localDeployed !== committedDeployed) {
      changes.push(`${committedDeployed ? 'Deployed' : 'Stowed'} → ${localDeployed ? 'Deployed' : 'Stowed'}`);
    }
    if (localTilt !== committedTilt) {
      changes.push(`Tilt ${committedTilt}° → ${localTilt}°`);
    }
    if (localAzimuth !== committedAzimuth) {
      const fmt = (v: number) => {
        if (v === 0) return 'N';
        if (v === 90) return 'E';
        if (v === 180) return 'S';
        if (v === 270) return 'W';
        return `${v}°`;
      };
      changes.push(`Direction ${fmt(committedAzimuth)} → ${fmt(localAzimuth)}`);
    }
    return changes;
  }, [localDeployed, committedDeployed, localTilt, committedTilt, localAzimuth, committedAzimuth]);

  // Live solar computation
  const liveSolar = useMemo(() => {
    if (!localDeployed) return { retained: 0, tiltLoss: 0, azimuthLoss: 0 };
    const safePsh = (psh != null && isFinite(psh) && psh > 0) ? psh : 4;
    const result = computeArrayDerating(
      {
        wattsPerPanel: array.wattsPerPanel,
        qty: array.qty,
        voc: array.voc,
        vmp: array.vmp,
        isc: array.isc,
        imp: array.imp,
        seriesCount: array.seriesCount ?? 1,
        parallelCount: array.parallelCount ?? 1,
        panelTechnology: (array.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
        mountType: array.mountType ?? "portable-ground",
        tiltAngle: localTilt,
        azimuth: localAzimuth,
        shadeRisk: array.shadeRisk ?? "light",
        soilingLevel: array.soilingLevel ?? "average",
        panelAge: array.panelAge ?? "new",
        bypassDiodes: array.bypassDiodes ?? 3,
      },
      {
        systemType: system.type ?? "van",
        latitude: lat,
        avgSunHours: safePsh,
        pshIsSeasonal: true,
        seasonScenario: activeSeason as "summer" | "autumn" | "winter" | "spring",
        realTempMeanC: tempMeanC,
        systemVoltage: system.voltage,
      },
    );
    return {
      retained: result.panelRetainedPct,
      tiltLoss: result.tiltLoss,
      azimuthLoss: result.azimuthLoss,
    };
  }, [array, localTilt, localAzimuth, localDeployed, system, lat, psh, tempMeanC, activeSeason, arrW]);

  const handleAzimuthChange = useCallback((v: number | null) => {
    const val = v ?? 180;
    setLocalAzimuth(val);
    onChange({ arrayId: array.id, season, azimuth: val, tilt: localTilt, deployed: localDeployed });
  }, [array.id, season, localTilt, localDeployed, onChange]);

  const handleTiltChange = useCallback((v: number | null) => {
    const val = v ?? 0;
    setLocalTilt(val);
    onChange({ arrayId: array.id, season, azimuth: localAzimuth, tilt: val, deployed: localDeployed });
  }, [array.id, season, localAzimuth, localDeployed, onChange]);

  const handleDeployChange = useCallback((deployed: boolean) => {
    setLocalDeployed(deployed);
    onChange({ arrayId: array.id, season, azimuth: localAzimuth, tilt: localTilt, deployed });
  }, [array.id, season, localAzimuth, localTilt, onChange]);

  const isFlat = localTilt <= 5;

  return (
    <div className="w-full">
      {/* ── Top bar ── */}
      <div
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-all"
        style={localDeployed
          ? { background: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 25%, var(--color-surface-border))" }
          : { background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }
        }
      >
        {/* Deployed / Stowed toggle */}
        <div className="flex items-center rounded-md overflow-hidden border" style={{ borderColor: "var(--color-surface-border)" }}>
          <button
            onClick={() => handleDeployChange(true)}
            className={`flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all ${localDeployed ? "text-white" : ""}`}
            style={localDeployed ? { background: "var(--color-success)" } : { background: "transparent", color: "var(--color-ink-faint)" }}
          >
            <i className="ri-sun-line text-[8px]" />Deployed
          </button>
          <button
            onClick={() => handleDeployChange(false)}
            className={`flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all ${!localDeployed ? "text-white" : ""}`}
            style={!localDeployed ? { background: "var(--color-ink-faint)" } : { background: "transparent", color: "var(--color-ink-faint)" }}
          >
            <i className="ri-sun-cloudy-line text-[8px]" />Stowed
          </button>
        </div>

        <span className="text-[9px] font-bold flex-1" style={{ color: localDeployed ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
          {arrW}W {isBlank ? "blanket" : "portable"}
        </span>

        {/* Configure toggle — dirty indicator shown (dot) but save handled by unified save bar */}
        <div className="flex items-center gap-1.5">
          {isDirty && (
            <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}>
              unsaved
            </span>
          )}
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded-md cursor-pointer transition-all hover:opacity-70 whitespace-nowrap"
            style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
          >
            <span className="text-[7px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{expanded ? "Close" : "Configure"}</span>
            <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[10px]`} style={{ color: "var(--color-ink-faint)" }} />
          </button>
        </div>
      </div>

      {/* ── Expanded config panel ── */}
      {expanded && (
        <div
          className="mt-1.5 p-2 rounded-xl border"
          style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}
        >
          {/* 3 equal-width equal-height columns */}
          <div className="grid grid-cols-3 gap-2">

            {/* ── Tilt ── */}
            <div className="flex flex-col items-center gap-0">
              <p className="text-[8px] font-bold uppercase tracking-wider text-center mb-1" style={{ color: "var(--color-ink-faint)" }}>
                Panel angle
              </p>
              <div
                className="w-full rounded-lg border overflow-hidden flex items-center justify-center"
                style={{ borderColor: "var(--color-surface-border)", height: 190 }}
              >
                {/* TiltDial in compact mode: no header, just the SVG + degree readout */}
                <TiltDialCompact
                  value={localTilt}
                  onChange={handleTiltChange}
                  recommended={recommendedTilt}
                  latitude={lat}
                  season={activeSeason as "summer" | "winter" | "year_round"}
                />
              </div>
            </div>

            {/* ── Direction ── */}
            <div className="flex flex-col items-center gap-0">
              <p className="text-[8px] font-bold uppercase tracking-wider text-center mb-1" style={{ color: "var(--color-ink-faint)" }}>
                Direction
              </p>
              <div
                className="w-full rounded-lg border overflow-hidden flex items-center justify-center"
                style={{ borderColor: "var(--color-surface-border)", height: 190 }}
              >
                <CompassDialV3
                  value={localAzimuth}
                  onChange={handleAzimuthChange}
                  recommended={recommendedAzimuth}
                  latitude={lat}
                  disabled={isFlat}
                />
              </div>
            </div>

            {/* ── Solar output ── */}
            <div className="flex flex-col items-center gap-0">
              <p className="text-[8px] font-bold uppercase tracking-wider text-center mb-1" style={{ color: "var(--color-ink-faint)" }}>
                Solar output
              </p>
              <div
                className="w-full rounded-lg border flex items-center justify-center"
                style={
                  localDeployed
                    ? { background: "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 15%, var(--color-surface-border))", height: 190 }
                    : { background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", opacity: 0.5, height: 190 }
                }
              >
                <SolarOutputGauge
                  retainedPct={liveSolar.retained}
                  arrW={arrW}
                  deployed={localDeployed}
                  tiltLoss={liveSolar.tiltLoss}
                  azimuthLoss={liveSolar.azimuthLoss}
                />
              </div>
            </div>
          </div>

          {/* No duplicate save/cancel here — the top bar handles it */}
        </div>
      )}
    </div>
  );
}

/** Compact tilt dial — no header bar (label is handled by parent), just the SVG */
function TiltDialCompact({
  value,
  onChange,
  recommended,
  latitude,
  season,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  recommended: number | null;
  latitude: number | null;
  season?: "summer" | "winter" | "year_round";
}) {
  // Re-use TiltDialV2 but wrap in a div that clips the header
  return (
    <div className="w-full h-full flex flex-col items-center justify-center px-1 py-1">
      <TiltDialV2
        value={value}
        onChange={onChange}
        recommended={recommended}
        latitude={latitude}
        seasonProfile={season ?? "year_round"}
        compact
      />
    </div>
  );
}