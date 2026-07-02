/**
 * Shared load color definitions for the wizard and /loads page.
 * Extracted from TIMELINE_DEFAULTS so both sides reference the same colours
 * without cross-importing wizard internals.
 *
 * Color philosophy:
 * - Site theme anchors: learn (forest green), build (amber/ochre), warning (orange)
 * - Each load type gets a distinct hue — no two adjacent loads share the same color
 * - Orange is reserved for the highest-draw cooking appliances only (not ALL cooking)
 * - Teals/greens: water / ventilation / cooling / nature
 * - Ambers/browns: heating / coffee-type
 * - Reds: high-draw heating, induction
 * - Pinks/roses: entertainment
 * - Slates/greys: infrastructure, tools, comms
 */

/**
 * Warm-to-cool power-rank palette.
 * Loads sorted by descending wattage get assigned from index 0 (hottest) upward.
 * This makes the highest-draw loads visually "hotter" (red/orange) and lower-draw
 * loads "cooler" (grey/slate) — consistent across both charts and any load reference UI.
 */
export const POWER_RANK_PALETTE = [
  "#dc2626", // rank 1  — deep red (highest draw, most urgent)
  "#ea580c", // rank 2  — orange-red
  "#d97706", // rank 3  — amber (warning-adjacent)
  "#c8860a", // rank 4  — golden (build-adjacent)
  "#b45309", // rank 5  — deep amber
  "#a0522d", // rank 6  — sienna
  "#78350f", // rank 7  — espresso brown
  "#6b8e5a", // rank 8  — sage green (learn-adjacent)
  "#5a7a96", // rank 9  — slate blue
  "#64748b", // rank 10 — cool grey
  "#78716c", // rank 11 — warm grey
  "#57534e", // rank 12 — stone
];

/**
 * Assign warmer theme colours to higher-wattage loads.
 * Returns a map of load id → colour string.
 * Consistent across PowerEnvelopeGraph, WizardSeasonalEnergyChart, TimeBucketSection
 * and any load list that references actual wattage.
 */
export function getPowerRankedColorMap(
  loads: Array<{ id: string; watts: number }>
): Record<string, string> {
  const sorted = [...loads].sort((a, b) => b.watts - a.watts);
  const map: Record<string, string> = {};
  sorted.forEach((load, i) => {
    map[load.id] = POWER_RANK_PALETTE[Math.min(i, POWER_RANK_PALETTE.length - 1)];
  });
  return map;
}

