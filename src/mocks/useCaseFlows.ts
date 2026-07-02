/**
 * useCaseFlows.ts — 3-scenario flow cards for guest landing
 */

export interface UseCaseScenario {
  id: string;
  icon: string;
  title: string;
  tagline: string;
  targetAudience: string;
  journey: string[];
  ctaLabel: string;
  ctaRoute: string;
  estimatedTime: string;
  color: string;
}

export const USE_CASE_SCENARIOS: UseCaseScenario[] = [
  {
    id: "weekend-warrior",
    icon: "ri-caravan-line",
    title: "Weekend Warrior",
    tagline: "You camp on weekends and need a simple system you can trust.",
    targetAudience: "Weekend campers, occasional travellers",
    journey: [
      "Start with the 60-second rig wizard",
      "Size your battery + solar in Load Calculator",
      "Get cable & fuse sizes instantly",
      "Save your rig and check it against campsites",
    ],
    ctaLabel: "Start Your Rig — 60 sec",
    ctaRoute: "/new-rig",
    estimatedTime: "6 min",
    color: "var(--color-travel)",
  },
  {
    id: "full-time-vanlifer",
    icon: "ri-home-gear-line",
    title: "Full-Time Vanlifer",
    tagline: "You live in your van. Your system is your lifeline.",
    targetAudience: "Full-time vanlifers, digital nomads",
    journey: [
      "Run the full load audit across all appliances",
      "Design multi-stage upgrades with AI rationale",
      "Plan your route around solar-scored campsites",
      "Connect live monitoring and track SOC in real time",
    ],
    ctaLabel: "Plan Your Full Build",
    ctaRoute: "/rigs",
    estimatedTime: "15 min",
    color: "var(--color-build)",
  },
  {
    id: "first-timer",
    icon: "ri-seedling-line",
    title: "First-Timer",
    tagline: "You have never wired anything. We will walk you through it.",
    targetAudience: "Beginners, DIY-curious, rental van owners",
    journey: [
      "Read Electrical 101 — 17 sections, zero jargon",
      "Ask Watt anything — no question too basic",
      "Browse real community builds for inspiration",
      "Build your system step by step with the Wire Guide",
    ],
    ctaLabel: "Start Learning — Free",
    ctaRoute: "/electrical-basics",
    estimatedTime: "20 min",
    color: "var(--color-learn)",
  },
];