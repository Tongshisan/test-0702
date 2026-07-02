/**
 * Hero Typewriter Messages — full-platform coverage
 *
 * Philosophy: A visitor watching the typewriter for 60 seconds should feel
 * the ENTIRE breadth of the platform. Every pillar, every tool, every reason
 * to join — rotating through real questions Watt (she) can actually answer.
 *
 * Categories (12 total):
 *   1. BUILD     — sizing, wiring, components, planning, compatibility
 *   2. TRAVEL    — trips, campsites, viability, routes, convoy
 *   3. FIX       — troubleshooting, diagnostics, repairs, fault codes
 *   4. COMMUNITY — real builds, find builders, share, installers, Q&A
 *   5. LEARN     — guides, how-tos, deep dives, concepts, terminology
 *   6. MONITOR   — health, SOC, alerts, system status, Victron
 *   7. UPGRADE   — lithium, more solar, scaling, improvements
 *   8. TOOLS     — cable sizer, panel checker, cost calculator, MPPT
 *   9. WATT      — direct questions to the AI assistant (she)
 *   10. MARKET   — marketplace, member deals, second-hand, price tracking
 *   11. WATER    — tanks, pumps, filtration, autonomy, hot water
 *   12. LIFESTYLE — full-time living, seasonal, off-grid life, budgeting
 */

import type { RegionInfo } from "@/hooks/useRegion";

export interface MessageContext {
  region: RegionInfo;
  setupType?: string | null;
  batteryAh?: number | null;
  panelWatts?: number | null;
  hasRig?: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────

function regionName(ctx: MessageContext): string {
  if (ctx.region.subRegion) return ctx.region.subRegion;
  switch (ctx.region.countryCode) {
    case "AU": return "Australia";
    case "US": return "the US";
    case "CA": return "Canada";
    case "GB": return "the UK";
    case "NZ": return "New Zealand";
    case "ZA": return "South Africa";
    case "DE": case "FR": case "ES": case "IT": case "NL": case "BE":
    case "AT": case "CH": case "SE": case "NO": case "DK": case "FI":
    case "PT": case "PL": case "CZ": case "HU": return "Europe";
    default: return "my region";
  }
}

function subRegionCode(ctx: MessageContext): string | undefined {
  return ctx.region.subRegionCode ?? undefined;
}

function countryCode(ctx: MessageContext): string {
  return ctx.region.countryCode ?? "";
}

// ── Category 1: BUILD ───────────────────────────────────────────────────

const BUILD_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `What size battery do I need for a ${ctx.setupType ?? "van"} in ${regionName(ctx)}?`,
  (ctx) => `How much solar do I need to run a fridge and lights full time?`,
  (ctx) => `What's the best order to install components in a ${ctx.setupType ?? "van"}?`,
  (ctx) => `12V vs 24V — which is right for my ${ctx.setupType ?? "build"}?`,
  (ctx) => `What gauge cable do I need from my battery to my fuse box?`,
  (ctx) => `Is my component list compatible? Check my inverter, battery and solar config`,
  (ctx) => `How do I wire a bus bar for 6 circuits safely?`,
  (ctx) => `What fuse size do I need for a 1500W inverter?`,
  (ctx) => `Help me build a 300Ah lithium system for under $3000`,
  (ctx) => `Can I run an induction cooktop on a 12V system?`,
  (ctx) => `What's the right MPPT size for 400W of panels?`,
  (ctx) => `How do I ground my solar panels on a metal roof?`,
  (ctx) => `Series or parallel for my panels — what's better for shade?`,
  (ctx) => `Do I need a battery monitor or is a shunt enough?`,
  (ctx) => `What size DC-DC charger for a 200Ah battery bank?`,
  // Region-specific
  (ctx) => subRegionCode(ctx) === "VIC" ? "How do I winterise my solar setup for Victorian alpine trips?" : "",
  (ctx) => subRegionCode(ctx) === "VIC" ? "What's the best panel angle for Dandenong Ranges solar?" : "",
  (ctx) => subRegionCode(ctx) === "NSW" ? "Do I need 600W solar for a NSW South Coast summer trip?" : "",
  (ctx) => subRegionCode(ctx) === "QLD" ? "How do I keep my panels cool in Queensland heat?" : "",
  (ctx) => subRegionCode(ctx) === "WA" ? "Kimberley trip: what solar setup survives the red dust?" : "",
  (ctx) => subRegionCode(ctx) === "SA" ? "Barossa to Flinders: can my 200Ah system handle the distance?" : "",
  (ctx) => subRegionCode(ctx) === "TAS" ? "Tasmanian winter: is 400W solar enough for June?" : "",
  (ctx) => countryCode(ctx) === "NZ" ? "Fiordland build: how do I waterproof everything?" : "",
  (ctx) => countryCode(ctx) === "GB" ? "UK van build: what works in our grey winters?" : "",
];

