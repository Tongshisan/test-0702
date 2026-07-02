import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { loadAllSystems, getDisplayName, getDisplaySubtitle, SYSTEM_TYPE_META, setActiveSystemId } from "@/lib/systemData";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import MobileBottomSheet from "@/components/feature/MobileBottomSheet";
import {
  getRecentIds,
  addRecentId,
  clearRecent,
  getFavoriteIds,
  toggleFavoriteId,
} from "@/lib/commandPaletteStore";

// ── Command types ─────────────────────────────────────────────────────────────
interface Command {
  id: string;
  label: string;
  description?: string;
  icon: string;
  color?: string;
  group: "navigate" | "system" | "action" | "tool" | "quick";
  keywords?: string[];
  action: () => void;
  isFavorite?: boolean;
}

const TOOL_COMMANDS: Omit<Command, "action">[] = [
  { id: "nav-my-systems",    label: "My Rigs",            description: "View and manage your off-grid rigs",    icon: "ri-dashboard-3-line",        color: "var(--color-learn)", group: "navigate", keywords: ["dashboard", "builds", "systems", "rigs"] },
  { id: "nav-loads",         label: "Load Planner",     description: "Plan your daily energy budget",            icon: "ri-plug-2-line",             color: "var(--color-info)", group: "navigate", keywords: ["loads", "dc", "ac", "wh", "energy"] },
  { id: "nav-locations",     label: "Location Profiles",  description: "Set sun hours and seasonal data",          icon: "ri-map-pin-line",            color: "#22c55e", group: "navigate", keywords: ["location", "sun", "solar", "seasons"] },
  { id: "nav-components",    label: "Component Wizard",   description: "Size your battery, panels and inverter",   icon: "ri-stack-line",              color: "#f97316", group: "navigate", keywords: ["wizard", "battery", "panels", "inverter", "mppt"] },
  { id: "nav-cable-checker", label: "Cable Checker",      description: "Size cables and fuses for your runs",      icon: "ri-git-branch-line",         color: "#f97316", group: "navigate", keywords: ["cable", "wire", "fuse", "amps"] },
  { id: "nav-journal",       label: "Rig Journal",      description: "Log purchases, installs and milestones",   icon: "ri-book-open-line",          color: "var(--color-learn)", group: "navigate", keywords: ["journal", "log", "purchase", "install"] },
  { id: "nav-community",     label: "Community",          description: "Browse builds and ask questions",          icon: "ri-community-line",          color: "#a78bfa", group: "navigate", keywords: ["community", "forum", "questions", "builds"] },
  { id: "nav-solar-wiring",  label: "Solar Wiring Calc",  description: "Panel wiring and string sizing",           icon: "ri-sun-line",                color: "#e8a020", group: "navigate", keywords: ["solar", "wiring", "string", "series", "parallel"] },
  { id: "nav-battery-bank",  label: "Battery Bank Calc",  description: "Size your battery bank",                  icon: "ri-battery-2-charge-line",   color: "#22c55e", group: "navigate", keywords: ["battery", "bank", "ah", "capacity"] },
  { id: "nav-upgrade",       label: "Upgrade Planner",    description: "Plan your next system upgrade",            icon: "ri-arrow-up-circle-line",    color: "#f97316", group: "navigate", keywords: ["upgrade", "planner", "next"] },
  { id: "nav-campsites",     label: "Campsite Finder",    description: "Find campsites scored for your rig",     icon: "ri-map-pin-line",            color: "#e8a020", group: "navigate", keywords: ["campsite", "find", "travel", "location"] },
  { id: "nav-trip-planner",  label: "Trip Planner",       description: "Plan trips around solar and weather",      icon: "ri-route-line",              color: "#e8a020", group: "navigate", keywords: ["trip", "route", "plan", "travel"] },
  { id: "nav-site-guide",    label: "Site Guide",         description: "Full workflow overview",                   icon: "ri-map-2-line",              color: "#6b7c6e", group: "navigate", keywords: ["guide", "help", "workflow", "how"] },
  // Hub pages
  { id: "nav-learn-hub",     label: "Learn Hub",          description: "Personalised learning path",               icon: "ri-book-open-line",          color: "var(--color-learn)", group: "navigate", keywords: ["learn", "education", "training", "hub"] },
  { id: "nav-community-hub", label: "Community Hub",      description: "Social feed, builds, events",              icon: "ri-group-line",              color: "#e8a020", group: "navigate", keywords: ["community", "hub", "social", "feed"] },
  { id: "nav-support-hub",   label: "Support Hub",        description: "Fault codes, KB, experts, tickets",        icon: "ri-customer-service-2-line", color: "var(--color-build)", group: "navigate", keywords: ["support", "help", "hub", "troubleshoot"] },
  { id: "nav-travel-hub",    label: "Travel Hub",         description: "Trips, templates, campsites",              icon: "ri-route-line",              color: "#f97316", group: "navigate", keywords: ["travel", "hub", "trip", "campsite"] },
  // Backend hubs
  { id: "nav-fact-check",    label: "Fact Check Hub",     description: "Verify knowledge base accuracy",           icon: "ri-microscope-line",         color: "#22c55e", group: "navigate", keywords: ["fact", "check", "verify", "knowledge", "hub"] },
  { id: "nav-spec-review",   label: "Specs Hub",          description: "Verify product specifications",            icon: "ri-database-2-line",          color: "#a78bfa", group: "navigate", keywords: ["spec", "review", "product", "datasheet", "hub"] },
  { id: "nav-testing",       label: "Testing Hub",        description: "QA, regression, test cases",               icon: "ri-test-tube-line",          color: "var(--color-info)", group: "navigate", keywords: ["testing", "qa", "regression", "test", "hub"] },
  { id: "nav-moderation",    label: "Advocate Hub",        description: "Adoption intel, support queue, advocacy", icon: "ri-heart-pulse-line",        color: "#f97316", group: "navigate", keywords: ["advocate", "moderation", "mod", "community", "hub", "adoption"] },
  { id: "nav-admin",         label: "Admin Hub",          description: "Platform management",                      icon: "ri-shield-user-line",        color: "var(--color-danger)", group: "navigate", keywords: ["admin", "platform", "manage", "hub"] },
  { id: "nav-hub-health",    label: "Hub Health",         description: "Platform health scorecard",                icon: "ri-pulse-line",              color: "#1a5c3a", group: "navigate", keywords: ["health", "scorecard", "platform", "metrics"] },
  { id: "nav-search-experiment", label: "Search Experiment",  description: "H5 A/B analytics: Watt vs SmartSearch",    icon: "ri-flask-line",              color: "#22c55e", group: "navigate", keywords: ["search", "experiment", "ab", "analytics", "h5", "watt"] },
];

