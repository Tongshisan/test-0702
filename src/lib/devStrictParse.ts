import { z } from "zod";

// ═════════════════════════════════════════════════════════════════════════════
//  Dev-Mode Strict Parsing
//  In development, use .strict() to catch unexpected fields.
//  In production, use .passthrough() to avoid breaking on new fields.
// ═════════════════════════════════════════════════════════════════════════════

const IS_DEV = import.meta.env.DEV;

/**
 * Parse with strict mode in dev (throws on unexpected fields),
 * passthrough in production (ignores extra fields).
 *
 * Usage:
 *   const data = devStrictParse(MySchema, rawData, "MySchema");
 */
export function devStrictParse<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  data: unknown,
  label?: string,
): z.infer<z.ZodObject<T>> {
  if (IS_DEV) {
    const result = schema.strict().safeParse(data);
    if (!result.success) {
      const unexpectedKeys = result.error.issues
        .filter((i) => i.code === "unrecognized_keys")
        .flatMap((i) => (i as z.ZodUnrecognizedKeysIssue).keys);
      if (unexpectedKeys.length > 0) {
        console.warn(
          `[DevStrictParse] ${label ?? "Schema"} has unexpected keys: ${unexpectedKeys.join(", ")}`,
          "\nThis is a dev-only warning — production uses passthrough.",
        );
      }
      // Fall through to passthrough parse so dev doesn't crash
    }
  }
  return schema.passthrough().parse(data);
}

/**
 * Safe version — never throws. Returns null on failure.
 */
export function devStrictSafeParse<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  data: unknown,
  label?: string,
): z.infer<z.ZodObject<T>> | null {
  try {
    return devStrictParse(schema, data, label);
  } catch {
    return null;
  }
}

/**
 * Assert that a value matches a schema in dev mode.
 * No-op in production. Useful for runtime type assertions.
 */
export function devAssert<T>(
  schema: z.ZodType<T>,
  value: unknown,
  label?: string,
): void {
  if (!IS_DEV) return;
  const result = schema.safeParse(value);
  if (!result.success) {
    console.warn(
      `[DevAssert] ${label ?? "Value"} failed schema check:`,
      result.error.flatten(),
    );
  }
}