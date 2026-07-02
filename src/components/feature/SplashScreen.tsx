/**
 * SplashScreen — v11: Extended brand moment, clear skip affordance
 *
 * First visit: 2.5s intentional brand moment with tap-to-skip.
 * Return visits: instant skip.
 * ABSOLUTE RULE: must never block app rendering. Uses CSS opacity only.
 */

import { useState, useEffect, useMemo } from "react";

export const SPLASH_HANDLED_KEY = "offgrid-splash-handled";
const SPLASH_SESSION_KEY = "offgrid-splash-shown-v5";
const ANIM_SEEN_KEY = "offgrid-splash-anim-seen-v5";

function hasBeenShownThisSession(): boolean {
  try { return sessionStorage.getItem(SPLASH_SESSION_KEY) === "1"; } catch { return false; }
}
function hasSeenAnimation(): boolean {
  try { return localStorage.getItem(ANIM_SEEN_KEY) === "1"; } catch { return false; }
}
function markShown(): void {
  try {
    sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    localStorage.setItem(ANIM_SEEN_KEY, "1");
  } catch { /* ignore */ }
}

// Detect mobile for smaller image
const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

const SPLASH_IMG_DESKTOP = "https://readdy.ai/api/search-image?query=photorealistic%20aerial%20view%20of%20a%20remote%20off-grid%20timber%20cabin%20nestled%20in%20a%20dense%20ancient%20temperate%20forest%20clearing%20at%20golden%20hour%2C%20exactly%20six%20solar%20panels%20mounted%20on%20the%20corrugated%20iron%20roof%20in%20two%20rows%20of%20three%2C%20each%20panel%20clearly%20visible%20with%20metallic%20blue-black%20photovoltaic%20cells%20and%20silver%20aluminium%20frames%2C%20warm%20amber%20evening%20light%20casting%20long%20shadows%20across%20the%20forest%20floor%2C%20misty%20mountains%20visible%20in%20the%20far%20distance%2C%20smoke%20rising%20gently%20from%20chimney%2C%20lush%20green%20ferns%20and%20moss%20covered%20boulders%20surrounding%20the%20cabin%2C%20tall%20old-growth%20eucalyptus%20and%20mountain%20ash%20trees%20framing%20the%20scene%2C%20cinematic%20wide%20angle%20composition%2C%20ultra%20detailed%20photorealistic%20rendering%2C%20deep%20rich%20forest%20greens%20and%20warm%20amber%20tones%2C%20peaceful%20and%20serene%20atmosphere&width=1920&height=1080&seq=splash-forest-cabin-6panels-v3&orientation=landscape";

const SPLASH_IMG_MOBILE = "https://readdy.ai/api/search-image?query=serene%20off-grid%20cabin%20in%20a%20lush%20green%20forest%20clearing%20with%20solar%20panels%20on%20the%20roof%20at%20golden%20hour%2C%20warm%20amber%20light%2C%20misty%20mountains%20in%20background%2C%20eucalyptus%20trees%2C%20peaceful%20atmosphere%2C%20simplified%20composition%20for%20mobile%20screen%2C%20rich%20greens%20and%20warm%20tones%2C%20soft%20lighting&width=800&height=600&seq=splash-forest-cabin-mobile-v1&orientation=landscape";

const SPLASH_IMG = isMobile ? SPLASH_IMG_MOBILE : SPLASH_IMG_DESKTOP;

interface SplashScreenProps {
  onDone: () => void;
}

