import { useEffect } from "react";
import { SETUPS } from "@/components/setup/data";
import { SavedSetup, LoadItem, SetupLoads } from "@/pages/rig-hub/loads/data";
import { InstallationZone } from "@/components/setup/InstallationZones";

export type PrintMode = "setup-only" | "setup-loads" | "full-report";

interface SetupState {
  voltage: string;
  selectedCharging: string[];
  selectedMount: string;
  selectedSeasons: string[];
  tilt: number;
  roofDirection: number;
  shadeRisk: string;
  autonomyDays: number;
  alternator: {
    hasAlternator: boolean;
    alternatorAmps: number;
    alternatorType: string;
    engineType: string;
  } | null;
}

interface LocationResult {
  name: string;
  lat: number;
  lon: number;
  multiplier: number;
  country?: string;
}

interface VehicleSelection {
  make: string;
  model: string;
  year: string;
}

interface Props {
  setupId: string;
  state: SetupState;
  location: LocationResult | null;
  vehicleSelection: VehicleSelection | null;
  avgSunHours: number | null;
  savedSetupName: string | null;
  savedSetups: SavedSetup[];
  loads?: SetupLoads | null;
  printMode?: PrintMode;
  installationZones?: InstallationZone[];
  onClose: () => void;
}

function directionLabel(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

function shadeLabel(risk: string): string {
  const map: Record<string, string> = {
    "none": "None", "low": "Low", "medium": "Medium", "high": "High", "very-high": "Very High",
  };
  return map[risk] || risk;
}

function fmtWh(wh: number): string {
  return wh >= 1000 ? `${(wh / 1000).toFixed(2)} kWh` : `${Math.round(wh)} Wh`;
}

function fmtHours(h: number): string {
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h === Math.floor(h)) return `${h}h`;
  return `${h.toFixed(1)}h`;
}

function groupByCategory(loads: LoadItem[]): Record<string, LoadItem[]> {
  return loads.reduce<Record<string, LoadItem[]>>((acc, l) => {
    const cat = l.category || "Other";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(l);
    return acc;
  }, {});
}

function calcWh(loads: LoadItem[]): number {
  return loads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
}

function calcPeak(loads: LoadItem[]): number {
  return loads.filter((l) => l.enabled).reduce((s, l) => s + (l.peakWatts ?? l.watts) * l.qty, 0);
}

// ── Mount type display labels ────────────────────────────────────────────────
const MOUNT_LABELS: Record<string, string> = {
  "elevated": "Elevated (legs/standoffs)",
  "bracket": "Bracket mount",
  "flush-bonded": "Flush / Bonded",
};

const ZONE_ICONS: Record<string, string> = {
  "Main Roof": "ri-home-3-line",
  "Tray / Rack": "ri-truck-line",
  "Portable / Blanket": "ri-flashlight-line",
  "Ground Array": "ri-layout-grid-line",
  "Bimini": "ri-ship-line",
  "Stern Arch": "ri-anchor-line",
  "Awning": "ri-sun-line",
  "Custom Zone": "ri-add-circle-line",
};

const TYPICAL_PANEL_W = 1.134;
const TYPICAL_PANEL_L = 1.762;
const TYPICAL_PANEL_WATTS = 400;

function zoneMaxWatts(zone: InstallationZone): number {
  const area = zone.widthM * zone.lengthM;
  const panelArea = TYPICAL_PANEL_W * TYPICAL_PANEL_L;
  const panels = Math.floor(area / panelArea);
  return panels * TYPICAL_PANEL_WATTS;
}

