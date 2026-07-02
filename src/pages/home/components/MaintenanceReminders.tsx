/**
 * MaintenanceReminders — Component age-based reminders for home page
 *
 * Checks install dates and shows proactive maintenance nudges.
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { usePalette } from "@/hooks/usePalette";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  system: OffGridSystem | null;
}

interface Reminder {
  id: string;
  component: string;
  type: "battery" | "panel" | "inverter" | "mppt" | "cable";
  ageMonths: number;
  message: string;
  priority: "high" | "medium" | "low";
  action: string;
  actionLink: string;
}

const MAINTENANCE_RULES: Record<string, { intervals: number[]; messages: string[]; actions: string[] }> = {
  battery: {
    intervals: [6, 12, 18, 24, 36],
    messages: [
      "6 months — check terminal torques and clean connections",
      "12 months — capacity test recommended, check for swelling",
      "18 months — AGM may have lost 20% capacity. Test it.",
      "24 months — LiFePO4: check BMS firmware and cell balance",
      "36 months — Consider replacement if capacity < 70%",
    ],
    actions: ["Check terminals", "Capacity test", "Test capacity", "Check BMS", "Consider replacement"],
  },
  panel: {
    intervals: [6, 12, 24, 36],
    messages: [
      "6 months — clean dust and debris from panels",
      "12 months — inspect for micro-cracks and hot spots",
      "24 months — deep clean, check MC4 connectors for corrosion",
      "36 months — professional inspection recommended",
    ],
    actions: ["Clean panels", "Inspect panels", "Deep clean", "Pro inspection"],
  },
  inverter: {
    intervals: [6, 12, 24],
    messages: [
      "6 months — check fan operation and dust filters",
      "12 months — torque check on all terminals, thermal scan",
      "24 months — full service: fans, capacitors, firmware",
    ],
    actions: ["Check fans", "Torque check", "Full service"],
  },
  mppt: {
    intervals: [12, 24],
    messages: [
      "12 months — verify absorption voltage against battery spec",
      "24 months — check firmware updates, clean heatsink",
    ],
    actions: ["Verify voltage", "Check firmware"],
  },
  cable: {
    intervals: [12, 24],
    messages: [
      "12 months — visual inspection for chafing and heat damage",
      "24 months — resistance test on all cable runs",
    ],
    actions: ["Visual inspection", "Resistance test"],
  },
};

export default function MaintenanceReminders({ system }: Props) {
  const palette = usePalette();
  const { user } = useAuth();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user || !system) return;

    async function fetchDevices() {
      const { data } = await supabase
        .from("system_devices")
        .select("type, install_date, brand, model")
        .eq("setup_id", system!.id)
        .eq("user_id", user!.id);

      if (!data) return;

      const now = new Date();
      const collected: Reminder[] = [];

      data.forEach((device: { type: string; install_date: string | null; brand: string; model: string }) => {
        if (!device.install_date) return;
        const installDate = new Date(device.install_date);
        const ageMonths = Math.floor((now.getTime() - installDate.getTime()) / (30 * 86400000));

        const type = device.type as keyof typeof MAINTENANCE_RULES;
        const rules = MAINTENANCE_RULES[type];
        if (!rules) return;

        rules.intervals.forEach((interval, i) => {
          if (ageMonths >= interval && ageMonths < interval + 3) {
            collected.push({
              id: `${device.type}-${interval}`,
              component: `${device.brand} ${device.model}`,
              type: type as Reminder["type"],
              ageMonths,
              message: rules.messages[i],
              priority: interval <= 12 ? "medium" : "high",
              action: rules.actions[i],
              actionLink: "/rigs",
            });
          }
        });
      });

      setReminders(collected);
    }

    fetchDevices();
  }, [user, system]);

  const visibleReminders = useMemo(
    () => reminders.filter((r) => !dismissed.has(r.id)),
    [reminders, dismissed]
  );

  if (visibleReminders.length === 0) return null;

  return (
    <section className="py-10 px-4 md:px-6" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))", borderTop: "1px solid color-mix(in srgb, var(--color-warning) 25%, var(--color-border-light))" }}>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
            <i className="ri-tools-line text-lg" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Maintenance Due</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {visibleReminders.length} reminder{visibleReminders.length !== 1 ? "s" : ""} based on component age
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {visibleReminders.map((reminder) => (
            <div
              key={reminder.id}
              className="flex items-start gap-3 p-4 rounded-xl border"
              style={{ background: "var(--color-card)", borderColor: reminder.priority === "high" ? "color-mix(in srgb, var(--color-danger) 40%, var(--color-border-light))" : "color-mix(in srgb, var(--color-warning) 30%, var(--color-border-light))" }}
            >
              <div
                className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                style={{ background: reminder.priority === "high" ? "color-mix(in srgb, var(--color-danger) 8%, transparent)" : "color-mix(in srgb, var(--color-warning) 8%, transparent)" }}
              >
                <i
                  className="ri-alert-line text-sm"
                  style={{ color: reminder.priority === "high" ? "var(--color-danger)" : "var(--color-warning)" }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{reminder.component}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                    {reminder.ageMonths} months old
                  </span>
                </div>
                <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{reminder.message}</p>
                <div className="flex items-center gap-2 mt-2">
                  <Link
                    to={reminder.actionLink}
                    className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ color: "var(--color-warning)" }}
                  >
                    {reminder.action} →
                  </Link>
                  <button
                    onClick={() => setDismissed((prev) => new Set([...prev, reminder.id]))}
                    className="text-[10px] cursor-pointer"
                    style={{ color: "var(--color-ink-faint)" }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}