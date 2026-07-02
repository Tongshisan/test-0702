import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import SetupEntryModal from "@/components/setup/SetupEntryModal";
import OnboardingModal from "@/components/feature/OnboardingModal";
import WattHeroContent from "./WattHeroContent";
import { usePalette } from "@/hooks/usePalette";
import { useActiveSetup } from "@/hooks/useActiveSetup";
import { getContextualHeroImage, type HeroSlide } from "@/lib/heroSlides";
import { loadOnboardingData } from "@/components/feature/SetupOnboardingWizard";
import { getDefaultSetupTypeForRegion } from "@/lib/regionData";
import { useRegion } from "@/hooks/useRegion";
import { trackConversion } from "@/hooks/useAnalytics";
import { useWatt } from "@/contexts/WattContext";

function darkenHex(hex: string, factor: number): string {
  try {
    const r = Math.round(parseInt(hex.slice(1, 3), 16) * factor);
    const g = Math.round(parseInt(hex.slice(3, 5), 16) * factor);
    const b = Math.round(parseInt(hex.slice(5, 7), 16) * factor);
    return `rgb(${r},${g},${b})`;
  } catch {
    return "#1c2b1e";
  }
}

export default function HeroBanner() {
  const activePalette = usePalette();
  const activeSetup = useActiveSetup();
  const { user, authReady } = useAuth();
  const region = useRegion();
  const navigate = useNavigate();
  const { openWatt } = useWatt();

  const [showEntryModal, setShowEntryModal] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [imageReady, setImageReady] = useState(false);

  const innerHeight = typeof window !== "undefined" ? window.innerHeight : 900;
  const isShortScreen = innerHeight < 580;

  const lifecycleStage = useMemo(() => {
    if (!authReady) return "anonymous";
    if (!user) return "anonymous";
    return "returning";
  }, [authReady, user]);

  // Resolve setup type with region-aware defaults
  const resolvedSetupType = useMemo<string | null>(() => {
    const onboardingType = loadOnboardingData().setupType ?? null;
    if (onboardingType) return onboardingType;
    if (activeSetup.system_type) return activeSetup.system_type;
    const regionalDefault = getDefaultSetupTypeForRegion(region.subRegionCode, region.countryCode);
    if (regionalDefault) return regionalDefault;
    return null;
  }, [activeSetup.system_type, region.subRegionCode, region.countryCode]);

  const slide = useMemo<HeroSlide>(() => {
    if (lifecycleStage === "anonymous") {
      return getContextualHeroImage(activePalette.id, resolvedSetupType);
    }
    return getContextualHeroImage(
      activePalette.id,
      resolvedSetupType,
      activeSetup.planning_destination?.paletteId ?? null,
    );
  }, [lifecycleStage, activePalette.id, resolvedSetupType, activeSetup.planning_destination?.paletteId]);

  useEffect(() => {
    setImageReady(false);
    const src = slide.src;
    if (!src) { setImageReady(true); return; }

    const img = new Image();
    img.onload = () => setImageReady(true);
    img.onerror = () => setImageReady(true);
    img.src = src;
    const timeout = setTimeout(() => setImageReady(true), 300);
    return () => clearTimeout(timeout);
  }, [slide.src]);

  const profileLoaded = authReady;
  const rigsLoaded = activeSetup.ready; // wait for rigs to load from DB before deciding user is new
  const isNewLoggedInUser = profileLoaded && rigsLoaded && !!user && !activeSetup.id;

  const goToTryIt = useCallback(() => {
    trackConversion("hero_cta_try_it");
    navigate("/new-rig");
  }, [navigate]);

  return (
    <>
      <section
        id="hero"
        className="relative w-full flex flex-col overflow-hidden"
        style={{
          minHeight: isShortScreen ? "420px" : "calc(100svh - 64px - var(--tab-bar-h, 0px))",
          maxHeight: isShortScreen ? "520px" : "900px",
          background: darkenHex(activePalette.premium, 0.28),
        }}
      >
        {/* Single contextual background image with Ken Burns */}
        <div
          className="absolute inset-0 z-[1] overflow-hidden"
          style={{
            opacity: imageReady ? 1 : 0,
            transition: "opacity 0.8s ease-in",
          }}
        >
          <style>{`
            @keyframes kenBurns {
              0% { transform: scale(1) translate(0, 0); }
              50% { transform: scale(1.06) translate(-1%, -1%); }
              100% { transform: scale(1) translate(0, 0); }
            }
          `}</style>
          <img
            src={slide.src}
            alt={slide.label}
            className="w-full h-full object-cover object-top motion-safe:animate-[kenBurns_24s_ease-in-out_infinite] motion-reduce:animate-none"
            style={{
              willChange: "transform",
            }}
          />
        </div>

        {/* Dark overlay for text contrast */}
        <div
          className="absolute inset-0 z-10"
          style={{
            background: `linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.35) 40%, rgba(0,0,0,0.65) 100%)`,
          }}
        />

        {/* Content */}
        <div className="relative z-20 w-full flex flex-col h-full">
          <div className="flex-1 flex flex-col items-center justify-center px-6 pt-16 pb-8 md:pt-20 md:pb-12">
            {!profileLoaded ? (
              <div className="animate-pulse">
                <div className="h-8 w-48 bg-white/10 rounded-lg mx-auto mb-4" />
                <div className="h-4 w-72 bg-white/10 rounded-lg mx-auto" />
              </div>
            ) : (
              <WattHeroContent
                guestMode={!user}
                subHeadline={
                  isNewLoggedInUser
                    ? "Let's get your first rig set up. Ask Watt anything — or jump straight into building."
                    : undefined
                }
              />
            )}

            {/* ── Direction 5 CTAs for guests ── */}
            {(!user || isNewLoggedInUser) && profileLoaded && (
              <div className="mt-7 flex flex-col items-center gap-4">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  {/* Primary: Start with the rig (Try It) */}
                  <button
                    onClick={goToTryIt}
                    className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:-translate-y-0.5"
                    style={{
                      background: "var(--color-learn)",
                      boxShadow: "0 4px 24px rgba(var(--color-learn-rgb,45,106,79),0.3)",
                    }}
                  >
                    <i className="ri-hammer-line" />
                    Start with Your Rig — free
                  </button>

                  {/* Secondary: Browse Community (no account) */}
                  <button
                    onClick={() => navigate("/community-hub")}
                    className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all border hover:-translate-y-0.5"
                    style={{
                      background: "rgba(255,255,255,0.08)",
                      borderColor: "rgba(255,255,255,0.15)",
                      color: "rgba(255,255,255,0.7)",
                      backdropFilter: "blur(12px)",
                    }}
                  >
                    <i className="ri-group-line" />
                    Browse the Community — no account needed
                  </button>
                </div>

                {/* Micro-copy reinforcing interconnectedness */}
                <p className="text-[11px] text-center max-w-sm" style={{ color: "rgba(255,255,255,0.3)" }}>
                  One profile. Your loads, your components, your trips, your region — everything connected.
                </p>
              </div>
            )}

            {/* Quick intent chips — now spanning the full platform breadth */}
            {!user && profileLoaded && (
              <div className="mt-4 flex items-center gap-2 flex-wrap justify-center">
                {[
                  { label: "Size My System", icon: "ri-hammer-line" },
                  { label: "Plan a Trip", icon: "ri-route-line" },
                  { label: "Get Help", icon: "ri-robot-2-line" },
                  { label: "Find Gear", icon: "ri-store-2-line" },
                  { label: "Learn", icon: "ri-book-open-line" },
                  { label: "Community", icon: "ri-group-line" },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    onClick={() => {
                      if (chip.label === "Get Help") openWatt();
                      else if (chip.label === "Size My System") goToTryIt();
                      else navigate("/"); // placeholder — real routes handled by feature pages
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "rgba(255,255,255,0.5)",
                    }}
                  >
                    <i className={`${chip.icon} text-[10px]`} />
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Post-hero nudge for logged-in new users */}
      {isNewLoggedInUser && (
        <section
          className="w-full py-10 px-4 md:px-6"
          style={{ background: "var(--color-surface)", borderTop: "1px solid var(--color-border)" }}
        >
          <div className="max-w-3xl mx-auto text-center">
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>
              Ready to build your first rig?
            </h3>
            <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>
              Size your system in 60 seconds — no account needed to preview.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={goToTryIt}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-hammer-line" />
                Size My System
              </button>
              <button
                onClick={() => navigate("/rigs")}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap transition-all"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                <i className="ri-dashboard-line" />
                Go to My Rigs
              </button>
            </div>
          </div>
        </section>
      )}

      <SetupEntryModal isOpen={showEntryModal} onClose={() => setShowEntryModal(false)} />
      <OnboardingModal guestMode={tourOpen} onGuestClose={() => setTourOpen(false)} />
    </>
  );
}
