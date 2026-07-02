/**
 * fuzzySearch.ts — Shared fuzzy matching utilities
 *
 * Levenshtein distance, fuzzy filtering, and "Did You Mean" suggestions.
 * Used across glossary, troubleshooting, marketplace, forum, and more.
 */

// ── Levenshtein distance ────────────────────────────────────────────────────
export function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

// ── Normalised similarity score (0–1) ─────────────────────────────────────
export function fuzzySimilarity(a: string, b: string): number {
  const dist = levenshteinDistance(a.toLowerCase(), b.toLowerCase());
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - dist / maxLen;
}

// ── Find best fuzzy match above a threshold ─────────────────────────────────
export interface FuzzyMatch<T> {
  item: T;
  score: number;
  key: string;
}

export function findBestFuzzyMatch<T>(
  query: string,
  items: T[],
  getKeys: (item: T) => string[],
  threshold = 0.5
): FuzzyMatch<T> | null {
  const raw = query.toLowerCase().trim();
  if (!raw) return null;

  let best: FuzzyMatch<T> | null = null;

  for (const item of items) {
    for (const key of getKeys(item)) {
      const candidate = key.toLowerCase().trim();
      if (!candidate) continue;

      // Exact substring match gets bonus
      if (candidate.includes(raw)) {
        const score = 0.6 + 0.4 * (raw.length / candidate.length);
        if (!best || score > best.score) {
          best = { item, score, key: candidate };
        }
        continue;
      }

      const score = fuzzySimilarity(raw, candidate);
      if (score >= threshold && (!best || score > best.score)) {
        best = { item, score, key: candidate };
      }
    }
  }

  return best;
}

// ── Filter array with fuzzy matching ────────────────────────────────────────
export function fuzzyFilter<T>(
  query: string,
  items: T[],
  getKeys: (item: T) => string[],
  threshold = 0.45
): T[] {
  const raw = query.toLowerCase().trim();
  if (!raw) return items;

  return items.filter((item) => {
    for (const key of getKeys(item)) {
      const candidate = key.toLowerCase().trim();
      if (!candidate) continue;
      if (candidate.includes(raw)) return true;
      if (fuzzySimilarity(raw, candidate) >= threshold) return true;
    }
    return false;
  });
}

// ── Get "Did You Mean" suggestion from a list of strings ────────────────────
export function getFuzzySuggestion(
  query: string,
  candidates: string[],
  threshold = 0.5
): string | null {
  const raw = query.toLowerCase().trim();
  if (!raw) return null;

  let best: { text: string; score: number } | null = null;

  for (const candidate of candidates) {
    const c = candidate.toLowerCase().trim();
    if (!c || c === raw) continue;

    if (c.includes(raw)) {
      const score = 0.6 + 0.4 * (raw.length / c.length);
      if (!best || score > best.score) {
        best = { text: candidate, score };
      }
      continue;
    }

    const score = fuzzySimilarity(raw, c);
    if (score >= threshold && (!best || score > best.score)) {
      best = { text: candidate, score };
    }
  }

  return best?.text ?? null;
}

// ── Batch fuzzy suggestions from DB rows (campsite-style) ───────────────────
export async function fetchFuzzySuggestionFromDB(
  query: string,
  fetchRows: () => Promise<Array<{ name?: string | null }>>,
  threshold = 0.5
): Promise<string | null> {
  const raw = query.toLowerCase().trim();
  if (!raw) return null;

  try {
    const rows = await fetchRows();
    const names = rows
      .map((r) => r.name)
      .filter((n): n is string => typeof n === "string" && n.length > 0);
    return getFuzzySuggestion(raw, names, threshold);
  } catch {
    return null;
  }
}