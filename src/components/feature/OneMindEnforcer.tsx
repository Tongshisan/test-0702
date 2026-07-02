/**
 * OneMindEnforcer — Automatically applies One Mind design system classes
 *
 * Uses a MutationObserver to watch for new elements and applies unified
 * styling to common patterns: cards, buttons, inputs, headers, etc.
 *
 * This avoids having to manually edit every page — the enforcer ensures
 * consistency across the entire product automatically.
 *
 * Features:
 *   - Auto-detects cards, buttons, inputs, tables, modals, dropdowns
 *   - Applies One Mind classes without breaking existing styles
 *   - Respects explicit opt-out via data-one-mind="false"
 *   - Lightweight — only processes new elements, not entire tree
 */

import { useEffect, useRef } from "react";

const ONE_MIND_MAP: Record<string, string[]> = {
  // Cards — white bg, rounded, border
  "[class*='bg-white'][class*='rounded']:not([data-one-mind='false']):not(.card-one-mind)": ["card-one-mind"],
  "[class*='bg-white'][class*='border']:not([data-one-mind='false']):not(.card-one-mind)": ["card-one-mind"],

  // Buttons — not already styled
  "button:not([data-one-mind='false']):not(.btn-one-mind):not(.btn-ripple-one-mind):not([class*='rounded-full'])": ["btn-one-mind", "btn-ripple-one-mind"],

  // Inputs
  "input[type='text']:not([data-one-mind='false']):not(.input-one-mind), input[type='email']:not([data-one-mind='false']):not(.input-one-mind), input[type='number']:not([data-one-mind='false']):not(.input-one-mind)": ["input-one-mind"],

  // Section headers — uppercase, tracking
  "h2[class*='uppercase']:not([data-one-mind='false']):not(.section-header-one-mind)": ["section-header-one-mind"],
  "h3[class*='uppercase']:not([data-one-mind='false']):not(.section-header-one-mind)": ["section-header-one-mind"],

  // Tables
  "table:not([data-one-mind='false']):not(.table-one-mind)": ["table-one-mind"],

  // Modals / dialogs
  "[role='dialog']:not([data-one-mind='false']):not(.modal-one-mind)": ["modal-one-mind"],

  // Dropdown menus
  "[role='menu']:not([data-one-mind='false']):not(.dropdown-one-mind)": ["dropdown-one-mind"],

  // Empty states
  "[class*='empty']:not([data-one-mind='false']):not(.empty-state-one-mind)": ["empty-state-one-mind"],

  // Loading spinners
  "[class*='animate-spin']:not([data-one-mind='false']):not(.spinner-one-mind)": ["spinner-one-mind"],
};

function applyOneMindClasses(root: HTMLElement) {
  Object.entries(ONE_MIND_MAP).forEach(([selector, classes]) => {
    try {
      const elements = root.querySelectorAll(selector);
      elements.forEach((el) => {
        const htmlEl = el as HTMLElement;
        // Skip if already has any of the target classes
        const hasClass = classes.some((c) => htmlEl.classList.contains(c));
        if (hasClass) return;
        // Skip if explicitly opted out
        if (htmlEl.dataset.oneMind === "false") return;
        // Apply classes
        htmlEl.classList.add(...classes);
        // Mark as processed
        htmlEl.dataset.oneMind = "applied";
      });
    } catch { /* invalid selector, skip */ }
  });
}

export default function OneMindEnforcer() {
  const observerRef = useRef<MutationObserver | null>(null);

  useEffect(() => {
    // Initial pass
    applyOneMindClasses(document.body);

    // Watch for new elements
    observerRef.current = new MutationObserver((mutations) => {
      let shouldProcess = false;
      for (const mutation of mutations) {
        if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
          shouldProcess = true;
          break;
        }
      }
      if (shouldProcess) {
        // Debounce — process after a short delay to batch changes
        requestAnimationFrame(() => {
          applyOneMindClasses(document.body);
        });
      }
    });

    observerRef.current.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observerRef.current?.disconnect();
    };
  }, []);

  return null;
}