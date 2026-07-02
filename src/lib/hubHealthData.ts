/**
 * Hub Health Scorecard — scoring configuration and data
 *
 * Scoring dimensions (0-100 each):
 *   1. Feature Coverage    — % of planned features shipped
 *   2. Data Integration    — real Supabase tables vs mocks, edge functions wired
 *   3. UX Polish           — animations, empty states, error boundaries, responsive
 *   4. Mobile Readiness    — PWA, touch targets, breakpoints, offline support
 *   5. User Engagement     — visits, completions, return rate (mock → real)
 *   6. Documentation       — inline help, tooltips, learn links, onboarding
 *
 * Overall hub score = weighted average of dimensions.
 * Platform health = average of all hub scores.
 */

export interface HubDimension {
  name: string;
  score: number; // 0-100
  weight: number;
  trend: "up" | "down" | "stable";
  delta: number; // change since last assessment
  details: string[];
}

export interface HubHealth {
  id: string;
  name: string;
  route: string;
  icon: string;
  color: string;
  description: string;
  overallScore: number;
  previousScore: number;
  dimensions: HubDimension[];
  featuresShipped: number;
  featuresPlanned: number;
  lastUpdated: string;
  priority: "critical" | "high" | "medium" | "low";
  recommendation: string;
  quickWins: string[];
  blockers: string[];
  usageMock: {
    dailyVisits: number;
    weeklyActive: number;
    completionRate: number; // %
    returnRate: number; // %
    avgSessionMin: number;
  };
}

const WEIGHTS = {
  featureCoverage: 0.25,
  dataIntegration: 0.20,
  uxPolish: 0.20,
  mobileReadiness: 0.15,
  userEngagement: 0.10,
  documentation: 0.10,
};

function calcOverall(dims: HubDimension[]): number {
  const total = dims.reduce((s, d) => s + d.score * d.weight, 0);
  const totalWeight = dims.reduce((s, d) => s + d.weight, 0);
  return Math.round(total / totalWeight);
}

function dim(
  name: string,
  score: number,
  weight: number,
  trend: "up" | "down" | "stable",
  delta: number,
  details: string[]
): HubDimension {
  return { name, score, weight, trend, delta, details };
}

