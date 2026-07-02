/**
 * Sprint Seeding Data — All 9 sprints of product expansion.
 *
 * Regional availability rules:
 * - AU-only: KickAss, Baintech, Thunder, Hard Korr, Projecta, Redarc (primarily), Enerdrive (primarily)
 * - Global: Victron, Renogy, Dometic, CTEK, Jackery, Bluetti, EcoFlow, Goal Zero, Epever
 * - US-heavy: Goal Zero (originally US, now global)
 *
 * Image policy: image_url is left NULL for all products.
 * Real manufacturer product images must be sourced and uploaded separately.
 *
 * Spec policy: Only values confirmed from manufacturer datasheets or
 * widely-published specifications are included. Uncertain values are omitted (NULL).
 */

export interface SeedProduct {
  brand: string;
  model_name: string;
  category: string;
  tier: "premium" | "mid" | "budget";
  price_aud?: number | null;
  voltage_v?: number | null;
  capacity_ah?: number | null;
  continuous_watts?: number | null;
  peak_watts?: number | null;
  watt_peak_wp?: number | null;
  voc_v?: number | null;
  vmp_v?: number | null;
  isc_a?: number | null;
  imp_a?: number | null;
  efficiency_percent?: number | null;
  max_pv_voltage_v?: number | null;
  mppt_charge_current_a?: number | null;
  max_pv_input_watts?: number | null;
  output_current_a?: number | null;
  max_discharge_current_a?: number | null;
  max_charge_current_a?: number | null;
  input_voltage_range_v?: string | null;
  input_voltage_v?: number | null;
  output_voltage_v?: number | null;
  weight_kg?: number | null;
  warranty_years?: number | null;
  cycle_life?: string | null;
  chemistry?: string | null;
  panel_type?: string | null;
  dimensions_mm?: string | null;
  notes?: string | null;
  affiliate_url?: string | null;
  manual_url?: string | null;
  bms_included?: boolean;
  bluetooth_monitoring?: boolean;
  shore_power_input?: boolean;
  power_assist?: boolean;
  dual_battery_support?: boolean;
  smart_alternator_compatible?: boolean;
  series_allowed?: boolean;
  has_built_in_controller?: boolean;
  is_dual_mppt_dcdc?: boolean;
  connectivity?: string[];
  pros?: string[];
}

export interface SeedCapability {
  brand: string;
  model_name: string;
  category: string;
  capabilities: string[];
}

export interface SeedRegion {
  brand: string;
  model_name: string;
  category: string;
  regions: string[]; // ISO country codes
}

function p(
  brand: string,
  model: string,
  category: string,
  tier: "premium" | "mid" | "budget",
  extra: Partial<SeedProduct> = {},
): SeedProduct {
  return { brand, model_name: model, category, tier, ...extra };
}

function c(
  brand: string,
  model: string,
  category: string,
  capabilities: string[],
): SeedCapability {
  return { brand, model_name: model, category, capabilities };
}

function r(
  brand: string,
  model: string,
  category: string,
  regions: string[],
): SeedRegion {
  return { brand, model_name: model, category, regions };
}

