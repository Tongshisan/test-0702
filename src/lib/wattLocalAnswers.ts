/**
 * wattLocalAnswers — client-side answer engine for simple terminology questions.
 *
 * Intercepts definition/explanation questions BEFORE they hit the network.
 * No auth, no edge function, no streaming — instant local answers.
 *
 * Coverage:
 *  - Full glossary (100+ terms from glossaryData.ts)
 *  - Wizard-specific terms (rig type, system voltage, autonomy days, etc.)
 *  - General knowledge answers that don't need rig context
 */

import { TERMS, type GlossaryTerm } from "@/pages/glossary/glossaryData";

/* ── Wizard-specific terms not in the main glossary ─────────────────────── */
interface WizardTerm {
  term: string;
  def: string;
  category: string;
  aliases?: string[];
}

const WIZARD_TERMS: WizardTerm[] = [
  {
    term: "rig type",
    def: "The kind of vehicle or structure your electrical system lives in — like a campervan, motorhome, caravan, 4WD, boat, cabin, or trailer. Choosing your rig type helps the wizard pick sensible defaults for solar panel mounting, battery space, and typical appliance loads for that kind of build. It's the first question the wizard asks because everything else flows from it.",
    category: "wizard",
    aliases: ["rig", "rig category", "vehicle type", "build type", "my rig type", "your rig type"],
  },
  {
    term: "system voltage",
    def: "The nominal DC voltage your entire off-grid system runs on — typically 12V, 24V, or 48V. 12V is the most common for vans and small campers; 24V is better for larger systems with high-power inverters (2000W+); 48V is used for serious off-grid homes. The wizard picks this early because it affects every component choice — batteries, panels, inverter, and cable sizing all depend on it.",
    category: "wizard",
    aliases: ["voltage", "nominal voltage", "dc voltage", "battery voltage", "system volts"],
  },
  {
    term: "autonomy days",
    def: "How many days your battery can run your loads without any charging at all — no sun, no alternator, no shore power. It's your safety buffer for bad weather or mechanical trouble. The wizard uses this to size your battery bank: if you use 1,200Wh per day and want 3 days of autonomy, you need at least 3,600Wh of usable battery capacity. More autonomy = bigger (and more expensive) battery.",
    category: "wizard",
    aliases: ["autonomy", "days of autonomy", "backup days", "reserve days"],
  },
  {
    term: "MPPT sizing",
    def: "Choosing a solar charge controller with enough current capacity and voltage headroom for your panel array. The controller's max charge current must handle (total panel watts ÷ battery voltage) × 1.25 safety factor. Its max input voltage must exceed your array's cold-weather open-circuit voltage (Cold Voc), which rises when temperatures drop. Getting this wrong means either a fried controller or wasted solar potential.",
    category: "wizard",
    aliases: ["mppt controller sizing", "charge controller sizing", "solar controller sizing", "controller size"],
  },
  {
    term: "peak sun hours",
    def: "The equivalent number of hours per day your location gets full-strength sunlight — not the same as daylight hours. A location might have 12 hours of daylight but only 4–5 peak sun hours. The wizard uses peak sun hours to calculate how much energy your panels can actually produce each day. This varies massively by season and location.",
    category: "wizard",
    aliases: ["psh", "sun hours", "solar hours", "effective sun hours"],
  },
  {
    term: "charge profile",
    def: "The sequence of voltage and current settings a charger uses to safely fill your battery. It has three stages: Bulk (full current until the battery reaches absorption voltage), Absorption (constant voltage while current tapers), and Float (maintenance voltage to keep the battery topped up). Every battery chemistry needs a different profile — using the wrong one damages batteries.",
    category: "wizard",
    aliases: ["charging profile", "battery charge profile", "charging stages", "multi-stage charging"],
  },
  {
    term: "existing components",
    def: "Gear you already own that you want the wizard to account for — batteries, solar panels, charge controllers, inverters, or DC-DC chargers. When you tell the wizard about existing components, it treats them as a starting point and shows you: (a) whether they're adequate for your loads, (b) what gaps exist, and (c) what you need to add or upgrade. Without existing components, the wizard sizes everything from scratch.",
    category: "wizard",
    aliases: ["existing gear", "my components", "what I have", "already have", "existing equipment", "current setup"],
  },
  {
    term: "load profile",
    def: "The complete list of everything that consumes power in your rig — lights, fridge, inverter, fan, laptop charger, phone charger, water pump, etc. Each load has a wattage, daily runtime, and voltage (DC or AC). The wizard uses your load profile to calculate total daily energy consumption, which directly determines how big your battery and solar array need to be. More accurate loads = more accurate sizing.",
    category: "wizard",
    aliases: ["loads", "appliance list", "power consumption", "energy usage", "daily loads", "what loads", "my loads"],
  },
  {
    term: "solar array",
    def: "The collection of solar panels on your roof wired together. The wizard calculates how many panels you need based on your daily energy consumption and your location's available sunlight. It also checks whether the array will physically fit on your rig's roof. An array can be wired in series (adds voltage), parallel (adds current), or series-parallel (both).",
    category: "wizard",
    aliases: ["panels", "solar panels", "pv array", "panel array", "my panels"],
  },
  {
    term: "battery bank",
    def: "The collection of batteries wired together to store energy for your rig. The wizard sizes your battery bank based on daily energy use × autonomy days. For lithium (LiFePO4), you can safely use about 90% of rated capacity; for AGM lead-acid, only about 50%. The wizard also checks that your battery bank can handle your peak power draw (C-rate).",
    category: "wizard",
    aliases: ["batteries", "battery", "battery system", "house battery", "leisure battery", "my battery"],
  },
];

