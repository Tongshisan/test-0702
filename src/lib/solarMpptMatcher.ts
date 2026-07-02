import type { SolarPanelProduct, MpptProduct, WiringConfig, WiringMode } from "./solarEngine";

export interface MpptMatchResult {
  mppt: MpptProduct | null;
  config: string;
  seriesCount: number;
  parallelCount: number;
  stringVoc: number;
  stringVocCold: number;
  totalCurrent: number;
  reason: string;
}

export function findBestMppt(
  panel: SolarPanelProduct,
  qty: number,
  wiring: WiringConfig,
  systemVoltage: 12 | 24,
  mppts: MpptProduct[],
): MpptMatchResult {
  const seriesCount = wiring.seriesPerString;
  const parallelCount = wiring.stringsInParallel;

  const panelVoc = panel.vocV || panel.wattPeakWp / 10;
  const panelVmp = panel.vmpV || panel.wattPeakWp / 8;
  const panelIsc = panel.iscA || panel.wattPeakWp / Math.max(panelVmp, 1);

  const stringVoc = panelVoc * seriesCount;
  const stringVocCold = stringVoc * 1.15;
  const totalCurrent = panelIsc * parallelCount;

  const matches = mppts.filter((m) => {
    const maxV = m.maxPvVoltageV || 0;
    const maxA = m.mpptChargeCurrentA || 0;
    return maxV > stringVocCold * 1.05 && maxA > totalCurrent * 1.1;
  });

  matches.sort((a, b) => {
    const aScore =
      (a.maxPvVoltageV || 999) / stringVocCold +
      (a.mpptChargeCurrentA || 999) / totalCurrent;
    const bScore =
      (b.maxPvVoltageV || 999) / stringVocCold +
      (b.mpptChargeCurrentA || 999) / totalCurrent;
    return aScore - bScore;
  });

  const bestMatch = matches[0] || null;

  let config = `${seriesCount}S${parallelCount}P`;
  if (seriesCount === 1 && parallelCount === 1) config = "Single panel";
  else if (seriesCount === 1) config = `${parallelCount}× parallel`;
  else if (parallelCount === 1) config = `${seriesCount}× series`;

  const reason = bestMatch
    ? `${bestMatch.brand} ${bestMatch.modelName} fits ${stringVocCold.toFixed(1)}V cold Voc and ${totalCurrent.toFixed(1)}A`
    : `No matching MPPT found for ${stringVocCold.toFixed(1)}V / ${totalCurrent.toFixed(1)}A — enter custom specs`;

  return {
    mppt: bestMatch,
    config,
    seriesCount,
    parallelCount,
    stringVoc,
    stringVocCold,
    totalCurrent,
    reason,
  };
}

export function suggestWiringForVoltage(
  panelVoc: number,
  panelVmp: number,
  qty: number,
  systemVoltage: 12 | 24,
): { mode: WiringMode; series: number; strings: number; reason: string } {
  if (qty <= 1) {
    return { mode: "parallel", series: 1, strings: 1, reason: "Single panel — parallel (only option)" };
  }

  // For 24V systems, try to get Vmp close to 30-40V for good MPPT buck efficiency
  if (systemVoltage === 24) {
    // If 2 panels in series gives Vmp >= 30V, that's ideal
    if (qty >= 2 && panelVmp * 2 >= 28) {
      const series = 2;
      const strings = Math.ceil(qty / series);
      return {
        mode: strings > 1 ? "series_parallel" : "series",
        series,
        strings,
        reason: `2S for 24V system — Vmp ≈ ${(panelVmp * 2).toFixed(1)}V, good MPPT headroom`,
      };
    }
    // If panel Vmp is already high (e.g., 24V panels), single might work
    if (panelVmp >= 28) {
      return {
        mode: "parallel",
        series: 1,
        strings: qty,
        reason: `Parallel — panel Vmp ${panelVmp.toFixed(1)}V is already high enough for 24V`,
      };
    }
  }

  // For 12V systems, Vmp should be 17-20V ideally
  if (systemVoltage === 12) {
    // If a single panel Vmp is already 17V+, parallel is best
    if (panelVmp >= 17) {
      return {
        mode: "parallel",
        series: 1,
        strings: qty,
        reason: `Parallel — panel Vmp ${panelVmp.toFixed(1)}V is ideal for 12V systems`,
      };
    }
    // Low Vmp panels might need series even for 12V (rare)
    if (panelVmp < 15 && qty >= 2) {
      const series = 2;
      const strings = Math.ceil(qty / series);
      return {
        mode: strings > 1 ? "series_parallel" : "series",
        series,
        strings,
        reason: `2S to raise Vmp from ${panelVmp.toFixed(1)}V to ${(panelVmp * 2).toFixed(1)}V for better MPPT regulation`,
      };
    }
  }

  // Default: parallel for everything else
  return {
    mode: "parallel",
    series: 1,
    strings: qty,
    reason: `Parallel — safe default for ${systemVoltage}V systems`,
  };
}