const ROUTE_MAP: Record<string, string> = {
  "nav-my-systems":    "/rigs",
  "nav-loads":         "/rigs",
  "nav-locations":     "/rigs",
  "nav-components":    "/components",
  "nav-cable-checker": "/cable-checker",
  "nav-journal":       "/journal",
  "nav-community":     "/community",
  "nav-solar-wiring":  "/solar-wiring",
  "nav-battery-bank":  "/battery-bank",
  "nav-upgrade":       "/upgrades",
  "nav-campsites":     "/campsites",
  "nav-trip-planner":  "/trip-planner",
  "nav-site-guide":    "/site-guide",
  "nav-learn-hub":     "/learn-hub",
  "nav-community-hub": "/community-hub",
  "nav-support-hub":   "/support-hub",
  "nav-travel-hub":    "/travel",
  "nav-fact-check":    "/fact-check",
  "nav-spec-review":   "/spec-review",
  "nav-testing":       "/testing",
  "nav-moderation":    "/moderation",
  "nav-admin":         "/admin",
  "nav-hub-health":    "/hub-health",
  "nav-search-experiment": "/search-experiment",
};

// ── Fuzzy match ───────────────────────────────────────────────────────────────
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
  const desc = (cmd.description ?? "").toLowerCase();
  const kw = (cmd.keywords ?? []).join(" ").toLowerCase();
  if (label.startsWith(q)) return 100;
  if (label.includes(q)) return 80;
  if (kw.includes(q)) return 60;
  if (desc.includes(q)) return 40;
  return 10;
}

