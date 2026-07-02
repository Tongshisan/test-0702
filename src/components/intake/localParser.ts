export type ParseConfidence = "confirmed" | "likely" | "unknown_brand";

export interface LocalChip {
  id: string;
  category: "vehicle" | "battery" | "panels" | "mppt" | "inverter" | "dcdc" | "alternator" | "voltage";
  label: string;
  detail: string;
  confidence: ParseConfidence;
  icon: string;
}

const KNOWN_BATTERY_BRANDS = [
  "victron", "renogy", "byd", "pylontech", "eg4", "battleborn", "battle born",
  "litime", "ampere time", "epoch", "weize", "lossigy", "chins", "redodo",
  "duel", "enerdrive", "redarc", "projecta", "century", "optima", "fullriver",
  "trojan", "crown", "roll", "discover", "lithium australia",
];

const KNOWN_PANEL_BRANDS = [
  "renogy", "victron", "sunpower", "lg", "jinko", "canadian solar", "longi",
  "q cell", "qcell", "trina", "boviet", "rec", "solaria", "silfab",
  "rich solar", "newpowa", "dokio", "grape solar", "windynation", "suaoki",
  "solaredge", "seraphim", "ja solar", "risen", "redarc",
];

const KNOWN_MPPT_BRANDS = [
  "victron", "renogy", "epever", "srne", "outback", "morningstar", "schneider",
  "steca", "tracer", "aeromax", "phocos", "xantrex", "genasun", "redarc",
  "ctek", "enerdrive", "rich solar",
];

const KNOWN_INVERTER_BRANDS = [
  "victron", "renogy", "aims", "giandel", "bestek", "xantrex", "schneider",
  "outback", "magnum", "samlex", "cotek", "mean well", "enerdrive", "redarc",
  "projecta", "btech", "powertech", "solis", "goodwe", "fronius", "sma",
];

const KNOWN_DCDC_BRANDS = [
  "victron", "redarc", "ctek", "enerdrive", "projecta", "bmpro", "renogy",
  "sterling", "votronic", "waeco", "dometic",
];

const KNOWN_VEHICLE_MAKES = [
  "mercedes", "sprinter", "transit", "ford", "toyota", "mitsubishi",
  "volkswagen", "vw", "fiat", "ducato", "peugeot", "citroen", "iveco",
  "renault", "nissan", "hilux", "ranger", "landcruiser", "prado",
  "patrol", "defender", "discovery", "wrangler", "jeep", "land rover",
  "dodge", "ram", "gmc", "chevrolet", "chevy", "promaster", "hiace",
  "delica", "pajero", "triton", "bt50", "dmax", "colorado", "navara",
  "amarok", "trafic", "master", "movano", "lt", "crafter",
];

