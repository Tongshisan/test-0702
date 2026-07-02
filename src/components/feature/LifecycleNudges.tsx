/**
 * LifecycleNudges — Proactive contextual nudges surfaced on the dashboard.
 *
 * Triggers:
 * - Inverter just added → AC safety guide
 * - SOC low for 3+ consecutive days → KB article on battery health
 * - New component added → relevant KB article
 * - No SOC check-in for 7 days → reminder
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { loadAllSystems } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

interface Nudge {
  id: string;
  icon: string;
  color: string;
  bg: string;
  border: string;
  title: string;
  body: string;
  cta: string;
  ctaTo: string;
  ctaIsTab?: boolean;
  dismissKey: string;
}

const DISMISSED_KEY = "offgrid_dismissed_nudges";

function getDismissed(): Set<string> {
  try {
    return new Set(safeParseJson(localStorage.getItem(DISMISSED_KEY), [] as string[]));
  } catch {
    return new Set();
  }
}

function dismiss(key: string) {
  const d = getDismissed();
  d.add(key);
  localStorage.setItem(DISMISSED_KEY, JSON.stringify([...d]));
}

const TICKETS_KEY = "offgrid_support_tickets";
function loadTicketsRaw(): { id: string; status: string; resolution?: string }[] {
  try {
    const raw = localStorage.getItem(TICKETS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function buildNudges(): Nudge[] {
  const nudges: Nudge[] = [];
  const dismissed = getDismissed();
  const systems = loadAllSystems();
  const tickets = loadTicketsRaw();

  systems.forEach((sys) => {
    const ec = sys.existingComponents;

    // ── Inverter added → AC safety guide ──────────────────────────────────
    const inverterNudgeKey = `inverter-safety-${sys.id}`;
    if (ec.inverter && !dismissed.has(inverterNudgeKey)) {
      nudges.push({
        id: inverterNudgeKey,
        icon: "ri-flashlight-line",
        color: "#7c3aed",
        bg: "rgba(124,58,237,0.05)",
        border: "rgba(124,58,237,0.2)",
        title: "Inverter added — check AC safety",
        body: `You added a ${ec.inverter.watts}W inverter to ${sys.name}. Make sure your AC wiring, fusing, and earthing meet AS/NZS 3000 standards before energising.`,
        cta: "Read AC Safety Guide",
        ctaTo: "/electrical-deep-dive?section=inverter",
        dismissKey: inverterNudgeKey,
      });
    }

    // ── Battery added → BMS guide ──────────────────────────────────────────
    const batteryNudgeKey = `battery-bms-${sys.id}`;
    if (ec.battery?.chemistry === "lifepo4" && !dismissed.has(batteryNudgeKey)) {
      nudges.push({
        id: batteryNudgeKey,
        icon: "ri-battery-2-charge-line",
        color: "#16a34a",
        bg: "rgba(22,163,74,0.05)",
        border: "rgba(22,163,74,0.2)",
        title: "LiFePO4 battery — configure your BMS",
        body: `Your ${ec.battery.ah * ec.battery.qty}Ah LiFePO4 bank on ${sys.name} needs correct BMS charge/discharge limits. Incorrect settings can damage cells permanently.`,
        cta: "BMS Setup Guide",
        ctaTo: "/electrical-deep-dive?section=battery",
        dismissKey: batteryNudgeKey,
      });
    }

    // ── MPPT added → wiring check ──────────────────────────────────────────
    const mpptNudgeKey = `mppt-wiring-${sys.id}`;
    if (ec.mppt && ec.panels && !dismissed.has(mpptNudgeKey)) {
      const panelVoc = ec.panels.watts * 1.25; // rough Voc estimate
      const mpptMax = ec.mppt.maxVoltage ?? 100;
      if (panelVoc > mpptMax * 0.85) {
        nudges.push({
          id: mpptNudgeKey,
          icon: "ri-sun-line",
          color: "#d97706",
          bg: "rgba(217,119,6,0.05)",
          border: "rgba(217,119,6,0.2)",
          title: "Panel voltage close to MPPT limit",
          body: `Your panels on ${sys.name} may approach the MPPT's max input voltage in cold weather. Check Voc at lowest expected temperature.`,
          cta: "Check Panel Wiring",
          ctaTo: "/solar-wiring",
          dismissKey: mpptNudgeKey,
        });
      }
    }
  });

  // ── Resolved tickets without KB promotion ─────────────────────────────────
  const resolvedWithResolution = tickets.filter(
    (t) => t.status === "resolved" && t.resolution && t.resolution.length > 20
  );
  const kbNudgeKey = "promote-resolved-to-kb";
  if (resolvedWithResolution.length > 0 && !dismissed.has(kbNudgeKey)) {
    nudges.push({
      id: kbNudgeKey,
      icon: "ri-book-open-line",
      color: "#1a5c3a",
      bg: "rgba(26,92,58,0.05)",
      border: "rgba(26,92,58,0.2)",
      title: `${resolvedWithResolution.length} resolved ticket${resolvedWithResolution.length > 1 ? "s" : ""} can help others`,
      body: "You've solved problems that other members face. Share your fix to the Knowledge Base — it takes 30 seconds and helps the whole community.",
      cta: "Promote to KB",
      ctaTo: "/support",
      dismissKey: kbNudgeKey,
    });
  }

  // ── No check-in for 7 days ─────────────────────────────────────────────────
  const lastCheckin = localStorage.getItem("offgrid_last_checkin");
  const noCheckinKey = "no-checkin-7d";
  if (lastCheckin && !dismissed.has(noCheckinKey)) {
    const daysSince = (Date.now() - new Date(lastCheckin).getTime()) / 86400000;
    if (daysSince >= 7) {
      nudges.push({
        id: noCheckinKey,
        icon: "ri-battery-low-line",
        color: "#f97316",
        bg: "rgba(249,115,22,0.05)",
        border: "rgba(249,115,22,0.2)",
        title: "7 days since your last SOC check-in",
        body: "Regular battery check-ins help you spot trends before they become problems. Log your battery level to keep your streak going.",
        cta: "Log SOC Now",
        ctaTo: "/rigs",
        dismissKey: noCheckinKey,
      });
    }
  }

  return nudges.slice(0, 3); // max 3 nudges at once
}

export default function LifecycleNudges() {
  const navigate = useNavigate();
  const [nudges, setNudges] = useState<Nudge[]>([]);
  const [visible, setVisible] = useState<Set<string>>(new Set());

  useEffect(() => {
    const built = buildNudges();
    setNudges(built);
    setVisible(new Set(built.map((n) => n.id)));
  }, []);

  const handleDismiss = (nudge: Nudge) => {
    dismiss(nudge.dismissKey);
    setVisible((prev) => {
      const next = new Set(prev);
      next.delete(nudge.id);
      return next;
    });
  };

  const activeNudges = nudges.filter((n) => visible.has(n.id));
  if (activeNudges.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 mb-4">
      {activeNudges.map((nudge) => (
        <div
          key={nudge.id}
          className="flex items-start gap-3 px-4 py-3 rounded-xl border transition-all"
          style={{ background: nudge.bg, borderColor: nudge.border }}
        >
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
            style={{ background: `${nudge.color}15` }}
          >
            <i className={`${nudge.icon} text-sm`} style={{ color: nudge.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold mb-0.5" style={{ color: "#1c2b1e" }}>{nudge.title}</p>
            <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>{nudge.body}</p>
            <button
              onClick={() => navigate(nudge.ctaTo)}
              className="text-[10px] font-bold mt-1.5 cursor-pointer transition-opacity hover:opacity-70"
              style={{ color: nudge.color }}
            >
              {nudge.cta} →
            </button>
          </div>
          <button
            onClick={() => handleDismiss(nudge)}
            className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer transition-all"
            style={{ color: "#a0b0a4" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 6%, transparent)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            title="Dismiss"
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      ))}
    </div>
  );
}
