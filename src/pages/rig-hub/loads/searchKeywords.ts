/**
 * searchKeywords.ts — Generates human-friendly search keywords for appliance presets
 * so that typing "heater" finds heating appliances, "fridge" finds refrigeration, etc.
 */

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  "Heating": ["heater", "heating", "warm", "fire", "diesel heater", "air heater", "space heater", "glow plug", "fan heater"],
  "Thermal / Water Heating": ["water heater", "hot water", "heater", "boiler", "gas water", "shower", "tankless", "water heating", "thermal"],
  "Refrigeration": ["fridge", "refrigerator", "freezer", "cooler", "icebox", "compressor fridge", "cooling", "ice"],
  "Climate": ["air conditioner", "ac", "aircon", "cooling", "cooler", "climate", "split", "mini split", "rooftop ac", "heat pump"],
  "Cooking": ["cook", "cooktop", "stove", "oven", "kitchen", "cooking", "induction", "hot plate", "air fryer", "toaster", "kettle", "espresso", "coffee", "rice cooker", "frypan", "griddle"],
  "Plumbing": ["pump", "water pump", "pressure pump", "shower", "plumbing", "bore", "transfer", "sump", "bilge"],
  "Lighting": ["light", "led", "bulb", "lamp", "illumination", "downlight", "spotlight", "floodlight", "strip", "nav light", "anchor"],
  "Electronics": ["electronic", "device", "phone", "charger", "usb", "laptop", "computer", "tablet", "router", "modem", "wifi", "starlink", "radio", "ham", "cb", "uhf", "gps", "satellite", "communicator", "monitor", "camera", "alarm", "security", "dash cam", "server", "nas", "printer"],
  "Ventilation": ["fan", "vent", "ventilation", "blower", "airflow", "extractor", "exhaust", "tent fan", "roof fan", "maxxair"],
  "Entertainment": ["tv", "television", "music", "stereo", "soundbar", "game", "console", "gaming", "playstation", "xbox", "projector", "cinema", "subwoofer", "speaker", "audio", "screen"],
  "Tools": ["tool", "power tool", "drill", "saw", "workshop", "compressor", "grinder", "welder", "lathe", "bench", "dust", "3d printer", "laser", "circular", "impact", "battery charger", "tyre inflator", "winch", "air compressor"],
  "Navigation": ["nav", "gps", "chart", "plotter", "radar", "vhf", "marine", "boat", "autopilot", "depth", "fish finder", "sounder", "ais", "windlass", "anchor", "compass", "mfd"],
  "Safety": ["safety", "alarm", "camera", "security", "epirb", "beacon", "plb", "sat phone", "bilge", "pump", "warning"],
  "Laundry": ["washer", "washing", "dryer", "laundry", "cleaning", "washing machine", "clothes", "spin"],
  "Hot Water": ["hot water", "water heater", "heater", "boiler", "heat pump", "storage", "instant", "tankless"],
  "Power Tools": ["tool", "power tool", "drill", "saw", "grinder", "welder", "compressor", "circular", "impact", "battery charger", "lathe", "bench", "dust", "3d printer", "laser"],
  "Transport": ["car", "ev", "charger", "electric vehicle", "ebike", "bike", "transport", "vehicle"],
};

/** Get all searchable keywords for a given item */
export function getSearchKeywords(label: string, category: string, brand?: string | null, model?: string | null, notes?: string | null): string[] {
  const keywords: string[] = [];

  // Add label words
  keywords.push(...label.toLowerCase().split(/\s+/).filter((w) => w.length > 2));

  // Add category keywords
  const cat = category ?? "";
  if (CATEGORY_KEYWORDS[cat]) {
    keywords.push(...CATEGORY_KEYWORDS[cat]);
  }

  // Add brand
  if (brand) keywords.push(brand.toLowerCase());

  // Add model
  if (model) keywords.push(...model.toLowerCase().split(/\s+/).filter((w) => w.length > 2));

  // Add notes keywords
  if (notes) {
    const noteWords = notes.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    keywords.push(...noteWords);
  }

  // Add derived keywords from label
  const l = label.toLowerCase();
  if (l.includes("diesel")) keywords.push("diesel heater", "heater", "heating");
  if (l.includes("fridge")) keywords.push("fridge", "refrigerator", "cooler");
  if (l.includes("freezer")) keywords.push("freezer", "fridge", "refrigeration");
  if (l.includes("air con")) keywords.push("air conditioner", "ac", "cooling");
  if (l.includes("kettle")) keywords.push("kettle", "boil", "water");
  if (l.includes("pump")) keywords.push("pump", "water pump", "pressure");
  if (l.includes("fan")) keywords.push("fan", "cooling", "ventilation");
  if (l.includes("light")) keywords.push("light", "lighting", "led");
  if (l.includes("heater")) keywords.push("heater", "heating");
  if (l.includes("hot water")) keywords.push("water heater", "heater", "hot water");
  if (l.includes("water heater")) keywords.push("water heater", "heater", "hot water");
  if (l.includes("cook")) keywords.push("cook", "cooking", "stove");
  if (l.includes("induction")) keywords.push("induction", "cooktop", "cooking");
  if (l.includes("microwave")) keywords.push("microwave", "cooking");
  if (l.includes("toaster")) keywords.push("toaster", "cooking");
  if (l.includes("coffee")) keywords.push("coffee", "espresso", "cooking");
  if (l.includes("tv")) keywords.push("tv", "television", "screen");
  if (l.includes("laptop")) keywords.push("laptop", "computer");
  if (l.includes("router")) keywords.push("router", "wifi", "internet");
  if (l.includes("starlink")) keywords.push("starlink", "internet", "satellite");
  if (l.includes("radio")) keywords.push("radio", "communication");
  if (l.includes("winch")) keywords.push("winch", "recovery");
  if (l.includes("compressor")) keywords.push("compressor", "air", "tools");
  if (l.includes("washer")) keywords.push("washer", "washing", "laundry");
  if (l.includes("dryer")) keywords.push("dryer", "laundry");
  if (l.includes("evap") || l.includes("evaporative")) keywords.push("evaporative", "cooler", "swamp");

  // Deduplicate
  return [...new Set(keywords)];
}

/** Extract all unique brand names from a preset array */
export function extractBrands(presets: Array<{ brand?: string | null }>): string[] {
  const brands = new Set<string>();
  for (const p of presets) {
    if (p.brand && p.brand !== "Generic") {
      brands.add(p.brand);
    }
  }
  return [...brands].sort((a, b) => a.localeCompare(b));
}