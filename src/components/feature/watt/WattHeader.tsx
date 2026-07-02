/**
 * WattHeader — Clean, premium status bar
 *
 * Shows: Watt identity + status, quota chip, new chat, close
 * No more 9px micro-text. Readable, confident sizing.
 */

import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { filterLinkedSolarArrays } from "@/lib/componentsBridge";

interface Props {
  isStreaming: boolean;
  loading: boolean;
  isOffline: boolean;
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
  onNewThread: () => void;
  onToggleArtifacts: () => void;
  showArtifacts: boolean;
  onShowMemory: () => void;
  onShowDataUsage: () => void;
  memoryCount: number;
  onClose: () => void;
  quota?: {
    isUnlimited: boolean;
    isExhausted: boolean;
    isNearLimit: boolean;
    remaining: number;
    limit: number;
    tier: string;
  } | null;
  // Phase 2: rig context chip
  activeSystem?: {
    name?: string;
    type?: string;
    voltage?: number;
    existingComponents?: {
      battery?: { qty?: number; ah?: number; chemistry?: string } | null;
      panels?: { qty?: number; watts?: number } | null;
    };
    atomicInventory?: {
      batteries?: Array<{ qty?: number; nominalAh?: number; chemistry?: string; brand?: string; model?: string }>;
      solarArrays?: Array<{ qty?: number; wattsPerPanel?: number; brand?: string; model?: string; isActive?: boolean; id?: string; linkedMpptId?: string }>;
      chargeControllers?: Array<{ id?: string; isActive?: boolean; controllerType?: string; sourceSolarArrayIds?: string[]; model?: string; brand?: string; maxChargeA?: number }>;
    };
  } | null;
  onOpenRigSelector?: () => void;
}

const TYPE_ICONS: Record<string, string> = {
  van: "ri-car-line",
  rv: "ri-caravan-line",
  motorhome: "ri-bus-line",
  caravan: "ri-caravan-line",
  cabin: "ri-home-3-line",
  marine: "ri-ship-line",
  shed: "ri-tools-line",
  ute: "ri-truck-line",
  camper_trailer: "ri-roadster-line",
  slide_on: "ri-truck-line",
  rooftop_tent: "ri-tent-line",
  skoolie: "ri-bus-2-line",
  tiny_home: "ri-home-smile-line",
  truck_camper: "ri-truck-line",
  houseboat: "ri-sailboat-line",
  narrowboat: "ri-ship-line",
};

