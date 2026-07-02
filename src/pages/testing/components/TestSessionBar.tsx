import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useTestSession } from "@/hooks/useTestSession";

interface TestSessionBarProps {
  onSessionEnd?: (summary: { elapsed: number; cases: number }) => void;
}

export default function TestSessionBar({ onSessionEnd }: TestSessionBarProps) {
  const { user, profile } = useAuth();
  const palette = usePalette();
  const { session, startSession, stopSession, recordCompletion, formattedElapsed, isRunning } = useTestSession();
  const [available, setAvailable] = useState<boolean>(profile?.tester_available ?? false);
  const [togglingAvail, setTogglingAvail] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";

  useEffect(() => {
    setAvailable(profile?.tester_available ?? false);
  }, [profile?.tester_available]);

  const handleToggleAvailable = async () => {
    if (!user) return;
    setTogglingAvail(true);
    const next = !available;
    const { error } = await supabase
      .from("profiles")
      .update({ tester_available: next, updated_at: new Date().toISOString() })
      .eq("id", user.id);
    if (!error) setAvailable(next);
    setTogglingAvail(false);
  };

  const handleEndSession = () => {
    const summary = { elapsed: session.elapsedSeconds, cases: session.casesCompleted };
    stopSession();
    onSessionEnd?.(summary);
    setShowEndConfirm(false);
  };

  // Expose recordCompletion so parent can call it — store on window for now
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__recordTestCompletion = recordCompletion;
    return () => {
      delete (window as unknown as Record<string, unknown>).__recordTestCompletion;
    };
  }, [recordCompletion]);

  return (
    <>
      <div className="flex items-center gap-3 flex-wrap px-4 py-2.5 rounded-xl" style={{ background: "#f8f6f1", border: `1px solid ${border}` }}>
        {/* Availability toggle */}
        <button
          onClick={handleToggleAvailable}
          disabled={togglingAvail}
          className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={available
            ? { background: "rgba(34,197,94,0.1)", borderColor: "rgba(34,197,94,0.3)", color: "var(--color-success)" }
            : { background: "transparent", borderColor: border, color: textFaint }
          }
          title={available ? "You're marked as available — click to go unavailable" : "Mark yourself as available for testing"}
        >
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: available ? "var(--color-success)" : "#a0b0a4", boxShadow: available ? "0 0 0 3px rgba(34,197,94,0.2)" : "none" }} />
          {available ? "Available" : "Set Available"}
        </button>

        <div className="w-px h-4 flex-shrink-0" style={{ background: border }} />

        {/* Session timer */}
        {isRunning ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap" style={{ background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }}>
              <i className="ri-timer-line text-xs" />
              {formattedElapsed}
            </div>
            {session.casesCompleted > 0 && (
              <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color: textFaint }}>
                {session.casesCompleted} case{session.casesCompleted !== 1 ? "s" : ""} done
              </span>
            )}
            <button
              onClick={() => setShowEndConfirm(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors"
              style={{ border: `1px solid ${border}`, color: textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#ef4444"; (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textFaint; }}
            >
              <i className="ri-stop-line text-[10px]" />End
            </button>
          </div>
        ) : (
          <button
            onClick={startSession}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{ border: `1px solid ${accent}30`, color: accent, background: `${accent}08` }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}15`; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}08`; }}
          >
            <i className="ri-play-line text-xs" />Start Session
          </button>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <i className="ri-information-line text-[10px]" style={{ color: textFaint }} />
          <span className="text-[10px]" style={{ color: textFaint }}>Session timer tracks your active testing time</span>
        </div>
      </div>

      {/* End session confirm */}
      {showEndConfirm && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.4)" }}>
          <div className="w-full max-w-sm rounded-2xl p-6 flex flex-col gap-4" style={{ background: "#fff", border: `1px solid ${border}` }}>
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${accent}10` }}>
              <i className="ri-timer-line" style={{ color: accent }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>End testing session?</p>
              <div className="mt-2 rounded-xl p-3 flex flex-col gap-1" style={{ background: "#f8f6f1" }}>
                <p className="text-xs" style={{ color: textMuted }}>
                  <span className="font-bold" style={{ color: accent }}>Duration:</span> {formattedElapsed}
                </p>
                <p className="text-xs" style={{ color: textMuted }}>
                  <span className="font-bold" style={{ color: accent }}>Cases completed:</span> {session.casesCompleted}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowEndConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ border: `1px solid ${border}`, color: textMuted }}
              >
                Keep Going
              </button>
              <button
                onClick={handleEndSession}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: accent }}
              >
                End Session
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
