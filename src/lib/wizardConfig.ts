/**
 * wizardConfig.ts — Configuration for the New Rig Wizard
 *
 * Triad configs, step orders, and type exports extracted from NewRigWizard
 * to keep the main component file under 2000 lines.
 */

import type { OffGridSystem } from "@/lib/systemData";
import type { SeasonKey } from "@/lib/seasonDetect";
import type { WizardIntent } from "@/lib/wizardIntentCopy";
import type { RegionPreset } from "@/lib/wizardShared";

/* ── Step union ─────────────────────────────────────────────── */
export type NewRigStep =
  | "triad"
  | "location"
  | "season"
  | "rigType"
  | "seasonLifestyle"
  | "loads"
  | "components"
  | "brand"
  | "model"
  | "confirmSpec"
  | "confirmName"
  | "saving";

/* ── Props ────────────────────────────────────────────────────── */
export interface NewRigWizardProps {
  onComplete?: () => void;
}

/* ── Step order per mode ──────────────────────────────────────── */
export const STEP_ORDER: Record<string, NewRigStep[]> = {
  plan:     ["triad", "location", "seasonLifestyle", "rigType", "loads", "components", "confirmName", "saving"],
  gear:     ["triad", "location", "seasonLifestyle", "rigType", "loads", "components", "confirmName", "saving"],
  prebuilt: ["triad", "location", "seasonLifestyle", "rigType", "brand", "model", "confirmSpec", "loads", "confirmName", "saving"],
};

/* ── Triad config ─────────────────────────────────────────────── */
export interface TriadMode {
  id: "build" | "trip" | "help" | "upgrade" | "plan" | "gear" | "prebuilt";
  intent: WizardIntent;
  label: string;
  tagline: string;
  desc: string;
  color: string;
  image: string;
  icon: string;
}

const BUILD_IMAGE = "https://readdy.ai/api/search-image?query=warm%20atmospheric%20editorial%20photograph%20of%20hands%20working%20on%20solar%20panel%20installation%20inside%20a%20camper%20van%20conversion%20workspace%2C%20golden%20afternoon%20light%20streaming%20through%20rear%20windows%2C%20lithium%20batteries%20and%20copper%20wiring%20visible%20on%20wooden%20workbench%2C%20earthy%20natural%20tones%20with%20warm%20amber%20highlights%2C%20documentary%20photography%20style%2C%20shallow%20depth%20of%20field%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=newrig-build-1&orientation=landscape";
const TRIP_IMAGE = "https://readdy.ai/api/search-image?query=cinematic%20editorial%20photograph%20of%20a%20camper%20van%20parked%20at%20a%20dramatic%20coastal%20overlook%20at%20golden%20hour%2C%20warm%20sunset%20light%20on%20rugged%20cliffs%20and%20ocean%2C%20off-grid%20travel%20lifestyle%2C%20earthy%20warm%20tones%20with%20amber%20highlights%2C%20adventure%20photography%20style%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=newrig-trip-1&orientation=landscape";
const HELP_IMAGE = "https://readdy.ai/api/search-image?query=warm%20atmospheric%20editorial%20photograph%20of%20a%20person%20troubleshooting%20electrical%20wiring%20inside%20a%20camper%20van%20with%20a%20multimeter%2C%20LED%20work%20light%20illuminating%20copper%20cables%20and%20fuse%20box%2C%20focused%20problem-solving%20mood%2C%20earthy%20natural%20tones%20with%20warm%20amber%20highlights%2C%20documentary%20photography%20style%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=newrig-help-1&orientation=landscape";
const GEAR_IMAGE = "https://readdy.ai/api/search-image?query=atmospheric%20editorial%20photograph%20of%20neatly%20arranged%20off-grid%20solar%20components%20on%20a%20workshop%20bench%2C%20lithium%20battery%20inverter%20and%20solar%20charge%20controller%20with%20copper%20cables%20and%20lugs%2C%20warm%20golden%20workshop%20light%2C%20organized%20professional%20layout%2C%20earthy%20natural%20tones%20with%20amber%20highlights%2C%20documentary%20photography%20style%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=newrig-gear-1&orientation=landscape";
const PREBUILT_IMAGE = "https://readdy.ai/api/search-image?query=cinematic%20editorial%20photograph%20of%20a%20modern%20off-road%20camper%20trailer%20in%20dramatic%20desert%20landscape%20at%20golden%20hour%2C%20factory-built%20prebuilt%20adventure%20trailer%20with%20solar%20panels%20and%20rugged%20tyres%2C%20warm%20sunset%20light%20casting%20long%20shadows%2C%20overlanding%20lifestyle%20photography%2C%20earthy%20warm%20tones%20with%20amber%20highlights%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=newrig-prebuilt-1&orientation=landscape";

