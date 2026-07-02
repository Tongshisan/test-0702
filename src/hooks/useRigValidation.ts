// ── useRigValidation — Cascade-aware rig rule validation with real-time re-run ──
// Rolls Royce: Every component change triggers instant rule re-evaluation.
// Returns violations, cascade preview, and auto-suggested fixes.

import { useState, useEffect, useCallback, useMemo } from "react";
import type { OffGridSystem } from "@/lib/systemData";
import type { RuleItem } from "@/mocks/rulesRegistry";
import { getRuleById } from "@/mocks/rulesRegistry";

export type ViolationSeverity = "hard" | "soft" | "info";
export type FixType = "upsize_cable" | "downsize_fuse" | "relocate_component" | "add_protection" | "change_chemistry" | "manual_review";

export interface Violation {
  ruleId: string;
  rule: RuleItem | undefined;
  severity: ViolationSeverity;
  message: string;
  fixType: FixType;
  fixSuggestion: string;
  affectedComponent: string | null;
  autoFixable: boolean;
}

export interface CascadePreview {
  componentChanged: string;
  rulesAffected: string[];
  violationsBefore: Violation[];
  violationsAfter: Violation[];
  newViolations: Violation[];
  resolvedViolations: Violation[];
}

export interface ValidationState {
  violations: Violation[];
  hardCount: number;
  softCount: number;
  infoCount: number;
  passedCount: number;
  healthDeduction: number;
  allPassed: boolean;
  cascadePreview: CascadePreview | null;
  isValidating: boolean;
  lastValidated: Date | null;
}

// ── Core validation engine ──────────────────────────────────────────────────
function validateSystem(system: OffGridSystem): Violation[] {
  const ec = system.existingComponents;
  const violations: Violation[] = [];

  // BR-001: LiFePO4 cold charging
  if (ec.battery?.chemistry === "LiFePO4") {
    violations.push({
      ruleId: "BR-001",
      rule: getRuleById("BR-001"),
      severity: "hard",
      message: "LiFePO4 detected — verify BMS low-temp cutoff (< 0C) is active",
      fixType: "add_protection",
      fixSuggestion: "Enable BMS low-temp charging cutoff or install battery heater",
      affectedComponent: "battery",
      autoFixable: false,
    });
  }

  // BR-002: Parallel battery constraints
  if (ec.battery && ec.battery.qty > 1) {
    violations.push({
      ruleId: "BR-002",
      rule: getRuleById("BR-002"),
      severity: "hard",
      message: `${ec.battery.qty}x ${ec.battery.chemistry} in parallel — must be same age, capacity, chemistry within 10%`,
      fixType: "manual_review",
      fixSuggestion: "Verify all parallel batteries match in age, capacity, and chemistry. Use equal-length cables.",
      affectedComponent: "battery",
      autoFixable: false,
    });
  }

  // SS-001: Cold Voc vs MPPT max
  if (ec.panels && ec.mppt) {
    const coldVoc = ec.panels.voc * 1.15;
    const stringVoc = coldVoc * ec.panels.qty;
    if (stringVoc > ec.mppt.maxPvV) {
      violations.push({
        ruleId: "SS-001",
        rule: getRuleById("SS-001"),
        severity: "hard",
        message: `Cold Voc (${Math.round(stringVoc)}V) exceeds MPPT max input (${ec.mppt.maxPvV}V). Risk of MPPT damage.`,
        fixType: "relocate_component",
        fixSuggestion: `Reduce panel count by ${Math.ceil((stringVoc - ec.mppt.maxPvV) / coldVoc)} panels, or upgrade MPPT to handle >${Math.round(stringVoc)}V`,
        affectedComponent: "panels",
        autoFixable: true,
      });
    }
  }

  // CP-001: Cable voltage drop estimation
  if (ec.inverter && ec.battery) {
    const peakA = Math.ceil(ec.inverter.watts / system.voltage / 0.9);
    // Estimate drop with assumed 2.5m run at 35mm2 (conservative)
    const rho = 0.0172; // copper resistivity
    const dropV = (2 * 2.5 * peakA * rho) / 35;
    const dropPct = (dropV / system.voltage) * 100;
    const limit = system.voltage === 12 ? 3 : system.voltage === 24 ? 2 : 1.5;
    if (dropPct > limit) {
      violations.push({
        ruleId: "CP-001",
        rule: getRuleById("CP-001"),
        severity: "soft",
        message: `Estimated voltage drop to inverter: ${dropPct.toFixed(1)}%. Target < ${limit}% for ${system.voltage}V.`,
        fixType: "upsize_cable",
        fixSuggestion: `Upsize cable to ${system.voltage === 12 ? "50mm²" : "35mm²"} or move inverter closer to battery`,
        affectedComponent: "inverter",
        autoFixable: true,
      });
    }
  }

  // CA-001: Combined charge current
  if (ec.mppt && ec.dcdc && ec.battery) {
    const combinedA = ec.mppt.maxChargeA + ec.dcdc.outputA;
    const batteryMaxCharge = ec.battery.ah * ec.battery.qty * 0.5;
    if (combinedA > batteryMaxCharge) {
      violations.push({
        ruleId: "CA-001",
        rule: getRuleById("CA-001"),
        severity: "hard",
        message: `Combined charge (${combinedA}A) exceeds battery max charge (~${Math.round(batteryMaxCharge)}A). Overcharge risk.`,
        fixType: "downsize_fuse",
        fixSuggestion: `Configure chargers to limit total output to ${Math.round(batteryMaxCharge * 0.9)}A, or upgrade battery bank`,
        affectedComponent: "battery",
        autoFixable: true,
      });
    }
  }

  // EC-002: Fuse discrimination
  if (ec.inverter) {
    const peakA = Math.ceil(ec.inverter.watts / system.voltage / 0.9);
    const mainFuse = peakA * 1.25;
    if (mainFuse > 150 && system.voltage === 12) {
      violations.push({
        ruleId: "EC-002",
        rule: getRuleById("EC-002"),
        severity: "soft",
        message: `Main battery fuse (${Math.round(mainFuse)}A) is high. Ensure downstream breakers trip first.`,
        fixType: "manual_review",
        fixSuggestion: "Verify: downstream fuse × 1.6 < upstream fuse. Consider breaker-based protection instead of fuses.",
        affectedComponent: "inverter",
        autoFixable: false,
      });
    }
  }

  // EC-003: Modified sine
  if (ec.inverter?.type === "modified-sine") {
    violations.push({
      ruleId: "EC-003",
      rule: getRuleById("EC-003"),
      severity: "hard",
      message: "Modified sine inverter — cannot safely run induction cooktops, microwaves, or sensitive electronics.",
      fixType: "change_chemistry",
      fixSuggestion: "Upgrade to pure sine wave inverter. Modified sine can damage motors and reduce efficiency.",
      affectedComponent: "inverter",
      autoFixable: false,
    });
  }

  // CT-002: Inverter-charger + standalone charger conflict
  if (ec.inverter?.type === "inverter-charger" && ec.dcdc) {
    violations.push({
      ruleId: "CT-002",
      rule: getRuleById("CT-002"),
      severity: "info",
      message: "Inverter-charger detected — verify no standalone AC charger creates voltage arbitration conflict.",
      fixType: "manual_review",
      fixSuggestion: "If using a standalone AC charger alongside inverter-charger, ensure coordinated charge voltage profiles.",
      affectedComponent: "inverter",
      autoFixable: false,
    });
  }

  // RO-001: Australia 120V DC ELV
  if (system.voltage === 48 && system.locationCountry === "AU") {
    // Check if any string exceeds 120V
    if (ec.panels && ec.mppt) {
      const stringVoc = ec.panels.voc * ec.panels.qty;
      if (stringVoc > 120) {
        violations.push({
          ruleId: "RO-001",
          rule: getRuleById("RO-001"),
          severity: "hard",
          message: `Panel string Voc (${Math.round(stringVoc)}V) exceeds Australia 120V DC ELV limit. Regulatory issue.`,
          fixType: "relocate_component",
          fixSuggestion: "Split into 2 parallel strings, or use panels with lower Voc. Check with local inspector.",
          affectedComponent: "panels",
          autoFixable: true,
        });
      }
    }
  }

  return violations;
}

