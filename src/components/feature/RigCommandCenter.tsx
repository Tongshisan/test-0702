/**
 * RigCommandCenter — Upgraded Command Palette 2.0
 *
 * Action commands (not just search), rig switching, Watt integration,
 * contextual suggestions based on current page and active rig.
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { usePalette } from "@/hooks/usePalette";
import { useWatt } from "@/contexts/WattContext";
import { useToast } from "@/contexts/ToastContext";
import { SYSTEM_TYPE_META, getDisplayName, setActiveSystemId } from "@/lib/systemData";
import { getRecentIds, addRecentId } from "@/lib/rigCommandStore";

// ── Command Types ───────────────────────────────────────────────────────────
interface Command {
  id: string;
  label: string;
  description: string;
  icon: string;
  color: string;
  group: "action" | "navigate" | "rig" | "watt" | "system";
  keywords: string[];
  shortcut?: string;
  action: () => void;
  badge?: string;
}

// ── Recent tracking ──────────────────────────────────────────────────────────
const MAX_RECENT = 5;

// ── Fuzzy match ─────────────────────────────────────────────────────────────
function fuzzyMatch(query: string, text: string): boolean {
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();
  if (!q) return true;
  if (t.includes(q)) return true;
  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++;
  }
  return qi === q.length;
}

function scoreMatch(query: string, cmd: Command): number {
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  const label = cmd.label.toLowerCase();
  const desc = cmd.description.toLowerCase();
  const kw = cmd.keywords.join(" ").toLowerCase();
  if (label.startsWith(q)) return 100;
  if (label.includes(q)) return 80;
  if (kw.includes(q)) return 60;
  if (desc.includes(q)) return 40;
  return 10;
}

// ── Main Component ───────────────────────────────────────────────────────────
interface RigCommandCenterProps {
  open: boolean;
  onClose: () => void;
}

export default function RigCommandCenter({ open, onClose }: RigCommandCenterProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeRig: activeBuild, allRigs: allBuilds } = useActiveRig();
  const palette = usePalette();
  const { openWatt } = useWatt();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Build all commands
  const allCommands = useMemo((): Command[] => {
    const cmds: Command[] = [];
    const accent = palette.primary;

    // ── Quick Actions ──────────────────────────────────────────────────────
    cmds.push({
      id: "act-checkin",
      label: "Check In",
      description: "Log your daily SOC and mood",
      icon: "ri-battery-2-charge-line",
      color: "#22c55e",
      group: "action",
      keywords: ["checkin", "soc", "battery", "daily", "log"],
      shortcut: "⌘⇧C",
      action: () => { void addRecentId("act-checkin"); navigate(`/rigs/${activeBuild?.id ?? ""}`); onClose(); },
    });
    cmds.push({
      id: "act-trip",
      label: "Plan Trip",
      description: "Plan a trip around solar and weather",
      icon: "ri-route-line",
      color: "#e8a020",
      group: "action",
      keywords: ["trip", "plan", "travel", "route"],
      action: () => { void addRecentId("act-trip"); navigate(`/trip-planner?systemId=${activeBuild?.id ?? ""}`); onClose(); },
    });
    cmds.push({
      id: "act-watt",
      label: "Ask Watt",
      description: "Ask your AI assistant anything",
      icon: "ri-robot-line",
      color: accent,
      group: "watt",
      keywords: ["watt", "ai", "ask", "help", "question"],
      shortcut: "⌘/",
      action: () => { void addRecentId("act-watt"); openWatt({ page: "command-center" }); onClose(); },
    });
    cmds.push({
      id: "act-loads",
      label: "Add Load",
      description: "Add a new appliance to your system",
      icon: "ri-plug-2-line",
      color: "#38bdf8",
      group: "action",
      keywords: ["load", "appliance", "device", "add"],
      action: () => { void addRecentId("act-loads"); navigate(`/rigs/${activeBuild?.id}?tab=loads`); onClose(); },
    });
    cmds.push({
      id: "act-wizard",
      label: "Run Component Wizard",
      description: "Size your system in 60 seconds",
      icon: "ri-cpu-line",
      color: "#f97316",
      group: "action",
      keywords: ["wizard", "size", "component", "battery", "solar"],
      action: () => { void addRecentId("act-wizard"); navigate(`/components?systemId=${activeBuild?.id ?? ""}`); onClose(); },
    });
    cmds.push({
      id: "act-journal",
      label: "Add Journal Entry",
      description: "Log a purchase, install or milestone",
      icon: "ri-book-open-line",
      color: accent,
      group: "action",
      keywords: ["journal", "log", "entry", "purchase", "install"],
      action: () => { void addRecentId("act-journal"); navigate("/build-journal"); onClose(); },
    });
    cmds.push({
      id: "act-campsite",
      label: "Find Campsite",
      description: "Find campsites scored for your build",
      icon: "ri-map-pin-line",
      color: "#e8a020",
      group: "action",
      keywords: ["campsite", "find", "travel", "location"],
      action: () => { void addRecentId("act-campsite"); navigate("/campsites"); onClose(); },
    });

    // ── Navigation ───────────────────────────────────────────────────────
    const navItems = [
      { id: "nav-rigs", label: "My Rigs", to: "/rigs", icon: "ri-cpu-line", color: accent, desc: "Manage your rigs" },
      { id: "nav-rigs", label: "Rig Hub", to: "/rigs", icon: "ri-tools-line", color: accent, desc: "Manage all your rigs" },
      { id: "nav-loads", label: "Load Planner", to: "/rigs", icon: "ri-plug-2-line", color: "#38bdf8", desc: "Plan your energy budget" },
      { id: "nav-locations", label: "My Rigs", to: "/rigs", icon: "ri-map-pin-line", color: "#22c55e", desc: "Manage your rigs and systems" },
      { id: "nav-wizard", label: "Component Wizard", to: "/components", icon: "ri-stack-line", color: "#f97316", desc: "Size battery, panels, inverter" },
      { id: "nav-cable", label: "Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line", color: "#f97316", desc: "Size cables and fuses" },
      { id: "nav-journal", label: "Rig Journal", to: "/build-journal", icon: "ri-book-open-line", color: accent, desc: "Log purchases and installs" },
      { id: "nav-community", label: "Community", to: "/community", icon: "ri-community-line", color: "#a78bfa", desc: "Browse builds and ask questions" },
      { id: "nav-learn", label: "Learn Hub", to: "/learn-hub", icon: "ri-book-open-line", color: accent, desc: "Personalised learning path" },
      { id: "nav-travel", label: "Travel Hub", to: "/travel", icon: "ri-route-line", color: "#e8a020", desc: "Trips, templates, campsites" },
      { id: "nav-support", label: "Support Hub", to: "/support-hub", icon: "ri-customer-service-2-line", color: accent, desc: "Fault codes, KB, experts" },
      { id: "nav-profile", label: "Profile", to: "/profile", icon: "ri-user-3-line", color: "#6b7c6e", desc: "Manage your account" },
    ];
    navItems.forEach((item) => {
      cmds.push({
        id: item.id,
        label: item.label,
        description: item.desc,
        icon: item.icon,
        color: item.color,
        group: "navigate",
        keywords: [item.label.toLowerCase(), item.desc.toLowerCase()],
        action: () => { void addRecentId(item.id); navigate(`${item.to}?systemId=${activeBuild?.id ?? ""}`); onClose(); },
      });
    });

    // ── Rig Switching ────────────────────────────────────────────────────
    allBuilds.forEach((rig) => {
      const meta = SYSTEM_TYPE_META[rig.type] ?? SYSTEM_TYPE_META.van;
      const isActive = rig.id === activeBuild?.id;
      cmds.push({
        id: `rig-${rig.id}`,
        label: `Switch to: ${getDisplayName(rig)}`,
        description: `${meta.label} · ${rig.voltage}V${isActive ? " · Active" : ""}`,
        icon: meta.icon,
        color: meta.color,
        group: "rig",
        keywords: ["switch", "rig", "build", rig.type, getDisplayName(rig).toLowerCase()],
        badge: isActive ? "Active" : undefined,
        action: () => {
          void addRecentId(`rig-${rig.id}`);
          setActiveSystemId(rig.id);
          navigate(`/rigs/${rig.id}`);
          showToast(`Switched to ${getDisplayName(rig)}`, "success");
          onClose();
        },
      });
    });

    // ── Watt Questions ───────────────────────────────────────────────────
    cmds.push({
      id: "watt-health",
      label: "Watt: How's my system health?",
      description: "Get a health check on your rig",
      icon: "ri-heart-pulse-line",
      color: accent,
      group: "watt",
      keywords: ["health", "system", "check", "status"],
      action: () => { void addRecentId("watt-health"); openWatt({ question: "How's my system health?", page: "command-center" }); onClose(); },
    });
    cmds.push({
      id: "watt-upgrade",
      label: "Watt: What should I upgrade next?",
      description: "Get upgrade recommendations",
      icon: "ri-arrow-up-circle-line",
      color: accent,
      group: "watt",
      keywords: ["upgrade", "next", "recommend", "improve"],
      action: () => { void addRecentId("watt-upgrade"); openWatt({ question: "What should I upgrade next?", page: "command-center" }); onClose(); },
    });
    cmds.push({
      id: "watt-trip",
      label: "Watt: Will my system handle a trip?",
      description: "Trip viability analysis",
      icon: "ri-route-line",
      color: accent,
      group: "watt",
      keywords: ["trip", "viable", "handle", "travel"],
      action: () => { void addRecentId("watt-trip"); openWatt({ question: "Will my system handle a trip?", page: "command-center" }); onClose(); },
    });

    // ── System Actions ───────────────────────────────────────────────────
    cmds.push({
      id: "sys-new",
      label: "New Rig",
      description: "Create a new off-grid system",
      icon: "ri-add-circle-line",
      color: accent,
      group: "system",
      keywords: ["new", "create", "add", "build", "rig"],
      action: () => {
        void addRecentId("sys-new");
        onClose();
        navigate("/new-rig");
      },
    });
    cmds.push({
      id: "sys-compare",
      label: "Compare Rigs",
      description: "Side-by-side comparison",
      icon: "ri-bar-chart-horizontal-line",
      color: "#a78bfa",
      group: "system",
      keywords: ["compare", "side by side", "rigs", "builds"],
      action: () => { void addRecentId("sys-compare"); navigate("/rigs"); onClose(); },
    });

    return cmds;
  }, [activeBuild, allBuilds, palette, navigate, onClose, openWatt, showToast]);

  // Filter and group
  const filtered = useMemo(() => {
    if (!query.trim()) return allCommands;
    return allCommands
      .filter((cmd) => {
        const searchText = [cmd.label, cmd.description, ...cmd.keywords].join(" ");
        return fuzzyMatch(query, searchText);
      })
      .sort((a, b) => scoreMatch(query, b) - scoreMatch(query, a));
  }, [query, allCommands]);

  const grouped = useMemo(() => {
    const groups: { group: string; label: string; icon: string; items: Command[] }[] = [];
    const groupMeta: Record<string, { label: string; icon: string }> = {
      action: { label: "Quick Actions", icon: "ri-flashlight-line" },
      navigate: { label: "Go to", icon: "ri-compass-3-line" },
      rig: { label: "Your Rigs", icon: "ri-stack-line" },
      watt: { label: "Ask Watt", icon: "ri-robot-line" },
      system: { label: "System", icon: "ri-settings-3-line" },
    };

    // When no query, show recent at top
    if (!query.trim()) {
      const recentCmds = recentIds
        .map((id) => allCommands.find((c) => c.id === id))
        .filter((c): c is Command => !!c);
      if (recentCmds.length > 0) {
        groups.push({ group: "recent", label: "Recent", icon: "ri-history-line", items: recentCmds });
      }
    }

    ["action", "navigate", "rig", "watt", "system"].forEach((g) => {
      const items = filtered.filter((c) => c.group === g);
      if (items.length > 0) {
        groups.push({ group: g, ...groupMeta[g], items });
      }
    });

    return groups;
  }, [filtered, query, recentIds, allCommands]);

  const flatItems = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  // Reset on open
  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      void getRecentIds().then(setRecentIds);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Keyboard nav
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(i + 1, flatItems.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(i - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        flatItems[selectedIdx]?.action();
      } else if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, flatItems, selectedIdx, onClose]);

  // Scroll selected into view
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${selectedIdx}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

  // Reset selected when query changes
  useEffect(() => { setSelectedIdx(0); }, [query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rig Command Center"
      className="fixed inset-0 z-[500] flex items-start justify-center pt-[15vh] px-4"
      style={{ background: "color-mix(in srgb, #000 60%, transparent)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-xl rounded-2xl overflow-hidden"
        style={{ background: "#ffffff", border: "1px solid #e0dbd0", boxShadow: "0 24px 64px color-mix(in srgb, #000 18%, transparent)" }}
      >
        {/* Search */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b" style={{ borderColor: "#e8e3da" }}>
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
            <i className="ri-search-line text-base" style={{ color: "#a0b0a4" }} />
          </div>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={flatItems.length > 0}
            aria-autocomplete="list"
            aria-controls="cmd-results"
            aria-activedescendant={flatItems[selectedIdx] ? `cmd-${flatItems[selectedIdx].id}` : undefined}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={activeBuild ? `Search actions, rigs, tools… (active: ${getDisplayName(activeBuild)})` : "Search actions, rigs, tools…"}
            className="flex-1 text-sm outline-none bg-transparent placeholder-[#a0b0a4]"
            style={{ color: "var(--color-ink)" }}
          />
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {activeBuild && (
              <span
                className="hidden sm:flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: `${palette.primary}10`, color: palette.primary, border: `1px solid ${palette.primary}20` }}
              >
                <i className="ri-tools-line" />
                {getDisplayName(activeBuild)}
              </span>
            )}
            <kbd className="text-[10px] font-bold px-1.5 py-0.5 rounded border" style={{ borderColor: "#e0dbd0", color: "#a0b0a4", background: "#f8f6f1" }}>ESC</kbd>
          </div>
        </div>

        {/* Results */}
        <div ref={listRef} id="cmd-results" role="listbox" className="overflow-y-auto" style={{ maxHeight: "min(60vh, 420px)" }}>
          {flatItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-3" style={{ background: "#f0ece4" }}>
                <i className="ri-search-line text-lg" style={{ color: "#a0b0a4" }} />
              </div>
              <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>No results for &ldquo;{query}&rdquo;</p>
              <p className="text-xs mt-1" style={{ color: "#a0b0a4" }}>Try searching for an action, rig, or tool</p>
            </div>
          ) : (
            grouped.map((group) => {
              let runningIdx = 0;
              for (const g of grouped) {
                if (g.group === group.group) break;
                runningIdx += g.items.length;
              }
              return (
                <div key={group.group}>
                  <div className="flex items-center gap-2 px-4 py-2 sticky top-0" style={{ background: "#f8f6f1", borderBottom: "1px solid #f0ece4" }}>
                    <i className={`${group.icon} text-[10px]`} style={{ color: "#a0b0a4" }} />
                    <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#a0b0a4" }}>{group.label}</span>
                  </div>
                  {group.items.map((cmd, i) => {
                    const globalIdx = runningIdx + i;
                    const isSelected = globalIdx === selectedIdx;
                    return (
                      <button
                        key={cmd.id}
                        id={`cmd-${cmd.id}`}
                        role="option"
                        aria-selected={isSelected}
                        data-idx={globalIdx}
                        onClick={cmd.action}
                        onMouseEnter={() => setSelectedIdx(globalIdx)}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all cursor-pointer focus:outline-none"
                        style={{
                          background: isSelected ? `${cmd.color}08` : "transparent",
                          borderLeft: isSelected ? `3px solid ${cmd.color}` : "3px solid transparent",
                        }}
                      >
                        <div
                          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                          style={{ background: `${cmd.color}12` }}
                        >
                          <i className={`${cmd.icon} text-sm`} style={{ color: cmd.color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold leading-tight" style={{ color: "var(--color-ink)" }}>{cmd.label}</p>
                            {cmd.badge && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${cmd.color}15`, color: cmd.color }}>
                                {cmd.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] mt-0.5 truncate" style={{ color: "var(--color-ink-muted)" }}>{cmd.description}</p>
                        </div>
                        {cmd.shortcut && (
                          <kbd className="text-[9px] font-bold px-1.5 py-0.5 rounded border flex-shrink-0 hidden sm:block" style={{ borderColor: "#e0dbd0", color: "#a0b0a4", background: "#f8f6f1" }}>
                            {cmd.shortcut}
                          </kbd>
                        )}
                        {isSelected && (
                          <kbd className="text-[10px] font-bold px-1.5 py-0.5 rounded border flex-shrink-0" style={{ borderColor: "#e0dbd0", color: "#a0b0a4", background: "#f8f6f1" }}>↵</kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-4 px-4 py-2.5 border-t" style={{ borderColor: "#e8e3da", background: "#f8f6f1" }}>
          <div className="flex items-center gap-1.5">
            <kbd className="text-[9px] font-bold px-1.5 py-0.5 rounded border" style={{ borderColor: "#e0dbd0", color: "#a0b0a4", background: "#ffffff" }}>↑↓</kbd>
            <span className="text-[10px]" style={{ color: "#a0b0a4" }}>navigate</span>
          </div>
          <div className="flex items-center gap-1.5">
            <kbd className="text-[9px] font-bold px-1.5 py-0.5 rounded border" style={{ borderColor: "#e0dbd0", color: "#a0b0a4", background: "#ffffff" }}>↵</kbd>
            <span className="text-[10px]" style={{ color: "#a0b0a4" }}>select</span>
          </div>
          <div className="flex items-center gap-1.5">
            <kbd className="text-[9px] font-bold px-1.5 py-0.5 rounded border" style={{ borderColor: "#e0dbd0", color: "#a0b0a4", background: "#ffffff" }}>ESC</kbd>
            <span className="text-[10px]" style={{ color: "#a0b0a4" }}>close</span>
          </div>
          <div className="flex-1" />
          <span className="text-[10px]" style={{ color: "#c8c0b4" }}>{flatItems.length} result{flatItems.length !== 1 ? "s" : ""}</span>
        </div>
      </div>
    </div>
  );
}

// ── Hook ────────────────────────────────────────────────────────────────────
export function useRigCommandCenter() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return { open, setOpen };
}