// ── Category 2: TRAVEL ──────────────────────────────────────────────────

const TRAVEL_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `Plan a 2-week trip around my solar in ${regionName(ctx)}`,
  (ctx) => `Find campsites with good sun exposure in ${regionName(ctx)}`,
  (ctx) => `How many days off-grid can my ${ctx.batteryAh ?? "current"}Ah battery last without sun?`,
  (ctx) => `Will my ${ctx.panelWatts ?? "my"}W panels keep up in a ${regionName(ctx)} winter?`,
  (ctx) => `Is my system healthy enough for a 5-day off-grid stay?`,
  (ctx) => `Find campsites near me with verified solar scores`,
  (ctx) => `Plan a convoy trip with 3 rigs — can we all stay off-grid?`,
  (ctx) => `Best free campsites between Sydney and Melbourne with sun data`,
  (ctx) => `How do I find campsites that allow generators?`,
  (ctx) => `Trip to the High Country — what's my power budget look like?`,
  (ctx) => `Can I do the Great Ocean Road without plugging in once?`,
  (ctx) => `Find campsites with dump points and potable water near me`,
  (ctx) => `Show me adventure pins from members in ${regionName(ctx)}`,
  (ctx) => `What's the best route for maximising solar hours on a road trip?`,
  (ctx) => `Plan a winter ski trip — how do I keep batteries warm?`,
  // Region-specific
  (ctx) => subRegionCode(ctx) === "VIC" ? "Great Ocean Road campsites with reliable solar — any recommendations?" : "",
  (ctx) => subRegionCode(ctx) === "VIC" ? "How does High Country shading affect my solar in winter?" : "",
  (ctx) => subRegionCode(ctx) === "WA" ? "Kimberley trip: what solar setup survives the red dust?" : "",
  (ctx) => subRegionCode(ctx) === "SA" ? "Barossa Valley to Flinders: can my 200Ah system handle the distance?" : "",
  (ctx) => countryCode(ctx) === "NZ" ? "Fiordland drizzle killing my solar input — what can I do?" : "",
  (ctx) => countryCode(ctx) === "US" ? "Boondocking in Arizona: how much water and power do I need?" : "",
];

// ── Category 3: FIX (Troubleshoot) ──────────────────────────────────────

const FIX_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `My battery voltage drops to 11.8V under load — is that normal?`,
  (ctx) => `My solar panels read 22V but my battery isn't charging — why?`,
  (ctx) => `How do I test my system before I trust it overnight?`,
  (ctx) => `My battery seems to discharge faster than it used to — should I be worried?`,
  (ctx) => `My inverter shuts off when I run the microwave — what's wrong?`,
  (ctx) => `Fault code 01 on my Victron — what does it mean?`,
  (ctx) => `My MPPT shows bulk but battery isn't rising — help?`,
  (ctx) => `Why is my solar only producing 60% of rated output?`,
  (ctx) => `My fridge keeps cycling the inverter — voltage sag?`,
  (ctx) => `One panel in my array is underperforming — how do I find it?`,
  (ctx) => `My BMS tripped overnight — what should I check first?`,
  (ctx) => `Ground fault on my solar — is it dangerous right now?`,
  (ctx) => `How do I safely isolate my battery to troubleshoot?`,
  (ctx) => `My shunt reads different SOC to my battery monitor — which one do I trust?`,
  // Region-specific
  (ctx) => subRegionCode(ctx) === "VIC" ? "My VIC battery drains faster in Otways cold — is that normal?" : "",
  (ctx) => subRegionCode(ctx) === "QLD" ? "Queensland humidity causing corrosion on my terminals — how do I fix it?" : "",
  (ctx) => countryCode(ctx) === "NZ" ? "Fiordland drizzle killing my solar input — what can I do?" : "",
  (ctx) => countryCode(ctx) === "GB" ? "UK winter: my solar barely hits float — is my battery actually full?" : "",
];

// ── Category 4: COMMUNITY ───────────────────────────────────────────────

