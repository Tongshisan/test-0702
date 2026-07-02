/**
 * HapticManager — Tactile feedback for mobile users
 *
 * Uses the Vibration API for physical feedback on key interactions.
 * Falls back gracefully on devices that don't support vibration.
 *
 * Patterns:
 *   - buttonPress: Single 10ms pulse — tactile button feel
 *   - success: Two quick pulses — confirmation
 *   - error: Long 200ms buzz — error state
 *   - milestone: Pattern [50, 30, 50, 30, 100] — celebration
 *   - notification: Single 25ms pulse — subtle attention
 *   - toggle: 15ms pulse — switch feedback
 *   - wattResponse: [30, 20, 30] — Watt is responding
 *   - scrollEnd: 10ms pulse — reached end of list
 */

export type HapticPattern =
  | "buttonPress"
  | "success"
  | "error"
  | "milestone"
  | "notification"
  | "toggle"
  | "wattResponse"
  | "scrollEnd"
  | "heavyClick"
  | "lightClick"
  // Extended patterns used across wizard and app UI
  | "pageTransition"
  | "tabSwitch"
  | "deleteConfirm"
  | "modalOpen"
  | "modalClose"
  | "selectionConfirm";

const PATTERNS: Record<HapticPattern, number | number[]> = {
  buttonPress: 10,
  success: [20, 30, 20],
  error: 200,
  milestone: [50, 30, 50, 30, 100],
  notification: 25,
  toggle: 15,
  wattResponse: [30, 20, 30],
  scrollEnd: 10,
  heavyClick: 20,
  lightClick: 5,
  // Extended
  pageTransition: [8, 20, 8],  // Double tap feel — navigating between pages
  tabSwitch: 8,                 // Quick light tap — switching tabs/steps
  deleteConfirm: [15, 40, 15], // Two pulses with gap — destructive action
  modalOpen: 12,                // Single tap — modal appears
  modalClose: 6,                // Lighter tap — dismiss
  selectionConfirm: [10, 20, 10], // Small double — item selected
};

class HapticManager {
  private enabled = true;
  private supported = false;

  constructor() {
    this.supported = "vibrate" in navigator;
    try {
      const saved = localStorage.getItem("offgrid_haptic_enabled");
      if (saved !== null) this.enabled = saved === "true";
    } catch { /* ignore */ }
  }

  isSupported(): boolean {
    return this.supported;
  }

  isEnabled(): boolean {
    return this.enabled && this.supported;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    try {
      localStorage.setItem("offgrid_haptic_enabled", String(enabled));
    } catch { /* ignore */ }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) this.trigger("lightClick");
  }

  trigger(pattern: HapticPattern) {
    if (!this.enabled || !this.supported) return;
    try {
      navigator.vibrate(PATTERNS[pattern]);
    } catch { /* ignore */ }
  }

  // Trigger with custom duration
  custom(durationMs: number) {
    if (!this.enabled || !this.supported) return;
    try {
      navigator.vibrate(durationMs);
    } catch { /* ignore */ }
  }
}

export const hapticManager = new HapticManager();

export function useHaptic() {
  return {
    trigger: (pattern: HapticPattern) => hapticManager.trigger(pattern),
    custom: (durationMs: number) => hapticManager.custom(durationMs),
    isSupported: () => hapticManager.isSupported(),
    isEnabled: () => hapticManager.isEnabled(),
    toggle: () => hapticManager.toggle(),
  };
}