export const HUBS: HubHealth[] = [
  {
    id: "dashboard",
    name: "Home",
    route: "/",
    icon: "ri-dashboard-3-line",
    color: "#1a5c3a",
    description: "Stage-aware build command centre with SOC tracking, health scores, and daily briefings.",
    previousScore: 78,
    dimensions: [
      dim("Feature Coverage", 85, WEIGHTS.featureCoverage, "up", 4, [
        "Stage routing (first_visit → power_user)",
        "SOC check-in with GoodMorningModal",
        "Build progress tracking",
        "Health score with grade",
        "Live monitoring badge",
        "Missing: predictive alerts panel",
      ]),
      dim("Data Integration", 80, WEIGHTS.dataIntegration, "up", 5, [
        "Supabase: saved_systems, location_profiles, load_profiles",
        "SOC history table",
        "Live monitoring readings",
        "Pending upgrades",
        "Missing: real-time sync for multi-device",
      ]),
      dim("UX Polish", 82, WEIGHTS.uxPolish, "up", 3, [
        "Smooth tab transitions",
        "Build sidebar with progress bars",
        "Celebration confetti on milestones",
        "Retention nudges",
        "Missing: skeleton loaders for all tabs",
      ]),
      dim("Mobile Readiness", 65, WEIGHTS.mobileReadiness, "stable", 0, [
        "Responsive sidebar collapse",
        "Touch-friendly tab nav",
        "Missing: PWA offline dashboard",
        "Missing: swipe between tabs",
      ]),
      dim("User Engagement", 70, WEIGHTS.userEngagement, "up", 6, [
        "Daily check-in prompt",
        "Achievement system",
        "Missing: push notifications for SOC alerts",
        "Missing: weekly digest email",
      ]),
      dim("Documentation", 60, WEIGHTS.documentation, "up", 8, [
        "Inline help on health score",
        "Tooltips on build progress",
        "Missing: guided tour for new users",
        "Missing: contextual Watt suggestions",
      ]),
    ],
    featuresShipped: 18,
    featuresPlanned: 24,
    lastUpdated: "2026-04-26",
    priority: "high",
    recommendation: "Add predictive alerts panel and guided tour. Mobile swipe gestures would boost engagement significantly.",
    quickWins: ["Add skeleton loaders for TodayView", "Enable push notifications for SOC < 30%", "Add swipe tab navigation"],
    blockers: ["Real-time multi-device sync needs WebSocket infra"],
    usageMock: { dailyVisits: 340, weeklyActive: 890, completionRate: 72, returnRate: 68, avgSessionMin: 4.2 },
  },
  {
    id: "tool-hub",
    name: "Tool Hub",
    route: "/rigs",
    icon: "ri-tools-line",
    color: "#c17817",
    description: "Centralised calculator launcher with 10+ sizing and checking tools.",
    previousScore: 72,
    dimensions: [
      dim("Feature Coverage", 88, WEIGHTS.featureCoverage, "up", 6, [
        "10 calculators: battery, MPPT, inverter, cable, DC-DC, panel, loads, voltage, lithium, solar wiring",
        "Tool history with comparison (battery bank)",
        "Smart defaults per location",
        "Missing: unified results export",
        "Missing: tool chaining (output → next tool input)",
      ]),
      dim("Data Integration", 75, WEIGHTS.dataIntegration, "up", 7, [
        "Saved wire calcs, MPPT configs, battery configs",
        "Component prices from Supabase",
        "Missing: auto-save all tool results to system",
        "Missing: share tool results as link",
      ]),
      dim("UX Polish", 78, WEIGHTS.uxPolish, "up", 4, [
        "Consistent calculator layout",
        "Input validation with visual feedback",
        "Missing: animated result reveals",
        "Missing: calculator comparison mode",
      ]),
      dim("Mobile Readiness", 70, WEIGHTS.mobileReadiness, "up", 5, [
        "Responsive grid layout",
        "Touch-friendly number inputs",
        "Missing: offline calculator cache",
        "Missing: quick-action widgets",
      ]),
      dim("User Engagement", 65, WEIGHTS.userEngagement, "stable", 1, [
        "Recent tools strip",
        "Tool prefill from build context",
        "Missing: tool usage streaks",
        "Missing: calculator leaderboards",
      ]),
      dim("Documentation", 55, WEIGHTS.documentation, "up", 5, [
        "Inline formula explanations",
        "Missing: video tutorials per tool",
        "Missing: 'Why this result?' explainer",
        "Missing: common mistake warnings",
      ]),
    ],
    featuresShipped: 22,
    featuresPlanned: 30,
    lastUpdated: "2026-04-26",
    priority: "high",
    recommendation: "Wire tool history into all remaining calculators. Tool chaining (battery → MPPT → inverter) would be a game-changer for user flow.",
    quickWins: ["Wire useToolHistory into MPPT, Inverter, Cable, DC-DC, Panel", "Add 'Send to next tool' button on results", "Add calculator usage streaks"],
    blockers: ["Unified results export needs PDF generation infra"],
    usageMock: { dailyVisits: 280, weeklyActive: 650, completionRate: 58, returnRate: 45, avgSessionMin: 6.5 },
  },
  {
    id: "community-hub",
    name: "Community Hub",
    route: "/community-hub",
    icon: "ri-group-line",
    color: "#0f4c2a",
    description: "Q&A, feed, events, builder matching, and community intelligence.",
    previousScore: 68,
    dimensions: [
      dim("Feature Coverage", 75, WEIGHTS.featureCoverage, "up", 5, [
        "Q&A with voting and answers",
        "Community feed with posts/comments",
        "Events calendar with RSVPs",
        "Builder matching",
        "Missing: community challenges",
        "Missing: reputation marketplace",
      ]),
      dim("Data Integration", 70, WEIGHTS.dataIntegration, "up", 4, [
        "community_questions, community_posts, community_events",
        "Real-time chat via chat_messages",
        "Missing: activity aggregation for feed algorithm",
        "Missing: notification batching",
      ]),
      dim("UX Polish", 72, WEIGHTS.uxPolish, "up", 3, [
        "Clean card-based layout",
        "Reaction bars",
        "Missing: infinite scroll on feed",
        "Missing: post draft autosave",
      ]),
      dim("Mobile Readiness", 60, WEIGHTS.mobileReadiness, "stable", 0, [
        "Responsive feed layout",
        "Missing: native-feel pull-to-refresh",
        "Missing: image upload from camera roll",
      ]),
      dim("User Engagement", 55, WEIGHTS.userEngagement, "up", 7, [
        "Daily digest card",
        "Community ambient intel",
        "Missing: push for replies",
        "Missing: @mentions notifications",
      ]),
      dim("Documentation", 50, WEIGHTS.documentation, "stable", 0, [
        "Community rules modal",
        "Missing: new user community onboarding",
        "Missing: moderation guide for users",
      ]),
    ],
    featuresShipped: 16,
    featuresPlanned: 26,
    lastUpdated: "2026-04-26",
    priority: "medium",
    recommendation: "Push notifications for replies and @mentions would drive engagement. Community challenges could create viral loops.",
    quickWins: ["Add @mentions with notifications", "Enable push for reply alerts", "Add pull-to-refresh on feed"],
    blockers: ["Notification batching needs queue architecture"],
    usageMock: { dailyVisits: 190, weeklyActive: 420, completionRate: 35, returnRate: 38, avgSessionMin: 3.8 },
  },
  {
    id: "learn-hub",
    name: "Learn Hub",
    route: "/learn-hub",
    icon: "ri-book-open-line",
    color: "#2563eb",
    description: "Structured learning paths, deep dives, quizzes, and skill assessments.",
    previousScore: 70,
    dimensions: [
      dim("Feature Coverage", 80, WEIGHTS.featureCoverage, "up", 5, [
        "Learning paths with progress tracking",
        "Deep dive articles",
        "Quiz panels with scoring",
        "Skill assessment with AI",
        "Missing: video course integration",
        "Missing: certification badges",
      ]),
      dim("Data Integration", 65, WEIGHTS.dataIntegration, "up", 3, [
        "learn_notes, user_skill_profiles",
        "AI usage log for quiz attempts",
        "Missing: progress sync across devices",
        "Missing: content recommendation engine",
      ]),
      dim("UX Polish", 75, WEIGHTS.uxPolish, "up", 4, [
        "Progress rings and streak widgets",
        "Inline glossary panel",
        "Missing: audio narration for articles",
        "Missing: dark mode for reading",
      ]),
      dim("Mobile Readiness", 68, WEIGHTS.mobileReadiness, "up", 3, [
        "Responsive article layout",
        "Missing: offline article pack",
        "Missing: reading time estimates",
      ]),
      dim("User Engagement", 60, WEIGHTS.userEngagement, "up", 5, [
        "Streak tracking",
        "Continue reading widget",
        "Missing: study reminders",
        "Missing: peer study groups",
      ]),
      dim("Documentation", 70, WEIGHTS.documentation, "up", 6, [
        "Inline help on learning paths",
        "Glossary terms linked",
        "Missing: learning path advisor chat",
        "Missing: 'Ask about this section' button",
      ]),
    ],
    featuresShipped: 15,
    featuresPlanned: 22,
    lastUpdated: "2026-04-26",
    priority: "medium",
    recommendation: "Video course integration and certification badges would differentiate from free content. Study reminders would boost retention.",
    quickWins: ["Add reading time estimates to articles", "Add 'Ask Watt about this' per section", "Enable study reminder push notifications"],
    blockers: ["Video hosting needs CDN + streaming infra"],
    usageMock: { dailyVisits: 150, weeklyActive: 380, completionRate: 42, returnRate: 52, avgSessionMin: 7.1 },
  },
  {
    id: "travel-hub",
    name: "Travel Hub",
    route: "/travel-hub",
    icon: "ri-map-pin-line",
    color: "#e8a020",
    description: "Trip planning, campsite discovery, route optimisation, and weather-aware power budgeting.",
    previousScore: 65,
    dimensions: [
      dim("Feature Coverage", 72, WEIGHTS.featureCoverage, "up", 4, [
        "Trip planner with stops",
        "Campsite map with solar data",
        "Weather-aware power budget",
        "Trip mode with SOC projection",
        "Missing: AI trip builder (exists as edge function, needs UI)",
        "Missing: community campsite intel",
      ]),
      dim("Data Integration", 68, WEIGHTS.dataIntegration, "up", 3, [
        "trips, trip_stops, campsites, trip_weather_cache",
        "Weather API integration",
        "Missing: real-time campsite availability",
        "Missing: crowd-sourced campsite updates",
      ]),
      dim("UX Polish", 70, WEIGHTS.uxPolish, "up", 2, [
        "Interactive route map",
        "Trip share modal",
        "Missing: drag-to-reorder stops",
        "Missing: trip timeline visualisation",
      ]),
      dim("Mobile Readiness", 62, WEIGHTS.mobileReadiness, "stable", 0, [
        "Responsive trip cards",
        "Missing: GPS-based nearby campsite alerts",
        "Missing: offline map tiles",
      ]),
      dim("User Engagement", 58, WEIGHTS.userEngagement, "up", 4, [
        "Trip templates",
        "Pre-trip checklist",
        "Missing: trip sharing to social",
        "Missing: trip photo journal auto-link",
      ]),
      dim("Documentation", 55, WEIGHTS.documentation, "stable", 0, [
        "Campsite submission guide",
        "Missing: trip planning tutorial",
        "Missing: power budget explanation",
      ]),
    ],
    featuresShipped: 14,
    featuresPlanned: 24,
    lastUpdated: "2026-04-26",
    priority: "medium",
    recommendation: "The AI trip builder edge function exists but needs UI wiring. GPS-based campsite alerts would be killer on mobile.",
    quickWins: ["Wire AI trip builder edge function into UI", "Add GPS nearby campsite alerts", "Add trip photo journal auto-link"],
    blockers: ["Offline map tiles need map tile server"],
    usageMock: { dailyVisits: 120, weeklyActive: 290, completionRate: 38, returnRate: 32, avgSessionMin: 5.3 },
  },
  {
    id: "rig-hub",
    name: "Rig Hub",
    route: "/rigs",
    icon: "ri-truck-line",
    color: "#7c3aed",
    description: "System management, component wizard, equipment editor, and build evolution tracking.",
    previousScore: 74,
    dimensions: [
      dim("Feature Coverage", 82, WEIGHTS.featureCoverage, "up", 5, [
        "Component wizard with 8 steps",
        "Equipment editor with inline changes",
        "System health score",
        "Build evolution timeline",
        "Missing: 3D visualisation",
        "Missing: wiring diagram export",
      ]),
      dim("Data Integration", 78, WEIGHTS.dataIntegration, "up", 4, [
        "saved_systems, system_devices, component_selections",
        "Product catalog integration",
        "Missing: real-time price updates",
        "Missing: stock availability check",
      ]),
      dim("UX Polish", 76, WEIGHTS.uxPolish, "up", 3, [
        "Wizard step bar with validation",
        "Equipment drawer with search",
        "Missing: component comparison table",
        "Missing: budget tracker with alerts",
      ]),
      dim("Mobile Readiness", 60, WEIGHTS.mobileReadiness, "stable", 0, [
        "Responsive wizard steps",
        "Missing: mobile-optimised component photos",
        "Missing: barcode scanner for components (built, needs integration)",
      ]),
      dim("User Engagement", 68, WEIGHTS.userEngagement, "up", 5, [
        "Build progress celebrations",
        "Shareable build card",
        "Missing: build collaboration (multi-user)",
        "Missing: build version history",
      ]),
      dim("Documentation", 62, WEIGHTS.documentation, "up", 4, [
        "Wizard help panel",
        "Component tooltips",
        "Missing: video walkthrough per step",
        "Missing: 'Common configurations' gallery",
      ]),
    ],
    featuresShipped: 20,
    featuresPlanned: 28,
    lastUpdated: "2026-04-26",
    priority: "high",
    recommendation: "Barcode scanner is built but not integrated. Wiring diagram export would be huge for installers. Real-time price updates need retailer API partnerships.",
    quickWins: ["Integrate BarcodeScanner into component wizard", "Add wiring diagram PDF export", "Add component comparison table"],
    blockers: ["Real-time price updates need retailer API partnerships"],
    usageMock: { dailyVisits: 260, weeklyActive: 720, completionRate: 65, returnRate: 58, avgSessionMin: 8.2 },
  },
  {
    id: "live-monitoring",
    name: "Live Monitoring",
    route: "/live-monitoring",
    icon: "ri-wifi-line",
    color: "#0891b2",
    description: "Real-time SOC, solar, battery widgets with anomaly detection and power flow diagrams.",
    previousScore: 55,
    dimensions: [
      dim("Feature Coverage", 60, WEIGHTS.featureCoverage, "up", 8, [
        "SOC gauge with color-coded arcs",
        "Power flow diagram",
        "4 metric cards",
        "Historical sparklines",
        "Anomaly detection",
        "Missing: predictive drain forecast",
        "Missing: solar yield prediction",
      ]),
      dim("Data Integration", 55, WEIGHTS.dataIntegration, "up", 6, [
        "monitoring_connections, monitoring_readings",
        "Victron VRM + Renogy ONE edge functions",
        "Missing: more inverter brands",
        "Missing: MQTT broker support",
      ]),
      dim("UX Polish", 58, WEIGHTS.uxPolish, "up", 5, [
        "Animated power flow arrows",
        "Clean metric cards",
        "Missing: fullscreen dashboard mode",
        "Missing: widget customisation",
      ]),
      dim("Mobile Readiness", 50, WEIGHTS.mobileReadiness, "up", 4, [
        "Responsive metric grid",
        "Missing: widget quick actions on mobile",
        "Missing: Apple Watch / Wear OS companion",
      ]),
      dim("User Engagement", 45, WEIGHTS.userEngagement, "up", 5, [
        "Anomaly alerts",
        "Missing: SOC threshold push notifications",
        "Missing: daily energy summary",
        "Missing: compare with similar builds",
      ]),
      dim("Documentation", 40, WEIGHTS.documentation, "up", 6, [
        "Setup guide for monitoring connection",
        "Missing: troubleshooting for connection failures",
        "Missing: data privacy explanation",
      ]),
    ],
    featuresShipped: 10,
    featuresPlanned: 20,
    lastUpdated: "2026-04-26",
    priority: "critical",
    recommendation: "This is the biggest gap. Predictive drain forecast exists as a component but needs deeper integration. Push notifications for SOC thresholds are essential. More inverter brand support expands TAM.",
    quickWins: ["Integrate BatteryDrainPrediction deeper into dashboard", "Add SOC threshold push notifications", "Add daily energy summary email"],
    blockers: ["MQTT broker support needs infrastructure investment", "Wear OS companion is a major project"],
    usageMock: { dailyVisits: 85, weeklyActive: 180, completionRate: 28, returnRate: 55, avgSessionMin: 3.2 },
  },
  {
    id: "admin-hub",
    name: "Admin Hub",
    route: "/admin",
    icon: "ri-shield-user-line",
    color: "#dc2626",
    description: "Platform management, content review, user management, and AI health monitoring.",
    previousScore: 82,
    dimensions: [
      dim("Feature Coverage", 88, WEIGHTS.featureCoverage, "up", 4, [
        "20+ admin tabs",
        "Pending counts with badges",
        "AI model health monitoring",
        "Content review pipeline",
        "Missing: automated moderation actions",
        "Missing: A/B test configuration",
      ]),
      dim("Data Integration", 85, WEIGHTS.dataIntegration, "up", 3, [
        "All Supabase tables accessible",
        "Edge function health checks",
        "Missing: automated data quality reports",
        "Missing: anomaly detection on admin metrics",
      ]),
      dim("UX Polish", 80, WEIGHTS.uxPolish, "up", 2, [
        "Clean sidebar navigation",
        "Workspace switcher",
        "Missing: keyboard shortcuts cheat sheet",
        "Missing: bulk action workflows",
      ]),
      dim("Mobile Readiness", 45, WEIGHTS.mobileReadiness, "stable", 0, [
        "Mobile nav strip",
        "Missing: admin actions on mobile",
        "Missing: approval workflows on mobile",
      ]),
      dim("User Engagement", 40, WEIGHTS.userEngagement, "stable", 0, [
        "N/A — internal tool",
        "Missing: admin productivity metrics",
        "Missing: time-to-resolution tracking",
      ]),
      dim("Documentation", 65, WEIGHTS.documentation, "up", 5, [
        "Role-based access documented",
        "Missing: admin onboarding guide",
        "Missing: runbook for common issues",
      ]),
    ],
    featuresShipped: 24,
    featuresPlanned: 30,
    lastUpdated: "2026-04-26",
    priority: "low",
    recommendation: "Admin hub is solid. Mobile admin actions would help on-call moderation. Automated moderation actions would reduce manual workload.",
    quickWins: ["Add keyboard shortcuts modal to admin", "Add time-to-resolution tracking", "Add bulk approve/reject for content review"],
    blockers: ["A/B test config needs experiment framework"],
    usageMock: { dailyVisits: 25, weeklyActive: 45, completionRate: 90, returnRate: 85, avgSessionMin: 12.5 },
  },
  {
    id: "support-hub",
    name: "Support Hub",
    route: "/support-hub",
    icon: "ri-customer-service-2-line",
    color: "#4f46e5",
    description: "Unified support search, Q&A, troubleshooting tree, and expert layer.",
    previousScore: 62,
    dimensions: [
      dim("Feature Coverage", 68, WEIGHTS.featureCoverage, "up", 4, [
        "Unified search across KB + community",
        "Interactive troubleshoot tree",
        "Expert layer panel",
        "Missing: live chat with support",
        "Missing: ticket escalation workflow",
      ]),
      dim("Data Integration", 60, WEIGHTS.dataIntegration, "up", 3, [
        "knowledge_base, support_questions, support_tickets",
        "Missing: sentiment analysis on tickets",
        "Missing: auto-categorisation of issues",
      ]),
      dim("UX Polish", 65, WEIGHTS.uxPolish, "up", 2, [
        "Clean search interface",
        "Missing: search result previews",
        "Missing: 'Was this helpful?' feedback",
      ]),
      dim("Mobile Readiness", 58, WEIGHTS.mobileReadiness, "stable", 0, [
        "Responsive search",
        "Missing: voice search",
        "Missing: quick-access support widget",
      ]),
      dim("User Engagement", 50, WEIGHTS.userEngagement, "up", 3, [
        "Missing: support satisfaction score",
        "Missing: deflection rate tracking",
        "Missing: community support incentives",
      ]),
      dim("Documentation", 55, WEIGHTS.documentation, "stable", 0, [
        "KB articles indexed",
        "Missing: support SLA display",
        "Missing: self-service resolution guide",
      ]),
    ],
    featuresShipped: 12,
    featuresPlanned: 20,
    lastUpdated: "2026-04-26",
    priority: "medium",
    recommendation: "Live chat integration and ticket escalation would complete the support loop. Sentiment analysis on tickets would help prioritise.",
    quickWins: ["Add 'Was this helpful?' to search results", "Add support satisfaction score", "Add deflection rate tracking"],
    blockers: ["Live chat needs third-party integration (Intercom/Drift)"],
    usageMock: { dailyVisits: 95, weeklyActive: 220, completionRate: 48, returnRate: 30, avgSessionMin: 3.5 },
  },
  {
    id: "project-hub",
    name: "Project Hub",
    route: "/project-hub",
    icon: "ri-folder-chart-line",
    color: "#059669",
    description: "Task management, build checklists, project timelines, and collaboration tools.",
    previousScore: 58,
    dimensions: [
      dim("Feature Coverage", 65, WEIGHTS.featureCoverage, "up", 7, [
        "Task lists with status",
        "Build checklist",
        "Project timeline",
        "Task dependencies (new)",
        "Rig-type templates (new)",
        "Missing: Gantt chart view",
        "Missing: team assignment",
      ]),
      dim("Data Integration", 55, WEIGHTS.dataIntegration, "up", 5, [
        "project_tasks table",
        "Missing: task sync with external tools (Trello/Asana)",
        "Missing: time tracking on tasks",
      ]),
      dim("UX Polish", 60, WEIGHTS.uxPolish, "up", 4, [
        "Clean task rows",
        "Progress bars",
        "Missing: drag-and-drop reorder",
        "Missing: task templates UI",
      ]),
      dim("Mobile Readiness", 55, WEIGHTS.mobileReadiness, "up", 3, [
        "Responsive task list",
        "Missing: mobile task creation flow",
        "Missing: offline task sync",
      ]),
      dim("User Engagement", 45, WEIGHTS.userEngagement, "up", 5, [
        "Missing: task completion celebrations",
        "Missing: project sharing",
        "Missing: build milestone notifications",
      ]),
      dim("Documentation", 50, WEIGHTS.documentation, "up", 4, [
        "Task template descriptions",
        "Missing: project planning guide",
        "Missing: dependency explanation",
      ]),
    ],
    featuresShipped: 11,
    featuresPlanned: 20,
    lastUpdated: "2026-04-26",
    priority: "medium",
    recommendation: "Task dependencies and rig-type templates just landed — great progress. Gantt view and team assignment would make this a serious project management tool.",
    quickWins: ["Add task completion celebrations", "Add project sharing link", "Add drag-and-drop task reorder"],
    blockers: ["External tool sync needs OAuth + API integrations"],
    usageMock: { dailyVisits: 70, weeklyActive: 160, completionRate: 40, returnRate: 35, avgSessionMin: 4.8 },
  },
];

