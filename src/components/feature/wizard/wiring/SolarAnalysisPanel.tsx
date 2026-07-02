/**
 * SolarAnalysisPanel — Slim: 4 core sections only.
 *
 * Kept: health score, loss breakdown, annual yield, recommendations.
 * Removed: battery viability, seasonal comparison matrix, temperature profile,
 *          MPPT warnings, what-if, forecast vs physics.
 */

import { useMemo } from "react";
import type { ArrayDeratingResult } from "@/lib/solarEngine";

// ── Types ─────────────────────────────────────────────────────────────────────

interface SeasonalDerating {
  summer: ArrayDeratingResult;
  year: ArrayDeratingResult;
  winter: ArrayDeratingResult;
  spring: ArrayDeratingResult;
  autumn: ArrayDeratingResult;
}

interface Props {
  derating: ArrayDeratingResult;
  seasonalComparison: SeasonalDerating;
  selectedSeasons: string[];
  seasonProfile: "summer" | "winter" | "year_round" | "spring" | "autumn";
  isMobile: boolean;
  tiltAngle: number | null | undefined;
  mountType: string | null | undefined;
  solarColor: string;
  solarBg: string;
  solarBorder: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function lossSeverityColor(val: number, warn: number, bad: number): string {
  if (val <= 0) return "var(--color-success)";
  if (val < warn) return "var(--color-success)";
  if (val < bad) return "var(--color-warning)";
  return "var(--color-danger)";
}

function lossSeverityBg(val: number, warn: number, bad: number): string {
  if (val <= 0) return "color-mix(in srgb, var(--color-success) 8%, var(--color-card))";
  if (val < warn) return "color-mix(in srgb, var(--color-success) 8%, var(--color-card))";
  if (val < bad) return "color-mix(in srgb, var(--color-warning) 8%, var(--color-card))";
  return "color-mix(in srgb, var(--color-danger) 8%, var(--color-card))";
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function SolarAnalysisPanel({
  derating,
  seasonalComparison,
  selectedSeasons,
  seasonProfile,
  isMobile,
  tiltAngle,
  mountType,
  solarColor,
  solarBg,
  solarBorder,
}: Props) {
  // ── Health score ───────────────────────────────────────────────────────────
  const healthScore = useMemo(() => {
    let score = 100;
    const details: { label: string; pts: number; note: string }[] = [];
    const optimalTilt = derating.notes.optimalTilt;
    const tiltDev = tiltAngle != null ? Math.abs(tiltAngle - optimalTilt) : 30;
    const tiltDeduct = Math.min(20, Math.round(tiltDev * 0.5));
    if (tiltDeduct > 0) { score -= tiltDeduct; details.push({ label: "Tilt", pts: -tiltDeduct, note: `${tiltAngle ?? 0}° vs ${optimalTilt}°` }); }
    else details.push({ label: "Tilt", pts: 0, note: "Near optimal" });
    const azDeduct = !isMobile && derating.azimuthLoss > 0 ? Math.min(10, derating.azimuthLoss) : 0;
    if (azDeduct > 0) { score -= azDeduct; details.push({ label: "Direction", pts: -azDeduct, note: `${derating.azimuthLoss}% azimuth loss` }); }
    else details.push({ label: "Direction", pts: 0, note: isMobile ? "Mobile — no penalty" : "Optimal direction" });
    const tempDeduct = Math.min(15, Math.round(derating.tempLoss * 0.5));
    if (tempDeduct > 0) { score -= tempDeduct; details.push({ label: "Temp", pts: -tempDeduct, note: `Panel ${Math.round(derating.panelTempC)}°C` }); }
    else details.push({ label: "Temp", pts: 0, note: `${Math.round(derating.panelTempC)}°C` });
    const soilDeduct = Math.min(10, derating.soilingLoss);
    if (soilDeduct > 0) { score -= soilDeduct; details.push({ label: "Soiling", pts: -soilDeduct, note: `${derating.soilingLoss}%` }); }
    const ageDeduct = Math.min(10, derating.ageLoss);
    if (ageDeduct > 0) { score -= ageDeduct; details.push({ label: "Age", pts: -ageDeduct, note: `${derating.ageLoss}%` }); }
    const shadeDeduct = Math.min(10, derating.shadeLoss);
    if (shadeDeduct > 0) { score -= shadeDeduct; details.push({ label: "Shade", pts: -shadeDeduct, note: `${derating.shadeLoss}%` }); }
    const sysLoss = derating.inverterLoss + derating.mpptLoss + derating.cableLoss;
    const sysDeduct = sysLoss > 10 ? 5 : sysLoss > 7 ? 3 : 0;
    if (sysDeduct > 0) { score -= sysDeduct; details.push({ label: "System", pts: -sysDeduct, note: `${sysLoss}% losses` }); }
    return { score: Math.max(0, score), details };
  }, [derating, tiltAngle, isMobile]);

  // ── Annual yield ───────────────────────────────────────────────────────────
  const annualYield = useMemo(() => {
    const hasWinter = selectedSeasons.includes("winter");
    const hasSummer = selectedSeasons.includes("summer");
    const isYearRound = selectedSeasons.length === 0 || (hasWinter && hasSummer);
    const summerKwh = seasonalComparison.summer.realisticKwh;
    const winterKwh = seasonalComparison.winter.realisticKwh;
    const yearKwh = seasonalComparison.year.realisticKwh;
    if (isYearRound) {
      const annual = Math.round((summerKwh * 5 * 30 + yearKwh * 2 * 30 + winterKwh * 5 * 30) / 10) * 10;
      return { annual, label: "Year-round", monthlyMin: Math.round(winterKwh * 30), monthlyMax: Math.round(summerKwh * 30) };
    }
    if (hasWinter && !hasSummer) {
      return { annual: Math.round(winterKwh * 5 * 30), label: "Winter season", monthlyMin: null, monthlyMax: null };
    }
    if (hasSummer && !hasWinter) {
      return { annual: Math.round(summerKwh * 5 * 30), label: "Summer season", monthlyMin: null, monthlyMax: null };
    }
    return { annual: Math.round(yearKwh * 365), label: "Year-round (est.)", monthlyMin: Math.round(winterKwh * 30), monthlyMax: Math.round(summerKwh * 30) };
  }, [selectedSeasons, seasonalComparison]);

  // ── Recommendations ────────────────────────────────────────────────────────
  const recommendations = useMemo(() => {
    const recs: string[] = [];
    const optimalTilt = derating.notes.optimalTilt;
    const tiltDev = tiltAngle != null ? Math.abs(tiltAngle - optimalTilt) : 0;
    const seasonLabel = seasonProfile === "winter" ? "winter" : seasonProfile === "summer" ? "summer" : "year-round";
    if (tiltDev > 10) recs.push(`Adjust tilt to ${optimalTilt}° for ${seasonLabel} — recovers tilt loss`);
    if (derating.soilingLoss > 8) recs.push("Clean panels more frequently — heavy soiling is costing significant yield");
    if (derating.ageLoss > 8) recs.push("Panels are significantly aged — consider replacement");
    if (!isMobile && derating.azimuthLoss > 10) recs.push("Panel direction costs significant yield — reorientation would help");
    if (mountType === "flush-bonded" || mountType === "flush-minimal-gap") {
      recs.push("Flush mount creates significant heat — standoff brackets would improve output");
    }
    return recs;
  }, [derating, tiltAngle, seasonProfile, isMobile, mountType]);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-3">

      {/* ① Health score — always visible at top */}
      <div className="rounded-xl px-4 py-3 flex items-center gap-3" style={{ background: solarBg, border: `1px solid ${solarBorder}` }}>
        <div className="relative w-12 h-12 flex-shrink-0">
          <svg viewBox="0 0 36 36" className="w-12 h-12 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--color-border)" strokeWidth="3" />
            <circle
              cx="18" cy="18" r="15.9" fill="none"
              stroke={healthScore.score >= 80 ? "var(--color-success)" : healthScore.score >= 60 ? "var(--color-warning)" : "var(--color-danger)"}
              strokeWidth="3"
              strokeDasharray={`${healthScore.score} 100`}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[11px] font-black" style={{ color: healthScore.score >= 80 ? "var(--color-success)" : healthScore.score >= 60 ? "var(--color-warning)" : "var(--color-danger)" }}>
              {healthScore.score}
            </span>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Config score: {healthScore.score}/100</p>
          <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            {healthScore.score >= 90 ? "Excellent — near optimal for your location"
              : healthScore.score >= 75 ? "Good — minor improvements available"
              : healthScore.score >= 60 ? "Decent — a few factors costing yield"
              : "Multiple issues — see recommendations below"}
          </p>
        </div>
        <div className="flex flex-col gap-0.5 flex-shrink-0">
          {healthScore.details.filter((d) => d.pts < 0).slice(0, 3).map((d) => (
            <span key={d.label} className="text-[8px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-card))", color: "var(--color-warning)" }}>
              {d.label}: {d.pts}
            </span>
          ))}
        </div>
      </div>

