/**
 * Watt Page Intros — Proactive first-time explanations
 *
 * When a user lands on a page for the first time, Watt should
 * explain what the page does and what they can accomplish on it,
 * without them having to ask. These descriptions are written in
 * Watt's voice — direct, specific, human.
 *
 * Design principle: Don't make users guess. If they're here,
 * they're already interested — just tell them what's possible.
 */

export interface PageIntro {
  /** One-line "this page is for..." */
  headline: string;
  /** 2-3 sentences on what they can do here */
  whatYouCanDo: string[];
  /** The single most useful first action */
  suggestedFirstAction: string;
  /** Prompt to send to Watt when user clicks it */
  firstActionPrompt: string;
}

export const PAGE_INTROS: Record<string, PageIntro> = {
  "/installation": {
    headline: "Plan every cable run in your system.",
    whatYouCanDo: [
      "Walk through each section of your install and get the exact cable size, fuse rating, and terminal type for every connection.",
      "Add your real components and it'll adjust for your specific inverter, battery, and panel setup.",
    ],
    suggestedFirstAction: "Start my wire guide",
    firstActionPrompt: "Walk me through planning the cable runs for my system step by step.",
  },

  "/setup": {
    headline: "Design your solar setup before you buy anything.",
    whatYouCanDo: [
      "Tell us your vehicle, location, and what you want to run — we estimate your solar needs, tilt angle, and whether you need a bigger alternator.",
      "The numbers update live as you change things, so you can play with 'what if' scenarios.",
    ],
    suggestedFirstAction: "Size my system",
    firstActionPrompt: "Help me figure out what solar setup I need for my rig.",
  },

  "/rigs": {
    headline: "Map out everything you'll power.",
    whatYouCanDo: [
      "List every appliance, light, and device you want to run. We'll tally the daily draw, peak load, and tell you if your battery can handle it.",
      "You can also simulate a trip and see if your power budget lasts the whole journey.",
    ],
    suggestedFirstAction: "Add my first load",
    firstActionPrompt: "Help me figure out what loads I need to plan for my off-grid build.",
  },

  "/components": {
    headline: "Pick your gear with confidence.",
    whatYouCanDo: [
      "Browse real components with specs, prices, and compatibility notes. Filter by voltage, brand, or what fits your budget.",
      "Save selections to your rig and we'll warn you if something won't work with the rest of your setup.",
    ],
    suggestedFirstAction: "Browse panels",
    firstActionPrompt: "What solar panels should I look at for my setup?",
  },

  "/rig-hub": {
    headline: "Your command centre. Everything about your rig in one place.",
    whatYouCanDo: [
      "See your full system health, what needs attention, and what's already dialed in.",
      "Log devices, track maintenance, manage upgrades, and view your build timeline.",
    ],
    suggestedFirstAction: "Check my rig health",
    firstActionPrompt: "What's the overall health of my rig and what should I fix first?",
  },

  "/build-hub": {
    headline: "Follow the full build process, step by step.",
    whatYouCanDo: [
      "From first wire to final test — each phase has specific tasks with photos, tips, and safety checks.",
      "Track your progress and Watt will remind you what to tackle next.",
    ],
    suggestedFirstAction: "Continue my build",
    firstActionPrompt: "Where should I start with my build?",
  },

  "/trip-mode": {
    headline: "Plan a trip and see if your battery will survive it.",
    whatYouCanDo: [
      "Enter your destination, trip length, and expected driving hours. We'll model your SOC day by day.",
      "Get campsite recommendations with solar data and weather forecasts along your route.",
    ],
    suggestedFirstAction: "Plan a trip",
    firstActionPrompt: "Help me plan my first off-grid trip and check if my battery will last.",
  },

  "/campsites": {
    headline: "Find places to stay with honest solar intel.",
    whatYouCanDo: [
      "Search campsites by solar potential, shade risk, and seasonal availability. Real builders have rated these spots.",
      "Submit your own campsite with photos and solar data to help the community.",
    ],
    suggestedFirstAction: "Find near me",
    firstActionPrompt: "Find campsites near me with good solar exposure.",
  },

  "/cable-checker": {
    headline: "Check if your cables and fuses are safe.",
    whatYouCanDo: [
      "Enter your cable length, current draw, and ambient temperature. We'll tell you if the cable size is adequate and suggest the right fuse.",
      "This catches the most common mistake in DIY builds: undersized cables that overheat.",
    ],
    suggestedFirstAction: "Check a cable run",
    firstActionPrompt: "Help me check if my cable sizing is safe for a 200A run.",
  },

  "/panel-checker": {
    headline: "Verify your panel string configuration.",
    whatYouCanDo: [
      "Enter your panel specs, how many in series, and your charge controller. We'll warn you about over-voltage, under-voltage, or mismatch risks.",
      "Also estimates real-world output based on your tilt, orientation, and shading.",
    ],
    suggestedFirstAction: "Check my string",
    firstActionPrompt: "Help me check if my panel string configuration is safe.",
  },

  "/mppt-sizer": {
    headline: "Pick the right charge controller.",
    whatYouCanDo: [
      "Enter your total panel wattage and battery voltage. We'll suggest the minimum MPPT rating and give you headroom guidance.",
      "Also checks compatibility with your panel's open-circuit voltage.",
    ],
    suggestedFirstAction: "Size my MPPT",
    firstActionPrompt: "What size MPPT charge controller do I need for my panels?",
  },

  "/inverter-sizer": {
    headline: "Get the right inverter for your loads.",
    whatYouCanDo: [
      "List your AC appliances and we'll calculate the minimum inverter size, surge headroom, and whether pure or modified sine wave makes sense.",
      "Also factors in efficiency loss so you don't buy one that's technically big enough but practically too small.",
    ],
    suggestedFirstAction: "Size my inverter",
    firstActionPrompt: "What size inverter do I need for my appliances?",
  },

  "/battery-bank": {
    headline: "Design your battery bank properly.",
    whatYouCanDo: [
      "Enter your daily load, autonomy days desired, and depth of discharge preference. We calculate the exact Ah you need.",
      "Compare series vs parallel configurations and see how temperature affects real capacity.",
    ],
    suggestedFirstAction: "Size my battery",
    firstActionPrompt: "How big should my battery bank be for my needs?",
  },

  "/community": {
    headline: "Ask the community. Get real answers from real builders.",
    whatYouCanDo: [
      "Post questions, share photos of your build, and get feedback from people who've actually done this.",
      "Browse solved questions, save useful threads, and earn reputation for helping others.",
    ],
    suggestedFirstAction: "Browse questions",
    firstActionPrompt: "What are people commonly asking about in the community?",
  },

  "/learn": {
    headline: "Learn off-grid electrics at your own pace.",
    whatYouCanDo: [
      "Modules covering everything from basic voltage to advanced MPPT theory. Track your progress and pick up where you left off.",
      "Watt can explain any concept in simpler terms if something doesn't click.",
    ],
    suggestedFirstAction: "Start basics",
    firstActionPrompt: "Where should I start learning about off-grid electrics?",
  },

  "/marketplace": {
    headline: "Buy and sell gear from other builders.",
    whatYouCanDo: [
      "Find second-hand panels, batteries, and accessories nearby. Check seller reputation and arrange pickup or shipping.",
      "List your own gear when you upgrade — the community moves a lot of perfectly good equipment between builds.",
    ],
    suggestedFirstAction: "Browse listings",
    firstActionPrompt: "What's available in the marketplace near me?",
  },

  "/price-tracker": {
    headline: "Track component prices and spot a deal.",
    whatYouCanDo: [
      "Add products you're watching and get notified when the price drops. See historical price charts to know if something's actually on sale or just marked up then discounted.",
      "Submit prices you find to help the community.",
    ],
    suggestedFirstAction: "Track a product",
    firstActionPrompt: "How do I track prices for solar components?",
  },

  "/troubleshooting": {
    headline: "Figure out what's wrong and fix it.",
    whatYouCanDo: [
      "Select your symptoms and we'll walk through a diagnostic tree — no jargon, just step-by-step checks.",
      "For Victron users, enter fault codes directly and get the exact meaning and fix.",
    ],
    suggestedFirstAction: "Start diagnosing",
    firstActionPrompt: "Help me troubleshoot my system. Where do I start?",
  },

  "/health-check": {
    headline: "Run a full system diagnostic.",
    whatYouCanDo: [
      "Answer a few questions about your symptoms and we'll generate a comprehensive health report — battery, solar, wiring, and loads.",
      "Save the report to your rig history and track whether things are improving or degrading over time.",
    ],
    suggestedFirstAction: "Run a check",
    firstActionPrompt: "Run a full health check on my system.",
  },

  "/trip-planner": {
    headline: "Plan a detailed route with power stops.",
    whatYouCanDo: [
      "Add stops, calculate driving charge from your alternator, and find campsites with solar ratings at each stage.",
      "Export your plan as a shareable itinerary with power budget notes.",
    ],
    suggestedFirstAction: "Plan a route",
    firstActionPrompt: "Help me plan a route with power stops and campsite recommendations.",
  },

  "/solar-forecast": {
    headline: "See how much sun you'll actually get.",
    whatYouCanDo: [
      "Location-based solar hour estimates for any date. Factors in season, weather, and your panel tilt.",
      "Compare locations to pick the best spot for your next trip.",
    ],
    suggestedFirstAction: "Check my location",
    firstActionPrompt: "How much solar should I expect at my location this month?",
  },

  "/": {
    headline: "Your off-grid solar command centre.",
    whatYouCanDo: [
      "Size your complete system — solar, battery, wiring and loads — with guided calculators and smart defaults.",
      "Track your build progress, get daily power briefings, and connect with a community of real builders.",
    ],
    suggestedFirstAction: "Start my system",
    firstActionPrompt: "Help me figure out what solar setup I need for my rig.",
  },

  "/new-rig": {
    headline: "Build your system from the ground up.",
    whatYouCanDo: [
      "Answer a few questions about your vehicle and power needs — we generate a complete system design with component recommendations.",
      "Save your design, refine it with real data, and track your build progress all the way to completion.",
    ],
    suggestedFirstAction: "Start building",
    firstActionPrompt: "Walk me through building a complete off-grid system for my rig.",
  },

  "/installer-finder": {
    headline: "Find someone qualified to do the tricky stuff.",
    whatYouCanDo: [
      "Search certified installers by location and specialisation. Read reviews from other builders.",
      "Some things — like high-current busbar work — are worth paying a pro for. This helps you find the right one.",
    ],
    suggestedFirstAction: "Find near me",
    firstActionPrompt: "Find a certified installer near me.",
  },

  "/setup": {
    headline: "Design your solar setup before you buy anything.",
    whatYouCanDo: [
      "Tell us your vehicle, location, and what you want to run — we estimate your solar needs, tilt angle, and whether you need a bigger alternator.",
      "The numbers update live as you change things, so you can play with 'what if' scenarios.",
    ],
    suggestedFirstAction: "Size my system",
    firstActionPrompt: "Help me figure out what solar setup I need for my rig.",
  },

  "/installer-hub": {
    headline: "Find someone qualified to do the tricky stuff.",
    whatYouCanDo: [
      "Search certified installers by location and specialisation. Read reviews from other builders.",
      "Some things — like high-current busbar work — are worth paying a pro for. This helps you find the right one.",
    ],
    suggestedFirstAction: "Find near me",
    firstActionPrompt: "Find a certified installer near me.",
  },

  "/electrical-basics": {
    headline: "Learn off-grid electrics at your own pace.",
    whatYouCanDo: [
      "Modules covering everything from basic voltage to advanced MPPT theory. Track your progress and pick up where you left off.",
      "Watt can explain any concept in simpler terms if something doesn't click.",
    ],
    suggestedFirstAction: "Start basics",
    firstActionPrompt: "Where should I start learning about off-grid electrics?",
  },

  "/fault-codes": {
    headline: "Search fault codes by brand and get the fix.",
    whatYouCanDo: [
      "Enter your fault code directly and get the exact meaning, common causes, and step-by-step fix — verified by the community.",
      "Filter by brand (Victron, Renogy, REDARC, Battle Born) and see community-verified success rates for each fix.",
    ],
    suggestedFirstAction: "Explain my fault code",
    firstActionPrompt: "I have a fault code I need help with. Can you look it up and explain what it means?",
  },

  "/monitoring-connect": {
    headline: "Connect your rig for live data in your dashboard.",
    whatYouCanDo: [
      "Link Victron VRM, Renogy ONE, EcoFlow, or Bluetti to pull live battery SOC, solar yield, and charge state into your morning check-in.",
      "Auto SOC updates, real solar vs forecast comparisons, and smarter AI briefings because Watt sees your real numbers.",
    ],
    suggestedFirstAction: "Connect my system",
    firstActionPrompt: "How do I connect my monitoring system to get live data in my dashboard?",
  },

  "/dcdc-sizer": {
    headline: "Size your DC-DC charger for alternator-to-house charging.",
    whatYouCanDo: [
      "Enter your alternator output, battery size, and driving habits. We calculate the right DC-DC charger size and check alternator headroom.",
      "Compare dual-input chargers (Redarc BCDC, Renogy DCC) that accept both alternator and solar in one unit.",
    ],
    suggestedFirstAction: "Size my DC-DC charger",
    firstActionPrompt: "Help me size my DC-DC charger for my rig.",
  },
};

