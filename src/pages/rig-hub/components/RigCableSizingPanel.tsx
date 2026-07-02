/**
 * RigCableSizingPanel — Cable & fuse sizing for your rig's components
 *
 * V3: Full surgical rework — inline editable table with per-run compliance tags,
 * chassis earth support, surge-aware inverter cable sizing, DC-DC input efficiency,
 * interactive topology selector with CSS diagrams, and region-aware defaults.
 */

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { inverterDcDrawA, getControllerCapabilities, getEffectiveNominalVoltage, batteryMaxDischargeA, batteryMaxChargeA, batteryBankMaxDischargeA, batteryBankMaxChargeA } from "@/lib/atomicComponents";
import {
  recommendCable,
  recommendFuse,
  recommendFuseType,
  getCableSizesForRegion,
  getFuseSizesForRegion,
  getRegionManifest,
  type InstallMethod,
} from "@/pages/cable-checker/cableData";
import { useRegion } from "@/hooks/useRegion";
import CableReferenceChart from "@/pages/rig-hub/components/CableReferenceChart";
import { saveCableRun, loadCableRunsForSystem, generateCableRunId, type CableRun, type CableRunStandard } from "@/lib/cableRunData";
import { runTopologyValidation, REGIONAL_FUSE_RULES, type RegionalStandard } from "@/lib/topologyValidation";

// ── Types ──────────────────────────────────────────────────────────────────

interface CableRunSuggestion {
  id: string;
  label: string;
  from: string;
  to: string;
  icon: string;
  color: string;
  amps: number;
  /** Surge current for cable sizing (separate from continuous fuse sizing) */
  surgeAmps?: number;
  voltage: number;
  description: string;
  category: "inverter" | "mppt" | "solar" | "dcdc" | "distribution";
  /** Whether chassis return is a valid topology for this run (e.g. alternator-to-DCDC input only) */
  allowChassisReturn?: boolean;
  /** Whether the Isc value was estimated (not from panel specs) */
  estimatedIsc?: boolean;
  /** Whether 2+ parallel strings need per-string fusing (mandatory at 3+, recommended at 2) */
  needsStringFusing?: boolean;
  /** Connection method for solar: Y-connectors or combiner box */
  connectionMethod?: "y_connectors" | "mc4_inline_fuse" | "combiner_box";
}

interface CalcResult {
  cableMm2: number;
  cableLabel: string;
  fuseSize: number;
  fuseType: string;
  voltDropV: number;
  voltDropPct: number;
  adequate: boolean;
  status: "ok" | "marginal" | "fail";
  nextSizeUp: number | null;
  parallelNote?: string;
  parallelCableLabel?: string;
  thresholdMeters?: number;
  /** Whether the panel Isc was estimated, not from actual specs */
  estimatedIsc?: boolean;
  /** Max round-trip length this cable can run at the target voltage drop % before upsizing is needed. Used as the default length. */
  maxLengthDefault: number;
  /** Practical alternative: what you'd get switching to free-air + one fuse step down. Only populated when current install is NOT free-air and the alternative yields a smaller cable. */
  practicalAlternative?: {
    cableLabel: string;
    cableMm2: number;
    fuseA: number;
    mm2Saved: number;
    note: string;
  };
}

// Per-run runtime state (inline editable)
interface RunState {
  roundTripMeters: number;
  installLocation: InstallMethod;
  showDetails: boolean;
  auditCableMm2: number | null;
  auditFuseSize: number | null;
  auditFuseType: string;
  chassisNegative: boolean;
  topology: string;
}

// ── Auto-derive cable runs from inventory ─────────────────────────────────