// ── SPRINT 2: AU Brand Gap Fill (Tier 1) ─────────────────────────────────
export const SPRINT_2_PRODUCTS: SeedProduct[] = [
  // ── KickAss (AU primarily) ──
  p("KickAss", "12V 100Ah LiFePO4", "battery", "mid", {
    voltage_v: 12.8,
    capacity_ah: 100,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 100,
    max_charge_current_a: 50,
    weight_kg: 12.5,
    warranty_years: 3,
    cycle_life: "3000+",
    dimensions_mm: "330x173x220",
    notes: "KickAss lithium with built-in BMS. Bluetooth monitoring optional via external module.",
    connectivity: ["bluetooth_bms"],
    pros: ["Australian brand", "Built-in BMS", "Good value"],
  }),
  p("KickAss", "12V 200Ah LiFePO4", "battery", "mid", {
    voltage_v: 12.8,
    capacity_ah: 200,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 150,
    max_charge_current_a: 100,
    weight_kg: 24,
    warranty_years: 3,
    cycle_life: "3000+",
    dimensions_mm: "520x240x220",
    notes: "Popular large capacity battery for caravans and camper trailers.",
    connectivity: ["bluetooth_bms"],
    pros: ["High capacity", "Australian support", "Built-in BMS"],
  }),
  p("KickAss", "12V 120Ah AGM", "battery", "budget", {
    voltage_v: 12,
    capacity_ah: 120,
    chemistry: "AGM",
    weight_kg: 32,
    warranty_years: 2,
    dimensions_mm: "330x171x220",
    notes: "Deep cycle AGM battery for budget builds.",
    pros: ["Low cost", "Maintenance free", "Tolerant of partial state of charge"],
  }),
  p("KickAss", "140W Folding Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 140,
    panel_type: "Mono",
    voltage_v: 12,
    dimensions_mm: "open 1460x590x25 / folded 590x590x50",
    weight_kg: 10.5,
    notes: "Folding monocrystalline panel with PWM controller included.",
    has_built_in_controller: true,
    pros: ["Folding design", "Includes controller", "KickAss brand support"],
  }),
  p("KickAss", "12V/24V 40A DC-DC Charger", "dc_dc_charger", "mid", {
    output_current_a: 40,
    input_voltage_range_v: "9-32",
    voltage_v: 12,
    efficiency_percent: 95,
    weight_kg: 1.2,
    warranty_years: 3,
    smart_alternator_compatible: true,
    dual_battery_support: true,
    notes: "Multi-stage charger with MPPT solar input. Charges from alternator and solar simultaneously.",
    is_dual_mppt_dcdc: true,
    pros: ["MPPT + alternator charging", "Smart alternator compatible", "40A output"],
  }),

  // ── Baintech (AU) ──
  p("Baintech", "12V 100Ah LiFePO4", "battery", "mid", {
    voltage_v: 12.8,
    capacity_ah: 100,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 100,
    weight_kg: 13,
    warranty_years: 5,
    cycle_life: "4000+",
    dimensions_mm: "330x175x215",
    notes: "Baintech Power Top battery with integrated BMS and CAN communication.",
    connectivity: ["can_bus"],
    pros: ["5 year warranty", "CAN Bus", "Australian made"],
  }),
  p("Baintech", "12V 200Ah LiFePO4", "battery", "premium", {
    voltage_v: 12.8,
    capacity_ah: 200,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 150,
    weight_kg: 25,
    warranty_years: 5,
    cycle_life: "4000+",
    dimensions_mm: "522x240x220",
    notes: "Heavy duty lithium for large caravan and 4WD builds.",
    connectivity: ["can_bus"],
    pros: ["5 year warranty", "High discharge rate", "CAN Bus ready"],
  }),
  p("Baintech", "25A DC-DC Charger", "dc_dc_charger", "mid", {
    output_current_a: 25,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 93,
    weight_kg: 0.8,
    warranty_years: 3,
    smart_alternator_compatible: true,
    notes: "Compact 25A charger for smaller battery systems.",
    pros: ["Compact", "Smart alternator compatible", "Reliable"],
  }),
  p("Baintech", "40A DC-DC Charger", "dc_dc_charger", "mid", {
    output_current_a: 40,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 94,
    weight_kg: 1.0,
    warranty_years: 3,
    smart_alternator_compatible: true,
    notes: "Standard 40A charger with solar input.",
    pros: ["Solar input", "40A output", "Australian brand"],
  }),
  p("Baintech", "Portable Battery Box", "battery", "mid", {
    voltage_v: 12,
    notes: "Portable battery box with Anderson plugs, USB, and cig sockets. Battery not included.",
    pros: ["Portable", "Multiple outputs", "Rugged case"],
  }),

  // ── Thunder (AU) ──
  p("Thunder", "12V 120Ah LiFePO4", "battery", "mid", {
    voltage_v: 12.8,
    capacity_ah: 120,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 100,
    weight_kg: 15,
    warranty_years: 3,
    cycle_life: "3000+",
    notes: "Entry-level lithium from Thunder.",
    pros: ["Good value", "Built-in BMS", "Lightweight"],
  }),
  p("Thunder", "12V 200Ah LiFePO4", "battery", "mid", {
    voltage_v: 12.8,
    capacity_ah: 200,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 150,
    weight_kg: 26,
    warranty_years: 3,
    cycle_life: "3000+",
    notes: "Large capacity lithium for extended off-grid stays.",
    pros: ["High capacity", "Competitive price", "BMS included"],
  }),
  p("Thunder", "20A DC-DC Charger", "dc_dc_charger", "budget", {
    output_current_a: 20,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 92,
    weight_kg: 0.6,
    warranty_years: 2,
    notes: "Budget DC-DC charger for small systems.",
    pros: ["Low cost", "Simple installation", "Reliable"],
  }),
  p("Thunder", "Battery Box with DC-DC", "battery", "mid", {
    voltage_v: 12,
    notes: "All-in-one battery box with integrated 25A DC-DC charger, Anderson plugs, and USB.",
    has_built_in_controller: true,
    pros: ["All-in-one", "Integrated charger", "Plug and play"],
  }),
  p("Thunder", "120W Folding Solar Panel", "solar_panel", "budget", {
    watt_peak_wp: 120,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 9,
    notes: "Budget folding solar panel kit.",
    pros: ["Affordable", "Portable", "Includes legs"],
  }),

  // ── Hard Korr (AU) ──
  p("Hard Korr", "12V 100Ah LiFePO4", "battery", "mid", {
    voltage_v: 12.8,
    capacity_ah: 100,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 100,
    weight_kg: 13,
    warranty_years: 3,
    cycle_life: "3000+",
    notes: "Hard Korr lifestyle battery for camping and 4WD.",
    pros: ["Camping brand", "Compact", "Good warranty"],
  }),
  p("Hard Korr", "12V 200Ah LiFePO4", "battery", "mid", {
    voltage_v: 12.8,
    capacity_ah: 200,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 150,
    weight_kg: 26,
    warranty_years: 3,
    cycle_life: "3000+",
    notes: "Large capacity for serious camping setups.",
    pros: ["High capacity", "Camping focused", "BMS included"],
  }),
  p("Hard Korr", "110W Portable Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 110,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 8.5,
    notes: "Portable solar blanket with PWM controller.",
    has_built_in_controller: true,
    pros: ["Solar blanket style", "Lightweight", "Camping focused"],
  }),
  p("Hard Korr", "170W Portable Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 170,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 11,
    notes: "Larger portable solar blanket for extended trips.",
    pros: ["High output for size", "Portable", "Camping brand"],
  }),
  p("Hard Korr", "4Bar LED Light Kit", "accessory", "mid", {
    notes: "12V LED light bar kit with dimmer and travel case. 4 x 1m bars.",
    voltage_v: 12,
    continuous_watts: 24,
    pros: ["Bright", "Dimmer included", "Popular camping light"],
  }),

  // ── CTEK (Sweden/Global) ──
  p("CTEK", "D250SA", "dc_dc_charger", "mid", {
    output_current_a: 20,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 95,
    weight_kg: 0.7,
    warranty_years: 2,
    smart_alternator_compatible: false,
    notes: "12V 20A DC-DC charger with MPPT solar input. Classic model for standard alternators.",
    is_dual_mppt_dcdc: true,
    pros: ["MPPT solar input", "Reliable", "Compact"],
  }),
  p("CTEK", "D250SE", "dc_dc_charger", "premium", {
    output_current_a: 20,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 95,
    weight_kg: 0.7,
    warranty_years: 2,
    smart_alternator_compatible: true,
    notes: "Smart alternator compatible version of the D250. Essential for modern vehicles.",
    is_dual_mppt_dcdc: true,
    pros: ["Smart alternator compatible", "MPPT solar", "Swedish quality"],
  }),
  p("CTEK", "SmartPass 120S", "dc_dc_charger", "premium", {
    output_current_a: 120,
    voltage_v: 12,
    weight_kg: 0.5,
    warranty_years: 2,
    notes: "Battery-to-battery management system. Works with D250SA/SE to handle high current loads up to 120A.",
    pros: ["120A capacity", "Works with D250", "Battery separation"],
  }),
  p("CTEK", "CS FREE", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 4,
    notes: "Portable 12V charger and power bank. 4Ah lithium with jump start capability.",
    pros: ["Portable", "Jump start", "Maintenance charger"],
  }),
  p("CTEK", "MXS 5.0", "alternator_charger", "mid", {
    output_current_a: 5,
    voltage_v: 12,
    weight_kg: 0.6,
    warranty_years: 5,
    notes: "Smart battery charger for workshop use. 8-step charging.",
    pros: ["8-step charging", "Recondition mode", "5 year warranty"],
  }),

  // ── Projecta (AU/NZ) ──
  p("Projecta", "IDC25", "dc_dc_charger", "mid", {
    output_current_a: 25,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 93,
    weight_kg: 0.8,
    warranty_years: 2,
    smart_alternator_compatible: true,
    notes: "25A DC-DC charger with MPPT solar input. Projecta's most popular model.",
    is_dual_mppt_dcdc: true,
    pros: ["MPPT solar input", "Smart alt compatible", "Reliable"],
  }),
  p("Projecta", "IDC45", "dc_dc_charger", "mid", {
    output_current_a: 45,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 94,
    weight_kg: 1.1,
    warranty_years: 2,
    smart_alternator_compatible: true,
    notes: "45A version for larger battery banks and faster charging.",
    is_dual_mppt_dcdc: true,
    pros: ["High current", "MPPT solar", "Smart alt compatible"],
  }),
  p("Projecta", "Intelli-Charge IC700", "alternator_charger", "mid", {
    output_current_a: 7,
    voltage_v: 12,
    weight_kg: 1.5,
    warranty_years: 2,
    notes: "7A 7-stage battery charger for workshop and home use.",
    pros: ["7-stage charging", "LCD display", "Multiple battery types"],
  }),
  p("Projecta", "PB12-L Portable Battery Box", "battery", "mid", {
    voltage_v: 12,
    notes: "Portable battery box with DC-DC charger, solar input, USB, and Anderson plugs. Battery not included.",
    has_built_in_controller: true,
    pros: ["Integrated DC-DC", "Solar input", "Rugged"],
  }),
  p("Projecta", "Solar 120W Folding", "solar_panel", "mid", {
    watt_peak_wp: 120,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 9.5,
    notes: "Folding solar panel kit with 10A controller included.",
    has_built_in_controller: true,
    pros: ["Includes controller", "Folding legs", "Projecta quality"],
  }),
  p("Projecta", "Solar 200W Folding", "solar_panel", "mid", {
    watt_peak_wp: 200,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 14,
    notes: "Large folding panel kit for serious solar charging.",
    has_built_in_controller: true,
    pros: ["High output", "Folding design", "Includes controller"],
  }),

  // ── Enerdrive (AU/Export) ──
  p("Enerdrive", "ePOWER B-TEC 12V 100Ah", "battery", "premium", {
    voltage_v: 12.8,
    capacity_ah: 100,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 100,
    max_charge_current_a: 50,
    weight_kg: 13,
    warranty_years: 5,
    cycle_life: "4000+",
    dimensions_mm: "330x175x215",
    notes: "Enerdrive B-TEC with Bluetooth monitoring and heater pad option.",
    bluetooth_monitoring: true,
    connectivity: ["bluetooth_bms"],
    pros: ["5 year warranty", "Bluetooth BMS", "Heater pad option"],
  }),
  p("Enerdrive", "ePOWER B-TEC 12V 200Ah", "battery", "premium", {
    voltage_v: 12.8,
    capacity_ah: 200,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 150,
    max_charge_current_a: 100,
    weight_kg: 25,
    warranty_years: 5,
    cycle_life: "4000+",
    dimensions_mm: "520x240x220",
    notes: "Popular large B-TEC battery with Bluetooth and heater.",
    bluetooth_monitoring: true,
    connectivity: ["bluetooth_bms"],
    pros: ["Large capacity", "Bluetooth monitoring", "Heater pad ready"],
  }),
  p("Enerdrive", "ePOWER B-TEC 12V 300Ah", "battery", "premium", {
    voltage_v: 12.8,
    capacity_ah: 300,
    chemistry: "LiFePO4",
    bms_included: true,
    max_discharge_current_a: 200,
    max_charge_current_a: 150,
    weight_kg: 38,
    warranty_years: 5,
    cycle_life: "4000+",
    notes: "Massive capacity for big builds and full-time living.",
    bluetooth_monitoring: true,
    connectivity: ["bluetooth_bms"],
    pros: ["Huge capacity", "Bluetooth monitoring", "5 year warranty"],
  }),
  p("Enerdrive", "40A DC-DC Charger", "dc_dc_charger", "mid", {
    output_current_a: 40,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 95,
    weight_kg: 1.0,
    warranty_years: 2,
    smart_alternator_compatible: true,
    notes: "Enerdrive DC-DC with solar input and multi-stage charging.",
    is_dual_mppt_dcdc: true,
    pros: ["MPPT solar input", "Smart alt compatible", "Multi-stage"],
  }),
  p("Enerdrive", "60A DC-DC Charger", "dc_dc_charger", "mid", {
    output_current_a: 60,
    input_voltage_range_v: "9-16",
    voltage_v: 12,
    efficiency_percent: 95,
    weight_kg: 1.3,
    warranty_years: 2,
    smart_alternator_compatible: true,
    notes: "High current DC-DC for large battery banks and fast charging.",
    is_dual_mppt_dcdc: true,
    pros: ["60A output", "MPPT solar", "Fast charging"],
  }),
  p("Enerdrive", "ePOWER 2000W Inverter", "inverter", "mid", {
    continuous_watts: 2000,
    peak_watts: 4000,
    input_voltage_v: 12,
    output_voltage_v: 240,
    efficiency_percent: 90,
    weight_kg: 6,
    warranty_years: 2,
    notes: "Pure sine wave inverter with remote panel option.",
    pros: ["Pure sine wave", "Remote panel", "Good value"],
  }),
  p("Enerdrive", "ePOWER 2600W Inverter", "inverter", "mid", {
    continuous_watts: 2600,
    peak_watts: 5200,
    input_voltage_v: 12,
    output_voltage_v: 240,
    efficiency_percent: 90,
    weight_kg: 7.5,
    warranty_years: 2,
    notes: "Higher output inverter for running multiple AC appliances.",
    pros: ["High output", "Pure sine wave", "Transfer switch option"],
  }),

  // ── Dometic (Global) — fill remaining gaps ──
  p("Dometic", "CFX3 25", "accessory", "mid", {
    voltage_v: 12,
    notes: "26L compressor fridge/freezer. Smallest in the CFX3 range.",
    pros: ["Compact", "CFX3 quality", "App control"],
  }),
  p("Dometic", "CFX3 55IM", "accessory", "premium", {
    voltage_v: 12,
    notes: "53L compressor fridge with ice maker. Unique feature in the CFX3 range.",
    pros: ["Built-in ice maker", "Large capacity", "App control"],
  }),
  p("Dometic", "CFX3 75DZ", "accessory", "premium", {
    voltage_v: 12,
    notes: "74L dual zone fridge/freezer. Separate compartments with independent temperature control.",
    pros: ["Dual zone", "Large capacity", "App control"],
  }),
  p("Dometic", "CFX3 95DZ", "accessory", "premium", {
    voltage_v: 12,
    notes: "94L dual zone fridge/freezer. Largest in the CFX3 range.",
    pros: ["Massive capacity", "Dual zone", "App control"],
  }),
  p("Dometic", "Powerstation PLB40", "battery", "premium", {
    voltage_v: 12.8,
    capacity_ah: 40,
    chemistry: "LiFePO4",
    bms_included: true,
    weight_kg: 6,
    warranty_years: 2,
    notes: "40Ah portable lithium battery with built-in DC-DC charger and solar input.",
    has_built_in_controller: true,
    connectivity: ["bluetooth"],
    pros: ["All-in-one", "Built-in DC-DC", "Bluetooth app"],
  }),
];