export const LOAD_COLORS: Record<string, string> = {
  // ── Refrigeration — site learn green ──
  fridge:     "#2d6a4f",  // --color-learn (forest green)

  // ── Lighting — warm amber (site build accent) ──
  lights:     "#c8860a",  // --color-build (golden amber)
  led_strip:  "#c8860a",
  reading_light: "#c8860a",
  downlight:  "#c8860a",
  ceiling_light: "#c8860a",
  courtesy_light: "#c8860a",
  work_light: "#c8860a",
  string_lights: "#c8860a",

  // ── Ventilation / cooling fans — sage green ──
  fan:        "#6b8e5a",
  maxxair:    "#6b8e5a",
  fantastic:  "#6b8e5a",
  sirocco:    "#6b8e5a",
  bora:       "#6b8e5a",
  range_hood: "#6b8e5a",

  // ── Heating — distinct red/coral (heater) vs warm amber (hotwater) ──
  heater:     "#ef4444",  // fire red
  electric_blanket: "#ef4444",
  hotwater:   "#b45309",  // deep amber (distinct from heater red + build amber)

  // ── Water — earthy brown tones (no blue) ──
  pump:       "#a0522d",  // sienna
  watermaker: "#8b4513",  // saddle brown
  bilge:      "#cd853f",  // peru
  macerator:  "#a0522d",

  // ── Personal devices ──
  phone:      "#be185d",  // deeper rose (was violet)
  camera:     "#db2777",  // rose/pink (was purple)
  hair_dryer: "#be185d",
  shaver:     "#be185d",
  straightener: "#be185d",
  cpap:       "#64748b",

  // ── Computing / work ──
  laptop:     "#78716c",  // warm grey (was indigo)
  router:     "#64748b",  // slate
  starlink:   "#64748b",
  starlink_mini: "#64748b",
  tablet:     "#78716c",
  switch:     "#64748b",
  monitor:    "#78716c",

  // ── Entertainment ──
  tv:         "#db2777",  // rose/pink
  speaker:    "#be185d",  // deeper rose
  soundbar:   "#be185d",
  console:    "#db2777",
  projector:  "#db2777",

  // ── Coffee / hot drinks — dark brown ──
  coffee:     "#78350f",  // dark espresso brown
  espresso:   "#78350f",
  pod_coffee: "#78350f",
  kettle:     "#a16207",  // golden olive (distinct from coffee brown + build amber)

  // ── Cooking — orange family but spread out ──
  microwave:  "#ea580c",  // strong orange-red
  toaster:    "#d97706",  // warm amber-orange (site warning-adjacent)
  airfryer:   "#f97316",  // bright orange (reserved for this single item)
  induction:  "#dc2626",  // solid red (high draw cooking, distinct from heater)
  blender:    "#dc2626",
  slow_cooker: "#b45309",

  // ── Climate control ──
  ac:         "#0d9488",  // teal (was sky blue)
  dehumidifier: "#0d9488",

  // ── Navigation / marine ──
  nav:        "#0f766e",  // teal-green
  autopilot:  "#0d9488",  // teal
  vhf:        "#14b8a6",  // lighter teal
  uhf:        "#10b981",  // emerald

  // ── Power infrastructure ──
  inverter:   "#92400e",  // dark amber-brown
  inverter_standby: "#92400e",
  battery_charger: "#71717a",

  // ── Laundry ──
  washing:    "#92400e",  // dark amber-brown (was ocean blue)

  // ── Tools & workshop ──
  tools:      "#57534e",  // stone grey
  grinder:    "#78716c",  // warm grey
  compressor: "#6b7280",  // cool grey
  air_compressor: "#6b7280",
  welder:     "#4b5563",  // dark grey
  drill:      "#52525b",  // zinc
  charger:    "#71717a",  // neutral grey

  // ── Other ──
  radio:      "#6b7280",  // grey
  winch:      "#374151",  // dark grey
  air_pump:   "#a3a847",  // muted olive (was pale sky blue)
  windlass:   "#475569",  // slate
};

/**
 * Return color based on DB grouping_name (canonical canonical).  
 * Falls through to getLoadColor for unknown groupings.
 */
