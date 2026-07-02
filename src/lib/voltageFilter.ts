/**
 * voltageFilter.ts — Single source of truth for system-voltage compatibility checks.
 *
 * Rules:
 *   - Solar panels, accessories, monitoring: always compatible (NULL = no restriction)
 *   - Batteries, inverters, MPPTs, DC-DC chargers: must have the system voltage in
 *     their supported_system_voltages array
 *   - Empty array {} means "compatible with nothing" (rare, used for uncurated items)
 */

const VOLTAGE_SENSITIVE_CATEGORIES = new Set([
  "battery",
  "inverter",
  "mppt_charger",
  "charge_controller",
  "dc_dc_charger",
  "inverter_charger",
]);

export interface VoltageCompatibleProduct {
  category: string;
  supported_system_voltages: number[] | null;
}

/**
 * Check if a product is compatible with a given system voltage.
 *
 * @returns true if compatible, false if incompatible, undefined if voltage is not specified
 */
export function isVoltageCompatible(
  product: VoltageCompatibleProduct,
  systemVoltage?: number | null,
): boolean {
  if (!systemVoltage) return true;
  if (!VOLTAGE_SENSITIVE_CATEGORIES.has(product.category)) return true;

  // NULL = no restriction (solar panels, accessories, monitoring)
  if (product.supported_system_voltages === null) return true;

  // Empty array = explicitly compatible with nothing (uncurated / placeholder)
  if (product.supported_system_voltages.length === 0) return false;

  return product.supported_system_voltages.includes(systemVoltage);
}

/**
 * Filter an array of products by system voltage compatibility.
 */
export function filterByVoltage<T extends VoltageCompatibleProduct>(
  products: T[],
  systemVoltage?: number | null,
): T[] {
  if (!systemVoltage) return products;
  return products.filter((p) => isVoltageCompatible(p, systemVoltage));
}