/* ── General knowledge answers (no rig context needed) ───────────────────── */
interface GeneralAnswer {
  patterns: RegExp[];
  answer: string;
  category: string;
}

const GENERAL_ANSWERS: GeneralAnswer[] = [
  {
    patterns: [
      /how (does|do) (the |)(wizard|calculator|sizing) work/i,
      /what (does|will) (the |)(wizard|calculator) do/i,
      /how (does|do) (this|the) (wizard|calculator) (work|calculate|size)/i,
    ],
    answer: "The wizard works in a simple sequence: (1) You tell it what kind of rig you have, (2) your system voltage, (3) where you'll be using it, (4) what appliances you'll run, and optionally (5) what gear you already own. Then it runs the physics — calculating daily energy use, sizing a battery bank for your autonomy, and sizing a solar array for your location's available sunlight. At the end, you get a complete shopping list with component recommendations, compatibility checks, and a traceable breakdown of every calculation. Nothing is locked — you can refine loads, components, and location anytime in Rig Hub after saving.",
    category: "general",
  },
  {
    patterns: [
      /what (kind of |)(battery|batteries) (should|do) (I|you) (get|use|choose|need)/i,
      /(which|what) battery (chemistry|type)/i,
      /lifepo4 (vs|or|versus) agm/i,
      /agm (vs|or|versus) lifepo4/i,
    ],
    answer: "For most off-grid builds, LiFePO4 (Lithium Iron Phosphate) is the best choice. It gives you about 3,000–6,000 charge cycles, you can safely use 80–95% of the rated capacity, it's about half the weight of lead-acid, and it has no risk of thermal runaway. AGM (Absorbent Glass Mat) is the budget-friendly lead-acid option — about 400–800 cycles and you should only use 50% of capacity to preserve cycle life. The TLDR: if you can afford LiFePO4, get it. If budget is tight, AGM works but you'll replace it sooner.",
    category: "general",
  },
  {
    patterns: [
      /(how|what) (much|many) solar (do|panels) (I|you) need/i,
      /how (to|do I) size (a |my |)solar (array|system)/i,
    ],
    answer: "Solar sizing depends on three things: (1) your daily energy use in watt-hours, (2) your location's available sunlight (peak sun hours), and (3) system efficiency losses. The basic formula: Array watts needed = daily Wh ÷ peak sun hours ÷ system efficiency (roughly 0.75). So if you use 1,200Wh/day in a location with 5 peak sun hours, you'd need about 1,200 ÷ 5 ÷ 0.75 = 320W of solar. The wizard runs this calculation with your actual loads and location — no guesswork needed.",
    category: "general",
  },
  {
    patterns: [
      /12v (vs|or|versus) 24v/i,
      /24v (vs|or|versus) 12v/i,
      /what voltage (should|do) (I|you) (use|choose|pick)/i,
      /which system voltage/i,
    ],
    answer: "12V is the most common choice for vans, utes, and small campers because most DC appliances and vehicle systems run on 12V. 24V is better when you have a larger inverter (2000W+) or a big solar array — it lets you use thinner cables for the same power and runs cooler. The trade-off: at 24V you need a 24V-to-12V converter for 12V appliances. The wizard helps you decide based on your inverter size and total loads.",
    category: "general",
  },
  {
    patterns: [
      /why (do|does) (I|you) need (a |)(bms|battery management system)/i,
      /what (is|does) (a |)(bms|battery management system) do/i,
    ],
    answer: "A BMS (Battery Management System) is the safety brain inside every lithium battery. It continuously monitors each cell's voltage, current, and temperature, and it will disconnect the battery if anything goes outside safe limits — over-voltage, under-voltage, over-current, short circuit, or extreme temperature. Without a BMS, lithium cells can be permanently damaged by overcharging or deep discharge, and in extreme cases can create a fire risk. Every LiFePO4 battery you buy has a BMS built in.",
    category: "general",
  },
];

