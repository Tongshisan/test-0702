/**
 * wattContextBuilder.ts — Canonical rig context builder for Watt AI
 *
 * ONE function builds the definitive rig context. Called by WattPanel before
 * every message. Produces pre-computed, physics-accurate data that matches
 * the dashboard exactly. No more three competing context builders.
 *
 * MPPT analysis uses realistic peak current (computeArrayDerating) — NOT raw
 * STC nameplate watts. Flat panels on a hot van roof in summer produce ~55-65%
 * of nameplate. You will never see 40A from 600W flat on a van roof at 12V.
 */

import type { AtomicInventory } from "@/lib/atomicComponents";
import type { LocationProfile, OffGridSystem } from "@/lib/systemData";
import type { WattSolarForecastSnapshot } from "@/lib/wattSolarSnapshot";
import { computeParasiticDraw } from "@/lib/parasiticDraw";
import { computeArrayDerating, type PanelTechnology } from "@/lib/solarEngine";
import type { Season } from "@/hooks/useSeasonalProfile";

export interface WattContextLoadSnapshot {
  totalWh: number;
  dcWh: number;
  acWh: number;
  dcItems: number;
  acItems: number;
  peakAcW: number;
  seasonalDemandMap: Record<string, number>;
  loadLines: string[];
}

export interface WattContextInput {
  system: OffGridSystem | null;
  locationProfile: LocationProfile | null;
  loadSnapshot: WattContextLoadSnapshot | null;
  seasonalSolarMap: Record<string, number>;
  solarForecastSnapshot?: WattSolarForecastSnapshot | null;
  cachedAllSeasonsData?: Record<string, { psh: number; tempMeanC?: number | null }> | null;
  /** Rig readiness snapshot — score, grade, gaps (from useRigReadiness) */
  readiness?: {
    totalScore: number;
    grade: string;
    gradeLabel: string;
    criticalCount: number;
    importantCount: number;
    gapTitles: string[];
  } | null;
  /** User's saved brand preferences from useBrandPreferences hook */
  brandPreferences?: Array<{ brand: string; type: "owns" | "considering" | "following" }> | null;
  /** Standby mode context — when active, Watt must use standby consumption numbers, not full load profile */
  standby?: {
    isActive: boolean;
    /** Wh/day consumed in standby mode (inverter off, only always-on DC loads) */
    dailyWh: number;
    /** Whether inverter is off in standby */
    inverterOff: boolean;
    /** Number of loads still active in standby */
    activeLoadsCount: number;
    /** Normal (non-standby) daily Wh for comparison */
    normalDailyWh: number;
  } | null;
  /** When the user explicitly references a rig by name in their query, include this note */
  rigNameResolutionNote?: string | null;
  /** All user rigs for cross-rig comparison (from saved_systems) */
  allUserRigs?: Array<{ id: string; name: string; type: string; voltage: number; location_hint?: string | null }> | null;
  /** Trip readiness data from the current active trip */
  tripReadiness?: {
    tripName: string;
    destination: string;
    startDate: string;
    endDate: string;
    viabilityScore: number;
    autonomyDays: number;
    solarCoveragePct: number;
    concerns: string[];
  } | null;
  /** Current page context (e.g. 'cable-checker', 'trip-planner') for tool-aware responses */
  pageId?: string | null;
}

interface MpptAnalysis {
  arrayName: string;
  arrayW: number;
  controllerBrand: string;
  controllerModel: string;
  controllerLimitA: number;
  arrAmps: number;
  /** Realistic peak amps (after full physics derating) */
  realisticArrAmps: number;
  lostW: number;
  hasClipping: boolean;
  headroomPct: number;
  /** Human-readable derating note explaining why realistic != STC */
  deratingNote: string;
}

