import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

/**
 * Product capability seeder edge function.
 * Seeds products with new controller types, port schemas, and monitoring connectivity.
 * Call with POST { action: "seed", products: [...] } or { action: "migrate" }.
 */

const PORT_SCHEMAS: Record<string, unknown> = {
  mppt: {
    positive: [{ id: "pv_pos", label: "PV+", group: "pv", direction: "input" }, { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" }],
    negative: [{ id: "pv_neg", label: "PV-", group: "pv", direction: "input" }, { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" }],
  },
  dcdc: {
    positive: [{ id: "alt_pos", label: "ALT+", group: "alt", direction: "input" }, { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" }],
    negative: [{ id: "alt_neg", label: "ALT-", group: "alt", direction: "input" }, { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" }],
  },
  mppt_dcdc: {
    positive: [{ id: "pv_pos", label: "PV+", group: "pv", direction: "input" }, { id: "alt_pos", label: "ALT+", group: "alt", direction: "input" }, { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" }],
    negative: [{ id: "common_neg", label: "NEG", group: "batt", direction: "output" }],
    sharedNegative: true,
    portGroups: [{ id: "common_neg", portIds: ["common_neg"] }],
  },
  mppt_dcdc_ac: {
    positive: [{ id: "pv_pos", label: "PV+", group: "pv", direction: "input" }, { id: "alt_pos", label: "ALT+", group: "alt", direction: "input" }, { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" }, { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" }],
    negative: [{ id: "common_neg", label: "NEG", group: "batt", direction: "output" }],
    sharedNegative: true,
    portGroups: [{ id: "common_neg", portIds: ["common_neg"] }],
  },
  mppt_ac_inv: {
    positive: [{ id: "pv_pos", label: "PV+", group: "pv", direction: "input" }, { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" }, { id: "batt_pos", label: "BATT+", group: "batt", direction: "bidirectional" }, { id: "ac_out", label: "AC OUT", group: "ac_out", direction: "output" }],
    negative: [{ id: "pv_neg", label: "PV-", group: "pv", direction: "input" }, { id: "batt_neg", label: "BATT-", group: "batt", direction: "bidirectional" }, { id: "ac_out_neutral", label: "AC OUT N", group: "ac_out", direction: "output" }],
  },
  power_hub: {
    positive: [{ id: "pv_pos", label: "PV+", group: "pv", direction: "input" }, { id: "alt_pos", label: "ALT+", group: "alt", direction: "input" }, { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" }, { id: "batt_pos", label: "BATT+", group: "batt", direction: "bidirectional" }, { id: "ac_out", label: "AC OUT", group: "ac_out", direction: "output" }],
    negative: [{ id: "common_neg", label: "NEG", group: "batt", direction: "bidirectional" }],
    sharedNegative: true,
    portGroups: [{ id: "common_neg", portIds: ["common_neg"] }],
  },
};

const MONITORING_CONNECTIVITY: Record<string, unknown> = {
  smartshunt: { builtInBluetooth: true, bluetoothModule: false, canBus: false, wired: true, wifi: false, appCompatible: ["victron_vrm", "bluetooth_victron"] },
  bmv712: { builtInBluetooth: false, bluetoothModule: true, canBus: false, wired: true, wifi: false, appCompatible: ["victron_vrm", "bluetooth_victron"] },
  renogy_bluetooth: { builtInBluetooth: true, bluetoothModule: false, canBus: false, wired: false, wifi: false, appCompatible: ["renogy_dcc"] },
  lynx_smart: { builtInBluetooth: false, bluetoothModule: false, canBus: true, wired: true, wifi: false, appCompatible: ["victron_vrm"] },
  cerbo_gx: { builtInBluetooth: false, bluetoothModule: false, canBus: true, wired: true, wifi: true, appCompatible: ["victron_vrm", "victron_remote"] },
};

interface ProductSeed {
  id: string;
  brand: string;
  model_name: string;
  controller_type?: string;
  port_spec?: Record<string, unknown>;
  shared_negative?: boolean;
  monitoring_connectivity?: Record<string, unknown>;
  capabilities?: string[];
}

// Known products with their new types
const PRODUCT_SEEDS: ProductSeed[] = [
  // Renogy DCC50S — MPPT + DC-DC with common negative
  { id: "renogy-dcc50s", brand: "Renogy", model_name: "DCC50S", controller_type: "mppt_dcdc", port_spec: PORT_SCHEMAS.mppt_dcdc, shared_negative: true, capabilities: ["mppt_charging", "dc_dc_charging", "bluetooth"] },
  // Renogy DCC1212 — DC-DC only
  { id: "renogy-dcc1212", brand: "Renogy", model_name: "DCC1212", controller_type: "dcdc", port_spec: PORT_SCHEMAS.dcdc, shared_negative: false, capabilities: ["dc_dc_charging", "smart_alternator_compatible"] },
  // REDARC Manager30 — MPPT + DC-DC + AC
  { id: "redarc-manager30", brand: "REDARC", model_name: "Manager30", controller_type: "mppt_dcdc_ac", port_spec: PORT_SCHEMAS.mppt_dcdc_ac, shared_negative: true, capabilities: ["mppt_charging", "dc_dc_charging", "ac_charging", "monitoring"] },
  // Victron MultiPlus with MPPT — MPPT + AC + inverter
  { id: "victron-multiplus-mppt", brand: "Victron", model_name: "MultiPlus with MPPT", controller_type: "mppt_ac_inv", port_spec: PORT_SCHEMAS.mppt_ac_inv, shared_negative: false, capabilities: ["mppt_charging", "ac_charging", "ac_inversion", "shore_passthrough", "ve_bus", "can_bus"] },
  // Victron SmartSolar MPPT
  { id: "victron-smartsolar", brand: "Victron", model_name: "SmartSolar MPPT", controller_type: "mppt", port_spec: PORT_SCHEMAS.mppt, shared_negative: false, capabilities: ["mppt_charging", "bluetooth", "ve_direct"] },
  // Victron BMV-712
  { id: "victron-bmv712", brand: "Victron", model_name: "BMV-712", monitoring_connectivity: MONITORING_CONNECTIVITY.bmv712, capabilities: ["monitoring", "shunt", "ve_direct"] },
  // Victron SmartShunt
  { id: "victron-smartshunt", brand: "Victron", model_name: "SmartShunt", monitoring_connectivity: MONITORING_CONNECTIVITY.smartshunt, capabilities: ["monitoring", "shunt", "bluetooth", "ve_direct"] },
  // Victron Lynx Smart BMS
  { id: "victron-lynx", brand: "Victron", model_name: "Lynx Smart BMS", monitoring_connectivity: MONITORING_CONNECTIVITY.lynx_smart, capabilities: ["battery_management", "monitoring", "can_bus", "bluetooth_gateway"] },
  // Victron Cerbo GX
  { id: "victron-cerbo", brand: "Victron", model_name: "Cerbo GX", monitoring_connectivity: MONITORING_CONNECTIVITY.cerbo_gx, capabilities: ["monitoring_hub", "wifi", "can_bus", "ve_bus"] },
  // Renogy Rover 40A
  { id: "renogy-rover40", brand: "Renogy", model_name: "Rover 40A", controller_type: "mppt", port_spec: PORT_SCHEMAS.mppt, shared_negative: false, capabilities: ["mppt_charging"] },
  // Enerdrive ePower 2000W inverter/charger
  { id: "enerdrive-epower-2000", brand: "Enerdrive", model_name: "ePower 2000W Inverter/Charger", capabilities: ["ac_inversion", "ac_charging", "shore_passthrough"] },
];

Deno.serve(async (req) => {
  const { action, products } = await req.json().catch(() => ({ action: null }));

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !supabaseKey) {
    return new Response(JSON.stringify({ error: "Missing Supabase credentials" }), { status: 500 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  if (action === "seed") {
    const seeds = products ?? PRODUCT_SEEDS;
    const results: Array<{ id: string; status: string; error?: string }> = [];

    for (const seed of seeds) {
      const { data, error } = await supabase
        .from("products")
        .update({
          controller_type: seed.controller_type ?? null,
          port_spec: seed.port_spec ?? null,
          shared_negative: seed.shared_negative ?? null,
          monitoring_connectivity: seed.monitoring_connectivity ?? null,
        })
        .eq("id", seed.id)
        .select("id")
        .single();

      if (error) {
        results.push({ id: seed.id, status: "error", error: error.message });
      } else {
        results.push({ id: seed.id, status: "updated" });
      }
    }

    return new Response(JSON.stringify({ action: "seed", results, count: results.length }), { status: 200 });
  }

  if (action === "migrate") {
    // Migrate old controller_type values
    const migrations = [
      { old: "dual_mppt_dcdc", new: "mppt_dcdc" },
      { old: "mppt_dcdc_charger", new: "mppt_dcdc_ac" },
      { old: "all_in_one", new: "power_hub" },
      { old: "all_in_one_monitor", new: "system_monitor" },
    ];

    const results: Array<{ old: string; new: string; count: number }> = [];
    for (const m of migrations) {
      const { data, error } = await supabase
        .from("products")
        .update({ controller_type: m.new })
        .eq("controller_type", m.old);

      results.push({
        old: m.old,
        new: m.new,
        count: data?.length ?? (error ? 0 : 1),
      });
    }

    return new Response(JSON.stringify({ action: "migrate", results }), { status: 200 });
  }

  if (action === "list") {
    const { data, error } = await supabase
      .from("products")
      .select("id, brand, model_name, controller_type, port_spec, shared_negative, monitoring_connectivity")
      .not("controller_type", "is", null)
      .limit(100);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 500 });
    }

    return new Response(JSON.stringify({ products: data }), { status: 200 });
  }

  return new Response(JSON.stringify({ error: "Unknown action. Use 'seed', 'migrate', or 'list'" }), { status: 400 });
});
