/**
 * DashboardSidebar — Contextual left sidebar nav for signed-in users
 *
 * Desktop: 240px expanded, 64px collapsed (icons only with tooltips)
 * Mobile: overlay drawer sliding from left
 * Keyboard: Cmd/Ctrl+B to toggle
 *
 * CONTEXTUAL BEHAVIOUR:
 *   • The navigation group matching your current page auto-expands
 *   • Only one group expanded at a time (the active one)
 *   • Collapsed mode shows icons only with hover tooltips
 *   • Animated active indicator glides between items
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { usePalette } from "@/hooks/usePalette";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import { useWizardAnalytics } from "@/hooks/useWizardAnalytics";
import { useOffloadCount } from "@/hooks/useOffloadCount";
import { getDisplayName, SYSTEM_TYPE_META } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";
import { TAB_LIST, buildVisibleTabs, TAB_TIER, resolveTabVisibility } from "@/pages/rig-hub/components/RigHubTypes";
import type { TabId } from "@/pages/rig-hub/components/RigHubTypes";
import { useUserTier } from "@/hooks/useUserTier";

// ── Types ─────────────────────────────────────────────────────────────────────

interface NavItem {
  icon: string;
  label: string;
  to: string;
  badge?: string;
  exact?: boolean;
  needsRig?: boolean;
}

interface NavGroup {
  id: string;
  icon: string;
  label: string;
  to: string;
  subItems?: NavItem[];
  badge?: string;
  exact?: boolean;
}

// ── Route match helper ────────────────────────────────────────────────────────

function isRouteActive(pathname: string, to: string, exact = false): boolean {
  // Strip query params from 'to' for path matching
  const [toPath] = to.split("?");
  if (exact) return pathname === toPath;
  return pathname === toPath || pathname.startsWith(toPath + "/");
}

/** Return the section ID whose routes contain the current pathname */
function findActiveGroupId(pathname: string): string | null {
  for (const section of SIDEBAR_SECTIONS) {
    if (section.subItems) {
      for (const sub of section.subItems) {
        if (isRouteActive(pathname, sub.to, sub.exact)) return section.id;
      }
    }
    if (isRouteActive(pathname, section.to, section.exact)) return section.id;
  }
  return null;
}

// ── Animation variants ────────────────────────────────────────────────────────

const drawerVariants = {
  hidden: { x: -288, opacity: 0 },
  visible: {
    x: 0,
    opacity: 1,
    transition: { type: "spring", stiffness: 400, damping: 32, mass: 0.9 },
  },
  exit: {
    x: -288,
    opacity: 0,
    transition: { type: "spring", stiffness: 500, damping: 35, mass: 0.7 },
  },
};

const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.2 } },
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.035, delayChildren: 0.06 },
  },
};

const staggerItem = {
  hidden: { opacity: 0, x: -14 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { type: "spring", stiffness: 450, damping: 30 },
  },
};

// ── Tooltip (collapsed mode) ─────────────────────────────────────────────────

function SidebarTooltip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="relative group/tip">
      {children}
      <div
        className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1.5 rounded-lg text-xs font-bold text-white whitespace-nowrap z-50 pointer-events-none opacity-0 group-hover/tip:opacity-100 transition-all duration-150"
        style={{
          background: "var(--color-ink)",
          boxShadow: "0 4px 12px color-mix(in srgb, #0000.15)",
        }}
      >
        {label}
        <div
          className="absolute top-1/2 -translate-y-1/2 -left-1.5 w-0 h-0"
          style={{
            borderTop: "4px solid transparent",
            borderBottom: "4px solid transparent",
            borderRight: "6px solid var(--color-ink)",
          }}
        />
      </div>
    </div>
  );
}

const DAILY_DASHBOARD: NavGroup = {
  id: "dashboard",
  icon: "ri-dashboard-3-line",
  label: "Daily Dashboard",
  to: "/",
  exact: true,
};

