import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { MOCK_SOLAR_PANELS, MOCK_MPPTS, MOCK_BATTERIES } from "@/mocks/solarProducts";
import type { SolarPanelProduct, MpptProduct, BatteryProduct } from "@/lib/solarEngine";

export function useSolarProducts() {
  const [panels, setPanels] = useState<SolarPanelProduct[]>([]);
  const [mppts, setMppts] = useState<MpptProduct[]>([]);
  const [batteries, setBatteries] = useState<BatteryProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: panelData, error: panelError } = await supabase
        .from("products")
        .select(
          "id, brand, model_name, watt_peak_wp, voc_v, vmp_v, isc_a, imp_a, panel_efficiency_percent, dimensions_mm, panel_type",
        )
        .eq("category", "solar_panel")
        .eq("status", "approved")
        .order("brand");

      if (panelError) throw panelError;

      const { data: mpptData, error: mpptError } = await supabase
        .from("products")
        .select(
          "id, brand, model_name, max_pv_voltage_v, mppt_charge_current_a, battery_voltage_range",
        )
        .eq("category", "mppt_charger")
        .eq("status", "approved")
        .order("brand");

      if (mpptError) throw mpptError;

      const dbPanels = (panelData || []).map((p) => ({
        id: p.id,
        brand: p.brand || "Unknown",
        modelName: p.model_name || "Unnamed",
        wattPeakWp: p.watt_peak_wp || 0,
        vocV: p.voc_v,
        vmpV: p.vmp_v,
        iscA: p.isc_a,
        impA: p.imp_a,
        efficiencyPercent: p.panel_efficiency_percent,
        dimensionsMm: p.dimensions_mm,
        panelType: p.panel_type,
        tempCoefficient: -0.004,
        vocTempCoefficient: -0.003,
      }));

      const dbMppts = (mpptData || []).map((m) => ({
        id: m.id,
        brand: m.brand || "Unknown",
        modelName: m.model_name || "Unnamed",
        maxPvVoltageV: m.max_pv_voltage_v,
        mpptChargeCurrentA: m.mppt_charge_current_a,
        batteryVoltageRange: m.battery_voltage_range,
        efficiencyPercent: 97,
      }));

      const { data: batteryData, error: batteryError } = await supabase
        .from("products")
        .select(
          "id, brand, model_name, capacity_ah, voltage_v, chemistry, weight_kg, max_charge_current_a, cycle_life, bms_included",
        )
        .eq("category", "battery")
        .eq("status", "approved")
        .order("brand");

      if (batteryError) throw batteryError;

      const dbBatteries = (batteryData || []).map((b) => ({
        id: b.id,
        brand: b.brand || "Unknown",
        modelName: b.model_name || "Unnamed",
        capacityAh: b.capacity_ah || 0,
        voltage: b.voltage_v || 12,
        chemistry: b.chemistry || "lifepo4",
        type: b.chemistry || null,
        bmsIncluded: b.bms_included ?? null,
        weightKg: b.weight_kg ?? null,
        maxChargeCurrentA: b.max_charge_current_a ?? null,
        cycleLife: b.cycle_life ?? null,
      }));

      setPanels(dbPanels.length > 0 ? dbPanels : MOCK_SOLAR_PANELS);
      setMppts(dbMppts.length > 0 ? dbMppts : MOCK_MPPTS);
      setBatteries(dbBatteries.length > 0 ? dbBatteries : MOCK_BATTERIES);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load products");
      setPanels(MOCK_SOLAR_PANELS);
      setMppts(MOCK_MPPTS);
      setBatteries(MOCK_BATTERIES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return { panels, mppts, batteries, loading, error, refetch: fetchProducts };
}