// ── Installation Zones Section ───────────────────────────────────────────────
function InstallationZonesSection({
  zones, color,
}: {
  zones: InstallationZone[];
  color: string;
}) {
  if (zones.length === 0) return null;

  const totalArea = zones.reduce((s, z) => s + z.widthM * z.lengthM, 0);
  const totalMaxW = zones.reduce((s, z) => s + zoneMaxWatts(z), 0);

  return (
    <section className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
          <i className="ri-sun-line text-xs" />
          Panel Installation Zones
        </h2>
        <div className="flex items-center gap-3 text-xs text-gray-400">
          <span>Total: <strong className="text-gray-700">{totalArea.toFixed(2)} m²</strong></span>
          {totalMaxW > 0 && (
            <span>Est. max: <strong style={{ color }}>{totalMaxW}W</strong></span>
          )}
        </div>
      </div>

      <table className="w-full text-xs border-collapse mb-2">
        <thead>
          <tr className="bg-gray-100">
            <th className="text-left px-3 py-2 font-semibold text-gray-500 rounded-tl-lg">#</th>
            <th className="text-left px-3 py-2 font-semibold text-gray-500">Zone</th>
            <th className="text-center px-3 py-2 font-semibold text-gray-500">Area</th>
            <th className="text-center px-3 py-2 font-semibold text-gray-500">Mount</th>
            <th className="text-center px-3 py-2 font-semibold text-gray-500">Tilt</th>
            <th className="text-center px-3 py-2 font-semibold text-gray-500">Direction</th>
            <th className="text-center px-3 py-2 font-semibold text-gray-500">Shade</th>
            <th className="text-right px-3 py-2 font-semibold text-gray-500 rounded-tr-lg">Est. Max</th>
          </tr>
        </thead>
        <tbody>
          {zones.map((zone, idx) => {
            const area = zone.widthM * zone.lengthM;
            const watts = zoneMaxWatts(zone);
            const displayName = zone.name === "Custom Zone" && zone.customName ? zone.customName : zone.name;
            return (
              <tr key={zone.id} className="border-b border-gray-50">
                <td className="px-3 py-2 text-gray-400 font-semibold">{idx + 1}</td>
                <td className="px-3 py-2">
                  <div className="font-semibold text-gray-800">{displayName}</div>
                  <div className="text-[10px] text-gray-400">{zone.widthM.toFixed(2)}m × {zone.lengthM.toFixed(2)}m</div>
                </td>
                <td className="px-3 py-2 text-center text-gray-700 font-semibold">{area.toFixed(2)} m²</td>
                <td className="px-3 py-2 text-center text-gray-600">{MOUNT_LABELS[zone.mountType] ?? zone.mountType}</td>
                <td className="px-3 py-2 text-center text-gray-600">{zone.tilt}°</td>
                <td className="px-3 py-2 text-center text-gray-600">{directionLabel(zone.roofDirection)} ({zone.roofDirection}°)</td>
                <td className="px-3 py-2 text-center">
                  <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                    zone.shadeRisk === "none" ? "bg-[var(--color-warning)]/8 text-[var(--color-warning)]"
                    : zone.shadeRisk === "low" ? "bg-yellow-50 text-yellow-600"
                    : zone.shadeRisk === "medium" ? "bg-[var(--color-success)]/8 text-[var(--color-success)]"
                    : "bg-[var(--color-info)]/8 text-[var(--color-info)]"
                  }`}>
                    {shadeLabel(zone.shadeRisk)}
                  </span>
                </td>
                <td className="px-3 py-2 text-right font-bold" style={{ color: watts > 0 ? color : undefined }}>
                  {watts > 0 ? `~${watts}W` : "—"}
                </td>
              </tr>
            );
          })}
          <tr className="bg-gray-900 text-white">
            <td colSpan={2} className="px-3 py-2 font-bold text-xs rounded-bl-lg">Total ({zones.length} zone{zones.length !== 1 ? "s" : ""})</td>
            <td className="px-3 py-2 text-center font-bold text-xs">{totalArea.toFixed(2)} m²</td>
            <td colSpan={4} />
            <td className="px-3 py-2 text-right font-bold text-xs rounded-br-lg">{totalMaxW > 0 ? `~${totalMaxW}W` : "—"}</td>
          </tr>
        </tbody>
      </table>

      <p className="text-[10px] text-gray-400">
        * Estimated max capacity based on standard 400W panel ({(TYPICAL_PANEL_W * TYPICAL_PANEL_L).toFixed(2)}m²).
        Actual capacity depends on chosen panels. Deduct area for vents, fans, AC units, and obstructions.
      </p>
    </section>
  );
}

// ── Setup Summary Section (shared across all modes) ──────────────────────────
type SetupDef = typeof SETUPS[number];

function SetupSummarySection({
  setup, state, location, vehicleSelection, avgSunHours, savedSetupName, installationZones, color,
}: {
  setup: SetupDef;
  state: SetupState;
  location: LocationResult | null;
  vehicleSelection: VehicleSelection | null;
  avgSunHours: number | null;
  savedSetupName: string | null;
  installationZones?: InstallationZone[];
  color: string;
}) {
  const selectedChargingLabels = state.selectedCharging
    .map((id) => setup.chargingOptions.find((c) => c.id === id)?.label)
    .filter(Boolean);
  const selectedMountLabel = setup.mountTypes.find((m) => m.id === state.selectedMount)?.label || state.selectedMount;
  const selectedSeasonData = setup.seasons.filter((s) => state.selectedSeasons.includes(s.id));

  return (
    <>
      {/* Key specs row */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        {[
          { label: "System Voltage", value: state.voltage, icon: "ri-flashlight-line" },
          { label: "Avg Sun Hours", value: avgSunHours ? `${avgSunHours} hrs/day` : "Not set", icon: "ri-sun-line" },
          { label: "Autonomy Target", value: `${state.autonomyDays} ${state.autonomyDays === 1 ? "day" : "days"} (location)`, icon: "ri-battery-charge-line" },
          { label: "Location", value: location?.name || "Not set", icon: "ri-map-pin-line" },
        ].map((item) => (
          <div key={item.label} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <div className="flex items-center gap-1.5 mb-1">
              <i className={`${item.icon} text-xs text-gray-400`} />
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{item.label}</p>
            </div>
            <p className="text-sm font-bold text-gray-900 leading-tight">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="space-y-4">
          {vehicleSelection && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
                <i className={`${setup.icon} text-xs`} />
                Vehicle / Platform
              </h2>
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                <p className="text-sm font-bold text-gray-900">
                  {vehicleSelection.year} {vehicleSelection.make} {vehicleSelection.model}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">{setup.label}</p>
              </div>
            </section>
          )}

          <section>
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
              <i className="ri-plug-2-line text-xs" />
              Charging Sources
            </h2>
            <div className="space-y-1.5">
              {selectedChargingLabels.length > 0 ? selectedChargingLabels.map((label, i) => (
                <div key={i} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-400 flex-shrink-0" />
                  <p className="text-sm text-gray-800">{label}</p>
                </div>
              )) : <p className="text-sm text-gray-400 italic">None selected</p>}
            </div>
          </section>

          <section>
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
              <i className="ri-calendar-line text-xs" />
              Usage Seasons
            </h2>
            {selectedSeasonData.length > 0 ? (
              <div className="space-y-1.5">
                {selectedSeasonData.map((s) => (
                  <div key={s.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
                    <div className="flex items-center gap-2">
                      <i className={`${s.icon} text-xs text-gray-500`} />
                      <p className="text-sm text-gray-800">{s.season}</p>
                    </div>
                    <p className="text-xs font-semibold text-gray-600">{s.sunHoursBase} hrs/day</p>
                  </div>
                ))}
                {avgSunHours !== null && (
                  <div className="flex items-center justify-between bg-[var(--color-warning)]/8 rounded-lg px-3 py-2 border border-[var(--color-warning)]/15">
                    <p className="text-xs font-semibold text-[var(--color-warning)]">Average (with location)</p>
                    <p className="text-sm font-bold text-[var(--color-warning)]">{avgSunHours} hrs/day</p>
                  </div>
                )}
              </div>
            ) : <p className="text-sm text-gray-400 italic">No seasons selected</p>}
          </section>

          {state.alternator?.hasAlternator && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
                <i className="ri-refresh-line text-xs" />
                Alternator / Engine
              </h2>
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 space-y-1">
                <div className="flex justify-between">
                  <span className="text-xs text-gray-500">Output</span>
                  <span className="text-xs font-semibold text-gray-800">{state.alternator.alternatorAmps}A</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-gray-500">Type</span>
                  <span className="text-xs font-semibold text-gray-800 capitalize">{state.alternator.alternatorType === "b2b" ? "DC-DC / B2B" : state.alternator.alternatorType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-gray-500">Engine</span>
                  <span className="text-xs font-semibold text-gray-800 capitalize">{state.alternator.engineType}</span>
                </div>
              </div>
            </section>
          )}
        </div>

        <div className="space-y-4">
          <section>
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
              <i className="ri-sun-line text-xs" />
              Panel Installation
            </h2>
            {installationZones && installationZones.length > 0 ? (
              <div className="space-y-1.5">
                {installationZones.map((zone, idx) => {
                  const area = zone.widthM * zone.lengthM;
                  const watts = zoneMaxWatts(zone);
                  const displayName = zone.name === "Custom Zone" && zone.customName ? zone.customName : zone.name;
                  return (
                    <div key={zone.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-gray-400 w-4">{idx + 1}</span>
                        <div>
                          <p className="text-xs font-semibold text-gray-800">{displayName}</p>
                          <p className="text-[10px] text-gray-400">{area.toFixed(2)} m² · {zone.tilt}° · {shadeLabel(zone.shadeRisk)} shade</p>
                        </div>
                      </div>
                      {watts > 0 && (
                        <span className="text-xs font-bold" style={{ color }}>~{watts}W</span>
                      )}
                    </div>
                  );
                })}
                <div className="flex items-center justify-between bg-gray-100 rounded-lg px-3 py-1.5 border border-gray-200">
                  <span className="text-[10px] font-semibold text-gray-500">Total capacity</span>
                  <span className="text-xs font-bold" style={{ color }}>
                    ~{installationZones.reduce((s, z) => s + zoneMaxWatts(z), 0)}W
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Mount Type</span>
                  <span className="text-xs font-semibold text-gray-800">{selectedMountLabel}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Tilt Angle</span>
                  <span className="text-xs font-semibold text-gray-800">{state.tilt}°</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Orientation</span>
                  <span className="text-xs font-semibold text-gray-800">{directionLabel(state.roofDirection)} ({state.roofDirection}°)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Shade Risk</span>
                  <span className="text-xs font-semibold text-gray-800">{shadeLabel(state.shadeRisk)}</span>
                </div>
              </div>
            )}
          </section>

          <section>
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
              <i className="ri-battery-charge-line text-xs" />
              Battery Guidance
            </h2>
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">Typical Capacity</span>
                <span className="text-xs font-semibold text-gray-800">{setup.typicalCapacity}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">Chemistry</span>
                <span className="text-xs font-semibold text-gray-800 text-right max-w-[180px] leading-tight">{setup.batteryChemistry.split(" ").slice(0, 3).join(" ")}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">Autonomy Target</span>
                <span className="text-xs font-semibold text-gray-800">{state.autonomyDays} {state.autonomyDays === 1 ? "day" : "days"} <span className="text-gray-400 font-normal">(from location profile)</span></span>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
              <i className="ri-shield-check-line text-xs" />
              Key Considerations
            </h2>
            <div className="space-y-1">
              {setup.keyConsiderations.slice(0, 4).map((c: string, i: number) => (
                <div key={i} className="flex items-start gap-2">
                  <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="ri-checkbox-circle-fill text-xs text-gray-400" />
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">{c}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Full zones table — only when zones exist */}
      {installationZones && installationZones.length > 0 && (
        <InstallationZonesSection zones={installationZones} color={color} />
      )}
    </>
  );
}

// ── Loads Section (used in setup+loads and full report) ──────────────────────
function LoadsSection({
  loads, voltNum, avgSunHours, autonomyDays, color, acVoltage,
}: {
  loads: SetupLoads;
  voltNum: number;
  avgSunHours: number | null;
  autonomyDays: number;
  color: string;
  acVoltage: string;
}) {
  const dcLoads = loads.dcLoads;
  const acLoads = loads.acLoads;
  const dcWh = calcWh(dcLoads);
  const acWh = calcWh(acLoads);
  const totalWh = dcWh + acWh;
  const dcPeak = calcPeak(dcLoads);
  const acPeak = calcPeak(acLoads);
  const peakWatts = dcPeak + acPeak;
  const enabledDc = dcLoads.filter((l) => l.enabled).length;
  const enabledAc = acLoads.filter((l) => l.enabled).length;

  const panelWatts = avgSunHours && avgSunHours > 0
    ? Math.ceil((totalWh / avgSunHours / 0.8) / 50) * 50
    : null;
  const battAh = voltNum > 0 && totalWh > 0
    ? Math.ceil((totalWh * autonomyDays / 0.8 / voltNum) / 10) * 10
    : null;

  const dcGrouped = groupByCategory(dcLoads);
  const acGrouped = groupByCategory(acLoads);

  return (
    <>
      {/* Sizing Results */}
      <div className="mb-6 rounded-xl border-2 border-gray-900 overflow-hidden">
        <div className="bg-gray-900 px-4 py-2.5">
          <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-1.5">
            <i className="ri-bar-chart-line text-xs" />
            System Sizing Results
          </h2>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-4 gap-3 mb-4">
            <div className="text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">DC Daily</p>
              <p className="text-xl font-extrabold text-gray-900">{fmtWh(dcWh)}</p>
              <p className="text-[10px] text-gray-400">{enabledDc} loads</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">AC Daily</p>
              <p className="text-xl font-extrabold text-gray-900">{fmtWh(acWh)}</p>
              <p className="text-[10px] text-gray-400">{enabledAc} loads</p>
            </div>
            <div className="text-center border-l border-r border-gray-200">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Total Daily</p>
              <p className="text-xl font-extrabold" style={{ color }}>{fmtWh(totalWh)}</p>
              <p className="text-[10px] text-gray-400">per day</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Peak Draw</p>
              <p className="text-xl font-extrabold text-gray-900">{Math.round(peakWatts)}W</p>
              <p className="text-[10px] text-gray-400">all loads on</p>
            </div>
          </div>
          {(panelWatts || battAh) && (
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-gray-100">
              {panelWatts && (
                <div className="flex items-center gap-3 bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] rounded-xl p-3 border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                  <div className="w-9 h-9 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] flex-shrink-0">
                    <i className="ri-sun-line text-[var(--color-warning)] text-base" />
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-warning)]">Minimum Solar Array</p>
                    <p className="text-lg font-extrabold text-gray-900">{panelWatts}W</p>
                    <p className="text-[10px] text-gray-500">Based on {avgSunHours}h/day · 80% efficiency</p>
                  </div>
                </div>
              )}
              {battAh && (
                <div className="flex items-center gap-3 bg-[var(--color-success)]/8 rounded-xl p-3 border border-[var(--color-success)]/15">
                  <div className="w-9 h-9 flex items-center justify-center rounded-lg bg-[var(--color-success)]/10 flex-shrink-0">
                    <i className="ri-battery-charge-line text-[var(--color-success)] text-base" />
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-success)]">Minimum Battery Bank</p>
                    <p className="text-lg font-extrabold text-gray-900">{battAh}Ah @ {voltNum}V</p>
                    <p className="text-[10px] text-gray-500">{autonomyDays}-day autonomy · 80% DoD (LiFePO₄)</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* DC Loads Table */}
      {dcLoads.length > 0 && (
        <section className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
              <i className="ri-plug-line text-xs" />
              DC Loads — Direct Battery
            </h2>
            <span className="text-xs text-gray-400">{fmtWh(dcWh)} / day</span>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-100">
                <th className="text-left px-2 py-1.5 font-semibold text-gray-500 rounded-tl-lg">Load</th>
                <th className="text-center px-2 py-1.5 font-semibold text-gray-500">Watts</th>
                <th className="text-center px-2 py-1.5 font-semibold text-gray-500">Hrs/Day</th>
                <th className="text-center px-2 py-1.5 font-semibold text-gray-500">Qty</th>
                <th className="text-right px-2 py-1.5 font-semibold text-gray-500 rounded-tr-lg">Daily Wh</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(dcGrouped).map(([cat, items]) => (
                <>
                  <tr key={`cat-${cat}`}>
                    <td colSpan={5} className="px-2 py-1 bg-gray-50 text-[10px] font-bold uppercase tracking-wider text-gray-400 border-t border-gray-100">{cat}</td>
                  </tr>
                  {items.map((load) => {
                    const dailyWh = load.watts * load.hoursPerDay * load.qty;
                    return (
                      <tr key={load.id} className={`border-b border-gray-50 ${!load.enabled ? "opacity-40" : ""}`}>
                        <td className="px-2 py-1.5 text-gray-800 font-medium">
                          {!load.enabled && <span className="text-[9px] text-gray-400 mr-1">[off]</span>}
                          {load.label}
                        </td>
                        <td className="px-2 py-1.5 text-center text-gray-600">{load.watts}W</td>
                        <td className="px-2 py-1.5 text-center text-gray-600">{fmtHours(load.hoursPerDay)}</td>
                        <td className="px-2 py-1.5 text-center text-gray-600">×{load.qty}</td>
                        <td className="px-2 py-1.5 text-right font-semibold text-gray-800">{Math.round(dailyWh)}Wh</td>
                      </tr>
                    );
                  })}
                </>
              ))}
              <tr className="bg-gray-900 text-white">
                <td colSpan={4} className="px-2 py-2 font-bold text-xs rounded-bl-lg">DC Total ({enabledDc} active loads)</td>
                <td className="px-2 py-2 text-right font-bold text-xs rounded-br-lg">{fmtWh(dcWh)}</td>
              </tr>
            </tbody>
          </table>
        </section>
      )}

      {/* AC Loads Table */}
      {acLoads.length > 0 && (
        <section className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
              <i className="ri-flashlight-line text-xs" />
              AC Loads — Via Inverter ({acVoltage})
            </h2>
            <span className="text-xs text-gray-400">{fmtWh(acWh)} / day</span>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-100">
                <th className="text-left px-2 py-1.5 font-semibold text-gray-500 rounded-tl-lg">Load</th>
                <th className="text-center px-2 py-1.5 font-semibold text-gray-500">Watts</th>
                <th className="text-center px-2 py-1.5 font-semibold text-gray-500">Peak W</th>
                <th className="text-center px-2 py-1.5 font-semibold text-gray-500">Hrs/Day</th>
                <th className="text-center px-2 py-1.5 font-semibold text-gray-500">Qty</th>
                <th className="text-right px-2 py-1.5 font-semibold text-gray-500 rounded-tr-lg">Daily Wh</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(acGrouped).map(([cat, items]) => (
                <>
                  <tr key={`cat-${cat}`}>
                    <td colSpan={6} className="px-2 py-1 bg-gray-50 text-[10px] font-bold uppercase tracking-wider text-gray-400 border-t border-gray-100">{cat}</td>
                  </tr>
                  {items.map((load) => {
                    const dailyWh = load.watts * load.hoursPerDay * load.qty;
                    return (
                      <tr key={load.id} className={`border-b border-gray-50 ${!load.enabled ? "opacity-40" : ""}`}>
                        <td className="px-2 py-1.5 text-gray-800 font-medium">
                          {!load.enabled && <span className="text-[9px] text-gray-400 mr-1">[off]</span>}
                          {load.label}
                        </td>
                        <td className="px-2 py-1.5 text-center text-gray-600">{load.watts}W</td>
                        <td className="px-2 py-1.5 text-center text-gray-500">{load.peakWatts ? `${load.peakWatts}W` : "—"}</td>
                        <td className="px-2 py-1.5 text-center text-gray-600">{fmtHours(load.hoursPerDay)}</td>
                        <td className="px-2 py-1.5 text-center text-gray-600">×{load.qty}</td>
                        <td className="px-2 py-1.5 text-right font-semibold text-gray-800">{Math.round(dailyWh)}Wh</td>
                      </tr>
                    );
                  })}
                </>
              ))}
              <tr className="bg-gray-900 text-white">
                <td colSpan={5} className="px-2 py-2 font-bold text-xs rounded-bl-lg">AC Total ({enabledAc} active loads)</td>
                <td className="px-2 py-2 text-right font-bold text-xs rounded-br-lg">{fmtWh(acWh)}</td>
              </tr>
            </tbody>
          </table>
          <p className="text-[10px] text-gray-400 mt-1.5">* Add ~10% to AC totals for inverter conversion losses when sizing battery bank.</p>
        </section>
      )}
    </>
  );
}

// ── Main Print View ──────────────────────────────────────────────────────────
export default function SetupPrintView({
  setupId,
  state,
  location,
  vehicleSelection,
  avgSunHours,
  savedSetupName,
  savedSetups,
  loads,
  printMode = "setup-only",
  installationZones,
  onClose,
}: Props) {
  const setup = SETUPS.find((s) => s.id === setupId);

  useEffect(() => {
    if (!setup) return;
    const timer = setTimeout(() => { window.print(); onClose(); }, 400);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!setup) return null;

  const printDate = new Date().toLocaleDateString("en-AU", {
    day: "numeric", month: "long", year: "numeric",
  });

  const voltNum = parseInt(state.voltage, 10);
  const autonomyDays = state.autonomyDays;
  const US_CA = new Set(["US", "USA", "CA", "CAN"]);
  const acVoltage = location?.country && US_CA.has(location.country.toUpperCase()) ? "120V" : "240V";
  const color = setup.color;

  const modeLabels: Record<PrintMode, string> = {
    "setup-only": "Setup Configuration",
    "setup-loads": "Setup + Load Report",
    "full-report": "Full System Report",
  };

  const showLoads = (printMode === "setup-loads" || printMode === "full-report") && loads;

  return (
    <div className="fixed inset-0 z-[500] bg-white overflow-auto" id="setup-print-view">
      {/* Screen-only close bar */}
      <div className="print:hidden sticky top-0 z-10 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--color-warning)]/10">
            <i className="ri-printer-line text-[var(--color-warning)] text-sm" />
          </div>
          <span className="text-sm font-semibold text-gray-700">
            {modeLabels[printMode]} — Print Preview
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--color-warning)]/10 text-[var(--color-warning)] font-semibold">
            {printMode === "setup-only" ? "Setup Only" : printMode === "setup-loads" ? "Setup + Loads" : "Full System Report"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--color-warning)] text-white hover:bg-[var(--color-warning)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-printer-line" />
            Print / Save PDF
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-close-line" />
            Close
          </button>
        </div>
      </div>

      {/* Print content */}
      <div className="max-w-[860px] mx-auto px-8 py-8 print:px-5 print:py-4 print:max-w-none">

        {/* Header */}
        <div className="flex items-start justify-between mb-6 pb-5 border-b-2 border-gray-900">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-widest text-gray-400">Off-Grid Advisor</span>
              <span className="text-gray-300">·</span>
              <span className="text-xs text-gray-400">{modeLabels[printMode]}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-gray-900 leading-tight">
              {savedSetupName ? savedSetupName : `${setup.label} Setup`}
            </h1>
            {savedSetupName && (
              <p className="text-sm text-gray-500 mt-0.5">{setup.label}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400">Generated</p>
            <p className="text-sm font-semibold text-gray-700">{printDate}</p>
            <p className="text-[10px] text-gray-400 mt-0.5 capitalize">{printMode.replace("-", " ")}</p>
          </div>
        </div>

        {/* Setup summary — always shown */}
        <SetupSummarySection
          setup={setup as SetupDef}
          state={state}
          location={location}
          vehicleSelection={vehicleSelection}
          avgSunHours={avgSunHours}
          savedSetupName={savedSetupName}
          installationZones={installationZones}
          color={color}
        />

        {/* Loads section — shown for setup+loads and full report */}
        {showLoads && (
          <>
            <div className="border-t-2 border-gray-900 pt-6 mb-6">
              <h2 className="text-base font-extrabold text-gray-900 mb-1">Load Analysis</h2>
              <p className="text-xs text-gray-400">Your configured DC and AC loads with daily energy totals and system sizing recommendations.</p>
            </div>
            <LoadsSection
              loads={loads}
              voltNum={voltNum}
              avgSunHours={avgSunHours}
              autonomyDays={autonomyDays}
              color={color}
              acVoltage={acVoltage}
            />
          </>
        )}

        {/* Full report — component sizing guidance */}
        {printMode === "full-report" && loads && (
          <>
            <div className="border-t-2 border-gray-900 pt-6 mb-6">
              <h2 className="text-base font-extrabold text-gray-900 mb-1">Component Sizing Guidance</h2>
              <p className="text-xs text-gray-400">Recommended component specifications based on your setup and loads.</p>
            </div>
            <ComponentGuidanceSection
              setup={setup as SetupDef}
              state={state}
              loads={loads}
              avgSunHours={avgSunHours}
              voltNum={voltNum}
              autonomyDays={autonomyDays}
              color={color}
            />
          </>
        )}

        {/* Footer */}
        <div className="border-t border-gray-200 pt-4 flex items-center justify-between">
          <p className="text-[10px] text-gray-400">Off-Grid Advisor · {modeLabels[printMode]} · {printDate}</p>
          <p className="text-[10px] text-gray-400">For planning purposes only. Consult a qualified electrician before installation.</p>
        </div>
      </div>

      <style>{`
        @media print {
          body > *:not(#setup-print-view) { display: none !important; }
          #setup-print-view { display: block !important; position: static !important; overflow: visible !important; }
          @page { margin: 10mm 12mm; size: A4; }
          #setup-print-view .space-y-4 > * + * { margin-top: 0.5rem !important; }
          #setup-print-view section { margin-bottom: 0.75rem !important; }
          #setup-print-view table { font-size: 9px !important; }
          #setup-print-view td, #setup-print-view th { padding: 2px 5px !important; }
        }
      `}</style>
    </div>
  );
}

// ── Component Guidance Section (full report only) ────────────────────────────
function ComponentGuidanceSection({
  setup, state, loads, avgSunHours, voltNum, autonomyDays, color,
}: {
  setup: SetupDef;
  state: SetupState;
  loads: SetupLoads;
  avgSunHours: number | null;
  voltNum: number;
  autonomyDays: number;
  color: string;
}) {
  const dcWh = calcWh(loads.dcLoads);
  const acWh = calcWh(loads.acLoads);
  const totalWh = dcWh + acWh;
  const acPeak = calcPeak(loads.acLoads);
  const dcPeak = calcPeak(loads.dcLoads);

  const panelWatts = avgSunHours && avgSunHours > 0
    ? Math.ceil((totalWh / avgSunHours / 0.8) / 50) * 50
    : null;
  const battAh = voltNum > 0 && totalWh > 0
    ? Math.ceil((totalWh * autonomyDays / 0.8 / voltNum) / 10) * 10
    : null;
  const battKwh = battAh ? Math.round((battAh * voltNum) / 100) / 10 : null;

  const mpptAmps = panelWatts ? Math.ceil((panelWatts / voltNum) * 1.25 / 5) * 5 : null;
  const inverterWatts = acPeak > 0 ? Math.ceil((acPeak * 1.25) / 100) * 100 : null;
  const peakDcAmps = voltNum > 0 ? Math.ceil(dcPeak / voltNum) : null;

  const components = [
    panelWatts && {
      icon: "ri-sun-line",
      title: "Solar Array",
      value: `${panelWatts}W minimum`,
      detail: `Based on ${totalWh >= 1000 ? `${(totalWh / 1000).toFixed(1)}kWh` : `${Math.round(totalWh)}Wh`}/day at ${avgSunHours}h/day · 80% system efficiency`,
      color: "#f59e0b",
    },
    battAh && {
      icon: "ri-battery-charge-line",
      title: "Battery Bank",
      value: `${battAh}Ah @ ${voltNum}V (${battKwh}kWh)`,
      detail: `${autonomyDays}-day autonomy · 80% DoD · LiFePO₄ recommended for ${setup.id === "van" || setup.id === "rv" || setup.id === "marine" ? "weight savings" : "cycle life"}`,
      color: "#22c55e",
    },
    mpptAmps && {
      icon: "ri-settings-3-line",
      title: "MPPT Charge Controller",
      value: `${mpptAmps}A minimum`,
      detail: `${panelWatts}W array ÷ ${voltNum}V × 1.25 safety factor · MPPT strongly preferred over PWM`,
      color: "#38bdf8",
    },
    inverterWatts && {
      icon: "ri-flashlight-line",
      title: "Inverter / Inverter-Charger",
      value: `${inverterWatts}W continuous`,
      detail: `AC peak load ${Math.round(acPeak)}W × 1.25 headroom · Size for surge, not just continuous`,
      color: "#a78bfa",
    },
    peakDcAmps && {
      icon: "ri-plug-2-line",
      title: "Main DC Cable (battery)",
      value: `${peakDcAmps}A rated`,
      detail: `Peak DC draw ${Math.round(dcPeak)}W ÷ ${voltNum}V · Use tinned copper, size for peak not average`,
      color: "#f97316",
    },
  ].filter(Boolean) as { icon: string; title: string; value: string; detail: string; color: string }[];

  if (components.length === 0) {
    return (
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 mb-6">
        <p className="text-sm text-gray-400 italic">Add loads to generate component sizing recommendations.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 mb-6">
      {components.map((comp) => (
        <div key={comp.title} className="flex items-start gap-4 bg-gray-50 rounded-xl p-4 border border-gray-100">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${comp.color}15` }}>
            <i className={`${comp.icon} text-base`} style={{ color: comp.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">{comp.title}</p>
              <p className="text-sm font-extrabold text-gray-900 whitespace-nowrap">{comp.value}</p>
            </div>
            <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{comp.detail}</p>
          </div>
        </div>
      ))}
      <div className="bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl p-3 mt-1">
        <p className="text-[10px] text-[var(--color-warning)] leading-relaxed">
          <strong>Important:</strong> These are minimum sizing recommendations based on your load data. Always add 20–25% headroom for future loads, cable losses, and temperature derating. Consult a qualified electrician before installation.
        </p>
      </div>
    </div>
  );
}
