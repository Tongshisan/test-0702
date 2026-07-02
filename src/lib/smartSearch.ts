/**
 * Smart search utility for community Q&A
 * Handles: synonym expansion, fuzzy/partial matching, intent stripping,
 * number normalisation, tag boosting, title weighting, confidence scoring
 */

// ─── Synonym clusters ─────────────────────────────────────────────────────────
const SYNONYM_CLUSTERS: string[][] = [
  ["wire", "cable", "conductor", "wiring", "lead", "loom"],
  ["gauge", "gauge", "awg", "mm2", "mm²", "size", "sizing", "cross-section", "thickness"],
  ["battery", "batteries", "cell", "cells", "bank", "storage", "accumulator"],
  ["solar", "panel", "panels", "pv", "photovoltaic", "array", "module", "modules"],
  ["mppt", "charge controller", "charger controller", "regulator", "solar charger", "smartsolar"],
  ["inverter", "inverter-charger", "multiplus", "quattro", "victron", "sinusoidal", "pure sine"],
  ["dc-dc", "dcdc", "b2b", "battery to battery", "redarc", "bcdc", "orion", "dc charger", "dc-dc charger"],
  ["van", "camper", "caravan", "motorhome", "rv", "sprinter", "transit", "hiace", "ducato", "4wd", "4x4"],
  ["cabin", "shed", "off-grid home", "tiny house", "shack", "cottage", "remote"],
  ["marine", "boat", "yacht", "vessel", "sailboat", "catamaran"],
  ["lithium", "lifepo4", "lifepo", "lfp", "lithium iron", "lithium phosphate", "li-ion"],
  ["agm", "lead acid", "lead-acid", "flooded", "gel", "vrla", "sealed lead"],
  ["fuse", "breaker", "protection", "mcb", "anl", "circuit breaker", "fusing", "overcurrent"],
  ["alternator", "vehicle charging", "starter battery", "cranking", "engine charging"],
  ["voltage", "volts", "volt", "12v", "24v", "potential"],
  ["current", "amps", "ampere", "amperage", "amp", "ah", "amp hour", "ampere hour"],
  ["watt", "watts", "power", "wh", "watt hour", "kilowatt", "kw", "kwh"],
  ["temperature", "temp", "heat", "cold", "thermal", "celsius", "degrees"],
  ["enough", "sufficient", "adequate", "suitable", "work", "handle", "support"],
  ["cut out", "cutout", "shutdown", "trip", "fault", "error", "fail", "failing", "stops"],
  ["connect", "connection", "wiring", "install", "installation", "setup", "hook up"],
  ["charge", "charging", "recharge", "top up", "bulk", "absorption", "float"],
  ["discharge", "draw", "load", "consumption", "drain", "use"],
  ["capacity", "ah", "amp hour", "storage", "size", "how much", "enough"],
  ["mppt", "maximum power point", "tracking", "harvest"],
  ["bms", "battery management", "protection board", "balancer"],
  ["shunt", "monitor", "monitoring", "bmv", "cerbo", "victron connect", "battery monitor"],
];

// ─── Intent/filler words to strip before matching ─────────────────────────────
const FILLER_WORDS = new Set([
  "will", "is", "can", "how", "what", "should", "do", "does", "i", "my", "the",
  "a", "an", "for", "in", "on", "at", "to", "of", "and", "or", "but", "with",
  "be", "are", "was", "were", "have", "has", "had", "get", "got", "use", "using",
  "need", "want", "would", "could", "which", "that", "this", "it", "its",
  "from", "by", "as", "if", "so", "up", "out", "about", "when", "where", "why",
  "there", "their", "they", "we", "you", "your", "our", "any", "all", "just",
  "also", "too", "very", "really", "quite", "much", "more", "most", "some",
  "than", "then", "now", "still", "already", "even", "only", "not", "no",
]);

// ─── Number normalisation ─────────────────────────────────────────────────────
function normaliseNumbers(text: string): string {
  return text
    .replace(/(\d+)\s*v\b/gi, "$1v")           // 12 V → 12v
    .replace(/(\d+)\s*ah\b/gi, "$1ah")          // 200 Ah → 200ah
    .replace(/(\d+)\s*amp\s*hour/gi, "$1ah")    // 200 amp hour → 200ah
    .replace(/(\d+)\s*wh\b/gi, "$1wh")          // 100 Wh → 100wh
    .replace(/(\d+)\s*kw\b/gi, "$1kw")          // 5 kW → 5kw
    .replace(/(\d+)\s*kwh\b/gi, "$1kwh")        // 5 kWh → 5kwh
    .replace(/(\d+)\s*w\b/gi, "$1w")            // 200 W → 200w
    .replace(/(\d+)\s*mm2\b/gi, "$1mm2")        // 6 mm2 → 6mm2
    .replace(/(\d+)\s*mm²\b/gi, "$1mm2");       // 6 mm² → 6mm2
}

