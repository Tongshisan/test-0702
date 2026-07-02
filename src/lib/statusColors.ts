/**
 * statusColors.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Theme-aware semantic color helpers.
 *
 * WHY THIS EXISTS
 * Components historically hardcoded status colors like "#f97316" (orange),
 * "#16a34a" (green), "#ef4444" (red) as raw hex values. This means they
 * ignored the active palette and always showed Tailwind stock colors.
 *
 * HOW TO USE
 * Instead of hardcoding hex values, read CSS variables at runtime:
 *
 *   style={{ color: statusColors.success }}          // green, theme-aware
 *   style={{ background: statusColors.warningBg }}   // warm amber bg tint
 *   style={{ borderColor: statusColors.danger }}     // muted brick red
 *
 * These read from --color-success / --color-warning / --color-danger which
 * are set by applyPalette() at app startup and update when the user changes
 * their regional palette.
 *
 * STATIC HELPERS
 * For JSX className strings, use Tailwind arbitrary value syntax:
 *   className="text-[var(--color-success)]"
 *   className="bg-[var(--color-warning)]"
 *   className="border-[var(--color-danger)]"
 */

/** Read a CSS var at runtime (works in browser, returns fallback in SSR) */
function cssVar(name: string, fallback = ""): string {
  if (typeof window === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** Hex to rgba helper */
function hexAlpha(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return `rgba(74,138,74,${alpha})`;
  return `rgba(${r},${g},${b},${alpha})`;
}

// ── Live CSS variable accessors ──────────────────────────────────────────────
// These are getters so they read the CURRENT value of the CSS variable every
// time they're accessed, picking up palette changes automatically.

export const statusColors = {
  // ── Primary semantic colors ──────────────────────────────────────────────
  get success() { return `var(--color-success)`; },
  get warning() { return `var(--color-warning)`; },
  get danger()  { return `var(--color-danger)`;  },
  get info()    { return `var(--color-info)`;    },
  get primary() { return `var(--color-primary)`; },

  // ── Background tints (use in style={{ background: ... }}) ───────────────
  get successBg() { return `var(--color-success-10)`; },
  get warningBg() { return `var(--color-warning-10)`; },
  get dangerBg()  { return `var(--color-danger-10)`;  },
  get infoBg()    { return `var(--color-info-10)`;    },

  get successBg20() { return `var(--color-success-20)`; },
  get warningBg20() { return `var(--color-warning-20)`; },
  get dangerBg20()  { return `var(--color-danger-20)`;  },

  // ── Border colors ────────────────────────────────────────────────────────
  get successBorder() { return `var(--color-success-30)`; },
  get warningBorder() { return `var(--color-warning-30)`; },
  get dangerBorder()  { return `var(--color-danger-30)`;  },

  // ── Text on colored backgrounds ──────────────────────────────────────────
  get successText() { return `var(--color-success)`; },
  get warningText() { return `var(--color-warning)`; },
  get dangerText()  { return `var(--color-danger)`;  },

  // ── Dot/indicator fill (for status dots) ─────────────────────────────────
  get successDot() { return `var(--color-success)`; },
  get warningDot() { return `var(--color-warning)`; },
  get dangerDot()  { return `var(--color-danger)`;  },
  get neutralDot() { return `var(--color-ink-faint)`; },
} as const;

// ── Resolved hex values (when you absolutely need a raw hex string) ──────────
// These read the CSS variable at call time and return the resolved hex value.
// Use sparingly — prefer statusColors.success etc where possible.

export function getSuccessColor(): string {
  return cssVar("--color-success", "#4a8a4a");
}
export function getWarningColor(): string {
  return cssVar("--color-warning", "#c8860a");
}
export function getDangerColor(): string {
  return cssVar("--color-danger", "#b84a2a");
}
export function getInfoColor(): string {
  return cssVar("--color-info", "#5a7a6e");
}

// ── Alpha variants of resolved colors ───────────────────────────────────────
export function getSuccessAlpha(alpha: number): string {
  return hexAlpha(getSuccessColor(), alpha);
}
export function getWarningAlpha(alpha: number): string {
  return hexAlpha(getWarningColor(), alpha);
}
export function getDangerAlpha(alpha: number): string {
  return hexAlpha(getDangerColor(), alpha);
}

// ── Status-by-value helper ───────────────────────────────────────────────────
// Returns success/warning/danger color based on thresholds.

export function colorByScore(
  score: number,
  goodThreshold = 3,
  warnThreshold = 1,
): string {
  if (score >= goodThreshold) return `var(--color-success)`;
  if (score >= warnThreshold) return `var(--color-warning)`;
  return `var(--color-danger)`;
}

export function colorByBoolean(ok: boolean): string {
  return ok ? `var(--color-success)` : `var(--color-danger)`;
}

// ── Tailwind class string helpers ────────────────────────────────────────────
// Use these in className props for full Tailwind class support.

export const STATUS_CLASSES = {
  success: {
    text:   "text-[var(--color-success)]",
    bg:     "bg-[var(--color-success)]",
    bgTint: "bg-[var(--color-success-10)]",
    border: "border-[var(--color-success-30)]",
    ring:   "ring-[var(--color-success)]",
  },
  warning: {
    text:   "text-[var(--color-warning)]",
    bg:     "bg-[var(--color-warning)]",
    bgTint: "bg-[var(--color-warning-10)]",
    border: "border-[var(--color-warning-30)]",
    ring:   "ring-[var(--color-warning)]",
  },
  danger: {
    text:   "text-[var(--color-danger)]",
    bg:     "bg-[var(--color-danger)]",
    bgTint: "bg-[var(--color-danger-10)]",
    border: "border-[var(--color-danger-30)]",
    ring:   "ring-[var(--color-danger)]",
  },
  info: {
    text:   "text-[var(--color-info)]",
    bg:     "bg-[var(--color-info)]",
    bgTint: "bg-[var(--color-info-10)]",
    border: "border-[var(--color-info-30)]",
    ring:   "ring-[var(--color-info)]",
  },
} as const;