// Compute overall scores
HUBS.forEach((hub) => {
  hub.overallScore = calcOverall(hub.dimensions);
});

// Sort by priority then score
export function getRankedHubs(): HubHealth[] {
  const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  return [...HUBS].sort((a, b) => {
    const pa = priorityOrder[a.priority];
    const pb = priorityOrder[b.priority];
    if (pa !== pb) return pa - pb;
    return b.overallScore - a.overallScore;
  });
}

export function getPlatformHealth(): {
  overall: number;
  previous: number;
  hubCount: number;
  criticalCount: number;
  highCount: number;
  avgFeatureCoverage: number;
  avgDataIntegration: number;
  avgUxPolish: number;
  avgMobileReadiness: number;
  totalFeaturesShipped: number;
  totalFeaturesPlanned: number;
  topGainers: HubHealth[];
  biggestGaps: HubHealth[];
} {
  const overall = Math.round(HUBS.reduce((s, h) => s + h.overallScore, 0) / HUBS.length);
  const previous = Math.round(HUBS.reduce((s, h) => s + h.previousScore, 0) / HUBS.length);
  const criticalCount = HUBS.filter((h) => h.priority === "critical").length;
  const highCount = HUBS.filter((h) => h.priority === "high").length;

  const avgFeatureCoverage = Math.round(
    HUBS.reduce((s, h) => s + (h.dimensions.find((d) => d.name === "Feature Coverage")?.score ?? 0), 0) / HUBS.length
  );
  const avgDataIntegration = Math.round(
    HUBS.reduce((s, h) => s + (h.dimensions.find((d) => d.name === "Data Integration")?.score ?? 0), 0) / HUBS.length
  );
  const avgUxPolish = Math.round(
    HUBS.reduce((s, h) => s + (h.dimensions.find((d) => d.name === "UX Polish")?.score ?? 0), 0) / HUBS.length
  );
  const avgMobileReadiness = Math.round(
    HUBS.reduce((s, h) => s + (h.dimensions.find((d) => d.name === "Mobile Readiness")?.score ?? 0), 0) / HUBS.length
  );

  const totalFeaturesShipped = HUBS.reduce((s, h) => s + h.featuresShipped, 0);
  const totalFeaturesPlanned = HUBS.reduce((s, h) => s + h.featuresPlanned, 0);

  const topGainers = [...HUBS]
    .sort((a, b) => b.overallScore - b.previousScore - (a.overallScore - a.previousScore))
    .slice(0, 3);
  const biggestGaps = [...HUBS]
    .filter((h) => h.priority === "critical" || h.priority === "high")
    .sort((a, b) => a.overallScore - b.overallScore)
    .slice(0, 3);

  return {
    overall,
    previous,
    hubCount: HUBS.length,
    criticalCount,
    highCount,
    avgFeatureCoverage,
    avgDataIntegration,
    avgUxPolish,
    avgMobileReadiness,
    totalFeaturesShipped,
    totalFeaturesPlanned,
    topGainers,
    biggestGaps,
  };
}