// ─── Build synonym lookup map ─────────────────────────────────────────────────
const SYNONYM_MAP = new Map<string, string[]>();
for (const cluster of SYNONYM_CLUSTERS) {
  for (const term of cluster) {
    const others = cluster.filter((t) => t !== term);
    SYNONYM_MAP.set(term.toLowerCase(), others);
  }
}

function getSynonyms(word: string): string[] {
  return SYNONYM_MAP.get(word.toLowerCase()) ?? [];
}

// ─── Tokenise and clean a query ───────────────────────────────────────────────
export function tokenise(text: string): string[] {
  const normalised = normaliseNumbers(text.toLowerCase());
  return normalised
    .split(/[\s,.\-!?;:()/]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !FILLER_WORDS.has(w));
}

// ─── Expand tokens with synonyms ─────────────────────────────────────────────
export function expandTokens(tokens: string[]): string[] {
  const expanded = new Set<string>(tokens);
  for (const token of tokens) {
    for (const syn of getSynonyms(token)) {
      // Add each word of multi-word synonyms
      syn.split(/\s+/).forEach((w) => expanded.add(w));
    }
  }
  return Array.from(expanded);
}

// ─── Score a single question against a query ─────────────────────────────────
export interface SearchResult {
  score: number;
  confidence: "high" | "medium" | "low";
  matchedTerms: string[];
}

export function scoreQuestion(
  query: string,
  title: string,
  body: string,
  tags: string[]
): SearchResult {
  const queryTokens = tokenise(query);
  const expandedTokens = expandTokens(queryTokens);

  const normTitle = normaliseNumbers(title.toLowerCase());
  const normBody = normaliseNumbers(body.toLowerCase());
  const normTags = tags.map((t) => t.toLowerCase()).join(" ");

  let score = 0;
  const matchedTerms: string[] = [];

  for (const token of expandedTokens) {
    const isOriginal = queryTokens.includes(token);
    const isSynonym = !isOriginal;

    // Title match (weighted 3×)
    if (normTitle.includes(token)) {
      score += isOriginal ? 3 : 2;
      if (!matchedTerms.includes(token)) matchedTerms.push(token);
    }

    // Tag match (weighted 2×)
    if (normTags.includes(token)) {
      score += isOriginal ? 2 : 1.5;
      if (!matchedTerms.includes(token)) matchedTerms.push(token);
    }

    // Body match (weighted 1×)
    if (normBody.includes(token)) {
      score += isOriginal ? 1 : 0.5;
      if (!matchedTerms.includes(token)) matchedTerms.push(token);
    }

    // Partial/fuzzy match in title (token is substring of a word or vice versa)
    if (!normTitle.includes(token)) {
      const titleWords = normTitle.split(/\s+/);
      for (const w of titleWords) {
        if (w.length > 3 && (w.includes(token) || token.includes(w))) {
          score += isSynonym ? 0.3 : 0.7;
          break;
        }
      }
    }
  }

  // Confidence thresholds
  const maxPossible = expandedTokens.length * 3;
  const ratio = maxPossible > 0 ? score / maxPossible : 0;
  const confidence: "high" | "medium" | "low" =
    ratio >= 0.4 ? "high" : ratio >= 0.2 ? "medium" : "low";

  return { score, confidence, matchedTerms };
}

// ─── Search across a list of questions ───────────────────────────────────────
export interface QuestionSearchResult<T> {
  item: T;
  score: number;
  confidence: "high" | "medium" | "low";
}

export function searchQuestions<T extends { title: string; body: string; tags: string[] }>(
  query: string,
  questions: T[],
  minScore = 1.5
): QuestionSearchResult<T>[] {
  if (!query.trim() || tokenise(query).length === 0) return [];

  return questions
    .map((q) => {
      const result = scoreQuestion(query, q.title, q.body, q.tags);
      return { item: q, score: result.score, confidence: result.confidence };
    })
    .filter(({ score }) => score >= minScore)
    .sort((a, b) => b.score - a.score);
}
