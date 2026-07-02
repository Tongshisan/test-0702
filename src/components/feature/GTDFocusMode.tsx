/**
 * GTDFocusMode — distraction-free view for working on a single next action.
 * Press F anywhere to enter focus mode on your current next action.
 * Shows a Pomodoro-style timer, the action text, and a done/snooze button.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import FadeIn from "@/components/base/FadeIn";

interface GTDFocusModeProps {
  open: boolean;
  onClose: () => void;
  nextAction?: string;
  projectName?: string;
  onComplete?: () => void;
}

const POMODORO_MINS = 25;

export default function GTDFocusMode({ open, onClose, nextAction, projectName, onComplete }: GTDFocusModeProps) {
  const [secondsLeft, setSecondsLeft] = useState(POMODORO_MINS * 60);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Reset on open
  useEffect(() => {
    if (open) {
      setSecondsLeft(POMODORO_MINS * 60);
      setRunning(false);
      setDone(false);
    }
  }, [open]);

  // Timer
  useEffect(() => {
    if (running && !done) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((v) => {
          if (v <= 1) {
            setRunning(false);
            setDone(true);
            setSessionCount((c) => c + 1);
            return 0;
          }
          return v - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, done]);

  // Keyboard: Escape to close, Space to start/pause
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "Escape") onClose();
      if (e.key === " " && !done) { e.preventDefault(); setRunning((v) => !v); }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose, done]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const progress = 1 - secondsLeft / (POMODORO_MINS * 60);
  const circumference = 2 * Math.PI * 54;

  const handleComplete = useCallback(() => {
    onComplete?.();
    onClose();
  }, [onComplete, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[520] flex items-center justify-center"
      style={{ background: "rgba(5,12,8,0.92)", backdropFilter: "blur(20px)" }}
    >
      <FadeIn delay={0} duration={300}>
        <div className="flex flex-col items-center gap-8 px-8 py-10 max-w-sm w-full mx-4">

          {/* Close */}
          <button
            onClick={onClose}
            className="absolute top-6 right-6 w-8 h-8 flex items-center justify-center rounded-full cursor-pointer"
            style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.4)" }}
          >
            <i className="ri-close-line text-sm" />
          </button>

          {/* Session count */}
          {sessionCount > 0 && (
            <div className="flex items-center gap-1.5">
              {Array.from({ length: Math.min(sessionCount, 4) }).map((_, i) => (
                <div key={i} className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-success)" }} />
              ))}
              <span className="text-xs font-bold ml-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                {sessionCount} session{sessionCount !== 1 ? "s" : ""} done
              </span>
            </div>
          )}

          {/* Timer ring */}
          <div className="relative flex items-center justify-center">
            <svg width="128" height="128" className="-rotate-90">
              <circle cx="64" cy="64" r="54" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
              <circle
                cx="64" cy="64" r="54" fill="none"
                stroke={done ? "var(--color-success)" : "var(--color-learn, #1a5c3a)"}
                strokeWidth="6"
                strokeDasharray={`${progress * circumference} ${circumference}`}
                strokeLinecap="round"
                style={{ transition: "stroke-dasharray 1s linear" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              {done ? (
                <i className="ri-check-double-line text-3xl" style={{ color: "var(--color-success)" }} />
              ) : (
                <>
                  <span className="text-3xl font-black tabular-nums" style={{ color: "#fff" }}>
                    {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                  </span>
                  <span className="text-[9px] font-bold mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>
                    {running ? "FOCUS" : "PAUSED"}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Action text */}
          <div className="text-center flex flex-col gap-2">
            {projectName && (
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
                {projectName}
              </p>
            )}
            <p className="text-base font-bold leading-snug" style={{ color: "rgba(255,255,255,0.88)" }}>
              {nextAction || "No next action set — go set one first"}
            </p>
            <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.3)" }}>
              {done ? "Session complete! Take a 5 min break." : running ? "Stay focused. You've got this." : "Press Space to start · Esc to exit"}
            </p>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 w-full">
            {!done ? (
              <>
                <button
                  onClick={() => setRunning((v) => !v)}
                  className="flex-1 py-3 rounded-2xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
                  style={{ background: running ? "rgba(255,255,255,0.1)" : "var(--color-learn, #1a5c3a)" }}
                >
                  <i className={`${running ? "ri-pause-line" : "ri-play-line"} text-base`} />
                  {running ? "Pause" : "Start focus"}
                </button>
                <button
                  onClick={handleComplete}
                  className="px-4 py-3 rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "rgba(34,197,94,0.12)", color: "var(--color-success)", border: "1px solid rgba(34,197,94,0.25)" }}
                >
                  <i className="ri-check-line" /> Done
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => { setSecondsLeft(POMODORO_MINS * 60); setDone(false); setRunning(true); }}
                  className="flex-1 py-3 rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)" }}
                >
                  <i className="ri-refresh-line mr-1" />Another session
                </button>
                <button
                  onClick={handleComplete}
                  className="flex-1 py-3 rounded-2xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-success)" }}
                >
                  <i className="ri-check-double-line mr-1" />Mark done
                </button>
              </>
            )}
          </div>

          {/* Tip */}
          <p className="text-[10px] text-center" style={{ color: "rgba(255,255,255,0.2)" }}>
            25 min focus · 5 min break · repeat
          </p>
        </div>
      </FadeIn>
    </div>
  );
}
