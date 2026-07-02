/**
 * normaliseSupabase.ts — Runtime type normalisation for Supabase JSONB columns
 *
 * Supabase JSONB fields come back as `unknown` at runtime. They could be:
 *   - The expected type (array, object, string, number)
 *   - A stringified JSON blob (e.g. `"[\"a\",\"b\"]"`)
 *   - `null` if the column is empty
 *   - An object when we expected an array (or vice versa)
 *
 * Every read site MUST go through these helpers instead of casting with `as`.
 * The `as` operator is a compile-time fiction — it does NOTHING at runtime.
 */

/** Normalise a JSONB value that should be an array. */
export function normaliseJsonbArray<T>(value: unknown, defaultValue: T[] = []): T[] {
  if (value == null) return defaultValue;
  if (Array.isArray(value)) return value as T[];
  // If Supabase returns a stringified JSON array, try to parse it
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed as T[];
    } catch { /* fall through */ }
  }
  return defaultValue;
}

/** Normalise a JSONB value that should be a Record/object. */
export function normaliseJsonbRecord<T extends Record<string, unknown>>(
  value: unknown,
  defaultValue: T = {} as T
): T {
  if (value == null) return defaultValue;
  if (typeof value === "object" && !Array.isArray(value)) return value as T;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        return parsed as T;
      }
    } catch { /* fall through */ }
  }
  return defaultValue;
}

/** Normalise a JSONB value that should be a string. */
export function normaliseJsonbString(value: unknown, defaultValue: string | null = null): string | null {
  if (value == null) return defaultValue;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return defaultValue;
}

/** Normalise a JSONB value that should be a number. */
export function normaliseJsonbNumber(value: unknown, defaultValue: number | null = null): number | null {
  if (value == null) return defaultValue;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (!isNaN(parsed)) return parsed;
  }
  if (typeof value === "boolean") return value ? 1 : 0;
  return defaultValue;
}

/** Normalise a JSONB value that should be a boolean. */
export function normaliseJsonbBoolean(value: unknown, defaultValue: boolean = false): boolean {
  if (value == null) return defaultValue;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const lower = value.toLowerCase();
    if (lower === "true" || lower === "1" || lower === "yes") return true;
    if (lower === "false" || lower === "0" || lower === "no") return false;
  }
  return defaultValue;
}

/** Normalise a JSONB value that should be a Set of strings (common for learn progress). */
export function normaliseJsonbStringSet(value: unknown, defaultValue: Set<string> = new Set()): Set<string> {
  const arr = normaliseJsonbArray<string>(value, []);
  if (arr.length === 0) return defaultValue;
  return new Set(arr);
}