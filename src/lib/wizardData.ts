/**
 * wizardData.ts — Rig Conversation Wizard question definitions, defaults, and types
 *
 * Central source of truth for all 9 wizard steps.
 */

import type { SystemType, VoltageNum, BuildStatus, PrimaryUse } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

export type KnowledgeLevel = "beginner" | "intermediate" | "advanced";
export type PowerIntent = "dc-only" | "ac-dc" | "full-off-grid" | "unsure";

export interface WizardAnswers {
  // Step 2
  systemType: SystemType | null;
  // Step 3
  rigName: string;
  // Step 4
  location: {
    country: string | null;
    subRegion: string | null; // state/province
    locationName: string | null; // city/area
    lat: number | null;
    lon: number | null;
  };
  // Step 5
  buildStatus: BuildStatus | null;
  // Step 6
  knowledgeLevel: KnowledgeLevel | null;
  // Step 7
  powerIntent: PowerIntent | null;
  // Step 8
  voltage: VoltageNum | "unknown" | null;
  // Step 9
  brandInterests: string[];
}

export const EMPTY_ANSWERS: WizardAnswers = {
  systemType: null,
  rigName: "",
  location: { country: null, subRegion: null, locationName: null, lat: null, lon: null },
  buildStatus: null,
  knowledgeLevel: null,
  powerIntent: null,
  voltage: null,
  brandInterests: [],
};

export interface WizardStep {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  isSkippable: boolean;
}

export const WIZARD_STEPS: WizardStep[] = [
  {
    id: "welcome",
    number: 1,
    title: "Welcome",
    subtitle: "Why your rig matters",
    isSkippable: false,
  },
  {
    id: "rig-type",
    number: 2,
    title: "Rig Type",
    subtitle: "What are you building or already have?",
    isSkippable: false,
  },
  {
    id: "rig-name",
    number: 3,
    title: "Rig Name",
    subtitle: "What are you calling it?",
    isSkippable: false,
  },
  {
    id: "location",
    number: 4,
    title: "Location",
    subtitle: "Where are you based?",
    isSkippable: false,
  },
  {
    id: "build-status",
    number: 5,
    title: "Build Status",
    subtitle: "Is this new, existing, or second-hand?",
    isSkippable: false,
  },
  {
    id: "knowledge",
    number: 6,
    title: "Knowledge Level",
    subtitle: "How comfortable are you with off-grid electrical?",
    isSkippable: true,
  },
  {
    id: "power-intent",
    number: 7,
    title: "Power Intent",
    subtitle: "What are you planning to power?",
    isSkippable: false,
  },
  {
    id: "voltage",
    number: 8,
    title: "Voltage",
    subtitle: "What voltage is your system?",
    isSkippable: false,
  },
  {
    id: "brands",
    number: 9,
    title: "Brand Preferences",
    subtitle: "Any brands you're already thinking about?",
    isSkippable: true,
  },
];

export const RIG_TYPE_OPTIONS: {
  id: SystemType;
  label: string;
  description: string;
  icon: string;
}[] = [
  { id: "van", label: "Van", description: "Campervan, Sprinter, Transit, custom conversion", icon: "ri-car-line" },
  { id: "rv", label: "RV / Caravan", description: "Motorhome, towable caravan, fifth-wheel", icon: "ri-caravan-line" },
  { id: "cabin", label: "Cabin / Tiny Home", description: "Off-grid cabin, tiny house, granny flat", icon: "ri-home-3-line" },
  { id: "marine", label: "Boat / Marine", description: "Sailing yacht, powerboat, houseboat", icon: "ri-ship-line" },
  { id: "shed", label: "Shed / Workshop", description: "Off-grid workshop, studio, man cave", icon: "ri-tools-line" },
  { id: "ute", label: "Ute / 4WD", description: "Pickup, canopy build, tray setup, rooftop tent", icon: "ri-truck-line" },
];