/**
 * Get an intro for a page path. Falls back to null if no intro defined
 * so we don't show generic fluff on pages that don't have a story yet.
 */
export function getPageIntro(pagePath: string): PageIntro | null {
  // Exact match first
  if (PAGE_INTROS[pagePath]) return PAGE_INTROS[pagePath];
  // Try without trailing slash
  const clean = pagePath.replace(/\/$/, "");
  if (PAGE_INTROS[clean]) return PAGE_INTROS[clean];
  // Try matching startsWith for nested routes (skip root "/" — it matches everything)
  for (const [path, intro] of Object.entries(PAGE_INTROS)) {
    if (path !== "/" && clean.startsWith(path)) return intro;
  }
  return null;
}

/**
 * Track whether a user has seen a page intro before.
 * Uses sessionStorage so it resets per session — we want to
 * explain pages when they first encounter them in a browsing session.
 */
export function hasSeenPageIntro(pagePath: string): boolean {
  try {
    const key = `watt_intro_seen_${pagePath.replace(/\//g, "_")}`;
    return sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function markPageIntroSeen(pagePath: string): void {
  try {
    const key = `watt_intro_seen_${pagePath.replace(/\//g, "_")}`;
    sessionStorage.setItem(key, "1");
  } catch {
    /* ignore */
  }
}

/**
 * Detect if a user seems lost — they've visited 4+ unique pages
 * in the last 5 minutes without doing anything meaningful (no
 * form submissions, no tool usage, no questions asked).
 */
export interface LostUserSignal {
  isLost: boolean;
  pageCount: number;
  timeWindowMinutes: number;
  suggestedPrompt: string;
}

import { safeParseJson } from "@/lib/safeStorage";

export function detectLostUser(): LostUserSignal {
  try {
    const SESSION_KEY = "watt_page_visit_log";
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;

    const raw = sessionStorage.getItem(SESSION_KEY);
    const visits: Array<{ page: string; ts: number }> = safeParseJson(raw, []);

    // Add current page
    const currentPage = window.location.pathname;
    visits.push({ page: currentPage, ts: now });

    // Prune old entries
    const recent = visits.filter((v) => now - v.ts < fiveMinutes);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(recent));

    // Count unique pages
    const uniquePages = [...new Set(recent.map((v) => v.page))];

    // Threshold: 4+ unique pages in 5 minutes = clicking around without direction
    const isLost = uniquePages.length >= 4;

    return {
      isLost,
      pageCount: uniquePages.length,
      timeWindowMinutes: 5,
      suggestedPrompt: isLost
        ? "You seem to be exploring a few different pages — what are you actually trying to figure out?"
        : "",
    };
  } catch {
    return { isLost: false, pageCount: 0, timeWindowMinutes: 5, suggestedPrompt: "" };
  }
}

/**
 * Mark that the user did something meaningful — this resets the
 * lost-user detector so we don't nag someone who's actually engaged.
 */
export function markUserEngaged(): void {
  try {
    sessionStorage.removeItem("watt_page_visit_log");
  } catch {
    /* ignore */
  }
}