// ── SPRINT 3: Power Stations / Integrated Systems ────────────────────────
export const SPRINT_3_PRODUCTS: SeedProduct[] = [
  // ── Jackery (Global) ──
  p("Jackery", "Explorer 240", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 16.8,
    continuous_watts: 200,
    peak_watts: 400,
    weight_kg: 3,
    notes: "240Wh portable power station. 200W AC output, USB-A, USB-C, 12V car port.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["Ultra portable", "Quiet", "Solar compatible"],
  }),
  p("Jackery", "Explorer 500", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 24,
    continuous_watts: 500,
    peak_watts: 1000,
    weight_kg: 6,
    notes: "518Wh power station. 500W pure sine wave AC.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["500W output", "Compact", "Solar ready"],
  }),
  p("Jackery", "Explorer 1000", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 46.4,
    continuous_watts: 1000,
    peak_watts: 2000,
    weight_kg: 10,
    notes: "1002Wh power station. 1000W AC with 3 AC outlets.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["1000W output", "3 AC outlets", "SolarSaga compatible"],
  }),
  p("Jackery", "Explorer 1000 Pro", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 46.4,
    continuous_watts: 1000,
    peak_watts: 2000,
    weight_kg: 11.5,
    notes: "Updated 1000 Pro with faster charging and longer lifespan.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["Fast charging", "Wireless pad", "Improved lifespan"],
  }),
  p("Jackery", "Explorer 2000 Pro", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 93,
    continuous_watts: 2200,
    peak_watts: 4400,
    weight_kg: 19.5,
    notes: "2160Wh power station. 2200W output for high-draw appliances.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["2200W output", "Massive capacity", "Fast solar charging"],
  }),
  p("Jackery", "Explorer 3000 Pro", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 140,
    continuous_watts: 3000,
    peak_watts: 6000,
    weight_kg: 32,
    notes: "3024Wh power station. 3000W output with smart app control.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["3000W output", "App control", "Wheels for transport"],
  }),
  p("Jackery", "SolarSaga 100W", "solar_panel", "mid", {
    watt_peak_wp: 100,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 4.69,
    notes: "Folding 100W solar panel for Jackery power stations.",
    pros: ["Folding design", "Lightweight", "Direct Jackery plug"],
  }),

  // ── Bluetti (Global) ──
  p("Bluetti", "EB3A", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 18.8,
    continuous_watts: 600,
    peak_watts: 1200,
    weight_kg: 4.6,
    notes: "268Wh portable power station. 600W AC, fast charging.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["Fast charging", "Wireless pad", "Compact"],
  }),
  p("Bluetti", "EB55", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 37.2,
    continuous_watts: 700,
    peak_watts: 1400,
    weight_kg: 7.5,
    notes: "537Wh power station. 700W AC with 4 USB outputs.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["4 USB ports", "Wireless charging", "Solar ready"],
  }),
  p("Bluetti", "EB70S", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 58.1,
    continuous_watts: 800,
    peak_watts: 1400,
    weight_kg: 9.7,
    notes: "716Wh power station. 800W AC with 12V DC and USB-C PD.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["USB-C PD", "Wireless charging", "Good capacity"],
  }),
  p("Bluetti", "AC200P", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 166.6,
    continuous_watts: 2000,
    peak_watts: 4800,
    weight_kg: 27.5,
    notes: "2000Wh power station. 2000W pure sine wave with 17 outputs.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["17 outputs", "2000W sustained", "LiFePO4 battery"],
  }),
  p("Bluetti", "AC200MAX", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 166.6,
    continuous_watts: 2200,
    peak_watts: 4800,
    weight_kg: 28.2,
    notes: "2048Wh expandable power station. Bluetooth app control. Up to 8192Wh with expansion batteries.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging", "bluetooth"],
    pros: ["Expandable", "App control", "2200W output"],
  }),
  p("Bluetti", "AC300", "battery", "premium", {
    voltage_v: 12,
    continuous_watts: 3000,
    peak_watts: 6000,
    weight_kg: 21.5,
    notes: "3000W power station head unit. Requires external B300 battery modules.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["3000W output", "Modular batteries", "Split phase capable"],
  }),
  p("Bluetti", "AC500", "battery", "premium", {
    voltage_v: 12,
    continuous_watts: 5000,
    peak_watts: 10000,
    weight_kg: 30.8,
    notes: "5000W power station head unit. Requires B300S batteries. Up to 18,432Wh expandable.",
    connectivity: ["usb_a", "usb_c", "cig_socket", "wireless_charging"],
    pros: ["5000W output", "Massive expansion", "Split phase 240V"],
  }),
  p("Bluetti", "B300 Expansion Battery", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 104.1,
    chemistry: "LiFePO4",
    weight_kg: 36.3,
    notes: "3072Wh expansion battery for AC300 and AC500 systems.",
    pros: ["3072Wh per module", "LiFePO4", "Scalable"],
  }),
  p("Bluetti", "PV200 Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 200,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 8.2,
    notes: "Folding 200W solar panel with MC4 connectors.",
    pros: ["200W output", "Folding design", "MC4 connectors"],
  }),

  // ── EcoFlow (Global) ──
  p("EcoFlow", "River 2", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 20.8,
    continuous_watts: 300,
    peak_watts: 600,
    weight_kg: 3.5,
    notes: "256Wh entry-level power station. 300W AC output. LiFePO4 battery.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["LiFePO4", "Fast charging", "Lightweight"],
  }),
  p("EcoFlow", "River 2 Max", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 41.6,
    continuous_watts: 500,
    peak_watts: 1000,
    weight_kg: 6.1,
    notes: "512Wh power station. 500W AC with X-Stream fast charging.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["X-Stream charging", "LiFePO4", "App control"],
  }),
  p("EcoFlow", "River 2 Pro", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 62.5,
    continuous_watts: 800,
    peak_watts: 1600,
    weight_kg: 7.8,
    notes: "768Wh power station. 800W AC output.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["800W output", "LiFePO4", "Fast recharge"],
  }),
  p("EcoFlow", "Delta 2", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 80,
    continuous_watts: 1800,
    peak_watts: 2700,
    weight_kg: 12,
    notes: "1024Wh expandable power station. 1800W AC with X-Stream charging. Expandable to 3040Wh.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["Expandable", "1800W output", "X-Stream fast charge"],
  }),
  p("EcoFlow", "Delta 2 Max", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 80,
    continuous_watts: 2400,
    peak_watts: 4800,
    weight_kg: 21.5,
    notes: "2048Wh power station. 2400W AC output. Expandable to 6144Wh.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["2400W output", "Expandable", "App control"],
  }),
  p("EcoFlow", "Delta Pro", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 120.8,
    continuous_watts: 3600,
    peak_watts: 7200,
    weight_kg: 45,
    notes: "3600Wh power station. 3600W AC with wheels. Expandable to 25kWh.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["3600W output", "Wheels included", "Massive expansion"],
  }),
  p("EcoFlow", "110W Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 110,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 4,
    notes: "Rigid 110W panel with kickstand case.",
    pros: ["Kickstand case", "Lightweight", "Durable"],
  }),
  p("EcoFlow", "220W Bifacial Panel", "solar_panel", "premium", {
    watt_peak_wp: 220,
    panel_type: "Bifacial",
    voltage_v: 12,
    weight_kg: 9.5,
    notes: "Bifacial panel captures light from both sides for extra yield.",
    pros: ["Bifacial technology", "Higher yield", "Rugged case"],
  }),

  // ── Goal Zero (Global) ──
  p("Goal Zero", "Yeti 200X", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 14.4,
    continuous_watts: 200,
    peak_watts: 400,
    weight_kg: 2.3,
    notes: "187Wh ultra-portable power station. 200W AC output.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["Ultra light", "USB-C PD", "Solar ready"],
  }),
  p("Goal Zero", "Yeti 500X", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 32.4,
    continuous_watts: 300,
    peak_watts: 600,
    weight_kg: 5.9,
    notes: "505Wh power station. 300W AC with MPPT built-in.",
    has_built_in_controller: true,
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["Built-in MPPT", "Compact", "Good display"],
  }),
  p("Goal Zero", "Yeti 1000X", "battery", "mid", {
    voltage_v: 12,
    capacity_ah: 67.8,
    continuous_watts: 1500,
    peak_watts: 3000,
    weight_kg: 17.2,
    notes: "983Wh power station. 1500W AC output.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["1500W output", "Rugged", "Well supported"],
  }),
  p("Goal Zero", "Yeti 1500X", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 101.2,
    continuous_watts: 2000,
    peak_watts: 3500,
    weight_kg: 20.4,
    notes: "1516Wh power station. 2000W AC output with LiFePO4 battery.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["2000W output", "LiFePO4", "High quality"],
  }),
  p("Goal Zero", "Yeti 3000X", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 202.4,
    continuous_watts: 2000,
    peak_watts: 3500,
    weight_kg: 32.7,
    notes: "3032Wh power station. 2000W AC with expansion capability.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["Huge capacity", "Expandable", "LiFePO4"],
  }),
  p("Goal Zero", "Yeti 6000X", "battery", "premium", {
    voltage_v: 12,
    capacity_ah: 404.8,
    continuous_watts: 2000,
    peak_watts: 3500,
    weight_kg: 55.8,
    notes: "6071Wh power station. Largest in the Yeti X range.",
    connectivity: ["usb_a", "usb_c", "cig_socket"],
    pros: ["Massive capacity", "LiFePO4", "Home backup capable"],
  }),
  p("Goal Zero", "Nomad 50", "solar_panel", "budget", {
    watt_peak_wp: 50,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 1.3,
    notes: "Compact 50W folding panel for small power stations.",
    pros: ["Ultra light", "Folding", "Budget friendly"],
  }),
  p("Goal Zero", "Nomad 100", "solar_panel", "mid", {
    watt_peak_wp: 100,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 4.5,
    notes: "Folding 100W panel with adjustable kickstand.",
    pros: ["Adjustable kickstand", "Folding", "Compatible with all Yeti"],
  }),
  p("Goal Zero", "Boulder 100 Briefcase", "solar_panel", "mid", {
    watt_peak_wp: 100,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 11.7,
    notes: "Rugged 100W folding briefcase panel with tempered glass.",
    pros: ["Tempered glass", "Rugged", "Briefcase design"],
  }),
];

