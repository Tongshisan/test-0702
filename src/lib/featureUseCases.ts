// ── Feature Use Cases — "I want to..." framing ──────────────────────────────
// Groups features by user intent rather than product category.
// Used by the Features Hub use-case view and Start Here paths.

export interface UseCasePath {
  id: string;
  intent: string;          // "I want to..."
  label: string;           // Short label for chips
  description: string;
  icon: string;
  color: string;
  /** Ordered list of feature IDs — the suggested sequence */
  featureIds: string[];
  /** Estimated time to complete the path */
  estimatedTime?: string;
  /** Who this path is for */
  audience?: string;
}

export const USE_CASE_PATHS: UseCasePath[] = [
  {
    id: "size-my-system",
    intent: "Size my system correctly",
    label: "Size my system",
    description: "Figure out exactly what battery, panels, MPPT and inverter you need — before you spend a cent.",
    icon: "ri-calculator-line",
    color: "#f97316",
    estimatedTime: "20–30 min",
    audience: "New members",
    featureIds: ["loads", "battery-bank", "component-wizard", "mppt-sizer", "inverter-sizer", "cable-checker"],
  },
  {
    id: "plan-a-trip",
    intent: "Plan a trip",
    label: "Plan a trip",
    description: "Know your power will last, find the best campsites, and have a full itinerary ready before you leave.",
    icon: "ri-route-line",
    color: "#e8a020",
    estimatedTime: "15–25 min",
    audience: "Travellers",
    featureIds: ["trip-mode", "trip-planner", "campsites", "campsite-map", "offline-packs"],
  },
  {
    id: "fix-something-broken",
    intent: "Fix something that's broken",
    label: "Fix a problem",
    description: "Diagnose faults, look up error codes, and get step-by-step help from the community.",
    icon: "ri-tools-line",
    color: "#ef4444",
    estimatedTime: "5–15 min",
    audience: "All members",
    featureIds: ["troubleshooting", "fault-codes", "support-hub", "community"],
  },
  {
    id: "learn-the-basics",
    intent: "Learn how this all works",
    label: "Learn the basics",
    description: "Go from zero to confident — understand 12V/24V systems, wiring, and how everything connects.",
    icon: "ri-seedling-line",
    color: "#1a5c3a",
    estimatedTime: "1–2 hours",
    audience: "Complete beginners",
    featureIds: ["electrical-basics", "glossary", "buyers-guide", "faq", "learn-hub"],
  },
  {
    id: "track-my-build",
    intent: "Track my rig progress",
    label: "Track my rig",
    description: "Log every purchase, task and milestone so your rig build stays on track and nothing gets forgotten.",
    icon: "ri-kanban-view-2",
    color: "#a78bfa",
    estimatedTime: "Ongoing",
    audience: "Active members",
    featureIds: ["build-journal", "project-hub", "rig-hub", "upgrade-planner"],
  },
  {
    id: "connect-with-community",
    intent: "Connect with other members",
    label: "Find community",
    description: "Get inspired by real builds, ask questions, find local builders and buy/sell gear.",
    icon: "ri-group-line",
    color: "#e8a020",
    estimatedTime: "Anytime",
    audience: "Everyone",
    featureIds: ["community-hub", "community", "community-rigs", "nearby-builders", "marketplace"],
  },
  {
    id: "monitor-live",
    intent: "Monitor my system live",
    label: "Monitor live",
    description: "Connect your monitoring device and watch your battery, solar and loads in real time.",
    icon: "ri-pulse-line",
    color: "#22c55e",
    estimatedTime: "10 min setup",
    audience: "Travellers",
    featureIds: ["monitoring-connect", "live-dashboard", "usage-tracker"],
  },
  {
    id: "buy-sell-gear",
    intent: "Buy or sell second-hand gear",
    label: "Buy or sell gear",
    description: "Find quality second-hand gear from verified members, or list your own gear for sale.",
    icon: "ri-store-2-line",
    color: "#a78bfa",
    estimatedTime: "Anytime",
    audience: "All members",
    featureIds: ["marketplace", "compare", "price-tracker", "buyers-guide"],
  },
];

export function getUseCaseById(id: string): UseCasePath | undefined {
  return USE_CASE_PATHS.find((p) => p.id === id);
}
