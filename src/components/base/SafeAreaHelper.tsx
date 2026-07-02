import { useEffect } from "react";

/**
 * SafeAreaHelper — applies iOS safe-area-inset-bottom to body padding.
 * Prevents fixed elements (tab bar, floating buttons) from overlapping
 * the home indicator on modern iPhones (X, 11, 12, 13, 14, 15, 16).
 *
 * Usage: place once in App.tsx, right after the splash screen.
 */
export default function SafeAreaHelper() {
  useEffect(() => {
    // Skip in Readdy preview — no real mobile safe areas
    if (window.location.hostname === "readdy.ai") return;

    const apply = () => {
      // Use a temporary div to measure env() value since getComputedStyle
      // doesn't directly return env() values in all browsers
      const testEl = document.createElement("div");
      testEl.style.paddingBottom = "env(safe-area-inset-bottom)";
      document.body.appendChild(testEl);
      const computed = window.getComputedStyle(testEl).paddingBottom;
      document.body.removeChild(testEl);

      const safeBottom = parseFloat(computed) || 0;
      if (safeBottom > 0) {
        document.documentElement.style.setProperty(
          "--safe-area-bottom",
          `${safeBottom}px`
        );
      }
    };
    apply();

    const onResize = () => requestAnimationFrame(apply);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  return null;
}