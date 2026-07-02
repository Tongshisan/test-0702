export type TabId =
  | "healthcheck"
  | "overview"
  | "rig"
  | "location"
  | "loads"
  | "components"
  | "livedata"
  | "water"
  | "photos"
  | "considered";

// Note: build, journal, upgrades, gtd, maintenance moved to BuildGuidePage at /build-guide

export type TabVisibility = "visible" | "locked" | "hidden";

export interface TabVisibilityConfig {
  tab: TabId;
  /** Minimum tier to see this tab at all (hidden below this) */
  minTier: number;
  /** Tier at which the tab unlocks (locked = visible but unusable) */
  unlockTier: number;
  /** Upsell copy shown when locked */
  lockedLabel: string;
}

/** TIER_RANK mirror for tab gating logic */
export const TAB_TIER: Record<string, number> = {
  scout: 0,
  builder: 1,
  traveller: 2,
  vanlifer: 3,
  fleet: 4,
  installer: 4,
  admin: 99,
};

/** Per-tab tier gating config */
export const TAB_VISIBILITY: TabVisibilityConfig[] = [
  { tab: "healthcheck",    minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "overview",        minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "rig",             minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "location",        minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "loads",           minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "components",      minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "livedata",        minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "water",           minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "photos",          minTier: 0, unlockTier: 0, lockedLabel: "" },
  { tab: "considered",      minTier: 0, unlockTier: 0, lockedLabel: "" },
];

export interface ScrollTarget {
  tab: TabId;
  section: string;
  highlight?: boolean;
}

export const TAB_LIST: { id: TabId; label: string; icon: string; badge?: number; locked?: boolean; lockedLabel?: string }[] = [
  { id: "healthcheck",      label: "Health Check",    icon: "ri-heart-pulse-line" },
  { id: "overview",         label: "Trip Readiness",  icon: "ri-dashboard-line" },
  { id: "rig",              label: "Rig Specs",      icon: "ri-settings-3-line" },
  { id: "location",         label: "Location",        icon: "ri-map-pin-line" },
  { id: "loads",            label: "Loads",           icon: "ri-plug-line" },
  { id: "components",       label: "Components",      icon: "ri-cpu-line" },
  { id: "livedata",         label: "Live Data",       icon: "ri-pulse-line" },
  { id: "water",            label: "Water / Gas",     icon: "ri-drop-line" },
  { id: "photos",           label: "Photos",          icon: "ri-image-line" },
  { id: "considered",       label: "Features Considered", icon: "ri-lightbulb-flash-line" },
];

export function resolveTabVisibility(
  userTierRank: number,
  tab: TabId,
): TabVisibility {
  const config = TAB_VISIBILITY.find((c) => c.tab === tab);
  if (!config) return "visible";
  if (userTierRank >= config.unlockTier) return "visible";
  if (userTierRank >= config.minTier) return "locked";
  return "hidden";
}

export function buildVisibleTabs(
  userTierRank: number,
  badges?: Partial<Record<TabId, number>>,
) {
  return TAB_LIST
    .filter((t) => {
      const vis = resolveTabVisibility(userTierRank, t.id);
      return vis === "visible" || vis === "locked";
    })
    .map((t) => {
      const vis = resolveTabVisibility(userTierRank, t.id);
      const config = TAB_VISIBILITY.find((c) => c.tab === t.id);
      return {
        ...t,
        locked: vis === "locked",
        lockedLabel: config?.lockedLabel ?? "",
        badge: badges?.[t.id],
      };
    });
}