/**
 * MaintenanceAlertsCard — Shows overdue and upcoming maintenance items
 * from RigHubMaintenance's rule engine on the CompanionHome dashboard.
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useActiveRig } from "@/hooks/useActiveRig";
import type { OffGridSystem } from "@/lib/systemData";
import { getOverdueRules, getUpcomingRules, type MaintenanceRule } from "@/lib/maintenanceRules";
import { getEffectiveComponents } from "@/lib/componentsBridge";
import { useToast } from "@/contexts/ToastContext";
import { safeParseJson } from "@/lib/safeStorage";

interface AlertItem {
  id: string;
  componentType: string;
  componentLabel: string;
  rule: MaintenanceRule;
  isOverdue: boolean;
}

function getComponentsWithDates(system: OffGridSystem): Array<{ type: string; label: string; installDate: string | null }> {
  // Use getEffectiveComponents — supports both existingComponents AND atomicInventory rigs
  const ec = getEffectiveComponents(system);
  const fallback = system.createdAt ?? new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  const items: Array<{ type: string; label: string; installDate: string | null }> = [];
  if (ec?.battery) items.push({ type: ec.battery.chemistry ?? "lifepo4", label: `Battery \u2014 ${ec.battery.brand ?? ""} ${ec.battery.ah * (ec.battery.qty ?? 1)}Ah`, installDate: fallback });
  if (ec?.panels) items.push({ type: "solar_panel", label: `Solar \u2014 ${ec.panels.qty}\u00d7 ${ec.panels.watts}W`, installDate: fallback });
  if (ec?.mppt) items.push({ type: "mppt", label: `MPPT \u2014 ${ec.mppt.brand ?? ""} ${ec.mppt.maxChargeA}A`, installDate: fallback });
  if (ec?.inverter) items.push({ type: "inverter", label: `Inverter \u2014 ${ec.inverter.brand ?? ""} ${ec.inverter.watts}W`, installDate: fallback });
  if (ec?.dcdc) items.push({ type: "dcdc", label: `DC-DC \u2014 ${ec.dcdc.brand ?? ""} ${ec.dcdc.outputA}A`, installDate: fallback });
  return items;
}

export default function MaintenanceAlertsCard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { activeRig } = useActiveRig();
  const system = activeRig ?? null;
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [serviceLog, setServiceLog] = useState<Array<{ id: string; component_type: string; performed_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load dismissed from localStorage
    try {
      const raw = localStorage.getItem("offgrid_maintenance_dismissed_dashboard");
      if (raw) setDismissed(new Set(safeParseJson(raw, [] as string[])));
    } catch { /* ignore */ }

    // Load service log from Supabase
    if (user && system) {
      supabase
        .from("service_log")
        .select("id, component_type, performed_at")
        .eq("system_id", system.id)
        .eq("user_id", user.id)
        .order("performed_at", { ascending: false })
        .limit(20)
        .then(({ data }) => {
          if (data) setServiceLog(data as typeof serviceLog);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user, system?.id]);

  const alerts = useMemo(() => {
    if (!system) return [];
    const components = getComponentsWithDates(system);
    const all: AlertItem[] = [];
    const loggedRecently = new Set(serviceLog.map((s) => s.component_type));

    for (const comp of components) {
      if (!comp.installDate) continue;
      // Skip if this component type was logged in the last 7 days
      if (loggedRecently.has(comp.type)) continue;

      for (const rule of getOverdueRules(comp.type, comp.installDate)) {
        const key = `${comp.type}-${rule.id}`;
        if (!dismissed.has(key)) {
          all.push({ id: key, componentType: comp.type, componentLabel: comp.label, rule, isOverdue: true });
        }
      }
      for (const rule of getUpcomingRules(comp.type, comp.installDate, 3)) {
        const key = `${comp.type}-${rule.id}`;
        if (!dismissed.has(key)) {
          all.push({ id: key, componentType: comp.type, componentLabel: comp.label, rule, isOverdue: false });
        }
      }
    }
    return all;
  }, [system, serviceLog, dismissed]);

  const handleDismiss = (key: string) => {
    const next = new Set(dismissed);
    next.add(key);
    setDismissed(next);
    try {
      localStorage.setItem("offgrid_maintenance_dismissed_dashboard", JSON.stringify([...next]));
    } catch { /* ignore */ }
    showToast("Dismissed", "info");
  };

  const handleLogService = async (item: AlertItem) => {
    if (!user || !system) {
      showToast("Sign in to log services", "warning");
      return;
    }
    const entry = {
      id: `svc-${Date.now()}`,
      system_id: system.id,
      user_id: user.id,
      component_type: item.componentType,
      description: `Dashboard: ${item.rule.label}`,
      performed_at: new Date().toISOString(),
    };
    await supabase.from("service_log").insert(entry);
    setServiceLog((prev) => [entry, ...prev]);
    handleDismiss(item.id);
    showToast("Service logged!", "success");
  };

  const overdue = alerts.filter((a) => a.isOverdue);
  const upcoming = alerts.filter((a) => !a.isOverdue);

  if (loading) return null;
  if (alerts.length === 0) return null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: overdue.length > 0 ? "color-mix(in srgb, var(--color-danger) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
            <i className="ri-tools-line text-sm" style={{ color: overdue.length > 0 ? "var(--color-danger)" : "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Maintenance Alerts</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {overdue.length > 0 ? `${overdue.length} overdue, ${upcoming.length} upcoming` : `${upcoming.length} items coming up`}
            </p>
          </div>
        </div>
        <Link to="/maintenance" className="text-[11px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-warning)" }}>
          Full hub <i className="ri-arrow-right-line" />
        </Link>
      </div>

      <div className="p-4 flex flex-col gap-2.5">
        {overdue.slice(0, 3).map((item) => (
          <div key={item.id} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-danger) 3%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)" }}>
              <i className={`${item.rule.icon} text-sm`} style={{ color: "var(--color-danger)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{item.rule.label}</p>
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>OVERDUE</span>
              </div>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{item.componentLabel}</p>
              <p className="text-[10px] leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>{item.rule.message}</p>
              <div className="flex items-center gap-2 mt-2">
                <button
                  onClick={() => handleLogService(item)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: item.rule.color }}
                >
                  <i className="ri-check-line" />Mark done
                </button>
                <button
                  onClick={() => handleDismiss(item.id)}
                  className="text-[10px] cursor-pointer"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        ))}

        {upcoming.slice(0, 3 - overdue.length).map((item) => (
          <div key={item.id} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 3%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
              <i className={`${item.rule.icon} text-sm`} style={{ color: "var(--color-warning)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{item.rule.label}</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>DUE SOON</span>
              </div>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{item.componentLabel}</p>
              <p className="text-[10px] leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>{item.rule.message}</p>
              <div className="flex items-center gap-2 mt-2">
                <button
                  onClick={() => handleLogService(item)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: item.rule.color }}
                >
                  <i className="ri-check-line" />Mark done
                </button>
                <button
                  onClick={() => handleDismiss(item.id)}
                  className="text-[10px] cursor-pointer"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        ))}

        {alerts.length > 3 && (
          <Link
            to="/maintenance"
            className="text-center text-[11px] font-bold py-1 cursor-pointer"
            style={{ color: "var(--color-warning)" }}
          >
            +{alerts.length - 3} more alerts <i className="ri-arrow-down-s-line" />
          </Link>
        )}
      </div>
    </div>
  );
}