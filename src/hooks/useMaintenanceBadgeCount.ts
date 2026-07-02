/**
 * useMaintenanceBadgeCount — unified badge count from Supabase
 *
 * Reads from:
 * 1. maintenance_reminders (pending / overdue component ageing reminders)
 * 2. maintenance_data with data_type="maintenance_v2" (service, warranty, admin items)
 *
 * Falls back to localStorage if no cloud data found.
 */

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import type { MaintenanceReminder } from "@/hooks/useMaintenanceReminders";
import { safeParseJson } from "@/lib/safeStorage";

export function useMaintenanceBadgeCount(systemId: string | null): number {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!systemId) return;

    const load = async () => {
      let total = 0;

      // ── 1. Maintenance reminders ──
      if (user) {
        const { data: reminders } = await supabase
          .from("maintenance_reminders")
          .select("due_date,due_km,current_km")
          .eq("system_id", systemId)
          .eq("user_id", user.id)
          .eq("status", "pending");

        if (reminders) {
          const now = new Date();
          total += (reminders as MaintenanceReminder[]).filter((r) => {
            if (r.due_date && new Date(r.due_date) < now) return true;
            if (r.due_km != null && r.current_km != null && r.current_km >= r.due_km) return true;
            return false;
          }).length;
        }
      }

      // ── 2. Service / warranty / admin items from maintenance_data ──
      let currentKm = 0;
      let serviceItems: Array<{
        next_due_km?: number;
        next_due_date?: string;
        last_done_km?: number;
        last_done_date?: string;
        interval_km?: number;
        interval_months?: number;
      }> = [];
      let warrantyItems: Array<{ expiry_date: string }> = [];
      let adminItems: Array<{ renewal_date?: string }> = [];

      if (user) {
        const { data: md } = await supabase
          .from("maintenance_data")
          .select("data")
          .eq("system_id", systemId)
          .eq("user_id", user.id)
          .eq("data_type", "maintenance_v2")
          .maybeSingle();

        if (md?.data) {
          const d = md.data as Record<string, unknown>;
          currentKm = (d.currentKm as number) ?? 0;
          serviceItems = (d.serviceItems as typeof serviceItems) ?? [];
          warrantyItems = (d.warrantyItems as typeof warrantyItems) ?? [];
          adminItems = (d.adminItems as typeof adminItems) ?? [];
        }
      }

      // Fallback to localStorage if cloud missing
      if (serviceItems.length === 0 && warrantyItems.length === 0 && adminItems.length === 0) {
        const raw = localStorage.getItem(`offgrid_maintenance_v2_${systemId}`);
        const d = safeParseJson(raw, null) as Record<string, unknown> | null;
        if (d) {
          currentKm = (d.currentKm as number) ?? 0;
          serviceItems = (d.serviceItems as typeof serviceItems) ?? [];
          warrantyItems = (d.warrantyItems as typeof warrantyItems) ?? [];
          adminItems = (d.adminItems as typeof adminItems) ?? [];
        }
      }

      // Service items overdue
      total += serviceItems.filter((item) => {
        const kmDue = item.next_due_km ?? (item.last_done_km && item.interval_km ? item.last_done_km + item.interval_km : null);
        const dateDue = item.next_due_date ?? (item.last_done_date && item.interval_months
          ? new Date(new Date(item.last_done_date).getTime() + item.interval_months * 30 * 86400000).toISOString().split("T")[0]
          : null);
        return (kmDue && currentKm > 0 && currentKm >= kmDue) || (dateDue && new Date(dateDue) < new Date());
      }).length;

      // Warranties expiring in 30 days
      total += warrantyItems.filter((item) => {
        const daysLeft = Math.floor((new Date(item.expiry_date).getTime() - Date.now()) / 86400000);
        return daysLeft >= 0 && daysLeft <= 30;
      }).length;

      // Admin renewals due in 60 days
      total += adminItems.filter((item) => {
        if (!item.renewal_date) return false;
        const daysLeft = Math.floor((new Date(item.renewal_date).getTime() - Date.now()) / 86400000);
        return daysLeft >= 0 && daysLeft <= 60;
      }).length;

      setCount(total);
    };

    load();
  }, [systemId, user]);

  return count;
}