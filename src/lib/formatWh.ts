/**
 * formatWh.ts — Unified energy/power formatting across the app
 *
 * Rules:
 * - Energy (Wh):  < 1000 → "850Wh"  |  ≥ 1000 → "2.914kWh" (3 decimal places)
 * - Power (W):    always "W" suffix, comma delimiter for ≥ 1,000 → "1,200W"
 */

export function formatWh(wh: number): string {
  if (wh < 1000) {
    return `${Math.round(wh).toLocaleString()}Wh`;
  }
  return `${(wh / 1000).toFixed(3)}kWh`;
}

export function formatWatts(watts: number): string {
  return `${Math.round(watts).toLocaleString()}W`;
}

export function formatAh(ah: number): string {
  return `${Math.round(ah).toLocaleString()}Ah`;
}

export function formatWhOrWatts(value: number, isEnergy: boolean): string {
  return isEnergy ? formatWh(value) : formatWatts(value);
}

/**
 * AnimatedNumber formatter functions — use with <AnimatedNumber formatter={animatedWhFormatter} />
 */
export function animatedWhFormatter(v: number): string {
  if (v < 1000) {
    return `${Math.round(v).toLocaleString()}Wh`;
  }
  return `${(v / 1000).toFixed(3)}kWh`;
}

export function animatedWattsFormatter(v: number): string {
  return `${Math.round(v).toLocaleString()}W`;
}

export function animatedWhPrefixFormatter(prefix: string) {
  return (v: number): string => {
    const formatted = animatedWhFormatter(v);
    return `${prefix}${formatted}`;
  };
}

/**
 * Format a range of Wh values (e.g., "850Wh – 1,200Wh" or "0.850kWh – 1.200kWh")
 * If both are under 1000, use Wh. If both are over 1000, use kWh.
 * If mixed, use Wh for both for consistency.
 */
export function formatWhRange(minWh: number, maxWh: number): string {
  const useKwh = minWh >= 1000 && maxWh >= 1000;
  if (useKwh) {
    return `${(minWh / 1000).toFixed(3)}kWh – ${(maxWh / 1000).toFixed(3)}kWh`;
  }
  return `${Math.round(minWh).toLocaleString()}Wh – ${Math.round(maxWh).toLocaleString()}Wh`;
}

/**
 * Format for display in a sentence — e.g. "Your daily consumption is 2.914kWh"
 */
export function formatWhSentence(wh: number, label: string): string {
  return `${label} ${formatWh(wh)}`;
}

/**
 * Format for charts/graphs — compact with unit on separate line
 */
export function formatWhCompact(wh: number): { value: string; unit: string } {
  if (wh < 1000) {
    return { value: Math.round(wh).toLocaleString(), unit: "Wh" };
  }
  return { value: (wh / 1000).toFixed(3), unit: "kWh" };
}

/**
 * Format for tables — always consistent unit, caller decides
 */
export function formatWhTable(wh: number, forceUnit?: "Wh" | "kWh"): string {
  if (forceUnit === "Wh") return `${Math.round(wh).toLocaleString()}Wh`;
  if (forceUnit === "kWh") return `${(wh / 1000).toFixed(3)}kWh`;
  return formatWh(wh);
}