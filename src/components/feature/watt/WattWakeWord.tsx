/**
 * WattWakeWord — "Hey Watt" wake word detection
 *
 * Continuously listens for the wake phrase and auto-opens Watt.
 * Uses Web Speech API with a lightweight grammar constraint.
 * Respects battery — only active when tab is visible and user is active.
 *
 * Features:
 *   - Wake phrase: "Hey Watt" or "Okay Watt"
 *   - Auto-opens Watt panel when detected
 *   - Visual indicator when listening
 *   - Battery-aware: pauses when tab hidden or idle
 *   - Dismissible: user can disable wake word in settings
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { soundManager } from "@/lib/soundManager";
import { hapticManager } from "@/lib/hapticManager";

interface Props {
  onWake: () => void;
}

const WAKE_PHRASES = ["hey watt", "okay watt", "hi watt", "hello watt", "wake up watt"];
const IDLE_TIMEOUT = 60000; // Pause after 60s of no user activity
const RESTART_DELAY = 500; // ms between recognition restarts

export default function WattWakeWord({ onWake }: Props) {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const restartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load saved preference
  useEffect(() => {
    try {
      const saved = localStorage.getItem("offgrid_wake_word_enabled");
      if (saved !== null) setEnabled(saved === "true");
    } catch { /* ignore */ }
  }, []);

  // Listen for toggle from FloatingWattButton via storage event
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === "offgrid_wake_word_enabled") {
        setEnabled(e.newValue === "true");
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  // Track user activity
  useEffect(() => {
    const events = ["mousedown", "keydown", "touchstart", "scroll"];
    const handler = () => setLastActivity(Date.now());
    events.forEach((e) => document.addEventListener(e, handler, { passive: true }));
    return () => events.forEach((e) => document.removeEventListener(e, handler));
  }, []);

  // Check for idle and pause/resume
  useEffect(() => {
    idleCheckRef.current = setInterval(() => {
      const idle = Date.now() - lastActivity > IDLE_TIMEOUT;
      const hidden = document.hidden;
      if ((idle || hidden) && listening) {
        stopListening();
      } else if (!idle && !hidden && enabled && !listening) {
        startListening();
      }
    }, 5000);
    return () => {
      if (idleCheckRef.current) clearInterval(idleCheckRef.current);
    };
  }, [lastActivity, listening, enabled]);

  const startListening = useCallback(() => {
    if (!enabled || !user) return;
    if (!("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) return;

    const SpeechRecognitionAPI = window.SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition;
    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-AU";

    recognition.onstart = () => {
      setListening(true);
      window.dispatchEvent(new CustomEvent("offgrid:wake-listening", { detail: { listening: true } }));
    };
    recognition.onend = () => {
      setListening(false);
      window.dispatchEvent(new CustomEvent("offgrid:wake-listening", { detail: { listening: false } }));
      // Auto-restart if still enabled and not idle
      if (enabled && Date.now() - lastActivity < IDLE_TIMEOUT && !document.hidden) {
        restartTimeoutRef.current = setTimeout(() => startListening(), RESTART_DELAY);
      }
    };
    recognition.onerror = (e) => {
      if (e.error !== "aborted") {
        setListening(false);
        if (enabled && Date.now() - lastActivity < IDLE_TIMEOUT) {
          restartTimeoutRef.current = setTimeout(() => startListening(), RESTART_DELAY * 2);
        }
      }
    };

    recognition.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const transcript = e.results[i][0].transcript.toLowerCase().trim();
        if (e.results[i].isFinal) {
          // Check for wake phrase
          const matched = WAKE_PHRASES.some((phrase) => transcript.includes(phrase));
          if (matched) {
            // Wake detected!
            soundManager.play("wattMessage");
            hapticManager.trigger("wattResponse");
            onWake();
            // Brief pause after wake to avoid immediate re-trigger
            stopListening();
            restartTimeoutRef.current = setTimeout(() => startListening(), 3000);
            return;
          }
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch { /* already started */ }
  }, [enabled, user, lastActivity, onWake]);

  const stopListening = useCallback(() => {
    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch { /* ignore */ }
    setListening(false);
  }, []);

  // Start/stop based on enabled state
  useEffect(() => {
    if (enabled) {
      startListening();
    } else {
      stopListening();
    }
    return () => {
      stopListening();
    };
  }, [enabled, startListening, stopListening]);

  // Headless — no UI rendered here. Toggle is driven by FloatingWattButton via localStorage.
  return null;
}