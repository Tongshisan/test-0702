import { z } from "zod";

// ═════════════════════════════════════════════════════════════════════════════
//  Open-Meteo API Response Schemas
//  These validate responses from Open-Meteo archive + forecast endpoints
// ═════════════════════════════════════════════════════════════════════════════

// ── Daily data from archive API ───────────────────────────────────────────────
export const OpenMeteoDailySchema = z.object({
  time: z.array(z.string()),
  shortwave_radiation_sum: z.array(z.number().nullable()),
  temperature_2m_max: z.array(z.number().nullable()).optional(),
  temperature_2m_min: z.array(z.number().nullable()).optional(),
});

// ── Hourly data from forecast API ─────────────────────────────────────────────
export const OpenMeteoHourlySchema = z.object({
  time: z.array(z.string()),
  shortwave_radiation: z.array(z.number().nullable()),
  cloud_cover: z.array(z.number().nullable()),
  direct_radiation: z.array(z.number().nullable()).optional(),
});

// ── Full archive API response ───────────────────────────────────────────────
export const OpenMeteoArchiveResponseSchema = z.object({
  daily: OpenMeteoDailySchema.optional(),
  hourly: OpenMeteoHourlySchema.optional(),
  elevation: z.number().optional(),
  timezone: z.string().optional(),
});

// ── Full forecast API response ────────────────────────────────────────────────
export const OpenMeteoForecastResponseSchema = z.object({
  daily: OpenMeteoDailySchema.optional(),
  hourly: OpenMeteoHourlySchema.optional(),
  timezone: z.string().optional(),
});

// ── Safe parse helpers ──────────────────────────────────────────────────────

export function safeParseOpenMeteoArchive(data: unknown):
  | { success: true; data: z.infer<typeof OpenMeteoArchiveResponseSchema> }
  | { success: false; error: z.ZodError } {
  const result = OpenMeteoArchiveResponseSchema.safeParse(data);
  return result;
}

export function safeParseOpenMeteoForecast(data: unknown):
  | { success: true; data: z.infer<typeof OpenMeteoForecastResponseSchema> }
  | { success: false; error: z.ZodError } {
  const result = OpenMeteoForecastResponseSchema.safeParse(data);
  return result;
}

// ── Default values when API returns malformed data ────────────────────────────
export function getDefaultDailyData(): z.infer<typeof OpenMeteoDailySchema> {
  return {
    time: [],
    shortwave_radiation_sum: [],
    temperature_2m_max: [],
    temperature_2m_min: [],
  };
}

export function getDefaultHourlyData(): z.infer<typeof OpenMeteoHourlySchema> {
  return {
    time: [],
    shortwave_radiation: [],
    cloud_cover: [],
  };
}