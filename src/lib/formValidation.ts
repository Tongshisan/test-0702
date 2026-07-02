import { z } from "zod";

// ═════════════════════════════════════════════════════════════════════════════
//  Form Validation Helpers
//  Zod-based form validation utilities for all forms in the app
// ═════════════════════════════════════════════════════════════════════════════

// ── Common field schemas ──────────────────────────────────────────────────────
export const RequiredStringSchema = z.string().min(1, "This field is required");
export const OptionalStringSchema = z.string().optional();
export const EmailSchema = z.string().email("Please enter a valid email address");
export const PositiveNumberSchema = z.number().positive("Must be a positive number");
export const NonNegativeNumberSchema = z.number().min(0, "Must be 0 or greater");
export const UrlSchema = z.string().url("Please enter a valid URL").optional().or(z.literal(""));

// ── Rig name validation ───────────────────────────────────────────────────────
export const RigNameSchema = z
  .string()
  .min(1, "Rig name is required")
  .max(50, "Rig name must be 50 characters or less")
  .regex(/^[a-zA-Z0-9\s\-_'".()&]+$/, "Rig name contains invalid characters");

// ── Location name validation ──────────────────────────────────────────────────
export const LocationNameSchema = z
  .string()
  .min(1, "Location name is required")
  .max(100, "Location name must be 100 characters or less");

// ── Load item form validation ─────────────────────────────────────────────────
export const LoadItemFormSchema = z.object({
  label: z.string().min(1, "Load name is required").max(80, "Name too long"),
  watts: z.number({ invalid_type_error: "Watts must be a number" }).positive("Watts must be positive").max(50000, "Watts seems too high"),
  hoursPerDay: z.number({ invalid_type_error: "Hours must be a number" }).min(0, "Hours must be 0 or more").max(24, "Hours cannot exceed 24"),
  qty: z.number({ invalid_type_error: "Quantity must be a number" }).int("Quantity must be a whole number").min(1, "Quantity must be at least 1").max(100, "Quantity seems too high"),
  category: z.string().min(1, "Category is required"),
  type: z.enum(["dc", "ac"]),
  notes: z.string().max(500, "Notes must be 500 characters or less").optional(),
});

export type LoadItemFormData = z.infer<typeof LoadItemFormSchema>;

// ── Component form validation ─────────────────────────────────────────────────
export const BatteryFormSchema = z.object({
  brand: z.string().min(1, "Brand is required"),
  model: z.string().min(1, "Model is required"),
  ah: z.number().positive("Capacity must be positive").max(10000, "Capacity seems too high"),
  qty: z.number().int().min(1).max(100),
  chemistry: z.enum(["lifepo4", "agm", "lead-acid", "gel"]),
  voltageV: z.number().refine((v) => [12, 24, 48].includes(v), "Voltage must be 12V, 24V, or 48V"),
});

export const PanelFormSchema = z.object({
  brand: z.string().min(1, "Brand is required"),
  model: z.string().min(1, "Model is required"),
  watts: z.number().positive("Watts must be positive").max(1000, "Panel wattage seems too high"),
  qty: z.number().int().min(1).max(100),
  voc: z.number().positive().max(200).nullable(),
  isc: z.number().positive().max(50).nullable(),
});

export const InverterFormSchema = z.object({
  brand: z.string().min(1, "Brand is required"),
  model: z.string().min(1, "Model is required"),
  watts: z.number().positive("Watts must be positive").max(50000, "Inverter wattage seems too high"),
  type: z.enum(["pure-sine", "modified-sine", "inverter-charger", "all-in-one"]),
});

export const MpptFormSchema = z.object({
  brand: z.string().min(1, "Brand is required"),
  model: z.string().min(1, "Model is required"),
  maxChargeA: z.number().positive("Charge current must be positive").max(500, "Charge current seems too high"),
  maxPvV: z.number().positive().max(1000).nullable(),
});

// ── Safe form validation helper ───────────────────────────────────────────────
/**
 * Validate form data and return typed errors per field.
 * Returns { success: true, data } or { success: false, errors: Record<string, string> }
 */
export function validateForm<T>(
  schema: z.ZodType<T>,
  data: unknown,
): { success: true; data: T } | { success: false; errors: Record<string, string> } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join(".");
    if (!errors[path]) {
      errors[path] = issue.message;
    }
  }
  return { success: false, errors };
}

/**
 * Get a single field error from a Zod error.
 * Useful for inline field validation.
 */
export function getFieldError(
  schema: z.ZodType<unknown>,
  value: unknown,
): string | null {
  const result = schema.safeParse(value);
  if (result.success) return null;
  return result.error.issues[0]?.message ?? "Invalid value";
}