export const BUILD_STATUS_OPTIONS: {
  id: BuildStatus;
  label: string;
  description: string;
  icon: string;
  nextMessage: string;
}[] = [
  {
    id: "planning",
    label: "New build — planning",
    description: "You're designing from scratch — we'll help size everything",
    icon: "ri-search-eye-line",
    nextMessage: "Let's design this together",
  },
  {
    id: "building",
    label: "Already have it — built",
    description: "Professionally or DIY — tell us what you've got installed",
    icon: "ri-hammer-line",
    nextMessage: "Tell us what you've got",
  },
  {
    id: "built",
    label: "Second-hand — not sure",
    description: "Inherited or bought used — we'll help you figure out what's in it",
    icon: "ri-question-line",
    nextMessage: "Let's figure out what's in it",
  },
];

export const KNOWLEDGE_LEVEL_OPTIONS: {
  id: KnowledgeLevel;
  label: string;
  description: string;
  examples: string[];
  icon: string;
}[] = [
  {
    id: "beginner",
    label: "Just getting started",
    description: "I'm learning as I go",
    examples: ["I know batteries store power", "Solar panels make electricity", "I'm not sure what an MPPT does"],
    icon: "ri-seedling-line",
  },
  {
    id: "intermediate",
    label: "I know the basics",
    description: "I understand batteries, solar, and charge controllers",
    examples: ["I can size a basic system", "I know the difference between PWM and MPPT", "I've installed a few components before"],
    icon: "ri-plant-line",
  },
  {
    id: "advanced",
    label: "Pretty experienced",
    description: "I can read specs and size a system myself",
    examples: ["I've designed complete systems from scratch", "I understand derating and temperature coefficients", "I can troubleshoot most issues"],
    icon: "ri-tree-line",
  },
];

export const POWER_INTENT_OPTIONS: {
  id: PowerIntent;
  label: string;
  description: string;
  loadExamples: string[];
  icon: string;
}[] = [
  {
    id: "dc-only",
    label: "DC only",
    description: "Lights, fridge, phone charging — 12V devices only",
    loadExamples: ["LED lights", "12V fridge", "Phone charging", "12V fan", "Water pump"],
    icon: "ri-battery-line",
  },
  {
    id: "ac-dc",
    label: "DC + some AC",
    description: "Occasional laptop, small appliances via inverter",
    loadExamples: ["Everything in DC", "Plus: laptop", "Small TV", "Coffee machine", "Power tools"],
    icon: "ri-flashlight-line",
  },
  {
    id: "full-off-grid",
    label: "Full off-grid",
    description: "Fridge, cooking, heating — full household AC loads",
    loadExamples: ["Everything in DC + AC", "Plus: microwave", "Aircon", "Washing machine", "Induction cooktop"],
    icon: "ri-home-4-line",
  },
  {
    id: "unsure",
    label: "Not sure yet",
    description: "We'll start with DC-only and you can expand later",
    loadExamples: ["No worries — we'll help you figure it out", "Start simple, add as you go"],
    icon: "ri-question-line",
  },
];

export const VOLTAGE_OPTIONS: {
  value: VoltageNum;
  label: string;
  description: string;
}[] = [
  { value: 12, label: "12V", description: "Widest component choice, most common" },
  { value: 24, label: "24V", description: "More efficient for larger builds" },
];

export const VOLTAGE_SUGGESTIONS: Record<SystemType, VoltageNum> = {
  van: 12,
  rv: 12,
  cabin: 24,
  marine: 12,
  shed: 24,
  ute: 12,
};

export const NICKNAME_SUGGESTIONS: Record<SystemType, string[]> = {
  van: ["Blue Beast", "The Wanderer", "Weekend Warrior", "Stealth Mode", "The Van"],
  rv: ["Home on Wheels", "The Mothership", "Road King", "My RV"],
  cabin: ["The Retreat", "Bush Base", "Mountain Hideout", "The Cabin"],
  marine: ["Sea Legs", "The Cruiser", "Blue Water", "My Boat"],
  shed: ["The Workshop", "Power Shed", "Tool HQ", "My Shed"],
  ute: ["Work Horse", "The Rig", "Canopy Build", "My Ute"],
};

// Health score breakdown
export interface HealthScoreBreakdown {
  total: number;
  items: {
    id: string;
    label: string;
    points: number;
    maxPoints: number;
    isComplete: boolean;
    unlocks: string;
  }[];
}

