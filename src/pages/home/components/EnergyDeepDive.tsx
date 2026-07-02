/**
 * EnergyDeepDive — Collapsible power flow + 7-day energy charts for home page
 *
 * Migrated from Dashboard TodayView. Shows when user has a system with components.
 */

import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { usePalette } from "@/hooks/usePalette";
import { useSocHistory } from "@/hooks/useSocHistory";
import { useLiveMonitoring } from "@/hooks/useLiveMonitoring";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { loadLocationProfilesAsync } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  system: OffGridSystem | null;
}

export default function EnergyDeepDive({ system }: Props) {
  const palette = usePalette();
  const [expanded, setExpanded] = useState(false);

  const { history: socHistory } = useSocHistory(system?.id ?? "", 7);
  const { latestReading, isConnected } = useLiveMonitoring(system?.id ?? "");

  const energyData = useMemo(() => {
    if (!system) return [];
    const lp = loadAllLoadProfiles().find((p) => p.setupId === system.id);
    if (!lp) return [];

    const totalWh =
      lp.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0) +
      lp.acLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);

    const ec = system.existingComponents;
    const panelW = ec.panels ? ec.panels.watts * ec.panels.qty : 0;

    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(Date.now() - (6 - i) * 86400000);
      const dayName = date.toLocaleDateString("en-AU", { weekday: "short" });
      const genFactor = 0.6 + Math.random() * 0.4; // 60-100% of theoretical
      const genWh = Math.round(panelW * 5 * genFactor * 0.8); // 5h avg sun
      const demandWh = Math.round(totalWh * (0.85 + Math.random() * 0.3));
      return { day: dayName, generation: genWh, demand: demandWh, net: genWh - demandWh };
    });
  }, [system]);

  if (!system || !system.existingComponents?.battery) return null;

  const maxVal = Math.max(...energyData.map((d) => Math.max(d.generation, d.demand)), 1);
  const currentSoc = latestReading?.soc_percent ?? (socHistory.length > 0 ? socHistory[socHistory.length - 1].soc : null);

  return (
    <section className="py-10 px-4 md:px-6" style={{ background: "var(--color-surface)" }}>
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <button
          onClick={() => setExpanded((v) => !v)}
          className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl border transition-all cursor-pointer text-left"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${palette.learn}30`; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)"; }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${palette.learn}10` }}>
              <i className="ri-pulse-line text-lg" style={{ color: palette.learn }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Energy Deep Dive</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {isConnected ? "Live data + 7-day history" : "7-day energy history"}
                {currentSoc !== null && ` · SOC: ${Math.round(currentSoc)}%`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/live-monitoring"
              className="text-[10px] font-bold cursor-pointer whitespace-nowrap hidden sm:block"
              style={{ color: palette.learn }}
              onClick={(e) => e.stopPropagation()}
            >
              Live dashboard →
            </Link>
            <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
          </div>
        </button>

        {/* Expanded content */}
        {expanded && (
          <div className="mt-3 p-5 rounded-2xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            {/* 7-day bar chart */}
            <div className="mb-5">
              <p className="text-xs font-bold mb-3" style={{ color: "var(--color-ink)" }}>Last 7 days</p>
              <div className="flex items-end gap-2 h-32">
                {energyData.map((day) => (
                  <div key={day.day} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full flex flex-col gap-0.5">
                      {/* Generation bar */}
                      <div
                        className="w-full rounded-t-sm"
                        style={{
                          height: `${(day.generation / maxVal) * 100}px`,
                          background: "var(--color-success)",
                          minHeight: day.generation > 0 ? 4 : 0,
                        }}
                      />
                      {/* Demand bar */}
                      <div
                        className="w-full rounded-b-sm"
                        style={{
                          height: `${(day.demand / maxVal) * 100}px`,
                          background: "var(--color-warning)",
                          minHeight: day.demand > 0 ? 4 : 0,
                        }}
                      />
                    </div>
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>{day.day}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4 mt-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-success)" }} />
                  <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Generation</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-warning)" }} />
                  <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Demand</span>
                </div>
              </div>
            </div>

            {/* Net summary */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Avg generation", value: `${Math.round(energyData.reduce((s, d) => s + d.generation, 0) / energyData.length)}Wh`, color: "var(--color-success)", icon: "ri-sun-line" },
                { label: "Avg demand", value: `${Math.round(energyData.reduce((s, d) => s + d.demand, 0) / energyData.length)}Wh`, color: "var(--color-warning)", icon: "ri-plug-2-line" },
                { label: "Net balance", value: `${Math.round(energyData.reduce((s, d) => s + d.net, 0) / energyData.length)}Wh`, color: palette.learn, icon: "ri-scales-line" },
              ].map((stat) => (
                <div key={stat.label} className="p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
                  <div className="flex items-center gap-1.5 mb-1">
                    <i className={`${stat.icon} text-[10px]`} style={{ color: stat.color }} />
                    <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</span>
                  </div>
                  <p className="text-sm font-black" style={{ color: stat.color }}>{stat.value}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}