      {/* ② Loss breakdown */}
      <div className="rounded-xl p-3" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-bar-chart-grouped-line mr-1" style={{ color: solarColor }} />Loss breakdown
          </p>
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: lossSeverityBg(derating.totalLossPct, 40, 60), color: lossSeverityColor(derating.totalLossPct, 40, 60) }}>
            ~{derating.totalLossPct}% total
          </span>
        </div>
        <div className="space-y-1.5">
          {derating.breakdown.filter((row) => row.val > 0).map((row) => (
            <div key={row.label} className="flex items-center gap-2">
              <span className="text-[9px] font-semibold w-28 flex-shrink-0" style={{ color: "var(--color-ink-muted)" }}>{row.label}</span>
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                <div className="h-full rounded-full" style={{ width: `${Math.min((row.val / Math.max(derating.totalLossPct, 1)) * 100, 100)}%`, background: row.color, opacity: 0.7 }} />
              </div>
              <span className="text-[9px] font-bold w-8 text-right flex-shrink-0" style={{ color: row.color }}>{row.val}%</span>
            </div>
          ))}
          <div className="flex items-center gap-2 pt-1 border-t" style={{ borderColor: "var(--color-border)" }}>
            <span className="text-[9px] font-bold w-28 flex-shrink-0" style={{ color: "var(--color-ink)" }}>Total losses</span>
            <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
              <div className="h-full rounded-full" style={{ width: `${Math.min(derating.totalLossPct, 100)}%`, background: lossSeverityColor(derating.totalLossPct, 40, 60), opacity: 0.85 }} />
            </div>
            <span className="text-[10px] font-black w-8 text-right flex-shrink-0" style={{ color: lossSeverityColor(derating.totalLossPct, 40, 60) }}>{derating.totalLossPct}%</span>
          </div>
        </div>
        <p className="text-[8px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
          {derating.notes.seasonProfile} · {derating.notes.ambientC}°C · Panel {Math.round(derating.panelTempC)}°C · Losses compound multiplicatively.
        </p>
      </div>

      {/* ③ Annual yield estimate */}
      <div className="rounded-xl p-3" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
        <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-calendar-event-line mr-1" style={{ color: solarColor }} />Annual yield ({annualYield.label})
        </p>
        <div className="flex items-center gap-3">
          <div className="rounded-xl p-3 flex-1 text-center" style={{ background: solarBg, border: `1px solid ${solarBorder}` }}>
            <p className="text-xl font-black" style={{ color: solarColor }}>{annualYield.annual}</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>kWh / year</p>
          </div>
          {annualYield.monthlyMin != null && (
            <div className="flex-1 space-y-1.5">
              <div className="rounded-lg p-2 text-center" style={{ background: "color-mix(in srgb, var(--color-season-winter) 8%, var(--color-card))", border: "1px solid var(--color-border)" }}>
                <p className="text-sm font-black" style={{ color: "var(--color-season-winter)" }}>{annualYield.monthlyMin} kWh</p>
                <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>Winter worst</p>
              </div>
              <div className="rounded-lg p-2 text-center" style={{ background: "color-mix(in srgb, var(--color-season-summer) 8%, var(--color-card))", border: "1px solid var(--color-border)" }}>
                <p className="text-sm font-black" style={{ color: "var(--color-season-summer)" }}>{annualYield.monthlyMax} kWh</p>
                <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>Summer best</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ④ Recommendations */}
      {recommendations.length > 0 && (
        <div className="rounded-xl p-3 space-y-1.5" style={{ background: "color-mix(in srgb, var(--color-build) 4%, var(--color-card))", border: "1px solid var(--color-border)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-lightbulb-line mr-1" style={{ color: solarColor }} />{recommendations.length} tip{recommendations.length > 1 ? "s" : ""}
          </p>
          {recommendations.map((rec, i) => (
            <div key={i} className="flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
              <i className="ri-arrow-right-s-line text-xs flex-shrink-0 mt-0.5" style={{ color: solarColor }} />
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{rec}</p>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}