function analyzeMpptPerController(
  ai: AtomicInventory,
  voltage: number,
  locationProfile: LocationProfile | null,
  cachedAllSeasonsData?: Record<string, { psh: number; tempMeanC?: number | null }> | null,
  systemType?: string,
): MpptAnalysis[] {
  const results: MpptAnalysis[] = [];
  const arrays = ai.solarArrays?.filter((a) => a.isActive !== false) ?? [];
  const controllers = ai.chargeControllers?.filter((c) => c.isActive !== false) ?? [];

  for (const arr of arrays) {
    const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
    if (arrW <= 0) continue;

    // Find the controller this array is linked to
    let linkedCtrl = arr.linkedMpptId
      ? controllers.find((c) => c.id === arr.linkedMpptId)
      : null;
    if (!linkedCtrl) {
      linkedCtrl = controllers.find(
        (c) => c.sourceSolarArrayIds?.includes(arr.id),
      ) ?? null;
    }
    if (!linkedCtrl && controllers.length === 1) {
      linkedCtrl = controllers[0];
    }

    const ctrlLimitA = linkedCtrl?.maxChargeA ?? 0;
    const ctrlBrand = linkedCtrl?.brand ?? "Unknown";
    const ctrlModel = linkedCtrl?.model ?? "Unknown";

    // ── REALISTIC peak: use the same physics engine as the dashboard ──────
    // Raw STC: 600W / 12V × 0.97 = 48.5A
    // Realistic (flat van roof, summer): ~30–35A after derating
    // This matches what the dashboard actually shows for MPPT sizing
    const lat = locationProfile?.lat ?? null;
    const avgSunHours = locationProfile?.avgSunHours ?? 5;
    const summerPsh = cachedAllSeasonsData?.summer?.psh ?? avgSunHours * 1.3;
    const summerTempC = cachedAllSeasonsData?.summer?.tempMeanC ?? null;

    let realisticArrAmps = (arrW / voltage) * 0.97; // STC fallback
    let deratingNote = `STC: ${((arrW / voltage) * 0.97).toFixed(1)}A (nameplate only)`;

    try {
      const derating = computeArrayDerating(
        {
          wattsPerPanel: arr.wattsPerPanel ?? 0,
          qty: arr.qty ?? 1,
          voc: arr.voc ?? null,
          vmp: arr.vmp ?? null,
          isc: arr.isc ?? null,
          imp: arr.imp ?? null,
          seriesCount: arr.seriesCount ?? 1,
          parallelCount: arr.parallelCount ?? 1,
          panelTechnology: (arr.panelTechnology as PanelTechnology) ?? "perc",
          mountType: arr.mountType ?? "standoff-brackets",
          tiltAngle: arr.tiltAngle ?? 0,
          azimuth: arr.azimuth ?? null,
          shadeRisk: arr.shadeRisk ?? "light",
          soilingLevel: arr.soilingLevel ?? "average",
          panelAge: arr.panelAge ?? "new",
          bypassDiodes: 3,
        },
        {
          systemType: systemType ?? "van",
          latitude: lat,
          avgSunHours: summerPsh,
          seasonScenario: "summer",
          realTempMeanC: summerTempC,
          systemVoltage: voltage,
        },
      );
      // Realistic peak watts from full physics derating
      const realisticPeakW = derating.instantPeakW;
      realisticArrAmps = Math.round(((realisticPeakW / voltage) * 0.97) * 10) / 10;
      const tiltLoss = derating.tiltLoss;
      const shadeLoss = derating.shadeLoss;
      const tempNote = derating.panelTempC > 40
        ? `, panel ${derating.panelTempC}°C (−${Math.round(derating.tempLoss)}%)`
        : "";
      deratingNote = `STC: ${((arrW / voltage) * 0.97).toFixed(1)}A → realistic: ${realisticArrAmps}A after tilt −${tiltLoss}%/shade −${shadeLoss}%${tempNote}`;
    } catch {
      // Physics derating failed — fall back to STC
    }

    if (ctrlLimitA > 0) {
      const hasClipping = realisticArrAmps > ctrlLimitA;
      const lostW = hasClipping ? Math.round((realisticArrAmps - ctrlLimitA) * voltage) : 0;
      const headroomPct = realisticArrAmps > 0
        ? Math.round(((ctrlLimitA / realisticArrAmps) - 1) * 100)
        : 0;

      results.push({
        arrayName: arr.name ?? "Unnamed Array",
        arrayW: arrW,
        controllerBrand: ctrlBrand,
        controllerModel: ctrlModel,
        controllerLimitA: ctrlLimitA,
        arrAmps: Math.round((arrW / voltage) * 0.97 * 10) / 10, // STC (for reference)
        realisticArrAmps,
        lostW,
        hasClipping,
        headroomPct,
        deratingNote,
      });
    } else {
      results.push({
        arrayName: arr.name ?? "Unnamed Array",
        arrayW: arrW,
        controllerBrand: ctrlBrand,
        controllerModel: ctrlModel,
        controllerLimitA: 0,
        arrAmps: Math.round((arrW / voltage) * 0.97 * 10) / 10,
        realisticArrAmps,
        lostW: 0,
        hasClipping: false,
        headroomPct: 0,
        deratingNote,
      });
    }
  }

  return results;
}