const BATTERY_AH_RE = /(\d+(?:\.\d+)?)\s*ah\b/gi;
const BATTERY_QTY_RE = /(\d+)\s*[x×]\s*(\d+)\s*ah/gi;
const BATTERY_CHEM_RE = /\b(lifepo4?|lfp|lithium|agm|gel|lead.acid|lead acid|sla)\b/gi;
const PANEL_WATTS_RE = /(\d+(?:\.\d+)?)\s*w(?:att)?(?:s?)(?:\s+(?:solar|panel|pv))?/gi;
const PANEL_QTY_RE = /(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*w/gi;
const MPPT_MODEL_RE = /\b(\d{2,3})\s*\/\s*(\d{2,3})\b/g;
const MPPT_KEYWORD_RE = /\bmppt\b/gi;
const INVERTER_WATTS_RE = /(\d{3,5})\s*w(?:att)?(?:s?)\s*(?:inverter|inv\b|psw|msw|pure.sine|modified)/gi;
const VOLTAGE_RE = /\b(12|24|48)\s*v(?:olt)?(?:s?)\b/gi;
const ALTERNATOR_RE = /(\d{2,3})\s*a(?:mp)?\s*(?:smart\s+)?alternator|(?:smart|standard|variable)\s+alternator/gi;
const YEAR_RE = /\b(19[7-9]\d|20[0-3]\d)\b/g;

function isBrandKnown(text: string, knownList: string[]): boolean {
  const lower = text.toLowerCase();
  return knownList.some((b) => lower.includes(b));
}

function findBrand(text: string, knownList: string[]): string | null {
  const lower = text.toLowerCase();
  for (const b of knownList) {
    if (lower.includes(b)) return b.charAt(0).toUpperCase() + b.slice(1);
  }
  return null;
}

export function parseLocalChips(text: string): LocalChip[] {
  const chips: LocalChip[] = [];
  const lower = text.toLowerCase();

  const years = [...text.matchAll(YEAR_RE)].map((m) => m[1]);
  const vehicleMake = findBrand(text, KNOWN_VEHICLE_MAKES);

  if (vehicleMake || years.length > 0) {
    const year = years[0] ?? "";
    let model = "";
    if (vehicleMake) {
      const makeIdx = lower.indexOf(vehicleMake.toLowerCase());
      if (makeIdx >= 0) {
        const after = text.slice(makeIdx + vehicleMake.length).trim();
        const nextWords = after.match(/^[\s,]*(\w+(?:\s+\w+)?)/);
        if (nextWords) model = nextWords[1] ?? "";
      }
    }
    const label = [year, vehicleMake, model].filter(Boolean).join(" ");
    chips.push({
      id: "vehicle",
      category: "vehicle",
      label: label || "Vehicle",
      detail: year ? `${year} model` : "Year not detected",
      confidence: vehicleMake && year ? "confirmed" : "likely",
      icon: "ri-car-line",
    });
  }

  const voltMatches = [...text.matchAll(VOLTAGE_RE)];
  if (voltMatches.length > 0) {
    const v = voltMatches[0][1];
    chips.push({
      id: "voltage",
      category: "voltage",
      label: `${v}V System`,
      detail: "Voltage detected in description",
      confidence: "confirmed",
      icon: "ri-flashlight-line",
    });
  }

  const battQtyMatch = [...text.matchAll(BATTERY_QTY_RE)];
  const battAhMatch = [...text.matchAll(BATTERY_AH_RE)];
  const battChemMatch = [...text.matchAll(BATTERY_CHEM_RE)];
  const battBrand = findBrand(text, KNOWN_BATTERY_BRANDS);

  if (battAhMatch.length > 0 || battBrand) {
    const qty = battQtyMatch[0] ? Number(battQtyMatch[0][1]) : 1;
    const ah = battAhMatch[0] ? battAhMatch[0][1] : null;
    const chem = battChemMatch[0] ? battChemMatch[0][1].toUpperCase() : null;
    const knownBrand = battBrand !== null && isBrandKnown(text, KNOWN_BATTERY_BRANDS);

    const parts = [
      battBrand ?? null,
      ah ? `${qty > 1 ? `${qty}×` : ""}${ah}Ah` : null,
      chem ?? null,
    ].filter(Boolean);

    chips.push({
      id: "battery",
      category: "battery",
      label: parts.join(" ") || "Battery",
      detail: ah ? `${Number(ah) * qty}Ah total capacity` : "Capacity not detected",
      confidence: knownBrand && ah ? "confirmed" : battBrand || ah ? "likely" : "unknown_brand",
      icon: "ri-battery-2-charge-line",
    });
  }

  const panelQtyMatch = [...text.matchAll(PANEL_QTY_RE)];
  const panelKeyword = /\b(solar|panel|pv)\b/i.test(text);
  const panelBrand = findBrand(text, KNOWN_PANEL_BRANDS);

  let panelWatts: string | null = null;
  let panelQty = 1;

  if (panelQtyMatch.length > 0) {
    panelQty = Number(panelQtyMatch[0][1]);
    panelWatts = panelQtyMatch[0][2];
  } else {
    const wMatches = [...text.matchAll(PANEL_WATTS_RE)];
    for (const m of wMatches) {
      const w = Number(m[1]);
      if (w >= 10 && w <= 700) { panelWatts = m[1]; break; }
    }
  }

  if ((panelWatts && panelKeyword) || panelBrand) {
    const knownBrand = panelBrand !== null && isBrandKnown(text, KNOWN_PANEL_BRANDS);
    const total = panelWatts ? Number(panelWatts) * panelQty : null;
    const detail = total ? `${total}W total (${panelQty}×${panelWatts}W)` : "Wattage not detected";

    const labelParts = [
      panelBrand ?? null,
      panelWatts ? (panelQty > 1 ? `${panelQty}×${panelWatts}W` : `${panelWatts}W`) : null,
    ].filter(Boolean);

    chips.push({
      id: "panels",
      category: "panels",
      label: labelParts.join(" ") || "Solar Panels",
      detail,
      confidence: knownBrand && panelWatts ? "confirmed" : panelWatts ? "likely" : "unknown_brand",
      icon: "ri-sun-line",
    });
  }

  const mpptModelMatches = [...text.matchAll(MPPT_MODEL_RE)];
  const mpptKeyword = MPPT_KEYWORD_RE.test(text);
  const mpptBrand = findBrand(text, KNOWN_MPPT_BRANDS);

  if (mpptModelMatches.length > 0 || mpptKeyword || mpptBrand) {
    const modelStr = mpptModelMatches[0] ? `${mpptModelMatches[0][1]}/${mpptModelMatches[0][2]}` : null;
    const maxPv = mpptModelMatches[0] ? Number(mpptModelMatches[0][1]) : null;
    const maxA = mpptModelMatches[0] ? Number(mpptModelMatches[0][2]) : null;

    const knownBrand = mpptBrand !== null && isBrandKnown(text, KNOWN_MPPT_BRANDS);
    const labelParts = [mpptBrand ?? null, modelStr ?? null].filter(Boolean);

    chips.push({
      id: "mppt",
      category: "mppt",
      label: labelParts.join(" ") || "MPPT",
      detail: maxA ? `${maxA}A charge · ${maxPv}V max PV` : "Model not fully detected",
      confidence: knownBrand && modelStr ? "confirmed" : (mpptBrand || modelStr) ? "likely" : "unknown_brand",
      icon: "ri-equalizer-line",
    });
  }

  const invMatches = [...text.matchAll(INVERTER_WATTS_RE)];
  const invKeyword = /\binverter\b/i.test(text);
  const invBrand = findBrand(text, KNOWN_INVERTER_BRANDS);
  let invWatts: string | null = null;

  if (invMatches.length > 0) {
    invWatts = invMatches[0][1];
  } else if (invKeyword) {
    const allWatts = [...text.matchAll(/(\d{3,5})\s*w(?:att)?s?/gi)];
    for (const m of allWatts) {
      if (Number(m[1]) >= 600) { invWatts = m[1]; break; }
    }
  }

  if (invBrand || invWatts) {
    const knownBrand = invBrand !== null && isBrandKnown(text, KNOWN_INVERTER_BRANDS);
    const labelParts = [invBrand ?? null, invWatts ? `${invWatts}W` : null].filter(Boolean);
    chips.push({
      id: "inverter",
      category: "inverter",
      label: labelParts.join(" ") || "Inverter",
      detail: invWatts ? `${Number(invWatts) >= 2000 ? "Heavy duty" : "Standard"} inverter` : "Wattage not detected",
      confidence: knownBrand && invWatts ? "confirmed" : (invBrand || invWatts) ? "likely" : "unknown_brand",
      icon: "ri-exchange-line",
    });
  }

  const altMatch = [...text.matchAll(ALTERNATOR_RE)];
  if (altMatch.length > 0) {
    const amps = altMatch[0][1] ?? null;
    const isSmartAlt = /smart/i.test(altMatch[0][0]);
    chips.push({
      id: "alternator",
      category: "alternator",
      label: `${isSmartAlt ? "Smart " : ""}Alternator${amps ? ` ${amps}A` : ""}`,
      detail: isSmartAlt ? "Smart alternator — DC-DC charger needed" : "Standard alternator",
      confidence: amps ? "confirmed" : "likely",
      icon: "ri-refresh-line",
    });
  }

  const dcdcKeyword = /\b(dc.?dc|b2b|battery.to.battery|orion|in-vehicle charger)\b/i.test(text);
  const dcdcBrand = findBrand(text, KNOWN_DCDC_BRANDS);

  if (dcdcKeyword || (dcdcBrand && /redarc|victron|ctek/i.test(text) && /\b(charger|bcdc|dcc)\b/i.test(text))) {
    const labelParts = [dcdcBrand ?? null, "DC-DC"].filter(Boolean);
    chips.push({
      id: "dcdc",
      category: "dcdc",
      label: labelParts.join(" "),
      detail: "In-vehicle battery charger",
      confidence: dcdcBrand ? "confirmed" : "likely",
      icon: "ri-plug-line",
    });
  }

  return chips;
}

const COMMON_WORDS = new Set([
  "i", "a", "an", "the", "and", "or", "but", "with", "for", "from", "to",
  "my", "have", "has", "its", "of", "in", "on", "at", "up", "by", "be",
  "van", "system", "setup", "build", "solar", "battery", "panel", "panels",
  "inverter", "mppt", "charger", "alternator", "diesel", "petrol", "engine",
  "smart", "standard", "variable", "year", "bought", "installed", "using",
  "already", "also", "like", "some", "one", "two", "three", "just",
]);

export function detectUnknownBrands(text: string, chips: LocalChip[]): string[] {
  const knownInChips = chips.map((c) => c.label.split(" ")[0].toLowerCase());
  const allKnown = [
    ...KNOWN_BATTERY_BRANDS, ...KNOWN_PANEL_BRANDS, ...KNOWN_MPPT_BRANDS,
    ...KNOWN_INVERTER_BRANDS, ...KNOWN_DCDC_BRANDS, ...KNOWN_VEHICLE_MAKES,
  ];

  const unknown: string[] = [];
  const words = text.match(/\b[A-Z][a-zA-Z]{2,}\b/g) ?? [];
  for (const word of words) {
    const lower = word.toLowerCase();
    if (COMMON_WORDS.has(lower)) continue;
    if (allKnown.some((k) => lower.includes(k) || k.includes(lower))) continue;
    if (knownInChips.includes(lower)) continue;
    if (unknown.includes(word)) continue;
    unknown.push(word);
  }
  return unknown.slice(0, 3);
}