export default function SplashScreen({ onDone }: SplashScreenProps) {
  const [phase, setPhase] = useState<"loading" | "line1" | "line2" | "fading" | "done">("loading");
  const [imgReady, setImgReady] = useState(false);
  const [hidden, setHidden] = useState(false);

  const skipAnimation = useMemo(() => hasSeenAnimation(), []);

  // Image preload — fast fallback
  useEffect(() => {
    const img = new Image();
    img.onload = () => setImgReady(true);
    img.onerror = () => setImgReady(true);
    img.src = SPLASH_IMG;
    const fallback = setTimeout(() => setImgReady(true), 500);
    return () => clearTimeout(fallback);
  }, []);

  // ABSOLUTE SAFETY: hard 2.5s ceiling, then call onDone and move to done phase
  useEffect(() => {
    const kill = setTimeout(() => {
      setPhase("done");
      onDone();
    }, 2500);
    return () => clearTimeout(kill);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phase sequencing
  useEffect(() => {
    if (!imgReady) return;

    if (hasBeenShownThisSession()) {
      setPhase("done");
      onDone();
      return;
    }

    markShown();

    if (skipAnimation) {
      setPhase("line1");
      const t1 = setTimeout(() => setPhase("fading"), 200);
      const t2 = setTimeout(() => { setPhase("done"); onDone(); }, 600);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }

    // First-timer: slower, more intentional
    const t0 = setTimeout(() => setPhase("line1"), 400);
    const t1 = setTimeout(() => setPhase("line2"), 900);
    const t2 = setTimeout(() => setPhase("fading"), 1800);
    const t3 = setTimeout(() => { setPhase("done"); onDone(); }, 2200);

    return () => { clearTimeout(t0); clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgReady, skipAnimation]);

  // After fade-out transition finishes, physically remove from layout
  useEffect(() => {
    if (phase !== "done") return;
    const t = setTimeout(() => setHidden(true), 500);
    return () => clearTimeout(t);
  }, [phase]);

  if (hidden) return null;

  const isDone = phase === "done";
  const isFading = phase === "fading";
  const showContent = phase !== "loading";

  // NEVER return null — always render with opacity:0 when done
  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{
        zIndex: 9999,
        opacity: isDone ? 0 : 1,
        transition: isFading || isDone ? "opacity 0.5s ease-in-out" : "none",
        pointerEvents: isDone ? "none" : "auto",
        willChange: "opacity",
      }}
      onClick={() => {
        setPhase("fading");
        setTimeout(() => { setPhase("done"); onDone(); }, 500);
      }}
    >
      {/* Background image — mobile uses smaller image */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={SPLASH_IMG}
          alt=""
          className="w-full h-full object-cover object-center"
          style={{
            opacity: imgReady ? 1 : 0,
            transition: "opacity 0.8s ease",
            // Reduce memory pressure on mobile
            maxHeight: isMobile ? "100vh" : undefined,
          }}
          loading="eager"
          decoding="async"
        />
        <div
          className="absolute inset-0"
          style={{
            background: imgReady
              ? "linear-gradient(to bottom, rgba(5,12,7,0.35) 0%, rgba(5,12,7,0.15) 40%, rgba(5,12,7,0.70) 100%)"
              : "linear-gradient(to bottom, rgba(5,12,7,0.55) 0%, rgba(5,12,7,0.40) 40%, rgba(5,12,7,0.70) 100%)",
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-end w-full h-full pb-[18vh] px-6 select-none">
        {/* Wordmark */}
        <div
          className="flex items-center gap-3 mb-8"
          style={{
            opacity: showContent ? 1 : 0,
            transform: showContent ? "translateY(0)" : "translateY(8px)",
            transition: "opacity 0.5s ease, transform 0.5s ease",
          }}
        >
          <div className="w-7 h-7 flex items-center justify-center">
            <i className="ri-leaf-line text-xl" style={{ color: "rgba(168,213,181,0.90)" }} />
          </div>
          <span
            className="text-white font-light tracking-[0.28em] uppercase text-sm"
            style={{ fontFamily: "'Raleway', sans-serif" }}
          >
            DIY Off-Grid Advisor
          </span>
        </div>

        {/* Taglines */}
        <div className="flex flex-col items-center gap-2 text-center">
          <p
            className="text-xl md:text-2xl font-light tracking-wide"
            style={{
              color: "rgba(255,255,255,0.75)",
              fontFamily: "'Raleway', sans-serif",
              letterSpacing: "0.04em",
              opacity: phase === "line1" || phase === "line2" || phase === "fading" ? 1 : 0,
              transform: phase === "line1" || phase === "line2" || phase === "fading" ? "translateY(0)" : "translateY(10px)",
              transition: "opacity 0.5s ease, transform 0.5s ease",
            }}
          >
            Off-grid out there.
          </p>
          <p
            className="text-2xl md:text-3xl font-bold"
            style={{
              color: "rgba(168,213,181,0.92)",
              fontFamily: "'Raleway', sans-serif",
              letterSpacing: "0.01em",
              opacity: phase === "line2" || phase === "fading" ? 1 : 0,
              transform: phase === "line2" || phase === "fading" ? "translateY(0)" : "translateY(10px)",
              transition: "opacity 0.5s ease, transform 0.5s ease",
            }}
          >
            Everything you need, right here.
          </p>
        </div>

        {/* Tap to skip hint */}
        <div
          className="mt-10"
          style={{
            opacity: showContent ? 0.5 : 0,
            transition: "opacity 0.6s ease 0.8s",
          }}
        >
          <p className="text-[11px] font-medium tracking-wide" style={{ color: "rgba(255,255,255,0.4)" }}>
            Tap anywhere to skip
          </p>
        </div>
      </div>
    </div>
  );
}