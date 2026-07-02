/**
 * wiring/validation.ts
 * Expert solar validation engine — no shortcuts, no hallucinations.
 */

import {
  type AtomicInventory,
  batteryBankVoltage,
  batteryBankMaxDischargeA,
  batteryBankMaxChargeA,
  batteryDischargeSpecSource,
  inverterDcDrawA,
  checkArrayControllerCompat,
  inventoryTotalSolarW,
  inventoryPeakInverterW,
  type ValidationIssue,
} from "@/lib/atomicComponents";
import { runTopologyValidation } from "@/lib/topologyValidation";
import { fmtA } from "./utils";

export function runExpertValidation(
  inventory: AtomicInventory,
  systemVoltage: number,
  /** Optional: actual peak load in Watts from the loads step — used for runtime/fuse checks */
  actualPeakLoadW?: number,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Rule 1: Solar panels MUST go through MPPT
  // Note: inverters with hasMppt=true count as charge controllers
  const mpptInverterIds = new Set(
    inventory.inverters.filter((i) => i.hasMppt).map((i) => i.id)
  );
  const hasAnyMpptSource = inventory.chargeControllers.length > 0 || mpptInverterIds.size > 0;
  if (inventory.solarArrays.length > 0 && !hasAnyMpptSource) {
    for (const arr of inventory.solarArrays) {
      issues.push({
        id: arr.id,
        category: "solar_array",
        message: `${arr.brand} ${arr.model} has no charge controller — solar panels must go through an MPPT or PWM controller, never direct to battery or DC-DC. Voc on an unregulated panel can exceed battery voltage and cause thermal runaway.`,
        severity: "error",
      });
    }
  }

  // Rule 2: Solar panel Voc vs MPPT max PV voltage — USE ACTUAL SERIES COUNT
  for (const ctrl of inventory.chargeControllers) {
    for (const arrId of ctrl.sourceSolarArrayIds) {
      const arr = inventory.solarArrays.find((a) => a.id === arrId);
      if (!arr) continue;
      const compat = checkArrayControllerCompat(arr, ctrl, systemVoltage);
      if (!compat.ok && compat.issue) {
        issues.push({ id: `${ctrl.id}-${arr.id}`, category: "charge_controller", message: compat.issue, severity: compat.severity });
      }
    }
  }

  // Rule 3: Orphan panels
  // Arrays linked to an inverter with MPPT are NOT orphans
  const linkedArrayIds = new Set([
    ...inventory.chargeControllers.flatMap((c) => c.sourceSolarArrayIds),
    // Inverters with MPPT implicitly cover all arrays (common 3-in-1 design)
    ...(mpptInverterIds.size > 0 ? inventory.solarArrays.map((a) => a.id) : []),
  ]);
  // Only fire per-array orphan warnings if there IS at least one controller or MPPT inverter.
  // If there are zero controllers, Rule 1 ("has no charge controller") already covers it globally.
  const hasAnyController = inventory.chargeControllers.length > 0 || mpptInverterIds.size > 0;
  for (const arr of inventory.solarArrays) {
    if (!linkedArrayIds.has(arr.id) && hasAnyController) {
      const stringVoc = arr.voc != null ? arr.voc * arr.seriesCount : null;
      issues.push({
        id: arr.id,
        category: "solar_array",
        message: `${arr.brand} ${arr.model} (${arr.qty}×${arr.wattsPerPanel}W, ${arr.seriesCount}S${arr.parallelCount}P${stringVoc ? `, Voc ${stringVoc.toFixed(1)}V` : ""}) is not connected to any charge controller — link it in the config panel or add an MPPT.`,
        severity: "error",
      });
    }
  }

  // Rule 4: Inverter voltage must match system voltage
  for (const inv of inventory.inverters) {
    if (inv.nominalVoltage !== systemVoltage) {
      issues.push({
        id: inv.id,
        category: "inverter",
        message: `${inv.brand} ${inv.model} is ${inv.nominalVoltage}V — your system is ${systemVoltage}V. A ${inv.nominalVoltage}V inverter on a ${systemVoltage}V bank will either not start (undervoltage) or draw catastrophic current (overvoltage), destroying MOSFETs instantly.`,
        severity: "error",
      });
    }
  }

  // Rule 5: Battery bank max discharge vs inverter draw
  if (inventory.inverters.length > 0 && inventory.batteries.length > 0) {
    const totalDcDrawA = inventory.inverters.reduce((sum, inv) => sum + inverterDcDrawA(inv, systemVoltage), 0);
    const totalBankDischargeA = inventory.batteries.reduce((sum, b) => sum + batteryBankMaxDischargeA(b), 0);
    if (totalDcDrawA > totalBankDischargeA) {
      issues.push({
        id: "inv-battery-draw",
        category: "inverter",
        message: `Inverter(s) draw ~${fmtA(totalDcDrawA)} DC but battery bank only safely outputs ~${fmtA(totalBankDischargeA)}. The BMS will trip under load, leaving you with no power. Add batteries, go 24V, or downsize the inverter.`,
        severity: "error",
      });
    } else if (totalDcDrawA > totalBankDischargeA * 0.8) {
      issues.push({
        id: "inv-battery-close",
        category: "inverter",
        message: `Inverter draw ~${fmtA(totalDcDrawA)} is within 20% of battery max ~${fmtA(totalBankDischargeA)}A — very little headroom for DC loads or solar charging while inverter runs.`,
        severity: "warn",
      });
    }
  }

  // Rule 6: Total charge current vs battery charge limit — ALL SOURCES
  if (inventory.batteries.length > 0) {
    const totalChargeA = inventory.chargeControllers.reduce((sum, c) => sum + c.maxChargeA, 0)
      + inventory.dcdcChargers.reduce((sum, d) => sum + d.outputA, 0)
      + inventory.inverters.reduce((sum, i) => sum + (i.hasCharger && i.chargerMaxA ? i.chargerMaxA : 0), 0);
    const totalBankChargeA = inventory.batteries.reduce((sum, b) => sum + batteryBankMaxChargeA(b), 0);
    if (totalChargeA > totalBankChargeA * 1.2) {
      issues.push({
        id: "charge-limit",
        category: "charge_controller",
        message: `All sources push ${fmtA(totalChargeA)} but battery only safely accepts ${fmtA(totalBankChargeA)}A (solar + DC-DC + AC charger). Overcharging LiFePO4 above 0.5C causes lithium plating, permanent capacity loss, and internal short risk. The BMS should cut off — verify it does.`,
        severity: "error",
      });
    } else if (totalChargeA > totalBankChargeA) {
      issues.push({
        id: "charge-warn",
        category: "charge_controller",
        message: `Charge sources total ${fmtA(totalChargeA)}A, battery limit ${fmtA(totalBankChargeA)}A — you'll clip on full sun. Not dangerous but wasteful.`,
        severity: "warn",
      });
    }
  }

  // Rule 7: Must have battery if any charge sources
  if (inventory.batteries.length === 0 && (inventory.chargeControllers.length > 0 || inventory.dcdcChargers.length > 0)) {
    issues.push({
      id: "no-battery",
      category: "battery",
      message: "You have charging sources but no battery bank — every solar/DC-DC setup needs a battery to charge. Without a battery, an MPPT has no reference voltage and may output unregulated high voltage, destroying downstream devices.",
      severity: "error",
    });
  }

  // Rule 8: Solar total vs controller sizing — only fire when NO per-array compat check caught it already
  // (avoid duplicating the "63A into battery" warning from checkArrayControllerCompat)
  const totalSolar = inventoryTotalSolarW(inventory);
  const totalCtrlA = inventory.chargeControllers.reduce((sum, c) => sum + c.maxChargeA, 0);

  // ── CRITICAL FIX: Use actual charging voltage, NOT nominal ──────────────
  // During bulk charging, battery voltage is ~13.5V (12V system) or ~27V (24V system).
  // Using nominal 12V gives 600W / 12V = 50A (WRONG — exaggerates by ~10%)
  // Using actual bulk voltage: 600W / 13.5V = 44A (CORRECT)
  // At absorption (14.4V): 600W / 14.4V = 41.7A — very close to 40A limit
  // Real-world: with 30% derating, ~420W → 420 / 13.5 = 31A (well under 40A)
  const bulkChargeV = systemVoltage === 12 ? 13.5 : systemVoltage === 24 ? 27 : systemVoltage * 1.125;
  const theoreticalA = totalSolar > 0 ? (totalSolar / bulkChargeV) * 1.25 : 0;
  // Real-world with 30% combined derating (roof mount + heat + dust)
  const realWorldA = totalSolar > 0 ? (totalSolar * 0.70) / bulkChargeV : 0;

  // Only show this global warning if the per-array checks haven't already flagged oversizing for each pair
  const alreadyCaughtByPerArrayCheck = inventory.chargeControllers.some((ctrl) =>
    ctrl.sourceSolarArrayIds.some((arrId) => {
      const arr = inventory.solarArrays.find((a) => a.id === arrId);
      if (!arr) return false;
      const compat = checkArrayControllerCompat(arr, ctrl, systemVoltage);
      return !compat.ok;
    })
  );
  if (totalSolar > 0 && totalCtrlA > 0 && theoreticalA > totalCtrlA * 1.5 && !alreadyCaughtByPerArrayCheck) {
    // Use informative headroom math rather than scary absolute numbers
    const headroomA = Math.round(totalCtrlA - realWorldA);
    const isActuallyFine = realWorldA <= totalCtrlA;
    if (isActuallyFine) {
      // Real-world output is within controller limits — only warn, don't scare
      issues.push({
        id: "undersized-controllers-global",
        category: "charge_controller",
        message: `${totalSolar}W solar with ${totalCtrlA}A controller: on a perfect day, STC peak could hit ~${Math.round(theoreticalA)}A at ${bulkChargeV}V — but real-world output is ~${Math.round(realWorldA)}A (30% derating: roof heat + dust). Headroom: ${headroomA}A. You're within limits in practice.`,
        severity: "warn",
      });
    } else {
      issues.push({
        id: "undersized-controllers-global",
        category: "charge_controller",
        message: `${totalSolar}W solar could push ~${Math.round(theoreticalA)}A at ${bulkChargeV}V charging voltage — controllers handle ${totalCtrlA}A. Real-world with 30% derating: ~${Math.round(realWorldA)}A. You'll clip in ideal conditions. MPPT handles this gracefully — it limits output current.`,
        severity: "warn",
      });
    }
  }

  // Rule 9: DC-DC charger without smart alternator support
  for (const dcdc of inventory.dcdcChargers) {
    if (!dcdc.supportsSmartAlternator && dcdc.supportsSmartAlternator !== null) {
      issues.push({
        id: dcdc.id,
        category: "dcdc_charger",
        message: `${dcdc.brand} ${dcdc.model} does not support smart alternators — modern vehicles with Euro 5/6 engines (2015+) use variable voltage alternators. Without smart-alternator compatibility, you'll get 5-10A trickle charge instead of the rated ${dcdc.outputA}A. Consider a BCDC or DCDC with smart alternator input.`,
        severity: "warn",
      });
    }
  }

  // Rule 10: Battery bank voltage must match system voltage
  for (const bat of inventory.batteries) {
    const bankV = batteryBankVoltage(bat);
    if (bankV !== systemVoltage) {
      issues.push({
        id: bat.id,
        category: "battery",
        message: `${bat.brand} ${bat.model} bank voltage is ${bankV}V (${bat.seriesCount}S${bat.parallelCount}P) — doesn't match ${systemVoltage}V system. A ${bankV}V battery on a ${systemVoltage}V system will undercharge or overcharge everything connected.`,
        severity: "error",
      });
    }
  }

  // Rule 2b: Voc check for inverters with MPPT
  for (const inv of inventory.inverters) {
    if (!inv.hasMppt || !inv.maxPvVoltage) continue;
    for (const arr of inventory.solarArrays) {
      if (!arr.voc) continue;
      const stringVoc = arr.voc * arr.seriesCount;
      if (stringVoc > inv.maxPvVoltage) {
        // Check if parallel wiring would fix it
        const parallelVoc = arr.voc; // 1S = single panel Voc
        const fixNote = parallelVoc <= inv.maxPvVoltage
          ? ` Wiring panels in parallel (1S${arr.parallelCount}P) keeps Voc at ${arr.voc}V — within the controller's ${inv.maxPvVoltage}V limit.`
          : "";
        issues.push({
          id: `${inv.id}-${arr.id}-voc`,
          category: "charge_controller",
          message: `Panel Voc ${arr.voc}V × ${arr.seriesCount} = ${stringVoc.toFixed(1)}V exceeds ${inv.brand} ${inv.model} MPPT max ${inv.maxPvVoltage}V.${fixNote}`,
          severity: "error",
        });
      }
    }
  }

  // Rule 12: Cold temperature Voc check
  //
  // WHY THIS MATTERS:
  // Solar panel Voc (open-circuit voltage) is specified at STC (Standard Test Conditions: 25°C).
  // As temperature DROPS below 25°C, Voc INCREASES. This is the opposite of what most people expect.
  // The temperature coefficient for Voc is typically -0.3%/°C for monocrystalline silicon.
  // Negative coefficient means: as temp goes down, Voc goes up.
  //
  // FORMULA:
  //   Voc(T) = Voc_STC × (1 + Tc_Voc × (T - 25))
  //   where Tc_Voc = -0.003 /°C (typical)
  //   At T = -10°C: Voc(-10) = Voc_STC × (1 + (-0.003) × (-10 - 25))
  //                            = Voc_STC × (1 + (-0.003) × (-35))
  //                            = Voc_STC × (1 + 0.105)
  //                            = Voc_STC × 1.105  → +10.5% increase
  //
  // MPPT SIZING RULE (AS/NZS 5033 and IEC 62109):
  //   The MPPT max PV input voltage must exceed the cold-temperature Voc of the entire string.
  //   Industry practice: add a 10% safety margin on top of the cold Voc.
  //   Required MPPT max PV voltage ≥ cold_string_Voc × 1.10
  //
  // QUESTIONS I HAVE ABOUT THIS CALCULATION:
  // Q1: Should we use the user's actual location min temp (from lat/lon) instead of -10°C?
  //     A user in tropical Queensland will never see -10°C, so the warning is misleading.
  //     The SolarArrayConfigPanel now uses estimateMinTempFromLat() for the UI warning,
  //     but this validation still uses -10°C as a conservative fallback.
  //     TODO: Pass locationLat through to runExpertValidation() so we can use the real min temp.
  //
  // Q2: Should we use the panel's actual Tc_Voc coefficient from the datasheet?
  //     Most panels are -0.28% to -0.35%/°C. We use -0.3% (1.105 multiplier at -10°C).
  //     For thin-film (CdTe, CIGS), the coefficient is different. We don't distinguish here.
  //
  // Q3: The 10% safety margin on top of cold Voc — is this the right number?
  //     AS/NZS 5033 says the array Voc at minimum temperature must not exceed the
  //     inverter/controller max input voltage. The 10% is a common installer practice
  //     but not explicitly mandated. Some installers use 1.15× for extra headroom.
  //
  // Q4: Should we check Vmp (not just Voc) against the MPPT operating range?
  //     The MPPT must also track within its Vmpp range. If string Vmp is below the
  //     MPPT minimum tracking voltage, the controller won't harvest power even though
  //     it won't blow up. This is a separate check we don't currently do.
  for (const ctrl of inventory.chargeControllers) {
    for (const arrId of ctrl.sourceSolarArrayIds) {
      const arr = inventory.solarArrays.find((a) => a.id === arrId);
      if (!arr || !arr.voc || !ctrl.maxPvVoltage) continue;
      // Using -10°C as conservative default (see Q1 above)
      const coldVoc = arr.voc * arr.seriesCount * 1.105;
      if (coldVoc > ctrl.maxPvVoltage) {
        issues.push({
          id: `${ctrl.id}-${arr.id}-cold`,
          category: "charge_controller",
          message: `At cold temps (-10°C), ${arr.brand} ${arr.model} string Voc rises to ${coldVoc.toFixed(1)}V — exceeds ${ctrl.brand} ${ctrl.model} max ${ctrl.maxPvVoltage}V. Panel Voc increases ~0.3%/°C below 25°C. This WILL blow the controller input MOSFETs in winter mornings.`,
          severity: "error",
        });
      }
    }
  }

  // Rule 13: Topology validation — chemistry, series/parallel limits, cable/fuse sizing
  const topologyIssues = runTopologyValidation(inventory, systemVoltage, "AS_NZS");
  for (const ti of topologyIssues) {
    if (ti.severity === "info") continue; // info-level topology notes shown in BatteryConfigPanel
    // NEVER show fuse/cable sizing recommendations in the wizard — they belong in the wiring guide, not here
    if (ti.category === "fuse" || ti.category === "cable" || ti.id === "fuse-type-required" || ti.id.includes("fuse") || ti.id.includes("cable")) continue;
    // Skip regional compliance info (ABYC tinned copper etc) — not relevant at component-add time
    if (ti.category === "regional") continue;
    issues.push({
      id: `topology-${ti.id}`,
      category: ti.category,
      message: ti.message,
      severity: ti.severity,
    });
  }

  // Rule 14: Estimated discharge spec warning
  for (const bat of inventory.batteries) {
    if (batteryDischargeSpecSource(bat) === "estimated") {
      issues.push({
        id: `${bat.id}-estimated-spec`,
        category: "battery",
        message: `${bat.brand} ${bat.model}: max discharge spec not in database — showing chemistry-based estimate (~${batteryBankMaxDischargeA(bat)}A). Actual BMS limit may be lower. Check your battery datasheet.`,
        severity: "warn",
      });
    }
  }

  // Rule 15: Inverter AC charger rate vs battery charge limit
  // If an inverter/charger has a high AC charge rate (e.g. 70A Multiplus), and the battery
  // bank can't accept that much, the BMS will cut off during shore power charging.
  for (const inv of inventory.inverters) {
    if (!inv.hasCharger || !inv.chargerMaxA) continue;
    if (inventory.batteries.length === 0) continue;
    const totalBankChargeA = inventory.batteries.reduce((sum, b) => sum + batteryBankMaxChargeA(b), 0);
    const otherChargeSources = inventory.chargeControllers.reduce((sum, c) => sum + c.maxChargeA, 0)
      + inventory.dcdcChargers.reduce((sum, d) => sum + d.outputA, 0);
    // Only AC charger contribution vs bank limit
    if (inv.chargerMaxA > totalBankChargeA * 1.1) {
      issues.push({
        id: `${inv.id}-ac-charge-rate`,
        category: "inverter",
        message: `${inv.brand} ${inv.model} AC charger outputs ${fmtA(inv.chargerMaxA)} but battery bank accepts only ${fmtA(totalBankChargeA)}. The BMS will throttle or trip on shore power. Either add more battery capacity or limit the charger output in the inverter settings.`,
        severity: "warn",
      });
    }
    // Combined: all charge sources while inverter charger runs
    const combinedA = inv.chargerMaxA + otherChargeSources;
    if (combinedA > totalBankChargeA * 1.25) {
      issues.push({
        id: `${inv.id}-combined-charge-rate`,
        category: "inverter",
        message: `Combined charging (${fmtA(inv.chargerMaxA)}A AC + ${fmtA(otherChargeSources)}A solar/DC-DC = ${fmtA(combinedA)}A) significantly exceeds battery limit of ${fmtA(totalBankChargeA)}A. Set charge current limits in your inverter to prevent BMS disconnect on sunny days with shore power.`,
        severity: "warn",
      });
    }
  }

  // Rule 16: Runtime check — use actual loads if provided, otherwise skip
  // We NEVER use the inverter's nameplate capacity for this — nobody runs a 3000W inverter
  // at full load continuously. Only warn if we have real load data.
  if (inventory.inverters.length > 0 && inventory.batteries.length > 0 && actualPeakLoadW && actualPeakLoadW > 0) {
    // Use actual loads from the wizard loads step
    const effectiveW = actualPeakLoadW;
    const usableWh = inventory.batteries.reduce((sum, b) => {
      const bankWh = batteryBankVoltage(b) * (b.nominalAh * (b.parallelCount ?? 1));
      return sum + (b.chemistry === "lifepo4" ? bankWh * 0.9 : b.chemistry === "agm" ? bankWh * 0.5 : bankWh * 0.5);
    }, 0);
    if (effectiveW > 0 && usableWh > 0) {
      const runtimeH = usableWh / effectiveW;
      // Only warn if runtime is genuinely very short at peak concurrent loads.
      // Note: "peak concurrent load" ≠ total daily load. A 3000W inverter running
      // everything simultaneously for 30 minutes is still meaningful. 
      // Only flag as critical if the battery would be empty in < 30 minutes at peak.
      // Do NOT warn for normal setups — e.g. 100Ah / 200W = 4.5h is fine.
      if (runtimeH < 0.5) {
        issues.push({
          id: "inv-runtime-critical",
          category: "inverter",
          message: `At peak concurrent load (${effectiveW}W), battery exhausted in ~${Math.round(runtimeH * 60)} mins (${Math.round(usableWh)}Wh usable). Your loads exceed battery capacity — consider more batteries or staggering large appliances.`,
          severity: "warn",
        });
      }
      // Remove the runtimeH < 2 warning entirely — this was generating false "10 minutes" messages
      // because it was using peak load that happens rarely/simultaneously.
    }
  }

  // Rule 17: Modified sine wave inverter with sensitive loads
  for (const inv of inventory.inverters) {
    if (inv.inverterType === "inverter" && (inv.model ?? "").toLowerCase().includes("modified")) {
      issues.push({
        id: `${inv.id}-modified-sine`,
        category: "inverter",
        message: `${inv.brand} ${inv.model} is a modified sine wave inverter. This can damage or reduce lifespan of: laptops and MacBooks (can cause charging issues), motors with speed controllers (fridges, microwaves, AC units), medical devices (CPAP, powered mobility). Pure sine is strongly recommended for any of these loads.`,
        severity: "warn",
      });
    }
  }

  // Rule 18: High-wattage loads without sufficient inverter headroom
  // Microwave, air fryer, kettle — these need significant headroom above the inverter's continuous rating.
  const hasHeavyAcLoads = peakInverterLoadCheck(inventory);
  if (hasHeavyAcLoads.hasPeakLoads && inventory.inverters.length > 0) {
    const totalInverterW = inventory.inverters.reduce((sum, inv) => sum + (inv.continuousW ?? 0), 0);
    if (hasHeavyAcLoads.estimatedPeakW > totalInverterW) {
      issues.push({
        id: "inv-peak-overload",
        category: "inverter",
        message: `Your system has ${totalInverterW}W inverter capacity but concurrent AC loads could peak at ~${hasHeavyAcLoads.estimatedPeakW}W. Inverters trip under sustained overload. Stagger large appliances — don't run microwave + kettle + air fryer simultaneously.`,
        severity: "warn",
      });
    }
  }

  return issues;
}

/** Estimate peak concurrent AC load from inventory — used for inverter headroom check */
function peakInverterLoadCheck(inventory: AtomicInventory): { hasPeakLoads: boolean; estimatedPeakW: number } {
  // We don't have load data here — use inverter continuous watts as a proxy.
  // If the user has a large inverter but tiny battery, the concern is the battery, not the inverter.
  // This rule is more useful when we have load data — for now just flag if multiple inverters.
  const peakW = inventory.inverters.reduce((sum, inv) => sum + (inv.continuousW ?? 0), 0);
  // Conservative: assume loads could briefly hit 60% of inverter capacity concurrently
  return { hasPeakLoads: peakW > 1500, estimatedPeakW: Math.round(peakW * 0.75) };
}