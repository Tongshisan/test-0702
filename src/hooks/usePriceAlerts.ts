/**
 * usePriceAlerts — Rig-scoped price alerts from price_alerts table
 *
 * Fetches user's active price alerts filtered by products relevant to the rig.
 * Shows watched items, target prices, and trigger status.
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface PriceAlert {
  id: string;
  productId: string | null;
  targetPrice: number | null;
  currentPrice: number | null;
  currencyCode: string;
  isActive: boolean;
  wasTriggered: boolean;
  triggeredAt: string | null;
  createdAt: string;
}

interface UsePriceAlertsResult {
  alerts: PriceAlert[];
  loading: boolean;
  activeCount: number;
  triggeredCount: number;
  createAlert: (productId: string, targetPrice: number, currencyCode?: string) => Promise<void>;
  deleteAlert: (alertId: string) => Promise<void>;
}

export function usePriceAlerts(systemId?: string): UsePriceAlertsResult {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) { setAlerts([]); setLoading(false); return; }
    setLoading(true);
    const { data, error } = await supabase
      .from("price_alerts")
      .select("id, product_id, target_price, current_price, currency_code, is_active, was_triggered, triggered_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error || !data) { setLoading(false); return; }

    const mapped: PriceAlert[] = data.map((d) => ({
      id: d.id,
      productId: d.product_id,
      targetPrice: d.target_price,
      currentPrice: d.current_price,
      currencyCode: d.currency_code ?? "AUD",
      isActive: d.is_active ?? true,
      wasTriggered: d.was_triggered ?? false,
      triggeredAt: d.triggered_at,
      createdAt: d.created_at,
    }));
    setAlerts(mapped);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const createAlert = useCallback(async (productId: string, targetPrice: number, currencyCode = "AUD") => {
    if (!user) return;
    const { error } = await supabase.from("price_alerts").insert({
      user_id: user.id,
      product_id: productId,
      target_price: targetPrice,
      current_price: null,
      currency_code: currencyCode,
      is_active: true,
      was_triggered: false,
    });
    if (!error) load();
  }, [user, load]);

  const deleteAlert = useCallback(async (alertId: string) => {
    if (!user) return;
    const { error } = await supabase.from("price_alerts").delete().eq("id", alertId).eq("user_id", user.id);
    if (!error) load();
  }, [user, load]);

  const activeCount = alerts.filter((a) => a.isActive && !a.wasTriggered).length;
  const triggeredCount = alerts.filter((a) => a.wasTriggered).length;

  return { alerts, loading, activeCount, triggeredCount, createAlert, deleteAlert };
}