export function getLoadColorByGrouping(groupingName: string | null | undefined, fallbackId?: string, label?: string, category?: string): string {
  if (!groupingName) return getLoadColor(fallbackId ?? "", label, category);
  const g = groupingName.toLowerCase();
  if (g.includes("fridge") || g.includes("refrigerator") || g.includes("compressor fridge") || g.includes("dual zone") || g.includes("chest freezer") || g.includes("freezer")) return LOAD_COLORS.fridge;
  if (g.includes("led") || g.includes("light") || g.includes("downlight") || g.includes("strip light") || g.includes("reading light")) return LOAD_COLORS.lights;
  if (g.includes("roof vent") || g.includes("maxxair") || g.includes("oscillating fan") || g.includes("cabin fan") || g.includes("range hood") || g.includes("bilge blower") || g.includes("rooftop tent fan")) return LOAD_COLORS.fan;
  if ((g.includes("heater") || g.includes("diesel heater") || g.includes("electric heater")) && !g.includes("water") && !g.includes("blanket")) return LOAD_COLORS.heater;
  if (g.includes("electric blanket")) return LOAD_COLORS.heater;
  if (g.includes("water heater") || g.includes("hot water") || g.includes("heat pump")) return LOAD_COLORS.hotwater;
  if (g.includes("water pump") || g.includes("shurflo") || g.includes("jabsco") || g.includes("shower pump") || g.includes("camp shower")) return LOAD_COLORS.pump;
  if (g.includes("watermaker") || g.includes("macerator")) return LOAD_COLORS.watermaker;
  if (g.includes("bilge pump")) return LOAD_COLORS.bilge;
  if (g.includes("air condition") || g.includes("rooftop ac") || g.includes("portable ac") || g.includes("dehumidifier") || g.includes("evaporative")) return LOAD_COLORS.ac;
  if (g.includes("phone") || g.includes("usb") || g.includes("charger") || g.includes("hair dryer") || g.includes("hair straight") || g.includes("electric shaver")) return LOAD_COLORS.phone;
  if (g.includes("laptop") || g.includes("monitor") || g.includes("tablet") || g.includes("desktop")) return LOAD_COLORS.laptop;
  if (g.includes("router") || g.includes("starlink") || g.includes("modem") || g.includes("network switch") || g.includes("nas")) return LOAD_COLORS.router;
  if (g.includes("tv") || g.includes("television") || g.includes("projector") || g.includes("gaming console") || g.includes("soundbar") || g.includes("audio") || g.includes("speaker")) return LOAD_COLORS.tv;
  if (g.includes("coffee") || g.includes("espresso")) return LOAD_COLORS.coffee;
  if (g.includes("kettle")) return LOAD_COLORS.kettle;
  if (g.includes("microwave")) return LOAD_COLORS.microwave;
  if (g.includes("toaster")) return LOAD_COLORS.toaster;
  if (g.includes("air fryer")) return LOAD_COLORS.airfryer;
  if (g.includes("induction") || g.includes("cooktop") || g.includes("blender")) return LOAD_COLORS.induction;
  if (g.includes("slow cooker") || g.includes("rice cooker") || g.includes("bread maker") || g.includes("frypan") || g.includes("oven")) return LOAD_COLORS.slow_cooker;
  if (g.includes("washing") || g.includes("clothes dryer") || g.includes("dishwasher")) return LOAD_COLORS.washing;
  if (g.includes("vhf") || g.includes("uhf") || g.includes("cb radio") || g.includes("ham radio") || g.includes("satellite phone")) return LOAD_COLORS.vhf;
  if (g.includes("chartplotter") || g.includes("navigation") || g.includes("depth") || g.includes("radar") || g.includes("ais") || g.includes("autopilot") || g.includes("windlass")) return LOAD_COLORS.nav;
  if (g.includes("winch")) return LOAD_COLORS.winch;
  if (g.includes("battery charger") || g.includes("tool charger") || g.includes("battery monitor")) return LOAD_COLORS.charger;
  if (g.includes("welder") || g.includes("grinder") || g.includes("compressor") || g.includes("drill") || g.includes("saw") || g.includes("lathe") || g.includes("3d printer") || g.includes("laser")) return LOAD_COLORS.tools;
  if (g.includes("tyre inflator") || g.includes("air pump")) return LOAD_COLORS.air_pump;
  if (g.includes("ev charger") || g.includes("e-bike")) return LOAD_COLORS.inverter;
  if (g.includes("security camera") || g.includes("dash camera") || g.includes("alarm")) return LOAD_COLORS.camera;
  if (g.includes("medical") || g.includes("cpap") || g.includes("satellite communicator")) return LOAD_COLORS.cpap;
  if (g.includes("pool pump")) return LOAD_COLORS.pump;
  return getLoadColor(fallbackId ?? "", label, category);
}

/** Return the canonical colour for a load id, or a sensible fallback.
 *  For DB loads (dynamic ids), pass the label and category for fuzzy matching. */