export function calculateHealthScore(answers: Partial<WizardAnswers>): number {
  let score = 0;
  if (answers.systemType) score += 10;
  if (answers.rigName?.trim()) score += 5;
  if (answers.location?.country) score += 10;
  if (answers.buildStatus) score += 5;
  if (answers.knowledgeLevel) score += 5;
  if (answers.powerIntent) score += 10;
  if (answers.voltage && answers.voltage !== "unknown") score += 10;
  if (answers.voltage === "unknown") score += 3;
  if (answers.brandInterests && answers.brandInterests.length > 0) score += 5;
  return Math.min(100, score);
}

export function getHealthScoreBreakdown(answers: Partial<WizardAnswers>): HealthScoreBreakdown {
  const items = [
    { id: "type", label: "Rig type", points: answers.systemType ? 10 : 0, maxPoints: 10, isComplete: !!answers.systemType, unlocks: "Load profile templates, component defaults" },
    { id: "name", label: "Rig name", points: answers.rigName?.trim() ? 5 : 0, maxPoints: 5, isComplete: !!answers.rigName?.trim(), unlocks: "Personalised dashboard, Watt context" },
    { id: "location", label: "Location", points: answers.location?.country ? 10 : 0, maxPoints: 10, isComplete: !!answers.location?.country, unlocks: "Solar forecasts, regional pricing, theme suggestion" },
    { id: "status", label: "Build status", points: answers.buildStatus ? 5 : 0, maxPoints: 5, isComplete: !!answers.buildStatus, unlocks: "Tailored wizard path, appropriate language" },
    { id: "knowledge", label: "Knowledge level", points: answers.knowledgeLevel ? 5 : 0, maxPoints: 5, isComplete: !!answers.knowledgeLevel, unlocks: "Personalised learn content, tooltips" },
    { id: "power", label: "Power intent", points: answers.powerIntent ? 10 : 0, maxPoints: 10, isComplete: !!answers.powerIntent, unlocks: "Load pre-population, inverter recommendation" },
    { id: "voltage", label: "Voltage", points: answers.voltage && answers.voltage !== "unknown" ? 10 : answers.voltage === "unknown" ? 3 : 0, maxPoints: 10, isComplete: !!answers.voltage, unlocks: "All calculations, compatibility checks" },
    { id: "brands", label: "Brand preferences", points: answers.brandInterests?.length ? 5 : 0, maxPoints: 5, isComplete: !!(answers.brandInterests && answers.brandInterests.length > 0), unlocks: "Ranked component recommendations" },
  ];
  return {
    total: items.reduce((s, i) => s + i.points, 0),
    items,
  };
}

export function getHealthScoreColor(score: number): { color: string; label: string; grade: string } {
  if (score >= 86) return { color: "#059669", label: "Fully loaded", grade: "A+" };
  if (score >= 61) return { color: "#22c55e", label: "Looking good", grade: "A" };
  if (score >= 31) return { color: "#eab308", label: "Building out", grade: "B" };
  if (score >= 11) return { color: "#f97316", label: "Getting started", grade: "C" };
  return { color: "#ef4444", label: "Just begun", grade: "D" };
}

// Wizard progress persistence
const WIZARD_DRAFT_KEY = "offgrid_wizard_draft";

export interface WizardDraft {
  answers: Partial<WizardAnswers>;
  currentStep: number;
  lastUpdated: string;
}

export function saveWizardDraft(draft: WizardDraft): void {
  try {
    localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(draft));
  } catch { /* ignore */ }
}

export function loadWizardDraft(): WizardDraft | null {
  try {
    const raw = localStorage.getItem(WIZARD_DRAFT_KEY);
    if (!raw) return null;
    return safeParseJson(raw, null) as WizardDraft | null;
  } catch { return null; }
}

export function clearWizardDraft(): void {
  try {
    localStorage.removeItem(WIZARD_DRAFT_KEY);
  } catch { /* ignore */ }
}

// ── Fuzzy name detection ──────────────────────────────────────────────────────
// Returns true if the name looks like a lazy/placeholder entry
const LAZY_NAME_PATTERNS = [
  /^[a-z]{1,3}$/i,                          // too short: "rv", "my", "a"
  /^(my\s*)?(rig|van|rv|boat|cabin|shed|ute|build|system|test|asdf|qwerty|1234|aaa|bbb|ccc)$/i,
  /^(rig|van|rv|boat|cabin|shed|ute)\s*\d*$/i, // "rig1", "van2"
  /^[a-z]\1{2,}$/i,                         // repeated chars: "aaa", "zzz"
  /^(qwerty|asdf|zxcv|1234|abcd)/i,         // keyboard mash
  /^\d+$/,                                   // all numbers
];

