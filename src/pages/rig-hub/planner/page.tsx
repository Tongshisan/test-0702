/**
 * RigPlannerPage — Load Planner
 *
 * A single-view daily energy planner. Loads from the rig's profile are
 * placed on a 24h timeline. The power envelope and battery SoC are drawn
 * directly on the timeline as overlays. The sidebar provides grouped,
 * collapsible AC/DC load management with add/edit/delete.
 */

import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  loadAllSystemsAsync,
  type OffGridSystem,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";
import {
  loadAllLoadProfilesAsync,
  type LoadItem,
  type SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import LoadTimeline from "./components/LoadTimeline";
import LoadPalette from "./components/LoadPalette";
import { loadLocationProfilesAsync } from "@/lib/systemData";
import {
  fetchTodaySolarProduction,
  computeSoCWithSolar,
  type SolarDayResult,
} from "./lib/solarCalc";
import { getSystemBatteryCapacityAh, getSystemBatteryChemistry, getSystemPanelWatts } from "@/lib/solarRuntime";
import { type SeasonKey } from "@/lib/seasonDetect";

interface ScheduledLoad extends LoadItem {
  scheduledStartHour: number;
  scheduledDurationHours: number;
}

function generateDefaultSchedule(loads: LoadItem[]): ScheduledLoad[] {
  let cursor = 6;
  return loads.map((load) => {
    const duration =
      load.usageMode === "cyclic" && load.cycleCount && load.cycleDurationMinutes
        ? (load.cycleCount * load.cycleDurationMinutes) / 60
        : load.hoursPerDay;

    const isAlwaysOn =
      load.hoursPerDay >= 20 ||
      load.concurrentGroup === "refrigeration" ||
      load.priority === "critical";

    const start = isAlwaysOn ? 0 : cursor;
    const actualDuration = isAlwaysOn ? 24 : Math.min(duration, 4);

    if (!isAlwaysOn) {
      cursor += actualDuration + 0.5;
      if (cursor > 22) cursor = 6;
    }

    return {
      ...load,
      scheduledStartHour: start,
      scheduledDurationHours: isAlwaysOn ? 24 : actualDuration,
    };
  });
}

function computeHourlyPower(scheduledLoads: ScheduledLoad[]): number[] {
  const HOURS = Array.from({ length: 48 }, (_, i) => i * 0.5);
  return HOURS.map((h) => {
    const active = scheduledLoads.filter((l) => {
      const end = l.scheduledStartHour + l.scheduledDurationHours;
      return h >= l.scheduledStartHour && h < end;
    });
    return active.reduce((sum, l) => sum + l.watts * l.qty, 0);
  });
}

export default function RigPlannerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [system, setSystem] = useState<OffGridSystem | null>(null);
  const [, setLoadProfile] = useState<SavedLoadProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [scheduledLoads, setScheduledLoads] = useState<ScheduledLoad[]>([]);
  const [solarResult, setSolarResult] = useState<SolarDayResult | null>(null);
  const [solarLoading, setSolarLoading] = useState(false);

  // Derive active season from system's selected seasons (first one wins for visual tinting)
  const activeSeason = useMemo((): SeasonKey | null => {
    const raw = (system as Record<string, unknown> | null);
    const seasons = raw?.selectedSeasons as string[] | undefined;
    if (seasons && seasons.length > 0) return seasons[0] as SeasonKey;
    return null;
  }, [system]);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setLoading(true);
      const systems = await loadAllSystemsAsync();
      const sys = systems.find((s) => s.id === id) ?? null;
      setSystem(sys);

      if (sys) {
        const profiles = await loadAllLoadProfilesAsync(id);
        const profile = profiles[0] ?? null;
        setLoadProfile(profile);

        const allLoads = [
          ...(profile?.dcLoads ?? []).filter((l) => l.enabled),
          ...(profile?.acLoads ?? []).filter((l) => l.enabled),
        ];
        setScheduledLoads(generateDefaultSchedule(allLoads));

        // Fetch real solar data
        setSolarLoading(true);
        try {
          const locations = await loadLocationProfilesAsync(sys.id);
          const activeLoc = locations.find((p) => p.id === (sys.activeLocationProfileId ?? sys.locationProfileIds[0]));

          // Use atomic inventory for panel watts if available
          const totalPanelW = getSystemPanelWatts(sys);
          const panels = sys.existingComponents?.panels;
          const panelWatts = totalPanelW > 0 ? totalPanelW : (panels?.watts ?? 200);
          // For qty: when using atomicInventory total we pass qty=1 (watts already totalled)
          const panelQty = totalPanelW > 0 ? 1 : (panels?.qty ?? 1);
          const tilt = sys.panelTilt ?? activeLoc?.tilt ?? 0;
          const azimuth = sys.roofDirection ?? activeLoc?.roofDirection ?? 180;

          const solar = await fetchTodaySolarProduction(
            activeLoc?.lat ?? null,
            activeLoc?.lon ?? null,
            panelWatts,
            panelQty,
            tilt,
            azimuth,
            sys,
          );
          setSolarResult(solar);
        } catch (err) {
          console.warn("[planner] solar fetch failed:", err);
        } finally {
          setSolarLoading(false);
        }
      }
      setLoading(false);
    };
    load();
  }, [id]);

  const inverterLimit = system?.existingComponents?.inverter?.watts ?? 0;
  const meta = system ? SYSTEM_TYPE_META[system.type] : null;

  const hourlyPower = useMemo(
    () => computeHourlyPower(scheduledLoads),
    [scheduledLoads]
  );

  const batteryCurve = useMemo(
    () => {
      if (!system || !solarResult) return [];
      try {
        // Use atomic inventory for battery capacity (fixes 0Ah SoC curve for atomic rigs)
        const totalBatteryAh = getSystemBatteryCapacityAh(system);
        const batteryChemistry = getSystemBatteryChemistry(system);
        const battery = system.existingComponents?.battery;
        const curve = computeSoCWithSolar(
          scheduledLoads.filter((l) => l.enabled !== false),
          solarResult.slots,
          {
            batteryAh: totalBatteryAh > 0 ? totalBatteryAh : (battery?.ah ?? 200),
            batteryQty: 1, // capacity already totalled above
            chemistry: batteryChemistry || battery?.chemistry || "agm",
            voltage: system.voltage ?? 12,
            initialSocPct: 85,
          }
        );
        // Guard against NaN/Infinity in curve
        return curve.map((v) => (isFinite(v) ? v : 0));
      } catch (err) {
        console.warn("[planner] batteryCurve computation failed:", err);
        return [];
      }
    },
    [scheduledLoads, system, solarResult]
  );

  const peakDraw = useMemo(
    () => {
      if (hourlyPower.length === 0) return 0;
      const max = Math.max(...hourlyPower);
      return isFinite(max) ? max : 0;
    },
    [hourlyPower]
  );

  const exceedsLimit = useMemo(() => {
    if (!inverterLimit || inverterLimit <= 0) return false;
    return hourlyPower.some((w) => isFinite(w) && w > inverterLimit);
  }, [hourlyPower, inverterLimit]);

  const handleMoveLoad = useCallback(
    (loadId: string, newStartHour: number) => {
      setScheduledLoads((prev) =>
        prev.map((l) =>
          l.id === loadId ? { ...l, scheduledStartHour: newStartHour } : l
        )
      );
    },
    []
  );

  const handleResizeLoad = useCallback(
    (loadId: string, newDuration: number) => {
      setScheduledLoads((prev) =>
        prev.map((l) =>
          l.id === loadId
            ? { ...l, scheduledDurationHours: Math.max(0.5, newDuration) }
            : l
        )
      );
    },
    []
  );

  const handleToggleVisible = useCallback((loadId: string) => {
    setScheduledLoads((prev) =>
      prev.map((l) =>
        l.id === loadId ? { ...l, enabled: !l.enabled } : l
      )
    );
  }, []);

  const handleEditSave = useCallback((updated: LoadItem) => {
    setScheduledLoads((prev) =>
      prev.map((l) =>
        l.id === updated.id ? { ...updated, scheduledStartHour: l.scheduledStartHour, scheduledDurationHours: l.scheduledDurationHours } : l
      )
    );
  }, []);

  const handleDelete = useCallback((loadId: string) => {
    setScheduledLoads((prev) => prev.filter((l) => l.id !== loadId));
  }, []);

  const handleAddMultiple = useCallback((items: ScheduledLoad[]) => {
    setScheduledLoads((prev) => [...prev, ...items]);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--color-surface)" }}>
        <i className="ri-loader-4-line text-3xl animate-spin" style={{ color: "var(--color-ink-faint)" }} />
      </div>
    );
  }

  if (!system) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: "var(--color-surface)" }}>
        <i className="ri-error-warning-line text-4xl" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Rig not found</p>
        <button
          onClick={() => navigate("/rigs")}
          className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-warning)" }}
        >
          Back to Rigs
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--color-surface)" }}>
      {/* Header */}
      <header
        className="sticky top-0 z-20 border-b px-4 md:px-6 py-3 flex items-center justify-between"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate(`/rigs/${id}`)}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
            style={{ background: "var(--color-surface-alt)" }}
          >
            <i className="ri-arrow-left-line text-sm" style={{ color: "var(--color-ink)" }} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <i className={`${meta?.icon ?? "ri-car-line"} text-sm`} style={{ color: meta?.color }} />
              <h1 className="text-sm font-extrabold truncate" style={{ color: "var(--color-ink)" }}>
                {system.name}
              </h1>
            </div>
            <p className="text-[10px] truncate" style={{ color: "var(--color-ink-faint)" }}>
              Load Planner — Daily Load Planner
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Solar summary badge */}
          {solarResult && (
            <div
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold"
              style={{ background: "rgba(34,197,94,0.08)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.15)" }}
            >
              <i className="ri-sun-line text-xs" />
              {solarLoading ? "Loading sun data..." : getSolarSummary(solarResult)}
            </div>
          )}

          {inverterLimit > 0 && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border ${exceedsLimit ? "animate-pulse" : ""}`}
              style={{
                borderColor: exceedsLimit ? "#ef4444" : "var(--color-success)",
                color: exceedsLimit ? "#ef4444" : "var(--color-success)",
                background: exceedsLimit ? "rgba(239,68,68,0.08)" : "rgba(34,197,94,0.08)",
              }}
            >
              <i className={`${exceedsLimit ? "ri-alarm-warning-line" : "ri-check-line"} text-xs`} />
              Peak {peakDraw.toLocaleString()}W / {inverterLimit.toLocaleString()}W
            </div>
          )}
          <button
            onClick={() => navigate(`/rigs/${id}`)}
            className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap border"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
          >
            Done
          </button>
        </div>
      </header>

      {/* Main */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left — Load Palette */}
        <aside
          className="w-full lg:w-72 xl:w-80 flex-shrink-0 border-r overflow-y-auto"
          style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}
        >
          <LoadPalette
            loads={scheduledLoads}
            onToggleVisible={handleToggleVisible}
            onMove={handleMoveLoad}
            onEditSave={handleEditSave}
            onDelete={handleDelete}
            onAddMultiple={handleAddMultiple}
            peakDraw={peakDraw}
            inverterLimit={inverterLimit}
            exceedsLimit={exceedsLimit}
            setupType={system.type}
          />
        </aside>

        {/* Right — Timeline (with power + battery overlays) */}
        <main className="flex-1 overflow-x-auto overflow-y-auto p-4 md:p-6">
          <LoadTimeline
            loads={scheduledLoads}
            onMove={handleMoveLoad}
            onResize={handleResizeLoad}
            inverterLimit={inverterLimit}
            batteryCurve={batteryCurve}
            solarResult={solarResult}
            systemType={system.type}
            voltage={system.voltage}
            activeSeason={activeSeason}
            onDuplicate={(loadId, newStartHour) => {
              const original = scheduledLoads.find((l) => l.id === loadId);
              if (!original) return;
              const dup: ScheduledLoad = {
                ...original,
                id: `${original.id}-dup-${Date.now()}`,
                label: `${original.label} (copy)`,
                scheduledStartHour: newStartHour,
              };
              setScheduledLoads((prev) => [...prev, dup]);
            }}
          />
        </main>
      </div>
    </div>
  );
}

function getSolarSummary(result: SolarDayResult): string {
  const { totalDayWh, peakHourW, sunriseSlot, sunsetSlot } = result;
  const sunriseH = Math.floor(sunriseSlot / 2);
  const sunsetH = Math.floor(sunsetSlot / 2);
  const fmt = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? "PM" : "AM"}`;
  return `${totalDayWh >= 1000 ? `${(totalDayWh / 1000).toFixed(1)}kWh` : `${Math.round(totalDayWh)}Wh`} · Peak ${Math.round(peakHourW)}W · ${fmt(sunriseH)}-${fmt(sunsetH)}`;
}