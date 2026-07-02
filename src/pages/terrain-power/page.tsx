import { useState, useEffect } from "react";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";

interface RouteLeg {
  from: string;
  to: string;
  distance_km: number;
  elevation_gain_m: number;
  elevation_loss_m: number;
  avg_grade_percent: number;
}

const SAMPLE_ROUTES: RouteLeg[] = [
  { from: "Melbourne", to: "Mount Buller", distance_km: 248, elevation_gain_m: 1840, elevation_loss_m: 120, avg_grade_percent: 4.2 },
  { from: "Sydney", to: "Thredbo", distance_km: 495, elevation_gain_m: 2100, elevation_loss_m: 340, avg_grade_percent: 3.8 },
  { from: "Brisbane", to: "Toowoomba", distance_km: 125, elevation_gain_m: 680, elevation_loss_m: 45, avg_grade_percent: 5.1 },
  { from: "Adelaide", to: "Wilpena Pound", distance_km: 430, elevation_gain_m: 520, elevation_loss_m: 180, avg_grade_percent: 1.6 },
  { from: "Perth", to: "Margaret River", distance_km: 270, elevation_gain_m: 280, elevation_loss_m: 310, avg_grade_percent: 1.1 },
];

function calculateTerrainDrain(leg: RouteLeg, vehicleWeight_kg: number, batteryVoltage: number, batteryAh: number): {
  flatDrainPercent: number;
  terrainDrainPercent: number;
  extraDrainPercent: number;
  regenRecoveryPercent: number;
  netDrainPercent: number;
} {
  // Base: ~0.15 kWh per km flat for a typical van (2500kg)
  const baseWhPerKm = 150 * (vehicleWeight_kg / 2500);
  const flatDrainWh = baseWhPerKm * leg.distance_km;
  const totalBatteryWh = batteryVoltage * batteryAh;
  const flatDrainPercent = (flatDrainWh / totalBatteryWh) * 100;

  // Elevation gain: ~5.5 Wh per meter per 1000kg (gravity work)
  const climbWh = 5.5 * leg.elevation_gain_m * (vehicleWeight_kg / 1000);
  const climbDrainPercent = (climbWh / totalBatteryWh) * 100;

  // Regen on descent: recover ~30% of descent potential energy
  const descentWh = 5.5 * leg.elevation_loss_m * (vehicleWeight_kg / 1000);
  const regenRecoveryPercent = (descentWh * 0.3 / totalBatteryWh) * 100;

  // Grade penalty: steeper grades multiply base drain
  const gradeMultiplier = 1 + (leg.avg_grade_percent / 100) * 2.5;
  const adjustedFlatDrain = flatDrainPercent * gradeMultiplier;

  const terrainDrainPercent = adjustedFlatDrain + climbDrainPercent;
  const extraDrainPercent = terrainDrainPercent - flatDrainPercent;
  const netDrainPercent = Math.max(0, terrainDrainPercent - regenRecoveryPercent);

  return { flatDrainPercent, terrainDrainPercent, extraDrainPercent, regenRecoveryPercent, netDrainPercent };
}

