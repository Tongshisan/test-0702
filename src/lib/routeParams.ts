import { z } from "zod";

// ═════════════════════════════════════════════════════════════════════════════
//  URL / Route Parameter Validation
//  Validators for all parameterized routes in the app
// ═════════════════════════════════════════════════════════════════════════════

// ── Rig ID ──────────────────────────────────────────────────────────────────
export const RigIdParamSchema = z.string().min(1).regex(/^sys-/, { message: "Invalid rig ID format" });

// ── Build ID (used in wizard, templates) ────────────────────────────────────
export const BuildIdParamSchema = z.string().min(1).regex(/^build-/, { message: "Invalid build ID format" });

// ── Trip ID ────────────────────────────────────────────────────────────────
export const TripIdParamSchema = z.string().uuid();

// ── Public Rig Code ─────────────────────────────────────────────────────────
export const PublicRigCodeSchema = z.string().min(4).max(8).regex(/^[A-Z0-9]+$/, { message: "Invalid rig code format" });

// ── Public Trip Token ───────────────────────────────────────────────────────
export const PublicTripTokenSchema = z.string().min(8).max(64);

// ── Load Profile ID ──────────────────────────────────────────────────────────
export const LoadProfileIdSchema = z.string().min(1).regex(/^profile-/, { message: "Invalid profile ID format" });

// ── Location Profile ID ──────────────────────────────────────────────────────
export const LocationProfileIdSchema = z.string().min(1).regex(/^loc-/, { message: "Invalid location ID format" });

// ── Safe validators (return null on failure) ─────────────────────────────────
export function safeParseRigId(id: string | undefined): string | null {
  const result = RigIdParamSchema.safeParse(id);
  return result.success ? result.data : null;
}

export function safeParseTripId(id: string | undefined): string | null {
  const result = TripIdParamSchema.safeParse(id);
  return result.success ? result.data : null;
}

export function safeParsePublicRigCode(code: string | undefined): string | null {
  const result = PublicRigCodeSchema.safeParse(code?.toUpperCase());
  return result.success ? result.data : null;
}

export function safeParsePublicTripToken(token: string | undefined): string | null {
  const result = PublicTripTokenSchema.safeParse(token);
  return result.success ? result.data : null;
}