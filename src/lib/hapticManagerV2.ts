/**
 * HapticManagerV2 — Enhanced tactile feedback
 *
 * Extends the original haptic manager with:
 *   - Scroll haptics: gentle pulse when reaching end of lists
 *   - Pull-to-refresh haptic: resistance feel
 *   - Swipe actions: directional haptic feedback
 *   - Error haptics: distinct patterns for different error types
 *   - Form validation haptics: shake + buzz on invalid submit
 *
 * All patterns are designed to feel like a premium native app.
 */

import { hapticManager, type HapticPattern } from "./hapticManager";

export type EnhancedHapticPattern =
  | HapticPattern
  | "scrollEnd"
  | "scrollSnap"
  | "pullToRefresh"
  | "pullResistance"
  | "swipeLeft"
  | "swipeRight"
  | "swipeUp"
  | "swipeDown"
  | "validationError"
  | "validationSuccess"
  | "tabSwitch"
  | "pageTransition"
  | "dropdownOpen"
  | "dropdownClose"
  | "modalOpen"
  | "modalClose"
  | "copySuccess"
  | "deleteConfirm"
  | "undo"
  | "refresh"
  | "syncStart"
  | "syncComplete";

const ENHANCED_PATTERNS: Record<EnhancedHapticPattern, number | number[]> = {
  // Original patterns (re-exported)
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

  // New patterns
  scrollSnap: [10, 20, 10], // Three quick pulses — snap to item
  pullToRefresh: [30, 50, 30], // Resistance then release
  pullResistance: 15, // Gentle resistance while pulling
  swipeLeft: [15, 10], // Two quick — directional
  swipeRight: [10, 15], // Two quick — opposite direction
  swipeUp: [20, 10], // Upward feel
  swipeDown: [10, 20], // Downward feel
  validationError: [50, 30, 50, 100], // Shake pattern
  validationSuccess: [20, 40], // Clean confirmation
  tabSwitch: 12, // Subtle — tab changed
  pageTransition: [15, 20, 15], // Three gentle — page loaded
  dropdownOpen: 10, // Subtle pop
  dropdownClose: 8, // Even subtler
  modalOpen: [15, 25], // Layer appears
  modalClose: [20, 10], // Layer dismisses
  copySuccess: [10, 20, 10], // Three quick — copied
  deleteConfirm: [40, 20, 40], // Warning pattern
  undo: [20, 10, 20, 10, 20], // Reversal pattern
  refresh: [15, 30, 15], // Circular feel
  syncStart: 20, // Single — starting
  syncComplete: [20, 30, 20], // Done
};

class HapticManagerV2 {
  private enabled = true;
  private supported = false;
  private scrollEndFired = new WeakSet<Element>();
  private pullStartY = 0;
  private pullActive = false;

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

  trigger(pattern: EnhancedHapticPattern) {
    if (!this.enabled || !this.supported) return;
    try {
      navigator.vibrate(ENHANCED_PATTERNS[pattern]);
    } catch { /* ignore */ }
  }

  // Trigger with custom duration
  custom(durationMs: number) {
    if (!this.enabled || !this.supported) return;
    try {
      navigator.vibrate(durationMs);
    } catch { /* ignore */ }
  }

  // ── Scroll haptics ─────────────────────────────────────────────────────

  /** Attach scroll-end haptic to a scrollable container */
  attachScrollEndHaptics(container: HTMLElement) {
    if (!this.enabled || !this.supported) return;

    const handler = () => {
      const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 20;
      if (nearBottom && !this.scrollEndFired.has(container)) {
        this.trigger("scrollEnd");
        this.scrollEndFired.add(container);
      } else if (!nearBottom) {
        this.scrollEndFired.delete(container);
      }
    };

    container.addEventListener("scroll", handler, { passive: true });
    return () => container.removeEventListener("scroll", handler);
  }

  /** Attach pull-to-refresh haptics */
  attachPullToRefresh(container: HTMLElement, onRefresh: () => void) {
    if (!this.enabled || !this.supported) return;

    const startHandler = (e: TouchEvent) => {
      if (container.scrollTop <= 0) {
        this.pullStartY = e.touches[0].clientY;
        this.pullActive = true;
      }
    };

    const moveHandler = (e: TouchEvent) => {
      if (!this.pullActive) return;
      const delta = e.touches[0].clientY - this.pullStartY;
      if (delta > 80 && delta < 100) {
        this.trigger("pullResistance");
      } else if (delta >= 120) {
        this.trigger("pullToRefresh");
        this.pullActive = false;
        onRefresh();
      }
    };

    const endHandler = () => {
      this.pullActive = false;
    };

    container.addEventListener("touchstart", startHandler, { passive: true });
    container.addEventListener("touchmove", moveHandler, { passive: true });
    container.addEventListener("touchend", endHandler, { passive: true });

    return () => {
      container.removeEventListener("touchstart", startHandler);
      container.removeEventListener("touchmove", moveHandler);
      container.removeEventListener("touchend", endHandler);
    };
  }

