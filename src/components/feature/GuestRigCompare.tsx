/**
 * GuestBuildCompare — Side-by-side build comparison for guests
 *
 * Lets guests compare two builds across key dimensions:
 * - Battery, solar, daily Wh, health score
 * - Load profiles (which loads each has)
 * - Components
 * - Location / sun hours
 */

import { useState, useMemo } from "react";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { getBuildsForRegion, type GuestBuild } from "@/mocks/guestBuilds";

interface GuestBuildCompareProps {
  initialBuildA?: GuestBuild;
  initialBuildB?: GuestBuild;
  onClose: () => void;
  onExploreBuild: (build: GuestBuild) => void;
}

function CompareRow({ label, a, b, highlight = false }: {
  label: string;
  a: React.ReactNode;
  b: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2.5 border-b" style={{ borderColor: "#f0ece4" }}>
      <div className="flex items-center">
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>{label}</span>
      </div>
      <div className={`text-xs font-semibold ${highlight ? "font-black" : ""}`} style={{ color: "var(--color-ink)" }}>{a}</div>
      <div className={`text-xs font-semibold ${highlight ? "font-black" : ""}`} style={{ color: "var(--color-ink)" }}>{b}</div>
    </div>
  );
}

function BuildSelector({
  builds,
  selected,
  onSelect,
  label,
}: {
  builds: GuestBuild[];
  selected: GuestBuild;
  onSelect: (build: GuestBuild) => void;
  label: string;
}) {
  const meta = SYSTEM_TYPE_META[selected.type];
  return (
    <div className="relative">
      <label className="text-[10px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "#a0a89e" }}>{label}</label>
      <div className="flex items-center gap-2 p-2 rounded-xl border cursor-pointer" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}15` }}>
          <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{selected.builderName}&apos;s {meta.label.split(" / ")[0]}</p>
          <p className="text-[9px] truncate" style={{ color: "#a0b0a4" }}>{selected.location.locationName}</p>
        </div>
        <i className="ri-arrow-down-s-line text-xs flex-shrink-0" style={{ color: "#a0b0a4" }} />
      </div>
      <select
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        value={selected.id}
        onChange={(e) => {
          const build = builds.find((b) => b.id === e.target.value);
          if (build) onSelect(build);
        }}
      >
        {builds.map((b) => (
          <option key={b.id} value={b.id}>
            {b.builderName} — {SYSTEM_TYPE_META[b.type].label.split(" / ")[0]} ({b.location.locationName})
          </option>
        ))}
      </select>
    </div>
  );
}

export default function GuestBuildCompare({
  initialBuildA,
  initialBuildB,
  onClose,
  onExploreBuild,
}: GuestBuildCompareProps) {
  const allBuilds = useMemo(() => {
    const regions = ["UK", "US", "EU", "AU", "ZA"];
    const builds: GuestBuild[] = [];
    for (const r of regions) {
      builds.push(...getBuildsForRegion(r));
    }
    return builds;
  }, []);

  const [buildA, setBuildA] = useState<GuestBuild>(initialBuildA ?? allBuilds[0]!);
  const [buildB, setBuildB] = useState<GuestBuild>(initialBuildB ?? allBuilds[1]!);

  const metaA = SYSTEM_TYPE_META[buildA.type];
  const metaB = SYSTEM_TYPE_META[buildB.type];

  const batteryA = buildA.components.battery ? buildA.components.battery.ah * buildA.components.battery.qty : 0;
  const batteryB = buildB.components.battery ? buildB.components.battery.ah * buildB.components.battery.qty : 0;
  const solarA = buildA.components.panels ? buildA.components.panels.watts * buildA.components.panels.qty : 0;
  const solarB = buildB.components.panels ? buildB.components.panels.watts * buildB.components.panels.qty : 0;

  const dcCountA = buildA.loads.dc.length;
  const dcCountB = buildB.loads.dc.length;
  const acCountA = buildA.loads.ac.length;
  const acCountB = buildB.loads.ac.length;

  return (
    <div className="min-h-screen pb-24" style={{ background: "#f8f6f1" }}>
      {/* Header */}
      <div className="sticky top-0 z-50 border-b px-4 py-3" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            style={{ color: "var(--color-ink-muted)" }}
          >
            <i className="ri-arrow-left-line" />
            Back
          </button>
          <h1 className="text-sm font-extrabold flex-1" style={{ color: "var(--color-ink)" }}>Compare Builds</h1>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Build selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <BuildSelector builds={allBuilds} selected={buildA} onSelect={setBuildA} label="Build A" />
          <BuildSelector builds={allBuilds} selected={buildB} onSelect={setBuildB} label="Build B" />
        </div>

        {/* Comparison table */}
        <div className="rounded-2xl border overflow-hidden mb-6" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
          {/* Header row */}
          <div className="grid grid-cols-3 gap-3 px-4 py-3 border-b" style={{ background: "#faf8f4", borderColor: "#f0ece4" }}>
            <div />
            <div className="text-center">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-1" style={{ background: `${metaA.color}15` }}>
                <i className={`${metaA.icon} text-lg`} style={{ color: metaA.color }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{buildA.builderName}</p>
              <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{metaA.label.split(" / ")[0]}</p>
            </div>
            <div className="text-center">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-1" style={{ background: `${metaB.color}15` }}>
                <i className={`${metaB.icon} text-lg`} style={{ color: metaB.color }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{buildB.builderName}</p>
              <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{metaB.label.split(" / ")[0]}</p>
            </div>
          </div>

          <div className="px-4">
            <CompareRow
              label="Health Score"
              a={<span style={{ color: buildA.healthColor }}>{buildA.healthScore}/100 ({buildA.healthGrade})</span>}
              b={<span style={{ color: buildB.healthColor }}>{buildB.healthScore}/100 ({buildB.healthGrade})</span>}
              highlight
            />
            <CompareRow
              label="Battery"
              a={`${batteryA}Ah ${buildA.components.battery?.chemistry.toUpperCase() ?? ""}`}
              b={`${batteryB}Ah ${buildB.components.battery?.chemistry.toUpperCase() ?? ""}`}
            />
            <CompareRow
              label="Solar"
              a={`${solarA}W`}
              b={`${solarB}W`}
            />
            <CompareRow
              label="Daily Use"
              a={`${(buildA.dailyWh / 1000).toFixed(1)}kWh`}
              b={`${(buildB.dailyWh / 1000).toFixed(1)}kWh`}
            />
            <CompareRow
              label="Location"
              a={buildA.location.locationName}
              b={buildB.location.locationName}
            />
            <CompareRow
              label="Sun Hours"
              a={`${buildA.location.avgSunHours}h/day`}
              b={`${buildB.location.avgSunHours}h/day`}
            />
            <CompareRow
              label="Autonomy"
              a={`${buildA.autonomyDays} days`}
              b={`${buildB.autonomyDays} days`}
            />
            <CompareRow
              label="Voltage"
              a={`${buildA.voltage}V`}
              b={`${buildB.voltage}V`}
            />
            <CompareRow
              label="DC Loads"
              a={`${dcCountA} loads`}
              b={`${dcCountB} loads`}
            />
            <CompareRow
              label="AC Loads"
              a={`${acCountA} loads`}
              b={`${acCountB} loads`}
            />
            <CompareRow
              label="Inverter"
              a={buildA.components.inverter ? `${buildA.components.inverter.watts}W ${buildA.components.inverter.type.replace("-", " ")}` : "None"}
              b={buildB.components.inverter ? `${buildB.components.inverter.watts}W ${buildB.components.inverter.type.replace("-", " ")}` : "None"}
            />
            <CompareRow
              label="MPPT"
              a={buildA.components.mppt ? `${buildA.components.mppt.maxChargeA}A` : "None"}
              b={buildB.components.mppt ? `${buildB.components.mppt.maxChargeA}A` : "None"}
            />
            <CompareRow
              label="DC-DC"
              a={buildA.components.dcdc ? `${buildA.components.dcdc.outputA}A` : "None"}
              b={buildB.components.dcdc ? `${buildB.components.dcdc.outputA}A` : "None"}
            />
          </div>
        </div>

        {/* Explore buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={() => onExploreBuild(buildA)}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: metaA.color }}
          >
            <i className="ri-compass-3-line" />
            Explore {buildA.builderName}&apos;s Build
          </button>
          <button
            onClick={() => onExploreBuild(buildB)}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: metaB.color }}
          >
            <i className="ri-compass-3-line" />
            Explore {buildB.builderName}&apos;s Build
          </button>
        </div>
      </div>
    </div>
  );
}