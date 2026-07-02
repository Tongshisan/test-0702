/**
 * useMaintenanceReminders — Auto-generated component ageing reminders
 * Generates reminders based on install date + component type
 */
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";
import { getEffectiveComponents } from "@/lib/componentsBridge";

export interface MaintenanceReminder {
  id: string;
  component_type: string;
  component_label: string;
  reminder_type: string;
  due_date: string | null;
  due_km: number | null;
  status: "pending" | "done" | "dismissed";
  priority: "low" | "medium" | "high" | "critical";
  message: string;
  action_path: string | null;
  action_label: string | null;
}

const REMINDER_RULES: Array<{
  componentType: string;
  months: number;
  label: string;
  message: string;
  priority: "low" | "medium" | "high" | "critical";
  actionPath: string | null;
  actionLabel: string | null;
}> = [
  { componentType: "battery", months: 18, label: "Capacity test", message: "Battery is 18+ months old — run a capacity test to check for degradation", priority: "medium", actionPath: "/health-check", actionLabel: "Run capacity test" },
  { componentType: "lifepo4", months: 24, label: "BMS check", message: "LiFePO4 battery is 2+ years old — check BMS firmware and cell balance", priority: "medium", actionPath: "/health-check", actionLabel: "Check BMS" },
  { componentType: "agm", months: 12, label: "Capacity test", message: "AGM battery is 12+ months old — capacity may be down 15-30%. Test and consider upgrade", priority: "high", actionPath: "/lithium-upgrade", actionLabel: "Explore LiFePO4" },
  { componentType: "solar_panel", months: 36, label: "Panel inspection", message: "Solar panels are 3+ years old — clean panels, check MC4 connectors, inspect for micro-cracks", priority: "medium", actionPath: "/panel-checker", actionLabel: "Inspect panels" },
  { componentType: "mppt", months: 24, label: "MPPT firmware", message: "MPPT controller is 2+ years old — check for firmware updates and clean terminals", priority: "low", actionPath: "/monitoring-connect", actionLabel: "Check firmware" },
  { componentType: "inverter", months: 12, label: "Torque check", message: "Inverter is 12+ months old — check DC terminal torques, fan operation, and clean dust", priority: "medium", actionPath: "/health-check", actionLabel: "Health check" },
  { componentType: "dcdc", months: 18, label: "DC-DC check", message: "DC-DC charger is 18+ months old — check alternator cable condition and terminal tightness", priority: "low", actionPath: "/cable-checker", actionLabel: "Check cables" },
  { componentType: "cable", months: 24, label: "Cable inspection", message: "Cables are 2+ years old — check for chafing, corrosion at terminals, and hot spots", priority: "high", actionPath: "/cable-checker", actionLabel: "Inspect cables" },
  { componentType: "fuse", months: 12, label: "Fuse check", message: "Fuses are 12+ months old — verify ratings still match your load profile, check for corrosion", priority: "medium", actionPath: "/cable-checker", actionLabel: "Check fuses" },
];

function getAgeMonths(installDate: string | null | undefined): number {
  if (!installDate) return 0;
  return Math.floor((Date.now() - new Date(installDate).getTime()) / (1000 * 60 * 60 * 24 * 30));
}

function deriveInstallDate(system: OffGridSystem, componentType: string): string | null {
  const fallback = system.createdAt ?? null;
  // For battery, prefer battery install date if logged
  if (componentType === "battery" || componentType === "lifepo4" || componentType === "agm") {
    return fallback;
  }
  if (componentType === "solar_panel") return fallback;
  if (componentType === "mppt") return fallback;
  if (componentType === "inverter") return fallback;
  if (componentType === "dcdc") return fallback;
  return fallback;
}

