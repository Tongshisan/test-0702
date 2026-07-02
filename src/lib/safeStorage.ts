// safeStorage.ts — Safe wrappers around localStorage / sessionStorage reads
// Every read site in the codebase should go through these helpers.

import { z, type ZodType } from "zod";

export function safeGetItem<T>(key: string, schema: ZodType<T>, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    const parsed = JSON.parse(raw);
    const result = schema.safeParse(parsed);
    return result.success ? result.data : defaultValue;
  } catch {
    return defaultValue;
  }
}

export function safeSessionGetItem<T>(key: string, schema: ZodType<T>, defaultValue: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return defaultValue;
    const parsed = JSON.parse(raw);
    const result = schema.safeParse(parsed);
    return result.success ? result.data : defaultValue;
  } catch {
    return defaultValue;
  }
}

/** Get a JSON.parse'd value from localStorage without schema (for internal types). Still catches. */
export function getJsonItem<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

/** Lightweight safe JSON.parse — catches errors, returns default. No Zod required. */
export function safeParseJson<T>(raw: string | null, defaultValue: T): T {
  if (!raw) return defaultValue;
  try { return JSON.parse(raw) as T; } catch { return defaultValue; }
}

/** Set an item with try/catch */
export function safeSetItem(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}

export function safeSessionSetItem(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}