export function isLazyRigName(name: string): boolean {
  const trimmed = name.trim().toLowerCase();
  if (trimmed.length < 3) return true;
  return LAZY_NAME_PATTERNS.some((re) => re.test(trimmed));
}

// Returns true if the name is the auto-generated spec string (user didn't bother naming)
export function isAutoGeneratedName(name: string): boolean {
  return name.includes(" · ");
}

// ── Watt-style name suggestions ───────────────────────────────────────────────
// Generates personality-driven name suggestions based on rig context
export interface WattNameSuggestion {
  name: string;
  vibe: string; // short descriptor of the vibe
}

export function generateWattNameSuggestions(
  systemType: SystemType | null,
  vehicleMake: string | null,
  vehicleModel: string | null,
  powerIntent: PowerIntent | null,
  locationName: string | null,
): WattNameSuggestion[] {
  const suggestions: WattNameSuggestion[] = [];

  // Vehicle-based suggestions
  if (vehicleMake) {
    const make = vehicleMake.trim();
    const model = vehicleModel?.trim();
    if (model) {
      suggestions.push({ name: `The ${model}`, vibe: "classic" });
    }
    suggestions.push({ name: `${make} Build`, vibe: "practical" });
  }

  // Location-based
  if (locationName) {
    const place = locationName.split(",")[0].trim();
    if (place && place.length > 2) {
      suggestions.push({ name: `${place} Runner`, vibe: "local" });
    }
  }

  // Power intent + type combos
  const typeVibes: Record<string, WattNameSuggestion[]> = {
    van: [
      { name: "The Wanderer", vibe: "adventurous" },
      { name: "Weekend Warrior", vibe: "weekend" },
      { name: "Stealth Mode", vibe: "urban" },
      { name: "The Nomad", vibe: "full-time" },
      { name: "Blue Horizon", vibe: "scenic" },
    ],
    rv: [
      { name: "Home on Wheels", vibe: "full-time" },
      { name: "The Mothership", vibe: "big rig" },
      { name: "Road King", vibe: "touring" },
      { name: "The Cruiser", vibe: "relaxed" },
    ],
    cabin: [
      { name: "The Retreat", vibe: "peaceful" },
      { name: "Bush Base", vibe: "rugged" },
      { name: "Mountain Hideout", vibe: "remote" },
      { name: "Off-Grid HQ", vibe: "practical" },
    ],
    marine: [
      { name: "Sea Legs", vibe: "sailing" },
      { name: "Blue Water", vibe: "offshore" },
      { name: "The Cruiser", vibe: "coastal" },
      { name: "Horizon Chaser", vibe: "adventurous" },
    ],
    shed: [
      { name: "The Workshop", vibe: "practical" },
      { name: "Power HQ", vibe: "functional" },
      { name: "The Lab", vibe: "tinkerer" },
      { name: "Off-Grid Workshop", vibe: "working" },
    ],
    ute: [
      { name: "Work Horse", vibe: "hardworking" },
      { name: "The Rig", vibe: "outback" },
      { name: "Canopy Build", vibe: "practical" },
      { name: "Dust Runner", vibe: "outback" },
    ],
  };

  const typeSuggestions = typeVibes[systemType ?? "van"] ?? typeVibes.van;

  // Prioritise based on power intent
  if (powerIntent === "full-off-grid") {
    suggestions.push({ name: "Off-Grid HQ", vibe: "full-time" });
    suggestions.push({ name: "The Mothership", vibe: "big build" });
  } else if (powerIntent === "dc-only") {
    suggestions.push({ name: "Weekend Warrior", vibe: "weekend" });
  }

  suggestions.push(...typeSuggestions);

  // Deduplicate and return top 4
  const seen = new Set<string>();
  return suggestions.filter((s) => {
    if (seen.has(s.name)) return false;
    seen.add(s.name);
    return true;
  }).slice(0, 4);
}