function buildBatterySection(system: OffGridSystem): string[] {
  const lines: string[] = [];
  const voltage = system.voltage ?? 12;
  const ai = system.atomicInventory as AtomicInventory | null;

  if (ai?.batteries?.length) {
    let totalAh = 0;
    let totalUsableWh = 0;
    const entries: string[] = [];

    for (const b of ai.batteries) {
      const bankAh = (b.nominalAh ?? 0) * (b.parallelCount ?? 1);
      totalAh += bankAh;
      const chemistry = (b.chemistry ?? "lifepo4").toLowerCase();
      const dod = chemistry.includes("lifepo4") || chemistry.includes("lithium") ? 0.95
        : chemistry.includes("agm") || chemistry.includes("gel") || chemistry.includes("lead") ? 0.50 : 0.90;
      const nominalV = chemistry.includes("lifepo4") || chemistry.includes("lithium")
        ? (voltage >= 24 ? 25.6 : 12.8) : voltage;
      const usableWh = Math.round(bankAh * dod * nominalV);
      totalUsableWh += usableWh;
      entries.push(`${b.qty ?? 1}x ${b.brand ?? ""} ${b.model ?? ""} — ${b.nominalAh ?? "?"}Ah ${chemistry.toUpperCase()} · Bank: ${bankAh}Ah @ ${nominalV}V`);
    }

    lines.push(`BATTERY: ${entries.join(" | ")}`);
    lines.push(`  Total usable: ${totalUsableWh}Wh (${Math.round(totalAh * (ai.batteries[0]?.chemistry ?? "lifepo4").toLowerCase().includes("lifepo4") ? 0.95 : 0.90 * 100)}% DoD)`);
  } else {
    const ec = system.existingComponents;
    if (ec?.battery) {
      const b = ec.battery;
      const totalAh = (b.ah ?? 0) * (b.qty ?? 1);
      const chemistry = (b.chemistry ?? "lifepo4").toLowerCase();
      const dod = chemistry.includes("lifepo4") || chemistry.includes("lithium") ? 0.95 : 0.50;
      const nominalV = chemistry.includes("lifepo4") || chemistry.includes("lithium") ? (voltage >= 24 ? 25.6 : 12.8) : voltage;
      const usableWh = Math.round(totalAh * dod * nominalV);
      lines.push(`BATTERY: ${b.qty ?? 1}x ${b.brand ?? ""} ${b.model ?? ""} — ${totalAh}Ah ${chemistry.toUpperCase()} · ${usableWh}Wh usable`);
    } else {
      lines.push(`BATTERY: Not configured`);
    }
  }

  return lines;
}

function buildSolarControllerSection(
  system: OffGridSystem,
  locationProfile: LocationProfile | null,
  seasonalSolarMap: Record<string, number>,
  cachedAllSeasonsData?: Record<string, { psh: number; tempMeanC?: number | null }> | null,
): string[] {
  const lines: string[] = [];
  const voltage = system.voltage ?? 12;
  const ai = system.atomicInventory as AtomicInventory | null;
  const arrays = ai?.solarArrays?.filter((a) => a.isActive !== false) ?? [];

  if (arrays.length === 0) {
    const ec = system.existingComponents;
    if (ec?.panels) {
      const totalW = (ec.panels.watts ?? 0) * (ec.panels.qty ?? 1);
      lines.push(`SOLAR: ${ec.panels.qty ?? 1}x ${ec.panels.brand ?? ""} ${ec.panels.model ?? ""} ${ec.panels.watts ?? "?"}W = ${totalW}W total`);
    } else {
      lines.push(`SOLAR: Not configured`);
    }
    return lines;
  }

  lines.push(`SOLAR ARRAYS → CONTROLLERS (independent — do NOT combine limits):`);
  const mpptResults = analyzeMpptPerController(ai!, voltage, locationProfile, cachedAllSeasonsData);

  let totalClippingW = 0;
  for (const r of mpptResults) {
    const deratedInfo = seasonalSolarMap && Object.keys(seasonalSolarMap).length > 0
      ? ` | Derated: ${Object.entries(seasonalSolarMap)
          .map(([s, wh]) => `${s.charAt(0).toUpperCase() + s.slice(1)} ${wh}Wh`)
          .join(" · ")}`
      : "";

    let orientInfo = "";
    const arr = arrays.find((a) => (a.name ?? "Unnamed Array") === r.arrayName);
    if (arr) {
      orientInfo = ` | tilt=${arr.tiltAngle ?? "?"}° az=${arr.azimuth ?? "?"}° shade=${arr.shadeRisk ?? "?"} mount=${arr.mounting ?? arr.mountType ?? "?"}`;
    }

    lines.push(`  "${r.arrayName}" (${r.arrayW}W) → ${r.controllerBrand} ${r.controllerModel}${deratedInfo}${orientInfo}`);

    if (r.controllerLimitA > 0) {
      lines.push(`    Derating: ${r.deratingNote}`);
      if (r.hasClipping) {
        lines.push(`    ⚠ MPPT CLIPPING: ${r.realisticArrAmps}A realistic peak, ${r.controllerLimitA}A limit = ~${r.lostW}W lost at realistic peak (STC would show ${r.arrAmps}A but panels never reach that)`);
        totalClippingW += r.lostW;
      } else {
        lines.push(`    ✓ MPPT OK: ${r.realisticArrAmps}A realistic peak / ${r.controllerLimitA}A limit (${r.headroomPct}% headroom — controller handles this array fine)`);
      }
    }
  }

  if (totalClippingW > 0 && mpptResults.length > 1) {
    lines.push(`  TOTAL clipping: ~${totalClippingW}W (arrays are INDEPENDENT — NOT combined into one ceiling)`);
  } else if (totalClippingW > 0) {
    lines.push(`  TOTAL clipping: ~${totalClippingW}W`);
  }

  return lines;
}

