import { useState, useEffect, useMemo } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { calculateSimplifiedDailyYield, getSystemPanelWatts } from "@/lib/solarRuntime";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { loadAllLocationProfiles } from "@/lib/systemData";
import { useSocHistory } from "@/hooks/useSocHistory";
import { useLiveMonitoring } from "@/hooks/useLiveMonitoring";
import SocGauge from "@/components/base/SocGauge";
import Sparkline from "@/components/base/Sparkline";
import FeatureCard from "@/components/base/FeatureCard";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  system: OffGridSystem | null;
  userId: string | null;
  onNavigate: (path: string) => void;
  onOpenCheckIn: () => void;
}

function formatWh(wh: number): string {
  if (wh >= 1000) return `${(wh / 1000).toFixed(1)}kWh`;
  return `${Math.round(wh)}Wh`;
}

export default function LobbyOperationalDashboard({
  system,
  userId,
  onNavigate,
  onOpenCheckIn,
}: Props) {
  const [locationProfiles, setLocationProfiles] = useState<LocationProfile[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("offgrid_location_profiles_v2");
      if (raw) setLocationProfiles(safeParseJson(raw, [] as unknown[]));
    } catch { /* ignore */ }
  }, [system?.id]);

  const loadProfiles = useMemo(() => loadAllLoadProfiles(), []);
  const lp = system ? loadProfiles.find((p) => p.setupId === system.id) : null;

  const dcWh = lp?.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0) ?? 0;
  const acWh = lp?.acLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0) ?? 0;
  const totalWh = dcWh + acWh;

  const locationProfile = system
    ? locationProfiles.find((p) => p.systemId === system.id) ?? null
    : null;

  const { history: socHistory, latestSoc } = useSocHistory(system?.id ?? "", 14);
  const { isConnected: monitoringConnected, latestReading } = useLiveMonitoring(system?.id ?? "");

  const ec = system?.existingComponents;
  const avgSunHours = locationProfile?.avgSunHours ?? 5;
  // Use atomic inventory via solarRuntime — no more hardcoded 0.80 fallback
  const panelWatts = system ? getSystemPanelWatts(system) : (ec?.panels ? ec.panels.watts * ec.panels.qty : 0);
  const dailyYieldResult = system ? calculateSimplifiedDailyYield(panelWatts, avgSunHours, system) : null;
  const dailyYield = dailyYieldResult?.yieldWh ?? panelWatts * avgSunHours * 0.80;
  const surplus = dailyYield - totalWh;

  // Condition-adjusted solar potential
  const conditionAdjustedWatts = useMemo(() => {
    if (!panelWatts) return null;
    const tilt = locationProfile?.tilt ?? 15;
    const roofDir = locationProfile?.roofDirection ?? 180; // degrees, 180 = south-facing
    const sunHours = locationProfile?.avgSunHours ?? 5;
    const seasons = locationProfile?.selectedSeasons ?? ["summer"];
    const shade = locationProfile?.shadeRisk ?? "low";

    // Tilt efficiency: optimal ~30-35deg for most latitudes
    const tiltDelta = Math.abs(tilt - 32);
    const tiltFactor = tiltDelta < 10 ? 1.0 : tiltDelta < 25 ? 0.95 : 0.88;

    // Roof direction: 180 = due south (best in southern hemi), 0/360 = north
    const azimuthDelta = Math.min(Math.abs(roofDir - 180), Math.abs(roofDir - 0));
    const azimuthFactor = azimuthDelta < 30 ? 1.0 : azimuthDelta < 60 ? 0.92 : 0.82;

    // Season factor — use worst season if multiple selected
    const hasWinter = seasons.includes("winter");
    const hasSummer = seasons.includes("summer");
    const seasonFactor = hasWinter ? 0.62 : hasSummer ? 1.0 : 0.82;

    // Shade penalty
    const shadeFactor = shade === "low" ? 1.0 : shade === "medium" ? 0.88 : 0.72;

    // Sun hours factor (normalised against 6h peak)
    const sunFactor = Math.min(1, (sunHours ?? 5) / 6);

    const combined = tiltFactor * azimuthFactor * seasonFactor * shadeFactor * sunFactor;
    const adjusted = panelWatts * combined;
    const efficiency = Math.round(combined * 100);
    return { watts: Math.round(adjusted), efficiency, sunHours: sunHours ?? 5 };
  }, [panelWatts, locationProfile]);

  const soc = latestSoc ?? null;

  // Remaining battery Ah
  const remainingAh = useMemo(() => {
    if (!ec?.battery) return null;
    const totalAh = ec.battery.ah * ec.battery.qty;
    const currentSoc = soc ?? 75;
    const usablePercent = ec.battery.chemistry === "lifepo4" || ec.battery.chemistry === "lithium" ? 0.95 : 0.50;
    const usableAh = totalAh * usablePercent;
    const remaining = (currentSoc / 100) * usableAh;
    return { remaining: Math.round(remaining), total: totalAh, usable: Math.round(usableAh) };
  }, [ec, soc]);
  const gaugeColor = soc !== null
    ? soc >= 60 ? "var(--color-success)" : soc >= 30 ? "var(--color-warning)" : "#ef4444"
    : "#a0b0a4";

  const statusType: "healthy" | "warning" | "critical" =
    soc === null ? "healthy" : soc >= 60 ? "healthy" : soc >= 30 ? "warning" : "critical";

  // SOC sparkline data
  const socSparkData = useMemo(() => {
    if (socHistory.length < 2) return null;
    return socHistory.map((h) => h.soc_percent);
  }, [socHistory]);

  if (!system) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-12">
          <FeatureCard glowColor="#a0b0a4" className="flex flex-col items-center justify-center py-12">
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "color-mix(in srgb, #000 4%, transparent)" }}>
              <i className="ri-car-line text-2xl" style={{ color: "#a0b0a4" }} />
            </div>
            <p className="text-base font-bold mb-1" style={{ color: "var(--color-ink)" }}>No rig yet</p>
            <p className="text-sm text-center max-w-sm mb-5" style={{ color: "var(--color-ink-muted)" }}>
              Create your first build to see live battery status, solar forecasts, and energy balance.
            </p>
            <button
              onClick={() => onNavigate("/rigs")}
              className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-magic-line" />
              Start My Build
            </button>
          </FeatureCard>
        </div>
      </div>
    );
  }

  const meta = SYSTEM_TYPE_META[system.type];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* SOC Gauge */}
      <div className="lg:col-span-4">
        <FeatureCard glowColor={gaugeColor} className="h-full flex flex-col items-center justify-center py-6">
          <SocGauge
            value={soc ?? 75}
            size="lg"
            label="Battery"
            isCharging={monitoringConnected}
            animate={true}
          />
          {soc !== null && (
            <div className="mt-3 text-center">
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                {monitoringConnected
                  ? `Live from monitoring`
                  : "Last check-in"
                }
              </p>
              {socSparkData && (
                <div className="mt-2">
                  <Sparkline data={socSparkData} color={gaugeColor} width={120} height={28} />
                  <p className="text-[9px] mt-0.5" style={{ color: "#a0b0a4" }}>14-day trend</p>
                </div>
              )}
            </div>
          )}
          {soc === null && (
            <button
              onClick={onOpenCheckIn}
              className="mt-4 flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: meta.color }}
            >
              <i className="ri-sun-line" />
              Start Check-In
            </button>
          )}
        </FeatureCard>
      </div>

      {/* Stats + Energy */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {/* Solar — condition-adjusted potential */}
          <FeatureCard glowColor="var(--color-warning)" delay={100}>
            <div className="flex items-center gap-1.5 mb-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#f9731612" }}>
                <i className="ri-sun-line text-xs" style={{ color: "var(--color-warning)" }} />
              </div>
              <span className="text-[10px] font-bold" style={{ color: "#a0b0a4" }}>Solar Now</span>
            </div>
            <p className="text-xl font-black" style={{ color: "var(--color-warning)" }}>
              {conditionAdjustedWatts ? `${conditionAdjustedWatts.watts}W` : panelWatts > 0 ? `${panelWatts}W` : "—"}
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {conditionAdjustedWatts
                ? `${conditionAdjustedWatts.efficiency}% of peak · ${conditionAdjustedWatts.sunHours}h sun`
                : panelWatts > 0 ? "Set location for conditions" : "No panels"}
            </p>
          </FeatureCard>

          {/* Energy Balance */}
          <FeatureCard glowColor={surplus >= 0 ? "var(--color-success)" : "var(--color-danger)"} delay={200}>
            <div className="flex items-center gap-1.5 mb-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: surplus >= 0 ? "#22c55e12" : "#f43f5e12" }}>
                <i className="ri-flashlight-line text-xs" style={{ color: surplus >= 0 ? "var(--color-success)" : "var(--color-danger)" }} />
              </div>
              <span className="text-[10px] font-bold" style={{ color: "#a0b0a4" }}>Net Daily</span>
            </div>
            <p className="text-xl font-black" style={{ color: surplus >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
              {totalWh > 0 && panelWatts > 0
                ? `${surplus >= 0 ? "+" : ""}${formatWh(surplus)}`
                : "—"}
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {totalWh > 0 && panelWatts > 0
                ? surplus >= 0 ? "surplus" : "shortfall"
                : "Add loads + panels"}
            </p>
          </FeatureCard>

          {/* Battery — remaining usable Ah */}
          <FeatureCard glowColor="var(--color-success)" delay={300}>
            <div className="flex items-center gap-1.5 mb-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#22c55e12" }}>
                <i className="ri-battery-2-charge-line text-xs" style={{ color: "var(--color-success)" }} />
              </div>
              <span className="text-[10px] font-bold" style={{ color: "#a0b0a4" }}>Remaining</span>
            </div>
            <p className="text-xl font-black" style={{ color: remainingAh ? (remainingAh.remaining > remainingAh.usable * 0.4 ? "var(--color-success)" : "var(--color-warning)") : "var(--color-success)" }}>
              {remainingAh ? `${remainingAh.remaining}Ah` : ec?.battery ? `${ec.battery.ah * ec.battery.qty}Ah` : "—"}
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {remainingAh
                ? `of ${remainingAh.usable}Ah usable`
                : ec?.battery ? "Log SOC to see remaining" : "Not set"}
            </p>
          </FeatureCard>

          {/* Location */}
          <FeatureCard glowColor={meta.color} delay={400}>
            <div className="flex items-center gap-1.5 mb-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${meta.color}12` }}>
                <i className="ri-map-pin-line text-xs" style={{ color: meta.color }} />
              </div>
              <span className="text-[10px] font-bold" style={{ color: "#a0b0a4" }}>Location</span>
            </div>
            <p className="text-xl font-black truncate" style={{ color: meta.color }}>
              {locationProfile?.locationName?.split(",")[0] ?? "—"}
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {locationProfile?.avgSunHours ? `${locationProfile.avgSunHours}h sun` : "Not set"}
            </p>
          </FeatureCard>
        </div>

        {/* Energy Balance Bar */}
        <FeatureCard glowColor={surplus >= 0 ? "var(--color-success)" : "var(--color-danger)"}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <i className="ri-flashlight-line text-sm" style={{ color: surplus >= 0 ? "var(--color-success)" : "var(--color-danger)" }} />
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Daily Energy Balance</p>
            </div>
            <span className="text-xs font-bold" style={{ color: surplus >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
              {totalWh > 0 && panelWatts > 0
                ? `${surplus >= 0 ? "+" : ""}${formatWh(surplus)}`
                : "—"}
            </span>
          </div>

          {/* Bars */}
          <div className="flex flex-col gap-2">
            {/* Generation row — click to go to rig hub / solar setup */}
            <div
              className="group cursor-pointer rounded-lg px-2 py-1.5 -mx-2 transition-all"
              style={{ background: "transparent" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(249,115,22,0.05)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              onClick={() => onNavigate(system ? `/rigs/${system.id}` : "/rigs")}
              title="View solar setup"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-semibold flex items-center gap-1" style={{ color: "var(--color-ink-muted)" }}>
                  <i className="ri-sun-line text-[9px]" style={{ color: "var(--color-warning)" }} />
                  Generation
                  <i className="ri-arrow-right-s-line text-[9px] opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: "var(--color-warning)" }} />
                </span>
                <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                  {panelWatts > 0 ? formatWh(dailyYield) : "No panels"}
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 5%, transparent)" }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.min(100, panelWatts > 0 ? (dailyYield / Math.max(dailyYield, totalWh, 1)) * 100 : 0)}%`,
                    background: "linear-gradient(90deg, #f97316, #22c55e)",
                  }}
                />
              </div>
            </div>
            {/* Consumption row — click to go to loads calculator */}
            <div
              className="group cursor-pointer rounded-lg px-2 py-1.5 -mx-2 transition-all"
              style={{ background: "transparent" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(167,139,250,0.05)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              onClick={() => onNavigate(system ? `/rigs/${system.id}?tab=loads` : "/rigs")}
              title="View load calculator"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-semibold flex items-center gap-1" style={{ color: "var(--color-ink-muted)" }}>
                  <i className="ri-plug-line text-[9px]" style={{ color: "var(--color-community)" }} />
                  Consumption
                  <i className="ri-arrow-right-s-line text-[9px] opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: "var(--color-community)" }} />
                </span>
                <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                  {totalWh > 0 ? formatWh(totalWh) : "No loads"}
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 5%, transparent)" }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.min(100, totalWh > 0 ? (totalWh / Math.max(dailyYield, totalWh, 1)) * 100 : 0)}%`,
                    background: "linear-gradient(90deg, #a78bfa, #f59e0b)",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Forecast */}
          {totalWh > 0 && panelWatts > 0 && (
            <div className="mt-3 pt-3" style={{ borderTop: "1px solid color-mix(in srgb, #000 6%, transparent)" }}>
              <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
                {surplus >= 0
                  ? `Your ${meta.label} generates ${formatWh(surplus)} more than you use each day`
                  : `You need ${formatWh(Math.abs(surplus))} more solar or fewer loads`
                }
              </p>
            </div>
          )}
        </FeatureCard>
      </div>

      {/* Build Readiness Nudge */}
      {system && (() => {
        const ec = system.existingComponents;
        const items = [
          { id: "battery", label: "Battery", configured: !!ec.battery },
          { id: "panels", label: "Panels", configured: !!ec.panels },
          { id: "mppt", label: "MPPT", configured: !!ec.mppt },
          { id: "inverter", label: "Inverter", configured: !!ec.inverter },
          // Show DC-DC item if alternator is set OR if DCDC exists in atomic inventory
          ...(system.alternator?.hasAlternator || (() => {
            const aiRaw = (system as Record<string, unknown> & { atomicInventory?: Record<string, unknown> }).atomicInventory;
            const dcdcArr = (aiRaw?.dcdcChargers as unknown[] | undefined) ?? [];
            return dcdcArr.length > 0;
          })() ? [{ id: "dcdc", label: "DC-DC", configured: !!ec.dcdc }] : []),
          { id: "location", label: "Location", configured: !!locationProfile },
          { id: "loads", label: "Loads", configured: totalWh > 0 },
        ];
        const configured = items.filter((i) => i.configured).length;
        const total = items.length;
        if (configured === total) return null;
        const ringColor = configured >= 6 ? "var(--color-success)" : configured >= 4 ? "#84cc16" : configured >= 2 ? "#f59e0b" : "#a0b0a4";
        return (
          <div className="lg:col-span-12">
            <div
              className="flex items-center gap-4 px-4 py-3 rounded-xl border cursor-pointer transition-all"
              style={{ background: "#ffffff", borderColor: `${ringColor}25` }}
              onClick={() => onNavigate(`/rigs/${system.id}`)}
            >
              {/* Mini ring */}
              <div className="relative flex-shrink-0">
                <svg width="40" height="40" viewBox="0 0 40 40">
                  <circle cx="20" cy="20" r="16" fill="none" stroke="color-mix(in srgb, #000 6%, transparent)" strokeWidth="4" />
                  <circle
                    cx="20" cy="20" r="16" fill="none"
                    stroke={ringColor}
                    strokeWidth="4"
                    strokeDasharray={`${(configured / total) * 100.5} 100.5`}
                    strokeLinecap="round"
                    transform="rotate(-90 20 20)"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[10px] font-black" style={{ color: "var(--color-ink)" }}>{configured}</span>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  {total - configured === 1 ? "1 thing to sort" : `${total - configured} things to sort`} for {system.name}
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  Tap to see the smartest order to complete your build
                </p>
              </div>
              <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: ringColor }} />
            </div>
          </div>
        );
      })()}

      {/* Check-in CTA */}
      <div className="lg:col-span-12">
        <FeatureCard
          glowColor={meta.color}
          className="flex flex-col sm:flex-row sm:items-center gap-4 cursor-pointer"
          onClick={onOpenCheckIn}
        >
          <div className="flex items-center gap-3 flex-1">
            <div
              className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${meta.color}12` }}
            >
              <i className="ri-sparkling-line text-xl" style={{ color: meta.color }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                How&apos;s {system.name} doing today?
              </p>
              <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                Chat with Watt to log your battery, get your daily briefing, and panel tips
              </p>
            </div>
          </div>
          <button
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all flex-shrink-0"
            style={{ background: meta.color }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.88"; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
          >
            <i className="ri-chat-3-line text-sm" />
            Check in with Watt
          </button>
        </FeatureCard>
      </div>
    </div>
  );
}