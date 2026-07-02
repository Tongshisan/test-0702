/**
 * bucketRegistry.ts — Maps every platform route to its 4-bucket taxonomy.
 * Source of truth for nav, breadcrumbs, empty states, and analytics.
 */

export type BucketId = "myRig" | "projects" | "onTheRoad" | "community" | "learn" | "support" | "offload";

export interface BucketFeature {
  label: string;
  route: string;
  icon: string;
  description: string;
  isPopular?: boolean;
  isNew?: boolean;
  category: string;
}

export interface BucketDefinition {
  id: BucketId;
  title: string;
  shortTitle: string;
  icon: string;
  accentColor: string;
  description: string;
  features: BucketFeature[];
}

export const BUCKETS: Record<BucketId, BucketDefinition> = {
  myRig: {
    id: "myRig",
    title: "My Rig",
    shortTitle: "My Rig",
    icon: "ri-tools-line",
    accentColor: "var(--color-build)",
    description: "Your system, your config, your documentation — from planning to live monitoring.",
    features: [
      { label: "Start Your Build", route: "/new-rig", icon: "ri-hammer-line", description: "60-second express wizard", isPopular: true, category: "Plan" },
      { label: "Load Calculator", route: "/rigs", icon: "ri-plug-2-line", description: "Size your daily energy needs", isPopular: true, category: "Plan" },
      { label: "Cable Checker", route: "/cable-checker", icon: "ri-git-branch-line", description: "Get cable size & fuse rating", category: "Wire" },
      { label: "Solar Panel Checker", route: "/panel-checker", icon: "ri-checkbox-circle-line", description: "Check panel compatibility", category: "Wire" },
      { label: "MPPT Sizer", route: "/mppt-sizer", icon: "ri-cpu-line", description: "Size your charge controller", category: "Plan" },
      { label: "Inverter Sizer", route: "/inverter-sizer", icon: "ri-plug-2-line", description: "Size from AC loads", category: "Plan" },
      { label: "DC-DC Sizer", route: "/dcdc-sizer", icon: "ri-battery-charge-line", description: "Alternator to house battery", category: "Plan" },
      { label: "Battery Bank", route: "/battery-bank", icon: "ri-stack-line", description: "Wiring & capacity config", category: "Wire" },
      { label: "Solar Wiring", route: "/solar-wiring", icon: "ri-flow-chart", description: "Series vs parallel + MPPT", category: "Wire" },
      { label: "Wire Guide", route: "/installation", icon: "ri-git-branch-line", description: "Step-by-step wiring checklist", isNew: true, category: "Wire" },
      { label: "Rules Registry", route: "/rules", icon: "ri-shield-check-line", description: "Expert-validated standards", isNew: true, category: "Reference" },
      { label: "Build Journal", route: "/build-journal", icon: "ri-book-open-line", description: "Log photos & milestones", category: "Build" },
      { label: "Upgrade Planner", route: "/upgrade-planner", icon: "ri-arrow-up-circle-line", description: "Plan system upgrades", category: "Build" },
      { label: "Impact Calculator", route: "/impact-calculator", icon: "ri-flashlight-line", description: "See effect of changes", category: "Build" },
      { label: "Health Check", route: "/diagnose", icon: "ri-heart-pulse-line", description: "Diagnose system issues", category: "Manage" },
      { label: "Component Match", route: "/rigs", icon: "ri-cpu-line", description: "Match battery, panels, MPPT", category: "Plan" },
      { label: "Voltage Upgrade", route: "/voltage-upgrade", icon: "ri-arrow-up-circle-line", description: "12V to 24V planning", category: "Build" },
      { label: "Lithium Upgrade", route: "/lithium-upgrade", icon: "ri-battery-2-charge-line", description: "AGM to LiFePO4", category: "Build" },
      { label: "Monitoring Setup", route: "/monitoring-selector", icon: "ri-bar-chart-2-line", description: "Find the right monitor", category: "Manage" },
      { label: "Build Compare", route: "/rig-compare", icon: "ri-bar-chart-horizontal-line", description: "Compare up to 3 builds", category: "Manage" },
      { label: "Panel Positioner", route: "/panel-positioner", icon: "ri-sun-line", description: "Optimal tilt & direction", category: "Plan" },
      { label: "Inverter Load Plan", route: "/inverter-load-plan", icon: "ri-calculator-line", description: "Plan AC loads", category: "Plan" },
      { label: "Usage Tracker", route: "/usage-tracker", icon: "ri-bar-chart-line", description: "Track actual vs predicted", category: "Manage" },
      { label: "My Rigs", route: "/rigs", icon: "ri-dashboard-line", description: "Manage all your rigs", category: "Manage" },
      { label: "Public Rig View", route: "/public-rig/demo", icon: "ri-share-line", description: "Shareable rig identity", category: "Manage" },
    ],
  },
  projects: {
    id: "projects",
    title: "Rig Build",
    shortTitle: "Rig Build",
    icon: "ri-hammer-line",
    accentColor: "var(--color-build)",
    description: "Plan, wire, build, and document your off-grid project — guides, calculators, journals.",
    features: [
      { label: "Build Dashboard", route: "/build-hub", icon: "ri-hammer-line", description: "Step-by-step installation with safety checks", isPopular: true, category: "Plan" },
      { label: "Wire Guide", route: "/installation", icon: "ri-git-branch-line", description: "Interactive wiring checklist & cable calculator", isNew: true, category: "Wire" },
      { label: "Rules Registry", route: "/rules", icon: "ri-shield-check-line", description: "Expert-validated electrical standards", isNew: true, category: "Reference" },
      { label: "Build Journal", route: "/build-journal", icon: "ri-book-open-line", description: "Log photos, notes and milestones", category: "Build" },
      { label: "Project Hub", route: "/project-hub", icon: "ri-kanban-view-2", description: "Tasks, decisions & rig progress", category: "Build" },
      { label: "Components", route: "/components", icon: "ri-cpu-line", description: "Get sizing recommendations for your rig", category: "Plan" },
      { label: "Cable & Fuse Checker", route: "/cable-checker", icon: "ri-git-branch-line", description: "Regulation-aware cable sizing", category: "Wire" },
      { label: "Upgrade Planner", route: "/upgrade-planner", icon: "ri-arrow-up-circle-line", description: "Multi-stage upgrade roadmap", category: "Build" },
    ],
  },
  onTheRoad: {
    id: "onTheRoad",
    title: "On the Road",
    shortTitle: "Travel",
    icon: "ri-road-map-line",
    accentColor: "var(--color-travel)",
    description: "Using your rig in the real world — trips, campsites, live monitoring, and convoys.",
    features: [
      { label: "Trip Planner", route: "/trip-planner", icon: "ri-map-2-line", description: "Multi-stop route planning", isPopular: true, category: "Trips" },
      { label: "Trip Mode", route: "/trip-mode", icon: "ri-road-map-line", description: "Will my system cope?", isPopular: true, category: "Trips" },
      { label: "Campsite Finder", route: "/campsites", icon: "ri-tent-line", description: "Solar-scored campsites", category: "Navigate" },
      { label: "Trip Cost", route: "/trip-cost", icon: "ri-gas-station-line", description: "Estimate fuel & fees", category: "Trips" },
      { label: "Solar Forecast", route: "/solar-forecast", icon: "ri-sun-cloudy-line", description: "Location-based yield", category: "Live" },
      { label: "Live Dashboard", route: "/live-dashboard", icon: "ri-dashboard-3-line", description: "Real-time monitoring", category: "Live" },
      { label: "Nearby Members", route: "/nearby-members", icon: "ri-map-pin-user-line", description: "Find local builders", category: "Social" },
      { label: "Travel Hub", route: "/travel-hub", icon: "ri-route-line", description: "Adventures & pins", category: "Social" },
      { label: "Adventure Pins", route: "/travel-hub", icon: "ri-map-pin-add-line", description: "Photo & location journal", category: "Social" },
      { label: "Trip Templates", route: "/trip-cost", icon: "ri-file-copy-line", description: "Reusable configurations", category: "Trips" },
      { label: "Offline Packs", route: "/offline-packs", icon: "ri-download-cloud-line", description: "Download for offline use", category: "Live" },
      { label: "RV Safe Routes", route: "/rv-safe-routing", icon: "ri-gas-station-line", description: "Route safety checks", category: "Navigate" },
    ],
  },
  community: {
    id: "community",
    title: "Community",
    shortTitle: "Community",
    icon: "ri-group-line",
    accentColor: "var(--color-community)",
    description: "The campfire — other builders, shared knowledge, marketplace, and events.",
    features: [
      { label: "Community Hub", route: "/community-hub", icon: "ri-group-line", description: "Feed, Q&A, builds, leaderboard", isPopular: true, category: "Social" },
      { label: "Q&A Forum", route: "/community", icon: "ri-question-answer-line", description: "Ask questions, get answers", category: "Social" },
      { label: "Community Builds", route: "/community-rigs", icon: "ri-community-line", description: "Browse real rigs as templates", category: "Social" },
      { label: "Marketplace", route: "/marketplace", icon: "ri-shopping-bag-line", description: "Buy, sell & trade gear", category: "Trade" },
      { label: "Installer Finder", route: "/installer-hub", icon: "ri-map-pin-user-line", description: "Verified professionals", category: "Support" },
      { label: "Price Tracker", route: "/price-tracker", icon: "ri-price-tag-3-line", description: "Community-driven prices", category: "Trade" },
      { label: "Events", route: "/events", icon: "ri-calendar-event-line", description: "Builder meetups", category: "Events" },
      { label: "Platform Forum", route: "/platform-forum", icon: "ri-discuss-line", description: "Feature discussions", category: "Social" },
      { label: "Challenges", route: "/challenges", icon: "ri-trophy-line", description: "Builder competitions", category: "Events" },
      { label: "Contribute", route: "/contribute", icon: "ri-heart-3-line", description: "Help the community grow", category: "Support" },
      { label: "Support Hub", route: "/support-hub", icon: "ri-customer-service-2-line", description: "Help & diagnostics", category: "Support" },
      { label: "Nearby Builders", route: "/nearby-members", icon: "ri-map-pin-user-line", description: "Connect locally", category: "Social" },
      { label: "Social Discovery", route: "/social-discovery", icon: "ri-user-search-line", description: "Find like-minded builders", category: "Social" },
      { label: "Community Digest", route: "/community-digest", icon: "ri-newspaper-line", description: "Weekly roundup", category: "Social" },
    ],
  },
  learn: {
    id: "learn",
    title: "Learn",
    shortTitle: "Learn",
    icon: "ri-book-open-line",
    accentColor: "var(--color-learn)",
    description: "The handbook — education, troubleshooting, reference, and skill assessment.",
    features: [
      { label: "Electrical 101", route: "/electrical-basics", icon: "ri-seedling-line", description: "Beginner-friendly 17-section course", isPopular: true, category: "Basics" },
      { label: "Deep Dive", route: "/electrical-deep-dive", icon: "ri-microscope-line", description: "Technical reference", category: "Reference" },
      { label: "How-To Guides", route: "/guides", icon: "ri-hammer-line", description: "Step-by-step builds", category: "Basics" },
      { label: "Troubleshooting", route: "/troubleshooting", icon: "ri-tools-line", description: "Common problems & fixes", category: "Fix" },
      { label: "Buyer's Guide", route: "/buyers-guide", icon: "ri-price-tag-3-line", description: "Curated recommendations", category: "Basics" },
      { label: "Glossary", route: "/glossary", icon: "ri-file-list-3-line", description: "150+ terms defined", category: "Reference" },
      { label: "Regulations", route: "/regulations", icon: "ri-shield-check-line", description: "Region-specific standards", category: "Reference" },
      { label: "Fault Codes", route: "/fault-codes", icon: "ri-error-warning-line", description: "Diagnose error codes fast", category: "Fix" },
      { label: "FAQ", route: "/faq", icon: "ri-question-answer-line", description: "72+ questions answered", category: "Fix" },
      { label: "Skill Assessment", route: "/learn-hub", icon: "ri-award-line", description: "Adaptive quiz & path", category: "Platform" },
      { label: "Video Content", route: "/learn-hub", icon: "ri-video-line", description: "Will Prowse + experts", category: "Basics" },
      { label: "Site Guide", route: "/site-guide", icon: "ri-book-2-line", description: "Platform walkthrough", category: "Reference" },
      { label: "Site Guide", route: "/site-guide", icon: "ri-compass-3-line", description: "Platform walkthrough", category: "Platform" },
      { label: "Changelog", route: "/changelog", icon: "ri-time-line", description: "What's new & coming", category: "Platform" },
    ],
  },
  support: {
    id: "support",
    title: "Support",
    shortTitle: "Support",
    icon: "ri-customer-service-2-line",
    accentColor: "var(--color-success)",
    description: "Get help — troubleshooting, diagnostics, fault codes, glossary, and support hub.",
    features: [
      { label: "Support Hub", route: "/support-hub", icon: "ri-customer-service-2-line", description: "Help centre & diagnostics", isPopular: true, category: "Help" },
      { label: "Troubleshooting", route: "/troubleshooting", icon: "ri-tools-line", description: "Common problems & fixes", isPopular: true, category: "Fix" },
      { label: "FAQ", route: "/faq", icon: "ri-question-answer-line", description: "72+ questions answered", category: "Help" },
      { label: "Diagnose", route: "/diagnose", icon: "ri-heart-pulse-line", description: "Diagnose system issues", category: "Fix" },
      { label: "Fault Codes", route: "/fault-codes", icon: "ri-error-warning-line", description: "Diagnose error codes fast", category: "Fix" },
      { label: "Glossary", route: "/glossary", icon: "ri-file-list-3-line", description: "150+ terms defined", category: "Reference" },
    ],
  },
  offload: {
    id: "offload",
    title: "Offload",
    shortTitle: "Offload",
    icon: "ri-brain-line",
    accentColor: "var(--color-learn)",
    description: "Get it out of your head — capture, process, and organise tasks across focus levels.",
    features: [
      { label: "Inbox", route: "/offload", icon: "ri-inbox-line", description: "Process captured items", category: "Capture" },
    ],
  },
};

