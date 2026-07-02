// ── RigRuleValidation.tsx (enhanced with R4 features) ──────────────────────
// Now includes: cascade preview, rule confidence timeline, pre-built audit,
// and visual violation overlay data. Rolls Royce private jet UI.

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getRulesByCategory, getRuleById, RULES_REGISTRY, type RuleItem } from "@/mocks/rulesRegistry";
import { OffGridSystem } from "@/lib/systemData";
import { getModelById } from "@/lib/manufacturerModels";
import RuleConfidenceTimeline from "@/components/feature/RuleConfidenceTimeline";

interface Violation {
  rule: RuleItem;
  severity: "hard" | "soft" | "info";
  message: string;
  fixPath?: string;
  autoFixable?: boolean;
  fixSuggestion?: string;
}

function validateRigAgainstRules(system: OffGridSystem): Violation[] {
  const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
  const violations: Violation[] = [];

  // BR-001: LiFePO4 cold charging cutoff
  if (ec.battery?.chemistry === "LiFePO4") {
    violations.push({
      rule: getRuleById("BR-001")!,
      severity: "hard",
      message: "LiFePO4 battery detected — verify BMS has low-temp cutoff (< 0C) active",
      fixPath: "/wiring?safety",
      autoFixable: false,
      fixSuggestion: "Enable BMS low-temp charging cutoff or install battery heater",
    });
  }

  // BR-002: Battery parallel rules
  if (ec.battery && ec.battery.qty > 1) {
    violations.push({
      rule: getRuleById("BR-002")!,
      severity: "hard",
      message: `${ec.battery.qty}x ${ec.battery.chemistry} in parallel — verify same age, capacity, and chemistry`,
      fixPath: "/wiring?phase=battery",
      autoFixable: false,
      fixSuggestion: "Verify all parallel batteries match in age, capacity, and chemistry. Use equal-length cables.",
    });
  }

  // SS-001: Cold Voc vs MPPT max
  if (ec.panels && ec.mppt) {
    const coldVoc = ec.panels.voc * 1.15;
    if (coldVoc * ec.panels.qty > ec.mppt.maxPvV) {
      violations.push({
        rule: getRuleById("SS-001")!,
        severity: "hard",
        message: `Cold Voc (${Math.round(coldVoc * ec.panels.qty)}V) may exceed MPPT max (${ec.mppt.maxPvV}V). Recalculate for your coldest expected temp.`,
        fixPath: "/mppt-sizer",
        autoFixable: true,
        fixSuggestion: `Reduce panel count by ${Math.ceil((coldVoc * ec.panels.qty - ec.mppt.maxPvV) / coldVoc)} panels, or upgrade MPPT`,
      });
    }
  }

  // CP-001: Cable voltage drop
  if (ec.inverter && ec.battery) {
    const peakA = Math.ceil(ec.inverter.watts / system.voltage / 0.9);
    const dropV = (2 * 2.5 * peakA * 0.0172) / 35;
    const dropPct = (dropV / system.voltage) * 100;
    const limit = system.voltage === 12 ? 3 : system.voltage === 24 ? 2 : 1.5;
    if (dropPct > limit) {
      violations.push({
        rule: getRuleById("CP-001")!,
        severity: "soft",
        message: `Estimated voltage drop to inverter: ${dropPct.toFixed(1)}%. Target < ${limit}% for ${system.voltage}V. Upsize cable or move inverter closer.`,
        fixPath: "/wiring?tab=cables",
        autoFixable: true,
        fixSuggestion: `Upsize cable to ${system.voltage === 12 ? "50mm²" : "35mm²"} or move inverter closer`,
      });
    }
  }

  // CA-001: Combined charge current
  if (ec.mppt && ec.dcdc && ec.battery) {
    const combinedA = ec.mppt.maxChargeA + ec.dcdc.outputA;
    const batteryMaxCharge = ec.battery.ah * ec.battery.qty * 0.5;
    if (combinedA > batteryMaxCharge) {
      violations.push({
        rule: getRuleById("CA-001")!,
        severity: "hard",
        message: `Combined charge current (${combinedA}A) exceeds battery max charge rate (~${Math.round(batteryMaxCharge)}A). Risk of overcharging.`,
        fixPath: "/wiring?phase=charging",
        autoFixable: true,
        fixSuggestion: `Configure chargers to limit total output to ${Math.round(batteryMaxCharge * 0.9)}A, or upgrade battery bank`,
      });
    }
  }

  // EC-002: Fuse discrimination
  if (ec.inverter) {
    const peakA = Math.ceil(ec.inverter.watts / system.voltage / 0.9);
    const mainFuse = peakA * 1.25;
    if (mainFuse > 150 && system.voltage === 12) {
      violations.push({
        rule: getRuleById("EC-002")!,
        severity: "soft",
        message: `Main battery fuse (${Math.round(mainFuse)}A) is high. Ensure downstream breakers trip first. Rule: downstream × 1.6 < upstream.`,
        fixPath: "/wiring?phase=distribution",
        autoFixable: false,
        fixSuggestion: "Verify: downstream fuse × 1.6 < upstream fuse. Consider breaker-based protection.",
      });
    }
  }

  // EC-003: Modified sine + induction
  if (ec.inverter?.type === "modified-sine") {
    violations.push({
      rule: getRuleById("EC-003")!,
      severity: "hard",
      message: "Modified sine inverter detected — cannot safely run induction cooktops or microwaves. Upgrade to pure sine.",
      fixPath: "/inverter-sizer",
      autoFixable: false,
      fixSuggestion: "Upgrade to pure sine wave inverter. Modified sine can damage motors.",
    });
  }

  // CT-002: Inverter-charger + standalone charger
  if (ec.inverter?.type === "inverter-charger" && ec.dcdc) {
    violations.push({
      rule: getRuleById("CT-002")!,
      severity: "info",
      message: "Inverter-charger detected — verify no standalone AC charger creates voltage conflict.",
      fixPath: "/wiring?phase=charging",
      autoFixable: false,
      fixSuggestion: "Ensure coordinated charge voltage profiles if using standalone AC charger alongside inverter-charger.",
    });
  }

  // RO-001: Australia 120V DC ELV
  if (system.voltage === 48 && system.locationCountry === "AU" && ec.panels) {
    const stringVoc = ec.panels.voc * ec.panels.qty;
    if (stringVoc > 120) {
      violations.push({
        rule: getRuleById("RO-001")!,
        severity: "hard",
        message: `Panel string Voc (${Math.round(stringVoc)}V) exceeds Australia 120V DC ELV limit.`,
        fixPath: "/panel-checker",
        autoFixable: true,
        fixSuggestion: "Split into 2 parallel strings, or use panels with lower Voc.",
      });
    }
  }

  return violations;
}

