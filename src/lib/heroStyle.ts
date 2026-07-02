/**
 * Shared hero background style generator.
 * Used by HubShell and any page that wants the hub-grade hero treatment.
 *
 * All colors are generated via CSS color-mix() from the hubColor token so they
 * fully respect the user's regional theme. Zero hardcoded hex values.
 */
export interface HeroStyle {
  heroBg: string;
  dot1: string;
  dot2: string;
  borderColor: string;
}

/**
 * Build a hero gradient style from any CSS color expression.
 * @param hubColor  A CSS color value e.g. "var(--color-build)"
 * @param angle     Gradient angle in degrees (default 150)
 */
export function buildHeroStyle(hubColor: string, angle = 150): HeroStyle {
  const c = hubColor;
  return {
    heroBg: `linear-gradient(${angle}deg,
      color-mix(in srgb, ${c} 10%, var(--color-surface)) 0%,
      var(--color-surface) 50%,
      color-mix(in srgb, ${c} 6%, var(--color-surface)) 100%)`,
    dot1: `radial-gradient(ellipse at 10% 90%,
      color-mix(in srgb, ${c} 14%, transparent) 0%,
      transparent 55%)`,
    dot2: `radial-gradient(ellipse at 90% 8%,
      color-mix(in srgb, ${c} 10%, transparent) 0%,
      transparent 45%)`,
    borderColor: `color-mix(in srgb, ${c} 20%, transparent)`,
  };
}

/**
 * Per-hub accent patterns — gives each hub a distinct visual feel
 * while still deriving all colors from the regional theme palette.
 */
export type HubTheme = "build" | "community" | "travel" | "learn" | "support";

export function getHubHeroStyle(hubColor: string, theme: HubTheme): HeroStyle {
  switch (theme) {
    case "build":
      // Warm amber gradient — bottom-left saturated, top-right clean
      return buildHeroStyle(hubColor, 145);
    case "community":
      // Energetic — diagonal saturation sweep
      return buildHeroStyle(hubColor, 135);
    case "travel":
      // Wide horizontal — open road feel
      return buildHeroStyle(hubColor, 160);
    case "learn":
      // Calm, upward gradient — knowledge, clarity
      return buildHeroStyle(hubColor, 170);
    case "support":
      // Neutral top-down
      return buildHeroStyle(hubColor, 180);
    default:
      return buildHeroStyle(hubColor, 150);
  }
}