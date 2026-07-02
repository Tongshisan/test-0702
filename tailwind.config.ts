/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // ── Site palette — driven by CSS vars set in src/lib/palette.ts ──────
        // NEW: 6-color semantic token system
        primary:   "var(--color-primary)",
        secondary: "var(--color-secondary)",
        accent:    "var(--color-accent)",
        deep:      "var(--color-deep)",
        warm:      "var(--color-warm)",
        cool:      "var(--color-cool)",

        // Alpha variants for all 6 semantic tokens
        "primary-10":   "var(--color-primary-10)",
        "primary-20":   "var(--color-primary-20)",
        "primary-30":   "var(--color-primary-30)",
        "primary-50":   "var(--color-primary-50)",
        "secondary-10": "var(--color-secondary-10)",
        "secondary-20": "var(--color-secondary-20)",
        "secondary-30": "var(--color-secondary-30)",
        "secondary-50": "var(--color-secondary-50)",
        "accent-10":    "var(--color-accent-10)",
        "accent-20":    "var(--color-accent-20)",
        "accent-30":    "var(--color-accent-30)",
        "accent-50":    "var(--color-accent-50)",
        "deep-10":      "var(--color-deep-10)",
        "deep-20":      "var(--color-deep-20)",
        "deep-30":      "var(--color-deep-30)",
        "deep-50":      "var(--color-deep-50)",
        "warm-10":      "var(--color-warm-10)",
        "warm-20":      "var(--color-warm-20)",
        "warm-30":      "var(--color-warm-30)",
        "warm-50":      "var(--color-warm-50)",
        "cool-10":      "var(--color-cool-10)",
        "cool-20":      "var(--color-cool-20)",
        "cool-30":      "var(--color-cool-30)",
        "cool-50":      "var(--color-cool-50)",

        // ── Legacy aliases (backward compatibility) ────────────────────────────
        brand:   "var(--color-learn)",
        build:   "var(--color-build)",
        connect: "var(--color-connect)",
        premium: "var(--color-premium)",

        // Legacy alpha variants
        "brand-10":   "var(--color-learn-10)",
        "brand-20":   "var(--color-learn-20)",
        "build-10":   "var(--color-build-10)",
        "build-20":   "var(--color-build-20)",
        "connect-10": "var(--color-connect-10)",
        "connect-20": "var(--color-connect-20)",
        "premium-10": "var(--color-premium-10)",
        "premium-20": "var(--color-premium-20)",

        // ── Semantic surface colours (theme-aware via CSS vars) ───────────────
        surface:  "var(--color-surface)",
        card:     "var(--color-card)",
        "surface-subtle": "var(--color-surface-subtle)",
        "surface-alt":    "var(--color-surface-alt)",
        "surface-muted":  "var(--color-surface-muted)",
        "surface-border": "var(--color-surface-border)",
        "surface-border-light": "var(--color-surface-border)",

        // ── Semantic text colours (theme-aware via CSS vars) ──────────────────
        ink:        "var(--color-ink)",
        "ink-muted": "var(--color-ink-muted)",
        "ink-faint": "var(--color-ink-faint)",

        // ── Semantic state colours — all driven by CSS vars from palette.ts ───
        success:         "var(--color-success)",
        "success-light": "var(--color-success-light)",
        warning:         "var(--color-warning)",
        "warning-light": "var(--color-warning-light)",
        danger:          "var(--color-danger)",
        "danger-light":  "var(--color-danger-light)",
        info:            "var(--color-info)",
        "info-light":    "var(--color-info-light)",
      },
    },
  },
  plugins: [],
};