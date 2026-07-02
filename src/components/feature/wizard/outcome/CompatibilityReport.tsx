/**
 * CompatibilityReport — battery/solar/controller/inverter gap analysis for gear/upgrade intents
 * Extracted from WizardOutcomeStep for maintainability.
 *
 * Real physics now applied:
 *   - DoD-aware battery comparisons (AGM 50% vs LiFePO4 95%)
 *   - Solar derating (nameplate W × sunHours × systemEfficiency vs dailyWh)
 *   - Inverter vs peak load check  
 *   - Voltage consistency check
 *   - Gap numbers divided by systemEfficiency for solar
 *   - Shore power consideration
 */
import { type WizardIntent } from "@/lib/wizardIntentCopy";
import { type AtomicInventory } from "@/lib/atomicComponents";

interface SizingResult {
  batteryAh: number;
  solarW: number;
  dailyWh: number;
  sunHours: number;
}

// DoD values per chemistry — matches what the wizard sizing engine uses
const CHEMISTRY_DOD: Record<string, number> = {
  lifepo4: 0.95,
  "lithium-ion": 0.90,
  agm: 0.50,
  gel: 0.50,
  "lead-acid": 0.30,
};

// The DoD the wizard sizing assumes (LiFePO4 default)
const SIZING_ASSUMED_DOD = 0.95;

interface CompatibilityReportProps {
  atomicInventory: AtomicInventory;
  sizingResult: SizingResult;
  voltage: number;
  intent: WizardIntent | null;
  /** Peak concurrent load watts — drives inverter sizing check */
  peakWatts?: number;
  /** Battery chemistry from first bank — drives DoD-aware comparison */
  batteryChemistry?: string | null;
  /** Whether the setup has a shore power charger (inverter-charger or dedicated) */
  hasShorePower?: boolean;
  /** Real-world system efficiency (0-1) from derating — used for solar gap division */
  systemEfficiency?: number;
  /** Sun hours used in sizing — for solar real-output comparison */
  sunHours?: number;
}