function buildSeasonalDemandSection(loadSnapshot: WattContextLoadSnapshot | null): string[] {
  const lines: string[] = [];
  if (!loadSnapshot || !loadSnapshot.seasonalDemandMap) {
    lines.push(`LOADS: No load data configured`);
    return lines;
  }

  const map = loadSnapshot.seasonalDemandMap;
  lines.push(`PER-SEASON DAILY LOAD (VERIFIED — includes all system overhead):`);
  for (const s of ["summer", "autumn", "winter", "spring"] as const) {
    if (map[s] !== undefined) {
      const wh = Math.round(map[s]);
      lines.push(`  ${s.charAt(0).toUpperCase() + s.slice(1)}: ${wh}Wh/day (${(wh / 1000).toFixed(3)}kWh/day)`);
    }
  }

  return lines;
}

function buildSeasonalSolarSection(seasonalSolarMap: Record<string, number>): string[] {
  const lines: string[] = [];
  if (!seasonalSolarMap || Object.keys(seasonalSolarMap).length === 0) {
    return lines;
  }

  const hasData = Object.values(seasonalSolarMap).some((v) => v > 0);
  if (!hasData) return lines;

  lines.push(`PER-SEASON SOLAR GENERATION (VERIFIED — full physics derating applied):`);
  for (const s of ["summer", "autumn", "winter", "spring"] as const) {
    if (seasonalSolarMap[s] !== undefined) {
      const wh = Math.round(seasonalSolarMap[s]);
      lines.push(`  ${s.charAt(0).toUpperCase() + s.slice(1)}: ${wh}Wh/day (${(wh / 1000).toFixed(3)}kWh/day)`);
    }
  }

  return lines;
}

function buildSeasonalNetSection(
  seasonalDemandMap: Record<string, number>,
  seasonalSolarMap: Record<string, number>,
): string[] {
  const lines: string[] = [];
  const demand = seasonalDemandMap ?? {};
  const solar = seasonalSolarMap ?? {};
  const hasAny = Object.keys(demand).length > 0 || Object.keys(solar).length > 0;
  if (!hasAny) return lines;

  lines.push(`PER-SEASON NET (solar − load):`);
  for (const s of ["summer", "autumn", "winter", "spring"] as const) {
    const sWh = solar[s] ?? 0;
    const dWh = demand[s] ?? 0;
    if (dWh === 0 && sWh === 0) continue;
    const net = Math.round(sWh - dWh);
    const status = net >= 0 ? "SURPLUS" : "DEFICIT";
    lines.push(`  ${s.charAt(0).toUpperCase() + s.slice(1)}: ${net >= 0 ? "+" : ""}${net}Wh/day (${status})`);
  }

  return lines;
}