export function useMaintenanceReminders(systemId: string | null, system: OffGridSystem | null) {
  const { user } = useAuth();
  const [reminders, setReminders] = useState<MaintenanceReminder[]>([]);
  const [loading, setLoading] = useState(false);

  const loadReminders = useCallback(async () => {
    if (!systemId || !user) return;
    setLoading(true);
    const { data } = await supabase
      .from("maintenance_reminders")
      .select("*")
      .eq("system_id", systemId)
      .eq("user_id", user.id)
      .order("due_date", { ascending: true });
    setReminders((data as MaintenanceReminder[]) ?? []);
    setLoading(false);
  }, [systemId, user]);

  useEffect(() => { loadReminders(); }, [loadReminders]);

  const generateReminders = useCallback(async () => {
    if (!system || !systemId || !user) return;
    // Use getEffectiveComponents to support both existingComponents AND atomicInventory rigs
    const ec = getEffectiveComponents(system);
    const newReminders: Omit<MaintenanceReminder, "id">[] = [];

    // Check each component type
    const componentChecks: Array<{ type: string; label: string; exists: boolean; chemistry?: string }> = [
      { type: "battery", label: "Battery Bank", exists: !!ec?.battery, chemistry: ec?.battery?.chemistry },
      { type: "solar_panel", label: "Solar Panels", exists: !!ec?.panels },
      { type: "mppt", label: "MPPT Controller", exists: !!ec?.mppt },
      { type: "inverter", label: "Inverter", exists: !!ec?.inverter },
      { type: "dcdc", label: "DC-DC Charger", exists: !!ec?.dcdc },
    ];

    for (const comp of componentChecks) {
      if (!comp.exists) continue;
      const installDate = deriveInstallDate(system, comp.type);
      const ageMonths = getAgeMonths(installDate);

      // Battery chemistry-specific rules
      const rulesToCheck = comp.type === "battery" && comp.chemistry
        ? REMINDER_RULES.filter((r) => r.componentType === comp.chemistry || r.componentType === "battery")
        : REMINDER_RULES.filter((r) => r.componentType === comp.type);

      for (const rule of rulesToCheck) {
        if (ageMonths >= rule.months) {
          const dueDate = installDate
            ? new Date(new Date(installDate).getTime() + rule.months * 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
            : null;
          newReminders.push({
            component_type: comp.type,
            component_label: comp.label,
            reminder_type: rule.label,
            due_date: dueDate,
            due_km: null,
            status: "pending",
            priority: rule.priority,
            message: rule.message,
            action_path: rule.actionPath,
            action_label: rule.actionLabel,
          });
        }
      }
    }

    // Also check cable/fuse age based on system creation
    const systemAge = getAgeMonths(system.createdAt);
    for (const rule of REMINDER_RULES.filter((r) => r.componentType === "cable" || r.componentType === "fuse")) {
      if (systemAge >= rule.months) {
        const dueDate = system.createdAt
          ? new Date(new Date(system.createdAt).getTime() + rule.months * 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
          : null;
        newReminders.push({
          component_type: rule.componentType,
          component_label: rule.componentType === "cable" ? "Cable Runs" : "Fuse Protection",
          reminder_type: rule.label,
          due_date: dueDate,
          due_km: null,
          status: "pending",
          priority: rule.priority,
          message: rule.message,
          action_path: rule.actionPath,
          action_label: rule.actionLabel,
        });
      }
    }

    // Upsert into DB (avoid duplicates by component_type + reminder_type)
    for (const reminder of newReminders) {
      await supabase.from("maintenance_reminders").upsert(
        {
          user_id: user.id,
          system_id: systemId,
          component_type: reminder.component_type,
          component_label: reminder.component_label,
          reminder_type: reminder.reminder_type,
          due_date: reminder.due_date,
          status: "pending",
          priority: reminder.priority,
          message: reminder.message,
          action_path: reminder.action_path,
          action_label: reminder.action_label,
        },
        { onConflict: "user_id,system_id,component_type,reminder_type" }
      );
    }

    await loadReminders();
  }, [system, systemId, user, loadReminders]);

  const dismissReminder = useCallback(async (id: string) => {
    await supabase.from("maintenance_reminders").update({ status: "dismissed", dismissed_at: new Date().toISOString() }).eq("id", id);
    await loadReminders();
  }, [loadReminders]);

  const completeReminder = useCallback(async (id: string) => {
    await supabase.from("maintenance_reminders").update({ status: "done", completed_at: new Date().toISOString() }).eq("id", id);
    await loadReminders();
  }, [loadReminders]);

  return { reminders, loading, generateReminders, dismissReminder, completeReminder, refresh: loadReminders };
}