/**
 * DashboardWelcomeBand — Dashboard-native welcome experience
 *
 * Replaces the modal-based WelcomeOverlay + FirstRigCelebration.
 * Renders as an inline band at the top of the dashboard that:
 *   - Adapts content to the user's lifecycle segment
 *   - For fresh wizard graduates: reads sessionStorage handoff + fires confetti
 *   - For new/no-rig users: routes to wizard or draft resume
 *   - For living/power users: hidden entirely (no interruptions)
 *   - Uses only CSS variables — zero hardcoded hex colours
 *   - Auto-collapses after 8s or on scroll past or manual dismiss
 *
 * Wizard sets sessionStorage key "offgrid_wizard_handoff" on redirect to /.
 * This component reads it on mount, fires celebration, then clears it.
 * Dismiss state persisted in localStorage so it never shows again after dismissal.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCelebrationBurst } from "@/hooks/useCelebrationBurst";
import { useActiveRig } from "@/hooks/useActiveRig";
import { supabase } from "@/lib/supabase";
import FadeIn from "@/components/base/FadeIn";

// ── Types ─────────────────────────────────────────────────────────────────────

interface WizardHandoff {
  rigId: string;
  rigName: string;
  regionLabel: string;
  batteryAh: number;
  solarW: number;
  autonomyDays: number;
  timestamp: number;
}

type BandVariant =
  | "wizard_graduate"   // Just came from wizard, first or nth rig
  | "new_no_rig"        // Signed up, no rigs yet
  | "draft_resume"      // Has a draft rig, wizard incomplete
  | "early_builder"     // Has a saved rig, still building
  | "hidden";           // Living / power user — no band

const DISMISS_KEY = "offgrid_welcome_band_dismissed_v2";
const HANDOFF_KEY = "offgrid_wizard_handoff";
const HANDOFF_TTL_MS = 10 * 60 * 1000; // 10 min

function readHandoff(): WizardHandoff | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as WizardHandoff;
    if (Date.now() - data.timestamp > HANDOFF_TTL_MS) {
      sessionStorage.removeItem(HANDOFF_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function clearHandoff() {
  try { sessionStorage.removeItem(HANDOFF_KEY); } catch { /* noop */ }
}

function wasDismissed(): boolean {
  try { return !!localStorage.getItem(DISMISS_KEY); } catch { return false; }
}

function markDismissed() {
  try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* noop */ }
}

// ── Main component ────────────────────────────────────────────────────────────

export default function DashboardWelcomeBand() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { allRigs, loading: rigsLoading } = useActiveRig();
  const { trigger: burst } = useCelebrationBurst();

  const [variant, setVariant] = useState<BandVariant>("hidden");
  const [handoff, setHandoff] = useState<WizardHandoff | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftStep, setDraftStep] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [dismissing, setDismissing] = useState(false);

  const autoCloseRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstFiredRef = useRef(false);

  // Derive days since join from profile
  const daysSinceJoin = profile?.created_at
    ? Math.floor((Date.now() - new Date(profile.created_at).getTime()) / 86400000)
    : 999;

  // ── Determine variant once rigs are loaded ────────────────────────────────
  useEffect(() => {
    if (!user || rigsLoading) return;
    if (wasDismissed()) return;

    const handoffData = readHandoff();

    // 1. Fresh wizard graduate
    if (handoffData) {
      setHandoff(handoffData);
      setVariant("wizard_graduate");
      return;
    }

    // 2. Living / power user — fully silent
    if (allRigs.length > 0 && daysSinceJoin > 7) {
      setVariant("hidden");
      return;
    }

    // 3. Early builder with a saved rig but new (<= 7 days)
    if (allRigs.length > 0 && daysSinceJoin <= 7) {
      setVariant("early_builder");
      return;
    }

    // 4. Check for incomplete draft
    supabase
      .from("draft_rigs")
      .select("id, wizard_data")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.wizard_data) {
          const wData = data.wizard_data as { step?: string };
          setDraftId(data.id as string);
          setDraftStep(wData.step ?? null);
          setVariant("draft_resume");
        } else {
          setVariant("new_no_rig");
        }
      })
      .catch(() => { setVariant("new_no_rig"); });
  }, [user, rigsLoading, allRigs.length, daysSinceJoin]);

  // ── Show band + fire celebration ─────────────────────────────────────────
  useEffect(() => {
    if (variant === "hidden" || variant === ("" as BandVariant)) return;

    const t = setTimeout(() => {
      setVisible(true);

      if (variant === "wizard_graduate" && !burstFiredRef.current) {
        burstFiredRef.current = true;
        burst();
        clearHandoff();
      }

      // Auto-collapse after 8 seconds for wizard graduate, 12s for others
      const ttl = variant === "wizard_graduate" ? 8000 : 12000;
      autoCloseRef.current = setTimeout(() => {
        handleDismiss();
      }, ttl);
    }, 500);

    return () => {
      clearTimeout(t);
      if (autoCloseRef.current) clearTimeout(autoCloseRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant]);

  const handleDismiss = useCallback(() => {
    if (autoCloseRef.current) clearTimeout(autoCloseRef.current);
    setDismissing(true);
    markDismissed();
    setTimeout(() => setVisible(false), 300);
  }, []);

  if (!visible || variant === "hidden") return null;

  return (
    <FadeIn duration={400}>
      <div
        className={`mx-4 md:mx-6 mt-4 rounded-2xl border overflow-hidden transition-all duration-300 ${dismissing ? "opacity-0 scale-95" : "opacity-100 scale-100"}`}
        style={{
          background: "var(--color-card)",
          borderColor: variant === "wizard_graduate"
            ? "color-mix(in srgb, var(--color-success) 25%, var(--color-border))"
            : "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))",
        }}
      >
        {/* Accent top stripe */}
        <div
          className="h-1 w-full"
          style={{
            background: variant === "wizard_graduate"
              ? "linear-gradient(to right, var(--color-success), var(--color-build), var(--color-learn))"
              : "linear-gradient(to right, var(--color-learn), var(--color-build))",
          }}
        />

        <div className="flex items-start gap-3 p-4 md:p-5">
          {/* Icon */}
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{
              background: variant === "wizard_graduate"
                ? "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))"
                : "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
            }}
          >
            <i
              className={`text-base ${
                variant === "wizard_graduate" ? "ri-checkbox-circle-fill"
                : variant === "draft_resume" ? "ri-history-line"
                : variant === "early_builder" ? "ri-tools-line"
                : "ri-rocket-2-line"
              }`}
              style={{
                color: variant === "wizard_graduate" ? "var(--color-success)" : "var(--color-learn)",
              }}
            />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <BandContent
              variant={variant}
              handoff={handoff}
              draftStep={draftStep}
              allRigsCount={allRigs.length}
              activeRigId={allRigs[0]?.id ?? null}
              activeRigName={allRigs[0]?.name ?? null}
              onNavigate={(path) => { handleDismiss(); navigate(path); }}
            />
          </div>

          {/* Dismiss */}
          <button
            onClick={handleDismiss}
            className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-full cursor-pointer transition-opacity hover:opacity-70"
            style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}
            aria-label="Dismiss"
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      </div>
    </FadeIn>
  );
}