function buildLocationSection(
  system: OffGridSystem,
  locationProfile: LocationProfile | null,
): string[] {
  const lines: string[] = [];
  // Prefer locationProfile, but fall back to system.locationHint
  const locName = locationProfile?.locationName ?? system.locationHint ?? null;
  const country = locationProfile?.country ?? null;
  const lat = locationProfile?.lat ?? null;
  const lon = locationProfile?.lon ?? null;

  if (locName) {
    const month = new Date().getMonth();
    const isNorthern = lat == null || lat >= 0;
    let currentSeason: string;
    if (isNorthern) {
      if (month >= 2 && month <= 4) currentSeason = "spring";
      else if (month >= 5 && month <= 7) currentSeason = "summer";
      else if (month >= 8 && month <= 10) currentSeason = "autumn";
      else currentSeason = "winter";
    } else {
      if (month >= 2 && month <= 4) currentSeason = "autumn";
      else if (month >= 5 && month <= 7) currentSeason = "winter";
      else if (month >= 8 && month <= 10) currentSeason = "spring";
      else currentSeason = "summer";
    }
    lines.push(`Location: ${locName}${country ? `, ${country}` : ""}${lat != null ? ` (${lat.toFixed(2)}, ${lon?.toFixed(2) ?? "?"})` : ""} | Current season: ${currentSeason}`);
  }
  return lines;
}

function buildInverterSection(system: OffGridSystem): string[] {
  const lines: string[] = [];
  const ai = system.atomicInventory as AtomicInventory | null;
  const ec = system.existingComponents;

  // Atomic inventory inverters take priority
  const atomicInvs = ai?.inverters?.filter((i) => i.isActive !== false) ?? [];
  if (atomicInvs.length > 0) {
    lines.push(`INVERTERS:`);
    for (const inv of atomicInvs) {
      const typeLabel = inv.inverterType === "inverter_charger" ? "Inverter/Charger" : inv.inverterType === "power_hub" ? "Power Hub" : "Inverter";
      lines.push(`  ${inv.qty ?? 1}x ${inv.brand ?? ""} ${inv.model ?? ""} — ${typeLabel} | ${inv.continuousW}W continuous${inv.surgeW ? ` / ${inv.surgeW}W surge` : ""} | ${inv.nominalVoltage}V${inv.hasCharger ? ` | Charger: ${inv.chargerMaxA ?? "?"}A` : ""}${inv.passthrough ? " | Shore passthrough" : ""}`);
    }
    const totalW = atomicInvs.reduce((s, i) => s + i.continuousW * (i.qty ?? 1), 0);
    lines.push(`  Total inverter capacity: ${totalW}W`);
  } else if (ec?.inverter) {
    const inv = ec.inverter;
    lines.push(`INVERTER: ${inv.qty ?? 1}x ${inv.brand ?? ""} ${inv.model ?? ""} — ${inv.watts ?? "?"}W ${inv.type ?? ""}`);
  } else {
    lines.push(`INVERTER: Not configured`);
  }

  return lines;
}

function buildDcdcAlternatorSection(system: OffGridSystem): string[] {
  const lines: string[] = [];
  const ai = system.atomicInventory as AtomicInventory | null;
  const ec = system.existingComponents;

  // Atomic DC-DC chargers
  const atomicDcdc = ai?.dcdcChargers?.filter((d) => d.isActive !== false) ?? [];
  const atomicControllers = ai?.chargeControllers?.filter((c) => c.isActive !== false && c.sourceAlternator) ?? [];

  const hasAlternator = system.alternator?.hasAlternator ?? false;
  const altAmps = system.alternator?.alternatorAmps ?? null;
  const altType = system.alternator?.alternatorType ?? null;

  if (atomicDcdc.length > 0 || atomicControllers.length > 0) {
    lines.push(`DC-DC / ALTERNATOR CHARGING:`);
    for (const dcdc of atomicDcdc) {
      lines.push(`  ${dcdc.qty ?? 1}x ${dcdc.brand ?? ""} ${dcdc.model ?? ""} — ${dcdc.outputA}A output`);
    }
    for (const ctrl of atomicControllers) {
      const typeLabel = ctrl.controllerType === "mppt_dcdc" ? "MPPT+DC-DC" : ctrl.controllerType === "mppt_dcdc_ac" ? "MPPT+DC-DC+AC" : ctrl.controllerType === "dcdc" ? "DC-DC" : ctrl.controllerType === "dcdc_ac" ? "DC-DC+AC" : "Multi-function";
      lines.push(`  ${ctrl.qty ?? 1}x ${ctrl.brand ?? ""} ${ctrl.model ?? ""} — ${typeLabel} | ${ctrl.maxChargeA}A max${ctrl.mpptOnlyChargeA ? ` (MPPT: ${ctrl.mpptOnlyChargeA}A)` : ""}`);
    }
  } else if (ec?.dcdc) {
    lines.push(`DC-DC CHARGER: ${ec.dcdc.qty ?? 1}x ${ec.dcdc.brand ?? ""} ${ec.dcdc.model ?? ""} — ${ec.dcdc.outputA ?? "?"}A output`);
  }

  if (hasAlternator) {
    lines.push(`VEHICLE ALTERNATOR: ${altAmps ?? "?"}A ${altType ?? ""}`);
  }

  if (atomicDcdc.length === 0 && atomicControllers.length === 0 && !ec?.dcdc && !hasAlternator) {
    lines.push(`DC-DC CHARGING: Not configured`);
  }

  return lines;
}