// ── Main component ────────────────────────────────────────────────────────────
interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const systems = loadAllSystems();
  const activeSystem = systems.find((s) => s.isActive) ?? systems[0] ?? null;

  const buildCommands = useCallback((): Command[] => {
    const cmds: Command[] = [];

    // Quick actions — always at top
    cmds.push({
      id: "quick-add-load",
      label: "Add Load",
      description: "Quickly add a new appliance to your system",
      icon: "ri-plug-2-line",
      color: "var(--color-info)",
      group: "quick",
      keywords: ["add", "load", "appliance", "device", "quick"],
      action: () => {
        void addRecentId("quick-add-load");
        navigate(`/rigs/${activeSystem?.id}?tab=loads`);
        onClose();
      },
    });

    cmds.push({
      id: "quick-wizard",
      label: "Run Component Wizard",
      description: "Size your system components in 60 seconds",
      icon: "ri-cpu-line",
      color: "#f97316",
      group: "quick",
      keywords: ["wizard", "size", "component", "battery", "solar", "quick"],
      action: () => {
        void addRecentId("quick-wizard");
        navigate(`/components?systemId=${activeSystem?.id ?? ""}`);
        onClose();
      },
    });

    cmds.push({
      id: "quick-checkin",
      label: "Check In",
      description: "Log your daily SOC and mood",
      icon: "ri-battery-2-charge-line",
      color: "#22c55e",
      group: "quick",
      keywords: ["checkin", "soc", "battery", "daily", "log", "quick"],
      action: () => {
        void addRecentId("quick-checkin");
        navigate(`/rigs/${activeSystem?.id ?? ""}`);
        onClose();
      },
    });

    cmds.push({
      id: "quick-campsite",
      label: "Find Campsite",
      description: "Find campsites scored for your rig",
      icon: "ri-map-pin-line",
      color: "#e8a020",
      group: "quick",
      keywords: ["campsite", "find", "travel", "location", "quick"],
      action: () => {
        void addRecentId("quick-campsite");
        navigate("/campsites");
        onClose();
      },
    });

    // Hub-specific quick actions (power user commands)
    cmds.push({
      id: "hub-fact-check-claim",
      label: "Claim Fact Check Item",
      description: "Grab the next unclaimed fact check from the queue",
      icon: "ri-microscope-line",
      color: "#22c55e",
      group: "quick",
      keywords: ["claim", "fact", "check", "queue", "verify"],
      action: () => {
        void addRecentId("hub-fact-check-claim");
        navigate("/fact-check?tab=queue");
        onClose();
      },
    });

    cmds.push({
      id: "hub-spec-claim",
      label: "Claim Spec Review Task",
      description: "Grab the next pending spec correction",
      icon: "ri-database-2-line",
      color: "#a78bfa",
      group: "quick",
      keywords: ["claim", "spec", "review", "correction", "product"],
      action: () => {
        void addRecentId("hub-spec-claim");
        navigate("/spec-review?tab=work");
        onClose();
      },
    });

    cmds.push({
      id: "hub-test-run",
      label: "Run Regression Suite",
      description: "Start a full regression test run",
      icon: "ri-test-tube-line",
      color: "var(--color-info)",
      group: "quick",
      keywords: ["regression", "test", "run", "suite", "qa"],
      action: () => {
        void addRecentId("hub-test-run");
        navigate("/testing?tab=regression");
        onClose();
      },
    });

    cmds.push({
      id: "hub-mod-queue",
      label: "Open Moderation Queue",
      description: "View pending flags and reports",
      icon: "ri-shield-user-line",
      color: "#f97316",
      group: "quick",
      keywords: ["mod", "moderation", "queue", "flags", "reports"],
      action: () => {
        void addRecentId("hub-mod-queue");
        navigate("/moderation?tab=flags");
        onClose();
      },
    });

    cmds.push({
      id: "hub-admin-pending",
      label: "Review Admin Pending",
      description: "See all pending requests across the platform",
      icon: "ri-shield-user-line",
      color: "var(--color-danger)",
      group: "quick",
      keywords: ["admin", "pending", "requests", "review", "approve"],
      action: () => {
        void addRecentId("hub-admin-pending");
        navigate("/admin?tab=requests");
        onClose();
      },
    });

    cmds.push({
      id: "hub-bug-report",
      label: "File Bug Report",
      description: "Quickly report a bug from anywhere",
      icon: "ri-bug-line",
      color: "var(--color-danger)",
      group: "quick",
      keywords: ["bug", "report", "issue", "broken", "defect"],
      action: () => {
        void addRecentId("hub-bug-report");
        navigate("/testing?tab=bugs");
        onClose();
      },
    });

    cmds.push({
      id: "hub-activity-stream",
      label: "Platform Activity Stream",
      description: "See everything happening across all hubs",
      icon: "ri-pulse-line",
      color: "#1a5c3a",
      group: "quick",
      keywords: ["activity", "stream", "feed", "events", "realtime"],
      action: () => {
        void addRecentId("hub-activity-stream");
        navigate("/notifications?tab=activity");
        onClose();
      },
    });

    cmds.push({
      id: "hub-notifications",
      label: "Unified Notifications",
      description: "All your hub notifications in one place",
      icon: "ri-notification-3-line",
      color: "#e8a020",
      group: "quick",
      keywords: ["notifications", "inbox", "alerts", "updates"],
      action: () => {
        void addRecentId("hub-notifications");
        navigate("/notifications");
        onClose();
      },
    });

    // Tool navigation commands
    TOOL_COMMANDS.forEach((tc) => {
      cmds.push({
        ...tc,
        action: () => {
          void addRecentId(tc.id);
          navigate(ROUTE_MAP[tc.id] ?? "/");
          onClose();
        },
      });
    });

    // Hub quick actions
    cmds.push({
      id: "hub-learn",
      label: "Learn Hub",
      description: "Personalised learning path",
      icon: "ri-book-open-line",
      color: "var(--color-learn)",
      group: "quick",
      keywords: ["learn", "education", "training", "hub"],
      action: () => {
        void addRecentId("hub-learn");
        navigate("/learn-hub");
        onClose();
      },
    });
    cmds.push({
      id: "hub-community",
      label: "Community Hub",
      description: "Social feed, builds, events, leaderboard",
      icon: "ri-group-line",
      color: "#e8a020",
      group: "quick",
      keywords: ["community", "hub", "social", "feed", "builds"],
      action: () => {
        void addRecentId("hub-community");
        navigate("/community-hub");
        onClose();
      },
    });
    cmds.push({
      id: "hub-support",
      label: "Support Hub",
      description: "Fault codes, KB, experts, tickets",
      icon: "ri-customer-service-2-line",
      color: "var(--color-build)",
      group: "quick",
      keywords: ["support", "help", "hub", "troubleshoot", "fault"],
      action: () => {
        void addRecentId("hub-support");
        navigate("/support-hub");
        onClose();
      },
    });
    cmds.push({
      id: "hub-travel",
      label: "Travel Hub",
      description: "Trips, templates, campsites, planner",
      icon: "ri-route-line",
      color: "#f97316",
      group: "quick",
      keywords: ["travel", "hub", "trip", "campsite", "plan"],
      action: () => {
        void addRecentId("hub-travel");
        navigate("/travel-hub");
        onClose();
      },
    });

    // System switch commands
    systems.forEach((sys) => {
      const meta = SYSTEM_TYPE_META[sys.type];
      cmds.push({
        id: `sys-${sys.id}`,
        label: getDisplayName(sys),
        description: getDisplaySubtitle(sys) ?? `${meta.label} · ${sys.voltage}V`,
        icon: meta.icon,
        color: meta.color,
        group: "system",
        keywords: ["switch", "rig", sys.type, sys.voltage?.toString() ?? ""],
        action: () => {
          void addRecentId(`sys-${sys.id}`);
          setActiveSystemId(sys.id);
          navigate(`/rigs/${sys.id}`);
          showToast(`Switched to ${getDisplayName(sys)}`, "success");
          onClose();
        },
      });
    });

    // Action commands
    cmds.push({
      id: "action-new-system",
      label: "New Rig",
      description: "Create a new off-grid rig",
      icon: "ri-add-circle-line",
      color: "var(--color-learn)",
      group: "action",
      keywords: ["new", "create", "add", "build", "system"],
      action: () => {
        void addRecentId("action-new-system");
        onClose();
        navigate("/new-rig");
      },
    });

    cmds.push({
      id: "action-journal-entry",
      label: "Add Journal Entry",
      description: "Log a purchase, install or milestone",
      icon: "ri-add-line",
      color: "var(--color-learn)",
      group: "action",
      keywords: ["journal", "log", "add", "entry", "purchase", "install"],
      action: () => {
        navigate("/rigs?tab=journal");
        onClose();
      },
    });

    cmds.push({
      id: "action-import-system",
      label: "Import System from JSON",
      description: "Upload a previously exported system file",
      icon: "ri-upload-cloud-line",
      color: "var(--color-info)",
      group: "action",
      keywords: ["import", "upload", "json", "restore", "backup"],
      action: () => {
        navigate("/rigs");
        onClose();
        setTimeout(() => {
          const btn = document.querySelector("[data-action='import-system']") as HTMLButtonElement;
          btn?.click();
        }, 300);
      },
    });

    cmds.push({
      id: "action-compare-systems",
      label: "Compare Systems",
      description: "Side-by-side comparison of your rigs",
      icon: "ri-bar-chart-horizontal-line",
      color: "#a78bfa",
      group: "action",
      keywords: ["compare", "side by side", "systems", "builds"],
      action: () => {
        navigate("/rigs");
        onClose();
      },
    });

    cmds.push({
      id: "nav-shortcuts",
      label: "Keyboard Shortcuts",
      description: "View all keyboard shortcuts",
      icon: "ri-keyboard-line",
      color: "#6b7c6e",
      group: "navigate",
      keywords: ["shortcuts", "keyboard", "hotkeys", "keys"],
      action: () => {
        void addRecentId("nav-shortcuts");
        navigate("/shortcuts");
        onClose();
      },
    });

    cmds.push({
      id: "nav-features",
      label: "Feature Discovery Hub",
      description: "See everything this platform can do — all features in one place",
      icon: "ri-apps-2-line",
      color: "#1a5c3a",
      group: "navigate",
      keywords: ["features", "discover", "all", "what can i do", "hub", "list"],
      action: () => {
        void addRecentId("nav-features");
        navigate("/learn-hub");
        onClose();
      },
    });

    if (user) {
      cmds.push({
        id: "action-profile",
        label: "Account Settings",
        description: "Manage your profile and subscription",
        icon: "ri-user-settings-line",
        color: "#6b7c6e",
        group: "action",
        keywords: ["account", "profile", "settings", "subscription"],
        action: () => {
          navigate("/profile");
          onClose();
        },
      });
    }

    return cmds;
  }, [systems, navigate, onClose, showToast, user, activeSystem]);

  const allCommands = buildCommands();

  // Filter commands
  const filtered = query.trim()
    ? allCommands
        .filter((cmd) => {
          const searchText = [cmd.label, cmd.description ?? "", ...(cmd.keywords ?? [])].join(" ");
          return fuzzyMatch(query, searchText);
        })
        .sort((a, b) => scoreMatch(query, b) - scoreMatch(query, a))
    : allCommands;

  // Group the filtered results
  const grouped: { group: string; label: string; icon: string; items: Command[] }[] = [];
  const groupOrder = ["quick", "favorites", "recent", "system", "navigate", "action", "tool"];
  const groupMeta: Record<string, { label: string; icon: string }> = {
    quick:     { label: "Quick Actions",  icon: "ri-flashlight-line" },
    favorites: { label: "Favorites",      icon: "ri-star-line" },
    recent:    { label: "Recent",         icon: "ri-history-line" },
    system:    { label: "Your Rigs",      icon: "ri-tools-line" },
    navigate:  { label: "Go to",          icon: "ri-compass-3-line" },
    action:    { label: "Actions",        icon: "ri-flashlight-line" },
    tool:      { label: "Tools",          icon: "ri-tools-line" },
    hub:       { label: "Hub Actions",    icon: "ri-shield-user-line" },
  };

  // When no query, show favorites and recent at top
  if (!query.trim()) {
    const favCmds = favoriteIds
      .map((id) => allCommands.find((c) => c.id === id))
      .filter((c): c is Command => !!c);
    if (favCmds.length > 0) {
      grouped.push({ group: "favorites", ...groupMeta.favorites, items: favCmds });
    }
    const recentCmds = recentIds
      .map((id) => allCommands.find((c) => c.id === id))
      .filter((c): c is Command => !!c)
      .filter((c) => !favoriteIds.includes(c.id));
    if (recentCmds.length > 0) {
      grouped.push({ group: "recent", ...groupMeta.recent, items: recentCmds });
    }
  }

  groupOrder.filter((g) => g !== "favorites" && g !== "recent").forEach((g) => {
    const items = filtered.filter((c) => c.group === g);
    if (items.length > 0) {
      grouped.push({ group: g, ...groupMeta[g], items });
    }
  });

  // Flat list for keyboard nav
  const flatItems = grouped.flatMap((g) => g.items);

  // Reset on open + load recent/favorites
  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      void getRecentIds().then(setRecentIds);
      void getFavoriteIds().then(setFavoriteIds);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Keyboard navigation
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

  // Scroll selected item into view
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${selectedIdx}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

  // Reset selected when query changes
  useEffect(() => { setSelectedIdx(0); }, [query]);

  if (!open) return null;

  return (
    <MobileBottomSheet
      open={open}
      onClose={onClose}
      title=""
      height="auto"
    >
      {/* Search input */}
      <div className="flex items-center gap-3 px-4 py-3.5 border-b" style={{ borderColor: "#e8e3da" }}>
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0" aria-hidden="true">
          <i className="ri-search-line text-base" style={{ color: "#a0b0a4" }} />
        </div>
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={flatItems.length > 0}
          aria-autocomplete="list"
          aria-controls="cmd-palette-results"
          aria-activedescendant={flatItems[selectedIdx] ? `cmd-item-${flatItems[selectedIdx].id}` : undefined}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={activeSystem ? `Search tools, rigs, actions… (active rig: ${getDisplayName(activeSystem)})` : "Search tools, rigs, actions…"}
          className="flex-1 text-sm outline-none bg-transparent placeholder-[#a0b0a4]"
          style={{ color: "var(--color-ink)" }}
        />
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <kbd className="text-[10px] font-bold px-1.5 py-0.5 rounded border" style={{ borderColor: "#e0dbd0", color: "#a0b0a4", background: "#f8f6f1" }}>ESC</kbd>
        </div>
      </div>

      {/* Results */}
      <div ref={listRef} id="cmd-palette-results" role="listbox" aria-label="Command results" className="overflow-y-auto overscroll-contain" style={{ maxHeight: "min(60vh, 420px)" }}>
        {flatItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-3" style={{ background: "#f0ece4" }}>
              <i className="ri-search-line text-lg" style={{ color: "#a0b0a4" }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>No results for &ldquo;{query}&rdquo;</p>
            <p className="text-xs mt-1" style={{ color: "#a0b0a4" }}>Try searching for a tool name or build</p>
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
                  const isFav = favoriteIds.includes(cmd.id);
                  return (
                    <button
                      key={cmd.id}
                      id={`cmd-item-${cmd.id}`}
                      role="option"
                      aria-selected={globalIdx === selectedIdx}
                      data-idx={globalIdx}
                      onClick={cmd.action}
                      onMouseEnter={() => setSelectedIdx(globalIdx)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all cursor-pointer focus:outline-none"
                      style={{
                        background: isSelected ? `${cmd.color ?? "var(--color-learn)"}08` : "transparent",
                        borderLeft: isSelected ? `3px solid ${cmd.color ?? "var(--color-learn)"}` : "3px solid transparent",
                      }}
                    >
                      <div
                        className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                        style={{ background: `${cmd.color ?? "var(--color-learn)"}12` }}
                      >
                        <i className={`${cmd.icon} text-sm`} style={{ color: cmd.color ?? "var(--color-learn)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold leading-tight" style={{ color: "var(--color-ink)" }}>{cmd.label}</p>
                          {isFav && (
                            <i className="ri-star-fill text-[9px]" style={{ color: "#eab308" }} />
                          )}
                        </div>
                        {cmd.description && (
                          <p className="text-[11px] mt-0.5 truncate" style={{ color: "var(--color-ink-muted)" }}>{cmd.description}</p>
                        )}
                      </div>
                      {/* Favorite toggle */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleFavoriteId(cmd.id).then((nowFav) => {
                            void getFavoriteIds().then(setFavoriteIds);
                            showToast(nowFav ? "Added to favorites" : "Removed from favorites", "success");
                          });
                        }}
                        className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{ opacity: isSelected ? 1 : undefined }}
                        title={isFav ? "Remove from favorites" : "Add to favorites"}
                      >
                        <i className={`${isFav ? "ri-star-fill" : "ri-star-line"} text-xs`} style={{ color: isFav ? "#eab308" : "#a0b0a4" }} />
                      </button>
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
        <div className="flex items-center gap-1.5">
          <kbd className="text-[9px] font-bold px-1.5 py-0.5 rounded border" style={{ borderColor: "#e0dbd0", color: "#a0b0a4", background: "#ffffff" }}>⌘K</kbd>
          <span className="text-[10px]" style={{ color: "#a0b0a4" }}>toggle</span>
        </div>
        <div className="flex-1" />
        {recentIds.length > 0 && !query.trim() && (
          <button
            onClick={() => { void clearRecent().then(() => setRecentIds([])); }}
            className="text-[9px] cursor-pointer transition-opacity hover:opacity-70 whitespace-nowrap"
            style={{ color: "#c8c0b4" }}
          >
            Clear recent
          </button>
        )}
        <span className="text-[10px]" style={{ color: "#c8c0b4" }}>{flatItems.length} result{flatItems.length !== 1 ? "s" : ""}</span>
      </div>
    </MobileBottomSheet>
  );
}

// ── Hook to wire ⌘K globally ──────────────────────────────────────────────────
export function useCommandPalette() {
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
