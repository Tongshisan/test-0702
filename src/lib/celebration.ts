/**
 * celebration.ts
 *
 * Event-driven build celebration helper.
 * Replaces the broken polling in CelebrationMoments that fired on every login.
 *
 * Usage:
 *   import { celebrateBuild } from "@/lib/celebration";
 *   celebrateBuild("My Van Build");
 *
 * This dispatches a CustomEvent that CelebrationMoments listens for.
 */

export function celebrateBuild(name: string) {
  window.dispatchEvent(
    new CustomEvent("offgrid:celebrate-build", {
      detail: { name: name || "your build" },
    }),
  );
}