/**
 * Build standby mode context section for Watt.
 * When standby is active, Watt MUST use standby consumption numbers for ALL consumption questions.
 */
function buildStandbySection(
  standby: WattContextInput["standby"],
): string[] {
  if (!standby) return [];
  const lines: string[] = [];
  if (standby.isActive) {
    lines.push(``);
    lines.push(`╮════════════════════════════════════════════════════════════ STANDBY MODE`);
    lines.push(`⚠️ STANDBY MODE IS ACTIVE`);
    lines.push(`  Standby daily consumption: ${Math.round(standby.dailyWh)}Wh/day`);
    lines.push(`  Normal daily consumption:  ${Math.round(standby.normalDailyWh)}Wh/day`);
    lines.push(`  Inverter: ${standby.inverterOff ? "OFF (no AC loads)" : "ON"}`);
    lines.push(`  Active loads in standby: ${standby.activeLoadsCount}`);
    lines.push(``);
    lines.push(`STANDBY RULES — MANDATORY:`);
    lines.push(`  1. For ALL consumption questions (today, tomorrow, per day, per week), use ${Math.round(standby.dailyWh)}Wh/day ONLY`);
    lines.push(`  2. The full load profile (${Math.round(standby.normalDailyWh)}Wh/day) is NOT active right now`);
    lines.push(`  3. ${standby.inverterOff ? "Inverter is OFF — all AC loads are disabled. Do not count them." : "Inverter is ON but in low-power mode."}`);
    lines.push(`  4. If asked about "normal" or "without standby", quote ${Math.round(standby.normalDailyWh)}Wh/day`);
    lines.push(`  5. Autonomy calculations must use ${Math.round(standby.dailyWh)}Wh/day net consumption`);
    lines.push(`╰════════════════════════════════════════════════════════════`);
  } else {
    // Standby inactive but we have the stats — include for reference
    if (standby.dailyWh > 0) {
      lines.push(`STANDBY MODE: INACTIVE (standby draw would be ~${Math.round(standby.dailyWh)}Wh/day if activated)`);
    }
  }
  return lines;
}

/**
 * Build a brand context section for Watt.
 * Priority: (1) brands in existing components, (2) brand preferences.
 * This prevents Watt from recommending brands the user doesn't own/prefer.
 */
function buildBrandContext(
  system: OffGridSystem,
  brandPreferences?: Array<{ brand: string; type: "owns" | "considering" | "following" }> | null,
): string[] {
  const lines: string[] = [];
  const ai = system.atomicInventory as AtomicInventory | null;

  // Collect brands actually in the rig (highest priority)
  const rigBrands = new Set<string>();
  const addBrand = (brand: string | null | undefined) => {
    if (brand && brand !== "Unknown" && brand !== "") rigBrands.add(brand);
  };
  if (ai) {
    ai.batteries?.forEach((b) => addBrand(b.brand));
    ai.solarArrays?.forEach((a) => addBrand(a.brand));
    ai.chargeControllers?.forEach((c) => addBrand(c.brand));
    ai.inverters?.forEach((i) => addBrand(i.brand));
    ai.dcdcChargers?.forEach((d) => addBrand(d.brand));
    ai.monitoringDevices?.forEach((m) => addBrand((m as Record<string, unknown>).brand as string));
  }

  // Preferred brands from user preferences
  const preferredBrands = (brandPreferences ?? [])
    .filter((p) => p.type === "owns" || p.type === "considering")
    .map((p) => p.brand);

  if (rigBrands.size > 0) {
    lines.push(`BRANDS IN THIS RIG: ${Array.from(rigBrands).join(", ")}`);
    lines.push(`  When recommending components, ALWAYS start with brands already in this rig. Only suggest other brands if they offer a clear technical advantage that justifies ecosystem switching.`);
  }

  if (preferredBrands.length > 0) {
    const notInRig = preferredBrands.filter((b) => !rigBrands.has(b));
    if (notInRig.length > 0) {
      lines.push(`USER PREFERRED BRANDS (not yet in rig): ${notInRig.join(", ")}`);
    }
  }

  if (rigBrands.size === 0 && preferredBrands.length === 0) {
    lines.push(`BRANDS: No brand data. Present factual specs only. Do NOT favour any brand.`);
  }

  lines.push(`BRAND RULE: Base product recommendations ONLY on brands in this rig and user preferences above. No brand opinions or "community favourite" claims.`);

  return lines;
}