export function getLoadColor(loadId: string, label?: string, category?: string): string {
  // Exact match first
  if (LOAD_COLORS[loadId]) return LOAD_COLORS[loadId];

  // Fuzzy match by label / category for DB loads or unknown ids
  const haystack = `${loadId} ${label ?? ""} ${category ?? ""}`.toLowerCase();

  if (haystack.includes("fridge") || haystack.includes("refrigeration") || haystack.includes("cooler")) return LOAD_COLORS.fridge;
  if (haystack.includes("light") || haystack.includes("lighting")) return LOAD_COLORS.lights;
  if (haystack.includes("fan") || haystack.includes("ventilation") || haystack.includes("vent") || haystack.includes("hood")) return LOAD_COLORS.fan;
  if (haystack.includes("heater") || haystack.includes("heating") || haystack.includes("diesel heater") || haystack.includes("gas heater")) return LOAD_COLORS.heater;
  if (haystack.includes("hotwater") || haystack.includes("hot water") || haystack.includes("water heater")) return LOAD_COLORS.hotwater;
  if (haystack.includes("pump") || haystack.includes("plumbing") || haystack.includes("water system")) return LOAD_COLORS.pump;
  if (haystack.includes("watermaker") || haystack.includes("desal")) return LOAD_COLORS.watermaker;
  if (haystack.includes("bilge") || haystack.includes("macerator")) return LOAD_COLORS.bilge;
  if (haystack.includes("phone") || haystack.includes("charge") || haystack.includes("usb") || haystack.includes("personal care")) return LOAD_COLORS.phone;
  if (haystack.includes("camera") || haystack.includes("photo")) return LOAD_COLORS.camera;
  if (haystack.includes("laptop") || haystack.includes("computer") || haystack.includes("computing") || haystack.includes("pc")) return LOAD_COLORS.laptop;
  if (haystack.includes("router") || haystack.includes("network") || haystack.includes("wifi") || haystack.includes("switch")) return LOAD_COLORS.router;
  if (haystack.includes("tv") || haystack.includes("television") || haystack.includes("entertainment") || haystack.includes("projector")) return LOAD_COLORS.tv;
  if (haystack.includes("speaker") || haystack.includes("soundbar") || haystack.includes("audio") || haystack.includes("console")) return LOAD_COLORS.speaker;
  if (haystack.includes("coffee") || haystack.includes("espresso") || haystack.includes("pod") || haystack.includes("brew")) return LOAD_COLORS.coffee;
  if (haystack.includes("kettle") || haystack.includes("boil")) return LOAD_COLORS.kettle;
  if (haystack.includes("microwave") || haystack.includes("oven")) return LOAD_COLORS.microwave;
  if (haystack.includes("toaster") || haystack.includes("toast")) return LOAD_COLORS.toaster;
  if (haystack.includes("airfryer") || haystack.includes("air fryer") || haystack.includes("fryer")) return LOAD_COLORS.airfryer;
  if (haystack.includes("induction") || haystack.includes("cooktop") || haystack.includes("blender") || haystack.includes("slow cooker")) return LOAD_COLORS.induction;
  if (haystack.includes("ac") || haystack.includes("air con") || haystack.includes("climate") || haystack.includes("dehumid")) return LOAD_COLORS.ac;
  if (haystack.includes("nav") || haystack.includes("navigation") || haystack.includes("gps") || haystack.includes("marine") || haystack.includes("chart")) return LOAD_COLORS.nav;
  if (haystack.includes("autopilot")) return LOAD_COLORS.autopilot;
  if (haystack.includes("vhf") || haystack.includes("radio") || haystack.includes("marine radio")) return LOAD_COLORS.vhf;
  if (haystack.includes("uhf")) return LOAD_COLORS.uhf;
  if (haystack.includes("inverter") || haystack.includes("power") || haystack.includes("converter")) return LOAD_COLORS.inverter;
  if (haystack.includes("washing") || haystack.includes("washer") || haystack.includes("laundry")) return LOAD_COLORS.washing;
  if (haystack.includes("tool") || haystack.includes("workshop") || haystack.includes("grinder") || haystack.includes("drill") || haystack.includes("compressor") || haystack.includes("welder")) return LOAD_COLORS.tools;
  if (haystack.includes("winch") || haystack.includes("anchor") || haystack.includes("windlass")) return LOAD_COLORS.winch;
  if (haystack.includes("air pump") || haystack.includes("inflat")) return LOAD_COLORS.air_pump;
  if (haystack.includes("starlink") || haystack.includes("satellite")) return LOAD_COLORS.starlink;
  if (haystack.includes("cpap") || haystack.includes("medical")) return LOAD_COLORS.cpap;
  if (haystack.includes("hair") || haystack.includes("shaver") || haystack.includes("straightener")) return LOAD_COLORS.phone;
  if (haystack.includes("electric blanket")) return LOAD_COLORS.heater;
  if (haystack.includes("tablet") || haystack.includes("monitor")) return LOAD_COLORS.laptop;

  return "#64748b";
}