export function getDimensionAverages(): { name: string; avg: number; trend: "up" | "down" | "stable"; bestHub: string; worstHub: string }[] {
  const dims = ["Feature Coverage", "Data Integration", "UX Polish", "Mobile Readiness", "User Engagement", "Documentation"];
  return dims.map((name) => {
    const scores = HUBS.map((h) => ({ hub: h.name, score: h.dimensions.find((d) => d.name === name)?.score ?? 0 }));
    const avg = Math.round(scores.reduce((s, x) => s + x.score, 0) / scores.length);
    const best = scores.reduce((a, b) => (a.score > b.score ? a : b));
    const worst = scores.reduce((a, b) => (a.score < b.score ? a : b));
    const prevAvg = Math.round(
      HUBS.map((h) => h.previousScore).reduce((s, x) => s + x, 0) / HUBS.length
    );
    const trend: "up" | "down" | "stable" = avg > prevAvg + 1 ? "up" : avg < prevAvg - 1 ? "down" : "stable";
    return { name, avg, trend, bestHub: best.hub, worstHub: worst.hub };
  });
}

export function getQuickWins(): { hub: string; wins: string[]; impact: "high" | "medium" | "low" }[] {
  return HUBS.flatMap((h) =>
    h.quickWins.map((w) => ({
      hub: h.name,
      wins: [w],
      impact: h.priority === "critical" ? "high" : h.priority === "high" ? "high" : "medium" as "high" | "medium" | "low",
    }))
  ).slice(0, 12);
}