  /** Attach swipe haptics to an element */
  attachSwipeHaptics(element: HTMLElement, onSwipeLeft?: () => void, onSwipeRight?: () => void) {
    if (!this.enabled || !this.supported) return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;

    const startHandler = (e: TouchEvent) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = Date.now();
    };

    const endHandler = (e: TouchEvent) => {
      const deltaX = e.changedTouches[0].clientX - startX;
      const deltaY = e.changedTouches[0].clientY - startY;
      const deltaTime = Date.now() - startTime;

      // Only horizontal swipes, fast enough
      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 60 && deltaTime < 300) {
        if (deltaX > 0 && onSwipeRight) {
          this.trigger("swipeRight");
          onSwipeRight();
        } else if (deltaX < 0 && onSwipeLeft) {
          this.trigger("swipeLeft");
          onSwipeLeft();
        }
      }
    };

    element.addEventListener("touchstart", startHandler, { passive: true });
    element.addEventListener("touchend", endHandler, { passive: true });

    return () => {
      element.removeEventListener("touchstart", startHandler);
      element.removeEventListener("touchend", endHandler);
    };
  }

  /** Form validation haptic — shake + buzz */
  validationError() {
    this.trigger("validationError");
  }

  validationSuccess() {
    this.trigger("validationSuccess");
  }

  /** Tab switch haptic */
  tabSwitch() {
    this.trigger("tabSwitch");
  }

  /** Page transition haptic */
  pageTransition() {
    this.trigger("pageTransition");
  }

  /** Modal haptics */
  modalOpen() {
    this.trigger("modalOpen");
  }

  modalClose() {
    this.trigger("modalClose");
  }

  /** Dropdown haptics */
  dropdownOpen() {
    this.trigger("dropdownOpen");
  }

  dropdownClose() {
    this.trigger("dropdownClose");
  }

  /** Copy success haptic */
  copySuccess() {
    this.trigger("copySuccess");
  }

  /** Delete confirmation haptic */
  deleteConfirm() {
    this.trigger("deleteConfirm");
  }

  /** Undo haptic */
  undo() {
    this.trigger("undo");
  }

  /** Refresh haptic */
  refresh() {
    this.trigger("refresh");
  }

  /** Sync haptics */
  syncStart() {
    this.trigger("syncStart");
  }

  syncComplete() {
    this.trigger("syncComplete");
  }
}

export const hapticManagerV2 = new HapticManagerV2();

export function useEnhancedHaptic() {
  return {
    trigger: (pattern: EnhancedHapticPattern) => hapticManagerV2.trigger(pattern),
    custom: (durationMs: number) => hapticManagerV2.custom(durationMs),
    isSupported: () => hapticManagerV2.isSupported(),
    isEnabled: () => hapticManagerV2.isEnabled(),
    toggle: () => hapticManagerV2.toggle(),
    attachScrollEndHaptics: (container: HTMLElement) => hapticManagerV2.attachScrollEndHaptics(container),
    attachPullToRefresh: (container: HTMLElement, onRefresh: () => void) => hapticManagerV2.attachPullToRefresh(container, onRefresh),
    attachSwipeHaptics: (element: HTMLElement, onSwipeLeft?: () => void, onSwipeRight?: () => void) => hapticManagerV2.attachSwipeHaptics(element, onSwipeLeft, onSwipeRight),
    validationError: () => hapticManagerV2.validationError(),
    validationSuccess: () => hapticManagerV2.validationSuccess(),
    tabSwitch: () => hapticManagerV2.tabSwitch(),
    pageTransition: () => hapticManagerV2.pageTransition(),
    modalOpen: () => hapticManagerV2.modalOpen(),
    modalClose: () => hapticManagerV2.modalClose(),
    dropdownOpen: () => hapticManagerV2.dropdownOpen(),
    dropdownClose: () => hapticManagerV2.dropdownClose(),
    copySuccess: () => hapticManagerV2.copySuccess(),
    deleteConfirm: () => hapticManagerV2.deleteConfirm(),
    undo: () => hapticManagerV2.undo(),
    refresh: () => hapticManagerV2.refresh(),
    syncStart: () => hapticManagerV2.syncStart(),
    syncComplete: () => hapticManagerV2.syncComplete(),
  };
}