const COMMUNITY_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `Show me real ${ctx.setupType ?? "van"} builds from ${regionName(ctx)}`,
  (ctx) => `What do other members wish they'd known before starting?`,
  (ctx) => `Find me an installer near ${regionName(ctx)}`,
  (ctx) => `How do I share my rig with the community?`,
  (ctx) => `What are other ${ctx.setupType ?? "van"} members using for their setups?`,
  (ctx) => `Find builders near me with the same battery brand`,
  (ctx) => `Show me community Q&A about lithium batteries`,
  (ctx) => `What do experienced builders think of my wiring plan?`,
  (ctx) => `Any members selling second-hand panels in ${regionName(ctx)}?`,
  (ctx) => `Who are the most helpful members for ${ctx.setupType ?? "van"} builds?`,
  (ctx) => `Share my trip journal with the community`,
  (ctx) => `Find a convoy buddy for my next road trip`,
  (ctx) => `Show me builds with the same inverter as mine`,
  (ctx) => `What are members saying about the latest Victron firmware?`,
  // Region-specific
  (ctx) => subRegionCode(ctx) === "VIC" ? "Any Melbourne members offering Victron installs?" : "",
  (ctx) => countryCode(ctx) === "AU" ? "Show me Australian 4x4 setups with dual battery systems" : "",
  (ctx) => countryCode(ctx) === "US" ? "Best US van build YouTubers in the community?" : "",
];

// ── Category 5: LEARN ───────────────────────────────────────────────────

const LEARN_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `What's the difference between MPPT and PWM charge controllers?`,
  (ctx) => `LiFePO4 vs AGM — is lithium worth the extra cost?`,
  (ctx) => `How do I wire solar panels in series vs parallel?`,
  (ctx) => `Do I need a DC-DC charger if I only drive on weekends?`,
  (ctx) => `What does C-rate mean and why does it matter for my battery?`,
  (ctx) => `Explain Peukert's law like I'm five`,
  (ctx) => `What's the difference between apparent and real power?`,
  (ctx) => `How does temperature derating affect my solar output?`,
  (ctx) => `What's a shunt and why do I need one?`,
  (ctx) => `How do I read a solar panel spec sheet?`,
  (ctx) => `What's an absorption charge and why does it take so long?`,
  (ctx) => `Explain float, bulk and boost charging stages`,
  (ctx) => `What's the best way to learn electrical basics from scratch?`,
  (ctx) => `How do I choose between Victron, Renogy and Eco-Worthy?`,
  (ctx) => `What's a transfer switch and do I need one?`,
  (ctx) => `How does panel temperature coefficient affect my summer output?`,
  // Region-specific
  (ctx) => subRegionCode(ctx) === "VIC" ? "Victorian electrical compliance: what do I need for a caravan setup?" : "",
  (ctx) => countryCode(ctx) === "AU" ? "Australian Standards for off-grid solar: AS/NZS 5033 explained" : "",
  (ctx) => countryCode(ctx) === "US" ? "NEC code for RV solar — what do I need to know?" : "",
];

// ── Category 6: MONITOR ─────────────────────────────────────────────────

const MONITOR_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `Is my system healthy enough for a 5-day off-grid stay?`,
  (ctx) => `What's the best way to reduce overnight battery drain?`,
  (ctx) => `How do I maintain my AGM battery for maximum lifespan?`,
  (ctx) => `What should I check before each trip to avoid surprises?`,
  (ctx) => `My battery seems to discharge faster than it used to — should I be worried?`,
  (ctx) => `Connect my Victron system and show live SOC`,
  (ctx) => `Set up alerts when my battery drops below 50%`,
  (ctx) => `Show me my system's health score over the last month`,
  (ctx) => `Why did my SOC drop 15% overnight with nothing running?`,
  (ctx) => `Compare my solar yield today vs yesterday`,
  (ctx) => `What's my average daily consumption this week?`,
  (ctx) => `How do I calibrate my battery monitor for lithium?`,
  (ctx) => `Show me which loads are drawing the most power right now`,
  (ctx) => `My BMS balance is off — what does that mean?`,
  (ctx) => `Can you predict my battery level at 6am tomorrow?`,
];

// ── Category 7: UPGRADE ───────────────────────────────────────────────────