export function deriveCableRuns(
  ai: AtomicInventory,
  systemVoltage: number,
  dcLoadAmps?: number,
  batteryParallelMethod?: "busbar" | "daisy_chain",
  perArrayConnectionMethod?: Record<string, "y_connectors" | "mc4_inline_fuse" | "combiner_box">,
): CableRunSuggestion[] {
  const runs: CableRunSuggestion[] = [];
  let idx = 0;

  // Resolve battery chemistry nominal voltage (LiFePO4 -> 12.8V, AGM -> 12V, etc.)
  // All non-solar cable sizing uses this real voltage instead of the label voltage
  const batteryNominalV = getEffectiveNominalVoltage(ai.batteries, systemVoltage);

  // DC distribution amps — prefer actual measured loads from the rig's load planner
  const actualDcAmps = dcLoadAmps && dcLoadAmps > 0 ? dcLoadAmps : 30;

  for (const inv of ai.inverters) {
    const amps = inverterDcDrawA(inv, batteryNominalV);
    const surgeAmps = inv.surgeW ? Math.round((inv.surgeW / batteryNominalV) * 10) / 10 : undefined;
    runs.push({
      id: `run-inv-${idx++}`,
      label: `${inv.brand} ${inv.model}`,
      from: "Battery / Busbar",
      to: "Inverter",
      icon: "ri-flashlight-line",
      color: "var(--color-build)",
      amps: Math.round(amps * 10) / 10,
      surgeAmps,
      voltage: batteryNominalV,
      description: `${inv.continuousW}W continuous${inv.surgeW ? `, ${inv.surgeW}W surge` : ""}`,
      category: "inverter",
    });
  }

  if (ai.inverters.length > 0 || ai.chargeControllers.length > 0) {
    const isMeasured = dcLoadAmps && dcLoadAmps > 0;
    runs.push({
      id: `run-dist-${idx++}`,
      label: "DC Distribution",
      from: "Battery / Busbar",
      to: "DC Fuse Box",
      icon: "ri-git-branch-line",
      color: "var(--color-build)",
      amps: actualDcAmps,
      voltage: batteryNominalV,
      description: isMeasured
        ? `Lights, pumps, fridge, USB, fans — actual measured DC load: ${actualDcAmps}A`
        : "Lights, pumps, fridge, USB, fans — estimate or measure",
      category: "distribution",
    });
  }

  // ── Per-array solar wiring + paired controller output ──────────────
  // Sort arrays: fixed → portable → blanket, then interleave each panel
  // with its linked charge controller's battery output run so they appear
  // as pairs in the cable sizing list.
  const mountingPriority: Record<string, number> = {
    roof_fixed: 0,
    tilt: 0,
    portable: 1,
    ground: 1,
  };

  const isBlanketArr = (arr: AtomicInventory["solarArrays"][number]): boolean =>
    arr.mountType === "blanket-ground" || arr.mountType === "blanket-propped";

  const sortedArrays = [...ai.solarArrays].sort((a, b) => {
    const aBlanket = isBlanketArr(a) ? 2 : 0;
    const bBlanket = isBlanketArr(b) ? 2 : 0;
    if (aBlanket !== bBlanket) return aBlanket - bBlanket;
    const aPrio = mountingPriority[a.mounting] ?? 0;
    const bPrio = mountingPriority[b.mounting] ?? 0;
    return aPrio - bPrio;
  });

  // Track which controllers' battery output runs have already been added
  // so we don't duplicate them later
  const emittedCtrlOutIds = new Set<string>();

  for (const arr of sortedArrays) {
    const linkedCtrl = ai.chargeControllers.find((c) => c.sourceSolarArrayIds.includes(arr.id));
    const hasIscFromSpecs = arr.isc != null && arr.isc > 0;
    const panelIsc = hasIscFromSpecs
      ? arr.isc!
      : (arr.wattsPerPanel / ((arr.vmp ?? arr.voc ?? 18) * 1.0));
    const estimatedIsc = !hasIscFromSpecs;
    const totalIsc = panelIsc * (arr.parallelCount ?? 1);
    const panelVoltage = (arr.vmp ?? (arr.voc ?? 0) * 0.82) * (arr.seriesCount ?? 1);
    const totalWatts = arr.qty * arr.wattsPerPanel;
    const needsStringFusing = (arr.parallelCount ?? 1) >= 2;

    const ctrlLabel = linkedCtrl
      ? `${linkedCtrl.brand} ${linkedCtrl.model}`
      : "MPPT (add one first)";
    const ctrlColor = linkedCtrl ? "var(--color-build)" : "var(--color-danger)";

    // Per-string fuse sizing — use panel's actual max series fuse rating
    const minFuseA = Math.round(panelIsc * 1.56); // NEC 690.8 conductor ampacity
    const maxAllowedA = arr.maxSeriesFuseRating && arr.maxSeriesFuseRating > 0
      ? arr.maxSeriesFuseRating
      : null;
    const cannotFuse = needsStringFusing && maxAllowedA !== null && minFuseA > maxAllowedA;
    const actualFuseA = maxAllowedA !== null ? Math.min(minFuseA, maxAllowedA) : minFuseA;

    let fuseNote = "";
    if (cannotFuse) {
      fuseNote = ` — CANNOT fuse: 1.56 × ${panelIsc.toFixed(1)}A Isc = ${minFuseA}A exceeds panel max series fuse rating of ${maxAllowedA}A. Reduce parallel strings or choose different panels.`;
    } else if (needsStringFusing && maxAllowedA !== null) {
      const mandatory = (arr.parallelCount ?? 1) >= 3;
      fuseNote = ` — ${mandatory ? "Must" : "Should"} fuse each of ${arr.parallelCount} strings at ${actualFuseA}A (1.56 × ${panelIsc.toFixed(1)}A Isc, panel rated ${maxAllowedA}A max series fuse)${mandatory ? "" : " — recommended, not mandatory for 2 strings"}`;
    } else if (needsStringFusing) {
      const mandatory = (arr.parallelCount ?? 1) >= 3;
      fuseNote = ` — ${mandatory ? "Must" : "Should"} fuse each of ${arr.parallelCount} strings at ~${minFuseA}A (1.56 × ${panelIsc.toFixed(1)}A Isc, no series fuse rating in panel specs)${mandatory ? "" : " — recommended, not mandatory for 2 strings"}`;
    }

    const method = perArrayConnectionMethod?.[arr.id] ?? "y_connectors";
    const isCombiner = method === "combiner_box";
    const isMc4Fused = method === "mc4_inline_fuse";
    const fromLabel = isCombiner ? "Combiner box" : "Solar Panels";
    const topoLabel = arr.seriesCount > 1 || arr.parallelCount > 1
      ? `${arr.seriesCount > 1 ? `${arr.seriesCount}S` : ""}${arr.parallelCount > 1 ? `${arr.parallelCount}P` : ""}`
      : "single";

    // ── Panel run ──
    runs.push({
      id: `run-solar-arr-${idx++}`,
      label: arr.name || `${arr.brand} ${arr.model}`,
      from: fromLabel,
      to: `MPPT — ${ctrlLabel}`,
      icon: "ri-sun-line",
      color: ctrlColor,
      amps: Math.round(totalIsc * 10) / 10,
      voltage: panelVoltage || systemVoltage,
      description: `${arr.qty}×${arr.wattsPerPanel}W · ${topoLabel} · ${totalWatts}W total${fuseNote}${!linkedCtrl ? " — needs a charge controller" : ""}${isMc4Fused ? " · MC4 inline fuses" : ""}${isCombiner ? " · Combiner box output" : ""}`,
      category: "solar",
      estimatedIsc,
      needsStringFusing,
      connectionMethod: method,
    });

    // ── Linked controller battery output (emitted right after its panel) ──
    if (linkedCtrl) {
      const ctrlOutId = `ctrl-out-${linkedCtrl.id}`;
      if (!emittedCtrlOutIds.has(ctrlOutId)) {
        emittedCtrlOutIds.add(ctrlOutId);
        runs.push({
          id: `run-ctrl-out-${idx++}`,
          label: `${linkedCtrl.brand} ${linkedCtrl.model} (Battery Side)`,
          from: "Controller Output",
          to: "Battery / Busbar",
          icon: "ri-battery-2-charge-line",
          color: "var(--color-success)",
          amps: linkedCtrl.maxChargeA,
          voltage: batteryNominalV,
          description: `Charge output, ${linkedCtrl.maxChargeA}A max — paired with "${arr.name || `${arr.brand} ${arr.model}`}"`,
          category: "mppt",
        });
      }
    }
  }

  // ── Remaining controller runs (DC input for DC-DC capable, orphan outputs) ──
  for (const ctrl of ai.chargeControllers) {
    const caps = getControllerCapabilities(ctrl.controllerType);

    // DC input run for controllers with DC-DC charging capability
    if (caps.hasDcdc) {
      // Account for ~85% efficiency: input side draws more amps than output
      const inputAmps = Math.round((ctrl.maxChargeA / 0.85) * 10) / 10;
      runs.push({
        id: `run-dcdc-in-${idx++}`,
        label: `${ctrl.brand} ${ctrl.model} (DC Input)`,
        from: "Starter Battery / Alternator",
        to: "DC-DC Input",
        icon: "ri-car-line",
        color: "var(--color-travel)",
        amps: inputAmps,
        voltage: batteryNominalV,
        description: `Alternator charging input, sized for ${inputAmps}A at ~85% efficiency (${ctrl.maxChargeA}A output)`,
        category: "dcdc",
        allowChassisReturn: true,
      });
    }

    // Battery output run — only if not already paired with a solar array above
    const ctrlOutId = `ctrl-out-${ctrl.id}`;
    if (!emittedCtrlOutIds.has(ctrlOutId)) {
      emittedCtrlOutIds.add(ctrlOutId);
      const inputOnly = caps.hasDcdc && !ai.solarArrays.some((a) => ctrl.sourceSolarArrayIds.includes(a.id));
      runs.push({
        id: `run-ctrl-out-${idx++}`,
        label: `${ctrl.brand} ${ctrl.model} (Battery Side)`,
        from: "Controller Output",
        to: "Battery / Busbar",
        icon: "ri-battery-2-charge-line",
        color: "var(--color-success)",
        amps: ctrl.maxChargeA,
        voltage: batteryNominalV,
        description: `Charge output, ${ctrl.maxChargeA}A max${inputOnly ? " (DC-DC only — no solar)" : ""}${caps.hasDcdc ? " (DC-DC + MPPT combined)" : ""}`,
        category: "mppt",
      });
    }
  }

  // ── Battery wiring (topology-aware — reads seriesCount/parallelCount/wiring from Components tab) ──
  // The batteries array contains distinct battery MODELS, not physical units.
  // Physical battery count = seriesCount × parallelCount from the first battery entry.
  // Integrated systems (portable power stations) skip this entirely — they're self-contained.
  if (ai.batteries.length > 0 && ai.integratedSystems.length === 0) {
    const firstBattery = ai.batteries[0];
    const seriesCount = firstBattery.seriesCount ?? 1;
    const parallelCount = firstBattery.parallelCount ?? 1;

    // Infer wiring type if not explicitly set (backward compat for pre-topology rigs)
    let wiring: "parallel" | "series" | "series-parallel" = firstBattery.wiring;
    if (!wiring) {
      if (seriesCount > 1 && parallelCount > 1) wiring = "series-parallel";
      else if (seriesCount > 1) wiring = "series";
      else wiring = "parallel";
    }

    // Per-unit and bank-level current — uses DB spec when available, chemistry fallback otherwise
    const perUnitDischargeA = batteryMaxDischargeA(firstBattery);
    const perUnitChargeA = batteryMaxChargeA(firstBattery);
    const bankDischargeA = batteryBankMaxDischargeA(firstBattery);
    const bankChargeA = batteryBankMaxChargeA(firstBattery);
    const bankVoltage = firstBattery.nominalVoltage * seriesCount;
    const physicalCount = seriesCount * parallelCount;
    // Concurrent load: inverter DC draw + DC loads — this is what the master cable actually carries.
    // Charge controllers are limited by their own output rating, not the battery bank's theoretical
    // charge acceptance. Master cable is sized for real concurrent load, matching topology validation.
    const inverterTotalA = ai.inverters.reduce((sum, inv) => sum + inverterDcDrawA(inv, batteryNominalV), 0);
    const systemLoadA = inverterTotalA + actualDcAmps;

    // ── PARALLEL ONLY (seriesCount=1, parallelCount>1) ──
    if (wiring === "parallel" && parallelCount > 1) {
      const masterAmps = systemLoadA;

      if (batteryParallelMethod === "daisy_chain") {
        // Daisy chain: one master run only — inter-battery jumpers are internal
        // short links between battery terminals and not sized as external cable runs.
        // The single master cable carries the full system load current.
        const daisyMasterAmps = systemLoadA;
        runs.push({
          id: `run-batt-daisy-master-${idx++}`,
          label: "Battery bank master",
          from: "Battery bank +ve",
          to: "Distribution busbar / fuse block",
          icon: "ri-battery-share-line",
          color: "#dc2626",
          amps: Math.round(daisyMasterAmps),
          voltage: batteryNominalV,
          description: `Daisy chain — ${parallelCount}× batteries chained, single master cable carries full system current (${Math.round(daisyMasterAmps)}A). One master fuse only. Inter-battery jumpers are internal short links and not sized here.`,
          category: "distribution",
        });
      } else {
        // Busbar: grouped parallel string run
        runs.push({
          id: `run-batt-para-group-${idx++}`,
          label: `${parallelCount}× Battery strings`,
          from: "Battery +ve terminals",
          to: "Main busbar +ve",
          icon: "ri-battery-share-line",
          color: "#059669",
          amps: Math.round(perUnitDischargeA),
          voltage: batteryNominalV,
          description: `${parallelCount} parallel strings — ${Math.round(perUnitDischargeA)}A each, ${Math.round(perUnitDischargeA)}A per unit. Each string individually fused at ~${Math.round(perUnitDischargeA * 1.25)}A. All ${parallelCount} cables must be equal length for balanced impedance.`,
          category: "distribution",
        });

        // Master busbar-to-rig run
        runs.push({
          id: `run-batt-busbar-master-${idx++}`,
          label: "Battery to distribution busbar",
          from: "Main busbar +ve",
          to: "Fuse block / disconnect",
          icon: "ri-shut-down-line",
          color: "#dc2626",
          amps: Math.round(masterAmps),
          voltage: batteryNominalV,
          description: `Master run from busbar — sized for ${Math.round(masterAmps)}A. Bank: ${bankDischargeA}A discharge potential (${parallelCount}×${Math.round(perUnitDischargeA)}A), system load ~${Math.round(inverterTotalA + actualDcAmps)}A. Fuse must have interrupt rating ≥ ${bankDischargeA}A.`,
          category: "distribution",
        });
      }
    }
    // ── SERIES ONLY (seriesCount>1, parallelCount=1) ──
    else if (wiring === "series" && seriesCount > 1) {
      // Series interlinks — each link carries full bank current.
      // (seriesCount - 1) cables between battery unit terminals.
      for (let i = 0; i < seriesCount - 1; i++) {
        runs.push({
          id: `run-batt-series-${idx++}`,
          label: `Series link #${i + 1}`,
          from: `Battery #${i + 1} −ve`,
          to: `Battery #${i + 2} +ve`,
          icon: "ri-link",
          color: "#0891b2",
          amps: Math.round(perUnitDischargeA),
          voltage: batteryNominalV,
          description: `Series interlink — carries full bank current (${Math.round(perUnitDischargeA)}A). Bank: ${bankVoltage}V (${seriesCount}×${firstBattery.nominalVoltage}V).`,
          category: "distribution",
        });
      }

      // Two master cables: from first battery +ve and last battery −ve
      const disconnectA = systemLoadA > 0 ? systemLoadA : bankDischargeA;
      runs.push({
        id: `run-batt-series-master-pos-${idx++}`,
        label: "Series bank +ve master",
        from: `Battery #1 +ve`,
        to: "Fuse block / disconnect",
        icon: "ri-shut-down-line",
        color: "#dc2626",
        amps: Math.round(disconnectA),
        voltage: bankVoltage,
        description: `Master positive from series bank — ${Math.round(disconnectA)}A at ${bankVoltage}V. ${seriesCount}S${parallelCount}P (${physicalCount} physical batteries).`,
        category: "distribution",
      });
      runs.push({
        id: `run-batt-series-master-neg-${idx++}`,
        label: "Series bank −ve master",
        from: `Battery #${seriesCount} −ve`,
        to: "Shunt / chassis ground",
        icon: "ri-shut-down-line",
        color: "#6b7280",
        amps: Math.round(disconnectA),
        voltage: bankVoltage,
        description: `Master negative from series bank — ${Math.round(disconnectA)}A at ${bankVoltage}V.`,
        category: "distribution",
      });
    }
    // ── SERIES-PARALLEL (seriesCount>1, parallelCount>1) ──
    else if (wiring === "series-parallel" && seriesCount > 1 && parallelCount > 1) {
      // Per-string series interlinks
      for (let p = 0; p < parallelCount; p++) {
        for (let s = 0; s < seriesCount - 1; s++) {
          const battANum = p * seriesCount + s + 1;
          const battBNum = battANum + 1;
          runs.push({
            id: `run-batt-sp-series-p${p}-s${s}-${idx++}`,
            label: `String ${p + 1} link #${s + 1}`,
            from: `Batt #${battANum} −ve`,
            to: `Batt #${battBNum} +ve`,
            icon: "ri-link",
            color: "#0891b2",
            amps: Math.round(perUnitDischargeA),
            voltage: batteryNominalV,
            description: `Series link in string ${p + 1} — ${Math.round(perUnitDischargeA)}A at ${firstBattery.nominalVoltage}V per unit.`,
            category: "distribution",
          });
        }
      }

      // Per-string positive to busbar
      for (let p = 0; p < parallelCount; p++) {
        const firstInString = p * seriesCount + 1;
        runs.push({
          id: `run-batt-sp-pos-p${p}-${idx++}`,
          label: `String ${p + 1} +ve to busbar`,
          from: `String ${p + 1} +ve (Batt #${firstInString})`,
          to: "Main busbar +ve",
          icon: "ri-battery-share-line",
          color: "#059669",
          amps: Math.round(perUnitDischargeA),
          voltage: bankVoltage,
          description: `String ${p + 1} positive to busbar — ${Math.round(perUnitDischargeA)}A per string, individually fused. All strings must have equal-length cables.`,
          category: "distribution",
        });
      }

      // Master busbar-to-rig run
      const masterAmps = systemLoadA;
      runs.push({
        id: `run-batt-sp-master-${idx++}`,
        label: "Battery to distribution busbar",
        from: "Main busbar +ve",
        to: "Fuse block / disconnect",
        icon: "ri-shut-down-line",
        color: "#dc2626",
        amps: Math.round(masterAmps),
        voltage: bankVoltage,
        description: `Master run — ${seriesCount}S${parallelCount}P (${physicalCount} batteries). Bank: ${bankDischargeA}A discharge, ${bankVoltage}V. Master fuse interrupt rating ≥ ${bankDischargeA}A.`,
        category: "distribution",
      });
    }
    // ── SINGLE BATTERY (seriesCount=1, parallelCount=1) ──
    else {
      const disconnectA = systemLoadA > 0 ? systemLoadA : Math.max(bankDischargeA, bankChargeA);
      runs.push({
        id: `run-batt-single-${idx++}`,
        label: "Master battery disconnect",
        from: "Battery +ve",
        to: "Main busbar / fuse block",
        icon: "ri-shut-down-line",
        color: "#dc2626",
        amps: Math.round(disconnectA),
        voltage: batteryNominalV,
        description: `Master isolation switch — rated for max of discharge (${Math.round(bankDischargeA)}A) vs charge (${Math.round(bankChargeA)}A) at ${batteryNominalV}V. Must disconnect all battery +ve from the rig.`,
        category: "distribution",
      });
    }

    // Warn if multiple battery models have conflicting wiring topologies
    if (ai.batteries.length > 1) {
      const firstWiring = ai.batteries[0].wiring ?? wiring;
      for (let i = 1; i < ai.batteries.length; i++) {
        const bw = ai.batteries[i].wiring ?? "parallel";
        if (bw !== firstWiring) {
          console.warn(`[deriveCableRuns] Battery wiring mismatch: "${firstBattery.brand} ${firstBattery.model}" is "${firstWiring}" but "${ai.batteries[i].brand} ${ai.batteries[i].model}" is "${bw}". Using first battery config.`);
        }
      }
    }
  }

  return runs;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function categoryLabel(cat: string): string {
  const map: Record<string, string> = {
    inverter: "Inverter run",
    mppt: "MPPT run",
    solar: "Solar panel run",
    dcdc: "DC-DC run",
    distribution: "Distribution",
  };
  return map[cat] ?? cat;
}

function installMethodLabel(method: InstallMethod): string {
  const map: Record<string, string> = {
    bundled: "Bundled",
    "free-air": "Free air",
    conduit: "Conduit",
    "engine-bay": "Engine bay",
    insulation: "Insulated",
  };
  return map[method] ?? method;
}

function deratingFactor(method: InstallMethod): number {
  const map: Record<string, number> = {
    bundled: 0.70,
    "free-air": 1.0,
    conduit: 0.80,
    "engine-bay": 0.60,
    insulation: 0.65,
  };
  return map[method] ?? 1.0;
}

interface ComplianceTag {
  label: string;
  icon: string;
  color: string;
}

function getComplianceTags(
  run: CableRunSuggestion,
  regionCode: string,
  state: RunState,
  isLithium: boolean,
): ComplianceTag[] {
  const tags: ComplianceTag[] = [];

  // Solar runs
  if (run.category === "solar") {
    tags.push({ label: "Use PV1-F double-insulated solar cable", icon: "ri-sun-line", color: "var(--color-warning)" });
    if (run.voltage > 120) {
      tags.push({ label: "DC isolator required", icon: "ri-toggle-line", color: "var(--color-warning)" });
    }
    if (run.needsStringFusing && run.connectionMethod === "y_connectors") {
      tags.push({ label: "2+ strings via Y connectors — add MC4 inline fuses or combiner box", icon: "ri-alert-line", color: "var(--color-warning)" });
    }
    if (run.needsStringFusing && run.connectionMethod === "mc4_inline_fuse") {
      tags.push({ label: "MC4 inline fuses per string — buy Staubli or Amphenol", icon: "ri-shield-check-line", color: "var(--color-build)" });
    }
    if (run.needsStringFusing && run.connectionMethod === "combiner_box") {
      tags.push({ label: "Per-string fused at combiner box", icon: "ri-shield-check-line", color: "var(--color-success)" });
    }
    if (regionCode === "AU") {
      tags.push({ label: "AS/NZS 5033 compliant", icon: "ri-shield-check-line", color: "var(--color-success)" });
    }
  }

  // Inverter runs — manufacturer-specific, not blanket rules
  if (run.category === "inverter") {
    tags.push({ label: "Check manual — DC isolation", icon: "ri-book-open-line", color: "var(--color-warning)" });
    tags.push({ label: "Chassis must be earthed", icon: "ri-earth-line", color: "var(--color-danger)" });
  }

  // Master disconnect / distribution
  if (run.id.includes("master-disc")) {
    if (regionCode === "US") {
      tags.push({ label: "≤178mm from battery (ABYC)", icon: "ri-map-pin-line", color: "var(--color-warning)" });
    } else {
      tags.push({ label: "≤300mm from battery", icon: "ri-map-pin-line", color: "var(--color-warning)" });
    }
    if (isLithium) {
      tags.push({ label: "Double-pole disconnect (Li)", icon: "ri-switch-line", color: "var(--color-danger)" });
    }
  }

  // DC-DC / engine bay
  if (run.category === "dcdc") {
    tags.push({ label: "Tinned copper (marine)", icon: "ri-anchor-line", color: "var(--color-build)" });
    if (state.chassisNegative && regionCode !== "US") {
      tags.push({ label: "Chassis earth OK", icon: "ri-earth-line", color: "var(--color-success)" });
    }
  }

  // Battery interconnects — topology-aware tags
  // Daisy chain tags
  if (run.id.includes("batt-daisy")) {
    tags.push({ label: "Daisy chain — single master fuse only", icon: "ri-link", color: "var(--color-build)" });
    if (isLithium) {
      tags.push({ label: "LiFePO4 + daisy chain — cell BMS must handle backfeed", icon: "ri-error-warning-line", color: "var(--color-danger)" });
    }
  }

  // Busbar parallel tags
  if (run.id.includes("batt-para-group")) {
    // Per-battery parallel string run
    tags.push({ label: "Per-battery fuse required", icon: "ri-alert-line", color: "var(--color-danger)" });
    tags.push({ label: "Equal length mandatory", icon: "ri-equalizer-line", color: "var(--color-warning)" });
  }
  if (run.id.includes("batt-series")) {
    // Series interlink
    tags.push({ label: "Full bank current — no per-unit fusing", icon: "ri-link", color: "var(--color-warning)" });
  }
  if (run.id.includes("batt-sp-series")) {
    // Series link within a series-parallel string
    tags.push({ label: "Series link — full string current", icon: "ri-link", color: "var(--color-warning)" });
  }
  if (run.id.includes("batt-sp-pos")) {
    // Per-string positive to busbar (series-parallel)
    tags.push({ label: "Per-string fuse required", icon: "ri-alert-line", color: "var(--color-danger)" });
    tags.push({ label: "Equal length mandatory", icon: "ri-equalizer-line", color: "var(--color-warning)" });
  }
  if (run.id.includes("batt-busbar-master") || run.id.includes("batt-sp-master")) {
    // Master busbar-to-rig run
    tags.push({ label: "Master fuse — check interrupt rating", icon: "ri-shield-check-line", color: "var(--color-danger)" });
    if (regionCode === "US") {
      tags.push({ label: "≤178mm from battery (ABYC)", icon: "ri-map-pin-line", color: "var(--color-warning)" });
    } else {
      tags.push({ label: "≤300mm from battery", icon: "ri-map-pin-line", color: "var(--color-warning)" });
    }
    if (isLithium) {
      tags.push({ label: "Double-pole disconnect (Li)", icon: "ri-switch-line", color: "var(--color-danger)" });
    }
  }
  if (run.id.includes("batt-series-master")) {
    // Series bank master
    tags.push({ label: "Fuse sized for series bank V", icon: "ri-shield-check-line", color: "var(--color-danger)" });
    if (regionCode === "US") {
      tags.push({ label: "≤178mm from battery (ABYC)", icon: "ri-map-pin-line", color: "var(--color-warning)" });
    } else {
      tags.push({ label: "≤300mm from battery", icon: "ri-map-pin-line", color: "var(--color-warning)" });
    }
    if (isLithium) {
      tags.push({ label: "Double-pole disconnect (Li)", icon: "ri-switch-line", color: "var(--color-danger)" });
    }
  }
  if (run.id.includes("batt-single")) {
    // Single battery master disconnect
    if (regionCode === "US") {
      tags.push({ label: "≤178mm from battery (ABYC)", icon: "ri-map-pin-line", color: "var(--color-warning)" });
    } else {
      tags.push({ label: "≤300mm from battery", icon: "ri-map-pin-line", color: "var(--color-warning)" });
    }
    if (isLithium) {
      tags.push({ label: "Double-pole disconnect (Li)", icon: "ri-switch-line", color: "var(--color-danger)" });
    }
  }

  return tags;
}

/**
 * Compute the max round-trip length for a cable run at the target voltage drop %.
 * Used as the default length — "here's how long you can run this cable before upsizing."
 *
 * For inverter runs, targets 2% drop (high-current 12V runs need tighter control).
 * For everything else, uses the region's standard max (usually 3%).
 */
function computeMaxLengthDefault(
  amps: number,
  voltage: number,
  regionCode: string,
  installMethod: InstallMethod,
  isInverter: boolean,
): number {
  const manifest = getRegionManifest(regionCode);
  const targetDropPct = isInverter ? 2 : manifest.maxVoltageDropPct;
  const targetDropV = voltage * (targetDropPct / 100);
  const sizingAmps = amps * 1.25;

  // Derate ampacity for the install method
  const method = manifest.installMethods.find((m) => m.id === installMethod);
  const derating = method?.deratingFactor ?? 1.0;

  const sorted = [...manifest.cables].sort((a, b) => a.mm2Approx - b.mm2Approx);

  for (const cable of sorted) {
    let baseAmps: number;
    if (installMethod === "engine-bay" && cable.ampsEngineBay !== undefined) {
      baseAmps = cable.ampsEngineBay;
    } else {
      baseAmps = cable.ampsFreeAir;
    }
    const deratedAmps = Math.floor(baseAmps * derating);
    if (deratedAmps < sizingAmps) continue;

    // Found the first cable that handles the load — compute its max length
    const maxLen = targetDropV / (sizingAmps * cable.resistanceOhmPerM);
    // Cap at 20m — beyond that, ampacity is usually the limiting factor
    return Math.min(Math.round(maxLen * 10) / 10, 20);
  }

  // Fallback: no cable can handle this load even at 0m (shouldn't happen in practice)
  // Return the largest cable's max length anyway
  const largest = sorted[sorted.length - 1];
  const maxLen = targetDropV / (sizingAmps * largest.resistanceOhmPerM);
  return Math.min(Math.round(maxLen * 10) / 10, 20);
}

function defaultLocationForCategory(cat: CableRunSuggestion["category"]): InstallMethod {
  switch (cat) {
    case "dcdc": return "engine-bay";
    case "solar": return "bundled";
    case "inverter": return "free-air";
    case "distribution": return "free-air";
    default: return "free-air";
  }
}

// ── Compute threshold: "voltage drop matters over X meters" ──────────────────

function computeThresholdMeters(amps: number, voltage: number, regionCode: string): number | null {
  const cables = getCableSizesForRegion(regionCode);
  if (cables.length === 0) return null;

  // Find the smallest cable that can handle the amps (derated for bundled)
  for (const cable of cables) {
    const deratedAmps = cable.ampsFreeAir * 0.70;
    if (deratedAmps >= amps) {
      // At what round-trip length does voltage drop hit 3%?
      const maxDrop = voltage * 0.03;
      // Vdrop = I × R × L, so L = Vdrop / (I × R)
      const thresholdM = maxDrop / (amps * cable.resistanceOhmPerM);
      // Round trip meters (already accounted for in formula since we use R per meter for the whole loop)
      // Actually: Vdrop = 2 × L_oneway × amps × R_per_meter / 1000 for mm²
      // Let me just derive directly: L_rt = Vdrop / (amps × R_per_meter)
      // where R_per_meter is for the whole run
      const thresholdRounded = Math.round(thresholdM * 10) / 10;
      return thresholdRounded > 0 && thresholdRounded < 100 ? thresholdRounded : null;
    }
  }
  return null;
}

// ── Compute results from run + state ────────────────────────────────────────

/**
 * Derive the most appropriate fuse type label for a given amp level and region.
 * No blade fuses on power component runs — minimum is MIDI.
 */
function deriveFuseType(amps: number, fuseSize: number): string {
  if (fuseSize >= 200) return "Class T";
  if (fuseSize >= 80) return "ANL";
  return "MIDI";
}

/**
 * Return alternative fuse options for a given current level.
 * Used to show the user what else is valid.
 */
function deriveFuseOptions(amps: number, fuseSize: number, isLithium: boolean): Array<{ type: string; note: string }> {
  const options: Array<{ type: string; note: string }> = [];
  if (fuseSize < 80) {
    options.push({ type: "ANL", note: "ANL is also valid but oversized for this current — MIDI is more compact" });
  }
  if (fuseSize <= 150 && fuseSize >= 30) {
    options.push({ type: "MIDI", note: "MIDI (compact bolt-down) — suitable for branch circuits and MPPT outputs" });
  }
  if (fuseSize >= 80) {
    options.push({ type: "Class T", note: isLithium ? "Class T (20kA interrupt) — REQUIRED for LiFePO4 main battery cables" : "Class T (20kA interrupt) — strongly recommended for all lithium main cables" });
  }
  return options;
}

function computeResult(
  run: CableRunSuggestion,
  state: RunState,
  regionCode: string,
): CalcResult {
  // Cable sizing uses continuous amps × 1.25 safety margin.
  // Surge (a few seconds) does NOT affect cable thermal sizing — cables
  // can handle 2×–3× rated current for seconds without damage.
  // Fuses/breakers handle transient surges; cables are sized for steady-state.
  const cableSizingAmps = run.amps * 1.25;
  // Chassis earth halves the effective round-trip length (only one conductor needed)
  const effectiveLength = state.chassisNegative ? state.roundTripMeters * 0.5 : state.roundTripMeters;

  // Ambient temp from the region's published test conditions (JASO D609, ABYC E-11, IEC 60364-5-52 all use 30°C base)
  const manifest = getRegionManifest(regionCode);
  const ambientTempC = manifest.tempDerating.entries[0]?.ambientC ?? 30;

  // Inverter runs target 2% voltage drop (not 3%) — high-current 12V battery cables
  // need tighter control. Everything else uses the region standard.
  const targetDropPct = run.category === "inverter" ? 2 : manifest.maxVoltageDropPct;

  // No insulation override — cable table ampacity already reflects the rated insulation
  const cableResult = recommendCable(
    cableSizingAmps,
    effectiveLength,
    run.voltage,
    "",
    [state.installLocation],
    regionCode,
    ambientTempC,
    targetDropPct,
  );
  const fuseSize = recommendFuse(run.amps, regionCode);
  const fuseTypeRec = recommendFuseType(run.amps, false, regionCode);

  const voltDropPct = cableResult.voltDropPct;
  const isAudit = state.auditCableMm2 != null || state.auditFuseSize != null;
  const auditCableMismatch = isAudit && state.auditCableMm2 != null && state.auditCableMm2 < cableResult.cable.mm2Approx;
  const auditFuseMismatch = isAudit && state.auditFuseSize != null && state.auditFuseSize < fuseSize;

  let status: "ok" | "marginal" | "fail";
  if (!cableResult.adequate) status = "fail";
  else if (auditCableMismatch || auditFuseMismatch) status = "marginal";
  else status = "ok";

  const regionCables = getCableSizesForRegion(regionCode);
  const currentIdx = regionCables.findIndex((c) => c.mm2Approx === cableResult.cable.mm2Approx);
  const nextSizeUp = currentIdx >= 0 && currentIdx < regionCables.length - 1
    ? regionCables[currentIdx + 1].mm2Approx
    : null;

  const thresholdMeters = computeThresholdMeters(run.amps, run.voltage, regionCode);

  // Compute max round-trip length for the recommended cable at the target voltage drop %.
  const targetDropV = run.voltage * (targetDropPct / 100);
  const oneWayMaxM = targetDropV / (cableSizingAmps * cableResult.cable.resistanceOhmPerM);
  const chassisMultiplier = state.chassisNegative ? 2 : 1;
  const rawMaxLen = oneWayMaxM * chassisMultiplier;
  const maxLengthDefault = Math.min(Math.round(rawMaxLen * 10) / 10, 20);

  // ── Practical alternative: free-air + one-fuse-step-down ──────────────
  // Only meaningful when current install is NOT already free-air, and the
  // free-air alternative yields a physically smaller cable.
  let practicalAlternative: CalcResult["practicalAlternative"];

  if (state.installLocation !== "free-air") {
    const freeAirResult = recommendCable(
      cableSizingAmps,
      effectiveLength,
      run.voltage,
      "",
      ["free-air"],
      regionCode,
      ambientTempC,
      targetDropPct,
    );

    if (freeAirResult.adequate && freeAirResult.cable.mm2Approx < cableResult.cable.mm2Approx) {
      // Try one fuse step down — only if the smaller fuse still covers 1.25× amps
      const fuseSizes = getFuseSizesForRegion(regionCode);
      const bookFuseA = run.amps * 1.25;
      const currentFuseIdx = fuseSizes.findIndex((f) => f >= bookFuseA);
      let altFuseA = fuseSize;
      let downFuseNote = "";

      if (currentFuseIdx > 0) {
        for (let i = currentFuseIdx - 1; i >= 0; i--) {
          const candidate = fuseSizes[i];
          if (candidate < bookFuseA) break;
          // Check if the smaller fuse is still covered by the free-air cable ampacity
          const deratedFreeAir = Math.floor(freeAirResult.cable.ampsFreeAir * 1.0); // free-air ×1.0
          if (deratedFreeAir >= candidate) {
            altFuseA = candidate;
            downFuseNote = ` + ${candidate}A fuse`;
            break;
          }
        }
      }

      const mm2Saved = cableResult.cable.mm2Approx - freeAirResult.cable.mm2Approx;
      practicalAlternative = {
        cableLabel: freeAirResult.cable.nativeSize,
        cableMm2: freeAirResult.cable.mm2Approx,
        fuseA: altFuseA,
        mm2Saved,
        note: `Route in free-air → ${freeAirResult.cable.nativeSize} (${freeAirResult.cable.mm2Approx}mm²)${downFuseNote}. Saves ${mm2Saved}mm² over current ${cableResult.cable.nativeSize}.`,
      };
    }
  }

  return {
    cableMm2: cableResult.cable.mm2Approx,
    cableLabel: cableResult.cable.nativeSize,
    fuseSize,
    fuseType: deriveFuseType(run.amps, fuseSize),
    voltDropV: cableResult.voltDrop,
    voltDropPct,
    adequate: cableResult.adequate,
    status,
    nextSizeUp: status === "fail" ? nextSizeUp : null,
    parallelNote: cableResult.parallelAlternative?.note,
    parallelCableLabel: cableResult.parallelAlternative?.cable.nativeSize,
    thresholdMeters: thresholdMeters ?? undefined,
    estimatedIsc: run.estimatedIsc,
    maxLengthDefault,
    practicalAlternative,
  };
}

// ── Region → cable sizing standard mapping ──────────────────────────────────

function regionToCableStandard(regionCode: string): CableRunStandard {
  switch (regionCode) {
    case "AU": return "AS_NZS";
    case "US": return "ABYC";
    case "EU": return "IEC";
    case "UK": return "BS7671";
    case "CA": return "ABYC"; // Canadian RV/marine follows ABYC practice
    default: return "AS_NZS";
  }
}

function regionToValidationStandard(regionCode: string): RegionalStandard {
  return regionToCableStandard(regionCode) as RegionalStandard;
}

// ── InlineRunRow ──────────────────────────────────────────────────────────────

const STATUS_COLORS = {
  ok: { bg: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "color-mix(in srgb, var(--color-success) 20%, transparent)", text: "var(--color-success)" },
  marginal: { bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "color-mix(in srgb, var(--color-warning) 20%, transparent)", text: "var(--color-warning)" },
  fail: { bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "color-mix(in srgb, var(--color-danger) 20%, transparent)", text: "var(--color-danger)" },
};

function InlineRunRow({
  run,
  state,
  onStateChange,
  calc,
  isAudit,
  regionCode,
  isLithium,
  isNextStep,
}: {
  run: CableRunSuggestion;
  state: RunState;
  onStateChange: (patch: Partial<RunState>) => void;
  calc: CalcResult | null;
  isAudit: boolean;
  regionCode: string;
  isLithium: boolean;
  isNextStep?: boolean;
}) {
  const sc = calc ? STATUS_COLORS[calc.status] : null;

  // Default audit values are the calc results
  const auditCable = state.auditCableMm2 ?? (calc?.cableMm2 ?? 0);
  const auditFuse = state.auditFuseSize ?? (calc?.fuseSize ?? 0);
  const auditFuseType = state.auditFuseType || (calc?.fuseType ?? "");

  const cableMismatch = isAudit && calc && auditCable !== calc.cableMm2;
  const fuseMismatch = isAudit && calc && auditFuse !== calc.fuseSize;

  const regionCables = getCableSizesForRegion(regionCode);

  return (
    <div
      className={`rounded-xl border transition-all relative ${isNextStep ? "ring-2 ring-offset-2 animate-pulse" : ""}`}
      style={{
        background: isNextStep ? "color-mix(in srgb, var(--color-build) 3%, var(--color-card))" : "var(--color-card)",
        borderColor: isNextStep ? "var(--color-build)" : (sc ? sc.border : "var(--color-surface-border)"),
        boxShadow: isNextStep ? "0 0 0 1px color-mix(in srgb, var(--color-build) 30%, transparent)" : undefined,
        animationDuration: isNextStep ? "2.5s" : undefined,
      }}
    >
      {/* Next-step badge */}
      {isNextStep && (
        <div className="absolute -top-2.5 right-3 flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black whitespace-nowrap" style={{ background: "var(--color-build)", color: "white" }}>
          <i className="ri-arrow-right-line text-[8px]" />
          Next step
        </div>
      )}
      {/* Main row */}
      <div className="p-3.5">
        <div className="flex flex-col gap-3">
          {/* Header: icon + label + category */}
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${run.color} 15%, transparent)` }}
            >
              <i className={`${run.icon} text-xs`} style={{ color: run.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{run.label}</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: `color-mix(in srgb, ${run.color} 12%, transparent)`, color: run.color }}>
                  {categoryLabel(run.category)}
                </span>
                {calc?.estimatedIsc && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
                    <i className="ri-error-warning-line text-[8px] mr-0.5" />
                    Estimated Isc
                  </span>
                )}
                {sc && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full ml-auto" style={{ background: sc.bg, color: sc.text }}>
                    {calc!.status === "ok" ? "Good" : calc!.status === "marginal" ? "Marginal" : "Needs upsizing"}
                  </span>
                )}
              </div>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                {run.from} → {run.to} · {run.description}
              </p>
            </div>
          </div>

          {/* Specs + Inputs row */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Amps (readonly) */}
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>Amps</span>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{run.amps}A</span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>@{run.voltage}V</span>
            </div>

            <div className="w-px h-4" style={{ background: "var(--color-surface-border)" }} />

            {/* Length input */}
            <div className="flex items-center gap-1.5">
              <label className="text-[9px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>Length</label>
              <input
                type="number"
                value={state.roundTripMeters}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (!isNaN(v) && v >= 0.1 && v <= 50) onStateChange({ roundTripMeters: v });
                }}
                step="0.1"
                min="0.1"
                max="50"
                className="w-[72px] px-2 py-1 rounded-lg text-xs font-bold outline-none border text-center"
                style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
              />
              <span
                className="text-[9px] cursor-help underline decoration-dotted underline-offset-2"
                style={{ color: "var(--color-ink-faint)" }}
                title="Round trip — total circuit length (positive + negative cable distance). For DC-DC charger input runs, chassis negative return lets you count only the positive cable length."
              >round trip</span>
              {calc && calc.maxLengthDefault > 0 && (
                <span className="text-[8px] italic" style={{ color: "var(--color-ink-faint)" }} title={`Max round-trip for ${calc.cableLabel} at ${run.category === "inverter" ? "2" : "3"}% voltage drop. Upsizing required beyond this length.`}>
                  {calc.maxLengthDefault.toFixed(1)}m max before upsizing
                </span>
              )}
            </div>

            <div className="w-px h-4" style={{ background: "var(--color-surface-border)" }} />

            {/* Install location */}
            <div className="flex items-center gap-1.5">
              <label className="text-[9px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>Location</label>
              <select
                value={state.installLocation}
                onChange={(e) => onStateChange({ installLocation: e.target.value as InstallMethod })}
                className="px-2 py-1 rounded-lg text-[10px] font-bold outline-none border cursor-pointer"
                style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
              >
                <option value="bundled">Bundled (×0.70)</option>
                <option value="free-air">Free air (×1.0)</option>
                <option value="conduit">Conduit (×0.80)</option>
                <option value="engine-bay">Engine bay (×0.60)</option>
                <option value="insulation">Insulated (×0.65)</option>
              </select>
            </div>

            {/* Threshold hint */}
            {calc?.thresholdMeters && state.roundTripMeters > calc.thresholdMeters && (
              <span className="text-[9px] italic" style={{ color: "var(--color-warning)" }}>
                <i className="ri-information-line text-[9px] mr-0.5" />
                Length matters above ~{calc.thresholdMeters}m for this run
              </span>
            )}
          </div>

          {/* Results strip */}
          {calc && (
            <div className="flex items-center gap-3 flex-wrap p-2.5 rounded-lg" style={{ background: sc!.bg }}>
              {/* Recommended cable */}
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>Cable</span>
                <span className="text-xs font-black" style={{ color: sc!.text }}>
                  {calc.cableLabel.split(" / ")[1] || calc.cableLabel}
                </span>
                <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>({calc.cableMm2}mm²)</span>
              </div>

              <div className="w-px h-4" style={{ background: "var(--color-surface-border)" }} />

              {/* Recommended fuse */}
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>Fuse</span>
                <span className="text-xs font-black" style={{ color: "var(--color-ink)" }}>
                  {calc.fuseSize}A
                </span>
                <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{calc.fuseType}</span>
                {/* Show alternatives when multiple valid fuse types exist */}
                {deriveFuseOptions(run.amps, calc.fuseSize, isLithium).length > 0 && (
                  <span
                    className="text-[8px] cursor-help underline decoration-dotted underline-offset-2"
                    style={{ color: "var(--color-ink-faint)" }}
                    title={deriveFuseOptions(run.amps, calc.fuseSize, isLithium).map((o) => `${o.type}: ${o.note}`).join("\n")}
                  >
                    + options
                  </span>
                )}
              </div>

              <div className="w-px h-4" style={{ background: "var(--color-surface-border)" }} />

              {/* Derating factor */}
              <div className="w-px h-4" style={{ background: "var(--color-surface-border)" }} />
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>Derating</span>
                <span className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>
                  {installMethodLabel(state.installLocation)} &times;{deratingFactor(state.installLocation).toFixed(2)}
                </span>
              </div>

              {/* Voltage drop */}
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>V drop</span>
                <span className="text-xs font-bold" style={{ color: calc.status === "ok" ? "var(--color-success)" : sc!.text }}>
                  {calc.voltDropV.toFixed(2)}V ({calc.voltDropPct.toFixed(1)}%)
                </span>
              </div>

              {/* Max length before upsizing */}
              <div className="w-px h-4" style={{ background: "var(--color-surface-border)" }} />
              <div className="flex items-center gap-1.5">
                <i className="ri-ruler-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
                <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  {calc.maxLengthDefault.toFixed(1)}m max
                </span>
                <span className="text-[8px] italic" style={{ color: "var(--color-ink-faint)" }}>
                  before upsizing
                </span>
              </div>

              {/* Fuse placement hint — standard-specific */}
              <div className="w-px h-4" style={{ background: "var(--color-surface-border)" }} />
              <div className="flex items-center gap-1">
                <i className="ri-map-pin-line text-[8px]" style={{ color: "var(--color-ink-faint)" }} />
                <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                  {regionCode === "US" ? "≤178mm from batt" : "≤300mm from batt"}
                </span>
              </div>

              {/* Chassis earth for applicable runs — surfaced at top level */}
              {run.allowChassisReturn && (
                <>
                  <div className="w-px h-4" style={{ background: "var(--color-surface-border)" }} />
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onStateChange({ chassisNegative: !state.chassisNegative })}
                      disabled={regionCode === "US"}
                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-bold border cursor-pointer whitespace-nowrap transition-all ${regionCode === "US" ? "opacity-40 cursor-not-allowed" : ""}`}
                      style={{
                        background: state.chassisNegative ? "color-mix(in srgb, var(--color-build) 12%, transparent)" : "transparent",
                        borderColor: state.chassisNegative ? "color-mix(in srgb, var(--color-build) 30%, transparent)" : "var(--color-surface-border)",
                        color: state.chassisNegative ? "var(--color-build)" : "var(--color-ink-muted)",
                      }}
                      title={regionCode === "US" ? "Chassis return not permitted under ABYC — isolated negative required" : state.chassisNegative ? "Using chassis as negative return (halves effective length)" : "Click to use chassis earth return"}
                    >
                      <i className={`${state.chassisNegative ? "ri-checkbox-circle-fill" : "ri-checkbox-blank-circle-line"} text-[7px]`} />
                      Chassis {regionCode === "US" ? "(ABYC prohibited)" : state.chassisNegative ? "earth" : "earth"}
                    </button>
                    {state.chassisNegative && regionCode !== "US" && (
                      <span className="text-[7px] italic" style={{ color: "var(--color-ink-faint)" }}>½ length</span>
                    )}
                  </div>
                </>
              )}

              {/* Parallel suggestion */}
              {calc.parallelCableLabel && calc.parallelNote && calc.status !== "ok" && (
                <div className="w-full mt-1 px-2.5 py-1.5 rounded-lg flex items-start gap-1.5" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                  <i className="ri-git-branch-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                  <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-warning)" }}>
                    <strong>Parallel:</strong> {calc.parallelNote}
                  </p>
                </div>
              )}

              {/* Practical alternative: free-air + one-fuse-down */}
              {calc.practicalAlternative && (
                <div className="w-full mt-1 px-2.5 py-1.5 rounded-lg flex items-start gap-1.5" style={{ background: "color-mix(in srgb, var(--color-build) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 18%, transparent)" }}>
                  <i className="ri-lightbulb-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-build)" }} />
                  <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-build)" }}>
                    <strong>Practical alt:</strong> {calc.practicalAlternative.note}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Audit row — only when in audit mode */}
          {isAudit && calc && (
            <div className="border-t pt-3 mt-1" style={{ borderColor: "var(--color-surface-border)" }}>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>What I have</p>
              <div className="flex items-center gap-3 flex-wrap">
                {/* My cable */}
                <div className="flex items-center gap-1.5">
                  <label className="text-[9px] font-bold" style={{ color: "var(--color-ink-muted)" }}>Cable</label>
                  <select
                    value={auditCable}
                    onChange={(e) => onStateChange({ auditCableMm2: Number(e.target.value) })}
                    className="px-2 py-1 rounded-lg text-[10px] font-bold outline-none border cursor-pointer"
                    style={{
                      background: cableMismatch ? "color-mix(in srgb, var(--color-danger) 6%, transparent)" : "var(--color-surface-subtle)",
                      borderColor: cableMismatch ? "color-mix(in srgb, var(--color-danger) 25%, transparent)" : "var(--color-surface-border)",
                      color: cableMismatch ? "var(--color-danger)" : "var(--color-ink)",
                    }}
                  >
                    {regionCables.map((c) => (
                      <option key={c.mm2Approx} value={c.mm2Approx}>{c.nativeSize} ({c.mm2Approx}mm²)</option>
                    ))}
                  </select>
                  {cableMismatch && (
                    <span className="text-[9px] font-bold" style={{ color: "var(--color-danger)" }}>
                      Need {calc.cableMm2}mm²
                    </span>
                  )}
                </div>

                {/* My fuse */}
                <div className="flex items-center gap-1.5">
                  <label className="text-[9px] font-bold" style={{ color: "var(--color-ink-muted)" }}>Fuse</label>
                  <input
                    type="number"
                    value={auditFuse}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!isNaN(v) && v > 0) onStateChange({ auditFuseSize: v });
                    }}
                    className="w-[56px] px-2 py-1 rounded-lg text-[10px] font-bold outline-none border text-center"
                    style={{
                      background: fuseMismatch ? "color-mix(in srgb, var(--color-danger) 6%, transparent)" : "var(--color-surface-subtle)",
                      borderColor: fuseMismatch ? "color-mix(in srgb, var(--color-danger) 25%, transparent)" : "var(--color-surface-border)",
                      color: fuseMismatch ? "var(--color-danger)" : "var(--color-ink)",
                    }}
                  />
                  <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>A</span>
                  {fuseMismatch && (
                    <span className="text-[9px] font-bold" style={{ color: "var(--color-danger)" }}>
                      Need {calc.fuseSize}A
                    </span>
                  )}
                </div>

                {/* Mismatch summary */}
                {(cableMismatch || fuseMismatch) && (
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>
                    <i className="ri-alert-line text-[9px] mr-0.5" />
                    {cableMismatch && fuseMismatch ? "Cable & fuse mismatch" : cableMismatch ? "Cable mismatch" : "Fuse mismatch"}
                  </span>
                )}
                {(calc && !cableMismatch && !fuseMismatch) && (
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)" }}>
                    <i className="ri-check-line text-[9px] mr-0.5" />
                    Matches
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Compliance tags per run */}
          {calc && (
            <div className="flex flex-wrap gap-1.5">
              {getComplianceTags(run, regionCode, state, isLithium).map((tag) => (
                <span
                  key={tag.label}
                  className="flex items-center gap-1 text-[8px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: `color-mix(in srgb, ${tag.color} 10%, transparent)`, color: tag.color }}
                >
                  <i className={`${tag.icon} text-[7px]`} />
                  {tag.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

interface RigCableSizingPanelProps {
  ai: AtomicInventory;
  systemVoltage: number;
  hasAnyComponents: boolean;
  systemId: string;
  systemName: string;
  dcLoadAmps?: number;
  onConfiguredCountChange?: (count: number) => void;
  batteryParallelMethod?: "busbar" | "daisy_chain";
  perArrayConnectionMethod?: Record<string, "y_connectors" | "mc4_inline_fuse" | "combiner_box">;
}

export default function RigCableSizingPanel({
  ai,
  systemVoltage,
  hasAnyComponents,
  systemId,
  systemName,
  dcLoadAmps,
  onConfiguredCountChange,
  batteryParallelMethod,
  perArrayConnectionMethod,
}: RigCableSizingPanelProps) {
  const suggestedRuns = useMemo(
    () => deriveCableRuns(ai, systemVoltage, dcLoadAmps, batteryParallelMethod, perArrayConnectionMethod),
    [ai, systemVoltage, dcLoadAmps, batteryParallelMethod, perArrayConnectionMethod],
  );

  const isLithium = useMemo(() => {
    if (ai.batteries.length === 0) return true;
    const firstBat = ai.batteries[0];
    return (firstBat.chemistry ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === "lifepo4";
  }, [ai.batteries]);

  const region = useRegion();
  const regionCode = region.regionCode !== "GLOBAL" ? region.regionCode : "AU";

  // Plan vs Audit mode
  const [isAudit, setIsAudit] = useState(false);

  // ── Sort & Filter controls ──
  const [sortMode, setSortMode] = useState<"build-order" | "current" | "status" | "alpha">("build-order");
  const [activeFilter, setActiveFilter] = useState<"all" | "sources" | "draws" | "battery" | "flagged">("all");

  // Per-run state — initialized with sensible defaults
  const [runStates, setRunStates] = useState<Record<string, RunState>>({});

  const [calcExpanded, setCalcExpanded] = useState(false);
  void calcExpanded;

  // Auto-persist: track saved Supabase row IDs per run so updates go to the same row
  const savedRunIdsRef = useRef<Record<string, string>>({});
  // Track which runs are dirty (need saving)
  const [dirtyRunIds, setDirtyRunIds] = useState<Set<string>>(new Set());
  // Track which runs have been "touched" by the user (length/location changed from default)
  // Used by Build Order mode to highlight the next unconfigured run
  const [touchedRunIds, setTouchedRunIds] = useState<Set<string>>(new Set());
  // Keep refs of the latest values so debounced callbacks read fresh data
  const runStatesRef = useRef(runStates);
  runStatesRef.current = runStates;
  const suggestedRunsRef = useRef(suggestedRuns);
  suggestedRunsRef.current = suggestedRuns;
  // resultsRef declared here but initialised AFTER results useMemo below
  const resultsRef = useRef<Record<string, CalcResult>>({});
  // Track initial load completion with state (triggers the default-save effect)
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  // Initialize run states when suggestedRuns change
  useEffect(() => {
    setRunStates((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const run of suggestedRuns) {
        if (!next[run.id]) {
          const defaultLoc = defaultLocationForCategory(run.category);
          next[run.id] = {
            roundTripMeters: computeMaxLengthDefault(run.amps, run.voltage, regionCode, defaultLoc, run.category === "inverter"),
            installLocation: defaultLoc,
            showDetails: false,
            auditCableMm2: null,
            auditFuseSize: null,
            auditFuseType: "",
            chassisNegative: false,
            topology: "battery-direct",
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [suggestedRuns]);

  // Load saved runs from Supabase
  useEffect(() => {
    if (!systemId) return;
    let cancelled = false;
    loadCableRunsForSystem(systemId).then((runs) => {
      if (cancelled) return;
      // Store saved row IDs so subsequent auto-saves update the same rows
      for (const run of runs) {
        const key = run.suggestedRunId ?? run.id;
        savedRunIdsRef.current[key] = run.id;
      }
      setRunStates((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const run of runs) {
          const key = run.suggestedRunId ?? run.id;
          if (next[key]) {
            next[key] = {
              ...next[key],
              roundTripMeters: run.roundTripMeters,
              installLocation: (run.installLocation as InstallMethod) ?? next[key].installLocation,
              showDetails: next[key].showDetails,
              auditCableMm2: run.manualOverride ? run.cableMm2 : (next[key].auditCableMm2 ?? null),
              auditFuseSize: run.manualOverride ? run.fuseSize : (next[key].auditFuseSize ?? null),
              auditFuseType: run.manualOverride ? run.fuseType : (next[key].auditFuseType ?? ""),
              chassisNegative: false,
              topology: "battery-direct",
            };
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      // Mark initial load complete so debounced saves can begin
      setInitialLoadDone(true);
    }).catch(() => {
      setInitialLoadDone(true);
    });
    return () => { cancelled = true; };
  }, [systemId]);

  const handleStateChange = useCallback((runId: string, patch: Partial<RunState>) => {
    setRunStates((prev) => ({
      ...prev,
      [runId]: { ...prev[runId], ...patch },
    }));
    // Mark as dirty for auto-persist (only length & location changes)
    if ("roundTripMeters" in patch || "installLocation" in patch) {
      setDirtyRunIds((prev) => {
        const next = new Set(prev);
        next.add(runId);
        return next;
      });
      // Mark as "touched" for the Build Order next-step nudge
      setTouchedRunIds((prev) => {
        const next = new Set(prev);
        next.add(runId);
        return next;
      });
    }
  }, []);

  // Compute results for all runs
  const results = useMemo(() => {
    const out: Record<string, CalcResult> = {};
    for (const run of suggestedRuns) {
      const state = runStates[run.id];
      if (state) {
        out[run.id] = computeResult(run, state, regionCode);
      }
    }
    return out;
  }, [suggestedRuns, runStates, regionCode]);
  // Keep ref up to date so debounced persist callbacks always read the latest results
  resultsRef.current = results;

  const configuredCount = useMemo(() => {
    return suggestedRuns.filter((r) => runStates[r.id]).length;
  }, [suggestedRuns, runStates]);

  // ── Filtered & sorted runs ──
  const displayedRuns = useMemo(() => {
    let runs = [...suggestedRuns];

    // Filter
    if (activeFilter !== "all") {
      runs = runs.filter((r) => {
        const calc = results[r.id];
        if (activeFilter === "sources") return r.category === "solar" || r.category === "dcdc";
        if (activeFilter === "draws") return r.category === "inverter" || r.category === "distribution";
        if (activeFilter === "battery") return r.label.toLowerCase().includes("battery") || r.category === "distribution" && (r.label.toLowerCase().includes("series") || r.label.toLowerCase().includes("string") || r.label.toLowerCase().includes("master"));
        if (activeFilter === "flagged") return calc && calc.status !== "ok";
        return true;
      });
    }

    // Sort
    // Build order matches physical installation sequence:
    // 0. Battery runs (master disconnect, series links, busbar) — foundation first
    // 1. Solar + MPPT (interleaved panel→controller pairs, fixed→portable→blanket)
    // 2. DC-DC charger runs (alternator → DC-DC) — engine bay charging
    // 3. DC distribution (busbar → fuse box, non-battery branches)
    // 4. Inverter runs (battery → inverter) — loads installed last
    const buildOrderRank = (r: CableRunSuggestion): number => {
      if (r.id.includes("batt")) return 0;
      if (r.category === "solar" || r.category === "mppt") return 1;
      if (r.category === "dcdc") return 2;
      if (r.category === "distribution") return 3;
      if (r.category === "inverter") return 4;
      return 5;
    };

    // Original index in suggestedRuns for stable sort within groups
    const originalIdx = new Map(suggestedRuns.map((r, i) => [r.id, i]));

    const statusWeight = (r: CableRunSuggestion) => {
      const calc = results[r.id];
      if (!calc) return 3;
      if (calc.status === "fail") return 0;
      if (calc.status === "marginal") return 1;
      return 2;
    };

    switch (sortMode) {
      case "build-order":
        runs.sort((a, b) => {
          const rankA = buildOrderRank(a);
          const rankB = buildOrderRank(b);
          if (rankA !== rankB) return rankA - rankB;
          // Within same group, preserve original interleaved order
          const idxA = originalIdx.get(a.id) ?? 999;
          const idxB = originalIdx.get(b.id) ?? 999;
          return idxA - idxB;
        });
        break;
      case "current":
        runs.sort((a, b) => b.amps - a.amps);
        break;
      case "status":
        runs.sort((a, b) => {
          const swA = statusWeight(a);
          const swB = statusWeight(b);
          if (swA !== swB) return swA - swB;
          return b.amps - a.amps;
        });
        break;
      case "alpha":
        runs.sort((a, b) => a.label.localeCompare(b.label));
        break;
    }

    return runs;
  }, [suggestedRuns, activeFilter, sortMode, results]);

  // ── Build Order "next step" nudge ──
  // In Build Order mode, highlight the first run that hasn't been tweaked yet
  const firstUntouchedId = useMemo(() => {
    if (sortMode !== "build-order") return null;
    for (const run of displayedRuns) {
      if (!touchedRunIds.has(run.id)) return run.id;
    }
    return null;
  }, [sortMode, displayedRuns, touchedRunIds]);

  // Sync configured count up to parent
  useEffect(() => {
    onConfiguredCountChange?.(configuredCount);
  }, [configuredCount, onConfiguredCountChange]);

  // Persist a run to Supabase — reuses existing row ID when updating
  const persistRun = useCallback((runId: string) => {
    const run = suggestedRunsRef.current.find((r) => r.id === runId);
    const state = runStatesRef.current[runId];
    const calc = resultsRef.current[runId];
    if (!run || !state || !calc) return;

    const existingId = savedRunIdsRef.current[runId];
    const id = existingId || generateCableRunId();

    const cableRun: CableRun = {
      id,
      systemId,
      systemName,
      label: run.label,
      runType: "custom",
      customLabel: null,
      standard: regionToCableStandard(regionCode),
      amps: run.amps,
      roundTripMeters: state.roundTripMeters,
      systemVoltage: run.voltage,
      isLithium,
      cableMm2: calc.cableMm2,
      cableLabel: calc.cableLabel,
      fuseSize: calc.fuseSize,
      fuseType: calc.fuseType,
      voltDrop: calc.voltDropV,
      voltDropPct: calc.voltDropPct,
      adequate: calc.adequate,
      hasMismatchWarning: false,
      mismatchNote: null,
      suggestedRunId: runId,
      manualOverride: false,
      installLocation: state.installLocation,
      savedAt: Date.now(),
      createdAt: new Date().toISOString(),
    };
    saveCableRun(cableRun).then(() => {
      savedRunIdsRef.current[runId] = id;
    }).catch(() => {});
  }, [systemId, systemName, isLithium, regionCode]);

  // Auto-persist: debounce-save dirty runs to Supabase (800ms after last edit)
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!initialLoadDone || dirtyRunIds.size === 0) return;
    const ids = Array.from(dirtyRunIds);
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    persistTimerRef.current = setTimeout(() => {
      ids.forEach((id) => persistRun(id));
      setDirtyRunIds(new Set());
    }, 800);
    return () => {
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    };
  }, [dirtyRunIds, persistRun, initialLoadDone]);

  // Save defaults to DB on initial load: any suggested run with no saved record gets persisted
  useEffect(() => {
    if (!initialLoadDone || suggestedRuns.length === 0) return;
    const loadedIds = new Set(Object.keys(savedRunIdsRef.current));
    const unsavedIds = suggestedRuns.map((r) => r.id).filter((id) => !loadedIds.has(id));
    if (unsavedIds.length > 0) {
      setDirtyRunIds((prev) => {
        const next = new Set(prev);
        unsavedIds.forEach((id) => next.add(id));
        return next;
      });
    }
  }, [initialLoadDone, suggestedRuns]);

  // ── Topology validation (change #5) ──
  const validationIssues = useMemo(() => {
    if (!hasAnyComponents) return [];
    const std = regionToValidationStandard(regionCode);
    return runTopologyValidation(ai, systemVoltage, std, dcLoadAmps).filter(
      (i) => i.severity === "error" || i.severity === "warn"
    );
  }, [hasAnyComponents, ai, systemVoltage, regionCode, dcLoadAmps]);

  if (!hasAnyComponents) {
    return (
      <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-border)", borderStyle: "dashed" }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-git-branch-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Add components first</p>
        <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>
          Switch to the Inventory tab and add your inverter, MPPT, batteries, and solar panels. Cable runs are auto-generated from your gear.
        </p>
      </div>
    );
  }

  if (suggestedRuns.length === 0) {
    return (
      <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-border)", borderStyle: "dashed" }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-plug-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No cable runs to size yet</p>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
          Add power components (inverter, MPPT, DC-DC charger) to see auto-generated cable sizing recommendations.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with Plan/Audit toggle */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                <i className="ri-git-branch-line text-xs" style={{ color: "var(--color-build)" }} />
              </div>
              <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                Cable &amp; Fuse Sizing
              </h3>
            </div>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              {configuredCount} of {suggestedRuns.length} runs ready — adjust lengths and locations to get live recommendations.
            </p>
          </div>

          {/* Plan / Audit toggle */}
          <div className="flex items-center rounded-full p-0.5 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
            <button
              onClick={() => setIsAudit(false)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all ${!isAudit ? "" : ""}`}
              style={{
                background: !isAudit ? "var(--color-build)" : "transparent",
                color: !isAudit ? "white" : "var(--color-ink-muted)",
              }}
            >
              <i className="ri-focus-3-line text-[9px]" />
              Plan my build
            </button>
            <button
              onClick={() => setIsAudit(true)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all ${isAudit ? "" : ""}`}
              style={{
                background: isAudit ? "var(--color-warning)" : "transparent",
                color: isAudit ? "white" : "var(--color-ink-muted)",
              }}
            >
              <i className="ri-check-double-line text-[9px]" />
              Audit what I have
            </button>
          </div>
        </div>

        {/* Audit mode explanation */}
        {isAudit && (
          <div className="rounded-lg p-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 18%, transparent)" }}>
            <i className="ri-information-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-warning)" }}>Audit mode:</strong> Enter the cable and fuse sizes you actually have installed. I&apos;ll compare them against what&apos;s recommended and flag any mismatches in red.
            </p>
          </div>
        )}

        {/* Region nudge for GLOBAL users */}
        {region.regionCode === "GLOBAL" && (
          <div className="rounded-lg p-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 18%, transparent)" }}>
            <i className="ri-earth-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold mb-0.5" style={{ color: "var(--color-learn)" }}>Region not set</p>
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Cable standards default to Australian (AS/NZS). Set your region in your profile for US (ABYC), UK (BS7671), or EU (IEC) standards.
              </p>
            </div>
          </div>
        )}

        {/* ── Topology validation results moved to TOP ── */}
        {validationIssues.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Topology Warnings ({validationIssues.length})
            </p>
            {validationIssues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-lg px-3 py-2 flex items-start gap-2"
                style={{
                  background: issue.severity === "error"
                    ? "color-mix(in srgb, var(--color-danger) 6%, transparent)"
                    : "color-mix(in srgb, var(--color-warning) 6%, transparent)",
                  border: `1px solid ${issue.severity === "error"
                    ? "color-mix(in srgb, var(--color-danger) 20%, transparent)"
                    : "color-mix(in srgb, var(--color-warning) 20%, transparent)"}`,
                }}
              >
                <i
                  className={`${issue.severity === "error" ? "ri-error-warning-line" : "ri-alert-line"} text-xs mt-0.5 flex-shrink-0`}
                  style={{ color: issue.severity === "error" ? "var(--color-danger)" : "var(--color-warning)" }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold" style={{ color: issue.severity === "error" ? "var(--color-danger)" : "var(--color-warning)" }}>
                    {issue.message}
                  </p>
                  {issue.fix && (
                    <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      Fix: {issue.fix}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {/* Run rows */}
      <div className="space-y-3">
        {/* Sort & Filter bar */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Sort pills */}
          <div className="flex items-center rounded-full p-0.5 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
            {([
              { key: "build-order" as const, label: "Build order", icon: "ri-tools-line" },
              { key: "current" as const, label: "By current", icon: "ri-flashlight-line" },
              { key: "status" as const, label: "By status", icon: "ri-alert-line" },
              { key: "alpha" as const, label: "A–Z", icon: "ri-sort-alphabet-asc" },
            ]).map((opt) => (
              <button
                key={opt.key}
                onClick={() => setSortMode(opt.key)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all ${sortMode === opt.key ? "" : ""}`}
                style={{
                  background: sortMode === opt.key ? "var(--color-build)" : "transparent",
                  color: sortMode === opt.key ? "white" : "var(--color-ink-muted)",
                }}
              >
                <i className={`${opt.icon} text-[8px]`} />
                {opt.label}
              </button>
            ))}
          </div>

          <div className="w-px h-5" style={{ background: "var(--color-surface-border)" }} />

          {/* Filter chips */}
          <div className="flex items-center gap-1 flex-wrap">
            {([
              { key: "all" as const, label: "All" },
              { key: "sources" as const, label: "Sources", icon: "ri-sun-line" },
              { key: "draws" as const, label: "Draws", icon: "ri-plug-line" },
              { key: "battery" as const, label: "Battery", icon: "ri-battery-2-charge-line" },
              { key: "flagged" as const, label: "Flagged", icon: "ri-alert-line" },
            ]).map((opt) => (
              <button
                key={opt.key}
                onClick={() => setActiveFilter(opt.key)}
                className="flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-bold border cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: activeFilter === opt.key ? "color-mix(in srgb, var(--color-warning) 12%, transparent)" : "transparent",
                  borderColor: activeFilter === opt.key ? "color-mix(in srgb, var(--color-warning) 30%, transparent)" : "var(--color-surface-border)",
                  color: activeFilter === opt.key ? "var(--color-warning)" : "var(--color-ink-muted)",
                }}
              >
                {opt.icon && <i className={`${opt.icon} text-[7px]`} />}
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-[9px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
            {displayedRuns.length} of {suggestedRuns.length} runs
          </span>
        </div>

        {displayedRuns.map((run) => (
          <InlineRunRow
            key={run.id}
            run={run}
            state={runStates[run.id] ?? {
              roundTripMeters: computeMaxLengthDefault(run.amps, run.voltage, regionCode, defaultLocationForCategory(run.category), run.category === "inverter"),
              installLocation: defaultLocationForCategory(run.category),
              showDetails: false,
              auditCableMm2: null,
              auditFuseSize: null,
              auditFuseType: "",
              chassisNegative: false,
              topology: "battery-direct",
            }}
            onStateChange={(patch) => handleStateChange(run.id, patch)}
            calc={results[run.id] ?? null}
            isAudit={isAudit}
            regionCode={regionCode}
            isLithium={isLithium}
            isNextStep={firstUntouchedId === run.id}
          />
        ))}
      </div>

      {/* Safety note + Reference Chart */}
      {suggestedRuns.length > 0 && (
        <div className="space-y-3">
          <div className="rounded-xl p-3.5" style={{ background: "color-mix(in srgb, var(--color-danger) 4%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 12%, transparent)" }}>
            <div className="flex items-start gap-2">
              <i className="ri-shield-check-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold mb-0.5" style={{ color: "var(--color-danger)" }}>Safety note</p>
                <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  These are conservative estimates. Always have high-current DC wiring checked by a qualified auto-electrician. Undersized cables are a fire risk.
                </p>
              </div>
            </div>
          </div>

          <CableReferenceChart regionCode={regionCode} />
        </div>
      )}
    </div>
  );
}