/* ── Guest Triad config (4 intents for non-logged-in users) ─── */
export const GUEST_TRIAD_MODES: TriadMode[] = [
  {
    id: "build",
    intent: "build_new_rig",
    label: "Build a new rig",
    tagline: "Size my system",
    desc: "Answer 6 quick questions and get a complete solar sizing for your van, caravan, 4WD or boat.",
    color: "#c8860a",
    image: BUILD_IMAGE,
    icon: "ri-hammer-line",
  },
  {
    id: "trip",
    intent: "plan_trip",
    label: "Plan a trip",
    tagline: "Check my power budget",
    desc: "Tell us your destination and we'll check if your loads can handle the sun hours and weather there.",
    color: "#7a9e7e",
    image: TRIP_IMAGE,
    icon: "ri-route-line",
  },
  {
    id: "help",
    intent: "get_help",
    label: "Get help",
    tagline: "Something's not working",
    desc: "Battery draining too fast? Inverter tripping? We'll size a minimal system and show where the problem likely is.",
    color: "#5a7a96",
    image: HELP_IMAGE,
    icon: "ri-customer-service-line",
  },
  {
    id: "upgrade",
    intent: "upgrade_existing",
    label: "Upgrade existing",
    tagline: "Make it better",
    desc: "Already got panels and a battery? Log what you have and we'll check compatibility and fill in the gaps.",
    color: "#8a6a2a",
    image: GEAR_IMAGE,
    icon: "ri-arrow-up-circle-line",
  },
];

/* ── Member Triad config (3 intents for logged-in users) ───── */
export const MEMBER_TRIAD_MODES: TriadMode[] = [
  {
    id: "plan",
    intent: "plan_from_scratch",
    label: "Plan from scratch",
    tagline: "I know what I want to power",
    desc: "Answer 5 quick questions and get a complete solar sizing recommendation for your van, cabin, 4WD or boat.",
    color: "#c8860a",
    image: BUILD_IMAGE,
    icon: "ri-hammer-line",
  },
  {
    id: "gear",
    intent: "already_have_gear",
    label: "I already have gear",
    tagline: "Log what I own first",
    desc: "Log your battery, panels, inverter, DC-DC — then check compatibility and fill in the gaps.",
    color: "#8a6a2a",
    image: GEAR_IMAGE,
    icon: "ri-tools-line",
  },
  {
    id: "prebuilt",
    intent: "prebuilt_kit",
    label: "Pre-built kit",
    tagline: "Import factory specs",
    desc: "Import factory specs from Jayco, Bushwakka, Patriot and 40+ brands. Edit anything that's different.",
    color: "#7a9e7e",
    image: PREBUILT_IMAGE,
    icon: "ri-roadster-line",
  },
];

/* ── Save options helper type ───────────────────────────────── */
export interface CreateAndSaveRigOpts {
  mode: "plan" | "gear" | "prebuilt" | null;
  wizardVoltage: number;
  rigName: string;
  meta: ReturnType<typeof getMeta>;
  systemType: string;
  selectedRegion: RegionPreset | null;
  selectedSeasons: SeasonKey[];
  selectedLoads: Set<string>;
  selectedBrand: string | null;
  selectedModelId: string | null;
  selectedYear: number | null;
  editableSpec: {
    batteryAh: number; batteryQty: number; batteryChemistry: string;
    panelWatts: number; panelQty: number;
    hasMppt: boolean; mpptMaxChargeA: number;
    hasDcdc: boolean; dcdcOutputA: number;
    hasInverter: boolean; inverterWatts: number;
    hasShorepower: boolean;
  } | null;
  atomicInventory: import("@/lib/atomicComponents").AtomicInventory;
  calculateSizing: () => { batteryAh: number; solarW: number; dailyWh: number; sunHours: number };
  getAllActiveLoads: () => import("@/lib/buildTypeConfig").QuickLoad[];
  seasonSunHours: number | null;
  seasonDurations: Record<SeasonKey, import("@/components/feature/wizard/WizardLifestyleStep").LifestyleProfile | null>;
  autonomyDays: number;
  currentSetup: { batteryAh: number; solarW: number; inverterW: number | null } | null;
  user: import("@supabase/supabase-js").User | null;
}

function getMeta(systemType: string) {
  return import("@/lib/systemData").then(m => m.SYSTEM_TYPE_META[systemType]);
}