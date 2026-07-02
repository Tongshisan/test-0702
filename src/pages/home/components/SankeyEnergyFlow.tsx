import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import ELK from "elkjs/lib/elk.bundled";
import type { UnifiedPowerModel } from "@/lib/powerModel";
import type { RigBriefingState } from "@/hooks/useRigBriefing";
import type { LiveReading } from "@/hooks/useLiveMonitoring";

interface Props {
  briefing: RigBriefingState;
  liveReading: LiveReading | null;
  powerModel: UnifiedPowerModel;
}

/* ── Color palette ───────────────────────────────────────────── */
const flowColors: Record<string, string> = {
  solar: "var(--color-warning)",
  alternator: "var(--color-cool)",
  shore: "var(--color-learn)",
  dcLoads: "var(--color-learn)",
  inverter: "var(--color-accent)",
  acLoads: "var(--color-secondary)",
  battery: "var(--color-success)",
  batteryDrain: "var(--color-danger)",
  batteryIdle: "var(--color-warning)",
};

function getStatusColor(soc: number): { color: string; ring: string } {
  if (soc >= 70) return { color: "var(--color-success)", ring: "oklch(var(--success-500))" };
  if (soc >= 40) return { color: "var(--color-warning)", ring: "oklch(var(--warning-500))" };
  return { color: "var(--color-danger)", ring: "oklch(var(--danger-500))" };
}

/* ── Edge flow ribbon (variable width) ───────────────────────── */
function FlowRibbon({
  d,
  color,
  width,
  active,
  animated,
}: {
  d: string;
  color: string;
  width: number;
  active: boolean;
  animated?: boolean;
}) {
  const w = active ? Math.max(2.5, width) : 1.5;
  const c = active ? color : "color-mix(in srgb, var(--color-ink) 8%, transparent)";
  return (
    <g>
      <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" opacity={active ? 0.75 : 0.25} />
      {active && animated && (
        <path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={Math.max(1.5, w * 0.45)}
          strokeLinecap="round"
          className="sankey-pulse"
          opacity={0.5}
        />
      )}
    </g>
  );
}

/* ── Toggle chip ─────────────────────────────────────────────── */
function ToggleChip({
  icon, label, active, color, onClick,
}: {
  icon: string; label: string; active: boolean; color: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
      style={{
        background: active ? `color-mix(in srgb, ${color} 10%, var(--color-card))` : "transparent",
        border: active ? `1.5px solid ${color}` : "1.5px solid var(--color-border-light)",
        color: active ? color : "var(--color-ink-faint)",
      }}
    >
      <div className="w-3.5 h-3.5 flex items-center justify-center rounded-full" style={{ background: active ? color : "var(--color-surface-muted)" }}>
        {active && <div className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--color-card)" }} />}
      </div>
      <i className={`${icon} text-[10px]`} />
      {label}
    </button>
  );
}

