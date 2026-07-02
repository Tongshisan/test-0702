/**
 * DemoDisclaimerStrip v2 — Prominent, persistent banner across all wizard steps
 *
 * Frames the wizard as a "smart preview" not a final spec.
 * Prominent accent-colored strip that users actually notice.
 * Clear CTA to sign up and unlock precision.
 */

import { useAuth } from "@/contexts/AuthContext";

export default function DemoDisclaimerStrip() {
  const { user } = useAuth();
  // Only show for guests — logged-in users don't need a demo disclaimer
  if (user) return null;

  return (
    <div
      className="flex items-center justify-center gap-2 px-4 py-3"
      style={{
        background: "var(--color-learn)",
        borderBottom: "2px solid color-mix(in srgb, var(--color-learn) 40%, #000000)",
      }}
    >
      <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "rgba(255,255,255,0.2)" }}>
        <i className="ri-information-fill text-[11px] text-white" />
      </div>
      <p className="text-xs leading-relaxed font-bold" style={{ color: "#fff" }}>
        <strong style={{ color: "#fff" }}>This is a demo</strong>
        {" — "}We size using real build data, duty cycles, and seasonal sun.
        <span className="hidden sm:inline"> <strong>Sign up free</strong> and we&apos;ll tailor this to your actual rig.</span>
      </p>
    </div>
  );
}