/** Route → bucket lookup for breadcrumbs and analytics */
export const ROUTE_TO_BUCKET: Record<string, BucketId> = (() => {
  const map: Record<string, BucketId> = {};
  for (const bucket of Object.values(BUCKETS)) {
    for (const feature of bucket.features) {
      map[feature.route] = bucket.id;
      // Also map sub-routes commonly used
      if (feature.route === "/rigs") {
        map["/builds"] = "myRig";
        map["/build-guide"] = "myRig";
        map["/installation"] = "myRig";
        map["/build-journal"] = "myRig";
        map["/upgrade-planner"] = "myRig";
        map["/usage-tracker"] = "myRig";
        map["/impact-calculator"] = "myRig";
        map["/rig-compare"] = "myRig";
        map["/build-compare"] = "myRig";
        map["/saved-quotes"] = "myRig";
        map["/project-hub"] = "myRig";
      }
      if (feature.route === "/trip-planner") {
        map["/trip-mode"] = "onTheRoad";
        map["/trip-cost"] = "onTheRoad";
        map["/campsites"] = "onTheRoad";
        map["/travel-hub"] = "onTheRoad";
        map["/offline-packs"] = "onTheRoad";
        map["/rv-safe-routing"] = "onTheRoad";
        map["/solar-forecast"] = "onTheRoad";
        map["/live-monitoring"] = "onTheRoad";
        map["/live-dashboard"] = "onTheRoad";
        map["/nearby-members"] = "onTheRoad";
        map["/terrain-power"] = "onTheRoad";
      }
      if (feature.route === "/community-hub") {
        map["/community"] = "community";
        map["/community-rigs"] = "community";
        map["/marketplace"] = "community";
        map["/installer-hub"] = "community";
        map["/price-tracker"] = "community";
        map["/events"] = "community";
        map["/platform-forum"] = "community";
        map["/challenges"] = "community";
        map["/contribute"] = "community";
        map["/support-hub"] = "community";
        map["/social-discovery"] = "community";
        map["/community-digest"] = "community";
        map["/nearby-members"] = "community";
        map["/create-event"] = "community";
        map["/event-check-in"] = "community";
      }
      if (feature.route === "/electrical-basics") {
        map["/electrical-deep-dive"] = "learn";
        map["/guides"] = "learn";
        map["/troubleshooting"] = "learn";
        map["/faq"] = "learn";
        map["/buyers-guide"] = "learn";
        map["/glossary"] = "learn";
        map["/regulations"] = "learn";
        map["/fault-codes"] = "learn";
        map["/learn-hub"] = "learn";
        map["/site-guide"] = "learn";
        map["/changelog"] = "learn";
      }
      if (feature.route === "/build-hub") {
        map["/installation"] = "projects";
        map["/rules"] = "projects";
        map["/build-journal"] = "projects";
        map["/project-hub"] = "projects";
        map["/components"] = "projects";
        map["/cable-checker"] = "projects";
        map["/upgrade-planner"] = "projects";
      }
      if (feature.route === "/support-hub") {
        map["/troubleshooting"] = "support";
        map["/faq"] = "support";
        map["/diagnose"] = "support";
        map["/fault-codes"] = "support";
        map["/glossary"] = "support";
        map["/support"] = "support";
      }
    }
  }
  map["/my-rig"] = "myRig";
  map["/on-the-road"] = "onTheRoad";
  map["/bucket/myRig"] = "myRig";
  map["/bucket/onTheRoad"] = "onTheRoad";
  map["/bucket/community"] = "community";
  map["/bucket/learn"] = "learn";
  map["/offload"] = "offload";
  map["/build-hub"] = "myRig";
  return map;
})();

