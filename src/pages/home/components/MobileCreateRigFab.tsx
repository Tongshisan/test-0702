import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/lib/telemetry";

/**
 * MobileCreateRigFab — Floating action button that appears after scrolling past hero
 * Main CTA: Create Your Rig. Only visible on mobile (md:hidden).
 */
export default function MobileCreateRigFab() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("hero");
    if (!hero) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(!entry.isIntersecting);
      },
      { threshold: 0.05, rootMargin: "-40px 0px 0px 0px" }
    );

    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  return (
    <button
      onClick={() => {
        trackEvent("mobile_fab_create_rig_click");
        navigate("/new-rig");
      }}
      className={`fixed bottom-5 right-5 z-[400] md:hidden flex items-center gap-2.5 px-5 py-3.5 rounded-full text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all duration-500 ${
        visible
          ? "opacity-100 translate-y-0 pointer-events-auto"
          : "opacity-0 translate-y-4 pointer-events-none"
      }`}
      style={{
        background: "var(--color-build)",
        boxShadow: "0 6px 28px rgba(200,134,10,0.35), 0 2px 8px rgba(0,0,0,0.12)",
      }}
    >
      <i className="ri-hammer-line text-base" />
      Create Your Rig
      <span
        className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white"
        style={{ background: "var(--color-success)" }}
      />
    </button>
  );
}