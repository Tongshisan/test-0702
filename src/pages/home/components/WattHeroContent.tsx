/**
 * WattHeroContent — Direction 5: "Everything. Actually Everything."
 *
 * Messaging philosophy:
 *   - Headline: The only platform built around your actual rig.
 *   - Sub: Names the 5+ interconnected pillars in one breath.
 *   - Trust pills: Every pillar gets a pill — no generic social proof.
 *   - Typewriter: Rotates through "everything" questions, not single-category drills.
 *   - CTA: "Start with your rig" (Try It) — the entry point to the connected platform.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import { useRegion } from "@/hooks/useRegion";
import { useUserStage } from "@/hooks/useUserStage";
import { getMessagesForContext } from "@/lib/heroTypewriterMessages";

// ── Tokens ────────────────────────────────────────────────────────────────────
const T = {
  text: "#ffffff",
  textMuted: "rgba(255,255,255,0.55)",
  textFaint: "rgba(255,255,255,0.35)",
  accent: "#c8860a",
  accentLight: "#e8a020",
  border: "rgba(255,255,255,0.12)",
  surface: "rgba(255,255,255,0.06)",
};

// ── Typewriter hook ─────────────────────────────────────────────────────────
function useTypewriter(texts: string[], speed = 60, pause = 2200) {
  const [display, setDisplay] = useState("");
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"typing" | "deleting" | "waiting">("typing");

  useEffect(() => {
    const full = texts[idx] ?? "";
    let timer: ReturnType<typeof setTimeout>;

    if (phase === "typing") {
      if (display.length < full.length) {
        timer = setTimeout(() => setDisplay(full.slice(0, display.length + 1)), speed);
      } else {
        timer = setTimeout(() => setPhase("waiting"), pause);
      }
    } else if (phase === "waiting") {
      timer = setTimeout(() => setPhase("deleting"), 400);
    } else if (phase === "deleting") {
      if (display.length > 0) {
        timer = setTimeout(() => setDisplay(display.slice(0, -1)), speed / 2);
      } else {
        setIdx((i) => (i + 1) % texts.length);
        setPhase("typing");
      }
    }

    return () => clearTimeout(timer);
  }, [display, idx, phase, texts, speed, pause]);

  return display;
}

// ── Props ───────────────────────────────────────────────────────────────────
interface Props {
  guestMode?: boolean;
  subHeadline?: string;
}

// ── Main component ──────────────────────────────────────────────────────────
export default function WattHeroContent({ guestMode = false, subHeadline }: Props) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { openWatt } = useWatt();
  const stageData = useUserStage();
  const region = useRegion();

  const isGuest = guestMode || !user;
  const displayName = profile?.display_name ?? user?.email?.split("@")[0] ?? "there";

  // ── Context-aware typewriter ─────────────────────────────────────────────
  const messages = useMemo(() => {
    const ctx = {
      region,
      setupType: null,
      batteryAh: null,
      panelWatts: null,
      hasRig: !isGuest && stageData.systems.length > 0,
    };
    return getMessagesForContext(ctx);
  }, [region, stageData.systems.length, isGuest]);

  const typedExample = useTypewriter(messages, 55, 2600);

  const handleTypewriterClick = useCallback(() => {
    const question = typedExample;
    if (!question) return;
    openWatt();
    window.dispatchEvent(
      new CustomEvent("watt:prefill", { detail: { text: question } }),
    );
  }, [typedExample, openWatt]);

  // Next best action for logged-in users
  const nextAction = useCallback(() => {
    if (isGuest) return null;
    const stage = stageData.stage;
    if (stage === "new" || stage === "early") {
      return { label: "Start Your Build", icon: "ri-hammer-line", action: () => navigate("/rigs") };
    }
    if (stage === "planning") {
      return { label: "Add Your Loads", icon: "ri-plug-line", action: () => navigate("/rigs") };
    }
    if (stage === "building") {
      return { label: "Check Build Health", icon: "ri-heart-pulse-line", action: () => navigate("/rigs") };
    }
    if (stage === "living") {
      return { label: "Plan a Trip", icon: "ri-route-line", action: () => navigate("/trip-mode") };
    }
    return { label: "Open Dashboard", icon: "ri-dashboard-line", action: () => navigate("/rigs") };
  }, [isGuest, stageData, navigate]);

  const action = nextAction();

  const handleAskWatt = useCallback(() => {
    openWatt();
  }, [openWatt]);

  // ── Trust Pills ─────────
  const trustPills = useMemo(() => [
    { icon: "ri-tools-line", label: "40+ tools & calculators" },
    { icon: "ri-flashlight-line", label: "Exact sizing from real loads" },
    { icon: "ri-wifi-line", label: "Live monitoring" },
    { icon: "ri-route-line", label: "Trip viability checks" },
    { icon: "ri-robot-2-line", label: "Watt knows your setup" },
    { icon: "ri-group-line", label: "Members to share it all with" },
  ], []);

  return (
    <div className="text-center max-w-3xl mx-auto w-full relative z-20">
      {/* Platform identity badge — shown only for logged-in users */}
      {!isGuest && (
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-6"
          style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.15)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: "rgba(200,134,10,0.2)" }}>
            <i className="ri-user-heart-line text-xs" style={{ color: T.accentLight }} />
          </div>
          <span className="text-xs font-semibold" style={{ color: "rgba(255,255,255,0.7)" }}>
            {`Hey ${displayName} — your rig is connected`}
          </span>
          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--color-success)" }} />
        </div>
      )}

      {/* Main headline — founder voice */}
      <h1 className="font-extrabold text-white leading-tight tracking-tight text-3xl md:text-5xl lg:text-[3.25rem] mb-5">
        {isGuest ? (
          <>
            The complete off-grid platform —{" "}
            <span style={{ color: T.accentLight }}>your rig, connected.</span>
          </>
        ) : (
          <>
            Everything about your rig,{" "}
            <span style={{ color: T.accentLight }}>in one place.</span>
          </>
        )}
      </h1>

      {/* Sub-headline — tight, direct */}
      {isGuest && (
        <div className="mb-7">
          <p className="text-sm md:text-base max-w-2xl mx-auto leading-relaxed" style={{ color: T.textMuted }}>
            {subHeadline ?? (
              <>
                One platform. One rig profile. Forty-plus interconnected tools — from{" "}
                <strong className="text-white/80">load sizing</strong> and{" "}
                <strong className="text-white/80">cable checking</strong> to{" "}
                <strong className="text-white/80">trip planning</strong> and{" "}
                <strong className="text-white/80">live SOC tracking</strong>.
              </>
            )}
          </p>

          <p className="text-sm md:text-base max-w-2xl mx-auto leading-relaxed mt-3" style={{ color: T.textMuted }}>
            Ask Watt why your battery&apos;s draining — she&apos;ll check your{" "}
            <strong className="text-white/80">loads</strong>,{" "}
            <strong className="text-white/80">solar input</strong>, and{" "}
            <strong className="text-white/80">tomorrow&apos;s weather</strong> in seconds because she actually knows your setup. Members running the same gear are there to back her up with real-world proof.
          </p>

          {/* Interactive simulated Watt input */}
          <div
            className="mx-auto mt-6 max-w-lg flex items-center gap-3 px-4 py-3 rounded-2xl border cursor-text transition-all hover:border-white/20"
            style={{
              background: "color-mix(in srgb, #0000.25)",
              borderColor: "rgba(255,255,255,0.1)",
              backdropFilter: "blur(12px)",
            }}
            onClick={handleTypewriterClick}
            title="Click to ask Watt this question"
          >
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(200,134,10,0.15)" }}>
              <i className="ri-robot-2-line text-xs" style={{ color: T.accentLight }} />
            </div>
            <span className="text-sm text-left flex-1 truncate" style={{ color: typedExample ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.25)" }}>
              {typedExample || "Ask Watt anything about your rig..."}
              <span className="inline-block w-0.5 h-4 ml-0.5 align-middle animate-pulse" style={{ background: T.accentLight }} />
            </span>
            <div className="ml-auto w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: T.accent }}>
              <i className="ri-arrow-up-line text-xs text-white" />
            </div>
          </div>
          <p className="text-[11px] mt-2" style={{ color: "rgba(255,255,255,0.3)" }}>
            <i className="ri-cursor-line mr-1" />
            Tap the question to fire it at Watt — she already knows your setup, your region, and your gear
          </p>
        </div>
      )}

      {/* Logged-in: contextual greeting + actions */}
      {!isGuest && (
        <div className="mb-7">
          <p className="text-sm max-w-lg mx-auto leading-relaxed mb-5" style={{ color: T.textMuted }}>
            {action
              ? "Watt's got the full picture — your rig, your trips, your system health. Ask her anything or jump back in where you left off."
              : "Watt's here for anything off-grid. Ask her a question or just explore your dashboard."}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
            <button
              onClick={handleAskWatt}
              className="inline-flex items-center justify-center gap-2.5 text-white font-bold text-sm px-7 py-3.5 rounded-2xl transition-all cursor-pointer whitespace-nowrap"
              style={{
                background: T.accent,
                boxShadow: "0 4px 24px rgba(200,134,10,0.3), 0 0 0 1px rgba(255,255,255,0.06)",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = T.accentLight;
                (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = T.accent;
                (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
              }}
            >
              <div className="w-5 h-5 flex items-center justify-center">
                <i className="ri-robot-2-line text-sm" />
              </div>
              Ask Watt
            </button>

            {action && (
              <button
                onClick={action.action}
                className="inline-flex items-center justify-center gap-2 font-semibold text-sm px-7 py-3.5 rounded-2xl transition-all cursor-pointer whitespace-nowrap"
                style={{
                  background: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  color: "rgba(255,255,255,0.7)",
                  backdropFilter: "blur(12px)",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.14)";
                  (e.currentTarget as HTMLElement).style.color = "#fff";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.08)";
                  (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.7)";
                }}
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  <i className={`${action.icon} text-xs`} />
                </div>
                {action.label}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Direction 5 Trust Pills — every pillar gets a seat ── */}
      <div className="flex items-center justify-center gap-2.5 flex-wrap">
        {trustPills.map((pill) => (
          <div
            key={pill.label}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div className="w-3.5 h-3.5 flex items-center justify-center">
              <i className={`${pill.icon} text-[10px]`} style={{ color: "rgba(255,255,255,0.5)" }} />
            </div>
            <span className="text-[11px] font-medium" style={{ color: "rgba(255,255,255,0.45)" }}>
              {pill.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