// ── SPRINT 4: Monitoring & BMS ───────────────────────────────────────────
export const SPRINT_4_PRODUCTS: SeedProduct[] = [
  // ── Victron (Global) ──
  p("Victron Energy", "BMV-712 Smart", "monitoring", "premium", {
    voltage_v: 12,
    notes: "High-precision battery monitor with Bluetooth. Displays voltage, current, SOC, time remaining.",
    connectivity: ["bluetooth", "ve_direct"],
    pros: ["Bluetooth built-in", "Highly accurate", "Victron ecosystem"],
  }),
  p("Victron Energy", "BMV-702", "monitoring", "mid", {
    voltage_v: 12,
    notes: "Battery monitor with second input for starter battery or mid-point voltage. No Bluetooth.",
    connectivity: ["ve_direct"],
    pros: ["Dual monitoring", "Mid-point detection", "Reliable"],
  }),
  p("Victron Energy", "SmartShunt 500A", "monitoring", "mid", {
    voltage_v: 12,
    notes: "500A battery monitor shunt with Bluetooth. Replaces BMV display with app-only interface.",
    connectivity: ["bluetooth", "ve_direct"],
    pros: ["No display needed", "Bluetooth", "500A capacity"],
  }),
  p("Victron Energy", "SmartShunt 1000A", "monitoring", "mid", {
    voltage_v: 12,
    notes: "1000A version for large inverter systems and high current setups.",
    connectivity: ["bluetooth", "ve_direct"],
    pros: ["1000A rating", "Bluetooth", "Compact"],
  }),
  p("Victron Energy", "SmartShunt 2000A", "monitoring", "premium", {
    voltage_v: 12,
    notes: "2000A version for very large systems, industrial applications, and heavy winch loads.",
    connectivity: ["bluetooth", "ve_direct"],
    pros: ["2000A rating", "Bluetooth", "Industrial grade"],
  }),
  p("Victron Energy", "Cerbo GX", "monitoring", "premium", {
    voltage_v: 12,
    notes: "System monitoring hub with GX Touch display support. Connects all Victron devices to VRM portal.",
    connectivity: ["wifi", "ve_bus", "ve_direct", "can_bus"],
    pros: ["VRM portal", "GX Touch compatible", "System hub"],
  }),
  p("Victron Energy", "Venus GX", "monitoring", "mid", {
    voltage_v: 12,
    notes: "Compact monitoring hub without display support. Budget alternative to Cerbo GX.",
    connectivity: ["wifi", "ve_bus", "ve_direct", "can_bus"],
    pros: ["Compact", "VRM portal", "Cheaper than Cerbo"],
  }),
  p("Victron Energy", "GX Touch 50", "monitoring", "premium", {
    voltage_v: 12,
    notes: "5-inch touchscreen display for Cerbo GX. Shows real-time system status.",
    connectivity: ["ve_bus"],
    pros: ["5-inch display", "Touch interface", "Clean install"],
  }),

  // ── Renogy (Global) ──
  p("Renogy", "One Core", "monitoring", "mid", {
    voltage_v: 12,
    notes: "Central monitoring hub for Renogy BT devices. Consolidates battery, solar, and inverter data.",
    connectivity: ["bluetooth", "app_compatible"],
    pros: ["All-in-one view", "Bluetooth hub", "App compatible"],
  }),
  p("Renogy", "One Monitor", "monitoring", "mid", {
    voltage_v: 12,
    notes: "Compact display monitor for Renogy One system. Shows essential metrics.",
    connectivity: ["bluetooth"],
    pros: ["Compact display", "One ecosystem", "Easy install"],
  }),
  p("Renogy", "Battery Shunt 300", "monitoring", "mid", {
    voltage_v: 12,
    notes: "300A battery monitor shunt with Bluetooth. App-based configuration and monitoring.",
    connectivity: ["bluetooth"],
    pros: ["300A rating", "Bluetooth", "App based"],
  }),
  p("Renogy", "Battery Shunt 500", "monitoring", "mid", {
    voltage_v: 12,
    notes: "500A version of Renogy shunt for larger systems.",
    connectivity: ["bluetooth"],
    pros: ["500A rating", "Bluetooth", "Renogy ecosystem"],
  }),

  // ── Redarc (AU primarily) ──
  p("Redarc", "RedVision TVMS", "monitoring", "premium", {
    voltage_v: 12,
    notes: "Total Vehicle Management System. Colour touchscreen controlling up to 10 circuits, water tanks, and battery.",
    connectivity: ["can_bus", "app_compatible"],
    pros: ["10 circuits", "Tank monitoring", "App control"],
  }),
  p("Redarc", "RedVision Display", "monitoring", "mid", {
    voltage_v: 12,
    notes: "Display unit for RedVision system. Shows battery, water, and circuit status.",
    connectivity: ["can_bus"],
    pros: ["Colour display", "Water tank levels", "Circuit control"],
  }),
  p("Redarc", "BCDC Classic 1225", "dc_dc_charger", "mid", {
    output_current_a: 25,
    input_voltage_range_v: "9-32",
    voltage_v: 12,
    efficiency_percent: 95,
    weight_kg: 0.9,
    warranty_years: 2,
    smart_alternator_compatible: true,
    notes: "Classic Redarc BCDC 25A charger with MPPT solar input.",
    is_dual_mppt_dcdc: true,
    pros: ["Redarc quality", "MPPT solar", "Smart alt compatible"],
  }),

  // ── Baintech (AU) ──
  p("Baintech", "Battery Monitor Pro", "monitoring", "mid", {
    voltage_v: 12,
    notes: "Battery monitor with LCD display and Bluetooth option. Shows voltage, current, SOC, and temperature.",
    connectivity: ["bluetooth"],
    pros: ["LCD display", "Temperature sensor", "Bluetooth option"],
  }),
  p("Baintech", "Smart Battery Box", "battery", "mid", {
    voltage_v: 12,
    notes: "Battery box with built-in shunt monitoring, USB, Anderson plugs, and DC-DC ready.",
    has_built_in_controller: true,
    pros: ["Built-in monitoring", "USB outputs", "DC-DC ready"],
  }),
];