/**
 * buildWattRigContext — the ONE canonical rig context builder.
 *
 * Called by WattPanel before every message. Produces a pre-computed,
 * dashboard-verified context string that the edge function injects
 * directly into the system prompt.
 *
 * This replaces the three competing context builders:
 *   - buildRigContext() in WattPanel.tsx
 *   - buildRigContextFromPayload() in ask-my-system edge function
 *   - buildSnapshot() in build-rig-snapshot edge function
 */
export function buildWattRigContext(input: WattContextInput): string {
  const { system, locationProfile, loadSnapshot, seasonalSolarMap } = input;

  if (!system) {
    return "No rig configured. The user has not created a rig yet.";
  }

  const voltage = system.voltage ?? 12;
  const name = system.name ?? "Unnamed Rig";
  const type = system.type ?? "van";

  const header = [
    `=== RIG DATA (canonical — dashboard-verified) ===`,
    `Rig: ${name} | Type: ${type} | Voltage: ${voltage}V`,
  ];

  // Build vehicle info
  const vehicleParts = [system.vehicleMake, system.vehicleModel].filter(Boolean);
  if (vehicleParts.length > 0) {
    header.push(`Vehicle: ${vehicleParts.join(" ")}${system.vehicleYear ? ` (${system.vehicleYear})` : ""}`);
  }

  // Sections
  const locationLines = buildLocationSection(system, locationProfile);

  // ── Health Check / Readiness (from useRigReadiness) ──
  let readinessLines: string[] = [];
  if (input.readiness) {
    const r = input.readiness;
    readinessLines = [
      `HEALTH CHECK: ${r.totalScore}/100 — Grade ${r.grade} (${r.gradeLabel})`,
      `${r.criticalCount} critical · ${r.importantCount} important issues`,
      r.gapTitles.length > 0 ? `Open gaps: ${r.gapTitles.slice(0, 5).join(" · ")}${r.gapTitles.length > 5 ? ` +${r.gapTitles.length - 5} more` : ""}` : "No open gaps",
    ];
  }

  const standbyLines = buildStandbySection(input.standby ?? null);
  const brandLines = buildBrandContext(system, input.brandPreferences);
  const batteryLines = buildBatterySection(system);
  const inverterLines = buildInverterSection(system);
  const dcdcLines = buildDcdcAlternatorSection(system);
  const solarLines = buildSolarControllerSection(system, locationProfile, seasonalSolarMap, input.cachedAllSeasonsData);
  // Use standby demand when active, otherwise normal seasonal demand
  const effectiveLoadSnapshot = input.standby?.isActive && input.standby.dailyWh > 0
    ? {
        ...loadSnapshot,
        totalWh: input.standby.dailyWh,
        dcWh: input.standby.dailyWh,
        acWh: 0,
        seasonalDemandMap: loadSnapshot?.seasonalDemandMap
          ? Object.fromEntries(Object.entries(loadSnapshot.seasonalDemandMap).map(([s, wh]) => [
              s,
              // Scale each season proportionally to standby fraction
              Math.round((wh as number) * (input.standby!.dailyWh / Math.max(1, input.standby!.normalDailyWh))),
            ]))
          : {},
        loadLines: [
          `  Standby mode active — daily load: ${Math.round(input.standby.dailyWh)}Wh/day`,
          `  Normal load would be: ${Math.round(input.standby.normalDailyWh)}Wh/day`,
          `  Inverter: ${input.standby.inverterOff ? 'OFF' : 'ON'}`,
          `  Active loads: ${input.standby.activeLoadsCount}`,
        ],
      } as WattContextLoadSnapshot
    : loadSnapshot;
  const demandLines = buildSeasonalDemandSection(effectiveLoadSnapshot);
  const solarSeasonLines = buildSeasonalSolarSection(seasonalSolarMap);
  const netLines = buildSeasonalNetSection(
    effectiveLoadSnapshot?.seasonalDemandMap ?? {},
    seasonalSolarMap,
  );

  // Parasitic overhead note
  let parasiticNote = "";
  try {
    const parasitic = computeParasiticDraw(system);
    if (parasitic.totalWh > 0) {
      parasiticNote = `\nSYSTEM OVERHEAD (already included in seasonal demand above): ${parasitic.totalWh}Wh/day (inverter idle + MPPT self-consumption + BMS)`;
    }
  } catch {
    // ignore — parasitic draw computation is best-effort
  }

  // ── Rig name resolution note ──
  const rigResolutionLines: string[] = [];
  if (input.rigNameResolutionNote) {
    rigResolutionLines.push(``);
    rigResolutionLines.push(`RIG CONTEXT NOTE: ${input.rigNameResolutionNote}`);
  }

  // ── Cross-rig awareness (Layer 4) ──
  let crossRigLines: string[] = [];
  if (input.allUserRigs && input.allUserRigs.length > 1) {
    crossRigLines = [
      ``,
      `=== YOUR OTHER RIGS (${input.allUserRigs.length - 1} more) ===`,
    ];
    for (const rig of input.allUserRigs) {
      if (rig.id === system.id) continue; // Skip current rig
      const loc = rig.location_hint || "";
      crossRigLines.push(`  ${rig.name || "Unnamed"} — ${rig.type || "unknown"} · ${rig.voltage || 12}V${loc ? " · " + loc : ""}`);
    }
    crossRigLines.push(`CROSS-RIG RULE: When asked to compare rigs or "which rig is better for X", reference these rigs' data.`);
  }

  // ── Trip readiness (Layer 4) ──
  let tripLines: string[] = [];
  if (input.tripReadiness) {
    const tr = input.tripReadiness;
    tripLines = [
      ``,
      `=== UPCOMING TRIP: ${tr.tripName} ===`,
      `Destination: ${tr.destination}`,
      `Dates: ${tr.startDate} → ${tr.endDate}`,
      `Viability Score: ${tr.viabilityScore}%`,
      `Autonomy: ${tr.autonomyDays} days`,
      `Solar Coverage: ${tr.solarCoveragePct}% of daily demand`,
      tr.concerns.length > 0 ? `Concerns: ${tr.concerns.slice(0, 3).join(" · ")}` : `No major concerns`,
      `TRIP RULE: If user asks about trip readiness, reference these numbers. If viability is below 70%, highlight concerns and suggest mitigations.`,
    ];
  }

  // ── Page context (Layer 4) ──
  let pageLines: string[] = [];
  if (input.pageId) {
    const pageHints: Record<string, string> = {
      "cable-checker": "The user is on the Cable Checker tool. They may be sizing cables or fuses.",
      "mppt-sizer": "The user is on the MPPT Sizer tool. They may be matching solar arrays to charge controllers.",
      "trip-planner": "The user is on the Trip Planner. They may be planning routes or checking trip viability.",
      "solar-forecast": "The user is checking solar forecast for a location.",
      "inverter-sizer": "The user is sizing an inverter. Help with AC load calculations.",
      "battery-bank": "The user is building a battery bank. Help with series/parallel configs.",
      "rig-hub": "The user is in the Rig Hub managing their system.",
      "new-rig": "The user is creating a new rig via the wizard.",
    };
    const hint = pageHints[input.pageId];
    if (hint) {
      pageLines = [``, `PAGE CONTEXT: ${hint} Tailor your response to the tool they're using.`];
    }
  }

  const allLines = [
    ...header,
    ...rigResolutionLines,
    "",
    ...locationLines,
    ...(standbyLines.length > 0 ? standbyLines : []),
    ...(readinessLines.length > 0 ? ["", ...readinessLines] : []),
    "",
    ...brandLines,
    "",
    ...batteryLines,
    "",
    ...inverterLines,
    "",
    ...dcdcLines,
    "",
    ...solarLines,
    "",
    ...demandLines,
    ...(solarSeasonLines.length > 0 ? ["", ...solarSeasonLines] : []),
    ...(netLines.length > 0 ? ["", ...netLines] : []),
    ...(parasiticNote ? [parasiticNote] : []),
    ...(tripLines.length > 0 ? tripLines : []),
    ...(crossRigLines.length > 0 ? crossRigLines : []),
    "",
    "═══ END RIG DATA ═══",
    "DATA INTEGRITY: Every number above is pre-computed by the same physics engine that powers the dashboard.",
    "Use them AS-IS. Do NOT recalculate, do NOT add hidden draw on top, do NOT combine independent controller limits.",
  ];

  return allLines.join("\n");
}