// ── Band content by variant ───────────────────────────────────────────────────

interface BandContentProps {
  variant: BandVariant;
  handoff: WizardHandoff | null;
  draftStep: string | null;
  allRigsCount: number;
  activeRigId: string | null;
  activeRigName: string | null;
  onNavigate: (path: string) => void;
}

function BandContent({
  variant,
  handoff,
  draftStep,
  allRigsCount,
  activeRigId,
  activeRigName,
  onNavigate,
}: BandContentProps) {
  switch (variant) {
    case "wizard_graduate":
      return (
        <div>
          <p className="text-sm font-bold leading-snug mb-0.5" style={{ color: "var(--color-ink)" }}>
            {handoff
              ? <>Your <strong>{handoff.rigName}</strong> is ready!</>
              : "Your rig is ready!"}
          </p>
          {handoff && (
            <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
              Built for <strong style={{ color: "var(--color-ink)" }}>{handoff.autonomyDays} day{handoff.autonomyDays !== 1 ? "s" : ""} off-grid</strong>
              {handoff.regionLabel ? ` in ${handoff.regionLabel}` : ""}
              {handoff.batteryAh > 0 ? ` · ${handoff.batteryAh}Ah` : ""}
              {handoff.solarW > 0 ? ` · ${handoff.solarW}W solar` : ""}
            </p>
          )}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => onNavigate(activeRigId ? `/rigs/${activeRigId}` : "/rigs")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
              style={{ background: "var(--color-success)" }}
            >
              <i className="ri-compass-line" />
              Open Rig Hub
            </button>
            <button
              onClick={() => onNavigate("/trip-planner")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap border transition-all hover:opacity-80"
              style={{
                borderColor: "var(--color-border)",
                color: "var(--color-ink-muted)",
                background: "transparent",
              }}
            >
              <i className="ri-route-line" />
              Plan a trip
            </button>
          </div>
        </div>
      );

    case "draft_resume":
      return (
        <div>
          <p className="text-sm font-bold leading-snug mb-0.5" style={{ color: "var(--color-ink)" }}>
            Continue your build
          </p>
          <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
            {draftStep
              ? <>You left off at the <strong style={{ color: "var(--color-learn)" }}>{draftStep}</strong> step — pick up where you left off.</>
              : "You have an unfinished rig in progress."}
          </p>
          <button
            onClick={() => onNavigate("/new-rig")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-play-circle-line" />
            Resume wizard
          </button>
        </div>
      );

    case "new_no_rig":
      return (
        <div>
          <p className="text-sm font-bold leading-snug mb-0.5" style={{ color: "var(--color-ink)" }}>
            Your command centre is ready
          </p>
          <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
            Create your first rig to unlock real-time SOC tracking, solar forecasts, trip planning, and 50+ tools.
          </p>
          <button
            onClick={() => onNavigate("/new-rig")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-add-circle-line" />
            Start the wizard
          </button>
        </div>
      );

    case "early_builder":
      return (
        <div>
          <p className="text-sm font-bold leading-snug mb-0.5" style={{ color: "var(--color-ink)" }}>
            Welcome back
            {activeRigName ? <> — <strong>{activeRigName}</strong> is ready</> : ""}
          </p>
          <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
            {allRigsCount === 1
              ? "Your rig is set up. Ask Watt anything, plan your first trip, or check your health score."
              : `You have ${allRigsCount} rigs set up. Ask Watt anything, plan a trip, or check your health scores.`}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => onNavigate(activeRigId ? `/rigs/${activeRigId}` : "/rigs")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-compass-line" />
              Go to Rig Hub
            </button>
            <button
              onClick={() => onNavigate("/watt")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap border transition-all hover:opacity-80"
              style={{
                borderColor: "var(--color-border)",
                color: "var(--color-ink-muted)",
                background: "transparent",
              }}
            >
              <i className="ri-robot-2-line" />
              Ask Watt
            </button>
          </div>
        </div>
      );

    default:
      return null;
  }
}