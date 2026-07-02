import { z } from "zod";

// ═════════════════════════════════════════════════════════════════════════════
//  localStorage Schema Versioning
//  Every schema MUST include __v. Bump __v when shape changes.
//  Use migrateSchema() to upgrade old data without wiping user state.
// ═════════════════════════════════════════════════════════════════════════════

export const CURRENT_SCHEMA_VERSION = 1;

export const VersionedSchema = z.object({
  __v: z.number().default(CURRENT_SCHEMA_VERSION),
});

/**
 * Wrap any schema with a version field.
 * Usage: Versioned(z.object({ ... }))
 */
export function Versioned<T extends z.ZodTypeAny>(schema: T) {
  return schema.and(VersionedSchema);
}

type MigrationFn = (data: Record<string, unknown>) => Record<string, unknown>;

/**
 * Run a schema migration chain on localStorage data.
 * @param raw — the parsed JSON from localStorage
 * @param targetVersion — the version we want
 * @param migrations — map of version number → migration function
 * @returns data upgraded to targetVersion (or null if unrecoverable)
 */
export function migrateSchema(
  raw: unknown,
  targetVersion: number,
  migrations: Record<number, MigrationFn>,
): Record<string, unknown> | null {
  if (raw === null || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const currentVersion = (data.__v as number) ?? 0;

  if (currentVersion >= targetVersion) return data;

  let migrated = { ...data };
  for (let v = currentVersion + 1; v <= targetVersion; v++) {
    const fn = migrations[v];
    if (fn) {
      try {
        migrated = fn(migrated);
      } catch (err) {
        console.error(`[SchemaMigration] v${currentVersion}→v${v} failed:`, err);
        return null;
      }
    }
    migrated.__v = v;
  }

  return migrated;
}

/**
 * Safe read from localStorage with version check and migration.
 * @param key — localStorage key
 * @param schema — Zod schema (must include __v via Versioned())
 * @param defaultValue — fallback if missing / unparseable
 * @param migrations — optional migration chain
 */
export function safeReadVersioned<T>(
  key: string,
  schema: z.ZodType<T>,
  defaultValue: T,
  migrations?: Record<number, MigrationFn>,
): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;

    let parsed: unknown = JSON.parse(raw);

    if (migrations && parsed !== null && typeof parsed === "object") {
      const data = parsed as Record<string, unknown>;
      const currentVersion = (data.__v as number) ?? 0;
      if (currentVersion < CURRENT_SCHEMA_VERSION) {
        const migrated = migrateSchema(data, CURRENT_SCHEMA_VERSION, migrations);
        if (migrated !== null) {
          parsed = migrated;
          // Persist migrated data back to localStorage
          localStorage.setItem(key, JSON.stringify(migrated));
        }
      }
    }

    const result = schema.safeParse(parsed);
    return result.success ? result.data : defaultValue;
  } catch {
    return defaultValue;
  }
}