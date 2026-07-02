// useWattDailyBriefing.ts
import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveSetup } from "@/hooks/useActiveSetup";
import { supabase } from "@/lib/supabase";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import { safeJsonParse } from "@/lib/storageSchemas";
import { DismissedIdsSchema, SystemsArraySchema, BriefingCacheSchema } from "@/lib/storageSchemas";

export interface BriefingItem {
  id: string;
  type: "alert" | "suggestion" | "info" | "task" | "weather";
  icon: string;
  title: string;
  message: string;
  priority: number;
  link?: string;
  linkLabel?: string;
  dismissible: boolean;
}

export interface DailyBriefing {
  items: BriefingItem[];
  lastUpdated: string;
  hasUnread: boolean;
}

const STORAGE_KEY = "watt_daily_briefing";
const DISMISSED_KEY = "watt_briefing_dismissed";

function readDismissed(): string[] {
  return safeJsonParse(localStorage.getItem(DISMISSED_KEY), DismissedIdsSchema, []);
}

function writeDismissed(ids: string[]): void {
  try { localStorage.setItem(DISMISSED_KEY, JSON.stringify(ids)); }
  catch { /* ignore */ }
  const userId = (() => {
    try {
      const raw = localStorage.getItem("sb-");
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return parsed?.user?.id as string | undefined || null;
    } catch { return null; }
  })();
  if (userId) {
    import("@/lib/userFlags").then(({ saveDismissedSet }) => {
      saveDismissedSet(userId, "watt_briefing_dismissed", new Set(ids)).catch(() => {});
    });
  }
}

