/**
 * WattOpenEmptyState — Clean Claude-style welcome for the /watt page
 *
 * Design:
 * - Every open shows a fresh, time-aware greeting
 * - Rotating welcome message — never the same twice consecutively
 * - Avatar + greeting + rig context + tier badge
 * - No pillar cards, no question grids — discovery happens through the typewriter
 * - Tier gating still works when someone types a gated question
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useUserTier } from "@/hooks/useUserTier";
import { getActiveSystem } from "@/lib/systemData";

interface Props {
  onSelectSuggestion: (text: string) => void;
}

/* ── Time-aware greeting ─────────────────────────────────────────────────── */
function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Still up?";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Evening";
}

/* ── Rotating welcome messages ───────────────────────────────────────────── */
const WELCOME_MESSAGES = [
  "What do you want to figure out today?",
  "What's on your mind?",
  "Your rig. Your questions. What's first?",
  "What can I help you work out?",
  "Ask me anything about your system.",
  "Where do you want to start?",
  "What are we solving today?",
  "I'm here. What's the question?",
];

function getRotatingMessage(): string {
  try {
    const lastIdx = parseInt(sessionStorage.getItem("watt_last_msg_idx") ?? "-1", 10);
    let idx: number;
    do {
      idx = Math.floor(Math.random() * WELCOME_MESSAGES.length);
    } while (idx === lastIdx && WELCOME_MESSAGES.length > 1);
    sessionStorage.setItem("watt_last_msg_idx", String(idx));
    return WELCOME_MESSAGES[idx];
  } catch {
    return WELCOME_MESSAGES[0];
  }
}

/* ── Tier display label ──────────────────────────────────────────────────── */
function getTierLabel(tier: string | null): string {
  const labels: Record<string, string> = {
    scout: "Scout",
    builder: "Builder",
    traveller: "Traveller",
    vanlifer: "Vanlifer",
    fleet: "Fleet",
    installer: "Installer",
    admin: "Admin",
  };
  return labels[tier ?? "scout"] ?? "Scout";
}

/* ── Main Component ──────────────────────────────────────────────────────── */
export default function WattOpenEmptyState({ onSelectSuggestion }: Props) {
  const { profile } = useAuth();
  const { tier: userTier } = useUserTier();
  const activeSystem = getActiveSystem();

  const greeting = useMemo(() => getGreeting(), []);
  const welcomeMessage = useMemo(() => getRotatingMessage(), []);

  const userName = profile?.display_name;
  const rigName = activeSystem?.name;
  const tierLabel = getTierLabel(userTier);

  const rigSubtitle = useMemo(() => {
    if (!activeSystem) return null;
    const ec = activeSystem.existingComponents;
    const ai = (activeSystem as Record<string, unknown>).atomicInventory as {
      batteries?: Array<{ qty?: number; nominalAh?: number; chemistry?: string }>;
      solarArrays?: Array<{ qty?: number; wattsPerPanel?: number; isActive?: boolean }>;
    } | null;

    const parts: string[] = [];

    // Battery: prefer atomicInventory, fall back to legacy
    if (ai?.batteries && ai.batteries.length > 0) {
      const totalQty = ai.batteries.reduce((s, b) => s + (b.qty ?? 1), 0);
      const totalAh = ai.batteries.reduce((s, b) => s + (b.nominalAh ?? 0) * (b.qty ?? 1), 0);
      const chem = ai.batteries[0]?.chemistry ?? "LiFePO4";
      parts.push(`${totalQty}x${Math.round(totalAh)}Ah ${chem.toUpperCase()}`);
    } else if (ec?.battery) {
      parts.push(`${ec.battery.qty}x${ec.battery.ah}Ah ${ec.battery.chemistry.toUpperCase()}`);
    }

    // Solar: prefer atomicInventory arrays, show qty x per-panel watts
    if (ai?.solarArrays && ai.solarArrays.length > 0) {
      const activeArrays = ai.solarArrays.filter((a) => a.isActive !== false);
      if (activeArrays.length > 0) {
        const totalQty = activeArrays.reduce((s, a) => s + (a.qty ?? 1), 0);
        const totalW = activeArrays.reduce((s, a) => s + (a.wattsPerPanel ?? 0) * (a.qty ?? 1), 0);
        const perPanelW = totalQty > 0 ? Math.round(totalW / totalQty) : 0;
        parts.push(`${totalQty}x${perPanelW}W = ${totalW}W solar`);
      }
    } else if (ec?.panels) {
      const totalW = (ec.panels.qty ?? 1) * (ec.panels.watts ?? 0);
      parts.push(`${ec.panels.qty}x${ec.panels.watts}W = ${totalW}W solar`);
    }

    return parts.length > 0 ? parts.join(" · ") : null;
  }, [activeSystem]);

  return (
    <div className="flex flex-col items-center mb-8">
      {/* ── Watt avatar + greeting ── */}
      <div
        className="relative w-14 h-14 flex items-center justify-center rounded-2xl mb-4"
        style={{
          background: "linear-gradient(135deg, var(--color-build) 0%, #1a5c3a 100%)",
          boxShadow: "0 12px 40px rgba(26,92,58,0.22)",
        }}
      >
        <i className="ri-robot-2-line text-xl text-white" />
        <span
          className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2"
          style={{ borderColor: "#0e0e11", background: "#22c55e" }}
        />
      </div>

      {/* Greeting */}
      <h1 className="text-xl font-bold text-white/90 mb-1 text-center">
        {userName ? `${greeting}, ${userName.split(" ")[0]}` : greeting}
      </h1>

      {/* Welcome message */}
      {rigName ? (
        <div className="mt-2 flex flex-col items-center gap-1">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium"
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.09)",
              color: "rgba(255,255,255,0.5)",
            }}
          >
            <i className="ri-caravan-line text-[10px]" style={{ color: "var(--color-build)" }} />
            {rigName}
          </div>
        </div>
      ) : (
        <p className="text-sm text-center" style={{ color: "rgba(255,255,255,0.45)" }}>
          How can I help you today?
        </p>
      )}

      {/* Tier badge — tiny, informational only */}
      <div
        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold"
        style={{
          background: "rgba(26,92,58,0.12)",
          border: "1px solid rgba(26,92,58,0.25)",
          color: "var(--color-build)",
        }}
      >
        <i className="ri-vip-crown-line text-[9px]" />
        {tierLabel} plan
      </div>
    </div>
  );
}