function RouteCard({ leg, vehicleWeight, batteryVoltage, batteryAh }: {
  leg: RouteLeg;
  vehicleWeight: number;
  batteryVoltage: number;
  batteryAh: number;
}) {
  const calc = calculateTerrainDrain(leg, vehicleWeight, batteryVoltage, batteryAh);
  const isMountain = leg.elevation_gain_m > 1000;

  return (
    <div className="rounded-2xl border p-5 flex flex-col gap-3" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{leg.from}</span>
        <i className="ri-arrow-right-line text-xs" style={{ color: "#a0b0a4" }} />
        <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{leg.to}</span>
        {isMountain && (
          <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(220,80,60,0.1)", color: "#dc5040", border: "1px solid rgba(220,80,60,0.2)" }}>
            <i className="ri-landscape-line text-[8px] mr-0.5" />Mountain Route
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <div className="rounded-xl p-2" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{leg.distance_km} km</p>
          <p className="text-[10px]" style={{ color: "#9aab9d" }}>Distance</p>
        </div>
        <div className="rounded-xl p-2" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>+{leg.elevation_gain_m} m</p>
          <p className="text-[10px]" style={{ color: "#9aab9d" }}>Climb</p>
        </div>
        <div className="rounded-xl p-2" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>-{leg.elevation_loss_m} m</p>
          <p className="text-[10px]" style={{ color: "#9aab9d" }}>Descent</p>
        </div>
        <div className="rounded-xl p-2" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{leg.avg_grade_percent}%</p>
          <p className="text-[10px]" style={{ color: "#9aab9d" }}>Avg Grade</p>
        </div>
      </div>

      {/* Drain comparison */}
      <div className="flex flex-col gap-2 p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
        <div className="flex items-center justify-between">
          <span className="text-[10px]" style={{ color: "#7a8a7c" }}>Flat route estimate</span>
          <span className="text-xs font-bold" style={{ color: "#7a8a7c" }}>{calc.flatDrainPercent.toFixed(1)}%</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
          <div className="h-full rounded-full" style={{ width: `${Math.min(100, calc.flatDrainPercent * 3)}%`, background: "#a0b0a4" }} />
        </div>

        <div className="flex items-center justify-between mt-1">
          <span className="text-[10px]" style={{ color: "#7a8a7c" }}>Terrain-adjusted</span>
          <span className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>{calc.terrainDrainPercent.toFixed(1)}%</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
          <div className="h-full rounded-full" style={{ width: `${Math.min(100, calc.terrainDrainPercent * 3)}%`, background: "var(--color-warning)" }} />
        </div>

        {calc.regenRecoveryPercent > 0 && (
          <>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[10px] flex items-center gap-1" style={{ color: "var(--color-success)" }}>
                <i className="ri-arrow-down-line" />Regen recovery
              </span>
              <span className="text-xs font-bold" style={{ color: "var(--color-success)" }}>-{calc.regenRecoveryPercent.toFixed(1)}%</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, calc.regenRecoveryPercent * 3)}%`, background: "var(--color-success)" }} />
            </div>
          </>
        )}

        <div className="flex items-center justify-between mt-1 pt-1" style={{ borderTop: "1px dashed #e0dbd0" }}>
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Net battery drain</span>
          <span className="text-sm font-black" style={{ color: calc.netDrainPercent > 50 ? "#dc5040" : calc.netDrainPercent > 30 ? "var(--color-warning)" : "var(--color-success)" }}>
            {calc.netDrainPercent.toFixed(1)}%
          </span>
        </div>
      </div>

      {calc.extraDrainPercent > 10 && (
        <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.2)" }}>
          <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#d97706" }} />
          <p className="text-xs leading-relaxed" style={{ color: "#92400e" }}>
            This mountain route will use <strong>{calc.extraDrainPercent.toFixed(0)}% more battery</strong> than a flat route of the same distance. Consider charging before the climb or reducing auxiliary loads.
          </p>
        </div>
      )}
    </div>
  );
}

export default function TerrainPowerPage() {
  const [vehicleWeight, setVehicleWeight] = useState(2500);
  const [batteryVoltage, setBatteryVoltage] = useState(12);
  const [batteryAh, setBatteryAh] = useState(200);

  return (
    <PageShell
      seoTitle="Terrain-Aware Power — How Mountains Affect Your Battery"
      seoDescription="See how elevation, grade and terrain affect your battery drain on mountain routes. Plan your charging stops before the climb."
      seoKeywords="terrain power consumption, mountain route battery, elevation battery drain, off-grid van power"
      canonical="/terrain-power"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Tools" }, { label: "Terrain Power" }]}
          title="Terrain-Aware Power"
          subtitle="Mountain routes can cost you 30-60% more battery than flat roads. See exactly how elevation and grade affect your range before you leave."
          badge={{ label: "Power Planning", color: "#dc5040", icon: "ri-landscape-line" }}
        />
      }
    >
        {/* Hero */}
        <div className="border-b py-10 px-6" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderColor: "#e0dbd0" }}>
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-full" style={{ background: "rgba(220,80,60,0.1)", color: "#dc5040", border: "1px solid rgba(220,80,60,0.2)" }}>
                <i className="ri-landscape-line text-[8px] mr-0.5" />Power Planning
              </span>
            </div>
            <h1 className="text-3xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Terrain-Aware Power</h1>
            <p className="text-sm max-w-lg" style={{ color: "var(--color-ink-muted)" }}>
              Mountain routes can cost you 30-60% more battery than flat roads. See exactly how elevation and grade affect your range before you leave.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-6 py-8">
          {/* Rig context bar */}
          <div className="mb-6">
            <UnifiedRigShell mode="compact" showActions />
          </div>

          {/* Vehicle settings */}
          <div className="rounded-2xl border p-5 mb-8" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
            <p className="text-sm font-bold mb-4" style={{ color: "var(--color-ink)" }}>Your Vehicle</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Vehicle Weight (kg)</label>
                <input
                  type="number"
                  min={1000}
                  max={8000}
                  value={vehicleWeight}
                  onChange={(e) => setVehicleWeight(Number(e.target.value))}
                  className="w-full border rounded-xl px-3 py-2 text-sm outline-none"
                  style={{ borderColor: "#e0dbd0", background: "#f8f6f1", color: "#1c2b1e" }}
                />
              </div>
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Battery Voltage (V)</label>
                <select
                  value={batteryVoltage}
                  onChange={(e) => setBatteryVoltage(Number(e.target.value))}
                  className="w-full border rounded-xl px-3 py-2 text-sm outline-none cursor-pointer"
                  style={{ borderColor: "#e0dbd0", background: "#f8f6f1", color: "#1c2b1e" }}
                >
                  <option value={12}>12V</option>
                  <option value={24}>24V</option>
                  <option value={48}>48V</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: "var(--color-ink-muted)" }}>Battery Capacity (Ah)</label>
                <input
                  type="number"
                  min={50}
                  max={1000}
                  step={10}
                  value={batteryAh}
                  onChange={(e) => setBatteryAh(Number(e.target.value))}
                  className="w-full border rounded-xl px-3 py-2 text-sm outline-none"
                  style={{ borderColor: "#e0dbd0", background: "#f8f6f1", color: "#1c2b1e" }}
                />
              </div>
            </div>
            <p className="text-[10px] mt-3" style={{ color: "#9aab9d" }}>
              Total battery: {batteryVoltage * batteryAh} Wh · Usable (LiFePO4): {(batteryVoltage * batteryAh * 0.8).toFixed(0)} Wh · Usable (AGM): {(batteryVoltage * batteryAh * 0.5).toFixed(0)} Wh
            </p>
          </div>

          {/* Route cards */}
          <div className="flex flex-col gap-5">
            {SAMPLE_ROUTES.map((leg) => (
              <RouteCard
                key={`${leg.from}-${leg.to}`}
                leg={leg}
                vehicleWeight={vehicleWeight}
                batteryVoltage={batteryVoltage}
                batteryAh={batteryAh}
              />
            ))}
          </div>

          {/* Info box */}
          <div className="mt-8 rounded-2xl p-6" style={{ background: "linear-gradient(135deg, rgba(249,115,22,0.05), #fff)", border: "1px solid rgba(249,115,22,0.15)" }}>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.2)" }}>
                <i className="ri-lightbulb-line text-lg" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>How this works</p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  We model battery drain using three factors: <strong>base rolling resistance</strong> (distance × weight), <strong>gravity work</strong> (elevation gain × weight × 5.5 Wh/m per tonne), and <strong>grade penalty</strong> (steeper roads increase rolling drag). Descents recover ~30% of potential energy via regenerative braking where available. This is a planning estimate — actual drain varies with driving style, speed, and auxiliary loads.
                </p>
              </div>
            </div>
          </div>
        </div>
    </PageShell>
  );
}