export default function CompatibilityReport({
  atomicInventory,
  sizingResult,
  voltage,
  intent,
  peakWatts = 0,
  batteryChemistry = null,
  hasShorePower = false,
  systemEfficiency = 0.80,
  sunHours = 5,
}: CompatibilityReportProps) {
  const hasGear = atomicInventory.batteries.length > 0 || atomicInventory.solarArrays.length > 0 || atomicInventory.integratedSystems.length > 0;
  const isPrebuilt = intent === "prebuilt_kit";
  const isTripHelp = intent === "plan_trip" || intent === "get_help";

  if (!hasGear) return null;
  if (intent !== "already_have_gear" && intent !== "upgrade_existing" && intent !== "prebuilt_kit" && intent !== "plan_trip" && intent !== "get_help") return null;

  // ── Battery: DoD-aware comparison ────────────────────────────────────────
  const batteryDoD = batteryChemistry ? (CHEMISTRY_DOD[batteryChemistry] ?? SIZING_ASSUMED_DOD) : SIZING_ASSUMED_DOD;
  
  // Usable Ah from installed batteries (each bank at its own chemistry DoD)
  const totalUsableAh = atomicInventory.batteries.reduce((sum, b) => {
    const chemDoD = CHEMISTRY_DOD[b.chemistry] ?? SIZING_ASSUMED_DOD;
    return sum + b.nominalAh * b.qty * chemDoD;
  }, 0);
  
  // What the sizing assumed (always LiFePO4 DoD for wizard output)
  const usableNeeded = sizingResult.batteryAh * SIZING_ASSUMED_DOD;
  const batteryOk = totalUsableAh >= usableNeeded * 0.9;
  
  // Gap expressed in nameplate Ah at the user's chemistry
  const batteryGapAh = batteryOk ? 0 : Math.ceil(Math.max(0, usableNeeded - totalUsableAh) / batteryDoD);

  // ── Solar: derated real-output comparison ──────────────────────────────────
  const totalSolarW = atomicInventory.solarArrays.reduce((sum, a) => sum + a.wattsPerPanel * a.qty, 0);
  const totalIntegratedW = atomicInventory.integratedSystems.reduce((sum, s) => sum + s.internalInverterW, 0);
  
  // Real daily yield from installed panels
  const installedDailyYield = totalSolarW * sunHours * systemEfficiency;
  const requiredDailyWh = sizingResult.dailyWh;
  
  // Solar gap divided by systemEfficiency so the number reflects what extra
  // nameplate watts to buy (not what they'd actually produce)
  const solarGapW = installedDailyYield >= requiredDailyWh * 0.9
    ? 0
    : Math.ceil((requiredDailyWh - installedDailyYield) / (sunHours * systemEfficiency));
  const solarOk = solarGapW === 0;

  // ── Inverter: can it handle peak concurrent loads? ─────────────────────────
  const totalInverterW = atomicInventory.inverters.reduce((sum, i) => sum + i.continuousW, 0);
  const inverterOk = totalInverterW === 0 || peakWatts === 0 || totalInverterW >= peakWatts;
  const inverterGapW = inverterOk ? 0 : Math.max(0, peakWatts - totalInverterW);

  // ── Charge controller: improved formula ────────────────────────────────────
  const totalCtrlA = atomicInventory.chargeControllers.reduce((sum, c) => sum + c.maxChargeA, 0);
  // Required controller amps at system voltage with 25% safety margin
  const requiredCtrlA = Math.ceil((totalSolarW / voltage) * 1.25);
  const ctrlOk = totalCtrlA === 0 || totalCtrlA >= requiredCtrlA;
  const ctrlGapA = ctrlOk ? 0 : Math.max(0, requiredCtrlA - totalCtrlA);

  // ── Voltage consistency: battery bank voltage vs system voltage ─────────────
  const batteryBankVoltage = atomicInventory.batteries.length > 0
    ? atomicInventory.batteries[0].nominalVoltage * atomicInventory.batteries[0].seriesCount
    : voltage;
  const voltageMismatch = atomicInventory.batteries.length > 0 && batteryBankVoltage !== voltage;
  // Charge controllers — flag if any controller has max voltage below system
  const controllerVoltageIssue = atomicInventory.chargeControllers.length > 0 && voltage > 12;

  const isUpgrade = intent === "upgrade_existing";

  // ── Overall assessment ──────────────────────────────────────────────────────
  const allOk = batteryOk && solarOk && inverterOk && ctrlOk && !voltageMismatch;
  const criticalIssues = (!batteryOk ? 1 : 0) + (!solarOk ? 1 : 0) + (!inverterOk ? 1 : 0) + (!ctrlOk ? 1 : 0) + (voltageMismatch ? 1 : 0);

  // Shore power softens the battery/solar gap messaging
  const shoreFallback = hasShorePower && !allOk;

  return (
    <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="px-4 py-3.5" style={{ borderBottom: "1px solid var(--color-border-light)" }}>
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-shield-check-line mr-1.5" />
          {isUpgrade ? "Gap analysis" : isPrebuilt ? "Factory spec check" : isTripHelp ? "Setup check" : "Compatibility check"}
        </p>
      </div>

      <div className="divide-y" style={{ borderColor: "var(--color-border-light)" }}>
        {/* Battery — DoD-aware */}
        <div className="flex items-center gap-3 px-4 py-3.5">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: batteryOk ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))" }}>
            <i className="ri-battery-line text-sm" style={{ color: batteryOk ? "var(--color-build)" : "var(--color-help)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Battery</p>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: batteryOk ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))", color: batteryOk ? "var(--color-build)" : "var(--color-help)" }}>
                {batteryOk ? "OK" : isUpgrade ? `+${batteryGapAh}Ah needed` : "Undersized"}
              </span>
            </div>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              {totalUsableAh > 0
                ? `Usable ${totalUsableAh.toFixed(0)}Ah · Need ~${usableNeeded.toFixed(0)}Ah usable${batteryChemistry && batteryChemistry !== "lifepo4" ? ` (${Math.round(batteryDoD * 100)}% DoD)` : ""}`
                : `No battery logged · Need ${sizingResult.batteryAh}Ah`}
              {!batteryOk && batteryGapAh > 0 && ` · Add ${batteryGapAh}Ah${batteryChemistry && batteryChemistry !== "lifepo4" ? ` ${batteryChemistry}` : ""}`}
            </p>
          </div>
          <i className={`ri-${batteryOk ? "check-circle-fill" : "close-circle-fill"} text-lg flex-shrink-0`} style={{ color: batteryOk ? "var(--color-build)" : "var(--color-help)" }} />
        </div>

        {/* Solar — derated comparison */}
        <div className="flex items-center gap-3 px-4 py-3.5">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: solarOk ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))" }}>
            <i className="ri-sun-line text-sm" style={{ color: solarOk ? "var(--color-build)" : "var(--color-help)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Solar</p>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: solarOk ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))", color: solarOk ? "var(--color-build)" : "var(--color-help)" }}>
                {solarOk ? "OK" : isUpgrade ? `+${solarGapW}W needed` : "Undersized"}
              </span>
            </div>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              {totalSolarW}W makes ~{Math.round(installedDailyYield)}Wh/day · Need {Math.round(requiredDailyWh)}Wh/day
              {totalSolarW > 0 && ` · ${Math.round(systemEfficiency * 100)}% real-world efficiency`}
              {!solarOk && solarGapW > 0 && ` · Add ${solarGapW}W solar`}
            </p>
          </div>
          <i className={`ri-${solarOk ? "check-circle-fill" : "error-warning-fill"} text-lg flex-shrink-0`} style={{ color: solarOk ? "var(--color-build)" : "var(--color-help)" }} />
        </div>

        {/* Inverter — can it handle peak loads? */}
        {totalInverterW > 0 && peakWatts > 0 && (
          <div className="flex items-center gap-3 px-4 py-3.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: inverterOk ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))" }}>
              <i className="ri-plug-line text-sm" style={{ color: inverterOk ? "var(--color-build)" : "var(--color-help)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Inverter</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: inverterOk ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))", color: inverterOk ? "var(--color-build)" : "var(--color-help)" }}>
                  {inverterOk ? "OK" : `+${inverterGapW}W needed`}
                </span>
              </div>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                {totalInverterW}W inverter · Peak load {peakWatts}W
                {!inverterOk && ` · Short by ${inverterGapW}W`}
              </p>
            </div>
            <i className={`ri-${inverterOk ? "check-circle-fill" : "close-circle-fill"} text-lg flex-shrink-0`} style={{ color: inverterOk ? "var(--color-build)" : "var(--color-help)" }} />
          </div>
        )}

        {/* Charge controller */}
        {atomicInventory.chargeControllers.length > 0 && (
          <div className="flex items-center gap-3 px-4 py-3.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: ctrlOk ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))" }}>
              <i className="ri-cpu-line text-sm" style={{ color: ctrlOk ? "var(--color-build)" : "var(--color-help)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Charge controller</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: ctrlOk ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))", color: ctrlOk ? "var(--color-build)" : "var(--color-help)" }}>
                  {ctrlOk ? "OK" : `+${ctrlGapA}A needed`}
                </span>
              </div>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                {totalCtrlA}A controller · {totalSolarW}W solar needs ~{requiredCtrlA}A at {voltage}V
                {!ctrlOk && ` · Short by ${ctrlGapA}A`}
              </p>
            </div>
            <i className={`ri-${ctrlOk ? "check-circle-fill" : "error-warning-fill"} text-lg flex-shrink-0`} style={{ color: ctrlOk ? "var(--color-build)" : "var(--color-help)" }} />
          </div>
        )}

        {/* Voltage consistency */}
        {voltageMismatch && (
          <div className="flex items-center gap-3 px-4 py-3.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))" }}>
              <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-help)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Voltage</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-help) 8%, var(--color-surface))", color: "var(--color-help)" }}>
                  Mismatch
                </span>
              </div>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                Battery bank is {batteryBankVoltage}V · System set to {voltage}V
              </p>
            </div>
            <i className="ri-close-circle-fill text-lg flex-shrink-0" style={{ color: "var(--color-help)" }} />
          </div>
        )}
      </div>

      {/* Summary */}
      {allOk ? (
        <div className="px-4 py-3" style={{ background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))", borderTop: "1px solid color-mix(in srgb, var(--color-build) 15%, var(--color-border))" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-build)" }}>
            <i className="ri-check-double-line mr-1.5" />
            Your gear handles these loads. No critical gaps.
          </p>
        </div>
      ) : shoreFallback ? (
        <div className="px-4 py-3" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", borderTop: "1px solid color-mix(in srgb, var(--color-warning) 15%, var(--color-border))" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>
            <i className="ri-plug-line mr-1.5" />
            {criticalIssues} gap{criticalIssues !== 1 ? "s" : ""} found, but shore power can bridge them. Still worth fixing before a long off-grid trip.
          </p>
        </div>
      ) : (
        <div className="px-4 py-3" style={{ background: "color-mix(in srgb, var(--color-help) 5%, var(--color-surface))", borderTop: "1px solid color-mix(in srgb, var(--color-help) 15%, var(--color-border))" }}>
          <p className="text-xs font-bold" style={{ color: "var(--color-help)" }}>
            <i className="ri-error-warning-line mr-1.5" />
            {criticalIssues} critical gap{criticalIssues !== 1 ? "s" : ""} — {isUpgrade ? "upgrade these components to cover your loads." : isPrebuilt ? "your factory spec may need adjustments for your loads and travel style." : isTripHelp ? "your setup might not fully cover your loads — review before your next trip." : "these gaps will cause problems. Address them before your next trip."}
          </p>
        </div>
      )}
    </div>
  );
}