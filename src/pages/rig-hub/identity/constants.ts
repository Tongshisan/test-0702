/** Palette + constants shared across identity components */
export const P = {
  bg: "var(--color-card)",
  surface: "var(--color-surface)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aLight: "color-mix(in srgb, var(--color-build) 10%, transparent)",
  aMed: "color-mix(in srgb, var(--color-build) 18%, transparent)",
  aText: "var(--color-build)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  okLight: "color-mix(in srgb, var(--color-success) 10%, transparent)",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
  watch: "var(--color-warning)",
} as const;

export const DIRECTIONS = [
  { label: "N", deg: 0 },
  { label: "NE", deg: 45 },
  { label: "E", deg: 90 },
  { label: "SE", deg: 135 },
  { label: "S", deg: 180 },
  { label: "SW", deg: 225 },
  { label: "W", deg: 270 },
  { label: "NW", deg: 315 },
] as const;

export const TILT_PRESETS = [
  { label: "Flat", deg: 0, desc: "Flush mounted" },
  { label: "Low", deg: 15, desc: "Slight angle" },
  { label: "Medium", deg: 30, desc: "Typical tilt" },
  { label: "Steep", deg: 45, desc: "High latitude" },
  { label: "Wall", deg: 90, desc: "Vertical mount" },
] as const;

export const CHARGING_SOURCE_META: Record<
  string,
  { icon: string; color: string }
> = {
  solar: { icon: "ri-sun-line", color: "var(--color-build)" },
  alternator: { icon: "ri-battery-charge-line", color: "var(--color-success)" },
  shore: { icon: "ri-plug-line", color: "var(--color-travel)" },
};