function buildRigChipSummary(system: NonNullable<Props["activeSystem"]>): { icon: string; label: string; tooltip: string } {
  const icon = TYPE_ICONS[system.type ?? "van"] ?? "ri-car-line";
  const name = system.name ?? "Unnamed Rig";

  // ── Battery: prefer atomicInventory, fall back to legacy existingComponents ──
  const aiBatteries = system.atomicInventory?.batteries ?? [];
  const legacyBattery = system.existingComponents?.battery ?? null;

  let batteryText: string;
  if (aiBatteries.length > 0) {
    const totalQty = aiBatteries.reduce((s, b) => s + (b.qty ?? 1), 0);
    const totalAh = aiBatteries.reduce((s, b) => s + (b.nominalAh ?? 0) * (b.qty ?? 1), 0);
    const chem = aiBatteries[0]?.chemistry ?? "?";
    batteryText = `${totalQty}x${Math.round(totalAh)}Ah ${chem.toUpperCase()}`;
  } else if (legacyBattery) {
    batteryText = `${legacyBattery.qty ?? 1}x${legacyBattery.ah ?? "?"}Ah ${(legacyBattery.chemistry ?? "").toUpperCase()}`;
  } else {
    batteryText = "No battery";
  }

  // ── Solar: only count arrays linked to a solar-capable charge controller ──
  const rawArrays = system.atomicInventory?.solarArrays ?? [];
  const chargeCtrlrs = system.atomicInventory?.chargeControllers ?? [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const linkedArrays = filterLinkedSolarArrays(rawArrays as any, chargeCtrlrs as any);
  const legacyPanels = system.existingComponents?.panels ?? null;

  let solarText: string;
  if (linkedArrays.length > 0) {
    const totalQty = linkedArrays.reduce((s, a) => s + (a.qty ?? 1), 0);
    const totalW = linkedArrays.reduce((s, a) => s + (a.wattsPerPanel ?? 0) * (a.qty ?? 1), 0);
    const perPanelW = totalQty > 0 ? Math.round(totalW / totalQty) : 0;
    solarText = `${totalQty}x${perPanelW}W = ${totalW}W`;
  } else if (legacyPanels) {
    const totalW = (legacyPanels.qty ?? 1) * (legacyPanels.watts ?? 0);
    solarText = `${legacyPanels.qty ?? 1}x${legacyPanels.watts ?? "?"}W = ${totalW}W`;
  } else if (rawArrays.length > 0) {
    // Panels exist but no controller — show them but mark as disconnected
    const totalQty = rawArrays.reduce((s, a) => s + (a.qty ?? 1), 0);
    const totalW = rawArrays.reduce((s, a) => s + (a.wattsPerPanel ?? 0) * (a.qty ?? 1), 0);
    const perPanelW = totalQty > 0 ? Math.round(totalW / totalQty) : 0;
    solarText = `${totalQty}x${perPanelW}W = ${totalW}W (no controller)`;
  } else {
    solarText = "No solar";
  }

  const label = `${name} \u2022 ${batteryText} \u2022 ${solarText}`;
  const tooltip = `${name}\n${system.voltage ?? "?"}V ${system.type ?? "rig"}\nBattery: ${batteryText}\nSolar: ${solarText}`;
  return { icon, label, tooltip };
}

export default function WattHeader({
  isStreaming, loading, isOffline,
  onToggleSidebar, sidebarOpen,
  onNewThread, onToggleArtifacts, showArtifacts,
  onShowMemory, onShowDataUsage, memoryCount,
  onClose, quota,
  activeSystem,
  onOpenRigSelector,
}: Props) {
  const navigate = useNavigate();

  const statusLabel = isOffline
    ? "Offline"
    : isStreaming
      ? "Typing..."
      : loading
        ? "Connecting..."
        : "Your off-grid advisor";

  const statusDot = isOffline
    ? "#ef4444"
    : isStreaming
      ? "var(--color-success)"
      : loading
        ? "#e8a020"
        : "var(--color-success)";

  return (
    <div
      className="flex items-center justify-between px-4 md:px-5 py-3 flex-shrink-0"
      style={{ borderBottom: "1px solid var(--color-watt-border)" }}
    >
      {/* Left: sidebar toggle + Watt identity */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          onClick={onToggleSidebar}
          className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors flex-shrink-0"
          style={{ color: sidebarOpen ? "var(--color-build)" : "var(--color-watt-muted)" }}
          title="Toggle history"
          aria-label="Toggle conversation history"
        >
          <i className="ri-side-bar-line text-sm" />
        </button>

        {/* Watt avatar */}
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg relative flex-shrink-0"
          style={{
            background: "var(--color-build)",
          }}
        >
          <i className="ri-robot-2-line text-xs text-white" />
          <span
            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
            style={{ borderColor: "var(--color-watt-bg)", background: statusDot }}
          />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
            Watt
          </p>
          <p className="text-[10px] font-medium" style={{ color: "var(--color-ink-faint)" }}>
            {statusLabel}
          </p>
        </div>

        {/* Rig context chip removed — redundant with empty-state greeting and top bar */}
      </div>

      {/* Right: quota + actions */}
      <div className="flex items-center gap-1">
        {/* Quota chip */}
        {quota && !quota.isUnlimited && (quota.isNearLimit || quota.isExhausted) && (
          <button
            onClick={() => navigate(quota.tier === "guest" ? "/signup" : "/pricing")}
            className="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap mr-1 transition-colors"
            style={{
              background: quota.isExhausted ? "rgba(239,68,68,0.08)" : "rgba(200,134,10,0.08)",
              color: quota.isExhausted ? "#ef4444" : "#c8860a",
              border: `1px solid ${quota.isExhausted ? "rgba(239,68,68,0.15)" : "rgba(200,134,10,0.15)"}`,
            }}
          >
            {quota.isExhausted ? "Quota reached" : `${quota.remaining} left`}
          </button>
        )}

        {/* Expand to full page */}
        <button
          onClick={() => { navigate("/watt"); onClose(); }}
          className="hidden md:flex w-8 h-8 items-center justify-center rounded-lg cursor-pointer transition-colors"
          style={{ color: "var(--color-watt-muted)" }}
          title="Expand to full page"
          aria-label="Open full Watt page"
        >
          <i className="ri-fullscreen-line text-sm" />
        </button>

        <button
          onClick={onNewThread}
          className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
          style={{ color: "var(--color-watt-muted)" }}
          title="New chat"
          aria-label="New conversation"
        >
          <i className="ri-add-line text-sm" />
        </button>

        <button
          onClick={onToggleArtifacts}
          className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
          style={{ color: showArtifacts ? "var(--color-build)" : "var(--color-watt-muted)" }}
          title="Artifacts"
          aria-label="Toggle artifacts panel"
        >
          <i className="ri-layout-masonry-line text-sm" />
        </button>

        {/* More menu */}
        <WattMoreMenu
          onShowMemory={onShowMemory}
          onShowDataUsage={onShowDataUsage}
          memoryCount={memoryCount}
          onClose={onClose}
        />
      </div>
    </div>
  );
}

// ── More menu dropdown ──────────────────────────────────────────────────
function WattMoreMenu({
  onShowMemory, onShowDataUsage, memoryCount, onClose,
}: {
  onShowMemory: () => void;
  onShowDataUsage: () => void;
  memoryCount: number;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    setTimeout(() => document.addEventListener("click", handler), 0);
    return () => document.removeEventListener("click", handler);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
        style={{ color: open ? "var(--color-build)" : "var(--color-watt-muted)" }}
        aria-label="More options"
      >
        <i className="ri-more-2-line text-sm" />
      </button>

      {open && (
        <div
          className="absolute right-0 top-full mt-1 rounded-xl overflow-hidden py-1 z-50 min-w-[180px]"
          style={{
            background: "var(--color-watt-surface)",
            border: "1px solid var(--color-watt-border)",
            boxShadow: "0 8px 32px color-mix(in srgb, #000 25%, transparent)",
          }}
        >
          <button
            onClick={() => { onShowMemory(); setOpen(false); }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-colors"
            style={{ color: memoryCount > 0 ? "var(--color-build)" : "var(--color-watt-muted)" }}
          >
            <i className="ri-brain-line text-xs" />
            <span className="text-xs font-semibold">Memory ({memoryCount})</span>
          </button>

          <button
            onClick={() => { onShowDataUsage(); setOpen(false); }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-colors"
            style={{ color: "var(--color-watt-muted)" }}
          >
            <i className="ri-shield-check-line text-xs" />
            <span className="text-xs font-semibold">How Watt uses your data</span>
          </button>

          <div className="my-1" style={{ borderTop: "1px solid var(--color-watt-border)" }} />

          <button
            onClick={() => { onClose(); setOpen(false); }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-colors"
            style={{ color: "#ef4444" }}
          >
            <i className="ri-close-large-line text-xs" />
            <span className="text-xs font-semibold">Close</span>
          </button>
        </div>
      )}
    </div>
  );
}