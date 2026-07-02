import { useMemo, useState } from "react";
import FieldTooltip from "@/components/base/FieldTooltip";
import {
  CABLE_SIZES,
  INSTALL_METHODS,
  INSULATION_TYPES,
  RATING_CONFIG,
  recommendCable,
  getCableRating,
  recommendFuse,
  recommendFuseType,
  getCableSizesForRegion,
  type InstallMethod,
  type InsulationType,
} from "@/pages/cable-checker/cableData";
import type { ManufacturerCableSize } from "@/pages/cable-checker/cableData";
import type { IntakeResult } from "@/pages/cable-checker/components/CableIntakeModal";
import { usePalette } from "@/hooks/usePalette";
import { hexAlpha } from "@/lib/palette";

// ── Ambient temperature derating ──────────────────────────────────────────────
// Based on IEC 60364-5-52 Table B.52.14 correction factors for ambient temp
function getAmbientTempDerating(ambientTempC: number, insulationType: InsulationType): number {
  // Reference temperature is 30°C for PVC, 30°C for XLPE
  const refTemp = 30;
  const maxTemp = insulationType === "pvc" ? 70 : 90;
  if (ambientTempC <= refTemp) return 1.0;
  // Correction factor = sqrt((maxTemp - ambientTemp) / (maxTemp - refTemp))
  const factor = Math.sqrt((maxTemp - ambientTempC) / (maxTemp - refTemp));
  return Math.max(0.5, Math.round(factor * 100) / 100);
}

function getAmbientTempLabel(tempC: number): string {
  if (tempC <= 25) return "Cool (≤25°C)";
  if (tempC <= 35) return "Warm (35°C)";
  if (tempC <= 45) return "Hot (45°C) — engine bay";
  if (tempC <= 55) return "Very hot (55°C) — near exhaust";
  return `Extreme (${tempC}°C)`;
}

// ── Country → standard ────────────────────────────────────────────────────────
function getStandardForCountry(country: string | null | undefined): string {
  if (!country) return "AS/NZS 3008.1 & IEC 60228";
  const c = country.toUpperCase();
  if (c === "AU" || c === "NZ" || c === "AUS" || c === "NZL") return "AS/NZS 3008.1 & IEC 60228";
  if (c === "US" || c === "CA" || c === "USA" || c === "CAN") return "ABYC E-11 & NEC 310";
  if (c === "GB" || c === "IE" || c === "UK") return "BS 7671 & IEC 60364";
  if (["DE", "FR", "IT", "ES", "NL", "BE", "AT", "CH", "SE", "NO", "DK", "FI"].includes(c)) return "IEC 60364 & IEC 60228";
  return "IEC 60228";
}

interface CableResultsPanelProps {
  intake: IntakeResult;
  onSave: () => void;
  onRedo: () => void;
}