const UPGRADE_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `Should I add more panels or upgrade my battery first?`,
  (ctx) => `Is it worth upgrading from 12V to 24V for my setup?`,
  (ctx) => `What's the most impactful upgrade under $500?`,
  (ctx) => `Should I replace my PWM with an MPPT — will I actually see a difference?`,
  (ctx) => `My ${ctx.setupType ?? "system"} struggles in winter — what's the best upgrade?`,
  (ctx) => `Lithium upgrade path: what do I need to change besides the battery?`,
  (ctx) => `Is a second solar panel worth it or should I get a generator?`,
  (ctx) => `Upgrade to 48V: what becomes incompatible?`,
  (ctx) => `Best upgrade for reducing generator dependence?`,
  (ctx) => `Should I get a bigger inverter or just manage my loads better?`,
  (ctx) => `What's the ROI on upgrading from AGM to lithium?`,
  (ctx) => `Add a second battery bank or replace with one big one?`,
  (ctx) => `Is a battery-to-battery charger better than my current VSR?`,
  // Region-specific
  (ctx) => subRegionCode(ctx) === "VIC" ? "Upgrading for Victorian winter: more battery or more panels?" : "",
  (ctx) => countryCode(ctx) === "AU" ? "Australian lithium upgrade: what's the best value LiFePO4 right now?" : "",
  (ctx) => countryCode(ctx) === "GB" ? "UK winter upgrade: bigger battery or more panels for grey skies?" : "",
];

// ── Category 8: TOOLS ────────────────────────────────────────────────────

const TOOLS_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `What's the safe cable size for a 2000W inverter at 2 metres?`,
  (ctx) => `How do I size an inverter for my power tools?`,
  (ctx) => `What does a complete off-grid system actually cost in ${regionName(ctx)}?`,
  (ctx) => `How much does a complete off-grid system cost?`,
  (ctx) => `Can you check if my component list is compatible?`,
  (ctx) => `Size my cable run from panels to charge controller`,
  (ctx) => `Calculate my MPPT requirements for 600W of solar`,
  (ctx) => `What's the voltage drop on 4 metres of 6mm cable at 30A?`,
  (ctx) => `How many panels can I fit on my roof? Use the panel positioner`,
  (ctx) => `Calculate my daily power budget from my load list`,
  (ctx) => `Size my DC-DC charger for my alternator and battery`,
  (ctx) => `What's the fuse size for each circuit in my rig?`,
  (ctx) => `Generate a wiring diagram for my system`,
  (ctx) => `Calculate water autonomy for 2 people over 5 days`,
  (ctx) => `Estimate my total build cost including labour`,
];

// ── Category 9: WATT (Direct AI questions) ──────────────────────────────

const WATT_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `Watt, why did my battery drop to 40% overnight?`,
  (ctx) => `Watt, should I be worried about my battery health score?`,
  (ctx) => `Watt, what's the best campsite for solar near me?`,
  (ctx) => `Watt, can you check my wiring plan for safety issues?`,
  (ctx) => `Watt, am I ready for a week off-grid?`,
  (ctx) => `Watt, what should I fix first in my system?`,
  (ctx) => `Watt, find me members with the same inverter`,
  (ctx) => `Watt, how's the weather looking for my trip next week?`,
  (ctx) => `Watt, what deals are available on lithium batteries right now?`,
  (ctx) => `Watt, explain why my MPPT is in float at 10am`,
  (ctx) => `Watt, remind me what maintenance my battery needs this month`,
  (ctx) => `Watt, compare my rig to the community average`,
  (ctx) => `Watt, what loads can I add without upgrading my battery?`,
  (ctx) => `Watt, show me my system's weakest link`,
  (ctx) => `Watt, predict my solar yield for the next 3 days`,
];

// ── Category 10: MARKETPLACE ─────────────────────────────────────────────

const MARKET_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `Find second-hand solar panels for sale near ${regionName(ctx)}`,
  (ctx) => `What member deals are available on lithium batteries?`,
  (ctx) => `Show me the marketplace for used inverters`,
  (ctx) => `Track prices on Victron MultiPlus 12/1600`,
  (ctx) => `Any members parting out their old build?`,
  (ctx) => `Find a 200Ah lithium battery under $1500 in ${regionName(ctx)}`,
  (ctx) => `What gear is trending in the member marketplace?`,
  (ctx) => `Set a price alert for Renogy 400W solar panels`,
  (ctx) => `Show me recently sold listings to gauge fair prices`,
  (ctx) => `Find local pickup deals on batteries near me`,
  (ctx) => `Is it safe to buy a used BMS? What should I check?`,
  (ctx) => `Compare new vs used panel prices this month`,
  (ctx) => `Any group buys happening for charge controllers?`,
];

