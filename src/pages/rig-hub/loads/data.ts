export type LoadType = "dc" | "ac";

import { safeParseJson } from "@/lib/safeStorage";
import { supabase } from "@/lib/supabase";
import { normalizeLoadProfile } from "@/lib/loadsSchema";
import { DEV_FORCE_LOGIN, DEV_USER_ID } from "@/lib/devAuth";
import { refreshSnapshot } from "@/lib/wattSnapshot";

/** Priority classification for load planning */
export type LoadPriority = "critical" | "flexible" | "opportunistic";

/** How the load is used — continuous hours/day or cyclic (N uses × duration) */
export type UsageMode = "continuous" | "cyclic";

/** Concurrent group — loads in the same group may run simultaneously */
export type ConcurrentGroup =
  | "cooking"       // kettle, induction, microwave — high-draw cooking loads
  | "climate"       // aircon, heater, fan
  | "tools"         // power tools, compressor, welder
  | "refrigeration" // fridge, freezer
  | "electronics"   // laptop, router, TV
  | "lighting"      // all lighting
  | "plumbing"      // pumps
  | "navigation"    // marine nav
  | "entertainment" // stereo, gaming
  | "other";

export type FuelSource = "gas" | "electric_ac" | "electric_dc" | "mixed" | "none";

export interface FuelMode {
  fuel: FuelSource;
  watts: number;
  dutyCycle: number;
  label: string;
}

/** Load class: year-round loads run identically every season. Seasonal loads only run in their assigned seasons. */
export type LoadClass = "year-round" | "seasonal";

export interface LoadPreset {
  id: string;
  label: string;
  icon: string;
  watts: number;
  /** Continuous running watts (for loads with high peak, e.g. compressor fridge, AC, air compressor) */
  continuousWatts?: number;
  /** Peak/startup watts (surge on startup) */
  peakWatts?: number;
  /** Load cycle as a fraction 0–1 (e.g. 0.35 = compressor runs 35% of the time) */
  loadCycle?: number;
  hoursPerDay: number;
  qty: number;
  category: string;
  type: LoadType;
  setupTypes: string[];
  seasons?: string[];
  notes?: string;
  /** Load class: year-round runs identically every season; seasonal only in assignedSeasons */
  loadClass?: LoadClass;
  /** If loadClass is "seasonal", which seasons this load is active in */
  activeSeasons?: Season[];
  /** Priority classification for load planning */
  priority?: LoadPriority;
  /** How the load is used — continuous or cyclic */
  usageMode?: UsageMode;
  /** For cyclic loads: number of uses per day */
  cycleCount?: number;
  /** For cyclic loads: duration per use in minutes */
  cycleDurationMinutes?: number;
  /** Concurrent group for overlap/conflict detection */
  concurrentGroup?: ConcurrentGroup;
  /** For water heaters and dual-fuel appliances — available fuel modes */
  fuelModes?: FuelMode[];
  /** Default selected fuel mode index */
  defaultFuelIndex?: number;
  /** Appliance brand (for spec editor search) */
  brand?: string;
  /** Appliance model name (for spec editor search) */
  model?: string;
  /** Standby/phantom power draw in watts when appliance is "off" but still connected */
  standbyWatts?: number;
}

// ─── EXTENSIVE DC Load Presets ───────────────────────────────────────────────