/* ── Helper: cubic bezier between two points ─────────────────── */
function curvePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1) * 0.5;
  return `M ${x1},${y1} C ${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
}

/* ── Node position type ──────────────────────────────────────── */
interface NodePos { id: string; x: number; y: number; w: number; h: number }

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function SankeyEnergyFlow({ briefing, liveReading: _lr, powerModel }: Props) {
  const { rig } = briefing;
  const isPreview = !rig;

  const pm = powerModel;
  const batterySoc = pm.battery.socPercent ?? 50;
  const batteryNetW = pm.battery.netChargeW;
  const batteryColor = getStatusColor(batterySoc);

  const solarW = pm.inputs.solar.totalW;
  const altW = pm.inputs.alternator.watts;
  const shoreW = pm.inputs.shore.watts;
  const dcLoadW = pm.outputs.dcLoads.watts;
  const acLoadW = pm.outputs.acLoads.watts;
  const invOut = pm.outputs.inverterCharger;
  const hasInv = invOut.hasInverterCharger;

  const solarActive = pm.inputs.solar.arrays.length > 0 && solarW > 0;
  const altActive = pm.inputs.alternator.isActive;
  const shoreActive = pm.inputs.shore.isActive;
  const dcActive = dcLoadW > 0;
  const acActive = acLoadW > 0;

  const totalIn = solarW + altW + shoreW;
  const totalOut = dcLoadW + acLoadW;

  // What-If simulation with real impact on diagram
  const [simulated, setSimulated] = useState({ alt: false, shore: false, generator: false });
  const simAltW = simulated.alt ? 600 : altW;
  const simShoreW = simulated.shore ? 800 : shoreW;
  const simGenW = simulated.generator ? 1200 : 0;
  const simTotalIn = solarW + simAltW + simShoreW + simGenW;
  const simNet = simTotalIn - totalOut;
  const simState = simNet > 10 ? "charging" : simNet < -10 ? "discharging" : "balanced";
  const simColor = simState === "charging" ? flowColors.battery : simState === "discharging" ? flowColors.batteryDrain : flowColors.batteryIdle;

  const handleSimulate = useCallback((patch: Partial<typeof simulated>) => {
    setSimulated((prev) => ({ ...prev, ...patch }));
  }, []);

  // Compute edge widths from wattage values
  const allFlows = [solarW, simAltW, simShoreW, simGenW, dcLoadW, acLoadW].filter((w) => w > 0);
  const maxFlow = Math.max(...allFlows, 100);
  const edgeW = (w: number) => Math.max(1.5, Math.min(14, (w / maxFlow) * 14));

  // ── ELK layout ───────────────────────────────────────────────
  const [layoutReady, setLayoutReady] = useState(false);
  const [nodes, setNodes] = useState<NodePos[]>([]);
  const elkRef = useRef<ELK | null>(null);

  useEffect(() => {
    let cancelled = false;
    const runLayout = async () => {
      if (!elkRef.current) elkRef.current = new ELK();
      const elk = elkRef.current;

      const graph = {
        id: "root",
        layoutOptions: {
          "elk.algorithm": "layered",
          "elk.direction": "RIGHT",
          "elk.layered.spacing.nodeNodeBetweenLayers": "80",
          "elk.spacing.nodeNode": "40",
          "elk.padding": "[top=16,left=16,bottom=16,right=16]",
        },
        children: [
          // Layer 0: Sources
          { id: "solar", width: 80, height: 64 },
          { id: "alternator", width: 80, height: 64 },
          { id: "shore", width: 80, height: 64 },
          // Layer 1: Battery (center)
          { id: "battery", width: 88, height: 88 },
          // Layer 2: Loads
          { id: "dcLoads", width: 80, height: 64 },
          { id: "acLoads", width: 80, height: 64 },
          { id: "inverter", width: 60, height: 60 },
        ],
        edges: [
          { id: "e_solar_bat", sources: ["solar"], targets: ["battery"] },
          { id: "e_alt_bat", sources: ["alternator"], targets: ["battery"] },
          { id: "e_shore_bat", sources: ["shore"], targets: ["battery"] },
          { id: "e_bat_dc", sources: ["battery"], targets: ["dcLoads"] },
          { id: "e_bat_inv", sources: ["battery"], targets: ["inverter"] },
          { id: "e_inv_ac", sources: ["inverter"], targets: ["acLoads"] },
        ],
      };

      try {
        const layout = await elk.layout(graph);
        const positions: NodePos[] = (layout.children ?? []).map((n) => ({
          id: n.id,
          x: (n.x ?? 0) + (n.width ?? 0) / 2,
          y: (n.y ?? 0) + (n.height ?? 0) / 2,
          w: n.width ?? 80,
          h: n.height ?? 64,
        }));
        if (!cancelled) {
          setNodes(positions);
          setLayoutReady(true);
        }
      } catch {
        if (!cancelled) setLayoutReady(true); // fallback
      }
    };
    runLayout();
    return () => { cancelled = true; };
  }, [hasInv]);

  const getNode = (id: string) => nodes.find((n) => n.id === id);
  const batNode = getNode("battery");
  const solarNode = getNode("solar");
  const altNode = getNode("alternator");
  const shoreNode = getNode("shore");
  const dcNode = getNode("dcLoads");
  const acNode = getNode("acLoads");
  const invNode = getNode("inverter");

  // Edge paths
  const edgePaths = useMemo(() => {
    if (!batNode || !layoutReady) return {};
    const paths: Record<string, string> = {};
    if (solarNode) paths.solar = curvePath(solarNode.x, solarNode.y, batNode.x - 44, batNode.y - 20);
    if (altNode) paths.alternator = curvePath(altNode.x, altNode.y, batNode.x - 44, batNode.y);
    if (shoreNode) paths.shore = curvePath(shoreNode.x, shoreNode.y, batNode.x - 44, batNode.y + 20);
    if (dcNode) paths.dc = curvePath(batNode.x + 44, batNode.y - 12, dcNode.x, dcNode.y);
    if (invNode && acNode) {
      paths.batteryToInv = curvePath(batNode.x + 44, batNode.y + 12, invNode.x, invNode.y);
      paths.invToAc = curvePath(invNode.x + 30, invNode.y, acNode.x, acNode.y);
    } else if (acNode) {
      paths.ac = curvePath(batNode.x + 44, batNode.y + 12, acNode.x, acNode.y);
    }
    return paths;
  }, [batNode, solarNode, altNode, shoreNode, dcNode, acNode, invNode, layoutReady, hasInv]);

  const svgW = 600;
  const svgH = 280;

  return (
    <div className="mb-5">
      <style>{`
        @keyframes sankeyPulse {
          0% { stroke-dashoffset: 0; opacity: 0.4; }
          50% { opacity: 0.75; }
          100% { stroke-dashoffset: -24; opacity: 0.4; }
        }
        .sankey-pulse {
          stroke-dasharray: 5 18;
          animation: sankeyPulse 1.6s linear infinite;
        }
      `}</style>

      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
        {/* Header */}
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "var(--color-border-light)" }}>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
              <i className="ri-share-circle-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Energy Flow</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {pm.status.label}
                {pm.dataSource === "live_monitoring" && (
                  <span className="ml-1.5 inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                    <span className="w-1 h-1 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />Live
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pm.battery.isCharging && (
              <div className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                <i className="ri-arrow-up-line text-[9px]" />Sources active
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-4">
          {isPreview ? (
            <div className="flex items-center justify-center py-10">
              <div className="text-center">
                <i className="ri-share-circle-line text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-xs font-bold" style={{ color: "var(--color-ink-faint)" }}>System preview</p>
                <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>Build your rig to see the energy flow</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-4">
              {/* ═══ ELK-LAYOUT DIAGRAM ═══ */}
              <div className="flex-1 min-w-0">
                <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full" style={{ maxHeight: svgH }} preserveAspectRatio="xMidYMid meet">
                  {/* Flow ribbons */}
                  {layoutReady && batNode && (
                    <>
                      {solarNode && (
                        <FlowRibbon d={edgePaths.solar ?? ""} color={flowColors.solar} width={edgeW(solarW)} active={solarActive} animated />
                      )}
                      {altNode && (
                        <FlowRibbon d={edgePaths.alternator ?? ""} color={flowColors.alternator} width={edgeW(simAltW)} active={altActive || simulated.alt} animated={altActive || simulated.alt} />
                      )}
                      {shoreNode && (
                        <FlowRibbon d={edgePaths.shore ?? ""} color={flowColors.shore} width={edgeW(simShoreW)} active={shoreActive || simulated.shore} animated={shoreActive || simulated.shore} />
                      )}
                      {dcNode && (
                        <FlowRibbon d={edgePaths.dc ?? ""} color={flowColors.dcLoads} width={edgeW(dcLoadW)} active={dcActive} animated />
                      )}
                      {invNode && acNode && (
                        <>
                          <FlowRibbon d={edgePaths.batteryToInv ?? ""} color={flowColors.inverter} width={edgeW(acLoadW)} active={acActive} animated />
                          <FlowRibbon d={edgePaths.invToAc ?? ""} color={flowColors.acLoads} width={edgeW(acLoadW)} active={acActive} animated />
                        </>
                      )}
                      {!invNode && acNode && (
                        <FlowRibbon d={edgePaths.ac ?? ""} color={flowColors.acLoads} width={edgeW(acLoadW)} active={acActive} animated />
                      )}
                    </>
                  )}

                  {/* Nodes rendered on SVG */}
                  {layoutReady && nodes.map((n) => {
                    if (n.id === "battery") {
                      return (
                        <g key={n.id}>
                          <circle cx={n.x} cy={n.y} r={40} fill="color-mix(in srgb, var(--color-success) 5%, var(--color-card))" stroke={batteryColor.ring} strokeWidth={2.5} />
                          <circle cx={n.x} cy={n.y} r={36} fill="none" stroke={batteryColor.ring} strokeWidth={4.5} strokeDasharray={`${2 * Math.PI * 36 * (batterySoc / 100)} ${2 * Math.PI * 36 * (1 - batterySoc / 100)}`} strokeLinecap="round" opacity={0.7} transform={`rotate(-90 ${n.x} ${n.y})`} />
                          <text x={n.x} y={n.y - 2} textAnchor="middle" fill="var(--color-ink)" fontSize={20} fontWeight="900">{batterySoc}%</text>
                          <text x={n.x} y={n.y + 18} textAnchor="middle" fill={batteryColor.color} fontSize={9} fontWeight="800">{batterySoc >= 70 ? "Charged" : batterySoc >= 40 ? "OK" : "Low"}</text>
                          <text x={n.x} y={n.y + 32} textAnchor="middle" fill="var(--color-ink-muted)" fontSize={8} fontWeight="600">
                            {Math.round(batteryNetW)}W net
                          </text>
                        </g>
                      );
                    }
                    if (n.id === "inverter") {
                      return (
                        <g key={n.id}>
                          <circle cx={n.x} cy={n.y} r={18} fill="var(--color-card)" stroke="var(--color-accent)" strokeWidth={1.5} opacity={hasInv ? 1 : 0.3} />
                          <text x={n.x} y={n.y + 4} textAnchor="middle" fill={hasInv ? "var(--color-accent)" : "var(--color-ink-faint)"} fontSize={11} fontWeight="700">INV</text>
                        </g>
                      );
                    }
                    const nodeLabel = n.id === "solar" ? "Solar" : n.id === "alternator" ? "Alt" : n.id === "shore" ? "Shore" : n.id === "dcLoads" ? "DC" : "AC";
                    const nodeValue = n.id === "solar" ? `${Math.round(solarW)}W` : n.id === "alternator" ? `${Math.round(simAltW)}W` : n.id === "shore" ? `${Math.round(simShoreW)}W` : n.id === "dcLoads" ? `${Math.round(dcLoadW)}W` : `${Math.round(acLoadW)}W`;
                    const nodeActive = n.id === "solar" ? solarActive : n.id === "alternator" ? (altActive || simulated.alt) : n.id === "shore" ? (shoreActive || simulated.shore) : n.id === "dcLoads" ? dcActive : acActive;
                    const nodeColor = flowColors[n.id as keyof typeof flowColors] ?? "var(--color-warning)";
                    const dotColor = nodeColor;

                    return (
                      <g key={n.id}>
                        <rect x={n.x - 38} y={n.y - 26} width={76} height={52} rx={14} fill={nodeActive ? `color-mix(in srgb, ${dotColor} 8%, var(--color-card))` : "var(--color-card)"} stroke={nodeActive ? dotColor : "var(--color-border-light)"} strokeWidth={nodeActive ? 2 : 1.5} />
                        <circle cx={n.x} cy={n.y - 8} r={5} fill={nodeActive ? dotColor : "var(--color-ink-faint)"} />
                        <text x={n.x} y={n.y + 8} textAnchor="middle" fill={nodeActive ? "var(--color-ink)" : "var(--color-ink-faint)"} fontSize={11} fontWeight="800">{nodeValue}</text>
                        <text x={n.x} y={n.y + 22} textAnchor="middle" fill="var(--color-ink-muted)" fontSize={8} fontWeight="700">{nodeLabel}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* ═══ RIGHT CALLOUTS ═══ */}
              <div className="lg:w-48 shrink-0 flex flex-col gap-3 py-1 lg:border-l lg:pl-4" style={{ borderColor: "var(--color-border-light)" }}>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-full shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                    <i className="ri-download-line text-[10px]" style={{ color: flowColors.solar }} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Total Input</p>
                    <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>{Math.round(simTotalIn)}W</p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{solarActive ? `${Math.round((solarW / Math.max(simTotalIn, 1)) * 100)}% solar` : "No sources"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-full shrink-0" style={{ background: `color-mix(in srgb, ${simColor} 12%, transparent)` }}>
                    <i className="ri-scales-line text-[10px]" style={{ color: simColor }} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Net Balance</p>
                    <p className="text-xs font-extrabold" style={{ color: simColor }}>{simNet > 0 ? "+" : ""}{Math.round(simNet)}W</p>
                    <p className="text-[9px]" style={{ color: simColor }}>{simState === "charging" ? "Charging" : simState === "discharging" ? "Draining" : "Balanced"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-full shrink-0" style={{ background: `color-mix(in srgb, ${batteryColor.ring} 10%, transparent)` }}>
                    <i className="ri-battery-2-charge-line text-[10px]" style={{ color: batteryColor.ring }} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Battery remaining</p>
                    <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
                      {pm.battery.ahRemaining != null ? `${pm.battery.ahRemaining}Ah` : "—"}
                    </p>
                    <p className="text-[9px]" style={{ color: batteryColor.color }}>{pm.battery.isCharging ? "Charging" : pm.battery.isDischarging ? "Draining" : "Idle"}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── What-If Simulator ── */}
          {!isPreview && (
            <div className="mt-4 pt-3 border-t flex items-center gap-2 flex-wrap" style={{ borderColor: "var(--color-border-light)" }}>
              <span className="text-[10px] font-bold mr-1" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-settings-3-line text-[10px] mr-1" />Simulate:
              </span>
              <ToggleChip icon="ri-car-line" label="Alternator" active={simulated.alt} color={flowColors.alternator} onClick={() => handleSimulate({ alt: !simulated.alt })} />
              <ToggleChip icon="ri-plug-line" label="Shore" active={simulated.shore} color={flowColors.shore} onClick={() => handleSimulate({ shore: !simulated.shore })} />
              <ToggleChip icon="ri-gas-station-line" label="Generator" active={simulated.generator} color={flowColors.batteryDrain} onClick={() => handleSimulate({ generator: !simulated.generator })} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}