// ── Category 11: WATER ───────────────────────────────────────────────────

const WATER_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `How much water do I need per day for 2 people off-grid?`,
  (ctx) => `What size water tank fits under a Sprinter van?`,
  (ctx) => `Calculate my water autonomy for a 7-day trip`,
  (ctx) => `Best 12V water pump for a camper build?`,
  (ctx) => `How do I filter rainwater for drinking in my van?`,
  (ctx) => `Instant vs tankless hot water — what's better for off-grid?`,
  (ctx) => `How do I winterise my water system?`,
  (ctx) => `Grey water tank sizing for full-time van life`,
  (ctx) => `Can I run a shower off my battery? Power and water budget?`,
  (ctx) => `Best water level sensor for a plastic tank?`,
  (ctx) => `How do I monitor tank levels remotely?`,
  (ctx) => `What's the most water-efficient way to do dishes off-grid?`,
];

// ── Category 12: LIFESTYLE ──────────────────────────────────────────────

const LIFESTYLE_MESSAGES: Array<(ctx: MessageContext) => string> = [
  (ctx) => `What's the real monthly cost of full-time van life?`,
  (ctx) => `How do seasonal changes affect my power needs?`,
  (ctx) => `Tips for working remotely with limited solar power?`,
  (ctx) => `How do I stay connected off-grid: Starlink vs 4G vs WiFi?`,
  (ctx) => `Winter van life: how do I keep warm without killing my battery?`,
  (ctx) => `What's a realistic power budget for full-time off-grid living?`,
  (ctx) => `How do I manage food storage without a massive fridge?`,
  (ctx) => `Best heating options that won't drain my lithium in one night?`,
  (ctx) => `How do other members earn income while travelling full time?`,
  (ctx) => `What insurance do I need for a self-converted van?`,
  (ctx) => `How do I find legal overnight parking in ${regionName(ctx)}?`,
  (ctx) => `Show me a day-in-the-life from a member living full time`,
  (ctx) => `How do I handle mail and deliveries on the road?`,
  (ctx) => `What's the smallest practical solar setup for weekend trips?`,
  (ctx) => `How do members balance minimalism with having enough power?`,
];

// ── All categories in order ─────────────────────────────────────────────

const ALL_CATEGORIES = [
  { key: "build", pool: BUILD_MESSAGES },
  { key: "travel", pool: TRAVEL_MESSAGES },
  { key: "fix", pool: FIX_MESSAGES },
  { key: "community", pool: COMMUNITY_MESSAGES },
  { key: "learn", pool: LEARN_MESSAGES },
  { key: "monitor", pool: MONITOR_MESSAGES },
  { key: "upgrade", pool: UPGRADE_MESSAGES },
  { key: "tools", pool: TOOLS_MESSAGES },
  { key: "watt", pool: WATT_MESSAGES },
  { key: "market", pool: MARKET_MESSAGES },
  { key: "water", pool: WATER_MESSAGES },
  { key: "lifestyle", pool: LIFESTYLE_MESSAGES },
];

// ── Message selector — category-rotating rounds ─────────────────────────

export function getMessagesForContext(ctx: MessageContext): string[] {
  // Pre-render all category messages — filter out empty strings from region-conditional messages
  const categoryMessages: Record<string, string[]> = {};
  ALL_CATEGORIES.forEach((cat) => {
    categoryMessages[cat.key] = shuffleWithSeed(
      cat.pool.map((fn) => fn(ctx)).filter((m) => m.length > 0),
      cat.key,
    );
  });

  // Build rounds: one from each category, then advance index
  const rounds = 3;
  const result: string[] = [];

  for (let r = 0; r < rounds; r++) {
    // Shuffle category order each round so it feels organic
    const roundOrder = shuffleWithSeed([...ALL_CATEGORIES.map((c) => c.key)], `round-${r}`);

    for (const catKey of roundOrder) {
      const pool = categoryMessages[catKey];
      const idx = r % pool.length;
      result.push(pool[idx]);
    }
  }

  return result;
}

// ── Shuffle with seeded random for stability ────────────────────────────

function shuffleWithSeed<T>(arr: T[], seedStr: string): T[] {
  const result = [...arr];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) & 0x7fffffff;
  }
  seed = (seed + new Date().getDate() * 997) & 0x7fffffff;

  for (let i = result.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}