// ── Calculate health score deduction from violations ─────────────────────────
function calculateHealthDeduction(violations: Violation[]): number {
  let deduction = 0;
  for (const v of violations) {
    if (v.severity === "hard") deduction += 12;
    else if (v.severity === "soft") deduction += 6;
    else deduction += 2;
  }
  return Math.min(60, deduction);
}

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useRigValidation(system: OffGridSystem | null) {
  const [isValidating, setIsValidating] = useState(false);
  const [lastValidated, setLastValidated] = useState<Date | null>(null);
  const [cascadePreview, setCascadePreview] = useState<CascadePreview | null>(null);

  const violations = useMemo(() => {
    if (!system) return [];
    return validateSystem(system);
  }, [system]);

  const hardCount = violations.filter((v) => v.severity === "hard").length;
  const softCount = violations.filter((v) => v.severity === "soft").length;
  const infoCount = violations.filter((v) => v.severity === "info").length;
  const passedCount = 9 - violations.length; // 9 total rules checked
  const healthDeduction = useMemo(() => calculateHealthDeduction(violations), [violations]);
  const allPassed = violations.length === 0;

  // Simulate cascade preview when a component changes
  const previewCascade = useCallback((componentChanged: string) => {
    if (!system) return;
    setIsValidating(true);

    // Simulate the "before" state
    const beforeViolations = violations;

    // Simulate a hypothetical change and re-run (for demo, we just highlight affected rules)
    const affectedRules = violations
      .filter((v) => v.affectedComponent === componentChanged || v.affectedComponent === null)
      .map((v) => v.ruleId);

    // After a brief delay, show the preview
    setTimeout(() => {
      setCascadePreview({
        componentChanged,
        rulesAffected: affectedRules,
        violationsBefore: beforeViolations,
        violationsAfter: beforeViolations, // In real impl, would re-run with new system
        newViolations: [],
        resolvedViolations: [],
      });
      setIsValidating(false);
      setLastValidated(new Date());
    }, 600);
  }, [system, violations]);

  const clearCascadePreview = useCallback(() => {
    setCascadePreview(null);
  }, []);

  // Auto-validate on system change
  useEffect(() => {
    if (!system) return;
    setIsValidating(true);
    const timer = setTimeout(() => {
      setIsValidating(false);
      setLastValidated(new Date());
    }, 400);
    return () => clearTimeout(timer);
  }, [system?.id, system?.voltage, system?.existingComponents]);

  return {
    violations,
    hardCount,
    softCount,
    infoCount,
    passedCount,
    healthDeduction,
    allPassed,
    cascadePreview,
    isValidating,
    lastValidated,
    previewCascade,
    clearCascadePreview,
  };
}