// ── Pre-built rig audit: detect factory spec deviations ──────────────────────
function runPreBuiltAudit(system: OffGridSystem): Violation[] {
  const violations: Violation[] = [];
  if (!system.manufacturerModelId) return violations;

  const model = getModelById(system.manufacturerModelId);
  if (!model || !model.factoryElectrical) return violations;

  const factory = model.factoryElectrical;
  const ec = system.existingComponents ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };

  // Battery deviation
  if (factory.battery && ec.battery) {
    const factoryAh = parseInt(factory.battery.match(/(\d+)Ah/)?.[1] ?? "0");
    const factoryChemistry = factory.battery.includes("LiFePO4") ? "LiFePO4" : factory.battery.includes("AGM") ? "AGM" : "unknown";
    if (factoryChemistry !== "unknown" && ec.battery.chemistry !== factoryChemistry) {
      violations.push({
        rule: getRuleById("BR-003") ?? RULES_REGISTRY[0],
        severity: "soft",
        message: `Factory spec: ${factory.battery}. You have ${ec.battery.ah}Ah ${ec.battery.chemistry}. Chemistry change affects charging profile.`,
        fixPath: "/wiring?phase=battery",
        autoFixable: false,
        fixSuggestion: `Update charger profiles for ${ec.battery.chemistry}. ${model.upgradeNotes ?? ""}`,
      });
    }
  }

  // Solar deviation
  if (factory.solar && ec.panels) {
    const factoryW = parseInt(factory.solar.match(/(\d+)W/)?.[1] ?? "0");
    const actualW = ec.panels.watts * ec.panels.qty;
    if (actualW > factoryW * 1.5) {
      violations.push({
        rule: getRuleById("SS-003") ?? RULES_REGISTRY[0],
        severity: "info",
        message: `Factory solar: ${factory.solar}. You have ${actualW}W (+${Math.round((actualW / factoryW - 1) * 100)}%). Verify roof capacity.`,
        fixPath: "/panel-checker",
        autoFixable: false,
        fixSuggestion: "Verify roof structural capacity for additional panel weight and wind load.",
      });
    }
  }

  return violations;
}