/* ── Fuzzy matching helpers ──────────────────────────────────────────────── */

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function fuzzyScore(query: string, target: string): number {
  const q = normalize(query);
  const t = normalize(target);
  // Exact match
  if (q === t) return 1;
  // Contains
  if (t.includes(q) || q.includes(t)) return 0.95;
  // Word overlap
  const qWords = new Set(q.split(" ").filter((w) => w.length > 1));
  const tWords = new Set(t.split(" ").filter((w) => w.length > 1));
  const overlap = [...qWords].filter((w) => tWords.has(w)).length;
  if (overlap > 0) return 0.7 + overlap * 0.1;
  // Levenshtein
  const maxLen = Math.max(q.length, t.length);
  const dist = levenshtein(q, t);
  return 1 - dist / maxLen;
}

/* ── Pattern extraction ──────────────────────────────────────────────────── */

const DEF_PATTERNS = [
  /what (does|is|are) ['"]?(.+?)['"]?\??\s*(mean|$)/i,
  /what'?s ['"]?(.+?)['"]?\??$/i,
  /define ['"]?(.+?)['"]?/i,
  /explain ['"]?(.+?)['"]?/i,
  /meaning of ['"]?(.+?)['"]?/i,
  /what (is|are) (a |an |the |)['"]?(.+?)['"]?\??$/i,
  /tell me about ['"]?(.+?)['"]?/i,
  /what does ['"]?(.+?)['"]? (refer to|stand for)/i,
];

function extractTermFromQuestion(question: string): string | null {
  for (const pattern of DEF_PATTERNS) {
    const match = question.match(pattern);
    if (match) {
      // The term is typically in capture group 2 (or 3 for "what is a/the X" pattern)
      const term = (match[2] || match[3] || "").trim();
      if (term && term.length > 1 && term.length < 60) {
        return term.replace(/[?.,!]+$/, "").trim();
      }
    }
  }
  return null;
}

/* ── Main lookup ─────────────────────────────────────────────────────────── */

export interface LocalAnswer {
  term: string;
  definition: string;
  source: "glossary" | "wizard" | "general";
  category: string;
  related?: string[];
}

const THRESHOLD = 0.65;

export function findLocalAnswer(question: string): LocalAnswer | null {
  const normalizedQ = normalize(question);

  // Step 1: Try to extract a specific term from the question
  const extractedTerm = extractTermFromQuestion(question);

  // Step 2: Check wizard terms first (they're app-specific and more likely)
  if (extractedTerm) {
    const wizardResult = searchWizardTerms(extractedTerm);
    if (wizardResult) return wizardResult;
  }

  // Step 3: Check main glossary
  if (extractedTerm) {
    const glossaryResult = searchGlossaryTerms(extractedTerm);
    if (glossaryResult) return glossaryResult;
  }

  // Step 4: Try matching the full question against wizard terms (for aliases)
  const fullWizardMatch = searchWizardTermsByFullQuestion(normalizedQ);
  if (fullWizardMatch) return fullWizardMatch;

  // Step 5: Try matching the full question against glossary terms
  const fullGlossaryMatch = searchGlossaryByFullQuestion(normalizedQ);
  if (fullGlossaryMatch) return fullGlossaryMatch;

  // Step 6: Check general knowledge answers
  const generalResult = searchGeneralAnswers(question);
  if (generalResult) return generalResult;

  return null;
}

function searchWizardTerms(term: string): LocalAnswer | null {
  const normalized = normalize(term);

  // Check exact matches on term name and aliases
  for (const wt of WIZARD_TERMS) {
    if (normalized === normalize(wt.term)) {
      return { term: wt.term, definition: wt.def, source: "wizard", category: wt.category };
    }
    if (wt.aliases) {
      for (const alias of wt.aliases) {
        if (normalized === normalize(alias)) {
          return { term: wt.term, definition: wt.def, source: "wizard", category: wt.category };
        }
      }
    }
  }

  // Fuzzy match on term name
  let best: { entry: WizardTerm; score: number } | null = null;
  for (const wt of WIZARD_TERMS) {
    const score = fuzzyScore(normalized, wt.term);
    if (score > (best?.score ?? THRESHOLD)) best = { entry: wt, score };
    if (wt.aliases) {
      for (const alias of wt.aliases) {
        const aliasScore = fuzzyScore(normalized, alias);
        if (aliasScore > (best?.score ?? THRESHOLD)) best = { entry: wt, score: aliasScore };
      }
    }
  }

  if (best && best.score >= THRESHOLD) {
    return { term: best.entry.term, definition: best.entry.def, source: "wizard", category: best.entry.category };
  }

  return null;
}

function searchGlossaryTerms(term: string): LocalAnswer | null {
  const normalized = normalize(term);

  // Check exact matches
  for (const gt of TERMS) {
    const termName = normalize(gt.term.replace(/\(.*?\)/g, "").trim());
    if (normalized === termName) {
      return { term: gt.term, definition: gt.def, source: "glossary", category: gt.category, related: gt.related };
    }
  }

  // Fuzzy match
  let best: { entry: GlossaryTerm; score: number } | null = null;
  for (const gt of TERMS) {
    const termName = normalize(gt.term.replace(/\(.*?\)/g, "").trim());
    const score = fuzzyScore(normalized, termName);
    if (score > (best?.score ?? THRESHOLD)) best = { entry: gt, score };
  }

  if (best && best.score >= THRESHOLD) {
    return { term: best.entry.term, definition: best.entry.def, source: "glossary", category: best.entry.category, related: best.entry.related };
  }

  return null;
}

function searchWizardTermsByFullQuestion(question: string): LocalAnswer | null {
  // Check if any wizard term alias appears in the question
  let best: { entry: WizardTerm; score: number } | null = null;
  for (const wt of WIZARD_TERMS) {
    const allNames = [wt.term, ...(wt.aliases ?? [])];
    for (const name of allNames) {
      if (question.includes(normalize(name))) {
        const score = normalize(name).length / question.length + 0.5;
        if (score > (best?.score ?? 0)) best = { entry: wt, score };
      }
    }
  }
  if (best) {
    return { term: best.entry.term, definition: best.entry.def, source: "wizard", category: best.entry.category };
  }
  return null;
}

function searchGlossaryByFullQuestion(question: string): LocalAnswer | null {
  // Check if any glossary term name appears in the question
  let best: { entry: GlossaryTerm; score: number } | null = null;
  for (const gt of TERMS) {
    const termName = normalize(gt.term.replace(/\(.*?\)/g, "").trim());
    if (question.includes(termName) && termName.length > 3) {
      const score = termName.length / question.length + 0.3;
      if (score > (best?.score ?? 0)) best = { entry: gt, score };
    }
  }
  if (best) {
    return { term: best.entry.term, definition: best.entry.def, source: "glossary", category: best.entry.category, related: best.entry.related };
  }
  return null;
}

function searchGeneralAnswers(question: string): LocalAnswer | null {
  for (const ga of GENERAL_ANSWERS) {
    for (const pattern of ga.patterns) {
      if (pattern.test(question)) {
        return { term: "", definition: ga.answer, source: "general", category: ga.category };
      }
    }
  }
  return null;
}

/* ── Format answer for display ───────────────────────────────────────────── */

export function formatLocalAnswer(answer: LocalAnswer): { displayText: string; sourceNote: string } {
  let displayText = answer.definition;

  let sourceNote = "";
  if (answer.source === "glossary") {
    sourceNote = `From the OffGrid Manual glossary — ${answer.term}`;
  } else if (answer.source === "wizard") {
    sourceNote = `About the wizard term "${answer.term}"`;
  } else if (answer.source === "general") {
    sourceNote = "General knowledge — for personal advice, ask about your specific rig";
  }

  if (answer.related && answer.related.length > 0) {
    displayText += `\n\nRelated terms: ${answer.related.join(", ")}`;
    // Move related to a follow-up format
    displayText = answer.definition;
  }

  return { displayText, sourceNote };
}

/* ── Quick check: can this question be answered locally? ─────────────────── */

export function canAnswerLocally(question: string): boolean {
  // Skip very short or very long questions
  const trimmed = question.trim();
  if (trimmed.length < 7) return false;
  if (trimmed.length > 200) return false;

  // Skip questions that clearly need rig context or are scenario/advisory questions
  const skipPatterns = [
    // ── Weather / forecast — ALWAYS need real API data, never intercept locally ──
    /\bweather\b/i,
    /\bforecast\b/i,
    /\brain(ing|y|fall|chance)?\b/i,
    /\btemperature\b/i,
    /\bsunny\b/i,
    /\bcloudy\b/i,
    /\bcloud\s*cover\b/i,
    /\bstorm(y|ing)?\b/i,
    /\bhow.*(hot|cold|warm)\b/i,
    /\bover\s+(the\s+)?(next\s+)?\d+\s+(day|week)/i,
    /\bthis\s+week(end)?\b/i,
    /\btoday.*(weather|sun|rain|cloud)\b/i,
    /\bsolar.*(today|tomorrow|this\s+week|forecast|next)\b/i,
    /\bwhat.*(weather|temperature|conditions).*(like|be|expect)\b/i,
    /\bwill\s+it\s+(rain|be\s+sunny|be\s+cloudy|be\s+good)\b/i,
    // Rig-context patterns
    /\bmy\s+(rig|system|build|battery|solar|panel|setup)\b/i,
    /\bmy\s+(loads?|appliances?|inverter|controller|trip|scenario|weekend|winter|summer|spring|autumn)\b/i,
    /how\s+(much|many|big|long).*(I|my|should)/i,
    /(will|can|would)\s+(this|it|my|I)\s+(work|fit|handle|run)/i,
    /(what|which)\s+(should|would)\s+(I|you)\s+(recommend|suggest)/i,
    /(calculate|compute|size|estimate)\s+(for|my)/i,
    /(compare|versus|vs\.?)\s+(these|my)/i,
    // Scenario / advisory / upgrade questions — NEVER intercept these as glossary lookups
    /\b(verify|confirm|check|validate)\s+(this|my|the)\s+(scenario|setup|system|result|calculation|trip|plan)/i,
    /\b(best|optimal|right|good)\s+(upgrade|improvement|next step|component|option)/i,
    /what\s+(could|might|will)\s+(go\s+wrong|happen|fail|break)/i,
    /\b(upgrade|improve|fix|optimise|optimize)\s+(my|the|this)/i,
    /\b(worst.case|rainy|cloudy|no.solar|deficit|surplus|autonomy)\b/i,
    /\b(SoC|state of charge|battery.level)\s*(\d|%|drop|rise|change|at)/i,
    /\b(winter|summer|spring|autumn)\s+(trip|use|energy|consumption|scenario|demand|solar)/i,
    /(trip|travel|camp|off.grid)\s+(plan|ready|readiness|viable|viability|scenario)/i,
    // Capacity / advisory questions that need actual rig data — NEVER answer locally
    /can\s+i\s+add\s+(more|another|an|appliance|load|device|gear)/i,
    /(too many|too much|enough|sufficient)\s+(load|loads|appliance|power|battery|capacity)/i,
    /do\s+i\s+have\s+(too many|too much|enough)\s+(load|loads|battery)/i,
    /without\s+(upgrading|an upgrade|changing)\s+(my|the)\s+(battery|inverter|solar)/i,
    /(add more|more appliance|more load)\s+(to|on)\s+my/i,
    /\b(load|appliance|device)\s+(limit|capacity|headroom|margin)/i,
    // Any question referencing numeric values (these need real context)
    /\d+\s*(wh|kwh|ah|w|kw|v|%|days?)/i,
  ];

  for (const pattern of skipPatterns) {
    if (pattern.test(trimmed)) return false;
  }

  // Check if we have a local answer
  return findLocalAnswer(trimmed) !== null;
}