export function useWattDailyBriefing(): DailyBriefing & { dismiss: (id: string) => void; refresh: () => void } {
  const { user, authReady } = useAuth();
  const setup = useActiveSetup();
  const [items, setItems] = useState<BriefingItem[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);

  const generateBriefing = useCallback(async () => {
    const briefing: BriefingItem[] = [];
    if (!setup.id) return briefing;

    let batteryAh = 0;
    let batteryChemistry: string | null = null;
    let panelWatts = 0;
    let hasBattery = false;
    let hasPanels = false;
    let hasMppt = false;
    let hasInverter = false;
    let systemAgeMonths = 0;

    const systems = safeJsonParse(localStorage.getItem("offgrid_saved_systems"), SystemsArraySchema, []);
    const sys = systems.find((s) => s.id === setup.id);
    if (sys?.existingComponents) {
      const ec = sys.existingComponents;
      if (ec.battery) { hasBattery = true; batteryAh = ec.battery.ah * ec.battery.qty; batteryChemistry = ec.battery.chemistry ?? null; }
      if (ec.panels) { hasPanels = true; panelWatts = ec.panels.watts * ec.panels.qty; }
      if (ec.mppt) hasMppt = true;
      if (ec.inverter) hasInverter = true;
      if (sys.createdAt) systemAgeMonths = Math.floor((Date.now() - new Date(sys.createdAt).getTime()) / (1000 * 60 * 60 * 24 * 30));
    }

    let totalWh = 0;
    let peakAcW = 0;
    try {
      const profiles = loadAllLoadProfiles();
      const profile = profiles.find((p) => p.setupId === setup.id);
      if (profile) {
        totalWh = profile.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0)
          + profile.acLoads.filter((l) => l.enabled).reduce((s, l) => s + l.watts * l.hoursPerDay * l.qty, 0);
        peakAcW = profile.acLoads.filter((l) => l.enabled).reduce((s, l) => Math.max(s, (l.peakWatts ?? l.watts) * l.qty), 0);
      }
    } catch { /* ignore */ }

    const voltage = setup.voltage_num ?? 12;
    const usableWh = batteryAh * voltage * (batteryChemistry === "lifepo4" ? 0.8 : 0.5);

    if (!hasBattery) {
      briefing.push({ id: "missing-battery", type: "alert", icon: "ri-battery-2-charge-line", title: "No battery configured", message: "Your rig has no battery bank. This is required for all other calculations.", priority: 1, link: "/rigs", linkLabel: "Log battery", dismissible: false });
    }
    if (!hasPanels) {
      briefing.push({ id: "missing-panels", type: "alert", icon: "ri-sun-line", title: "No solar panels", message: "Add your panels to get solar coverage estimates and MPPT sizing.", priority: 2, link: "/rigs", linkLabel: "Log panels", dismissible: false });
    }
    if (hasBattery && batteryChemistry !== "lifepo4" && systemAgeMonths > 12) {
      briefing.push({ id: "battery-ageing", type: "suggestion", icon: "ri-time-line", title: "Battery may be losing capacity", message: `Your ${batteryChemistry ?? "lead-acid"} battery is ${systemAgeMonths} months old. Capacity may be down 15-30%. Consider a capacity test or LiFePO4 upgrade.`, priority: 3, link: "/lithium-upgrade", linkLabel: "Explore LiFePO4", dismissible: true });
    }
    if (hasBattery && hasPanels && totalWh > 0) {
      const peakSunHours = 5;
      const dailySolarWh = panelWatts * peakSunHours * 0.8;
      const solarCoverage = dailySolarWh / totalWh;
      const daysAutonomy = usableWh / totalWh;
      if (solarCoverage < 0.8) {
        briefing.push({ id: "undersized-solar", type: "alert", icon: "ri-sun-cloudy-line", title: "Solar array may be undersized", message: `Your ${panelWatts}W array produces ~${Math.round(dailySolarWh)}Wh/day, but loads need ${Math.round(totalWh)}Wh. Consider more panels or reducing loads.`, priority: 2, link: "/mppt-sizer", linkLabel: "Size solar", dismissible: true });
      }
      if (daysAutonomy < 1.5) {
        briefing.push({ id: "low-autonomy", type: "suggestion", icon: "ri-battery-low-line", title: "Low battery autonomy", message: `Your bank gives only ${daysAutonomy.toFixed(1)} days of backup. 2+ days is recommended for cloudy weather.`, priority: 3, link: "/battery-bank", linkLabel: "Size battery", dismissible: true });
      }
    }
    if (voltage === 12 && totalWh > 2000) {
      briefing.push({ id: "12v-high-loads", type: "suggestion", icon: "ri-arrow-up-circle-line", title: "Consider 24V upgrade", message: `Your 12V system handles ${Math.round(totalWh)}Wh/day. At 24V, current halves for the same power \u2014 allowing thinner cables and improving inverter efficiency 5\u201310%.`, priority: 5, link: "/voltage-upgrade", linkLabel: "Explore 24V", dismissible: true });
    }
    if (hasPanels && !hasMppt) {
      briefing.push({ id: "missing-mppt", type: "alert", icon: "ri-cpu-line", title: "No MPPT charge controller", message: "You have panels but no MPPT logged. Every solar array needs a charge controller.", priority: 2, link: "/mppt-sizer", linkLabel: "Size MPPT", dismissible: false });
    }
    if (totalWh > 0 && peakAcW > 0 && !hasInverter) {
      briefing.push({ id: "missing-inverter", type: "alert", icon: "ri-flashlight-line", title: "AC loads but no inverter", message: `You have ${Math.round(totalWh)}Wh/day of loads but no inverter configured.`, priority: 2, link: "/inverter-sizer", linkLabel: "Size inverter", dismissible: false });
    }
    if (hasBattery && totalWh === 0) {
      briefing.push({ id: "no-loads", type: "task", icon: "ri-plug-2-line", title: "Calculate your loads", message: "Calculate your daily energy needs to properly size your system.", priority: 1, link: "/rigs", linkLabel: "Load Planner", dismissible: false });
    }
    // Only query trips if auth is stable
    if (user && authReady) {
      try {
        const { data: trip } = await supabase
          .from("trips")
          .select("start_date, destination_name")
          .eq("user_id", user.id)
          .gte("start_date", new Date().toISOString())
          .order("start_date")
          .limit(1)
          .maybeSingle();
        if (trip?.start_date) {
          const tripDate = new Date(trip.start_date as string);
          const daysUntil = Math.ceil((tripDate.getTime() - Date.now()) / 86400000);
          if (daysUntil <= 7 && daysUntil >= 0) {
            briefing.push({ id: "upcoming-trip", type: "info", icon: "ri-road-map-line", title: `Trip in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`, message: `Heading to ${trip.destination_name ?? "your destination"}. Want me to check if your system is ready?`, priority: 2, link: "/trip-mode", linkLabel: "Trip Check", dismissible: true });
          }
        }
      } catch { /* ignore */ }
    }
    if (hasBattery && hasPanels && hasMppt && totalWh > 0) {
      briefing.push({ id: "build-milestone", type: "info", icon: "ri-trophy-line", title: "Core system complete!", message: "Your battery, solar, and MPPT are all configured. Next: run the cable checker and start your build journal.", priority: 4, link: "/cable-checker", linkLabel: "Cable Checker", dismissible: true });
    }
    return briefing.sort((a, b) => a.priority - b.priority);
  }, [setup.id, setup.voltage_num, user, authReady]);

  const refresh = useCallback(async () => {
    const briefing = await generateBriefing();
    setItems(briefing);
    setLastUpdated(new Date().toISOString());
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: briefing, lastUpdated: new Date().toISOString() })); }
    catch { /* ignore */ }
  }, [generateBriefing]);

  useEffect(() => {
    const cached = safeJsonParse(localStorage.getItem(STORAGE_KEY), BriefingCacheSchema, null);
    if (cached) {
      setItems(cached.items);
      setLastUpdated(cached.lastUpdated);
    }
    refresh();
    const interval = setInterval(refresh, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [refresh]);

  const dismiss = useCallback((id: string) => {
    const next = [...dismissed, id];
    setDismissed(next);
    writeDismissed(next);
  }, [dismissed]);

  const filteredItems = useMemo(() => items.filter((i) => !dismissed.includes(i.id)), [items, dismissed]);
  const hasUnread = filteredItems.length > 0;

  return { items: filteredItems, lastUpdated, hasUnread, dismiss, refresh };
}