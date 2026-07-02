/**
 * RigPreviewHero — Visual summary of the rig at the top of the identity tab.
 * Dopamine hit: shows battery, solar, charging sources, and overall completion.
 */

import { OffGridSystem, SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import { P, CHARGING_SOURCE_META } from "./constants";
import { systemHasDcdc } from "@/lib/componentsBridge";

interface Props {
  system: OffGridSystem;
  completionTotal: number;
}

export default function RigPreviewHero({ system, completionTotal }: Props) {
  const meta = SYSTEM_TYPE_META[system.type];
  const ec = system.existingComponents ?? {};
  const displayName = getDisplayName(system);

  const sources = [
    {
      key: "solar" as const,
      active: !!ec.panels,
      detail: ec.panels ? `${ec.panels.watts * ec.panels.qty}W` : undefined,
    },
    {
      key: "alternator" as const,
      // DCDC charger in atomic inventory implies alternator is in use
      active: !!(system.alternator?.hasAlternator || systemHasDcdc(system)),
      detail: system.alternator?.hasAlternator
        ? `${system.alternator.alternatorAmps}A`
        : systemHasDcdc(system) ? "DC-DC" : undefined,
    },
    {
      key: "shore" as const,
      active: !!system.shorePower?.hasInlet,
      detail: system.shorePower?.hasInlet
        ? `${system.shorePower.inletAmps}A`
        : undefined,
    },
  ];

  const batteryAh = ec.battery ? ec.battery.ah * ec.battery.qty : 0;

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: P.bg, borderColor: P.border }}
    >
      <div
        className="h-1.5 w-full"
        style={{
          background: `linear-gradient(90deg, ${meta.color}60, ${meta.color})`,
        }}
      />
      <div className="p-4">
        <div className="flex items-start gap-4">
          <div
            className="w-14 h-14 flex items-center justify-center rounded-2xl flex-shrink-0"
            style={{ background: `${meta.color}15` }}
          >
            <i
              className={`${meta.icon} text-2xl`}
              style={{ color: meta.color }}
            />
          </div>

          <div className="flex-1 min-w-0">
            <h2
              className="text-base font-extrabold truncate"
              style={{ color: P.ink }}
            >
              {displayName}
            </h2>
            {system.vehicleMake && system.vehicleModel && (
              <p
                className="text-xs mt-0.5 truncate"
                style={{ color: P.inkFaint }}
              >
                {system.vehicleYear} {system.vehicleMake}{" "}
                {system.vehicleModel}
              </p>
            )}

            <div className="flex items-center gap-3 mt-3 flex-wrap">
              {batteryAh > 0 && (
                <div className="flex items-center gap-1.5">
                  <div
                    className="w-6 h-6 flex items-center justify-center rounded-lg"
                    style={{ background: `${P.ok}12` }}
                  >
                    <i
                      className="ri-battery-2-charge-line text-xs"
                      style={{ color: P.ok }}
                    />
                  </div>
                  <span className="text-xs font-bold" style={{ color: P.ink }}>
                    {batteryAh}Ah
                  </span>
                </div>
              )}
              {ec.panels && (
                <div className="flex items-center gap-1.5">
                  <div
                    className="w-6 h-6 flex items-center justify-center rounded-lg"
                    style={{ background: "rgba(245,158,11,0.12)" }}
                  >
                    <i
                      className="ri-sun-line text-xs"
                      style={{ color: "#f59e0b" }}
                    />
                  </div>
                  <span className="text-xs font-bold" style={{ color: P.ink }}>
                    {ec.panels.watts * ec.panels.qty}W
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1">
                {sources.map((s) => {
                  const m = CHARGING_SOURCE_META[s.key];
                  return (
                    <div
                      key={s.key}
                      className="w-5 h-5 flex items-center justify-center rounded-full"
                      style={{
                        background: s.active ? `${m.color}15` : P.surface,
                        border: `1.5px solid ${s.active ? m.color : P.border}`,
                      }}
                      title={`${s.key}${s.detail ? `: ${s.detail}` : ""}`}
                    >
                      <i
                        className={`${m.icon} text-[8px]`}
                        style={{ color: s.active ? m.color : P.inkFaint }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1 flex-shrink-0">
            <div className="relative w-12 h-12">
              <svg width="48" height="48" className="-rotate-90">
                <circle
                  cx="24"
                  cy="24"
                  r="18"
                  fill="none"
                  stroke={P.border}
                  strokeWidth="4"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="18"
                  fill="none"
                  stroke={meta.color}
                  strokeWidth="4"
                  strokeDasharray={2 * Math.PI * 18}
                  strokeDashoffset={
                    2 * Math.PI * 18 -
                    (completionTotal / 100) * 2 * Math.PI * 18
                  }
                  strokeLinecap="round"
                  style={{ transition: "stroke-dashoffset 0.8s ease" }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span
                  className="text-[10px] font-black"
                  style={{ color: meta.color }}
                >
                  {Math.round(completionTotal)}%
                </span>
              </div>
            </div>
            <span
              className="text-[9px] font-semibold"
              style={{ color: P.inkFaint }}
            >
              Complete
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}