const SIDEBAR_SECTIONS: NavGroup[] = [
  {
    id: "my-rigs",
    icon: "ri-truck-line",
    label: "My Rig",
    to: "/rigs",
    subItems: [],
  },
  {
    id: "projects",
    icon: "ri-hammer-line",
    label: "Rig Build",
    to: "/build-hub",
    subItems: [
      { id: "build-guide", icon: "ri-hammer-line", label: "Build Dashboard", to: "/build-hub" },
      { id: "installation", icon: "ri-node-tree", label: "Installation", to: "/installation" },
      { id: "issues", icon: "ri-alert-line", label: "Issues", to: "/issues" },
      { id: "journal", icon: "ri-book-open-line", label: "Journal", to: "/journal" },
      { id: "maintenance", icon: "ri-tools-line", label: "Maintenance", to: "/maintenance" },
      { id: "upgrades", icon: "ri-arrow-up-circle-line", label: "Upgrades", to: "/upgrades" },
      { id: "tasks", icon: "ri-task-line", label: "Tasks", to: "/tasks" },

      { id: "rules", icon: "ri-shield-check-line", label: "Rules", to: "/rules" },
    ],
  },
  {
    id: "on-the-road",
    icon: "ri-route-line",
    label: "On the Road",
    to: "/trip-planner",
    subItems: [
      { id: "trips", icon: "ri-map-pin-line", label: "Trip Planner", to: "/trip-planner", needsRig: true },
      { id: "travel", icon: "ri-route-line", label: "Travel Hub", to: "/travel-hub", needsRig: true },
      { id: "campsites", icon: "ri-tent-line", label: "Campsites", to: "/campsites", needsRig: true },
    ],
  },
  {
    id: "connect",
    icon: "ri-team-line",
    label: "Community",
    to: "/community-hub",
    subItems: [
      { id: "community", icon: "ri-team-line", label: "Community", to: "/community-hub" },
      { id: "marketplace", icon: "ri-store-2-line", label: "Marketplace", to: "/marketplace" },
      { id: "platform-forum", icon: "ri-chat-3-line", label: "Platform Forum", to: "/platform-forum" },
    ],
  },
  {
    id: "learn",
    icon: "ri-graduation-cap-line",
    label: "Learn",
    to: "/learn-hub",
    subItems: [
      { id: "learn-hub", icon: "ri-graduation-cap-line", label: "Learn Hub", to: "/learn-hub" },
      { id: "electrical-basics", icon: "ri-seedling-line", label: "Electrical 101", to: "/electrical-basics" },
      { id: "electrical-deep-dive", icon: "ri-microscope-line", label: "Deep Dive", to: "/electrical-deep-dive" },
      { id: "guides", icon: "ri-file-list-3-line", label: "Guides", to: "/guides" },
      { id: "buyers-guide", icon: "ri-price-tag-3-line", label: "Buyer&apos;s Guide", to: "/buyers-guide" },
      { id: "regulations", icon: "ri-scales-3-line", label: "Regulations", to: "/regulations" },
    ],
  },
  {
    id: "support",
    icon: "ri-lifebuoy-line",
    label: "Support",
    to: "/support-hub",
    subItems: [
      { id: "support-hub", icon: "ri-lifebuoy-line", label: "Support Hub", to: "/support-hub" },
      { id: "troubleshooting", icon: "ri-alert-line", label: "Troubleshooting", to: "/troubleshooting" },
      { id: "faq", icon: "ri-question-answer-line", label: "FAQ", to: "/faq" },
      { id: "diagnose", icon: "ri-stethoscope-line", label: "Diagnose", to: "/diagnose" },
      { id: "fault-codes", icon: "ri-error-warning-line", label: "Fault Codes", to: "/fault-codes" },
      { id: "glossary", icon: "ri-book-2-line", label: "Glossary", to: "/glossary" },
    ],
  },
  {
    id: "offload",
    icon: "ri-brain-line",
    label: "Offload",
    to: "/offload",
    subItems: [
      { id: "offload-inbox", icon: "ri-inbox-line", label: "Offload Inbox", to: "/offload" },
      { id: "offload-tasks", icon: "ri-task-line", label: "Offload Tasks", to: "/offload?view=tasks" },
    ],
  },
];

const ALL_NAV_ITEMS: NavGroup[] = SIDEBAR_SECTIONS;

// ── Rig status summary helper (sidebar header) ──────────────────────────────

function getRigLocationSummary(locationProfile: { locationName?: string } | null, activeRig?: { locationHint?: string | null } | null): string {
  if (locationProfile?.locationName) return locationProfile.locationName;
  // Fall back to the rig's locationHint while the profile is still loading
  if (activeRig?.locationHint) return activeRig.locationHint;
  return "No location set";
}



// ── Nav item component ────────────────────────────────────────────────────────