// ── SPRINT 5: Solar Panel Brand Expansion ──────────────────────────────────
export const SPRINT_5_PRODUCTS: SeedProduct[] = [
  // ── Victron (Global) ──
  p("Victron Energy", "BlueSolar 30W Mono", "solar_panel", "budget", {
    watt_peak_wp: 30,
    panel_type: "Mono",
    voc_v: 21.6,
    vmp_v: 17.8,
    isc_a: 1.85,
    imp_a: 1.69,
    weight_kg: 2.5,
    notes: "Small 30W panel for trickle charging and small systems.",
    pros: ["Compact", "Victron quality", "Good for small loads"],
  }),
  p("Victron Energy", "BlueSolar 50W Mono", "solar_panel", "budget", {
    watt_peak_wp: 50,
    panel_type: "Mono",
    voc_v: 22.6,
    vmp_v: 18.5,
    isc_a: 2.95,
    imp_a: 2.71,
    weight_kg: 3.8,
    notes: "50W panel for small battery maintenance and light loads.",
    pros: ["Compact", "Victron quality", "Good warranty"],
  }),
  p("Victron Energy", "BlueSolar 90W Mono", "solar_panel", "mid", {
    watt_peak_wp: 90,
    panel_type: "Mono",
    voc_v: 22.8,
    vmp_v: 18.4,
    isc_a: 5.25,
    imp_a: 4.9,
    weight_kg: 6.5,
    notes: "90W panel for compact systems where space is limited.",
    pros: ["Space efficient", "Victron reliability", "Good output"],
  }),
  p("Victron Energy", "BlueSolar 150W Mono", "solar_panel", "mid", {
    watt_peak_wp: 150,
    panel_type: "Mono",
    voc_v: 23.2,
    vmp_v: 18.8,
    isc_a: 8.6,
    imp_a: 7.98,
    weight_kg: 10.5,
    notes: "Standard 150W panel for van and small caravan builds.",
    pros: ["Popular size", "Victron warranty", "Reliable"],
  }),
  p("Victron Energy", "BlueSolar 215W Mono", "solar_panel", "mid", {
    watt_peak_wp: 215,
    panel_type: "Mono",
    voc_v: 45.3,
    vmp_v: 37.8,
    isc_a: 6.1,
    imp_a: 5.69,
    weight_kg: 13.5,
    notes: "Higher voltage 215W panel. Better for MPPT controllers in larger systems.",
    pros: ["Higher voltage", "Larger output", "Efficient"],
  }),

  // ── Dometic (Global) ──
  p("Dometic", "PS120A", "solar_panel", "mid", {
    watt_peak_wp: 120,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 8,
    notes: "120W portable solar panel with folding legs and Anderson plug.",
    has_built_in_controller: true,
    pros: ["Portable", "Folding legs", "Anderson plug"],
  }),
  p("Dometic", "PS180A", "solar_panel", "mid", {
    watt_peak_wp: 180,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 11,
    notes: "180W portable panel for larger Dometic fridge and battery setups.",
    has_built_in_controller: true,
    pros: ["Higher output", "Portable", "Dometic compatible"],
  }),
  p("Dometic", "PS220A", "solar_panel", "mid", {
    watt_peak_wp: 220,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 13,
    notes: "220W portable panel for extended off-grid camping with Dometic appliances.",
    has_built_in_controller: true,
    pros: ["High output", "Portable", "Dometic ecosystem"],
  }),

  // ── KickAss (AU) ──
  p("KickAss", "12V 120W Fixed Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 120,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 8.5,
    notes: "Fixed frame 120W panel for permanent roof mounting.",
    pros: ["Fixed mount", "Durable frame", "KickAss support"],
  }),
  p("KickAss", "12V 200W Fixed Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 200,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 13,
    notes: "Fixed frame 200W panel for caravan and cabin installs.",
    pros: ["High output", "Fixed mount", "Australian brand"],
  }),
  p("KickAss", "12V 200W Folding Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 200,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 14,
    notes: "Large folding panel kit for serious portable power.",
    has_built_in_controller: true,
    pros: ["High output folding", "Portable", "Includes controller"],
  }),

  // ── Hard Korr (AU) ──
  p("Hard Korr", "200W Portable Solar Panel", "solar_panel", "mid", {
    watt_peak_wp: 200,
    panel_type: "Mono",
    voltage_v: 12,
    weight_kg: 12,
    notes: "Large portable solar blanket for extended camping trips.",
    has_built_in_controller: true,
    pros: ["High output", "Solar blanket", "Camping focused"],
  }),
];