export default function CableResultsPanel({ intake, onSave, onRedo }: CableResultsPanelProps) {
  const {
    amps,
    totalRoundTripMeters,
    systemVoltage,
    isLithium,
    installMethods,
    insulationType,
    topology,
    isBidirectional,
    isMotorLoad,
    isIntermittent,
    chassisNegative,
    isCriticalCircuit,
    deviceType,
    deviceLabel,
    watts,
    positiveLength,
    negativeLength,
    explanation,
    systemName,
    componentLabel,
    setupType,
    locationCountry,
  } = intake;

  const isMarine = setupType === "marine";
  const standards = getStandardForCountry(locationCountry);

  // Derive region code from location country
  const regionCode = useMemo(() => {
    if (!locationCountry) return "AU";
    const c = locationCountry.toUpperCase();
    if (c === "AU" || c === "NZ" || c === "AUS" || c === "NZL") return "AU";
    if (c === "US" || c === "USA") return "US";
    if (c === "CA" || c === "CAN") return "CA";
    if (c === "GB" || c === "IE" || c === "UK") return "UK";
    if (["DE", "FR", "IT", "ES", "NL", "BE", "AT", "CH", "SE", "NO", "DK", "FI", "PT", "PL", "CZ", "HU"].includes(c)) return "EU";
    return "AU";
  }, [locationCountry]);

  // ── Ambient temperature derating state ────────────────────────────────────
  const [ambientTempC, setAmbientTempC] = useState(30);
  const [isOneWay, setIsOneWay] = useState(false);
  const [copyDone, setCopyDone] = useState(false);

  // One-way toggle: if enabled, halve the round-trip length for one-way runs
  const effectiveLength = isOneWay ? totalRoundTripMeters / 2 : totalRoundTripMeters;
  const ambientDerating = getAmbientTempDerating(ambientTempC, insulationType);
  const effectiveAmps = Math.ceil(amps / ambientDerating);

  const result = useMemo(() => {
    if (!amps || !totalRoundTripMeters) return null;
    return recommendCable(effectiveAmps, effectiveLength, systemVoltage, insulationType, installMethods, regionCode);
  }, [effectiveAmps, effectiveLength, systemVoltage, insulationType, installMethods, regionCode]);

  const fuseSize = useMemo(() => amps ? recommendFuse(amps, regionCode) : null, [amps, regionCode]);
  const fuseTypeRec = useMemo(() => fuseSize ? recommendFuseType(fuseSize, isLithium, regionCode) : null, [fuseSize, isLithium, regionCode]);

  const activeInstall = INSTALL_METHODS.find((m) => m.id === installMethods[0]) ?? INSTALL_METHODS[0];
  // Compute combined derating
  let combinedDerating = 1.0;
  for (const mId of installMethods) {
    const m = INSTALL_METHODS.find((x) => x.id === mId);
    if (m) combinedDerating *= m.deratingFactor;
  }
  const activeInsulation = INSULATION_TYPES.find((i) => i.id === insulationType)!;

  const installDerating = combinedDerating;

  const palette = usePalette();
  const build = palette.build;
  const learn = palette.learn;

  const dropColor = result
    ? result.voltDropPct <= 2 ? "text-[var(--color-success)]"
    : result.voltDropPct <= 3 ? "text-[var(--color-warning)]"
    : "text-[var(--color-danger)]"
    : "text-[var(--color-ink-primary)]";

  // Fuse count based on topology
  const fuseCount = topology === "battery-direct" || topology === "busbar-same-gauge" ? 1 : 2;
  const fuseLocation = topology === "battery-direct"
    ? `at the battery terminal (${isMarine ? "within 180mm — ABYC E-11" : "within 300mm"})`
    : topology === "busbar-same-gauge"
    ? `at the battery terminal (covers the whole run — ${isMarine ? "within 180mm" : "within 300mm"})`
    : `one at the battery (${isMarine ? "180mm" : "300mm"}), one at the busbar`;

  // Surge amps for motor loads
  const surgeAmps = isMotorLoad ? Math.round(amps * 4) : null;

  return (
    <div className="space-y-4">

      {/* ── AI explanation banner ── */}
      {explanation && (
        <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl p-4 flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: hexAlpha(build, 0.12) }}>
            <i className="ri-sparkling-line text-sm" style={{ color: build }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: build }}>Plain-English Summary</p>
            <p className="text-xs text-[var(--color-ink-secondary)] leading-relaxed">{explanation}</p>
            <div className="flex items-center gap-3 mt-2.5">
              <button onClick={onRedo} className="flex items-center gap-1.5 text-[10px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-secondary)] cursor-pointer transition-colors">
                <i className="ri-refresh-line text-xs" /> Start over
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Marine mode banner ── */}
      {isMarine && (
        <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: hexAlpha(learn, 0.08), border: `1px solid ${hexAlpha(learn, 0.25)}` }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: hexAlpha(learn, 0.15) }}>
            <i className="ri-ship-line text-sm" style={{ color: learn }} />
          </div>
          <div>
            <p className="text-[10px] font-bold mb-1" style={{ color: learn }}>Marine mode applied</p>
            <p className="text-[10px] leading-relaxed" style={{ color: learn, opacity: 0.8 }}>
              Fuse placement: within 180mm (7&quot;) of the positive terminal.
              {isCriticalCircuit ? " Critical circuit — 3% max voltage drop." : " Non-critical circuit — 3% max voltage drop."}
              {" "}Tinned marine cable recommended. Dedicated negative cables required — no chassis earth.
            </p>
          </div>
        </div>
      )}

      {/* ── Config summary strip ── */}
      <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl px-4 py-3 flex items-center gap-2 flex-wrap">
        <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--color-ink-muted)]">Config:</span>
        <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: hexAlpha(build, 0.10), borderColor: hexAlpha(build, 0.25), color: build }}>{systemVoltage}V · {isLithium ? "LiFePO4" : "AGM"}</span>
        <span className="text-[10px] bg-[var(--color-surface)] text-[var(--color-ink-secondary)] border border-[var(--color-surface-border)] px-2.5 py-1 rounded-full font-semibold">
          <i className={`${activeInstall.icon} mr-1`} />{activeInstall.shortLabel} ×{installDerating}
        </span>
        <span className="text-[10px] bg-[var(--color-surface)] text-[var(--color-ink-secondary)] border border-[var(--color-surface-border)] px-2.5 py-1 rounded-full font-semibold">{activeInsulation.label} {activeInsulation.tempRating}</span>
        <span className="text-[10px] bg-[var(--color-surface)] text-[var(--color-ink-secondary)] border border-[var(--color-surface-border)] px-2.5 py-1 rounded-full font-semibold">{amps}A · {totalRoundTripMeters.toFixed(1)}m circuit</span>
        {isBidirectional && <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>Bidirectional</span>}
        {isMarine && <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: hexAlpha(learn, 0.10), borderColor: hexAlpha(learn, 0.25), color: learn }}>ABYC E-11</span>}
      </div>

      {/* ── Advanced derating controls ── */}
      <div className="border rounded-2xl p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Advanced Options</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Ambient temperature derating */}
          <div>
            <label className="flex items-center gap-1 text-[10px] font-semibold text-[var(--color-ink-secondary)] mb-2">
              Ambient temperature
              <FieldTooltip text="Cable ampacity drops in hot environments. An engine bay can reach 45–55°C. This applies IEC 60364-5-52 temperature correction factors on top of the installation method derating." />
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {[25, 35, 45, 55].map((t) => (
                <button key={t} onClick={() => setAmbientTempC(t)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap border ${ambientTempC === t ? "border-[color-mix(in_srgb,var(--color-warning)_50%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] text-[var(--color-warning)]" : "border-[var(--color-surface-border)] bg-[var(--color-surface-subtle)] text-[var(--color-ink-muted)]"}`}>
                  {t}°C
                </button>
              ))}
            </div>
            {ambientTempC > 30 && (
              <p className="text-[9px] mt-1.5" style={{ color: "var(--color-warning)" }}>
                {getAmbientTempLabel(ambientTempC)} — derating ×{ambientDerating.toFixed(2)} → effective {effectiveAmps}A
              </p>
            )}
          </div>

          {/* One-way toggle */}
          <div>
            <label className="flex items-center gap-1 text-[10px] font-semibold text-[var(--color-ink-secondary)] mb-2">
              Cable run type
              <FieldTooltip text="If you entered the one-way cable length (not round-trip), enable this toggle. The tool normally expects the total round-trip length (positive + negative run). Enable this if you only measured one direction." />
            </label>
            <div className="flex items-center gap-1 rounded-xl p-1 w-fit border border-[var(--color-surface-border)] bg-[var(--color-surface)]">
              <button onClick={() => setIsOneWay(false)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${!isOneWay ? "bg-[var(--color-card)] shadow-sm" : ""}`}
              style={{ color: !isOneWay ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                Round-trip
              </button>
              <button onClick={() => setIsOneWay(true)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${isOneWay ? "bg-[var(--color-card)] shadow-sm" : ""}`}
              style={{ color: isOneWay ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                One-way only
              </button>
            </div>
            {isOneWay && (
              <p className="text-[9px] mt-1.5" style={{ color: "var(--color-warning)" }}>
                One-way mode: using {(totalRoundTripMeters / 2).toFixed(1)}m (half of {totalRoundTripMeters.toFixed(1)}m entered)
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* ── Left: load + cable ── */}
        <div className="space-y-4">

          {/* Load summary */}
          <div className="border rounded-2xl p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Load Summary</p>
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: hexAlpha(build, 0.12) }}>
                <i className="ri-plug-2-line text-base" style={{ color: build }} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{componentLabel ?? deviceLabel}</p>
                {systemName && <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>From: {systemName}</p>}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl px-2 py-2 text-center" style={{ background: "var(--color-surface-subtle)" }}>
                <p className="text-[8px] uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>DC Current</p>
                <p className="text-sm font-bold" style={{ color: build }}>{amps}A</p>
              </div>
              <div className="rounded-xl px-2 py-2 text-center" style={{ background: "var(--color-surface-subtle)" }}>
                <p className="text-[8px] uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>DC Power</p>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{Math.round(amps * systemVoltage)}W</p>
              </div>
              <div className="rounded-xl px-2 py-2 text-center" style={{ background: "var(--color-surface-subtle)" }}>
                <p className="text-[8px] uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>Circuit</p>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{totalRoundTripMeters.toFixed(1)}m</p>
              </div>
            </div>
            {watts && (
              <p className="text-[9px] text-[var(--color-ink-muted)] mt-2">
                {watts}W ÷ {systemVoltage}V ÷ 0.9 efficiency = {amps}A DC
              </p>
            )}
          </div>

          {/* Cable result */}
          {result && (
            <div className="border rounded-2xl p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Recommended Cable</p>
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0 ${result.adequate ? "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]"}`}>
                  <i className={`ri-git-branch-line text-xl ${result.adequate ? "text-[var(--color-success)]" : "text-[var(--color-danger)]"}`} />
                </div>
                <div>
                  <p className="text-base font-extrabold text-[var(--color-ink-primary)]">{result.cable.nativeSize}</p>
                  <p className="text-[10px] mt-0.5 text-[var(--color-ink-muted)]">
                    Base: {result.cable.ampsFreeAir}A
                    {activeInstall.id !== "free-air" && (
                      <> · Derated: <span className="font-bold" style={{ color: "var(--color-warning)" }}>{result.deratedAmps}A</span></>
                    )}
                  </p>
                  {isMarine && (
                    <p className="text-[9px] mt-0.5" style={{ color: learn }}>Tinned marine cable recommended (ABYC E-11)</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className="bg-[var(--color-surface)] rounded-xl px-2.5 py-2.5 text-center">
                  <p className="text-[8px] uppercase tracking-widest mb-1 text-[var(--color-ink-muted)] flex items-center justify-center gap-1">
                    Volt Drop <FieldTooltip text="How many volts are lost across the cable. Target: under 3% of system voltage." />
                  </p>
                  <p className={`text-base font-bold ${dropColor}`}>{result.voltDrop.toFixed(2)}V</p>
                  <p className="text-[8px] mt-0.5 text-[var(--color-ink-muted)]">at {amps}A</p>
                </div>
                <div className="bg-[var(--color-surface)] rounded-xl px-2.5 py-2.5 text-center">
                  <p className="text-[8px] uppercase tracking-widest mb-1 text-[var(--color-ink-muted)] flex items-center justify-center gap-1">
                    Drop % <FieldTooltip text="Under 2% is excellent. 2–3% is acceptable. Over 3% means the cable is too small." />
                  </p>
                  <p className={`text-base font-bold ${dropColor}`}>{result.voltDropPct.toFixed(1)}%</p>
                  <p className="text-[8px] mt-0.5 text-[var(--color-ink-muted)]">target ≤ {isMarine && isCriticalCircuit ? "3% (critical)" : isLithium ? "3%" : "2.5%"}</p>
                </div>
              </div>

              {/* What your device actually sees */}
              <div className="rounded-xl px-3 py-2.5 mb-2" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>What your device actually sees</p>
                <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  At {systemVoltage}V nominal, your device receives approximately <strong className="text-[var(--color-ink-primary)]">{(systemVoltage - result.voltDrop).toFixed(2)}V</strong> under full load.
                  {isLithium
                    ? ` LiFePO4 batteries hold voltage well — at ${(systemVoltage - result.voltDrop).toFixed(2)}V your device is well within its operating range.`
                    : ` AGM batteries sag under load — the actual voltage at your device may be lower than this. Keep drop under 2.5% for AGM systems.`}
                </p>
              </div>

              {!result.adequate && (
                <div className="rounded-xl px-3 py-2.5 mb-2" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  <div className="flex items-start gap-2">
                    <i className="ri-error-warning-line text-[var(--color-danger)] text-xs mt-0.5 flex-shrink-0" />
                    <p className="text-[10px] text-[var(--color-danger)] leading-relaxed">Even the largest standard cable exceeds 3% drop. Consider upgrading to a 24V system or shortening the cable run.</p>
                  </div>
                </div>
              )}
              {result.adequate && result.voltDropPct > (isLithium ? 2 : 1.5) && result.voltDropPct <= 3 && (
                <div className="bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-3 py-2.5 mb-2">
                  <div className="flex items-start gap-2">
                    <i className="ri-alert-line text-[var(--color-warning)] text-xs mt-0.5 flex-shrink-0" />
                    <p className="text-[10px] text-[var(--color-warning)] leading-relaxed">
                      Drop is {result.voltDropPct.toFixed(1)}%. Acceptable but consider going one size up{!isLithium ? " — AGM batteries sag more under load" : " for sensitive electronics"}.
                    </p>
                  </div>
                </div>
              )}
              {result.adequate && result.voltDropPct <= (isLithium ? 2 : 1.5) && (
                <div className="bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl px-3 py-2.5 mb-2">
                  <div className="flex items-start gap-2">
                    <i className="ri-checkbox-circle-line text-[var(--color-success)] text-xs mt-0.5 flex-shrink-0" />
                    <p className="text-[10px] text-[var(--color-success)] leading-relaxed">Excellent — under {isLithium ? "2%" : "1.5%"} drop. This cable is well-suited for this run.</p>
                  </div>
                </div>
              )}

              {/* Motor surge warning */}
              {isMotorLoad && surgeAmps && (
                <div className="bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-3 py-2.5 mb-2">
                  <div className="flex items-start gap-2">
                    <i className="ri-flashlight-line text-[var(--color-warning)] text-xs mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold text-[var(--color-warning)] mb-0.5">Motor startup surge</p>
                      <p className="text-[10px] text-[var(--color-warning)]/80 leading-relaxed">
                        Motors draw ~{surgeAmps}A on startup (4× running current). The cable handles this briefly — but consider going one size up if you start large motors frequently.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Intermittent note */}
              {isIntermittent && (
                <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 mb-2">
                  <div className="flex items-start gap-2">
                    <i className="ri-time-line text-[var(--color-ink-muted)] text-xs mt-0.5 flex-shrink-0" />
                    <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                      Intermittent use: this cable is sized for continuous current. For short-duration loads, you could go one size smaller — but sizing for continuous is always the safer choice.
                    </p>
                  </div>
                </div>
              )}

              {/* Termination note */}
              <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <i className="ri-tools-line text-[var(--color-ink-muted)] text-xs mt-0.5 flex-shrink-0" />
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                    <strong className="text-[var(--color-ink-secondary)]">Terminations matter as much as cable size.</strong> Use correctly sized compression-crimped {isMarine ? "tinned copper" : ""} lugs. Torque connections to the manufacturer&apos;s specification.
                    {isBidirectional && " Bidirectional current causes thermal cycling — check connections annually."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Parallel cable suggestion from recommendation engine */}
          {result?.parallelAlternative && (
            <div className="rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
                  <i className="ri-git-branch-line text-sm" style={{ color: "var(--color-warning)" }} />
                </div>
                <div>
                  <p className="text-xs font-bold mb-1" style={{ color: "var(--color-warning)" }}>
                    Parallel Cable Alternative
                  </p>
                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-warning)", opacity: 0.9 }}>
                    {result.parallelAlternative.note}
                  </p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}>
                      {result.parallelAlternative.adequate ? "✓ Adequate" : "⚠ Still marginal"} — {result.parallelAlternative.voltDropPct.toFixed(1)}% drop
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Fallback generic parallel suggestion for high current */}
          {result && amps >= 200 && !result.parallelAlternative && result.adequate && (
            <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: hexAlpha(build, 0.10) }}>
                  <i className="ri-git-branch-line text-sm" style={{ color: build }} />
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink-primary)] mb-1">Consider parallel cables</p>
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                    At {amps}A, running two smaller cables in parallel is often better than one very large cable — easier to route, more flexible, and cheaper. Two 2/0 AWG cables in parallel carry the same current as one 4/0 AWG cable.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Right: fuse + tips ── */}
        <div className="space-y-4">

          {/* Fuse result */}
          {fuseSize && fuseTypeRec && (
            <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3 text-[var(--color-ink-muted)]">Recommended Fuse</p>

              {/* Fuse count banner */}
              <div className={`flex items-center gap-2.5 mb-3 px-3 py-2.5 rounded-xl border ${fuseCount === 2 ? "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"}`}>
                <i className={`ri-flashlight-line text-sm ${fuseCount === 2 ? "text-[var(--color-warning)]" : "text-[var(--color-success)]"}`} />
                <div>
                  <p className={`text-[10px] font-bold ${fuseCount === 2 ? "text-[var(--color-warning)]" : "text-[var(--color-success)]"}`}>
                    {fuseCount === 1 ? "1 fuse required" : "2 fuses required"}
                  </p>
                  <p className={`text-[9px] ${fuseCount === 2 ? "text-[var(--color-warning)]/70" : "text-[var(--color-success)]/70"}`}>{fuseLocation}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] flex-shrink-0">
                  <i className="ri-flashlight-line text-[var(--color-warning)] text-xl" />
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-[var(--color-warning)]">{fuseSize}A</p>
                  <p className="text-[10px] mt-0.5 text-[var(--color-ink-muted)]">125% of {amps}A → next standard size</p>
                  <p className="text-[9px] text-[var(--color-ink-muted)]">The 125% rule gives headroom for brief current spikes</p>
                </div>
              </div>

              <div className="bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl px-3 py-2.5 mb-2.5">
                <div className="flex items-center gap-2 mb-1">
                  <i className="ri-shield-check-line text-[var(--color-warning)] text-xs" />
                  <p className="text-[10px] font-bold text-[var(--color-warning)]">Fuse Type: {fuseTypeRec.type}</p>
                </div>
                <p className="text-[10px] text-[var(--color-warning)]/80 leading-relaxed mb-1">{fuseTypeRec.whenToUse}</p>
                <p className="text-[10px] text-[var(--color-warning)]/60">{fuseTypeRec.ampRange} · {fuseTypeRec.voltageRating} · {fuseTypeRec.interruptRatingDC}</p>
              </div>

              {fuseTypeRec.caution && (
                <div className="bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-xl px-3 py-2.5 mb-2.5">
                  <div className="flex items-start gap-2">
                    <i className="ri-shield-check-line text-[var(--color-success)] text-xs mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold text-[var(--color-success)] mb-1">Important</p>
                      <p className="text-[10px] text-[var(--color-success)]/80 leading-relaxed">{fuseTypeRec.caution}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Fuse placement */}
              <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl px-3 py-2.5 mb-2.5">
                <p className="text-[9px] font-bold text-[var(--color-ink-secondary)] uppercase tracking-widest mb-1">Fuse placement</p>
                <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                  {topology === "battery-direct"
                    ? `Install ${isMarine ? "within 180mm (7\") of the positive battery terminal (ABYC E-11)" : "within 300mm (12\") of the positive battery terminal"}. The fuse protects the cable — not the device.`
                    : topology === "busbar-same-gauge"
                    ? `Install ${isMarine ? "within 180mm" : "within 300mm"} of the positive battery terminal. Because the cable is the same gauge throughout, this one fuse protects the whole run.`
                    : `Fuse 1: ${isMarine ? "within 180mm" : "within 300mm"} of the positive battery terminal (protects the main cable). Fuse 2: at the busbar (protects the branch cable to your device). Both are required.`}
                </p>
              </div>

              {/* Why not other fuse types — collapsed */}
              <details className="group">
                <summary className="flex items-center gap-2 cursor-pointer text-[10px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-secondary)] transition-colors list-none">
                  <i className="ri-arrow-right-s-line group-open:rotate-90 transition-transform text-xs" />
                  Fuse type guide &amp; alternatives
                </summary>
                <div className="mt-2 space-y-1.5 pl-4">
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed"><strong className="text-[var(--color-ink-secondary)]">MIDI (30–150A):</strong> Compact bolt-down fuse, 2kA DC interrupt. Suitable for MPPT outputs, DC-DC chargers, and branch circuits. NOT suitable for main LiFePO4 battery cables — 2kA interrupt is insufficient for a lithium short-circuit fault.</p>
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed"><strong className="text-[var(--color-ink-secondary)]">ANL (80–500A):</strong> Bolt-down fuse, ~2–2.7kA DC interrupt. Widely available. Fine for AGM/lead-acid main cables and lithium branch circuits. Same caution as MIDI for LiFePO4 main battery cables above 80A.</p>
                  {isLithium && (
                    <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed"><strong className="text-[var(--color-ink-secondary)]">Class T (recommended for LiFePO4 main cables):</strong> 20,000A DC interrupt rating. The only commercially available fuse type rated to safely clear a lithium battery short-circuit. If this run is the main battery-to-inverter cable, upgrade to Class T.</p>
                  )}
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed"><strong className="text-[var(--color-ink-secondary)]">MEGA (100–500A):</strong> Compact alternative to ANL for high-current runs. Same 2kA DC interrupt limitation. Not for LiFePO4 main battery cables.</p>
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed"><strong className="text-[var(--color-ink-secondary)]">Blade fuses (ATO/ATC) — NOT for power wiring:</strong> Blade fuses are for small accessories only (≤40A: lighting, USB, 12V sockets). The plastic housing can melt at higher currents. Never use on battery, inverter, MPPT, or DC-DC runs.</p>
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed"><strong className="text-[var(--color-ink-secondary)]">AC circuit breakers — NEVER for DC:</strong> AC breakers will not extinguish a DC arc. DC arcs sustain themselves at much lower voltages. Always use DC-rated fuses or DC-rated circuit breakers.</p>
                </div>
              </details>
            </div>
          )}

          {/* Topology-specific notes */}
          {topology === "busbar-smaller-branch" && (
            <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] flex-shrink-0">
                  <i className="ri-git-branch-line text-[var(--color-warning)] text-sm" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink-primary)] mb-1">Your main battery-to-busbar cable</p>
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                    We&apos;ve sized the branch cable from your busbar to your {deviceLabel}. Your main battery-to-busbar cable is a separate calculation — it needs to handle the total of all loads on the busbar combined.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Alternator cable note */}
          {deviceType === "dcdc" && (
            <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[var(--color-surface)] flex-shrink-0">
                  <i className="ri-car-line text-[var(--color-ink-secondary)] text-sm" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink-primary)] mb-1">Don&apos;t forget the alternator cable</p>
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                    This calculation sizes the DC-DC charger output cable (to your leisure battery). The input cable from your alternator to the DC-DC charger is a separate run — use the &quot;Alternator → DC-DC Input&quot; device type to size that cable.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Chassis negative note */}
          {chassisNegative && (
            <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[var(--color-surface)] flex-shrink-0">
                  <i className="ri-car-line text-[var(--color-ink-secondary)] text-sm" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink-primary)] mb-1">Chassis earth — check your bond</p>
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                    Your chassis earth bond carries the full return current. Make sure it&apos;s a dedicated cable sized for the DC-DC charger current. A corroded or undersized earth bond adds resistance to the whole circuit.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Negative cable reminder */}
          {!chassisNegative && (
            <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[var(--color-surface)] flex-shrink-0">
                  <i className="ri-git-branch-line text-[var(--color-ink-secondary)] text-sm" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink-primary)] mb-1">Negative cable — same size as positive</p>
                  <p className="text-[10px] text-[var(--color-ink-secondary)] leading-relaxed">
                    Your negative cable carries exactly the same current as the positive. Size it identically — {result?.cable.nativeSize ?? "the same cable"}. A common mistake is undersizing the negative because &quot;it&apos;s just the return.&quot;
                    {isMarine && " Marine installations require dedicated negative cables — no chassis earth (ABYC E-11)."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Quick summary */}
          {result && fuseSize && fuseTypeRec && (
            <div className="rounded-2xl p-4 border" style={{ background: `linear-gradient(135deg, ${hexAlpha(build, 0.06)}, white)`, borderColor: hexAlpha(build, 0.20) }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: build }}>Quick Summary</p>
                <button
                  onClick={() => {
                    const text = [
                      `Cable & Fuse Result — ${componentLabel ?? deviceLabel}`,
                      `Cable: ${result.cable.nativeSize}`,
                      `Fuse: ${fuseSize}A ${fuseTypeRec.type}`,
                      `Volt drop: ${result.voltDrop.toFixed(2)}V (${result.voltDropPct.toFixed(1)}%)`,
                      `Device sees: ${(systemVoltage - result.voltDrop).toFixed(2)}V at full load`,
                      `System: ${systemVoltage}V · ${amps}A · ${Math.round(amps * systemVoltage)}W`,
                      ambientTempC > 30 ? `Ambient temp derating: ${ambientTempC}°C (×${ambientDerating.toFixed(2)})` : "",
                    ].filter(Boolean).join("\n");
                    navigator.clipboard.writeText(text).then(() => {
                      setCopyDone(true);
                      setTimeout(() => setCopyDone(false), 2500);
                    });
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                  style={copyDone
                    ? { borderColor: "color-mix(in srgb, var(--color-success) 30%, transparent)", background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)" }
                    : { borderColor: "var(--color-surface-border)", background: "var(--color-surface)", color: "var(--color-ink-muted)" }
                  }
                >
                  <i className={copyDone ? "ri-checkbox-circle-line text-xs" : "ri-clipboard-line text-xs"} />
                  {copyDone ? "Copied!" : "Copy result"}
                </button>
              </div>
              <div className="space-y-2">
                {[
                  { label: "Cable", value: result.cable.nativeSize, icon: "ri-git-branch-line" },
                  { label: "Fuse", value: `${fuseSize}A ${fuseTypeRec.type}`, icon: "ri-flashlight-line" },
                  { label: "Fuses", value: `${fuseCount} fuse${fuseCount > 1 ? "s" : ""} — ${fuseLocation}`, icon: "ri-map-pin-line" },
                  { label: "Volt drop", value: `${result.voltDrop.toFixed(2)}V (${result.voltDropPct.toFixed(1)}%)`, icon: "ri-arrow-down-line" },
                  { label: "Device sees", value: `${(systemVoltage - result.voltDrop).toFixed(2)}V at full load`, icon: "ri-plug-2-line" },
                  { label: "System", value: `${systemVoltage}V · ${amps}A · ${Math.round(amps * systemVoltage)}W`, icon: "ri-battery-2-charge-line" },
                  ...(isMarine ? [{ label: "Standard", value: "ABYC E-11", icon: "ri-ship-line" }] : []),
                ].map(({ label, value, icon }) => (
                  <div key={label} className="flex items-center gap-2.5">
                    <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: hexAlpha(build, 0.12) }}>
                      <i className={`${icon} text-[10px]`} style={{ color: build }} />
                    </div>
                    <span className="text-[10px] w-16 flex-shrink-0 text-[var(--color-ink-muted)]">{label}</span>
                    <span className="text-[10px] font-bold text-[var(--color-ink-primary)]">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Save button */}
          {result && fuseSize && (
            <button
              onClick={onSave}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              style={{ background: learn }}
            >
              <i className="ri-save-line" /> Save this cable run to my rig
            </button>
          )}
        </div>
      </div>

      {/* ── Traffic light table ── */}
      {result && (
        <div className="bg-[var(--color-card)] border border-[var(--color-surface-border)] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--color-surface-border)]">
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-ink-secondary)]">All Cable Sizes — Traffic Light</p>
            <p className="text-[10px] mt-0.5 text-[var(--color-ink-muted)]">
              {amps}A over {totalRoundTripMeters.toFixed(1)}m at {systemVoltage}V · {activeInsulation.label} {activeInsulation.tempRating} · {activeInstall.shortLabel} (×{installDerating})
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[480px]">
              <thead>
                <tr className="border-b border-[var(--color-surface-border)]">
                  <th className="text-left px-4 py-3 font-semibold text-[var(--color-ink-secondary)]">Cable</th>
                  <th className="text-left px-4 py-3 font-semibold text-[var(--color-ink-secondary)]">Max A (derated)</th>
                  <th className="text-left px-4 py-3 font-semibold text-[var(--color-ink-secondary)]">Volt Drop</th>
                  <th className="text-left px-4 py-3 font-semibold text-[var(--color-ink-secondary)]">Drop %</th>
                  <th className="text-left px-4 py-3 font-semibold text-[var(--color-ink-secondary)]">Rating</th>
                </tr>
              </thead>
              <tbody>
                {getCableSizesForRegion(regionCode).map((c: ManufacturerCableSize, idx: number) => {
                  const rating = getCableRating(c, amps, totalRoundTripMeters, systemVoltage, insulationType, installMethods[0] ?? "bundled", regionCode);
                  const cfg = RATING_CONFIG[rating];
                  const isRecommended = result.cable.nativeSize === c.nativeSize;
                  const resistanceOhms = c.resistanceOhmPerM * totalRoundTripMeters;
                  const vDrop = rating !== "overload" ? amps * resistanceOhms : null;
                  const vDropPct = vDrop !== null ? (vDrop / systemVoltage) * 100 : null;
                  const installCfg = INSTALL_METHODS.find((m) => m.id === (installMethods[0] ?? "bundled")) ?? INSTALL_METHODS[0];
                  const baseAmps = c.ampsFreeAir;
                  const deratedAmps = Math.floor(baseAmps * installCfg.deratingFactor);
                  return (
                    <tr key={c.nativeSize} className={`border-b border-stone-50 ${isRecommended ? "" : ""}`} style={isRecommended ? { background: hexAlpha(build, 0.06) } : {}}>
                      <td className="px-4 py-2.5 font-bold" style={isRecommended ? { color: build } : { color: "var(--color-ink)" }}>
                        {c.nativeSize}
                        {isRecommended && <span className="ml-2 text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: hexAlpha(build, 0.15), color: build }}>REC</span>}
                      </td>
                      <td className={`px-4 py-2.5 ${rating === "overload" ? "text-[var(--color-danger)]" : "text-[var(--color-ink-secondary)]"}`}>
                        {deratedAmps}A
                        {activeInstall.id !== "free-air" && <span className="text-[9px] ml-1 text-[var(--color-ink-muted)]">(base {baseAmps}A)</span>}
                      </td>
                      <td className={`px-4 py-2.5 font-semibold ${cfg.color}`}>{vDrop !== null ? `${vDrop.toFixed(2)}V` : "—"}</td>
                      <td className={`px-4 py-2.5 font-semibold ${cfg.color}`}>{vDropPct !== null ? `${vDropPct.toFixed(1)}%` : "—"}</td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${cfg.bg} ${cfg.border} ${cfg.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                          {rating === "overload" ? "Overload" : cfg.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-[var(--color-surface-border)] flex items-center gap-5 flex-wrap">
            {[
              { dot: "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0", label: "Excellent — ≤2% drop" },
              { dot: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0", label: "Acceptable — 2–3% drop" },
              { dot: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0", label: "Too small — >3% drop" },
              { dot: "bg-[color-mix(in_srgb,var(--color-danger)_80%,transparent)]", label: "Overload — exceeds max amps" },
            ].map(({ dot, label }) => (
              <div key={label} className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${dot}`} />
                <span className="text-[10px] text-[var(--color-ink-muted)]">{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Liability disclaimer ── */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-2xl p-5">
        <div className="flex items-start gap-3 mb-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-stone-200 flex-shrink-0 mt-0.5">
            <i className="ri-shield-check-line text-sm text-[var(--color-ink-secondary)]" />
          </div>
          <div>
            <p className="text-xs font-bold mb-1 text-[var(--color-ink-secondary)]">How these numbers are calculated</p>
            <p className="text-[10px] leading-relaxed text-[var(--color-ink-secondary)]">
              Cable ampacity ratings are based on <strong className="text-[var(--color-ink-secondary)]">{standards}</strong> for single-core copper conductors.
              {isMarine && <> Marine installations follow <strong className="text-[var(--color-ink-secondary)]">ABYC E-11</strong> standards including tinned copper cable, 180mm fuse placement, and dedicated negative conductors.</>}
              {" "}Installation method derating factors are derived from AS/NZS 3008.1 Table 22 and IEC 60364-5-52. Fuse sizing follows the 125% continuous current rule. Voltage drop is calculated using V = I × R over the full circuit length.
            </p>
          </div>
        </div>
        <div className="pt-3 border-t border-[var(--color-surface-border)]">
          <p className="text-[10px] leading-relaxed text-[var(--color-ink-muted)]">
            <strong className="text-[var(--color-ink-secondary)]">Important disclaimer:</strong> These results are a guide based on standard electrical engineering principles and are intended to help you understand the requirements for your installation. They are <strong className="text-[var(--color-ink-secondary)]">not a substitute for advice from a qualified {isMarine ? "marine electrician" : "auto-electrician, marine electrician, or licensed electrical contractor"}</strong>. Always have your wiring checked by a qualified professional before use. DIY Off-Grid Advisor accepts no liability for installations made based on these calculations.
          </p>
        </div>
      </div>
    </div>
  );
}