function SidebarItem({
  item,
  collapsed,
  onClick,
  isMobile = false,
  hasRig = false,
  forceExpanded = false,
  onExpandChange,
  extraSubItems,
}: {
  item: NavGroup;
  collapsed: boolean;
  onClick?: () => void;
  isMobile?: boolean;
  hasRig?: boolean;
  forceExpanded?: boolean;
  onExpandChange?: (expanded: boolean) => void;
  extraSubItems?: React.ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const palette = usePalette();
  const accent = palette.primary;

  const isActive = isRouteActive(location.pathname, item.to, item.exact);
  const isGroupActive =
    item.subItems?.some((s) => isRouteActive(location.pathname, s.to, s.exact)) ?? false;

  const activeSubItem = item.subItems?.find((s) => isRouteActive(location.pathname, s.to, s.exact));
  const activeSubLabel = activeSubItem?.label;

  const expanded = forceExpanded;
  const hasChildren = (item.subItems && item.subItems.length > 0) || !!extraSubItems;
  const showText = !collapsed || isMobile;

  const handleToggle = () => {
    if (!hasChildren) return;
    onExpandChange?.(!expanded);
  };

  // Motion wrapper
  const MotionWrapper = ({ children: c }: { children: React.ReactNode }) => (
    <motion.div
      whileHover={!isActive && !isGroupActive ? { scale: 1.01 } : {}}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
    >
      {c}
    </motion.div>
  );

  if (collapsed && !isMobile) {
    return (
      <SidebarTooltip label={activeSubLabel ? `${item.label} › ${activeSubLabel}` : item.label}>
        <Link
          to={item.to}
          onClick={onClick}
          className="relative flex items-center justify-center w-10 h-10 rounded-full cursor-pointer mx-auto overflow-hidden"
          style={
            isActive || isGroupActive
              ? { background: accent, color: "#fff" }
              : { color: "var(--color-ink-muted)" }
          }
        >
          <i className={`${item.icon} text-base relative z-10`} />
          {item.badge && (
            <span
              className="absolute top-1 right-1 w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white z-10"
              style={{ background: accent }}
            >
              {item.badge}
            </span>
          )}
        </Link>
      </SidebarTooltip>
    );
  }

  return (
    <div>
      <div className="relative">
        <MotionWrapper>
          <Link
            to={item.to}
            onClick={(e) => {
              if (hasChildren) {
                handleToggle();
              }
              onClick?.();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all text-left relative overflow-hidden"
            style={
              isActive || isGroupActive
                ? { background: `${accent}10`, color: accent }
                : { color: "var(--color-ink-muted)" }
            }
            onMouseEnter={(e) => {
              if (!(isActive || isGroupActive)) {
                (e.currentTarget as HTMLElement).style.background =
                  "var(--color-surface-muted)";
                (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
              }
            }}
            onMouseLeave={(e) => {
              if (!(isActive || isGroupActive)) {
                (e.currentTarget as HTMLElement).style.background = "transparent";
                (e.currentTarget as HTMLElement).style.color =
                  "var(--color-ink-muted)";
              }
            }}
          >
            <AnimatePresence>
              {(isActive || isGroupActive) && (
                <motion.div
                  layoutId="sidebarActiveIndicator"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full"
                  style={{ background: accent }}
                  initial={{ scaleY: 0, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: 1 }}
                  exit={{ scaleY: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              )}
            </AnimatePresence>

            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={
                isActive || isGroupActive
                  ? { background: `${accent}15` }
                  : { background: "var(--color-surface-muted)" }
              }
            >
              <i
                className={`${item.icon} text-sm`}
                style={{
                  color: isActive || isGroupActive ? accent : "var(--color-ink-faint)",
                }}
              />
            </div>
            {showText && (
              <span className="flex-1 text-sm font-semibold truncate">
                <>
                  {item.label}
                  {activeSubLabel && (
                    <span className="opacity-60 font-normal"> › {activeSubLabel}</span>
                  )}
                </>
              </span>
            )}
            {showText && item.badge && (
              <span
                className="text-[9px] font-black px-1.5 py-0.5 rounded-full text-white whitespace-nowrap flex-shrink-0"
                style={{ background: accent }}
              >
                {item.badge}
              </span>
            )}
            {showText && hasChildren && (
              <motion.i
                animate={{ rotate: expanded ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className={
                  expanded
                    ? "ri-arrow-up-s-line text-xs flex-shrink-0 opacity-50"
                    : "ri-arrow-down-s-line text-xs flex-shrink-0 opacity-50"
                }
              />
            )}
          </Link>
        </MotionWrapper>
      </div>

      {/* Sub items */}
      <AnimatePresence initial={false}>
        {hasChildren && expanded && !collapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="overflow-hidden"
          >
            <div
              className="ml-4 mt-0.5 pl-3 flex flex-col gap-0.5 border-l"
              style={{ borderColor: "var(--color-border-light)" }}
            >
              {item.subItems!.map((sub) => {
                    const subActive = isRouteActive(
                      location.pathname,
                      sub.to,
                      sub.exact
                    );
                    const subLocked = !!sub.needsRig && !hasRig;

                    if (subLocked) {
                      return (
                        <div
                          key={sub.to}
                          className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm opacity-50 cursor-pointer"
                          style={{ color: "var(--color-ink-faint)" }}
                          onClick={() => {
                            navigate("/rigs");
                            onClick?.();
                          }}
                        >
                          <i className={`${sub.icon} text-xs`} />
                          <span className="text-xs font-medium truncate">{sub.label}</span>
                          <i className="ri-lock-line text-xs ml-auto" style={{ color: "var(--color-ink-faint)" }} />
                        </div>
                      );
                    }

                    return (
                      <motion.div
                        key={sub.to}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      >
                        <Link
                          to={sub.to}
                          onClick={onClick}
                          className="flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-all text-sm"
                          style={
                            subActive
                              ? { color: accent, background: `${accent}08` }
                              : { color: "var(--color-ink-muted)" }
                          }
                          onMouseEnter={(e) => {
                            if (!subActive) {
                              (e.currentTarget as HTMLElement).style.background =
                                "var(--color-surface-muted)";
                              (e.currentTarget as HTMLElement).style.color =
                                "var(--color-ink)";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!subActive) {
                              (e.currentTarget as HTMLElement).style.background =
                                "transparent";
                              (e.currentTarget as HTMLElement).style.color =
                                "var(--color-ink-muted)";
                            }
                          }}
                        >
                          <i className={`${sub.icon} text-xs`} />
                          <span className="text-xs font-medium truncate">
                            {sub.label}
                          </span>
                        </Link>
                      </motion.div>
                    );
                  })}
                  {extraSubItems}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Favorites (quick-access below Community) ─────────────────────────────────

const FAVORITES_KEY = "offgrid_sidebar_favorites_v1";

interface FavoriteItem {
  label: string;
  to: string;
  icon: string;
}

const DEFAULT_FAVORITES: FavoriteItem[] = [
  { label: "Rigs Hub", to: "/rigs", icon: "ri-truck-line" },
];

function readFavorites(): FavoriteItem[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return DEFAULT_FAVORITES;
    return JSON.parse(raw);
  } catch {
    return DEFAULT_FAVORITES;
  }
}

function FavoritesSection({ accent, isMobile, onClick }: { accent: string; isMobile: boolean; onClick?: () => void }) {
  const [favorites] = useState<FavoriteItem[]>(readFavorites);
  const location = useLocation();

  if (!favorites.length) return null;

  return (
    <div className="px-2 pb-3 flex-shrink-0">
      <div className="mx-1 h-px mb-2" style={{ background: "var(--color-border-light)" }} />
      <div className="px-3 pb-1">
        <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
          Favorites
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        {favorites.map((fav) => {
          const active = isRouteActive(location.pathname, fav.to);
          return (
            <Link
              key={fav.to}
              to={fav.to}
              onClick={onClick}
              className="flex items-center gap-2 px-3 py-2 rounded-lg transition-all text-sm"
              style={
                active
                  ? { color: accent, background: `${accent}08` }
                  : { color: "var(--color-ink-muted)" }
              }
              onMouseEnter={(e) => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)";
                  (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                  (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)";
                }
              }}
            >
              <i className={`${fav.icon} text-xs`} />
              <span className="text-xs font-medium truncate">{fav.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// ── Offload inbox badge helper ────────────────────────────────────────────────

function OffloadInboxBadge({ collapsed, isMobile, onClick }: { collapsed: boolean; isMobile: boolean; onClick?: () => void }) {
  const breakdown = useOffloadCount();
  const count = breakdown.inbox;
  const palette = usePalette();
  const accent = palette.primary;

  const handleClick = () => {
    onClick?.();
    // Dispatch event for UtilityTopBar to open the Offload modal
    window.dispatchEvent(new CustomEvent("offgrid:sidebar-open-offload"));
  };

  if (collapsed && !isMobile) {
    return (
      <SidebarTooltip label={count > 0 ? `Offload inbox (${count} unprocessed)` : "Offload inbox"}>
        <button
          onClick={handleClick}
          className="relative flex items-center justify-center w-10 h-10 rounded-full cursor-pointer mx-auto transition-all hover:opacity-80"
          style={{
            background: count > 0 ? `${accent}12` : "var(--color-surface-muted)",
            color: count > 0 ? accent : "var(--color-ink-faint)",
          }}
          aria-label="Offload inbox"
        >
          <i className="ri-brain-line text-base" />
          {count > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white px-1"
              style={{ background: "var(--color-danger)", border: "2px solid var(--color-card)" }}
            >
              {count > 9 ? "9+" : count}
            </span>
          )}
        </button>
      </SidebarTooltip>
    );
  }

  return (
    <button
      onClick={handleClick}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all text-left relative overflow-hidden"
      style={{
        color: count > 0 ? accent : "var(--color-ink-muted)",
        background: count > 0 ? `${accent}06` : "transparent",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)";
        (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.background = count > 0 ? `${accent}06` : "transparent";
        (e.currentTarget as HTMLElement).style.color = count > 0 ? accent : "var(--color-ink-muted)";
      }}
      aria-label="Open Offload inbox"
    >
      <div
        className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 relative"
        style={{
          background: count > 0 ? `${accent}15` : "var(--color-surface-muted)",
        }}
      >
        <i
          className="ri-brain-line text-sm"
          style={{ color: count > 0 ? accent : "var(--color-ink-faint)" }}
        />
        {count > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[14px] h-3.5 flex items-center justify-center rounded-full text-[7px] font-black text-white px-0.5"
            style={{ background: "var(--color-danger)", border: "1.5px solid var(--color-card)" }}
          >
            {count > 9 ? "9+" : count}
          </span>
        )}
      </div>
      <span className="flex-1 text-sm font-semibold truncate">
        Offload
      </span>
      {count > 0 ? (
        <span
          className="text-[9px] font-black px-1.5 py-0.5 rounded-full text-white whitespace-nowrap flex-shrink-0"
          style={{ background: "var(--color-danger)" }}
        >
          {count} new
        </span>
      ) : (
        <span className="text-[10px] whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>
          C
        </span>
      )}
    </button>
  );
}

// ── Rig Hub contextual sidebar tabs ────────────────────────────────────────────

/** Extract rig ID from /rigs/:id path */
function extractRigIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/rigs\/([^/]+)/);
  return match ? match[1] : null;
}

/** Check if current path is a rig detail page */
function isRigDetailPage(pathname: string): boolean {
  return /^\/rigs\/[^/]+/.test(pathname);
}

/** Check if current path is a Learn Hub page */
function isLearnHubPage(pathname: string, searchParams: URLSearchParams): boolean {
  return pathname === "/learn-hub";
}

/** Check if current path is a Support Hub page */
function isSupportHubPage(pathname: string): boolean {
  return pathname === "/support-hub";
}

function RigHubSidebarTabs({
  pathname,
  searchParams,
  accent,
  onClick,
}: {
  pathname: string;
  searchParams: URLSearchParams;
  accent: string;
  onClick?: () => void;
}) {
  const { tier } = useUserTier();
  const userTierRank = TAB_TIER[tier ?? "scout"] ?? 0;
  const activeTab = (searchParams.get("tab") as TabId) ?? "overview";
  const visibleTabs = buildVisibleTabs(userTierRank);

  const rigId = extractRigIdFromPath(pathname);
  if (!rigId) return null;

  return (
    <>
      {/* All Rigs — navigate back to rigs list, styled identically to tab items */}
      <motion.div
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
      >
        <Link
          to="/rigs"
          onClick={onClick}
          className="relative flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all overflow-hidden"
          style={{ color: "var(--color-ink-muted)" }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)";
            (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "transparent";
            (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)";
          }}
        >
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: "var(--color-surface-muted)" }}
          >
            <i
              className="ri-arrow-left-line text-sm"
              style={{ color: "var(--color-ink-faint)" }}
            />
          </div>
          <span className="flex-1 text-sm font-semibold truncate">All Rigs</span>
        </Link>
      </motion.div>
      {visibleTabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const isLocked = !!tab.locked;
        const tabUrl = `/rigs/${rigId}?tab=${tab.id}`;

        if (isLocked) {
          return (
            <div
              key={tab.id}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm opacity-50 cursor-not-allowed"
              style={{ color: "var(--color-ink-faint)" }}
              title={tab.lockedLabel ?? "Upgrade to access"}
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0">
                <i className={`${tab.icon} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <span className="text-sm font-semibold truncate">{tab.label}</span>
              <i className="ri-lock-line text-xs ml-auto flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
            </div>
          );
        }

        return (
          <motion.div
            key={tab.id}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
          >
            <Link
              to={tabUrl}
              onClick={onClick}
              className="relative flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all overflow-hidden"
              style={
                isActive
                  ? { background: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)" }
                  : { color: "var(--color-ink-muted)" }
              }
              onMouseEnter={(e) => {
                if (!isActive) {
                  (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)";
                  (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                  (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)";
                }
              }}
            >
              <AnimatePresence>
                {isActive && (
                  <motion.div
                    layoutId="sidebarActiveIndicator"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full"
                    style={{ background: "var(--color-build)" }}
                    initial={{ scaleY: 0, opacity: 0 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    exit={{ scaleY: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                )}
              </AnimatePresence>

              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={
                  isActive
                    ? { background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }
                    : { background: "var(--color-surface-muted)" }
                }
              >
                <i
                  className={`${tab.icon} text-sm`}
                  style={{
                    color: isActive ? "var(--color-build)" : "var(--color-ink-faint)",
                  }}
                />
              </div>
              <span className="flex-1 text-sm font-semibold truncate">{tab.label}</span>
              {isActive && (
                <span className="w-1 h-1 rounded-full flex-shrink-0 ml-auto" style={{ background: "var(--color-build)" }} />
              )}
              {tab.badge !== undefined && !isActive && (
                <span
                  className="text-[9px] font-black px-1.5 py-0.5 rounded-full ml-auto min-w-[18px] text-center flex-shrink-0"
                  style={{
                    background: "color-mix(in srgb, var(--color-build) 10%, transparent)",
                    color: "var(--color-build)",
                  }}
                >
                  {tab.badge}
                </span>
              )}
            </Link>
          </motion.div>
        );
      })}
    </>
  );
}

// ── Learn Hub contextual sidebar tabs ─────────────────────────────────────────

function LearnHubSidebarTabs({
  accent,
  onClick,
}: {
  accent: string;
  onClick?: () => void;
}) {
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "modules";

  const tabs = [
    { id: "modules", label: "Modules", icon: "ri-book-2-line", to: "/learn-hub?tab=modules" },
    { id: "progress", label: "My Progress", icon: "ri-trophy-line", to: "/learn-hub?tab=progress" },
    { id: "quick-ref", label: "Quick Reference", icon: "ri-file-list-3-line", to: "/learn-hub?tab=quick-ref" },
  ];

  return (
    <>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <motion.div
            key={tab.id}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
          >
            <Link
              to={tab.to}
              onClick={onClick}
              className="relative flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all overflow-hidden"
              style={
                isActive
                  ? { background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)" }
                  : { color: "var(--color-ink-muted)" }
              }
              onMouseEnter={(e) => {
                if (!isActive) {
                  (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)";
                  (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                  (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)";
                }
              }}
            >
              <AnimatePresence>
                {isActive && (
                  <motion.div
                    layoutId="sidebarActiveIndicator"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full"
                    style={{ background: "var(--color-learn)" }}
                    initial={{ scaleY: 0, opacity: 0 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    exit={{ scaleY: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                )}
              </AnimatePresence>

              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={
                  isActive
                    ? { background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }
                    : { background: "var(--color-surface-muted)" }
                }
              >
                <i
                  className={`${tab.icon} text-sm`}
                  style={{
                    color: isActive ? "var(--color-learn)" : "var(--color-ink-faint)",
                  }}
                />
              </div>
              <span className="flex-1 text-sm font-semibold truncate">{tab.label}</span>
              {isActive && (
                <span className="w-1 h-1 rounded-full flex-shrink-0 ml-auto" style={{ background: "var(--color-learn)" }} />
              )}
            </Link>
          </motion.div>
        );
      })}
    </>
  );
}

// ── Main sidebar ─────────────────────────────────────────────────────────────

/** Intent → sidebar item path that should pulse */
const INTENT_HIGHLIGHT_PATH: Record<string, string> = {
  plan_trip: "/trip-planner",
  get_help: "/watt",
  already_have_gear: "/rigs",
  upgrade_existing: "/rigs",
  plan_from_scratch: "/rigs",
  build_new_rig: "/rigs",
  prebuilt_kit: "/rigs",
};

/** Intent → sidebar group that should auto-expand */
const INTENT_EXPAND_GROUP: Record<string, string> = {
  plan_trip: "on-the-road",
};

interface Props {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export default function DashboardSidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
}: Props) {
  const palette = usePalette();
  const accent = palette.primary;
  const shouldReduce = useReducedMotion() ?? false;
  const { activeRigId, activeRig, allRigs, setActiveRig } = useActiveRig();
  const { activeLocationProfile } = useCurrentLocation();
  const hasRig = !!activeRigId;
  const [rigSwitcherOpen, setRigSwitcherOpen] = useState(false);
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Track which group is manually expanded (only one at a time)
  const [manualExpandedId, setManualExpandedId] = useState<string | null>(null);

  // Intent highlight — pulses the matching sidebar item after wizard completion
  const [highlightPath, setHighlightPath] = useState<string | null>(null);
  const [highlightDotOnly, setHighlightDotOnly] = useState(false); // downgraded state
  const highlightClearedRef = useRef(false);
  const currentIntent = useRef<string | null>(null);
  const { trackSidebarIntentHighlightClicked } = useWizardAnalytics();

  // Persistence rules: pulse for 1 session (or first 24h), dot for 7 days
  const PULSE_TTL_MS = 24 * 60 * 60 * 1000;   // 24h
  const DOT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

  useEffect(() => {
    const intent = searchParams.get("intentBanner");
    if (!intent || highlightClearedRef.current) return;
    const path = INTENT_HIGHLIGHT_PATH[intent];
    if (!path) return;

    // Check if we have a stored timestamp for this intent
    const storageKey = `offgrid_sidebar_intent_${intent}`;
    try {
      const stored = localStorage.getItem(storageKey);
      const storedTs = stored ? Number(stored) : null;
      const now = Date.now();

      if (!storedTs) {
        // First time — store timestamp and show full pulse
        localStorage.setItem(storageKey, String(now));
        setHighlightPath(path);
        setHighlightDotOnly(false);
      } else if (now - storedTs < PULSE_TTL_MS) {
        // Within 24h — full pulse
        setHighlightPath(path);
        setHighlightDotOnly(false);
      } else if (now - storedTs < DOT_TTL_MS) {
        // 24h–7days — downgrade to dot badge only
        setHighlightPath(path);
        setHighlightDotOnly(true);
      } else {
        // Over 7 days — clear entirely
        localStorage.removeItem(storageKey);
        return;
      }
    } catch { /* noop */ }

    currentIntent.current = intent;
    // Auto-expand the matching group
    const group = INTENT_EXPAND_GROUP[intent];
    if (group) setManualExpandedId(group);
  }, [searchParams]);

  // Contextual: auto-expand the group matching current route
  const activeGroupId = findActiveGroupId(location.pathname);

  // When route changes, auto-expand the active group
  useEffect(() => {
    if (activeGroupId) {
      setManualExpandedId(activeGroupId);
    }
  }, [activeGroupId, location.pathname]);

  // Keyboard shortcut: Cmd/Ctrl+B
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault();
        onToggle();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onToggle]);

  const handleExpandChange = (groupId: string, expanded: boolean) => {
    if (expanded) {
      setManualExpandedId(groupId);
    } else if (manualExpandedId === groupId) {
      setManualExpandedId(null);
    }
  };

  const rigMeta = activeRig ? (SYSTEM_TYPE_META[activeRig.type] ?? SYSTEM_TYPE_META.van) : null;
  const rigColor = rigMeta?.color ?? accent;
  const rigName = activeRig ? getDisplayName(activeRig) : null;

  const sidebarContent = (isMobile = false) => {
    const motionProps = isMobile && !shouldReduce
      ? { variants: staggerContainer, initial: "hidden", animate: "visible" }
      : {};

    return (
      <div className="flex flex-col h-full">
        {/* Sidebar header — rig context when active, logo + prompt when not */}
        <div
          className={`flex items-center ${collapsed && !isMobile ? "justify-center px-2" : "justify-between px-4"} py-4 flex-shrink-0`}
        >
          {activeRig ? (
            <div className={`flex items-center ${collapsed && !isMobile ? "justify-center" : "gap-2 min-w-0 flex-1"} relative`}>
              {collapsed && !isMobile ? (
                <div className="relative group/header-tip">
                  <Link
                    to={activeRig?.id ? `/rigs/${activeRig.id}` : "/rigs"}
                    className="flex items-center justify-center w-7 h-7 cursor-pointer"
                    onClick={isMobile ? onMobileClose : undefined}
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: `${rigColor}18`, border: `2px solid ${rigColor}30` }}
                    >
                      <i className={`${rigMeta?.icon} text-sm`} style={{ color: rigColor }} />
                    </div>
                  </Link>
                  <div
                    className="absolute left-full top-0 ml-3 px-3 py-2.5 rounded-xl text-xs z-50 pointer-events-none opacity-0 group-hover/header-tip:opacity-100 transition-all duration-150 min-w-[160px]"
                    style={{ background: "var(--color-ink)", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }}
                  >
                    <div className="font-bold text-white">{rigName}</div>
                    <div className="text-white/70 mt-0.5">{rigMeta?.label} · {activeRig.voltage}V</div>
                    <div className="text-white/50 mt-1">{getRigLocationSummary(activeLocationProfile, activeRig)}</div>
                    <div
                      className="absolute top-3 -left-1.5 w-0 h-0"
                      style={{ borderTop: "4px solid transparent", borderBottom: "4px solid transparent", borderRight: "6px solid var(--color-ink)" }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <Link
                    to={activeRig?.id ? `/rigs/${activeRig.id}` : "/rigs"}
                    className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer"
                    onClick={isMobile ? onMobileClose : undefined}
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: `${rigColor}18`, border: `2px solid ${rigColor}30` }}
                    >
                      <i className={`${rigMeta?.icon} text-sm`} style={{ color: rigColor }} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold line-clamp-2 leading-tight" style={{ color: "var(--color-ink)" }}>
                        {rigName}
                      </span>
                      {(activeRig.vehicleMake || activeRig.vehicleModel) && (
                        <span className="text-[10px] truncate mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                          {activeRig.vehicleMake}{activeRig.vehicleModel ? ` ${activeRig.vehicleModel}` : ""}{activeRig.vehicleYear ? ` ${activeRig.vehicleYear}` : ""}
                        </span>
                      )}
                      <span className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                        <i className="ri-map-pin-line text-[9px] mr-0.5" />
                        {getRigLocationSummary(activeLocationProfile, activeRig)}
                      </span>
                    </div>
                  </Link>
                  {!isMobile && (
                    <div className="relative">
                      <button
                        onClick={(e) => { e.stopPropagation(); setRigSwitcherOpen((v) => !v); }}
                        className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer transition-colors flex-shrink-0"
                        style={{ color: "var(--color-ink-faint)" }}
                        title="Switch rig"
                      >
                        <motion.i
                          animate={{ rotate: rigSwitcherOpen ? 180 : 0 }}
                          transition={{ type: "spring", stiffness: 400, damping: 25 }}
                          className="ri-arrow-down-s-line text-sm"
                        />
                      </button>
                      <AnimatePresence>
                        {rigSwitcherOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: -4, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -4, scale: 0.96 }}
                            transition={{ type: "spring", stiffness: 400, damping: 30 }}
                            className="absolute top-full right-0 mt-2 w-56 rounded-xl overflow-hidden z-50"
                            style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)", boxShadow: "0 8px 24px rgba(0,0,0,0.1)" }}
                          >
                            <div className="px-3 py-2 border-b" style={{ borderColor: "var(--color-border-light)" }}>
                              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
                                Your rigs
                              </span>
                            </div>
                            {allRigs.filter((r) => r.id !== activeRigId).map((rig) => {
                              const meta = SYSTEM_TYPE_META[rig.type] ?? SYSTEM_TYPE_META.van;
                              const rName = getDisplayName(rig);
                              return (
                                <button
                                  key={rig.id}
                                  onClick={async () => {
                                    await setActiveRig(rig.id);
                                    setRigSwitcherOpen(false);
                                    navigate(`/rigs/${rig.id}`);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left"
                                  style={{ color: "var(--color-ink)" }}
                                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
                                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                                >
                                  <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0" style={{ background: `${meta.color}18` }}>
                                    <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
                                  </div>
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-xs font-semibold truncate">{rName}</span>
                                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{meta.label} · {rig.voltage}V</span>
                                  </div>
                                </button>
                              );
                            })}
                            {allRigs.filter((r) => r.id !== activeRigId).length === 0 && (
                              <div className="px-3 py-3 text-xs" style={{ color: "var(--color-ink-faint)" }}>
                                No other rigs
                              </div>
                            )}
                            <div className="h-px mx-3" style={{ background: "var(--color-border-light)" }} />
                            <Link
                              to="/rigs"
                              onClick={() => { setRigSwitcherOpen(false); if (isMobile) onMobileClose(); }}
                              className="flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors"
                              style={{ color: "var(--color-ink-muted)" }}
                              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
                              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                            >
                              <i className="ri-external-link-line text-xs" />
                              <span className="text-xs font-medium">View all rigs</span>
                            </Link>
                            <Link
                              to="/new-rig"
                              onClick={() => { setRigSwitcherOpen(false); if (isMobile) onMobileClose(); }}
                              className="flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors"
                              style={{ color: accent }}
                              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
                              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                            >
                              <i className="ri-add-line text-xs" />
                              <span className="text-xs font-medium">Create new rig</span>
                            </Link>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : allRigs && allRigs.length > 0 ? (
            // User has rigs but none is active yet (loading) — show link to rigs page
            <Link
              to="/rigs"
              className={`flex items-center cursor-pointer ${collapsed && !isMobile ? "justify-center w-7 h-7" : "gap-2 min-w-0"}`}
              title="My Rigs"
              onClick={isMobile ? onMobileClose : undefined}
            >
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: `${accent}15` }}
              >
                <i className="ri-tools-line text-sm" style={{ color: accent }} />
              </div>
              {!(collapsed && !isMobile) && (
                <span className="text-xs font-medium truncate" style={{ color: "var(--color-ink-muted)" }}>
                  My Rigs
                </span>
              )}
            </Link>
          ) : (
            <Link
              to="/new-rig"
              className={`flex items-center cursor-pointer ${collapsed && !isMobile ? "justify-center w-7 h-7" : "gap-2"}`}
              title="Create your first rig"
              onClick={isMobile ? onMobileClose : undefined}
            >
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: `${accent}15` }}
              >
                <i className="ri-add-line text-sm" style={{ color: accent }} />
              </div>
              {!(collapsed && !isMobile) && (
                <span className="text-xs font-medium" style={{ color: "var(--color-ink-muted)" }}>
                  Create your first rig
                </span>
              )}
            </Link>
          )}
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={isMobile ? onMobileClose : onToggle}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all flex-shrink-0"
            style={{
              color: "var(--color-ink-faint)",
              background: "var(--color-surface-muted)",
            }}
            title={
              isMobile
                ? "Close"
                : collapsed
                  ? "Expand sidebar (⌘B)"
                  : "Collapse sidebar (⌘B)"
            }
          >
            <i
              className={`text-xs ${isMobile ? "ri-close-line" : collapsed ? "ri-arrow-right-s-line" : "ri-arrow-left-s-line"}`}
            />
          </motion.button>
        </div>

        {/* Divider */}
        <div
          className="mx-3 h-px flex-shrink-0"
          style={{ background: "var(--color-border-light)" }}
        />

        {/* Primary nav */}
        <nav
          {...motionProps}
          className="flex-1 overflow-y-auto py-3 px-2 flex flex-col gap-1 custom-sidebar-scroll"
        >
          {/* Daily Dashboard — standalone, not collapsible */}
          <motion.div variants={isMobile && !shouldReduce ? staggerItem : undefined}>
            <SidebarItem
              item={DAILY_DASHBOARD}
              collapsed={collapsed && !isMobile}
              onClick={isMobile ? onMobileClose : undefined}
              isMobile={isMobile}
              hasRig={hasRig}
              forceExpanded={false}
            />
          </motion.div>

          {/* Sections — each rendered as a collapsible heading with sub-items */}
          {SIDEBAR_SECTIONS.map((section) => {
            const isHighlighted = highlightPath !== null && (
              section.to === highlightPath ||
              (section.subItems?.some((s) => s.to === highlightPath) ?? false)
            );
            const sectionTo = section.id === "my-rigs" && activeRigId
              ? `/rigs/${activeRigId}`
              : section.to;
            const sectionItem = { ...section, to: sectionTo };

            return (
              <motion.div key={section.id} variants={isMobile && !shouldReduce ? staggerItem : undefined}>
                <div
                  style={isHighlighted && !highlightDotOnly ? { borderRadius: 12, outline: "2px solid color-mix(in srgb, var(--color-build) 40%, transparent)" } : {}}
                  className={isHighlighted && !highlightDotOnly ? "animate-[intentPulse_2s_ease-in-out_3] motion-reduce:animate-none" : ""}
                  onClick={() => {
                    if (isHighlighted) {
                      if (currentIntent.current && highlightPath) {
                        trackSidebarIntentHighlightClicked(currentIntent.current, highlightPath);
                      }
                      if (currentIntent.current) {
                        try { localStorage.removeItem(`offgrid_sidebar_intent_${currentIntent.current}`); } catch { /* noop */ }
                      }
                      setHighlightPath(null);
                      setHighlightDotOnly(false);
                      highlightClearedRef.current = true;
                    }
                  }}
                >
                  <div className="relative">
                    {isHighlighted && highlightDotOnly && !collapsed && (
                      <span
                        className="absolute right-2 top-2 w-2 h-2 rounded-full z-10 pointer-events-none"
                        style={{ background: "var(--color-build)" }}
                      />
                    )}
                    {isHighlighted && !highlightDotOnly && !collapsed && (
                      <span
                        className="absolute right-2 top-1/2 -translate-y-1/2 z-10 pointer-events-none flex items-center justify-center w-5 h-5 rounded-full"
                        style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}
                        aria-hidden="true"
                      >
                        <i className="ri-arrow-right-s-line text-sm motion-safe:animate-[chevronBounce_1.2s_ease-in-out_infinite] motion-reduce:animate-none" style={{ color: "var(--color-build)" }} />
                      </span>
                    )}
                    <SidebarItem
                      item={sectionItem}
                      collapsed={collapsed && !isMobile}
                      onClick={isMobile ? onMobileClose : undefined}
                      isMobile={isMobile}
                      hasRig={hasRig}
                      forceExpanded={manualExpandedId === section.id || activeGroupId === section.id || isHighlighted}
                      onExpandChange={(expanded) => handleExpandChange(section.id, expanded)}
                      extraSubItems={
                        section.id === "my-rigs" && isRigDetailPage(location.pathname) ? (
                          <RigHubSidebarTabs
                            pathname={location.pathname}
                            searchParams={searchParams}
                            accent={accent}
                            onClick={isMobile ? onMobileClose : undefined}
                          />
                        ) : section.id === "learn" && isLearnHubPage(location.pathname, searchParams) ? (
                          <LearnHubSidebarTabs
                            accent={accent}
                            onClick={isMobile ? onMobileClose : undefined}
                          />
                        ) : null
                      }
                    />
                  </div>
                </div>
              </motion.div>
            );
          })}

          <div className="mt-auto pt-2" />
        </nav>

      </div>
    );
  };

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className="hidden md:flex flex-col flex-shrink-0 overflow-hidden"
        style={{
          width: collapsed ? 64 : 240,
          height: "calc(100vh - 3.5rem)",
          position: "sticky",
          top: "3.5rem",
          background: "var(--color-card)",
          borderRight: "1px solid var(--color-border-light)",
          zIndex: 20,
          transition: "width 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile: overlay + drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="mobile-backdrop"
              variants={backdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed inset-0 z-40 md:hidden"
              style={{
                background: "color-mix(in srgb, #0000.4)",
                backdropFilter: "blur(4px)",
              }}
              onClick={onMobileClose}
            />
            <motion.div
              key="mobile-drawer"
              variants={drawerVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed left-0 top-0 bottom-0 z-50 md:hidden w-72"
              style={{
                background: "var(--color-card)",
                borderRight: "1px solid var(--color-border-light)",
              }}
            >
              {sidebarContent(true)}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

// ── Mobile hamburger trigger ──────────────────────────────────────────────────

export function SidebarMobileToggle({ onClick }: { onClick: () => void }) {
  return (
    <motion.button
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl cursor-pointer transition-all flex-shrink-0"
      style={{
        color: "var(--color-ink-muted)",
        background: "var(--color-surface-muted)",
      }}
      aria-label="Open navigation"
    >
      <i className="ri-menu-3-line text-base" />
    </motion.button>
  );
}