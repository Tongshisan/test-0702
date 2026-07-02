/**
 * OffloadModal — Watt-powered capture compose window
 *
 * The user types anything. Watt responds conversationally, classifies it,
 * and offers to file it. This replaces the old GTDCaptureButton floating button.
 *
 * Design principle: not a form, not a task list — a conversation.
 * Watt is the inbox. You offload to Watt.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import FadeIn from "@/components/base/FadeIn";
import FeatureIntroModal, { hasSeenFeatureIntro } from "@/components/feature/FeatureIntroModal";
import { autoClassifyOffload, type OffloadClassification } from "@/lib/offloadData";
import { useOffloadCount, broadcastOffloadCountUpdate } from "@/hooks/useOffloadCount";
import { loadInbox, saveInbox, type CaptureItem } from "@/components/feature/GTDCaptureInbox";

// ── Watt response templates ───────────────────────────────────────────────────
function getWattResponse(classification: OffloadClassification, text: string): string {
  const short = text.length > 50 ? text.slice(0, 47) + "..." : text;
  switch (classification.type) {
    case "task":
      return `Got it — "${short}" is filed as a task. ${classification.dest === "project" ? "Want me to add it to your active project?" : "I'll keep it in your Offload inbox until you're ready to act on it."}`;
    case "idea":
      return `Love it. "${short}" is saved as an idea. ${classification.dest === "someday" ? "Parked in Someday/Maybe for when the time is right." : "I'll hold onto this — ideas are gold."}`;
    case "question":
      return `Good question. "${short}" — want me to answer that right now, or just file it for later?`;
    case "part":
      return `"${short}" — added to your shopping list. I'll remind you when you're near a supplier.`;
    case "note":
      return `Noted. "${short}" is saved. I'll surface this when it's relevant to your build.`;
    case "decision":
      return `"${short}" — this is a decision you need to make. Want me to help you think through the options now?`;
    default:
      return `Captured. "${short}" is in your Offload inbox. Nothing to decide right now — just get it out of your head.`;
  }
}

// ── Watt quick-action suggestions ────────────────────────────────────────────
function getWattActions(classification: OffloadClassification): { label: string; icon: string; action: string }[] {
  const base = [{ label: "Just file it", icon: "ri-inbox-archive-line", action: "file" }];
  switch (classification.type) {
    case "question":
      return [
        { label: "Answer now", icon: "ri-robot-line", action: "ask_watt" },
        { label: "File for later", icon: "ri-inbox-archive-line", action: "file" },
      ];
    case "task":
      return [
        { label: "Add to project", icon: "ri-kanban-view-2", action: "project" },
        ...base,
      ];
    case "part":
      return [
        { label: "Shopping list", icon: "ri-shopping-cart-line", action: "shopping" },
        ...base,
      ];
    case "idea":
      return [
        { label: "Someday/Maybe", icon: "ri-archive-line", action: "someday" },
        ...base,
      ];
    default:
      return base;
  }
}

// ── Message types ─────────────────────────────────────────────────────────────
interface ChatMessage {
  id: string;
  role: "user" | "watt";
  text: string;
  timestamp: Date;
  classification?: OffloadClassification;
  actions?: { label: string; icon: string; action: string }[];
  actionTaken?: string;
}

interface OffloadModalProps {
  open: boolean;
  onClose: () => void;
}

export default function OffloadModal({ open, onClose }: OffloadModalProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const breakdown = useOffloadCount();
  const inboxCount = breakdown.inbox;
  const totalCount = breakdown.total;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [showIntro, setShowIntro] = useState(false);
  const [introChecked, setIntroChecked] = useState(false);
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isWattTyping, setIsWattTyping] = useState(false);

  // Check if we need to show the intro
  useEffect(() => {
    if (open && !introChecked) {
      setIntroChecked(true);
      if (!hasSeenFeatureIntro("offload")) {
        setShowIntro(true);
      }
    }
    if (!open) {
      setIntroChecked(false);
    }
  }, [open, introChecked]);

  // Focus input when open
  useEffect(() => {
    if (open && !showIntro) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open, showIntro]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isWattTyping]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter" && !e.shiftKey && text.trim()) {
        e.preventDefault();
        handleSend();
      }
    };
    if (open && !showIntro) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, showIntro, text]);

  const handleSend = useCallback(() => {
    if (!text.trim()) return;
    const userText = text.trim();
    setText("");

    const classification = autoClassifyOffload(userText);

    // Add user message
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: "user",
      text: userText,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);

    // Save to inbox immediately
    const item: CaptureItem = {
      id: `cap_${Date.now()}`,
      text: userText,
      type: classification.type,
      created_at: new Date().toISOString(),
      processed: false,
      dest: classification.dest,
    };
    const inbox = loadInbox();
    const updated = [item, ...inbox];
    saveInbox(updated);
    window.dispatchEvent(new StorageEvent("storage", { key: "offgrid_gtd_inbox" }));
    broadcastOffloadCountUpdate();

    // Watt typing indicator
    setIsWattTyping(true);
    setTimeout(() => {
      setIsWattTyping(false);
      const wattMsg: ChatMessage = {
        id: `watt_${Date.now()}`,
        role: "watt",
        text: getWattResponse(classification, userText),
        timestamp: new Date(),
        classification,
        actions: getWattActions(classification),
      };
      setMessages((prev) => [...prev, wattMsg]);
    }, 900 + Math.random() * 400);
  }, [text]);

  const handleAction = useCallback((msg: ChatMessage, action: string) => {
    // Mark action taken
    setMessages((prev) =>
      prev.map((m) => m.id === msg.id ? { ...m, actionTaken: action } : m)
    );

    switch (action) {
      case "ask_watt":
        onClose();
        window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
          detail: { question: msg.classification ? undefined : msg.text },
        }));
        break;
      case "project":
        onClose();
        navigate("/project-hub");
        break;
      case "shopping":
        // Already saved to inbox with shopping dest — just confirm
        break;
      case "someday":
        // Already saved — just confirm
        break;
      case "file":
      default:
        // Already filed — nothing more to do
        break;
    }
  }, [onClose, navigate]);

  const handleVoice = useCallback(() => {
    const SpeechRecognition = (window as { SpeechRecognition?: typeof window.SpeechRecognition; webkitSpeechRecognition?: typeof window.SpeechRecognition }).SpeechRecognition
      || (window as { SpeechRecognition?: typeof window.SpeechRecognition; webkitSpeechRecognition?: typeof window.SpeechRecognition }).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      setText(event.results[0][0].transcript);
    };
    recognition.start();
  }, []);

  if (!open) return null;

  // Show intro first
  if (showIntro) {
    return (
      <FeatureIntroModal
        featureKey="offload"
        onDone={() => setShowIntro(false)}
        onDismiss={() => setShowIntro(false)}
      />
    );
  }

  const isEmpty = messages.length === 0;

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center"
      style={{ background: "rgba(10,25,15,0.55)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <FadeIn delay={0} duration={200}>
        <div
          className="w-full sm:max-w-lg mx-0 sm:mx-4 rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col"
          style={{ background: "#fff", border: "1px solid #e0dbd0", maxHeight: "85vh", minHeight: "420px" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "rgba(26,92,58,0.1)" }}>
                <i className="ri-brain-line text-sm" style={{ color: "#1a5c3a" }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Offload</p>
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
                  {totalCount > 0
                    ? `${breakdown.inbox} inbox · ${breakdown.tasks} tasks · ${breakdown.waiting} waiting`
                    : "What's on your mind?"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onClose();
                  // Smart route: inbox if items there, else tasks, waiting, someday
                  let view = "";
                  if (breakdown.inbox > 0) view = "";
                  else if (breakdown.tasks > 0) view = "?view=tasks";
                  else if (breakdown.waiting > 0) view = "?view=waiting";
                  else if (breakdown.someday > 0) view = "?view=someday";
                  window.dispatchEvent(new CustomEvent("offgrid:open-gtd-inbox"));
                  navigate(`/offload${view}`);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "#f5f2ec", color: "#6b7c6e", border: "1px solid #e8e3da" }}
              >
                <i className="ri-inbox-line text-xs" />
                Inbox
                {inboxCount > 0 && (
                  <span className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white" style={{ background: "#ef4444" }}>
                    {inboxCount > 9 ? "9+" : inboxCount}
                  </span>
                )}
              </button>
              <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
                <i className="ri-close-line text-sm" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
            {isEmpty && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "rgba(26,92,58,0.08)" }}>
                  <i className="ri-brain-line text-2xl" style={{ color: "#1a5c3a" }} />
                </div>
                <p className="text-sm font-bold mb-2" style={{ color: "#1c2b1e" }}>What&apos;s on your mind?</p>
                <p className="text-xs leading-relaxed max-w-xs" style={{ color: "#9a9a8a" }}>
                  Tasks, ideas, worries, questions, parts to buy — anything. Just get it out of your head. I&apos;ll handle the rest.
                </p>
                <div className="flex flex-wrap gap-2 mt-4 justify-center">
                  {[
                    "Need to torque the battery terminals",
                    "What gauge cable for 60A at 4m?",
                    "Buy a Victron SmartShunt",
                    "Add a second battery bank someday",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => setText(prompt)}
                      className="px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                      style={{ background: "#f5f2ec", color: "#6b7c6e", border: "1px solid #e8e3da" }}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                {msg.role === "watt" && (
                  <div className="w-7 h-7 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: "rgba(26,92,58,0.1)" }}>
                    <i className="ri-robot-line text-xs" style={{ color: "#1a5c3a" }} />
                  </div>
                )}
                <div className={`flex flex-col gap-2 max-w-[85%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
                  <div
                    className="px-4 py-3 rounded-2xl text-sm leading-relaxed"
                    style={msg.role === "user"
                      ? { background: "#1a5c3a", color: "#fff", borderBottomRightRadius: "6px" }
                      : { background: "#f5f2ec", color: "#1c2b1e", borderBottomLeftRadius: "6px" }
                    }
                  >
                    {msg.text}
                  </div>

                  {/* Watt action buttons */}
                  {msg.role === "watt" && msg.actions && !msg.actionTaken && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.actions.map((act) => (
                        <button
                          key={act.action}
                          onClick={() => handleAction(msg, act.action)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
                          style={{ background: "#fff", color: "#1a5c3a", border: "1px solid rgba(26,92,58,0.25)" }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(26,92,58,0.06)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "#fff"; }}
                        >
                          <i className={`${act.icon} text-[10px]`} />
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.actionTaken && msg.role === "watt" && (
                    <span className="text-[10px] font-bold flex items-center gap-1" style={{ color: "#22c55e" }}>
                      <i className="ri-check-line" />
                      {msg.actionTaken === "ask_watt" ? "Opening Watt..." :
                       msg.actionTaken === "project" ? "Going to projects..." :
                       "Filed"}
                    </span>
                  )}
                </div>
              </div>
            ))}

            {/* Watt typing indicator */}
            {isWattTyping && (
              <div className="flex gap-3">
                <div className="w-7 h-7 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(26,92,58,0.1)" }}>
                  <i className="ri-robot-line text-xs" style={{ color: "#1a5c3a" }} />
                </div>
                <div className="px-4 py-3 rounded-2xl" style={{ background: "#f5f2ec", borderBottomLeftRadius: "6px" }}>
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          background: "#a0b0a4",
                          animation: `wattDot 1.2s ease-in-out ${i * 0.2}s infinite`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="px-4 pb-4 pt-2 flex-shrink-0 border-t" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-end gap-2">
              <div className="flex-1 relative">
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="What's on your mind? Tasks, ideas, questions, anything..."
                  rows={2}
                  maxLength={500}
                  className="w-full px-4 py-3 rounded-2xl text-sm focus:outline-none resize-none"
                  style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#1c2b1e", lineHeight: "1.5" }}
                />
              </div>
              <div className="flex flex-col gap-1.5 flex-shrink-0">
                <button
                  onClick={handleVoice}
                  className="w-9 h-9 flex items-center justify-center rounded-xl cursor-pointer transition-all"
                  style={{ background: "#f5f2ec", color: "#9a9a8a", border: "1px solid #e8e3da" }}
                  title="Voice input"
                >
                  <i className="ri-mic-line text-sm" />
                </button>
                <button
                  onClick={handleSend}
                  disabled={!text.trim()}
                  className="w-9 h-9 flex items-center justify-center rounded-xl cursor-pointer transition-all disabled:opacity-40"
                  style={{ background: "#1a5c3a", color: "#fff" }}
                  title="Send (Enter)"
                >
                  <i className="ri-send-plane-fill text-sm" />
                </button>
              </div>
            </div>
            <p className="text-[10px] mt-1.5 text-center" style={{ color: "#c0c8be" }}>
              Enter to send · Shift+Enter for new line · Esc to close
            </p>
          </div>
        </div>
      </FadeIn>

      <style>{`
        @keyframes wattDot {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-4px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