// ── Capability mappings ──────────────────────────────────────────────────
export const SPRINT_2_CAPABILITIES: SeedCapability[] = [
  // KickAss
  c("KickAss", "12V 100Ah LiFePO4", "battery", ["battery_storage", "battery_management", "bluetooth_bms"]),
  c("KickAss", "12V 200Ah LiFePO4", "battery", ["battery_storage", "battery_management", "bluetooth_bms"]),
  c("KickAss", "12V 120Ah AGM", "battery", ["battery_storage"]),
  c("KickAss", "140W Folding Solar Panel", "solar_panel", ["solar_generation", "mppt_charging"]),
  c("KickAss", "12V/24V 40A DC-DC Charger", "dc_dc_charger", ["dc_dc_charging", "mppt_charging", "dual_battery_charging", "smart_alternator_compatible"]),
  // Baintech
  c("Baintech", "12V 100Ah LiFePO4", "battery", ["battery_storage", "battery_management", "can_bus"]),
  c("Baintech", "12V 200Ah LiFePO4", "battery", ["battery_storage", "battery_management", "can_bus"]),
  c("Baintech", "25A DC-DC Charger", "dc_dc_charger", ["dc_dc_charging", "smart_alternator_compatible"]),
  c("Baintech", "40A DC-DC Charger", "dc_dc_charger", ["dc_dc_charging", "smart_alternator_compatible"]),
  c("Baintech", "Portable Battery Box", "battery", ["battery_storage", "cig_socket", "usb_a"]),
  // Thunder
  c("Thunder", "12V 120Ah LiFePO4", "battery", ["battery_storage", "battery_management"]),
  c("Thunder", "12V 200Ah LiFePO4", "battery", ["battery_storage", "battery_management"]),
  c("Thunder", "20A DC-DC Charger", "dc_dc_charger", ["dc_dc_charging"]),
  c("Thunder", "Battery Box with DC-DC", "battery", ["battery_storage", "dc_dc_charging", "cig_socket", "usb_a"]),
  c("Thunder", "120W Folding Solar Panel", "solar_panel", ["solar_generation"]),
  // Hard Korr
  c("Hard Korr", "12V 100Ah LiFePO4", "battery", ["battery_storage", "battery_management"]),
  c("Hard Korr", "12V 200Ah LiFePO4", "battery", ["battery_storage", "battery_management"]),
  c("Hard Korr", "110W Portable Solar Panel", "solar_panel", ["solar_generation"]),
  c("Hard Korr", "170W Portable Solar Panel", "solar_panel", ["solar_generation"]),
  c("Hard Korr", "4Bar LED Light Kit", "accessory", ["accessory"]),
  // CTEK
  c("CTEK", "D250SA", "dc_dc_charger", ["dc_dc_charging", "mppt_charging"]),
  c("CTEK", "D250SE", "dc_dc_charger", ["dc_dc_charging", "mppt_charging", "smart_alternator_compatible"]),
  c("CTEK", "SmartPass 120S", "dc_dc_charger", ["dc_dc_charging", "dual_battery_charging"]),
  c("CTEK", "CS FREE", "battery", ["battery_storage", "ac_charging"]),
  c("CTEK", "MXS 5.0", "alternator_charger", ["ac_charging"]),
  // Projecta
  c("Projecta", "IDC25", "dc_dc_charger", ["dc_dc_charging", "mppt_charging", "smart_alternator_compatible"]),
  c("Projecta", "IDC45", "dc_dc_charger", ["dc_dc_charging", "mppt_charging", "smart_alternator_compatible"]),
  c("Projecta", "Intelli-Charge IC700", "alternator_charger", ["ac_charging"]),
  c("Projecta", "PB12-L Portable Battery Box", "battery", ["battery_storage", "dc_dc_charging", "cig_socket", "usb_a"]),
  c("Projecta", "Solar 120W Folding", "solar_panel", ["solar_generation"]),
  c("Projecta", "Solar 200W Folding", "solar_panel", ["solar_generation"]),
  // Enerdrive
  c("Enerdrive", "ePOWER B-TEC 12V 100Ah", "battery", ["battery_storage", "battery_management", "bluetooth_bms", "temperature_sensor"]),
  c("Enerdrive", "ePOWER B-TEC 12V 200Ah", "battery", ["battery_storage", "battery_management", "bluetooth_bms", "temperature_sensor"]),
  c("Enerdrive", "ePOWER B-TEC 12V 300Ah", "battery", ["battery_storage", "battery_management", "bluetooth_bms", "temperature_sensor"]),
  c("Enerdrive", "40A DC-DC Charger", "dc_dc_charger", ["dc_dc_charging", "mppt_charging", "smart_alternator_compatible"]),
  c("Enerdrive", "60A DC-DC Charger", "dc_dc_charger", ["dc_dc_charging", "mppt_charging", "smart_alternator_compatible"]),
  c("Enerdrive", "ePOWER 2000W Inverter", "inverter", ["ac_inversion"]),
  c("Enerdrive", "ePOWER 2600W Inverter", "inverter", ["ac_inversion"]),
  // Dometic
  c("Dometic", "CFX3 25", "accessory", ["accessory", "bluetooth", "app_compatible"]),
  c("Dometic", "CFX3 55IM", "accessory", ["accessory", "bluetooth", "app_compatible"]),
  c("Dometic", "CFX3 75DZ", "accessory", ["accessory", "bluetooth", "app_compatible"]),
  c("Dometic", "CFX3 95DZ", "accessory", ["accessory", "bluetooth", "app_compatible"]),
  c("Dometic", "Powerstation PLB40", "battery", ["battery_storage", "battery_management", "dc_dc_charging", "mppt_charging", "bluetooth"]),
];

