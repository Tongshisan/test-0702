/**
 * RigSystemAnalysisTab — Live system analysis for existing rigs
 *
 * Reuses WizardOutcomeStep with real data from the saved rig.
 * Recalculates sizing whenever loads or components change.
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { safeInventory } from "@/lib/atomicComponents";
import type { AtomicInventory } from "@/lib/atomicComponents";
import WizardOutcomeStep from "@/components/feature/wizard/WizardOutcomeStep";
import { REGIONS } from "@/lib/wizardShared";
import { computeDeratingFactors } from "@/lib/solarEngine";
import { useAuth } from "@/contexts/AuthContext";
import type { User } from "@supabase/supabase-js";

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  loadProfile: SavedLoadProfile | null;
}

export default function RigSystemAnalysisTab({ system, locationProfile, loadProfile }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Build the region from location profile for display
  const region = useMemo(() => {
    const loc = locationProfile;
    if (!loc) return null;
    // Try to match to a known region
    const matched = REGIONS.find((r) => {
      if (!loc.lat || !loc.lon) return false;
      return Math.abs(r.lat - loc.lat) < 3 && Math.abs(r.lon - loc.lon) < 3;
    });
    if (matched) return { label: matched.label, id: matched.id, sunHours: loc.avgSunHours ?? matched.sunHours };
    if (loc.locationName) return { label: loc.locationName, id: "custom", sunHours: loc.avgSunHours ?? 5 };
    return null;
  }, [locationProfile]);

  // Compute derating for accurate sizing
  const deratingResult = useMemo(() => computeDeratingFactors({
    system_type: system.type,
    voltage: system.voltage ?? 12,
    avg_sun_hours: locationProfile?.avgSunHours ?? null,
    selected_seasons: locationProfile?.selectedSeasons ?? [],
    autonomy_days: system.autonomyDays ?? 2,
    mount_type: locationProfile?.selectedMount ?? null,
    tilt_angle: locationProfile?.tilt ?? null,
    roof_direction: typeof locationProfile?.roofDirection === "number" ? locationProfile.roofDirection : null,
    shade_risk: locationProfile?.shadeRisk ?? null,
    real_temp_mean_c: null,
    real_cold_temp_c: null,
    battery_chemistry: null,
  }), [system, locationProfile]);

  const systemEfficiency = useMemo(() => {
    const retention = 1 - (deratingResult.totalSolarLossPercent / 100);
    return Math.max(0.45, Math.min(0.90, retention));
  }, [deratingResult]);

  // Compute daily Wh from load profile — WITH loadCycle applied
  const { dcWh, acWh } = useMemo(() => {
    const dcWh = (loadProfile?.dcLoads ?? [])
      .filter((l) => l.enabled)
      .reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
    const acWh = (loadProfile?.acLoads ?? [])
      .filter((l) => l.enabled)
      .reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
    return { dcWh, acWh };
  }, [loadProfile]);

  const dailyWh = dcWh + acWh;
  // No 15% buffer: all real-world losses are modelled by computeDeratingFactors
  const bufferedDailyWh = dailyWh;
  const sunHours = locationProfile?.avgSunHours ?? 5;
  const voltage = system.voltage ?? 12;
  const autonomyDays = system.autonomyDays ?? 2;
  const effectiveDod = (deratingResult.batteryDodPct ?? 95) / 100;

  const batteryAh = Math.ceil(
    (bufferedDailyWh * autonomyDays * deratingResult.batteryCapacityFactor) / (voltage * effectiveDod)
  );
  const solarW = Math.ceil(bufferedDailyWh / (sunHours * systemEfficiency));

  const sizingResult = {
    batteryAh,
    solarW,
    dailyWh,
    bufferedDailyWh,
    sunHours,
    maxDischargeA: 0,
  };

  // Build activeLoads from load profile (for outcome step display)
  const activeLoads = useMemo(() => {
    const dc = (loadProfile?.dcLoads ?? [])
      .filter((l) => l.enabled)
      .map((l) => ({ id: l.id, label: l.label, watts: l.watts, hours: l.hoursPerDay, isAc: false, dutyCycle: l.loadCycle ?? 1 }));
    const ac = (loadProfile?.acLoads ?? [])
      .filter((l) => l.enabled)
      .map((l) => ({ id: l.id, label: l.label, watts: l.watts, hours: l.hoursPerDay, isAc: true, dutyCycle: l.loadCycle ?? 1 }));
    return [...dc, ...ac];
  }, [loadProfile]);

  const inventory = safeInventory(system.atomicInventory);

  const selectedLoads = useMemo(() => {
    return new Set(activeLoads.map((l) => l.id));
  }, [activeLoads]);

  const peakWatts = useMemo(() => {
    const dcPeak = activeLoads.filter((l) => !l.isAc).reduce((s, l) => s + l.watts, 0);
    const acPeak = activeLoads.filter((l) => l.isAc).reduce((s, l) => s + l.watts, 0);
    return dcPeak + Math.ceil(acPeak / 0.85);
  }, [activeLoads]);

  if (dailyWh === 0 && activeLoads.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
          <i className="ri-bar-chart-2-line text-2xl" style={{ color: "var(--color-learn)" }} />
        </div>
        <h3 className="text-base font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>No load data yet</h3>
        <p className="text-sm max-w-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>
          Add loads to this rig to see a full system analysis with traceability, gap detection, and seasonal comparison.
        </p>
        <button
          onClick={() => navigate(`/new-rig?editSystemId=${system.id}&entryStep=pluggedIn`)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-learn)" }}
        >
          <i className="ri-magic-line" /> Add loads in wizard
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Banner: re-run from wizard */}
      <div
        className="rounded-xl border p-3.5 flex items-center gap-3"
        style={{ background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))" }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
          <i className="ri-refresh-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Analysis from current rig data</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            This recalculates live. Want to change your loads or location? Use the wizard.
          </p>
        </div>
        <button
          onClick={() => navigate(`/new-rig?editSystemId=${system.id}&entryStep=pluggedIn`)}
          className="flex-shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-learn)", color: "white" }}
        >
          Edit loads
        </button>
      </div>

      <WizardOutcomeStep
        intent={null}
        mode="plan"
        haveType={null}
        sizingResult={sizingResult}
        selectedRegion={region}
        selectedSeasons={locationProfile?.selectedSeasons ?? ["summer", "autumn", "winter", "spring"]}
        selectedLoads={selectedLoads}
        activeLoads={activeLoads}
        atomicInventory={inventory}
        rigName={system.name}
        systemType={system.type}
        voltage={voltage}
        autonomyDays={autonomyDays}
        user={user as User | null}
        savedSystemId={system.id}
        saving={false}
        onRigNameChange={() => {}}
        onFinalize={async () => {}}
        onGuestSignup={async () => {}}
        onBack={() => {}}
        systemEfficiency={systemEfficiency}
        realTempMeanC={null}
        realColdTempC={null}
        sunHoursSource="region_average"
        batteryChemistry={null}
        peakWatts={peakWatts}
        hideFinalize
      />
    </div>
  );
}