/** Get bucket for a given route */
export function getBucketForRoute(route: string): BucketId | null {
  return ROUTE_TO_BUCKET[route] ?? null;
}

/** Get bucket definition by ID */
export function getBucket(id: BucketId): BucketDefinition {
  return BUCKETS[id];
}

/** All buckets as array */
export function getAllBuckets(): BucketDefinition[] {
  return Object.values(BUCKETS);
}

/** Featured (popular + new) items for a bucket */
export function getFeaturedFeatures(bucketId: BucketId, count = 3): BucketFeature[] {
  const bucket = BUCKETS[bucketId];
  const featured = bucket.features.filter((f) => f.isPopular || f.isNew);
  return featured.slice(0, count);
}

/** Count of features per bucket */
export function getFeatureCount(bucketId: BucketId): number {
  return BUCKETS[bucketId].features.length;
}

/** Unique categories for a bucket */
export function getBucketCategories(bucketId: BucketId): string[] {
  const bucket = BUCKETS[bucketId];
  return Array.from(new Set(bucket.features.map((f) => f.category)));
}

/** Features filtered by category */
export function getFeaturesByCategory(bucketId: BucketId, category: string): BucketFeature[] {
  const bucket = BUCKETS[bucketId];
  return bucket.features.filter((f) => f.category === category);
}