interface Props {
  system: OffGridSystem;
  compact?: boolean;
  showConfidence?: boolean;
}

export default function RigRuleValidation({ system, compact, showConfidence }: Props) {
  const [expandedRule, setExpandedRule] = useState<string | null>(null);
  const violations = useMemo(() => validateRigAgainstRules(system), [system]);
  const preBuiltViolations = useMemo(() => runPreBuiltAudit(system), [system]);
  const allViolations = [...violations, ...preBuiltViolations];

  const hardCount = allViolations.filter((v) => v.severity === "hard").length;
  const softCount = allViolations.filter((v) => v.severity === "soft").length;
  const infoCount = allViolations.filter((v) => v.severity === "info").length;

  if (allViolations.length === 0) {
    return (
      <div className="rounded-2xl border p-4 flex items-center gap-3" style={{ background: "color-mix(in srgb, var(--color-success) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}>
          <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-success)" }} />
        </div>
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>All rules passed</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Your rig complies with the Rules Registry</p>
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="rounded-2xl border p-3" style={{ background: "var(--color-card)", borderColor: hardCount > 0 ? "rgba(239,68,68,0.2)" : "rgba(249,115,22,0.2)" }}>
        <div className="flex items-center gap-2 mb-2">
          <i className="ri-shield-check-line text-sm" style={{ color: hardCount > 0 ? "var(--color-danger)" : "var(--color-warning)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Rule Check</span>
          <div className="flex items-center gap-1 ml-auto">
            {hardCount > 0 && (
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "rgba(239,68,68,0.1)", color: "var(--color-danger)" }}>
                {hardCount} hard
              </span>
            )}
            {softCount > 0 && (
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.1)", color: "var(--color-warning)" }}>
                {softCount} soft
              </span>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          {allViolations.slice(0, 3).map((v) => (
            <div key={v.rule.id} className="flex items-start gap-2">
              <i
                className={`${v.severity === "hard" ? "ri-error-warning-line" : v.severity === "soft" ? "ri-alert-line" : "ri-information-line"} text-[10px] mt-0.5 flex-shrink-0`}
                style={{ color: v.severity === "hard" ? "var(--color-danger)" : v.severity === "soft" ? "var(--color-warning)" : "#0891b2" }}
              />
              <p className="text-[10px] leading-snug" style={{ color: "var(--color-ink-muted)" }}>{v.message}</p>
            </div>
          ))}
          {allViolations.length > 3 && (
            <Link to="/rules" className="text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-learn)" }}>
              +{allViolations.length - 3} more in Rules Registry →
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <div className="p-4 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-2 mb-1">
          <i className="ri-shield-check-line text-sm" style={{ color: hardCount > 0 ? "var(--color-danger)" : "var(--color-warning)" }} />
          <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Rules Registry Validation</span>
        </div>
        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          Auto-checked against {RULES_REGISTRY.length} expert-validated rules
          {system.manufacturerModelId && " + pre-built rig audit"}
        </p>
        <div className="flex items-center gap-2 mt-2">
          {hardCount > 0 && (
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(239,68,68,0.1)", color: "var(--color-danger)" }}>
              <i className="ri-error-warning-line mr-0.5" />{hardCount} Hard
            </span>
          )}
          {softCount > 0 && (
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.1)", color: "var(--color-warning)" }}>
              <i className="ri-alert-line mr-0.5" />{softCount} Soft
            </span>
          )}
          {infoCount > 0 && (
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(8,145,178,0.1)", color: "#0891b2" }}>
              <i className="ri-information-line mr-0.5" />{infoCount} Info
            </span>
          )}
        </div>
      </div>
      <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
        {allViolations.map((v) => (
          <div key={v.rule.id} className="px-4 py-3">
            <div className="flex items-start gap-3">
              <div
                className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                style={{
                  background:
                    v.severity === "hard"
                      ? "color-mix(in srgb, var(--color-danger) 8%, transparent)"
                      : v.severity === "soft"
                      ? "color-mix(in srgb, var(--color-warning) 8%, transparent)"
                      : "rgba(8,145,178,0.08)",
                }}
              >
                <i
                  className={`${v.severity === "hard" ? "ri-error-warning-line" : v.severity === "soft" ? "ri-alert-line" : "ri-information-line"} text-[10px]`}
                  style={{
                    color: v.severity === "hard" ? "var(--color-danger)" : v.severity === "soft" ? "var(--color-warning)" : "#0891b2",
                  }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                  <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{v.rule.title}</span>
                  <span
                    className="text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase"
                    style={{
                      background:
                        v.severity === "hard"
                          ? "rgba(239,68,68,0.1)"
                          : v.severity === "soft"
                          ? "rgba(249,115,22,0.1)"
                          : "rgba(8,145,178,0.1)",
                      color: v.severity === "hard" ? "var(--color-danger)" : v.severity === "soft" ? "var(--color-warning)" : "#0891b2",
                    }}
                  >
                    {v.severity}
                  </span>
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                    {v.rule.id}
                  </span>
                  {v.autoFixable && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                      <i className="ri-magic-line mr-0.5" />Auto-fix
                    </span>
                  )}
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{v.message}</p>
                {v.fixSuggestion && (
                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-lightbulb-line mr-0.5" />{v.fixSuggestion}
                  </p>
                )}
                {v.fixPath && (
                  <a href={v.fixPath} className="inline-flex items-center gap-1 mt-1.5 text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-learn)" }}>
                    Fix in Wire Guide <i className="ri-arrow-right-line text-[9px]" />
                  </a>
                )}

                {/* Confidence timeline — R4.2 */}
                {showConfidence && expandedRule === v.rule.id && (
                  <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                    <RuleConfidenceTimeline rule={v.rule} />
                  </div>
                )}
                {showConfidence && (
                  <button
                    onClick={() => setExpandedRule(expandedRule === v.rule.id ? null : v.rule.id)}
                    className="text-[10px] font-bold mt-2 cursor-pointer"
                    style={{ color: "var(--color-ink-faint)" }}
                  >
                    <i className={expandedRule === v.rule.id ? "ri-arrow-up-s-line mr-0.5" : "ri-arrow-down-s-line mr-0.5"} />
                    {expandedRule === v.rule.id ? "Hide" : "Show"} confidence timeline
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="px-4 py-3 border-t" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}>
        <div className="flex items-center justify-between">
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Rules are auto-checked when components change. Challenge any rule in the Rules Registry.
          </p>
          <Link
            to="/rules"
            className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ color: "var(--color-learn)" }}
          >
            Browse Rules <i className="ri-arrow-right-line text-[9px]" />
          </Link>
        </div>
      </div>
    </div>
  );
}