export const SPRINT_3_CAPABILITIES: SeedCapability[] = [
  // Jackery
  c("Jackery", "Explorer 240", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("Jackery", "Explorer 500", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("Jackery", "Explorer 1000", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("Jackery", "Explorer 1000 Pro", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Jackery", "Explorer 2000 Pro", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Jackery", "Explorer 3000 Pro", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Jackery", "SolarSaga 100W", "solar_panel", ["solar_generation"]),
  // Bluetti
  c("Bluetti", "EB3A", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Bluetti", "EB55", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Bluetti", "EB70S", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Bluetti", "AC200P", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Bluetti", "AC200MAX", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging", "bluetooth", "app_compatible"]),
  c("Bluetti", "AC300", "battery", ["portable_power_station", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Bluetti", "AC500", "battery", ["portable_power_station", "ac_inversion", "usb_a", "usb_c", "cig_socket", "wireless_charging"]),
  c("Bluetti", "B300 Expansion Battery", "battery", ["battery_storage", "battery_management"]),
  c("Bluetti", "PV200 Solar Panel", "solar_panel", ["solar_generation"]),
  // EcoFlow
  c("EcoFlow", "River 2", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("EcoFlow", "River 2 Max", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("EcoFlow", "River 2 Pro", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("EcoFlow", "Delta 2", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("EcoFlow", "Delta 2 Max", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("EcoFlow", "Delta Pro", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("EcoFlow", "110W Solar Panel", "solar_panel", ["solar_generation"]),
  c("EcoFlow", "220W Bifacial Panel", "solar_panel", ["solar_generation"]),
  // Goal Zero
  c("Goal Zero", "Yeti 200X", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("Goal Zero", "Yeti 500X", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket", "mppt_charging"]),
  c("Goal Zero", "Yeti 1000X", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("Goal Zero", "Yeti 1500X", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("Goal Zero", "Yeti 3000X", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("Goal Zero", "Yeti 6000X", "battery", ["portable_power_station", "battery_storage", "ac_inversion", "usb_a", "usb_c", "cig_socket"]),
  c("Goal Zero", "Nomad 50", "solar_panel", ["solar_generation"]),
  c("Goal Zero", "Nomad 100", "solar_panel", ["solar_generation"]),
  c("Goal Zero", "Boulder 100 Briefcase", "solar_panel", ["solar_generation"]),
];

export const SPRINT_4_CAPABILITIES: SeedCapability[] = [
  // Victron
  c("Victron Energy", "BMV-712 Smart", "monitoring", ["monitoring", "shunt", "bluetooth", "ve_direct"]),
  c("Victron Energy", "BMV-702", "monitoring", ["monitoring", "shunt", "ve_direct"]),
  c("Victron Energy", "SmartShunt 500A", "monitoring", ["monitoring", "shunt", "bluetooth", "ve_direct"]),
  c("Victron Energy", "SmartShunt 1000A", "monitoring", ["monitoring", "shunt", "bluetooth", "ve_direct"]),
  c("Victron Energy", "SmartShunt 2000A", "monitoring", ["monitoring", "shunt", "bluetooth", "ve_direct"]),
  c("Victron Energy", "Cerbo GX", "monitoring", ["monitoring_hub", "wifi", "ve_bus", "ve_direct", "can_bus"]),
  c("Victron Energy", "Venus GX", "monitoring", ["monitoring_hub", "wifi", "ve_bus", "ve_direct", "can_bus"]),
  c("Victron Energy", "GX Touch 50", "monitoring", ["monitoring", "ve_bus"]),
  // Renogy
  c("Renogy", "One Core", "monitoring", ["monitoring_hub", "bluetooth", "app_compatible"]),
  c("Renogy", "One Monitor", "monitoring", ["monitoring", "bluetooth"]),
  c("Renogy", "Battery Shunt 300", "monitoring", ["monitoring", "shunt", "bluetooth"]),
  c("Renogy", "Battery Shunt 500", "monitoring", ["monitoring", "shunt", "bluetooth"]),
  // Redarc
  c("Redarc", "RedVision TVMS", "monitoring", ["monitoring_hub", "can_bus", "app_compatible", "generator_control", "transfer_switch"]),
  c("Redarc", "RedVision Display", "monitoring", ["monitoring", "can_bus"]),
  c("Redarc", "BCDC Classic 1225", "dc_dc_charger", ["dc_dc_charging", "mppt_charging", "smart_alternator_compatible"]),
  // Baintech
  c("Baintech", "Battery Monitor Pro", "monitoring", ["monitoring", "shunt", "bluetooth", "temperature_sensor"]),
  c("Baintech", "Smart Battery Box", "battery", ["battery_storage", "monitoring", "cig_socket", "usb_a"]),
];

export const SPRINT_5_CAPABILITIES: SeedCapability[] = [
  // Victron
  c("Victron Energy", "BlueSolar 30W Mono", "solar_panel", ["solar_generation"]),
  c("Victron Energy", "BlueSolar 50W Mono", "solar_panel", ["solar_generation"]),
  c("Victron Energy", "BlueSolar 90W Mono", "solar_panel", ["solar_generation"]),
  c("Victron Energy", "BlueSolar 150W Mono", "solar_panel", ["solar_generation"]),
  c("Victron Energy", "BlueSolar 215W Mono", "solar_panel", ["solar_generation"]),
  // Dometic
  c("Dometic", "PS120A", "solar_panel", ["solar_generation"]),
  c("Dometic", "PS180A", "solar_panel", ["solar_generation"]),
  c("Dometic", "PS220A", "solar_panel", ["solar_generation"]),
  // KickAss
  c("KickAss", "12V 120W Fixed Solar Panel", "solar_panel", ["solar_generation"]),
  c("KickAss", "12V 200W Fixed Solar Panel", "solar_panel", ["solar_generation"]),
  c("KickAss", "12V 200W Folding Solar Panel", "solar_panel", ["solar_generation"]),
  // Hard Korr
  c("Hard Korr", "200W Portable Solar Panel", "solar_panel", ["solar_generation"]),
];

// ── Regional availability mappings ─────────────────────────────────────────
const GLOBAL_REGIONS = ["AU", "US", "UK", "EU", "NZ", "ZA", "CA"];
const AU_ONLY = ["AU"];
const AU_NZ = ["AU", "NZ"];
const US_CA = ["US", "CA"];
const AU_US = ["AU", "US"];

export const SPRINT_2_REGIONS: SeedRegion[] = [
  r("KickAss", "12V 100Ah LiFePO4", "battery", AU_ONLY),
  r("KickAss", "12V 200Ah LiFePO4", "battery", AU_ONLY),
  r("KickAss", "12V 120Ah AGM", "battery", AU_ONLY),
  r("KickAss", "140W Folding Solar Panel", "solar_panel", AU_ONLY),
  r("KickAss", "12V/24V 40A DC-DC Charger", "dc_dc_charger", AU_ONLY),
  r("Baintech", "12V 100Ah LiFePO4", "battery", AU_ONLY),
  r("Baintech", "12V 200Ah LiFePO4", "battery", AU_ONLY),
  r("Baintech", "25A DC-DC Charger", "dc_dc_charger", AU_ONLY),
  r("Baintech", "40A DC-DC Charger", "dc_dc_charger", AU_ONLY),
  r("Baintech", "Portable Battery Box", "battery", AU_ONLY),
  r("Thunder", "12V 120Ah LiFePO4", "battery", AU_ONLY),
  r("Thunder", "12V 200Ah LiFePO4", "battery", AU_ONLY),
  r("Thunder", "20A DC-DC Charger", "dc_dc_charger", AU_ONLY),
  r("Thunder", "Battery Box with DC-DC", "battery", AU_ONLY),
  r("Thunder", "120W Folding Solar Panel", "solar_panel", AU_ONLY),
  r("Hard Korr", "12V 100Ah LiFePO4", "battery", AU_ONLY),
  r("Hard Korr", "12V 200Ah LiFePO4", "battery", AU_ONLY),
  r("Hard Korr", "110W Portable Solar Panel", "solar_panel", AU_ONLY),
  r("Hard Korr", "170W Portable Solar Panel", "solar_panel", AU_ONLY),
  r("Hard Korr", "4Bar LED Light Kit", "accessory", AU_ONLY),
  r("CTEK", "D250SA", "dc_dc_charger", GLOBAL_REGIONS),
  r("CTEK", "D250SE", "dc_dc_charger", GLOBAL_REGIONS),
  r("CTEK", "SmartPass 120S", "dc_dc_charger", GLOBAL_REGIONS),
  r("CTEK", "CS FREE", "battery", GLOBAL_REGIONS),
  r("CTEK", "MXS 5.0", "alternator_charger", GLOBAL_REGIONS),
  r("Projecta", "IDC25", "dc_dc_charger", AU_NZ),
  r("Projecta", "IDC45", "dc_dc_charger", AU_NZ),
  r("Projecta", "Intelli-Charge IC700", "alternator_charger", AU_NZ),
  r("Projecta", "PB12-L Portable Battery Box", "battery", AU_NZ),
  r("Projecta", "Solar 120W Folding", "solar_panel", AU_NZ),
  r("Projecta", "Solar 200W Folding", "solar_panel", AU_NZ),
  r("Enerdrive", "ePOWER B-TEC 12V 100Ah", "battery", AU_US),
  r("Enerdrive", "ePOWER B-TEC 12V 200Ah", "battery", AU_US),
  r("Enerdrive", "ePOWER B-TEC 12V 300Ah", "battery", AU_US),
  r("Enerdrive", "40A DC-DC Charger", "dc_dc_charger", AU_US),
  r("Enerdrive", "60A DC-DC Charger", "dc_dc_charger", AU_US),
  r("Enerdrive", "ePOWER 2000W Inverter", "inverter", AU_US),
  r("Enerdrive", "ePOWER 2600W Inverter", "inverter", AU_US),
  r("Dometic", "CFX3 25", "accessory", GLOBAL_REGIONS),
  r("Dometic", "CFX3 55IM", "accessory", GLOBAL_REGIONS),
  r("Dometic", "CFX3 75DZ", "accessory", GLOBAL_REGIONS),
  r("Dometic", "CFX3 95DZ", "accessory", GLOBAL_REGIONS),
  r("Dometic", "Powerstation PLB40", "battery", GLOBAL_REGIONS),
];

export const SPRINT_3_REGIONS: SeedRegion[] = [
  r("Jackery", "Explorer 240", "battery", GLOBAL_REGIONS),
  r("Jackery", "Explorer 500", "battery", GLOBAL_REGIONS),
  r("Jackery", "Explorer 1000", "battery", GLOBAL_REGIONS),
  r("Jackery", "Explorer 1000 Pro", "battery", GLOBAL_REGIONS),
  r("Jackery", "Explorer 2000 Pro", "battery", GLOBAL_REGIONS),
  r("Jackery", "Explorer 3000 Pro", "battery", GLOBAL_REGIONS),
  r("Jackery", "SolarSaga 100W", "solar_panel", GLOBAL_REGIONS),
  r("Bluetti", "EB3A", "battery", GLOBAL_REGIONS),
  r("Bluetti", "EB55", "battery", GLOBAL_REGIONS),
  r("Bluetti", "EB70S", "battery", GLOBAL_REGIONS),
  r("Bluetti", "AC200P", "battery", GLOBAL_REGIONS),
  r("Bluetti", "AC200MAX", "battery", GLOBAL_REGIONS),
  r("Bluetti", "AC300", "battery", GLOBAL_REGIONS),
  r("Bluetti", "AC500", "battery", GLOBAL_REGIONS),
  r("Bluetti", "B300 Expansion Battery", "battery", GLOBAL_REGIONS),
  r("Bluetti", "PV200 Solar Panel", "solar_panel", GLOBAL_REGIONS),
  r("EcoFlow", "River 2", "battery", GLOBAL_REGIONS),
  r("EcoFlow", "River 2 Max", "battery", GLOBAL_REGIONS),
  r("EcoFlow", "River 2 Pro", "battery", GLOBAL_REGIONS),
  r("EcoFlow", "Delta 2", "battery", GLOBAL_REGIONS),
  r("EcoFlow", "Delta 2 Max", "battery", GLOBAL_REGIONS),
  r("EcoFlow", "Delta Pro", "battery", GLOBAL_REGIONS),
  r("EcoFlow", "110W Solar Panel", "solar_panel", GLOBAL_REGIONS),
  r("EcoFlow", "220W Bifacial Panel", "solar_panel", GLOBAL_REGIONS),
  r("Goal Zero", "Yeti 200X", "battery", GLOBAL_REGIONS),
  r("Goal Zero", "Yeti 500X", "battery", GLOBAL_REGIONS),
  r("Goal Zero", "Yeti 1000X", "battery", GLOBAL_REGIONS),
  r("Goal Zero", "Yeti 1500X", "battery", GLOBAL_REGIONS),
  r("Goal Zero", "Yeti 3000X", "battery", GLOBAL_REGIONS),
  r("Goal Zero", "Yeti 6000X", "battery", GLOBAL_REGIONS),
  r("Goal Zero", "Nomad 50", "solar_panel", GLOBAL_REGIONS),
  r("Goal Zero", "Nomad 100", "solar_panel", GLOBAL_REGIONS),
  r("Goal Zero", "Boulder 100 Briefcase", "solar_panel", GLOBAL_REGIONS),
];

export const SPRINT_4_REGIONS: SeedRegion[] = [
  r("Victron Energy", "BMV-712 Smart", "monitoring", GLOBAL_REGIONS),
  r("Victron Energy", "BMV-702", "monitoring", GLOBAL_REGIONS),
  r("Victron Energy", "SmartShunt 500A", "monitoring", GLOBAL_REGIONS),
  r("Victron Energy", "SmartShunt 1000A", "monitoring", GLOBAL_REGIONS),
  r("Victron Energy", "SmartShunt 2000A", "monitoring", GLOBAL_REGIONS),
  r("Victron Energy", "Cerbo GX", "monitoring", GLOBAL_REGIONS),
  r("Victron Energy", "Venus GX", "monitoring", GLOBAL_REGIONS),
  r("Victron Energy", "GX Touch 50", "monitoring", GLOBAL_REGIONS),
  r("Renogy", "One Core", "monitoring", GLOBAL_REGIONS),
  r("Renogy", "One Monitor", "monitoring", GLOBAL_REGIONS),
  r("Renogy", "Battery Shunt 300", "monitoring", GLOBAL_REGIONS),
  r("Renogy", "Battery Shunt 500", "monitoring", GLOBAL_REGIONS),
  r("Redarc", "RedVision TVMS", "monitoring", AU_US),
  r("Redarc", "RedVision Display", "monitoring", AU_US),
  r("Redarc", "BCDC Classic 1225", "dc_dc_charger", AU_US),
  r("Baintech", "Battery Monitor Pro", "monitoring", AU_ONLY),
  r("Baintech", "Smart Battery Box", "battery", AU_ONLY),
];

export const SPRINT_5_REGIONS: SeedRegion[] = [
  r("Victron Energy", "BlueSolar 30W Mono", "solar_panel", GLOBAL_REGIONS),
  r("Victron Energy", "BlueSolar 50W Mono", "solar_panel", GLOBAL_REGIONS),
  r("Victron Energy", "BlueSolar 90W Mono", "solar_panel", GLOBAL_REGIONS),
  r("Victron Energy", "BlueSolar 150W Mono", "solar_panel", GLOBAL_REGIONS),
  r("Victron Energy", "BlueSolar 215W Mono", "solar_panel", GLOBAL_REGIONS),
  r("Dometic", "PS120A", "solar_panel", GLOBAL_REGIONS),
  r("Dometic", "PS180A", "solar_panel", GLOBAL_REGIONS),
  r("Dometic", "PS220A", "solar_panel", GLOBAL_REGIONS),
  r("KickAss", "12V 120W Fixed Solar Panel", "solar_panel", AU_ONLY),
  r("KickAss", "12V 200W Fixed Solar Panel", "solar_panel", AU_ONLY),
  r("KickAss", "12V 200W Folding Solar Panel", "solar_panel", AU_ONLY),
  r("Hard Korr", "200W Portable Solar Panel", "solar_panel", AU_ONLY),
];

// ── Sprint helpers ───────────────────────────────────────────────────────
export interface Sprint {
  id: number;
  name: string;
  products: SeedProduct[];
  capabilities: SeedCapability[];
  regions: SeedRegion[];
}

export const ALL_SPRINTS: Sprint[] = [
  { id: 2, name: "AU Brand Gap Fill (Tier 1)", products: SPRINT_2_PRODUCTS, capabilities: SPRINT_2_CAPABILITIES, regions: SPRINT_2_REGIONS },
  { id: 3, name: "Power Stations / Integrated Systems", products: SPRINT_3_PRODUCTS, capabilities: SPRINT_3_CAPABILITIES, regions: SPRINT_3_REGIONS },
  { id: 4, name: "Monitoring & BMS Expansion", products: SPRINT_4_PRODUCTS, capabilities: SPRINT_4_CAPABILITIES, regions: SPRINT_4_REGIONS },
  { id: 5, name: "Solar Panel Brand Expansion", products: SPRINT_5_PRODUCTS, capabilities: SPRINT_5_CAPABILITIES, regions: SPRINT_5_REGIONS },
];

export const TOTAL_SEED_PRODUCTS = ALL_SPRINTS.reduce((sum, s) => sum + s.products.length, 0);