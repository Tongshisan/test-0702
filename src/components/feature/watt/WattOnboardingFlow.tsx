/**
 * WattOnboardingFlow v3 — Conversational rig builder with self-intro + name capture
 *
 * Flow:
 *   1. Watt self-intro (who she is, what she can do, where to find her) — Continue chips
 *   2. Community story — pillar-matched, rotates — Continue chip
 *   3. "We helped them. Now it's your turn." bridge
 *   4. Build type selection
 *   5. Name your rig (with fuzzy logic for garbage input)
 *   6. Pick your loads
 *   7. The Aha! — real sizing result as a chat card
 *   8. Save → intent-matched destination (planning→/loads, building→/build-hub, living→/)
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCountUp } from "@/hooks/useCountUp";
import CelebrationBurst from "@/components/base/CelebrationBurst";
import {
  OffGridSystem, LocationProfile, generateId, SYSTEM_TYPE_META,
  upsertSystemAsync, upsertLocationProfileAsync, setActiveSystemId,
} from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ─────────────────────────────────────────────────────────────────────
type FlowStep = "watt-intro" | "story" | "type" | "name" | "loads" | "sizing" | "result";

interface ChatMessage {
  id: string;
  role: "watt" | "user";
  content: string;
  ts: number;
}

interface BuildTypeOption {
  id: OffGridSystem["type"];
  label: string;
  icon: string;
  emoji: string;
  desc: string;
}

interface RegionOption {
  id: string;
  label: string;
  flag: string;
  sunHours: number;
  lat: number;
  lon: number;
  country: string;
}

interface QuickLoad {
  id: string;
  label: string;
  icon: string;
  watts: number;
  hours: number;
  isAc: boolean;
}

// ── Default loads pre-selection ───────────────────────────────────────────────
const DEFAULT_LOADS_BY_TYPE: Record<string, string[]> = {
  van:    ["fridge", "lights", "phone"],
  rv:     ["fridge", "lights", "tv"],
  cabin:  ["fridge", "lights", "router"],
  marine: ["fridge", "nav", "lights"],
  shed:   ["lights", "grinder", "compressor"],
  ute:    ["fridge", "lights", "phone"],
};

// ── Data ──────────────────────────────────────────────────────────────────────
const BUILD_TYPES: BuildTypeOption[] = [
  { id: "van",    label: "Van / Campervan", icon: "ri-car-line",     emoji: "🚐", desc: "Weekend trips to full-time van life" },
  { id: "rv",     label: "Caravan / RV",    icon: "ri-caravan-line", emoji: "🏕️", desc: "Touring caravan or motorhome" },
  { id: "cabin",  label: "Off-Grid Cabin",  icon: "ri-home-3-line",  emoji: "🏡", desc: "Remote cabin or tiny home" },
  { id: "marine", label: "Boat / Marine",   icon: "ri-ship-line",    emoji: "⛵", desc: "Sailing yacht or powerboat" },
  { id: "shed",   label: "Shed / Workshop", icon: "ri-tools-line",   emoji: "🔧", desc: "Workshop or studio power" },
  { id: "ute",    label: "4WD / Ute",       icon: "ri-truck-line",   emoji: "🛻", desc: "Canopy or tray setup" },
];

const REGIONS: RegionOption[] = [
  { id: "au-east",  label: "East Coast Australia", flag: "🇦🇺", sunHours: 5.2, lat: -33.87, lon: 151.21, country: "AU" },
  { id: "au-west",  label: "Western Australia",    flag: "🇦🇺", sunHours: 6.1, lat: -31.95, lon: 115.86, country: "AU" },
  { id: "au-north", label: "Northern Australia",   flag: "🇦🇺", sunHours: 6.8, lat: -12.46, lon: 130.85, country: "AU" },
  { id: "au-vic",   label: "Victoria / TAS",       flag: "🇦🇺", sunHours: 4.8, lat: -37.8,  lon: 144.96, country: "AU" },
  { id: "uk",       label: "UK & Ireland",         flag: "🇬🇧", sunHours: 3.2, lat: 51.5,   lon: -0.12,  country: "UK" },
  { id: "eu-west",  label: "Western Europe",       flag: "🇪🇺", sunHours: 4.1, lat: 48.8,   lon: 2.35,   country: "EU" },
  { id: "eu-south", label: "Southern Europe",      flag: "🇪🇺", sunHours: 5.9, lat: 40.42,  lon: -3.70,  country: "EU" },
  { id: "us-west",  label: "US West Coast",        flag: "🇺🇸", sunHours: 5.8, lat: 34.0,   lon: -118.2, country: "US" },
  { id: "us-east",  label: "US East Coast",        flag: "🇺🇸", sunHours: 4.5, lat: 40.7,   lon: -74.0,  country: "US" },
  { id: "nz",       label: "New Zealand",          flag: "🇳🇿", sunHours: 4.9, lat: -36.85, lon: 174.76, country: "NZ" },
  { id: "other",    label: "Somewhere else",       flag: "🌍", sunHours: 5.0, lat: 0,      lon: 0,      country: "" },
];
void REGIONS;

const LOADS_BY_TYPE: Record<string, QuickLoad[]> = {
  van: [
    { id: "fridge",    label: "Fridge",           icon: "ri-fridge-line",        watts: 60,   hours: 24,  isAc: false },
    { id: "lights",    label: "LED Lights",        icon: "ri-lightbulb-line",     watts: 15,   hours: 6,   isAc: false },
    { id: "laptop",    label: "Laptop",            icon: "ri-computer-line",      watts: 50,   hours: 4,   isAc: true  },
    { id: "phone",     label: "Phone Charger",     icon: "ri-smartphone-line",    watts: 10,   hours: 3,   isAc: false },
    { id: "pump",      label: "Water Pump",        icon: "ri-drop-line",          watts: 40,   hours: 1,   isAc: false },
    { id: "fan",       label: "Ventilation Fan",   icon: "ri-temp-cold-line",     watts: 25,   hours: 8,   isAc: false },
    { id: "tv",        label: "TV / Monitor",      icon: "ri-tv-line",            watts: 80,   hours: 3,   isAc: true  },
    { id: "heater",    label: "Diesel Heater",     icon: "ri-fire-line",          watts: 30,   hours: 6,   isAc: false },
    { id: "airfryer",  label: "Air Fryer",         icon: "ri-restaurant-2-line",  watts: 1400, hours: 0.5, isAc: true  },
    { id: "coffee",    label: "Coffee Machine",    icon: "ri-cup-line",           watts: 1200, hours: 0.3, isAc: true  },
  ],
  rv: [
    { id: "fridge",    label: "Fridge",          icon: "ri-fridge-line",      watts: 80,  hours: 24, isAc: false },
    { id: "lights",    label: "LED Lights",       icon: "ri-lightbulb-line",   watts: 25,  hours: 6,  isAc: false },
    { id: "tv",        label: "TV / Monitor",     icon: "ri-tv-line",          watts: 100, hours: 4,  isAc: true  },
    { id: "ac",        label: "Air Con",          icon: "ri-temp-cold-line",   watts: 800, hours: 3,  isAc: true  },
    { id: "pump",      label: "Water Pump",       icon: "ri-drop-line",        watts: 40,  hours: 2,  isAc: false },
    { id: "microwave", label: "Microwave",        icon: "ri-restaurant-line",  watts: 900, hours: 0.5,isAc: true  },
    { id: "laptop",    label: "Laptop",           icon: "ri-computer-line",    watts: 50,  hours: 4,  isAc: true  },
    { id: "heater",    label: "Diesel Heater",    icon: "ri-fire-line",        watts: 30,  hours: 6,  isAc: false },
  ],
  cabin: [
    { id: "fridge",   label: "Fridge",           icon: "ri-fridge-line",      watts: 100, hours: 24, isAc: false },
    { id: "lights",   label: "LED Lights",        icon: "ri-lightbulb-line",   watts: 40,  hours: 8,  isAc: false },
    { id: "hotwater", label: "Hot Water",         icon: "ri-drop-line",        watts: 1200,hours: 2,  isAc: true  },
    { id: "washing",  label: "Washing Machine",   icon: "ri-t-shirt-line",     watts: 300, hours: 1,  isAc: true  },
    { id: "tv",       label: "TV / Monitor",      icon: "ri-tv-line",          watts: 100, hours: 4,  isAc: true  },
    { id: "router",   label: "Router / WiFi",     icon: "ri-wifi-line",        watts: 20,  hours: 24, isAc: false },
    { id: "tools",    label: "Power Tools",       icon: "ri-tools-line",       watts: 500, hours: 1,  isAc: true  },
    { id: "pump",     label: "Water Pump",        icon: "ri-drop-line",        watts: 60,  hours: 3,  isAc: false },
  ],
  marine: [
    { id: "fridge",     label: "Fridge",          icon: "ri-fridge-line",      watts: 60,  hours: 24, isAc: false },
    { id: "nav",        label: "Navigation",       icon: "ri-compass-3-line",   watts: 40,  hours: 8,  isAc: false },
    { id: "lights",     label: "LED Lights",       icon: "ri-lightbulb-line",   watts: 20,  hours: 8,  isAc: false },
    { id: "vhf",        label: "VHF Radio",        icon: "ri-radio-line",       watts: 25,  hours: 8,  isAc: false },
    { id: "autopilot",  label: "Autopilot",        icon: "ri-steering-2-line",  watts: 50,  hours: 12, isAc: false },
    { id: "watermaker", label: "Watermaker",       icon: "ri-drop-line",        watts: 400, hours: 2,  isAc: true  },
    { id: "windlass",   label: "Anchor Windlass",  icon: "ri-anchor-line",      watts: 800, hours: 0.5,isAc: true  },
    { id: "bilge",      label: "Bilge Pump",       icon: "ri-water-flash-line", watts: 60,  hours: 1,  isAc: false },
  ],
  shed: [
    { id: "lights",     label: "LED Lights",       icon: "ri-lightbulb-line",   watts: 30,  hours: 6,  isAc: false },
    { id: "grinder",    label: "Angle Grinder",    icon: "ri-hammer-line",      watts: 800, hours: 1,  isAc: true  },
    { id: "compressor", label: "Air Compressor",   icon: "ri-windy-line",       watts: 1500,hours: 0.5,isAc: true  },
    { id: "charger",    label: "Battery Charger",  icon: "ri-battery-charge-line",watts:300,hours: 4,  isAc: true  },
    { id: "welder",     label: "Welder",           icon: "ri-flashlight-line",  watts: 2000,hours: 0.5,isAc: true  },
    { id: "radio",      label: "Workshop Radio",   icon: "ri-radio-line",       watts: 20,  hours: 6,  isAc: false },
    { id: "camera",     label: "Security Camera",  icon: "ri-camera-line",      watts: 10,  hours: 24, isAc: false },
    { id: "fan",        label: "Exhaust Fan",       icon: "ri-temp-cold-line",   watts: 40,  hours: 4,  isAc: false },
  ],
  ute: [
    { id: "fridge",     label: "Fridge",           icon: "ri-fridge-line",      watts: 60,  hours: 24, isAc: false },
    { id: "lights",     label: "LED Lights",        icon: "ri-lightbulb-line",   watts: 20,  hours: 6,  isAc: false },
    { id: "compressor", label: "Air Compressor",    icon: "ri-windy-line",       watts: 800, hours: 0.5,isAc: true  },
    { id: "laptop",     label: "Laptop",            icon: "ri-computer-line",    watts: 50,  hours: 4,  isAc: true  },
    { id: "phone",      label: "Phone Charger",     icon: "ri-smartphone-line",  watts: 10,  hours: 3,  isAc: false },
    { id: "uhf",        label: "UHF Radio",         icon: "ri-radio-line",       watts: 25,  hours: 8,  isAc: false },
    { id: "winch",      label: "Winch",             icon: "ri-anchor-line",      watts: 2000,hours: 0.3,isAc: true  },
    { id: "fan",        label: "Ventilation Fan",   icon: "ri-temp-cold-line",   watts: 25,  hours: 6,  isAc: false },
  ],
};

// ── Watt's story pool ─────────────────────────────────────────────────────────
interface WattStory {
  id: string;
  pillar: "planning" | "building" | "living" | "any";
  person: string;
  detail: string;
  outcome: string;
}

const WATT_STORY_POOL: WattStory[] = [
  { id: "dave-cable",    pillar: "building", person: "Dave M.",  detail: "had been running 6mm² cable on a 30A MPPT output for 312 days — warm to the touch", outcome: "ordered the right cable before it became a fire" },
  { id: "tom-overspec",  pillar: "planning", person: "Tom",      detail: "was about to spend £4,200 on a system that wouldn\'t have powered his kettle", outcome: "caught it before he ordered a single thing" },
  { id: "jess-earth",    pillar: "building", person: "Jess",     detail: "was about to crimp her earth cable to the chassis without a fuse", outcome: "caught it on the safety checklist before she switched anything on" },
  { id: "ange-fridge",   pillar: "living",   person: "Ange",     detail: "kept waking up to a flat battery — her fridge was cycling hard at 3am", outcome: "fixed the load schedule and hasn\'t had a flat battery since" },
  { id: "pete-campsite", pillar: "living",   person: "Pete",     detail: "drove 600km to a campsite that had 2 hours of usable sun — his system needed 5", outcome: "now checks solar viability before every trip" },
  { id: "priya-reddit",  pillar: "planning", person: "Priya",    detail: "got 12 different answers on Reddit — none matched her actual rig", outcome: "sized her system against her real loads in one session" },
  { id: "callum-cable",  pillar: "building", person: "Callum",   detail: "was running a 2000W inverter on 6mm² DC cable — it would have melted under load", outcome: "upsized to 35mm² before his first trip" },
  { id: "mel-panels",    pillar: "living",   person: "Mel",      detail: "had 400W of panels facing east — losing 40% of her yield every afternoon", outcome: "reoriented one panel and gained back 180Wh a day" },
];

// ── Intent-aware intro lines ──────────────────────────────────────────────────
const INTENT_INTRO_LINES: Record<string, string[]> = {
  planning: [
    "Hey — I'm Watt.",
    "I'm an AI built specifically for off-grid solar. I know battery chemistry, cable sizing, MPPT programming, and what goes wrong before you spend a cent.",
    "I see you're in planning mode — that's the best place to start. Most expensive mistakes happen before a single cable is cut.",
    "To size your system properly, I need to understand your rig. Let's do that now — it takes about 60 seconds.",
  ],
  building: [
    "Hey — I'm Watt.",
    "I'm an AI built for off-grid solar. I know wiring, fuse sizing, earthing, MPPT programming — and the mistakes that cause fires.",
    "I see you're mid-build. Good timing — most wiring errors are caught before commissioning, not after.",
    "To check your build properly, I need to know what you're working with. Let's get that sorted.",
  ],
  living: [
    "Hey — I'm Watt.",
    "I'm an AI built for off-grid solar. I track SOC, spot anomalies, check campsite solar viability, and tell you when something's off.",
    "I see you're already living with your system — that's where I'm most useful. Real data, real answers, no guessing.",
    "To help you on the road, I need to know your setup. Tell me about your rig and I'll start making sense of it.",
  ],
};

const INTENT_RETURNING_MESSAGE: Record<string, string> = {
  planning: "Back again — still planning? Let's pick up where we left off.",
  building: "Back again — how's the build going? What are we checking today?",
  living: "Back again — how's the rig running? What do you need?",
};

const INTENT_BRIDGE_MESSAGE: Record<string, string> = {
  planning: "But before I can size your system, I need to understand what you have. So — what are we working with?",
  building: "But before I can check your build, I need to know what you're working with. So — what's the rig?",
  living: "But before I can help you on the road, I need to know your setup. So — what are we working with?",
};

function pickWattStory(intent: string): WattStory {
  const TOLD_KEY = "watt_told_stories_v3";
  try {
    const told: string[] = safeParseJson(localStorage.getItem(TOLD_KEY), [] as string[]);
    const pillarMatch = WATT_STORY_POOL.filter(
      (s) => (s.pillar === intent || s.pillar === "any") && !told.includes(s.id)
    );
    const anyUntold = WATT_STORY_POOL.filter((s) => !told.includes(s.id));
    const pool = pillarMatch.length > 0 ? pillarMatch : anyUntold.length > 0 ? anyUntold : WATT_STORY_POOL;
    const story = pool[Math.floor(Math.random() * pool.length)];
    const updated = [story.id, ...told.filter((id) => id !== story.id)].slice(0, 8);
    localStorage.setItem(TOLD_KEY, JSON.stringify(updated));
    return story;
  } catch {
    return WATT_STORY_POOL[0];
  }
}

// ── Fuzzy name logic ──────────────────────────────────────────────────────────
const FALLBACK_NAMES = [
  "Nomad", "Wanderer", "The Beast", "Dusty", "Rusty", "Rover",
  "Sundowner", "Drifter", "Outback", "Horizon", "Solstice", "Meridian",
];

function isGarbageName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 2) return true;
  // All same character
  if (/^(.)\1+$/.test(trimmed)) return true;
  // Keyboard mash — too many consecutive consonants or no vowels
  const vowels = (trimmed.match(/[aeiouAEIOU]/g) ?? []).length;
  if (trimmed.length > 3 && vowels === 0) return true;
  // Random chars — high ratio of non-alphanumeric
  const nonAlpha = (trimmed.match(/[^a-zA-Z0-9\s\-']/g) ?? []).length;
  if (nonAlpha / trimmed.length > 0.4) return true;
  return false;
}

function sanitizeName(raw: string): { name: string; wasFuzzy: boolean } {
  const trimmed = raw.trim();
  if (isGarbageName(trimmed)) {
    const fallback = FALLBACK_NAMES[Math.floor(Math.random() * FALLBACK_NAMES.length)];
    return { name: fallback, wasFuzzy: true };
  }
  // Capitalise first letter of each word
  const cleaned = trimmed.replace(/\b\w/g, (c) => c.toUpperCase());
  return { name: cleaned, wasFuzzy: false };
}

// ── Intent → destination mapping ─────────────────────────────────────────────
const INTENT_DESTINATIONS: Record<string, string> = {
  planning: "/rigs",
  building: "/build-hub",
  living:   "/",
};

// ── Sizing math ───────────────────────────────────────────────────────────────
function calculateSizing(loads: QuickLoad[], sunHours: number, type: OffGridSystem["type"]) {
  const dailyWh = loads.reduce((sum, l) => sum + l.watts * l.hours, 0);
  const systemVoltage = type === "cabin" ? 24 : 12;
  const batteryAh = Math.ceil((dailyWh * 2) / (systemVoltage * 0.90));
  const solarW = Math.ceil(dailyWh / (sunHours * 0.80));
  return { dailyWh, batteryAh, solarW, systemVoltage, sunHours };
}

// ── Count-up number ───────────────────────────────────────────────────────────
function AnimatedNumber({ value, unit }: { value: number; unit: string }) {
  const animated = useCountUp(value, 1000);
  return <span>{animated}{unit}</span>;
}

// ── Main component ────────────────────────────────────────────────────────────
interface Props {
  onClose?: () => void;
  intent?: string;
}

export default function WattOnboardingFlow({ onClose, intent = "planning" }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [step, setStep] = useState<FlowStep>("watt-intro");
  const [selectedType, setSelectedType] = useState<OffGridSystem["type"] | null>(null);
  const [rigName, setRigName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [selectedRegion] = useState<RegionOption>({ id: "global", label: "your region", flag: "🌍", sunHours: 5.0, lat: 0, lon: 0, country: "" });
  const [selectedLoads, setSelectedLoads] = useState<Set<string>>(new Set());
  const [sizing, setSizing] = useState<ReturnType<typeof calculateSizing> | null>(null);
  const [saving, setSaving] = useState(false);
  const [wattTyping, setWattTyping] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  // Intro flow state — "Continue →" chips
  const [introPhase, setIntroPhase] = useState<"self-intro" | "story" | "bridge" | "done">("self-intro");
  const [introReady, setIntroReady] = useState(false); // true when Continue chip should show

  const wattStory = useMemo(() => pickWattStory(intent), [intent]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const addWattMessage = useCallback((content: string, delay = 600) => {
    setWattTyping(true);
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        setWattTyping(false);
        setMessages((prev) => [...prev, {
          id: `watt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          role: "watt",
          content,
          ts: Date.now(),
        }]);
        resolve();
      }, delay);
    });
  }, []);

  const addUserMessage = useCallback((content: string) => {
    setMessages((prev) => [...prev, {
      id: `user_${Date.now()}`,
      role: "user",
      content,
      ts: Date.now(),
    }]);
  }, []);

  // ── Phase 1: Watt self-intro ──────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const hasMetUser = localStorage.getItem("watt_has_met_user_v3") === "1";

    async function runSelfIntro() {
      if (hasMetUser) {
        // Returning user — intent-aware greeting
        if (cancelled) return;
        const returningMsg = INTENT_RETURNING_MESSAGE[intent] ?? INTENT_RETURNING_MESSAGE.planning;
        await addWattMessage(returningMsg, 400);
        setStep("type");
        return;
      }

      // Self-intro messages — intent-matched, short, punchy, one at a time
      const introLines = INTENT_INTRO_LINES[intent] ?? INTENT_INTRO_LINES.planning;

      for (let i = 0; i < introLines.length; i++) {
        if (cancelled) return;
        await addWattMessage(introLines[i], i === 0 ? 400 : 700 + i * 80);
        if (i < introLines.length - 1) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }

      if (cancelled) return;
      setIntroReady(true); // Show "Continue →" chip
    }

    runSelfIntro();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
  }, [messages, wattTyping]);

  // Focus name input when it appears
  useEffect(() => {
    if (step === "name") {
      setTimeout(() => nameInputRef.current?.focus(), 300);
    }
  }, [step]);

  // ── Continue chip handlers ────────────────────────────────────────────────
  const handleContinueFromIntro = useCallback(async () => {
    setIntroReady(false);
    setIntroPhase("story");
    addUserMessage("Continue →");

    // Community story
    await addWattMessage(`Before we start — let me tell you about ${wattStory.person}.`, 500);
    await new Promise((r) => setTimeout(r, 300));
    await addWattMessage(`${wattStory.person} ${wattStory.detail}.`, 700);
    await new Promise((r) => setTimeout(r, 400));
    await addWattMessage(`They ${wattStory.outcome}.`, 600);
    await new Promise((r) => setTimeout(r, 300));

    setIntroPhase("bridge");
    setIntroReady(true);
  }, [wattStory, addUserMessage, addWattMessage]);

  const handleContinueFromStory = useCallback(async () => {
    setIntroReady(false);
    setIntroPhase("done");
    addUserMessage("That\'s me →");

    await addWattMessage("We helped them. Now it\'s your turn.", 400);
    await new Promise((r) => setTimeout(r, 300));

    // Intent-aware bridge message
    const bridgeMsg = INTENT_BRIDGE_MESSAGE[intent] ?? INTENT_BRIDGE_MESSAGE.planning;
    await addWattMessage(bridgeMsg, 600);

    localStorage.setItem("watt_has_met_user_v3", "1");
    setStep("type");
  }, [addUserMessage, addWattMessage, intent]);

  // ── Build type selection ──────────────────────────────────────────────────
  const handleTypeSelect = useCallback((bt: BuildTypeOption) => {
    setSelectedType(bt.id);
    const defaults = DEFAULT_LOADS_BY_TYPE[bt.id] ?? DEFAULT_LOADS_BY_TYPE.van;
    const available = (LOADS_BY_TYPE[bt.id] ?? LOADS_BY_TYPE.van).map((l) => l.id);
    const toSelect = defaults.filter((id) => available.includes(id)).slice(0, 3);
    setSelectedLoads(new Set(toSelect));
    addUserMessage(`${bt.emoji} ${bt.label}`);
    addWattMessage(`Nice — ${bt.label.split(" / ")[0]} build. What do you want to call it?`, 500);
    setStep("name");
  }, [addUserMessage, addWattMessage]);

  // ── Name step ────────────────────────────────────────────────────────────
  const handleNameSubmit = useCallback(() => {
    const raw = nameInput.trim();
    if (!raw) return;
    const { name, wasFuzzy } = sanitizeName(raw);
    setRigName(name);
    addUserMessage(`"${raw}"`);

    if (wasFuzzy) {
      addWattMessage(`Ha — I\'ll call it "${name}" for now. You can rename it any time.`, 500);
    } else {
      addWattMessage(`"${name}" — love it.`, 400);
    }

    setTimeout(async () => {
      await addWattMessage("What do you want to run? Pick your loads and I\'ll size it. You can set your exact region after.", 600);
      setStep("loads");
    }, wasFuzzy ? 800 : 600);
  }, [nameInput, addUserMessage, addWattMessage]);

  // ── Loads ─────────────────────────────────────────────────────────────────
  const toggleLoad = useCallback((id: string) => {
    setSelectedLoads((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); }
      else if (next.size < 8) { next.add(id); }
      return next;
    });
  }, []);

  const handleLoadsConfirm = useCallback(() => {
    if (selectedLoads.size === 0 || !selectedType) return;
    const loads = (LOADS_BY_TYPE[selectedType] ?? LOADS_BY_TYPE.van).filter((l) => selectedLoads.has(l.id));
    const loadNames = loads.map((l) => l.label).join(", ");
    addUserMessage(`Running: ${loadNames}`);
    setStep("sizing");
    addWattMessage("Running the numbers — daily load, sun hours, 2 days autonomy...", 300);

    setTimeout(async () => {
      const result = calculateSizing(loads, selectedRegion.sunHours, selectedType);
      setSizing(result);
      setStep("result");
      setCelebrate(true);
      await addWattMessage(`Here\'s the deal for "${rigName}" — based on ${loads.length} loads:`, 1800);
      await addWattMessage("Real numbers, not padded guesses. Save it free — no card, no trial — and I\'ll track everything for you.", 900);
    }, 1800);
  }, [selectedLoads, selectedType, selectedRegion, rigName, addUserMessage, addWattMessage]);

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSaveRig = useCallback(async () => {
    if (!sizing || !selectedType) return;
    const destination = INTENT_DESTINATIONS[intent] ?? "/rigs";

    if (!user) {
      navigate(`/auth?intent=new-build&returnTo=${encodeURIComponent(destination)}`);
      onClose?.();
      return;
    }

    setSaving(true);
    try {
      const systemId = generateId("sys");
      const locId = generateId("loc");
      const now = new Date().toISOString();
      const meta = SYSTEM_TYPE_META[selectedType];
      const loads = (LOADS_BY_TYPE[selectedType] ?? LOADS_BY_TYPE.van).filter((l) => selectedLoads.has(l.id));

      const system: OffGridSystem = {
        id: systemId, name: rigName, type: selectedType, color: meta.color,
        voltage: (sizing.systemVoltage) as OffGridSystem["voltage"],
        powerMode: "ac-dc", vehicleMake: null, vehicleModel: null, vehicleYear: null,
        vehicleColor: null, alternator: null,
        existingComponents: {
          battery: { brand: "Recommended", model: `${sizing.batteryAh}Ah LiFePO4`, ah: sizing.batteryAh, qty: 1, chemistry: "lifepo4", voltageV: sizing.systemVoltage },
          panels: { brand: "Recommended", model: `${sizing.solarW}W Array`, watts: sizing.solarW, qty: 1, voc: null, isc: null },
          inverter: null, mppt: null, dcdc: null,
        },
        locationProfileIds: [locId], activeLocationProfileId: locId,
        photoUrl: null, sortOrder: 0, buildStatus: "planning", primaryUse: "weekend",
        locationHint: null, autonomyDays: 2, createdAt: now, updatedAt: now,
      };

      const location: LocationProfile = {
        id: locId, systemId, name: "Home Base",
        locationName: selectedRegion.label,
        lat: selectedRegion.lat || null, lon: selectedRegion.lon || null,
        country: selectedRegion.country,
        selectedSeasons: ["summer", "autumn", "winter", "spring"],
        avgSunHours: selectedRegion.sunHours, tilt: 15, roofDirection: 0,
        shadeRisk: "medium", selectedMount: "roof_fixed", selectedCharging: ["solar"],
        installationZones: [], autonomyDays: 2, createdAt: now, updatedAt: now,
      };

      await upsertSystemAsync(system);
      await upsertLocationProfileAsync(location);
      setActiveSystemId(systemId);

      const loadProfile = {
        setupId: systemId,
        dcLoads: loads.filter((l) => !l.isAc).map((l) => ({ id: generateId("load"), name: l.label, watts: l.watts, hoursPerDay: l.hours, qty: 1, enabled: true, loadCycle: null, peakWatts: null, notes: null })),
        acLoads: loads.filter((l) => l.isAc).map((l) => ({ id: generateId("load"), name: l.label, watts: l.watts, hoursPerDay: l.hours, qty: 1, enabled: true, loadCycle: null, peakWatts: null, notes: null })),
      };
      try {
        const existing = safeParseJson(localStorage.getItem("offgrid_load_profiles"), [] as unknown[]);
        existing.push(loadProfile);
        localStorage.setItem("offgrid_load_profiles", JSON.stringify(existing));
      } catch { /* ignore */ }

      // Store arrival message for destination page to pick up
      try {
        sessionStorage.setItem("watt_arrival_name", rigName);
        sessionStorage.setItem("watt_arrival_intent", intent);
        sessionStorage.setItem("watt_arrival_destination", destination);
      } catch { /* ignore */ }

      setSaving(false);
      onClose?.();
      navigate(destination);
    } catch {
      setSaving(false);
    }
  }, [sizing, selectedType, selectedRegion, selectedLoads, rigName, user, navigate, onClose, intent]);

  const handlePreviewDashboard = useCallback(() => {
    if (!sizing || !selectedType) return;
    const loads = (LOADS_BY_TYPE[selectedType] ?? LOADS_BY_TYPE.van)
      .filter((l) => selectedLoads.has(l.id))
      .map((l) => ({ id: l.id, label: l.label, watts: l.watts, hours: l.hours, isAc: l.isAc }));

    const wattData = {
      name: rigName, type: selectedType,
      region: { label: selectedRegion.label, sunHours: selectedRegion.sunHours, lat: selectedRegion.lat, lon: selectedRegion.lon, country: selectedRegion.country },
      loads, sizing,
    };

    try {
      sessionStorage.setItem("watt_preview_data", JSON.stringify(wattData));
      sessionStorage.setItem("watt_preview_active", "1");
    } catch { /* ignore */ }

    onClose?.();
    // Preview goes to intent-matched destination too
    const destination = INTENT_DESTINATIONS[intent] ?? "/rigs";
    navigate(`${destination}?preview=true`);
  }, [sizing, selectedType, selectedRegion, selectedLoads, rigName, navigate, onClose, intent]);

  const quickLoads = selectedType ? (LOADS_BY_TYPE[selectedType] ?? LOADS_BY_TYPE.van) : [];

  // ── Render helpers ──────────────────────────────────────────────────────────
  const renderWattAvatar = () => (
    <div className="w-7 h-7 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
      style={{ background: "linear-gradient(135deg, var(--color-build) 0%, #1a5c3a 100%)" }}>
      <i className="ri-robot-line text-xs text-white" />
    </div>
  );

  const renderWattBubble = (content: string) => (
    <div
      className="px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-line max-w-[85%]"
      style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.85)", borderRadius: "4px 18px 18px 18px" }}
    >
      {content}
    </div>
  );

  const renderUserBubble = (content: string) => (
    <div
      className="px-4 py-3 rounded-2xl text-sm leading-relaxed max-w-[85%]"
      style={{ background: "var(--color-build)", color: "white", borderRadius: "18px 4px 18px 18px" }}
    >
      {content}
    </div>
  );

  // Destination label for CTA
  const destinationLabel: Record<string, string> = {
    planning: "Take me to the load calculator",
    building: "Take me to the build guide",
    living:   "Take me to my dashboard",
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full min-h-0">
      <CelebrationBurst trigger={celebrate} onComplete={() => setCelebrate(false)} />

      {/* Chat messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3 min-h-0">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} gap-2`}>
            {msg.role === "watt" && renderWattAvatar()}
            {msg.role === "watt" ? renderWattBubble(msg.content) : renderUserBubble(msg.content)}
          </div>
        ))}

        {/* Result card */}
        {step === "result" && sizing && (
          <div className="flex justify-start gap-2">
            {renderWattAvatar()}
            <div className="flex-1 flex flex-col gap-2" style={{ maxWidth: "calc(100% - 2.5rem)" }}>
              <div
                className="w-full rounded-2xl overflow-hidden"
                style={{ border: "1px solid rgba(34,197,94,0.25)", background: "rgba(34,197,94,0.06)" }}
              >
                {/* Header */}
                <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid rgba(34,197,94,0.15)" }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.15)" }}>
                    <i className="ri-check-double-line text-xs" style={{ color: "var(--color-success)" }} />
                  </div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>System sized — {rigName}</p>
                </div>
                {/* Plain-English translation */}
                <div className="px-4 py-2.5" style={{ borderBottom: "1px solid rgba(34,197,94,0.12)", background: "rgba(34,197,94,0.04)" }}>
                  <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.7)" }}>
                    {(() => {
                      const days = Math.floor((sizing.batteryAh * sizing.systemVoltage * 0.90) / sizing.dailyWh);
                      return `That\'s enough to run your loads for ${days} day${days !== 1 ? "s" : ""} without any sun.`;
                    })()}
                  </p>
                </div>
                {/* Metrics */}
                <div className="grid grid-cols-3 gap-0">
                  {[
                    { icon: "ri-battery-line", value: sizing.batteryAh, unit: "Ah", sub: "LiFePO4" },
                    { icon: "ri-sun-line", value: sizing.solarW, unit: "W", sub: "array" },
                    { icon: "ri-flashlight-line", value: sizing.dailyWh >= 1000 ? Math.round(sizing.dailyWh / 100) / 10 : sizing.dailyWh, unit: sizing.dailyWh >= 1000 ? "kWh" : "Wh", sub: "per day" },
                  ].map((m, i) => (
                    <div key={i} className="flex flex-col items-center py-5 px-3 text-center" style={{ borderRight: i < 2 ? "1px solid rgba(34,197,94,0.12)" : "none" }}>
                      <i className={`${m.icon} text-base mb-1.5`} style={{ color: "var(--color-success)" }} />
                      <p className="text-xl font-black text-white">
                        <AnimatedNumber value={m.value} unit={m.unit} />
                      </p>
                      <p className="text-[10px] opacity-40 text-white mt-0.5">{m.sub}</p>
                    </div>
                  ))}
                </div>
                {/* Rename field */}
                <div className="px-4 py-2.5" style={{ borderTop: "1px solid rgba(34,197,94,0.12)", borderBottom: "1px solid rgba(34,197,94,0.12)" }}>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.4)" }}>Name:</span>
                    <input
                      type="text"
                      value={rigName}
                      onChange={(e) => setRigName(e.target.value)}
                      className="flex-1 px-2 py-1 rounded-lg text-xs outline-none"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "white" }}
                      maxLength={40}
                    />
                  </div>
                </div>
                {/* CTAs */}
                <div className="px-4 py-3 flex flex-col gap-2" style={{ borderTop: "1px solid rgba(34,197,94,0.15)" }}>
                  <button
                    onClick={handleSaveRig}
                    disabled={saving}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all disabled:opacity-60 whitespace-nowrap"
                    style={{ background: "var(--color-success)", color: "white" }}
                  >
                    {saving ? <><i className="ri-loader-4-line animate-spin" /> Saving...</> : <><i className="ri-save-line" /> {destinationLabel[intent] ?? "Save my rig — free"}</>}
                  </button>
                  <button
                    onClick={handlePreviewDashboard}
                    className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all whitespace-nowrap"
                    style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.1)" }}
                  >
                    <i className="ri-eye-line" /> Preview first
                  </button>
                  <p className="text-[9px] text-center" style={{ color: "rgba(255,255,255,0.3)" }}>
                    No credit card · No sneaky trial · 30 seconds
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Watt typing indicator */}
        {wattTyping && (
          <div className="flex items-center gap-2">
            {renderWattAvatar()}
            <div className="flex items-center gap-1 px-4 py-3 rounded-2xl" style={{ background: "rgba(255,255,255,0.06)", borderRadius: "4px 18px 18px 18px" }}>
              {[0, 150, 300].map((delay) => (
                <span key={delay} className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--color-build)", animationDelay: `${delay}ms` }} />
              ))}
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* ── Persistent input area at bottom ─────────────────────────────── */}
      <div className="flex-shrink-0 px-4 py-3" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>

        {/* Continue chip — self-intro phase */}
        {introReady && introPhase === "self-intro" && !wattTyping && (
          <div className="flex flex-col gap-2">
            <button
              onClick={handleContinueFromIntro}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
              style={{ background: "var(--color-build)", color: "white" }}
            >
              <i className="ri-arrow-right-line" />
              Continue — tell me a story
            </button>
          </div>
        )}

        {/* Continue chip — story/bridge phase */}
        {introReady && introPhase === "bridge" && !wattTyping && (
          <div className="flex flex-col gap-2">
            <button
              onClick={handleContinueFromStory}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
              style={{ background: "var(--color-build)", color: "white" }}
            >
              <i className="ri-arrow-right-line" />
              That&apos;s me — let&apos;s go
            </button>
          </div>
        )}

        {/* Waiting for intro to finish */}
        {!introReady && step === "watt-intro" && !wattTyping && introPhase === "self-intro" && (
          <div className="flex items-center justify-center gap-2 py-1">
            <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.2)" }}>Watt is introducing herself...</span>
          </div>
        )}

        {/* Step: type — build type picker */}
        {step === "type" && (
          <div className="grid grid-cols-2 gap-2">
            {BUILD_TYPES.map((bt) => (
              <button
                key={bt.id}
                onClick={() => handleTypeSelect(bt)}
                className="flex items-center gap-2.5 p-3 rounded-xl border text-left cursor-pointer transition-all"
                style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.8)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.1)"; (e.currentTarget as HTMLElement).style.borderColor = "var(--color-build)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.1)"; }}
              >
                <span className="text-lg">{bt.emoji}</span>
                <div>
                  <p className="text-xs font-bold">{bt.label}</p>
                  <p className="text-[10px] opacity-50">{bt.desc}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Step: name — name input */}
        {step === "name" && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)" }}>
              <i className="ri-edit-line text-xs flex-shrink-0" style={{ color: "rgba(255,255,255,0.4)" }} />
              <input
                ref={nameInputRef}
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleNameSubmit(); }}
                placeholder="e.g. Rusty, The Beast, Blue..."
                className="flex-1 bg-transparent text-sm outline-none"
                style={{ color: "rgba(255,255,255,0.85)" }}
                maxLength={40}
              />
            </div>
            <button
              onClick={handleNameSubmit}
              disabled={!nameInput.trim()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all disabled:opacity-40 whitespace-nowrap"
              style={{ background: "var(--color-build)", color: "white" }}
            >
              <i className="ri-arrow-right-line" />
              That&apos;s the one
            </button>
            <button
              onClick={() => {
                const fallback = FALLBACK_NAMES[Math.floor(Math.random() * FALLBACK_NAMES.length)];
                setNameInput(fallback);
              }}
              className="text-[10px] text-center cursor-pointer transition-all"
              style={{ color: "rgba(255,255,255,0.35)" }}
            >
              Suggest a name for me
            </button>
          </div>
        )}

        {/* Step: loads — load picker */}
        {step === "loads" && (
          <div>
            {/* Live sizing preview */}
            {selectedLoads.size > 0 && (
              <div className="mb-3 p-2.5 rounded-xl border" style={{ background: "rgba(34,197,94,0.06)", borderColor: "rgba(34,197,94,0.2)" }}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>Live estimate</span>
                  <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.4)" }}>5.0h sun avg</span>
                </div>
                <div className="flex items-center gap-3 mt-1">
                  {(() => {
                    const loads = (LOADS_BY_TYPE[selectedType ?? "van"] ?? LOADS_BY_TYPE.van).filter((l) => selectedLoads.has(l.id));
                    const dailyWh = loads.reduce((sum, l) => sum + l.watts * l.hours, 0);
                    const systemVoltage = selectedType === "cabin" ? 24 : 12;
                    const batteryAh = Math.ceil((dailyWh * 2) / (systemVoltage * 0.90));
                    const solarW = Math.ceil(dailyWh / (5.0 * 0.80));
                    return (
                      <>
                        <span className="text-xs font-black" style={{ color: "var(--color-success)" }}>{batteryAh}Ah</span>
                        <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.3)" }}>·</span>
                        <span className="text-xs font-black" style={{ color: "var(--color-success)" }}>{solarW}W</span>
                        <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.3)" }}>·</span>
                        <span className="text-xs font-black" style={{ color: "var(--color-success)" }}>{dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(1)}kWh` : `${dailyWh}Wh`}</span>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 mb-3 max-h-40 overflow-y-auto">
              {quickLoads.map((load) => {
                const isSelected = selectedLoads.has(load.id);
                return (
                  <button
                    key={load.id}
                    onClick={() => toggleLoad(load.id)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                    style={{
                      background: isSelected ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.04)",
                      borderColor: isSelected ? "rgba(34,197,94,0.4)" : "rgba(255,255,255,0.08)",
                      color: isSelected ? "var(--color-success)" : "rgba(255,255,255,0.7)",
                    }}
                  >
                    <i className={`${load.icon} text-sm flex-shrink-0`} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{load.label}</p>
                      <p className="text-[9px] opacity-50">{load.watts}W</p>
                    </div>
                    {isSelected && <i className="ri-check-line text-xs ml-auto flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                {selectedLoads.size} of 8 selected
              </span>
              <button
                onClick={handleLoadsConfirm}
                disabled={selectedLoads.size === 0}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all disabled:opacity-40 whitespace-nowrap"
                style={{ background: "var(--color-build)", color: "white" }}
              >
                <i className="ri-magic-line" />
                Size my system
              </button>
            </div>
          </div>
        )}

        {/* Step: sizing */}
        {step === "sizing" && (
          <div className="flex items-center justify-center gap-2 py-2">
            <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-build)" }} />
            <span className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>Crunching the numbers...</span>
          </div>
        )}

        {/* Step: result */}
        {step === "result" && (
          <div className="flex items-center justify-center py-1">
            <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.2)" }}>
              Your system is sized above
            </span>
          </div>
        )}

        {/* Skip option */}
        {step !== "result" && step !== "sizing" && step !== "watt-intro" && (
          <button
            onClick={() => { onClose?.(); }}
            className="text-[10px] w-full text-center cursor-pointer transition-all mt-2"
            style={{ color: "rgba(255,255,255,0.35)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.55)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.35)"; }}
          >
            Skip for now — just browse
          </button>
        )}
      </div>
    </div>
  );
}