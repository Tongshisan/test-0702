/**
 * WattEmpty — Clean Claude-style welcome for the modal
 *
 * Design:
 * - Avatar + greeting + rig context only
 * - No pills, no quick asks grid, no memory topics
 * - Discovery happens through the typewriter in the input box
 * - Guest intro state remains for first-time guests
 */

import { useMemo } from "react";
import { type PageContextData } from "./types";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { getActiveSystem } from "@/lib/systemData";

interface Props {
  pageContext: PageContextData | null;
  onSelectSuggestion: (text: string) => void;
  showGuestIntro: boolean;
  onDismissGuestIntro: () => void;
  wattPageCtx: { page?: string; data?: Record<string, unknown> } | null;
  onShowDataUsage?: () => void;
  onShowMemory?: () => void;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function WattEmpty({
  pageContext, onSelectSuggestion, showGuestIntro, onDismissGuestIntro,
  wattPageCtx, onShowDataUsage, onShowMemory,
}: Props) {
  const { user, profile } = useAuth();
  const { activeRig } = useActiveRig();
  const activeSystem = activeRig ?? getActiveSystem();

  const userName = profile?.display_name;
  const rigName = activeSystem?.name;
  const greeting = getGreeting();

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

  /* ── Guest intro ── */
  if (showGuestIntro) {
    return (
      <div className="flex flex-col items-center justify-center max-w-lg mx-auto px-6 text-center">
        <div className="relative w-16 h-16 flex items-center justify-center rounded-2xl mb-5" style={{ background: "var(--color-build)" }}>
          <i className="ri-robot-2-line text-2xl text-white" />
          <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2" style={{ borderColor: "var(--color-watt-bg)", background: "#22c55e" }} />
        </div>
        <h2 className="text-xl font-bold mb-2" style={{ color: "var(--color-ink)" }}>Hey, I'm Watt</h2>
        <p className="text-sm leading-relaxed mb-6" style={{ color: "var(--color-ink-muted)" }}>
          Your off-grid AI advisor. I know solar, batteries, wiring, and what goes wrong before you spend a cent.
        </p>
        <div className="flex items-center gap-4">
          <button onClick={onDismissGuestIntro} className="text-xs font-medium cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Dismiss</button>
          {onShowDataUsage && (
            <button onClick={onShowDataUsage} className="text-xs font-medium cursor-pointer flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-shield-check-line text-[10px]" />How Watt uses your data
            </button>
          )}
        </div>
      </div>
    );
  }

  /* ── Clean greeting: avatar + name + rig context ── */
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-build)" }}>
        <i className="ri-robot-2-line text-xl text-white" />
        <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2" style={{ borderColor: "var(--color-watt-bg)", background: "#22c55e" }} />
      </div>

      <h1 className="text-xl font-bold mb-1" style={{ color: "var(--color-ink)" }}>
        {userName ? `${greeting}, ${userName.split(" ")[0]}` : greeting}
      </h1>

      {rigName ? (
        <div className="flex flex-col items-center gap-1 mt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium" style={{ background: "var(--color-watt-surface)", border: "1px solid var(--color-watt-border)", color: "var(--color-ink-muted)" }}>
            <i className="ri-caravan-line text-xs" style={{ color: "var(--color-build)" }} />
            {rigName}
          </div>
        </div>
      ) : (
        <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>How can I help you today?</p>
      )}
    </div>
  );
}