export const DC_LOAD_PRESETS: LoadPreset[] = [
  // LIGHTING
  { id: "led-strip", label: "LED Strip Lights", icon: "ri-lightbulb-line", watts: 12, hoursPerDay: 4, qty: 2, category: "Lighting", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "led-downlight", label: "LED Downlights", icon: "ri-lightbulb-flash-line", watts: 5, hoursPerDay: 4.5, qty: 4, category: "Lighting", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "led-reading", label: "LED Reading Light", icon: "ri-lightbulb-line", watts: 3, hoursPerDay: 2, qty: 2, category: "Lighting", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "exterior-led", label: "Exterior LED Lights", icon: "ri-flashlight-line", watts: 10, hoursPerDay: 3, qty: 2, category: "Lighting", type: "dc", setupTypes: ["van", "rv", "cabin", "shed", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  // UTE-SPECIFIC LIGHTING
  { id: "ute-canopy-light", label: "Canopy Interior LED Light", icon: "ri-lightbulb-flash-line", watts: 8, hoursPerDay: 2, qty: 2, category: "Lighting", type: "dc", setupTypes: ["ute"], notes: "LED strip or dome light inside tray canopy. Low draw, runs on demand.", priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "ute-work-light", label: "LED Work Light Bar", icon: "ri-flashlight-line", watts: 60, continuousWatts: 60, peakWatts: 70, hoursPerDay: 2, qty: 1, category: "Lighting", type: "dc", setupTypes: ["ute"], notes: "Roof-mounted or rear-facing LED bar for camp setup or work site use.", priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "ute-spotlights", label: "Driving Spotlights (LED)", icon: "ri-flashlight-line", watts: 80, continuousWatts: 80, peakWatts: 90, hoursPerDay: 1, qty: 2, category: "Lighting", type: "dc", setupTypes: ["ute"], notes: "Auxiliary driving lights. Typically wired to aux battery to avoid draining starter.", priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "workshop-led", label: "Workshop LED Lighting", icon: "ri-lightbulb-flash-line", watts: 80, hoursPerDay: 4, qty: 1, category: "Lighting", type: "dc", setupTypes: ["shed"], priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "anchor-light", label: "Anchor Light (LED)", icon: "ri-anchor-line", watts: 3, hoursPerDay: 10, qty: 1, category: "Lighting", type: "dc", setupTypes: ["marine"], priority: "critical", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "nav-lights", label: "Navigation Lights", icon: "ri-ship-line", watts: 8, hoursPerDay: 6, qty: 1, category: "Lighting", type: "dc", setupTypes: ["marine"], priority: "critical", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "spreader-lights", label: "Spreader / Deck Lights", icon: "ri-flashlight-line", watts: 30, hoursPerDay: 2, qty: 2, category: "Lighting", type: "dc", setupTypes: ["marine"], priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },
  { id: "cabin-lighting", label: "Cabin LED Lighting", icon: "ri-lightbulb-line", watts: 8, hoursPerDay: 5, qty: 6, category: "Lighting", type: "dc", setupTypes: ["cabin"], priority: "flexible", usageMode: "continuous", concurrentGroup: "lighting" },

  // REFRIGERATION — compressor fridges have a load cycle (~35% duty cycle)
  { id: "12v-fridge-40l", label: "12V Compressor Fridge (40L)", icon: "ri-temp-cold-line", watts: 45, continuousWatts: 45, peakWatts: 90, loadCycle: 0.35, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "dc", setupTypes: ["van", "rv", "marine", "ute"], notes: "Compressor runs ~35% duty cycle. Rated watts shown are running watts.", priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "12v-fridge-60l", label: "12V Compressor Fridge (60L)", icon: "ri-temp-cold-line", watts: 55, continuousWatts: 55, peakWatts: 110, loadCycle: 0.35, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "dc", setupTypes: ["van", "rv", "marine", "ute"], priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "12v-fridge-80l", label: "12V Compressor Fridge (80L)", icon: "ri-temp-cold-line", watts: 70, continuousWatts: 70, peakWatts: 140, loadCycle: 0.35, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "dc", setupTypes: ["rv", "marine", "ute"], priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "12v-freezer", label: "12V Compressor Freezer (50L)", icon: "ri-temp-cold-line", watts: 60, continuousWatts: 60, peakWatts: 120, loadCycle: 0.40, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "dc", setupTypes: ["van", "rv", "marine", "ute"], priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "12v-fridge-freezer", label: "12V Fridge/Freezer Combo", icon: "ri-temp-cold-line", watts: 75, continuousWatts: 75, peakWatts: 150, loadCycle: 0.38, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "dc", setupTypes: ["rv", "cabin", "marine", "ute"], priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "ute-dual-fridge", label: "Dual Zone Fridge/Freezer (75L)", icon: "ri-temp-cold-line", watts: 65, continuousWatts: 65, peakWatts: 130, loadCycle: 0.38, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "dc", setupTypes: ["ute"], notes: "Popular dual-zone units (ARB, Engel, Dometic). Fridge + freezer compartment. ~38% duty cycle.", priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },

  // ELECTRONICS
  { id: "usb-charging", label: "USB Device Charging", icon: "ri-smartphone-line", watts: 20, hoursPerDay: 3, qty: 2, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"], priority: "opportunistic", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "laptop-12v", label: "Laptop (12V adapter)", icon: "ri-computer-line", watts: 65, hoursPerDay: 4, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "tablet", label: "Tablet / iPad", icon: "ri-tablet-line", watts: 12, hoursPerDay: 3, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "ute"], priority: "opportunistic", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "wifi-router", label: "WiFi Router / Modem", icon: "ri-wifi-line", watts: 12, hoursPerDay: 16, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"], priority: "critical", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "4g-router", label: "4G/5G Mobile Router", icon: "ri-signal-tower-line", watts: 15, hoursPerDay: 16, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "ute"], priority: "critical", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "starlink", label: "Starlink Satellite Internet", icon: "ri-signal-tower-line", watts: 50, continuousWatts: 50, peakWatts: 100, loadCycle: 0.75, hoursPerDay: 12, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"], notes: "Starlink draws ~50W average, peaks to ~100W during dish movement/heating. 12V systems need a DC-DC converter or inverter.", priority: "flexible", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "ham-radio", label: "Ham Radio Transceiver", icon: "ri-radio-line", watts: 100, continuousWatts: 8, peakWatts: 100, loadCycle: 0.20, hoursPerDay: 2, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"], notes: "Receive ~8W, transmit up to 100W. 20% TX duty cycle typical.", priority: "flexible", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "cb-radio", label: "CB Radio", icon: "ri-radio-line", watts: 8, continuousWatts: 3, peakWatts: 8, loadCycle: 0.15, hoursPerDay: 4, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "security-cam", label: "Security Camera (IP)", icon: "ri-camera-line", watts: 10, hoursPerDay: 24, qty: 2, category: "Electronics", type: "dc", setupTypes: ["cabin", "shed"], priority: "critical", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "alarm-system", label: "Alarm System", icon: "ri-alarm-warning-line", watts: 5, hoursPerDay: 24, qty: 1, category: "Electronics", type: "dc", setupTypes: ["cabin", "shed"], priority: "critical", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "12v-tv", label: "12V TV (24\")", icon: "ri-tv-line", watts: 40, hoursPerDay: 3, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "marine", "ute"], priority: "opportunistic", usageMode: "continuous", concurrentGroup: "entertainment" },
  { id: "dash-cam", label: "Dash Camera", icon: "ri-camera-line", watts: 5, hoursPerDay: 8, qty: 1, category: "Electronics", type: "dc", setupTypes: ["van", "rv", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "electronics" },
  // UTE-SPECIFIC ELECTRONICS & COMMS
  { id: "uhf-cb-radio", label: "UHF CB Radio (handheld/dash)", icon: "ri-radio-line", watts: 10, continuousWatts: 3, peakWatts: 10, loadCycle: 0.15, hoursPerDay: 6, qty: 1, category: "Electronics", type: "dc", setupTypes: ["ute"], notes: "UHF CB (80-channel). Receive ~3W, transmit ~10W. 15% TX duty cycle typical for touring.", priority: "critical", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "gps-unit", label: "GPS / Navigation Unit", icon: "ri-map-pin-line", watts: 10, hoursPerDay: 8, qty: 1, category: "Electronics", type: "dc", setupTypes: ["ute"], notes: "Dedicated GPS (Hema, Garmin). Low draw, runs continuously while driving.", priority: "critical", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "sat-communicator", label: "Satellite Communicator (SPOT/Garmin)", icon: "ri-signal-tower-line", watts: 5, hoursPerDay: 24, qty: 1, category: "Electronics", type: "dc", setupTypes: ["ute"], notes: "SPOT, Garmin inReach, or PLB charger. Very low standby draw.", priority: "critical", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "dual-battery-monitor", label: "Battery Monitor / Display", icon: "ri-battery-2-charge-line", watts: 2, hoursPerDay: 24, qty: 1, category: "Electronics", type: "dc", setupTypes: ["ute"], notes: "Victron BMV, Redarc, or similar. Negligible draw but runs 24/7.", priority: "critical", usageMode: "continuous", concurrentGroup: "electronics" },
  { id: "ute-dash-cam-4k", label: "Dash Cam (4K front + rear)", icon: "ri-camera-line", watts: 8, hoursPerDay: 10, qty: 1, category: "Electronics", type: "dc", setupTypes: ["ute"], notes: "Front + rear 4K dash cam. Higher draw than basic units due to dual recording.", priority: "flexible", usageMode: "continuous", concurrentGroup: "electronics" },

  // VENTILATION & CLIMATE
  { id: "roof-fan", label: "Roof Vent Fan (Maxxair/Fan-Tastic)", icon: "ri-temp-hot-line", watts: 25, continuousWatts: 25, peakWatts: 35, hoursPerDay: 8, qty: 1, category: "Ventilation", type: "dc", setupTypes: ["van", "rv"], loadClass: "seasonal", activeSeasons: ["summer", "spring", "autumn"], priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "12v-fan", label: "12V Oscillating Fan", icon: "ri-temp-hot-line", watts: 20, hoursPerDay: 6, qty: 1, category: "Ventilation", type: "dc", setupTypes: ["van", "rv", "cabin", "marine", "ute"], loadClass: "seasonal", activeSeasons: ["summer", "spring", "autumn"], priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "diesel-heater-fan", label: "Diesel Heater (fan only)", icon: "ri-fire-line", watts: 10, hoursPerDay: 8, qty: 1, category: "Heating", type: "dc", setupTypes: ["van", "rv", "ute"], seasons: ["winter", "autumn"], loadClass: "seasonal", activeSeasons: ["winter", "autumn"], priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "heated-blanket-12v", label: "12V Heated Blanket", icon: "ri-temp-hot-line", watts: 60, hoursPerDay: 4, qty: 1, category: "Heating", type: "dc", setupTypes: ["van", "rv", "ute"], seasons: ["winter"], loadClass: "seasonal", activeSeasons: ["winter"], priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "diesel-heater-full", label: "Diesel Heater (full draw)", icon: "ri-fire-line", watts: 80, continuousWatts: 10, peakWatts: 80, loadCycle: 0.30, hoursPerDay: 6, qty: 1, category: "Heating", type: "dc", setupTypes: ["van", "rv", "ute"], seasons: ["winter", "autumn"], loadClass: "seasonal", activeSeasons: ["winter", "autumn"], notes: "Glow plug startup ~80W for ~30s, then fan runs at ~10W. Duty cycle varies with thermostat.", priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "bilge-blower", label: "Bilge Blower Fan", icon: "ri-temp-hot-line", watts: 30, hoursPerDay: 0.5, qty: 1, category: "Ventilation", type: "dc", setupTypes: ["marine"], priority: "critical", usageMode: "continuous", concurrentGroup: "climate" },

  // PLUMBING & WATER
  { id: "water-pump-12v", label: "12V Pressure Water Pump", icon: "ri-water-flash-line", watts: 80, continuousWatts: 80, peakWatts: 120, loadCycle: 0.10, hoursPerDay: 0.5, qty: 1, category: "Plumbing", type: "dc", setupTypes: ["van", "rv", "marine"], notes: "Pump runs on demand only — ~10% duty cycle typical.", priority: "critical", usageMode: "continuous", concurrentGroup: "plumbing" },
  { id: "pump-pressure-cabin", label: "Pressure Water Pump (cabin)", icon: "ri-water-flash-line", watts: 120, continuousWatts: 120, peakWatts: 180, loadCycle: 0.15, hoursPerDay: 1, qty: 1, category: "Plumbing", type: "dc", setupTypes: ["cabin"], priority: "critical", usageMode: "continuous", concurrentGroup: "plumbing" },
  { id: "watermaker-12v", label: "Watermaker / Desalinator (12V)", icon: "ri-drop-line", watts: 90, hoursPerDay: 2, qty: 1, category: "Plumbing", type: "dc", setupTypes: ["marine"], priority: "flexible", usageMode: "continuous", concurrentGroup: "plumbing" },
  { id: "shower-pump", label: "Shower Sump Pump", icon: "ri-water-flash-line", watts: 40, hoursPerDay: 0.25, qty: 1, category: "Plumbing", type: "dc", setupTypes: ["van", "rv", "marine"], priority: "flexible", usageMode: "continuous", concurrentGroup: "plumbing" },
  { id: "toilet-macerator", label: "Toilet Macerator Pump", icon: "ri-water-flash-line", watts: 200, continuousWatts: 200, peakWatts: 400, loadCycle: 0.05, hoursPerDay: 0.1, qty: 1, category: "Plumbing", type: "dc", setupTypes: ["marine", "rv"], priority: "critical", usageMode: "continuous", concurrentGroup: "plumbing" },

  // NAVIGATION & SAFETY (Marine)
  { id: "nav-electronics", label: "Chartplotter / MFD", icon: "ri-compass-3-line", watts: 80, hoursPerDay: 6, qty: 1, category: "Navigation", type: "dc", setupTypes: ["marine"] },
  { id: "vhf-radio", label: "VHF Radio (receive)", icon: "ri-radio-line", watts: 6, continuousWatts: 6, peakWatts: 25, loadCycle: 0.10, hoursPerDay: 8, qty: 1, category: "Navigation", type: "dc", setupTypes: ["marine"], notes: "Receive ~6W, transmit ~25W. 10% TX duty cycle typical." },
  { id: "vhf-transmit", label: "VHF Radio (transmit)", icon: "ri-radio-line", watts: 25, hoursPerDay: 0.5, qty: 1, category: "Navigation", type: "dc", setupTypes: ["marine"] },
  { id: "ais-transponder", label: "AIS Transponder", icon: "ri-ship-line", watts: 5, hoursPerDay: 24, qty: 1, category: "Navigation", type: "dc", setupTypes: ["marine"] },
  { id: "autopilot", label: "Autopilot", icon: "ri-compass-3-line", watts: 50, continuousWatts: 20, peakWatts: 50, loadCycle: 0.40, hoursPerDay: 8, qty: 1, category: "Navigation", type: "dc", setupTypes: ["marine"], notes: "Average draw ~20W, peaks to 50W in heavy seas." },
  { id: "bilge-pump", label: "Bilge Pump (auto)", icon: "ri-water-flash-line", watts: 60, continuousWatts: 60, peakWatts: 80, loadCycle: 0.05, hoursPerDay: 0.25, qty: 1, category: "Safety", type: "dc", setupTypes: ["marine"] },
  { id: "windlass", label: "Electric Windlass (anchor)", icon: "ri-anchor-line", watts: 1500, continuousWatts: 1500, peakWatts: 3000, loadCycle: 0.05, hoursPerDay: 0.1, qty: 1, category: "Navigation", type: "dc", setupTypes: ["marine"], notes: "Very high peak startup current. Size fuse and cable for peak, not average." },
  { id: "depth-sounder", label: "Depth Sounder / Fish Finder", icon: "ri-compass-3-line", watts: 15, hoursPerDay: 6, qty: 1, category: "Navigation", type: "dc", setupTypes: ["marine"] },
  { id: "radar", label: "Radar", icon: "ri-radar-line", watts: 50, continuousWatts: 20, peakWatts: 50, loadCycle: 0.50, hoursPerDay: 4, qty: 1, category: "Navigation", type: "dc", setupTypes: ["marine"] },
  { id: "sat-phone", label: "Satellite Phone / EPIRB charger", icon: "ri-phone-line", watts: 10, hoursPerDay: 2, qty: 1, category: "Safety", type: "dc", setupTypes: ["marine"] },

  // ENTERTAINMENT
  { id: "stereo-12v", label: "12V Stereo / Audio", icon: "ri-music-line", watts: 30, continuousWatts: 15, peakWatts: 30, loadCycle: 0.60, hoursPerDay: 3, qty: 1, category: "Entertainment", type: "dc", setupTypes: ["van", "rv", "marine"] },
  { id: "subwoofer", label: "Subwoofer / Amplifier", icon: "ri-music-2-line", watts: 80, continuousWatts: 40, peakWatts: 80, loadCycle: 0.50, hoursPerDay: 2, qty: 1, category: "Entertainment", type: "dc", setupTypes: ["van", "rv"] },
  { id: "gaming-console", label: "Gaming Console (12V)", icon: "ri-gamepad-line", watts: 45, hoursPerDay: 2, qty: 1, category: "Entertainment", type: "dc", setupTypes: ["van", "rv", "cabin"] },

  // TOOLS & WORKSHOP
  { id: "battery-charger-12v", label: "12V Battery Charger (tools)", icon: "ri-battery-charge-line", watts: 60, hoursPerDay: 2, qty: 2, category: "Tools", type: "dc", setupTypes: ["shed", "van", "rv", "ute"] },
  { id: "tyre-inflator", label: "12V Tyre Inflator", icon: "ri-car-line", watts: 120, continuousWatts: 120, peakWatts: 180, loadCycle: 0.50, hoursPerDay: 0.1, qty: 1, category: "Tools", type: "dc", setupTypes: ["van", "rv", "ute"] },
  { id: "winch", label: "Electric Winch", icon: "ri-tools-line", watts: 2000, continuousWatts: 2000, peakWatts: 4000, loadCycle: 0.10, hoursPerDay: 0.05, qty: 1, category: "Tools", type: "dc", setupTypes: ["van", "rv", "ute"], notes: "Very high peak current. Size for peak, not average." },
  // UTE-SPECIFIC TOOLS & RECOVERY
  { id: "ute-air-compressor-12v", label: "12V Air Compressor (tyre inflation)", icon: "ri-hammer-line", watts: 180, continuousWatts: 180, peakWatts: 250, loadCycle: 0.60, hoursPerDay: 0.25, qty: 1, category: "Tools", type: "dc", setupTypes: ["ute"], notes: "ARB, TJM or similar 12V compressor. Used for tyre inflation/deflation on tracks. ~60% duty cycle." },
  { id: "ute-water-pump-12v", label: "12V Water Transfer Pump", icon: "ri-water-flash-line", watts: 60, continuousWatts: 60, peakWatts: 90, loadCycle: 0.20, hoursPerDay: 0.25, qty: 1, category: "Tools", type: "dc", setupTypes: ["ute"], notes: "Portable 12V pump for transferring water between tanks or filling camp shower." },
  { id: "ute-camp-shower", label: "12V Camp Shower Pump", icon: "ri-water-flash-line", watts: 40, continuousWatts: 40, peakWatts: 60, loadCycle: 0.30, hoursPerDay: 0.25, qty: 1, category: "Tools", type: "dc", setupTypes: ["ute"], notes: "Portable shower pump. Runs on demand only." },
  { id: "ute-electric-blanket", label: "12V Electric Blanket (camp)", icon: "ri-temp-hot-line", watts: 60, hoursPerDay: 4, qty: 1, category: "Heating", type: "dc", setupTypes: ["ute"], seasons: ["winter"], loadClass: "seasonal", activeSeasons: ["winter"], notes: "12V electric blanket for sleeping in the tray or rooftop tent." },
  { id: "ute-fridge-slide", label: "Fridge Slide Motor (powered)", icon: "ri-tools-line", watts: 30, continuousWatts: 30, peakWatts: 60, loadCycle: 0.02, hoursPerDay: 0.05, qty: 1, category: "Tools", type: "dc", setupTypes: ["ute"], notes: "Motorised fridge slide. Very low duty cycle — only used when accessing fridge." },

  // COOKING (DC)
  { id: "12v-kettle", label: "12V Kettle", icon: "ri-cup-line", watts: 120, hoursPerDay: 0.25, qty: 1, category: "Cooking", type: "dc", setupTypes: ["van", "rv", "marine", "ute"], priority: "flexible", usageMode: "cyclic", cycleCount: 4, cycleDurationMinutes: 4, concurrentGroup: "cooking" },
  { id: "12v-cooler-box", label: "12V Cooler Box (Peltier)", icon: "ri-temp-cold-line", watts: 50, continuousWatts: 50, peakWatts: 60, loadCycle: 0.80, hoursPerDay: 24, qty: 1, category: "Cooking", type: "dc", setupTypes: ["van", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "12v-slow-cooker", label: "12V Slow Cooker", icon: "ri-restaurant-line", watts: 100, hoursPerDay: 4, qty: 1, category: "Cooking", type: "dc", setupTypes: ["van", "rv", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking" },

  // AIR CONDITIONING (DC — 12V mini-split / portable)
  { id: "dc-aircon-van", label: "12V DC Air Conditioner (van)", icon: "ri-temp-cold-line", watts: 600, continuousWatts: 400, peakWatts: 900, loadCycle: 0.60, hoursPerDay: 4, qty: 1, category: "Climate", type: "dc", setupTypes: ["van", "rv"], seasons: ["summer"], loadClass: "seasonal", activeSeasons: ["summer"], notes: "DC compressor AC (e.g. Webasto, Dometic). Continuous ~400W, peaks to 900W on startup. 60% duty cycle in hot weather.", priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "ute-rooftop-tent-fan", label: "Rooftop Tent Fan / Vent", icon: "ri-temp-hot-line", watts: 15, hoursPerDay: 6, qty: 1, category: "Ventilation", type: "dc", setupTypes: ["ute"], notes: "Small 12V fan in rooftop tent (RTT). Low draw, runs overnight for airflow.", priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },

  // THERMAL / WATER HEATING
  {
    id: "truma-combi-gas", label: "Truma Combi 4E (Gas Mode)", icon: "ri-fire-line",
    watts: 10, continuousWatts: 10, peakWatts: 15, loadCycle: 0.30, hoursPerDay: 2, qty: 1,
    category: "Thermal / Water Heating", type: "dc",
    setupTypes: ["van", "rv", "ute"],
    notes: "Gas mode: control board + ignitor only (~10W DC). Heats water and space with LPG.",
    priority: "flexible", usageMode: "continuous",
    fuelModes: [
      { fuel: "gas", watts: 10, dutyCycle: 0.30, label: "Gas only (~10W DC)" },
      { fuel: "electric_ac", watts: 900, dutyCycle: 0.30, label: "900W electric element" },
      { fuel: "electric_ac", watts: 1800, dutyCycle: 0.30, label: "1800W electric (fast)" },
      { fuel: "mixed", watts: 900, dutyCycle: 0.25, label: "Electric + gas boost" },
    ],
    defaultFuelIndex: 0,
  },
  {
    id: "truma-aquago", label: "Truma AquaGo (Instant)", icon: "ri-fire-line",
    watts: 10, continuousWatts: 10, peakWatts: 15, loadCycle: 0.20, hoursPerDay: 1, qty: 1,
    category: "Thermal / Water Heating", type: "dc",
    setupTypes: ["van", "rv", "ute"],
    notes: "Instant gas hot water. DC draw is control board only. Runs on LPG.",
    priority: "flexible", usageMode: "continuous",
    fuelModes: [
      { fuel: "gas", watts: 10, dutyCycle: 0.20, label: "Gas only (~10W DC)" },
    ],
    defaultFuelIndex: 0,
  },
  {
    id: "whale-expanse", label: "Whale Expanse Water Heater", icon: "ri-fire-line",
    watts: 10, continuousWatts: 10, peakWatts: 15, loadCycle: 0.25, hoursPerDay: 1.5, qty: 1,
    category: "Thermal / Water Heating", type: "dc",
    setupTypes: ["van", "rv"],
    notes: "Gas/electric dual mode. Common in European van builds.",
    priority: "flexible", usageMode: "continuous",
    fuelModes: [
      { fuel: "gas", watts: 10, dutyCycle: 0.25, label: "Gas only (~10W DC)" },
      { fuel: "electric_ac", watts: 850, dutyCycle: 0.30, label: "850W electric element" },
    ],
    defaultFuelIndex: 0,
  },
  {
    id: "dometic-hwh", label: "Dometic Water Heater (Gas/Elec)", icon: "ri-fire-line",
    watts: 10, continuousWatts: 10, peakWatts: 15, loadCycle: 0.25, hoursPerDay: 1.5, qty: 1,
    category: "Thermal / Water Heating", type: "dc",
    setupTypes: ["rv"],
    notes: "Dometic HWH series. Gas or 240V electric element.",
    priority: "flexible", usageMode: "continuous",
    fuelModes: [
      { fuel: "gas", watts: 10, dutyCycle: 0.25, label: "Gas only (~10W DC)" },
      { fuel: "electric_ac", watts: 1200, dutyCycle: 0.30, label: "1200W electric element" },
    ],
    defaultFuelIndex: 0,
  },
  {
    id: "suburban-sw6de", label: "Suburban SW6DE Water Heater", icon: "ri-fire-line",
    watts: 10, continuousWatts: 10, peakWatts: 15, loadCycle: 0.25, hoursPerDay: 1.5, qty: 1,
    category: "Thermal / Water Heating", type: "dc",
    setupTypes: ["rv"],
    notes: "Very common in US RVs. Gas or 120V/240V electric.",
    priority: "flexible", usageMode: "continuous",
    fuelModes: [
      { fuel: "gas", watts: 10, dutyCycle: 0.25, label: "Gas only (~10W DC)" },
      { fuel: "electric_ac", watts: 1440, dutyCycle: 0.30, label: "1440W electric element" },
    ],
    defaultFuelIndex: 0,
  },
  {
    id: "smarttek-tankless", label: "Smarttek Tankless Gas Shower", icon: "ri-fire-line",
    watts: 8, continuousWatts: 8, peakWatts: 12, loadCycle: 0.15, hoursPerDay: 0.5, qty: 1,
    category: "Thermal / Water Heating", type: "dc",
    setupTypes: ["van", "rv", "ute"],
    notes: "Instant gas hot water for outdoor shower. Very low DC draw (ignitor + fan).",
    priority: "flexible", usageMode: "continuous",
    fuelModes: [
      { fuel: "gas", watts: 8, dutyCycle: 0.15, label: "Gas only (~8W DC)" },
    ],
    defaultFuelIndex: 0,
  },
  {
    id: "renogy-water-heater-12v", label: "Renogy 12V DC Water Heater", icon: "ri-fire-line",
    watts: 200, continuousWatts: 200, peakWatts: 220, loadCycle: 0.40, hoursPerDay: 2, qty: 1,
    category: "Thermal / Water Heating", type: "dc",
    setupTypes: ["van", "rv", "ute"],
    notes: "All-electric 12V DC water heater. No gas required. Higher DC draw.",
    priority: "flexible", usageMode: "continuous",
    fuelModes: [
      { fuel: "electric_dc", watts: 200, dutyCycle: 0.40, label: "200W DC element" },
    ],
    defaultFuelIndex: 0,
  },
];

// ─── EXTENSIVE AC Load Presets ───────────────────────────────────────────────

export const AC_LOAD_PRESETS: LoadPreset[] = [
  // COOKING
  { id: "induction-cooktop", label: "Induction Cooktop (single)", icon: "ri-fire-line", watts: 2000, continuousWatts: 1200, peakWatts: 2000, loadCycle: 0.60, hoursPerDay: 0.33, qty: 1, category: "Cooking", type: "ac", setupTypes: ["van", "rv", "cabin", "ute"], notes: "Runs at full power for ~60% of cook time, lower for simmering.", priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking", standbyWatts: 2 },
  { id: "induction-cooktop-2", label: "Induction Cooktop (double)", icon: "ri-fire-line", watts: 3500, continuousWatts: 2000, peakWatts: 3500, loadCycle: 0.60, hoursPerDay: 0.5, qty: 1, category: "Cooking", type: "ac", setupTypes: ["rv", "cabin"], priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking", standbyWatts: 3 },
  { id: "microwave", label: "Microwave (800W)", icon: "ri-restaurant-line", watts: 1200, continuousWatts: 1200, peakWatts: 1400, hoursPerDay: 0.25, qty: 1, category: "Cooking", type: "ac", setupTypes: ["rv", "cabin"], notes: "800W cooking power draws ~1200W from the wall. Constant load while running.", priority: "flexible", usageMode: "cyclic", cycleCount: 3, cycleDurationMinutes: 5, concurrentGroup: "cooking", standbyWatts: 3 },
  { id: "microwave-small", label: "Microwave (compact 600W)", icon: "ri-restaurant-line", watts: 900, continuousWatts: 900, peakWatts: 1100, hoursPerDay: 0.2, qty: 1, category: "Cooking", type: "ac", setupTypes: ["van", "rv", "ute"], priority: "flexible", usageMode: "cyclic", cycleCount: 2, cycleDurationMinutes: 5, concurrentGroup: "cooking", standbyWatts: 3 },
  { id: "kettle-ac", label: "Electric Kettle", icon: "ri-cup-line", watts: 2400, continuousWatts: 2400, peakWatts: 2600, hoursPerDay: 0.1, qty: 1, category: "Cooking", type: "ac", setupTypes: ["van", "rv", "cabin", "ute"], notes: "Constant high draw for ~3 minutes per boil. Very high inverter demand.", priority: "flexible", usageMode: "cyclic", cycleCount: 4, cycleDurationMinutes: 3, concurrentGroup: "cooking", standbyWatts: 1 },
  { id: "toaster", label: "Toaster (2-slice)", icon: "ri-bread-line", watts: 900, continuousWatts: 900, peakWatts: 1000, hoursPerDay: 0.1, qty: 1, category: "Cooking", type: "ac", setupTypes: ["rv", "cabin", "ute"], priority: "flexible", usageMode: "cyclic", cycleCount: 2, cycleDurationMinutes: 3, concurrentGroup: "cooking", standbyWatts: 1 },
  { id: "toaster-oven", label: "Toaster Oven / Air Fryer", icon: "ri-restaurant-line", watts: 1500, continuousWatts: 1000, peakWatts: 1500, loadCycle: 0.70, hoursPerDay: 0.5, qty: 1, category: "Cooking", type: "ac", setupTypes: ["rv", "cabin", "ute"], priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking", standbyWatts: 2 },
  { id: "coffee-machine", label: "Coffee Machine (drip)", icon: "ri-cup-line", watts: 1000, continuousWatts: 1000, peakWatts: 1200, hoursPerDay: 0.2, qty: 1, category: "Cooking", type: "ac", setupTypes: ["van", "rv", "cabin", "ute"], priority: "flexible", usageMode: "cyclic", cycleCount: 2, cycleDurationMinutes: 6, concurrentGroup: "cooking", standbyWatts: 2 },
  { id: "espresso-machine", label: "Espresso Machine", icon: "ri-cup-line", watts: 1500, continuousWatts: 1500, peakWatts: 1800, hoursPerDay: 0.15, qty: 1, category: "Cooking", type: "ac", setupTypes: ["rv", "cabin"], priority: "flexible", usageMode: "cyclic", cycleCount: 2, cycleDurationMinutes: 5, concurrentGroup: "cooking", standbyWatts: 4 },
  { id: "blender", label: "Blender / Smoothie Maker", icon: "ri-restaurant-line", watts: 600, continuousWatts: 400, peakWatts: 900, loadCycle: 0.50, hoursPerDay: 0.1, qty: 1, category: "Cooking", type: "ac", setupTypes: ["van", "rv", "cabin", "ute"], priority: "flexible", usageMode: "cyclic", cycleCount: 1, cycleDurationMinutes: 5, concurrentGroup: "cooking" },
  { id: "rice-cooker", label: "Rice Cooker", icon: "ri-restaurant-line", watts: 700, continuousWatts: 400, peakWatts: 700, loadCycle: 0.60, hoursPerDay: 0.5, qty: 1, category: "Cooking", type: "ac", setupTypes: ["rv", "cabin"], priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking" },
  { id: "slow-cooker-ac", label: "Slow Cooker / Crock Pot", icon: "ri-restaurant-line", watts: 250, continuousWatts: 150, peakWatts: 250, loadCycle: 0.60, hoursPerDay: 6, qty: 1, category: "Cooking", type: "ac", setupTypes: ["rv", "cabin"], priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking" },
  { id: "bread-maker", label: "Bread Maker", icon: "ri-bread-line", watts: 600, continuousWatts: 400, peakWatts: 600, loadCycle: 0.65, hoursPerDay: 1.5, qty: 1, category: "Cooking", type: "ac", setupTypes: ["cabin"], priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking" },
  { id: "electric-frypan", label: "Electric Frypan / Griddle", icon: "ri-fire-line", watts: 1200, continuousWatts: 800, peakWatts: 1200, loadCycle: 0.65, hoursPerDay: 0.5, qty: 1, category: "Cooking", type: "ac", setupTypes: ["rv", "cabin"], priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking" },
  { id: "dishwasher", label: "Dishwasher (compact)", icon: "ri-water-flash-line", watts: 1200, continuousWatts: 600, peakWatts: 1200, loadCycle: 0.50, hoursPerDay: 1, qty: 1, category: "Cooking", type: "ac", setupTypes: ["cabin"], priority: "flexible", usageMode: "continuous", concurrentGroup: "cooking", standbyWatts: 2 },

  // REFRIGERATION — compressor fridges have duty cycle
  { id: "fridge-ac-180l", label: "Refrigerator 180L (240V)", icon: "ri-temp-cold-line", watts: 120, continuousWatts: 120, peakWatts: 300, loadCycle: 0.35, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "ac", setupTypes: ["cabin", "rv"], notes: "Compressor runs ~35% duty cycle. Peak on startup ~300W.", priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "fridge-ac-300l", label: "Refrigerator 300L (240V)", icon: "ri-temp-cold-line", watts: 150, continuousWatts: 150, peakWatts: 400, loadCycle: 0.35, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "ac", setupTypes: ["cabin"], priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "chest-freezer-100l", label: "Chest Freezer 100L", icon: "ri-temp-cold-line", watts: 80, continuousWatts: 80, peakWatts: 200, loadCycle: 0.40, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "ac", setupTypes: ["cabin", "shed"], priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "chest-freezer-200l", label: "Chest Freezer 200L", icon: "ri-temp-cold-line", watts: 120, continuousWatts: 120, peakWatts: 300, loadCycle: 0.40, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "ac", setupTypes: ["cabin", "shed"], priority: "critical", usageMode: "continuous", concurrentGroup: "refrigeration" },
  { id: "wine-fridge", label: "Wine Fridge / Bar Fridge", icon: "ri-temp-cold-line", watts: 80, continuousWatts: 80, peakWatts: 180, loadCycle: 0.30, hoursPerDay: 24, qty: 1, category: "Refrigeration", type: "ac", setupTypes: ["cabin"], priority: "flexible", usageMode: "continuous", concurrentGroup: "refrigeration" },

  // CLIMATE CONTROL — AC units have very high peak startup current
  { id: "air-con-small", label: "Air Conditioner (small 2.5kW)", icon: "ri-temp-cold-line", watts: 900, continuousWatts: 700, peakWatts: 2700, loadCycle: 0.70, hoursPerDay: 4, qty: 1, category: "Climate", type: "ac", setupTypes: ["rv", "cabin"], seasons: ["summer"], loadClass: "seasonal", activeSeasons: ["summer"], notes: "Inverter AC: continuous ~700W, startup peak ~2700W (3× running). 70% duty cycle in hot weather. Requires large inverter with surge capacity.", priority: "flexible", usageMode: "continuous", concurrentGroup: "climate", standbyWatts: 3 },
  { id: "air-con-large", label: "Air Conditioner (large 5kW)", icon: "ri-temp-cold-line", watts: 1800, continuousWatts: 1400, peakWatts: 5400, loadCycle: 0.70, hoursPerDay: 6, qty: 1, category: "Climate", type: "ac", setupTypes: ["cabin"], seasons: ["summer"], loadClass: "seasonal", activeSeasons: ["summer"], notes: "Startup peak ~5400W (3× running). Requires 6000W+ inverter with surge capacity.", priority: "flexible", usageMode: "continuous", concurrentGroup: "climate", standbyWatts: 3 },
  { id: "inverter-ac-van", label: "Mini-Split AC (van/RV)", icon: "ri-temp-cold-line", watts: 900, continuousWatts: 600, peakWatts: 2000, loadCycle: 0.65, hoursPerDay: 3, qty: 1, category: "Climate", type: "ac", setupTypes: ["van", "rv"], seasons: ["summer"], loadClass: "seasonal", activeSeasons: ["summer"], notes: "Inverter-type mini-split. Startup peak ~2000W, continuous ~600W. Needs 2500W+ inverter.", priority: "flexible", usageMode: "continuous", concurrentGroup: "climate", standbyWatts: 3 },
  { id: "starlink-ac", label: "Starlink Satellite Internet", icon: "ri-signal-tower-line", watts: 65, continuousWatts: 50, peakWatts: 100, loadCycle: 0.75, hoursPerDay: 12, qty: 1, category: "Electronics", type: "ac", setupTypes: ["van", "rv", "cabin", "marine", "shed"], notes: "Starlink draws ~50W average, peaks to ~100W during dish movement/heating. Can run via inverter or DC-DC converter.", priority: "flexible", usageMode: "continuous", concurrentGroup: "electronics", standbyWatts: 2 },
  { id: "electric-heater-fan", label: "Electric Fan Heater (1kW)", icon: "ri-fire-line", watts: 1000, continuousWatts: 1000, peakWatts: 1100, loadCycle: 0.60, hoursPerDay: 3, qty: 1, category: "Climate", type: "ac", setupTypes: ["cabin", "rv"], seasons: ["winter", "autumn"], loadClass: "seasonal", activeSeasons: ["winter", "autumn"], priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "electric-heater-2kw", label: "Electric Panel Heater (2kW)", icon: "ri-fire-line", watts: 2000, continuousWatts: 2000, peakWatts: 2200, loadCycle: 0.55, hoursPerDay: 4, qty: 1, category: "Climate", type: "ac", setupTypes: ["cabin"], seasons: ["winter", "autumn"], loadClass: "seasonal", activeSeasons: ["winter", "autumn"], priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "heat-pump-hvac", label: "Heat Pump (heating mode)", icon: "ri-temp-hot-line", watts: 800, continuousWatts: 600, peakWatts: 2400, loadCycle: 0.65, hoursPerDay: 6, qty: 1, category: "Climate", type: "ac", setupTypes: ["cabin"], seasons: ["winter", "autumn"], loadClass: "seasonal", activeSeasons: ["winter", "autumn"], notes: "Startup peak ~2400W (3× running). Very efficient — 1kW in = 3kW heat out.", priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "dehumidifier", label: "Dehumidifier", icon: "ri-drop-line", watts: 500, continuousWatts: 400, peakWatts: 700, loadCycle: 0.60, hoursPerDay: 4, qty: 1, category: "Climate", type: "ac", setupTypes: ["cabin", "shed"], priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },
  { id: "evap-cooler", label: "Evaporative Cooler", icon: "ri-temp-cold-line", watts: 200, continuousWatts: 200, peakWatts: 300, hoursPerDay: 6, qty: 1, category: "Climate", type: "ac", setupTypes: ["cabin", "shed"], seasons: ["summer"], loadClass: "seasonal", activeSeasons: ["summer"], priority: "flexible", usageMode: "continuous", concurrentGroup: "climate" },

  // HOT WATER
  { id: "heat-pump-hw", label: "Heat Pump Hot Water System", icon: "ri-temp-hot-line", watts: 800, continuousWatts: 800, peakWatts: 1200, loadCycle: 0.30, hoursPerDay: 2, qty: 1, category: "Hot Water", type: "ac", setupTypes: ["cabin"] },
  { id: "instant-hot-water", label: "Instant Hot Water (electric)", icon: "ri-temp-hot-line", watts: 3600, continuousWatts: 3600, peakWatts: 4000, hoursPerDay: 0.5, qty: 1, category: "Hot Water", type: "ac", setupTypes: ["cabin"], notes: "Constant high draw while running. Requires large inverter." },
  { id: "storage-hot-water", label: "Storage Hot Water (240V)", icon: "ri-temp-hot-line", watts: 2400, continuousWatts: 2400, peakWatts: 2600, loadCycle: 0.30, hoursPerDay: 1, qty: 1, category: "Hot Water", type: "ac", setupTypes: ["cabin"] },

  // ENTERTAINMENT
  { id: "tv-32", label: "TV 32\" LED", icon: "ri-tv-line", watts: 50, hoursPerDay: 3, qty: 1, category: "Entertainment", type: "ac", setupTypes: ["rv", "cabin"], standbyWatts: 5 },
  { id: "tv-55", label: "TV 55\" LED", icon: "ri-tv-line", watts: 100, hoursPerDay: 3, qty: 1, category: "Entertainment", type: "ac", setupTypes: ["cabin"], standbyWatts: 5 },
  { id: "projector", label: "Projector (home cinema)", icon: "ri-movie-line", watts: 300, hoursPerDay: 2, qty: 1, category: "Entertainment", type: "ac", setupTypes: ["cabin"], standbyWatts: 3 },
  { id: "gaming-console-ac", label: "Gaming Console (PS5/Xbox)", icon: "ri-gamepad-line", watts: 200, continuousWatts: 150, peakWatts: 200, hoursPerDay: 2, qty: 1, category: "Entertainment", type: "ac", setupTypes: ["rv", "cabin"], standbyWatts: 15 },
  { id: "stereo-ac", label: "Stereo / Soundbar", icon: "ri-music-line", watts: 60, continuousWatts: 30, peakWatts: 60, loadCycle: 0.60, hoursPerDay: 3, qty: 1, category: "Entertainment", type: "ac", setupTypes: ["rv", "cabin"], standbyWatts: 3 },

  // ELECTRONICS & OFFICE
  { id: "laptop-ac", label: "Laptop (AC adapter)", icon: "ri-computer-line", watts: 65, hoursPerDay: 4, qty: 1, category: "Electronics", type: "ac", setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"], standbyWatts: 1 },
  { id: "desktop-pc", label: "Desktop PC", icon: "ri-computer-line", watts: 250, continuousWatts: 200, peakWatts: 350, hoursPerDay: 4, qty: 1, category: "Electronics", type: "ac", setupTypes: ["cabin", "shed"], standbyWatts: 5 },
  { id: "monitor", label: "Monitor (27\")", icon: "ri-computer-line", watts: 30, hoursPerDay: 4, qty: 1, category: "Electronics", type: "ac", setupTypes: ["cabin", "shed"], standbyWatts: 1 },
  { id: "printer", label: "Printer / Scanner", icon: "ri-printer-line", watts: 400, continuousWatts: 20, peakWatts: 400, loadCycle: 0.10, hoursPerDay: 0.25, qty: 1, category: "Electronics", type: "ac", setupTypes: ["cabin", "shed"], standbyWatts: 2 },
  { id: "nas-server", label: "NAS / Home Server", icon: "ri-server-line", watts: 30, hoursPerDay: 24, qty: 1, category: "Electronics", type: "ac", setupTypes: ["cabin"] },

  // LAUNDRY
  { id: "washing-machine", label: "Washing Machine (front load)", icon: "ri-t-shirt-line", watts: 500, continuousWatts: 300, peakWatts: 2000, loadCycle: 0.60, hoursPerDay: 1, qty: 1, category: "Laundry", type: "ac", setupTypes: ["cabin"], notes: "Motor startup peak ~2000W. Heating element adds 1800W if hot wash selected.", standbyWatts: 2 },
  { id: "washing-machine-top", label: "Washing Machine (top load)", icon: "ri-t-shirt-line", watts: 800, continuousWatts: 500, peakWatts: 2500, loadCycle: 0.60, hoursPerDay: 1, qty: 1, category: "Laundry", type: "ac", setupTypes: ["cabin"], standbyWatts: 2 },
  { id: "dryer", label: "Clothes Dryer (heat pump)", icon: "ri-t-shirt-line", watts: 1000, continuousWatts: 800, peakWatts: 1500, loadCycle: 0.80, hoursPerDay: 1, qty: 1, category: "Laundry", type: "ac", setupTypes: ["cabin"], standbyWatts: 2 },
  { id: "dryer-resistive", label: "Clothes Dryer (resistive)", icon: "ri-t-shirt-line", watts: 4000, continuousWatts: 4000, peakWatts: 4500, hoursPerDay: 1, qty: 1, category: "Laundry", type: "ac", setupTypes: ["cabin"], notes: "Very high constant draw. Requires large inverter and battery bank." },

  // POWER TOOLS (Shed) — air compressors have very high peak
  { id: "angle-grinder", label: "Angle Grinder (4.5\")", icon: "ri-tools-line", watts: 1200, continuousWatts: 1200, peakWatts: 2400, loadCycle: 0.50, hoursPerDay: 1, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "angle-grinder-9", label: "Angle Grinder (9\")", icon: "ri-tools-line", watts: 2400, continuousWatts: 2400, peakWatts: 4800, loadCycle: 0.50, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "air-compressor-small", label: "Air Compressor (small)", icon: "ri-hammer-line", watts: 750, continuousWatts: 750, peakWatts: 2250, loadCycle: 0.40, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"], notes: "Motor startup peak ~3× running watts. Compressor runs ~40% duty cycle once tank is full." },
  { id: "air-compressor-large", label: "Air Compressor (large)", icon: "ri-hammer-line", watts: 2200, continuousWatts: 2200, peakWatts: 6600, loadCycle: 0.40, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"], notes: "Startup peak ~6600W (3× running). Requires very large inverter with high surge rating." },
  { id: "welder-mig", label: "MIG Welder (small)", icon: "ri-flashlight-line", watts: 3000, continuousWatts: 2000, peakWatts: 4000, loadCycle: 0.30, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"], notes: "30% duty cycle typical for hobby welding. Peak on arc strike." },
  { id: "welder-stick", label: "Stick Welder", icon: "ri-flashlight-line", watts: 4000, continuousWatts: 3000, peakWatts: 5000, loadCycle: 0.30, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "drill-press", label: "Drill Press", icon: "ri-tools-line", watts: 750, continuousWatts: 750, peakWatts: 1500, loadCycle: 0.40, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "table-saw", label: "Table Saw", icon: "ri-tools-line", watts: 1800, continuousWatts: 1800, peakWatts: 3600, loadCycle: 0.40, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "band-saw", label: "Band Saw", icon: "ri-tools-line", watts: 750, continuousWatts: 750, peakWatts: 1500, loadCycle: 0.40, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "lathe", label: "Metal / Wood Lathe", icon: "ri-tools-line", watts: 1500, continuousWatts: 1500, peakWatts: 3000, loadCycle: 0.50, hoursPerDay: 1, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "bench-grinder", label: "Bench Grinder", icon: "ri-tools-line", watts: 400, continuousWatts: 400, peakWatts: 800, loadCycle: 0.40, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "dust-extractor", label: "Dust Extractor", icon: "ri-hammer-line", watts: 1200, continuousWatts: 1200, peakWatts: 2000, loadCycle: 0.70, hoursPerDay: 1, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "3d-printer", label: "3D Printer", icon: "ri-printer-line", watts: 300, continuousWatts: 200, peakWatts: 300, loadCycle: 0.70, hoursPerDay: 4, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },
  { id: "laser-cutter", label: "Laser Cutter / Engraver", icon: "ri-flashlight-line", watts: 500, continuousWatts: 300, peakWatts: 500, loadCycle: 0.60, hoursPerDay: 2, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["shed"] },

  // PLUMBING & WATER
  { id: "water-pump-ac", label: "Water Pump (240V)", icon: "ri-water-flash-line", watts: 750, continuousWatts: 750, peakWatts: 2250, loadCycle: 0.20, hoursPerDay: 0.5, qty: 1, category: "Plumbing", type: "ac", setupTypes: ["cabin", "shed"], notes: "Motor startup peak ~3× running watts." },
  { id: "pool-pump", label: "Pool / Spa Pump", icon: "ri-water-flash-line", watts: 1500, continuousWatts: 1500, peakWatts: 4500, loadCycle: 1.0, hoursPerDay: 4, qty: 1, category: "Plumbing", type: "ac", setupTypes: ["cabin"], notes: "Startup peak ~4500W (3× running). Runs continuously when on." },

  // TRANSPORT
  { id: "ev-charger-l1", label: "EV Charger (Level 1 / 10A)", icon: "ri-car-line", watts: 2400, continuousWatts: 2400, peakWatts: 2600, hoursPerDay: 4, qty: 1, category: "Transport", type: "ac", setupTypes: ["cabin", "shed"], standbyWatts: 4 },
  { id: "ev-charger-l2", label: "EV Charger (Level 2 / 32A)", icon: "ri-car-line", watts: 7200, continuousWatts: 7200, peakWatts: 7500, hoursPerDay: 2, qty: 1, category: "Transport", type: "ac", setupTypes: ["cabin", "shed"], standbyWatts: 5 },
  { id: "ebike-charger", label: "E-Bike Charger", icon: "ri-bike-line", watts: 100, hoursPerDay: 3, qty: 1, category: "Transport", type: "ac", setupTypes: ["cabin", "shed", "van", "rv", "ute"] },

  // UTE / TRADE AC POWER TOOLS
  { id: "ute-angle-grinder", label: "Angle Grinder (4.5\" — site use)", icon: "ri-tools-line", watts: 1200, continuousWatts: 1200, peakWatts: 2400, loadCycle: 0.40, hoursPerDay: 1, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["ute"], notes: "Common trade tool. Startup peak ~2× running. 40% duty cycle for typical site work." },
  { id: "ute-drill-impact", label: "Drill / Impact Driver (240V)", icon: "ri-tools-line", watts: 800, continuousWatts: 600, peakWatts: 1600, loadCycle: 0.30, hoursPerDay: 2, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["ute"], notes: "240V corded drill or impact driver. Startup peak ~2× running. 30% duty cycle typical." },
  { id: "ute-circular-saw", label: "Circular Saw (240V)", icon: "ri-tools-line", watts: 1400, continuousWatts: 1400, peakWatts: 2800, loadCycle: 0.35, hoursPerDay: 1, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["ute"], notes: "Corded circular saw. High startup peak. 35% duty cycle for cutting tasks." },
  { id: "ute-battery-charger-240v", label: "Tool Battery Charger (240V)", icon: "ri-battery-charge-line", watts: 120, hoursPerDay: 3, qty: 2, category: "Power Tools", type: "ac", setupTypes: ["ute"], notes: "18V/20V tool battery charger (Makita, DeWalt, Milwaukee). Typically 60–120W per charger." },
  { id: "ute-air-compressor-240v", label: "Air Compressor (240V — small)", icon: "ri-hammer-line", watts: 1100, continuousWatts: 1100, peakWatts: 3300, loadCycle: 0.40, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["ute"], notes: "Small 240V compressor for nail guns, spray painting. Startup peak ~3× running. Needs 3000W+ inverter." },
  { id: "ute-welder-inverter", label: "Inverter Welder (small)", icon: "ri-flashlight-line", watts: 2500, continuousWatts: 1800, peakWatts: 3500, loadCycle: 0.25, hoursPerDay: 0.5, qty: 1, category: "Power Tools", type: "ac", setupTypes: ["ute"], notes: "Small inverter welder (e.g. 140A). 25% duty cycle for field repairs. Needs 3000W+ inverter." },
  { id: "ute-laptop-charger", label: "Laptop / Tablet Charger (site)", icon: "ri-computer-line", watts: 65, hoursPerDay: 6, qty: 2, category: "Electronics", type: "ac", setupTypes: ["ute"], notes: "Charging laptops and tablets on site. Multiple units common for trade crews." },

  // MARINE AC
  { id: "marine-ac-unit", label: "Marine Air Conditioner", icon: "ri-temp-cold-line", watts: 1500, continuousWatts: 1100, peakWatts: 4500, loadCycle: 0.70, hoursPerDay: 4, qty: 1, category: "Climate", type: "ac", setupTypes: ["marine"], seasons: ["summer"], loadClass: "seasonal", activeSeasons: ["summer"], notes: "Startup peak ~4500W (3× running). Requires large inverter with high surge capacity." },
  { id: "marine-watermaker-ac", label: "Watermaker (240V)", icon: "ri-drop-line", watts: 500, continuousWatts: 500, peakWatts: 800, hoursPerDay: 2, qty: 1, category: "Plumbing", type: "ac", setupTypes: ["marine"] },
  { id: "battery-charger-ac", label: "Battery Charger (240V)", icon: "ri-battery-charge-line", watts: 600, continuousWatts: 600, peakWatts: 700, hoursPerDay: 2, qty: 1, category: "Electronics", type: "ac", setupTypes: ["marine", "van", "rv"] },
];

// ─── Types ───────────────────────────────────────────────────────────────────

export type AlternatorType = "standard" | "smart";
export type EngineType = "diesel" | "petrol" | "outboard" | "inboard";

export interface AlternatorDetails {
  hasAlternator: boolean;
  alternatorAmps: number;
  alternatorType: AlternatorType;
  engineType: EngineType;
}

export interface SavedSetup {
  id: string;
  name: string;
  setupType: string;
  setupLabel: string;
  setupColor: string;
  voltage: number;
  selectedSeasons: string[];
  avgSunHours: number | null;
  locationName: string;
  locationLat?: number | null;
  locationLon?: number | null;
  locationCountry?: string | null;
  savedAt: string;
  autonomyDays?: number;
  // Panel configuration
  selectedCharging?: string[];
  selectedMount?: string;
  tilt?: number;
  roofDirection?: number;
  shadeRisk?: string;
  // Engine & alternator (van, rv, marine only)
  alternator?: AlternatorDetails;
  // Vehicle identification
  vehicleMake?: string;
  vehicleModel?: string;
  vehicleYear?: string;
  // Power mode
  powerMode?: string;
  // Installation zones (panel area per zone)
  installationZones?: import("@/components/setup/InstallationZones").InstallationZone[];
}

export interface LoadItem {
  id: string;
  presetId: string | null;
  label: string;
  icon: string;
  watts: number;
  /** Continuous running watts (if different from rated watts) */
  continuousWatts?: number;
  /** Peak/startup watts */
  peakWatts?: number;
  /** Load cycle fraction 0–1 (e.g. 0.35 = compressor runs 35% of the time) */
  loadCycle?: number;
  hoursPerDay: number;
  qty: number;
  type: LoadType;
  category: string;
  enabled: boolean;
  notes?: string;
  /** Load class: year-round runs identically every season; seasonal only in assignedSeasons */
  loadClass?: LoadClass;
  /** If loadClass is "seasonal", which seasons this load is active in */
  activeSeasons?: Season[];
  /** Priority classification: critical = never shed, flexible = weather/SOC aware, opportunistic = run when surplus */
  priority?: LoadPriority;
  /** How the load is used — continuous hours/day or cyclic (N uses × duration) */
  usageMode?: UsageMode;
  /** For cyclic loads: number of uses per day */
  cycleCount?: number;
  /** For cyclic loads: duration per use in minutes */
  cycleDurationMinutes?: number;
  /** Concurrent group for overlap/conflict detection */
  concurrentGroup?: ConcurrentGroup;
  /** Scheduled time segments for 24h timeline planning (from wizard or user edits) */
  scheduledSegments?: { startHour: number; endHour: number }[] | null;
  /** Selected fuel mode for dual-fuel appliances (e.g. Truma water heater) */
  selectedFuelIndex?: number;
  /** Available fuel modes (copied from preset at creation time) */
  fuelModes?: FuelMode[];
  /** User-selected brand override (from spec editor) */
  customBrand?: string;
  /** User-selected model override (from spec editor) */
  customModel?: string;
  /** Link to canonical appliance_specs database entry */
  applianceSpecId?: string;
  /** Standby/phantom power draw in watts when the appliance is "off" but still connected (AC loads only).
   *  Used by the standby configuration modal to show hidden consumption. */
  standbyWatts?: number;
}

export interface SetupLoads {
  setupId: string;
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
}

export type Season = "spring" | "summer" | "autumn" | "winter";

// Always Summer → Autumn → Winter → Spring
export const SEASONS: Season[] = ["summer", "autumn", "winter", "spring"];

export const SEASON_LABELS: Record<Season, string> = {
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
};

export const SEASON_ICONS: Record<Season, string> = {
  spring: "ri-seedling-line",
  summer: "ri-sun-line",
  autumn: "ri-leaf-line",
  winter: "ri-snowflake-line",
};

// Fixed hex colours for season — used with hex alpha suffixes e.g. ${c}25 in downstream components.
// Summer → Autumn → Winter → Spring order matches SEASONS array above.
export const SEASON_COLORS: Record<Season, string> = {
  summer: "#fbbf24",
  autumn: "#fb923c",
  winter: "#60a5fa",
  spring: "#34d399",
};

/** Per-season override for a single load */
export interface SeasonalOverride {
  enabled: boolean;
  hoursPerDay?: number;
  cycleCount?: number;
  cycleDurationMinutes?: number;
}

/** Per-load standby override. No season suffix — standby is seasonless. */
export interface StandbyOverride {
  enabled: boolean;
  hoursPerDay?: number;
}

/** A named load profile belonging to a specific setup */
export interface SavedLoadProfile {
  id: string;
  setupId: string;
  name: string;
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
  savedAt: string;
  /** Per-load, per-season overrides. Key format: `${loadId}-${season}` */
  seasonalOverrides?: Record<string, SeasonalOverride>;
  /** Per-load standby overrides. Key format: `${loadId}` (no season — standby is seasonless) */
  standbyOverrides?: Record<string, StandbyOverride>;
  /** Whether the inverter should be off in standby mode (saves ~480Wh/day idle draw) */
  inverterOffInStandby?: boolean;
}

// Returns the active load profile id for a given setup from localStorage
export function getActiveLoadProfileId(setupId: string): string | null {
  const map = safeParseJson(localStorage.getItem("offgrid_active_load_profile"), {} as Record<string, string>);
  return map[setupId] ?? null;
}
export function setActiveLoadProfileId(setupId: string, profileId: string) {
  try {
    const map = safeParseJson(localStorage.getItem("offgrid_active_load_profile"), {} as Record<string, string>);
    map[setupId] = profileId;
    localStorage.setItem("offgrid_active_load_profile", JSON.stringify(map));
  } catch { /* ignore */ }
}

// Load all saved load profiles from localStorage
export function loadAllLoadProfiles(): SavedLoadProfile[] {
  try {
    const raw = safeParseJson(localStorage.getItem("offgrid_load_profiles"), [] as unknown[]);
    return raw.map((item) => normalizeLoadProfile(item));
  }
  catch { return []; }
}

// Persist all saved load profiles to localStorage
export function saveAllLoadProfiles(profiles: SavedLoadProfile[]) {
  localStorage.setItem("offgrid_load_profiles", JSON.stringify(profiles));
}

/** Append new load items to the active profile for a setup. Creates profile if needed. */
export function appendLoadItemsToProfile(
  setupId: string,
  type: LoadType,
  items: LoadItem[],
  baseProfile?: SavedLoadProfile,
): void {
  const all = loadAllLoadProfiles();
  let profile = baseProfile && baseProfile.setupId === setupId
    ? { ...baseProfile }
    : all.find((p) => p.setupId === setupId);
  if (!profile) {
    profile = {
      id: `profile-${setupId}-${Date.now()}`,
      setupId,
      name: "Default",
      dcLoads: [],
      acLoads: [],
      savedAt: new Date().toISOString(),
    };
    all.push(profile);
  }
  if (type === "dc") {
    profile.dcLoads = [...profile.dcLoads, ...items];
  } else {
    profile.acLoads = [...profile.acLoads, ...items];
  }
  profile.savedAt = new Date().toISOString();
  const idx = all.findIndex((p) => p.setupId === setupId);
  if (idx >= 0) all[idx] = profile; else all.push(profile);
  saveAllLoadProfiles(all);
  // Also update active profile mapping
  setActiveLoadProfileId(setupId, profile.id);

  // Sync to Supabase as fire-and-forget
  getSupabaseUserId().then((userId) => {
    if (userId) {
      supabase.from("load_profiles").upsert({
        id: profile!.id,
        user_id: userId,
        system_id: profile!.setupId,
        name: profile!.name,
        dc_loads: profile!.dcLoads,
        ac_loads: profile!.acLoads,
        seasonal_overrides: profile!.seasonalOverrides ?? {},
        standby_overrides: profile!.standbyOverrides ?? {},
        inverter_off_in_standby: profile!.inverterOffInStandby ?? true,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" }).then(() => {
        // Refresh Watt snapshot so loads are current
        refreshSnapshot(profile!.setupId);
      });
    }
  });
}


async function getSupabaseUserId(): Promise<string | null> {
  if (DEV_FORCE_LOGIN) return DEV_USER_ID;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id ?? null;
}

// Load all load profiles for the current user from Supabase.
// Falls back to localStorage if not logged in.
export async function loadAllLoadProfilesAsync(systemId?: string): Promise<SavedLoadProfile[]> {
  const userId = await getSupabaseUserId();
  if (userId) {
    let query = supabase
      .from("load_profiles")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    if (systemId) query = query.eq("system_id", systemId);
    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      return data.map((r) => normalizeLoadProfile(r));
    }
  }
  // Fallback: localStorage
  const local = loadAllLoadProfiles();
  return systemId ? local.filter((p) => p.setupId === systemId) : local;
}

// Upsert a single load profile to Supabase (and localStorage as backup).
export async function upsertLoadProfileAsync(profile: SavedLoadProfile): Promise<void> {
  const userId = await getSupabaseUserId();
  // Always write to localStorage as backup
  const local = loadAllLoadProfiles();
  const idx = local.findIndex((p) => p.id === profile.id);
  if (idx >= 0) local[idx] = profile; else local.push(profile);
  saveAllLoadProfiles(local);

  if (userId) {
    await supabase.from("load_profiles").upsert({
      id: profile.id,
      user_id: userId,
      system_id: profile.setupId,
      name: profile.name,
      dc_loads: profile.dcLoads,
      ac_loads: profile.acLoads,
      seasonal_overrides: profile.seasonalOverrides ?? {},
      standby_overrides: profile.standbyOverrides ?? {},
      inverter_off_in_standby: profile.inverterOffInStandby ?? true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    // Refresh Watt snapshot so it has the latest loads
    refreshSnapshot(profile.setupId);
  }
}

// Delete a load profile from Supabase and localStorage.
export async function deleteLoadProfileAsync(id: string): Promise<void> {
  const userId = await getSupabaseUserId();
  // Always remove from localStorage
  const local = loadAllLoadProfiles().filter((p) => p.id !== id);
  saveAllLoadProfiles(local);

  if (userId) {
    await supabase.from("load_profiles").delete().eq("id", id).eq("user_id", userId);
  }
}

// On login: migrate any localStorage load profiles to Supabase.
// Only runs if the user has no profiles in Supabase yet.
export async function migrateLoadProfilesToSupabase(userId: string): Promise<void> {
  const { data: existing } = await supabase
    .from("load_profiles").select("id").eq("user_id", userId).limit(1);
  if (existing && existing.length > 0) return; // already migrated

  const local = loadAllLoadProfiles();
  for (const profile of local) {
    await supabase.from("load_profiles").upsert({
      id: profile.id,
      user_id: userId,
      system_id: profile.setupId,
      name: profile.name,
      dc_loads: profile.dcLoads,
      ac_loads: profile.acLoads,
      seasonal_overrides: profile.seasonalOverrides ?? {},
      standby_overrides: profile.standbyOverrides ?? {},
      inverter_off_in_standby: profile.inverterOffInStandby ?? true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
  }
}

/**
 * Heals orphaned load profiles whose setupId no longer matches any saved setup.
 *
 * This happens when a setup is re-saved (generating a new UUID) after a profile
 * was created — the profile still has the old setupId.
 *
 * Strategy:
 *  1. Find all setupIds referenced by profiles that don't exist in savedSetups.
 *  2. For each orphaned setupId, find the best candidate saved setup to re-link to:
 *     -If there is only one saved setup, use it.
 *     -Otherwise use the currently active setup id.
 *  3. Re-write the orphaned profiles with the new setupId.
 *  4. Also fix offgrid_active_setup_id if it points to a non-existent setup.
 *
 * Returns true if any repairs were made.
 */
export function healOrphanedProfiles(
  savedSetups: Array<{ id: string }>,
  activeSetupId: string | null,
): { repaired: boolean; newActiveId: string | null } {
  if (savedSetups.length === 0) return { repaired: false, newActiveId: null };

  const validIds = new Set(savedSetups.map((s) => s.id));
  const profiles = loadAllLoadProfiles();

  // Determine the best fallback setup id
  const fallbackId =
    (activeSetupId && validIds.has(activeSetupId) ? activeSetupId : null) ??
    savedSetups[0].id;

  let repaired = false;

  const healed = profiles.map((p) => {
    if (!validIds.has(p.setupId)) {
      repaired = true;
      return { ...p, setupId: fallbackId };
    }
    return p;
  });

  if (repaired) {
    saveAllLoadProfiles(healed);

    // Also fix the active load profile map — re-key any orphaned entries
    try {
      const map: Record<string, string> = safeParseJson(
        localStorage.getItem("offgrid_active_load_profile") || ""
      );
      const newMap: Record<string, string> = {};
      for (const [sid, pid] of Object.entries(map)) {
        const targetSid = validIds.has(sid) ? sid : fallbackId;
        // Only keep the last one if multiple orphans collapse to the same fallback
        newMap[targetSid] = pid;
      }
      localStorage.setItem("offgrid_active_load_profile", JSON.stringify(newMap));
    } catch { /* ignore */ }
  }

  // If the active setup ID is invalid, return the fallback as the new active
  const newActiveId = (activeSetupId && !validIds.has(activeSetupId)) ? fallbackId : null;
  
  return { repaired, newActiveId };
}

export const LOAD_CATEGORIES_DC = [
  "Lighting", "Refrigeration", "Electronics", "Ventilation", "Heating",
  "Plumbing", "Navigation", "Safety", "Entertainment", "Tools", "Cooking", "Climate",
  "Thermal / Water Heating",
];

export const LOAD_CATEGORIES_AC = [
  "Cooking", "Refrigeration", "Climate", "Hot Water", "Entertainment",
  "Electronics", "Laundry", "Power Tools", "Plumbing", "Transport",
];

// ─── Curated default load IDs per setup type ─────────────────────────────────
// These are hand-picked to avoid duplicates (e.g. only one fridge per setup)
// and represent the most common real-world loads for each setup type.

const CURATED_DC_DEFAULTS: Record<string, string[]> = {
  van: [
    "led-strip", "led-reading",
    "12v-fridge-40l",
    "usb-charging", "laptop-12v", "4g-router",
    "roof-fan",
    "water-pump-12v",
    "12v-kettle",
  ],
  rv: [
    "led-downlight", "exterior-led",
    "12v-fridge-60l",
    "usb-charging", "laptop-12v", "wifi-router",
    "roof-fan",
    "water-pump-12v",
    "12v-tv",
    "stereo-12v",
  ],
  cabin: [
    "cabin-lighting", "exterior-led",
    "usb-charging", "laptop-12v", "wifi-router",
    "security-cam",
    "pump-pressure-cabin",
  ],
  marine: [
    "anchor-light", "nav-lights",
    "12v-fridge-60l",
    "usb-charging", "laptop-12v",
    "nav-electronics", "vhf-radio", "ais-transponder", "autopilot",
    "water-pump-12v",
    "bilge-pump",
  ],
  shed: [
    "workshop-led",
    "usb-charging", "laptop-12v", "wifi-router",
    "battery-charger-12v",
    "security-cam",
    "alarm-system",
  ],
  ute: [
    // Lighting
    "ute-canopy-light",
    "ute-work-light",
    // Refrigeration — the most common ute load
    "ute-dual-fridge",
    // Electronics & comms
    "usb-charging",
    "uhf-cb-radio",
    "gps-unit",
    "4g-router",
    "sat-communicator",
    "dual-battery-monitor",
    // Tools & recovery
    "tyre-inflator",
    "ute-air-compressor-12v",
    "ute-water-pump-12v",
    "battery-charger-12v",
    // Cooking
    "12v-kettle",
    // Comfort
    "12v-fan",
    "ute-rooftop-tent-fan",
    "diesel-heater-full",
  ],
};

const CURATED_AC_DEFAULTS: Record<string, string[]> = {
  van: [
    "induction-cooktop",
    "coffee-machine",
    "laptop-ac",
    "starlink-ac",
  ],
  rv: [
    "induction-cooktop",
    "microwave-small",
    "coffee-machine",
    "tv-32",
    "laptop-ac",
    "fridge-ac-180l",
    "air-con-small",
  ],
  cabin: [
    "induction-cooktop",
    "microwave",
    "fridge-ac-300l",
    "tv-55",
    "laptop-ac",
    "desktop-pc",
    "washing-machine",
    "air-con-small",
    "heat-pump-hw",
    "starlink-ac",
  ],
  marine: [
    "laptop-ac",
    "battery-charger-ac",
    "marine-watermaker-ac",
    "starlink-ac",
  ],
  shed: [
    "laptop-ac",
    "angle-grinder",
    "air-compressor-small",
    "bench-grinder",
    "dust-extractor",
    "3d-printer",
  ],
  ute: [
    // Cooking — most common camp use
    "kettle-ac",
    "induction-cooktop",
    "coffee-machine",
    "toaster-oven",
    // Electronics
    "laptop-ac",
    "ute-laptop-charger",
    // Trade / work tools
    "ute-battery-charger-240v",
    "ute-drill-impact",
    "ute-angle-grinder",
    // Transport
    "ebike-charger",
  ],
};

function presetToLoadItem(p: LoadPreset): LoadItem {
  return {
    id: `${p.id}-default-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    presetId: p.id,
    label: p.label,
    icon: p.icon,
    watts: p.watts,
    continuousWatts: p.continuousWatts,
    peakWatts: p.peakWatts,
    loadCycle: p.loadCycle,
    hoursPerDay: p.hoursPerDay,
    qty: p.qty,
    type: p.type,
    category: p.category,
    enabled: true,
    notes: p.notes,
    loadClass: p.loadClass ?? "year-round",
    activeSeasons: p.activeSeasons,
    priority: p.priority ?? "flexible",
    usageMode: p.usageMode ?? "continuous",
    cycleCount: p.cycleCount,
    cycleDurationMinutes: p.cycleDurationMinutes,
    concurrentGroup: p.concurrentGroup,
    fuelModes: p.fuelModes,
    selectedFuelIndex: p.defaultFuelIndex,
    customBrand: p.brand,
    customModel: p.model,
    standbyWatts: (p as any).standbyWatts,
  };
}

// Helper: get common loads for a setup type (for the "Common Loads" button)
// Returns presets not already in the current load list
export function getCommonLoadsForSetup(
  setupType: string,
  selectedSeasons: string[],
  type: LoadType,
  existingPresetIds: string[]
): LoadPreset[] {
  const presets = type === "dc" ? DC_LOAD_PRESETS : AC_LOAD_PRESETS;
  const curatedIds = type === "dc"
    ? (CURATED_DC_DEFAULTS[setupType] || [])
    : (CURATED_AC_DEFAULTS[setupType] || []);

  return curatedIds
    .map((id) => presets.find((p) => p.id === id))
    .filter((p): p is LoadPreset => {
      if (!p) return false;
      if (existingPresetIds.includes(p.id)) return false;
      if (
        p.seasons && p.seasons.length > 0 &&
        selectedSeasons.length > 0 &&
        !p.seasons.some((s) => selectedSeasons.includes(s))
      ) return false;
      return true;
    });
}