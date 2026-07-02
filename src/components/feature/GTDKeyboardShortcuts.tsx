/**
 * GTDKeyboardShortcuts — press ? to see all GTD keyboard shortcuts.
 * Shown as a floating overlay.
 */
import { useState, useEffect } from "react";
import FadeIn from "@/components/base/FadeIn";

const SHORTCUTS = [
  { key: "C", label: "Open Capture Inbox", category: "Capture" },
  { key: "I", label: "Switch to Inbox view", category: "Capture" },
  { key: "R", label: "Start Weekly Review", category: "Review" },
  { key: "F", label: "Enter Focus Mode", category: "Focus" },
  { key: "?", label: "Show this shortcuts panel", category: "Help" },
  { key: "⌘↵", label: "Save capture (in capture box)", category: "Capture" },
  { key: "Esc", label: "Close any GTD modal", category: "Navigation" },
  { key: "Space", label: "Start/pause focus timer", category: "Focus" },
];

const CATEGORIES = [...new Set(SHORTCUTS.map((s) => s.category))];

interface GTDKeyboardShortcutsProps {
  open: boolean;
  onClose: () => void;
}

export default function GTDKeyboardShortcuts({ open, onClose }: GTDKeyboardShortcutsProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[530] flex items-center justify-center"
      style={{ background: "rgba(10,25,15,0.5)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <FadeIn delay={0} duration={200}>
        <div
          className="w-full max-w-sm mx-4 rounded-3xl overflow-hidden"
          style={{ background: "#fff", border: "1px solid #e0dbd0" }}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
                <i className="ri-keyboard-line text-sm" style={{ color: "var(--color-learn)" }} />
              </div>
              <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>GTD Shortcuts</p>
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          <div className="p-5 flex flex-col gap-4">
            {CATEGORIES.map((cat) => (
              <div key={cat}>
                <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "#9a9a8a" }}>{cat}</p>
                <div className="flex flex-col gap-1.5">
                  {SHORTCUTS.filter((s) => s.category === cat).map((s) => (
                    <div key={s.key} className="flex items-center justify-between gap-3">
                      <p className="text-xs" style={{ color: "#6b7c6e" }}>{s.label}</p>
                      <kbd
                        className="flex-shrink-0 px-2 py-1 rounded-lg text-[10px] font-black"
                        style={{ background: "#f0ece4", color: "#1c2b1e", border: "1px solid #d8d3c8", boxShadow: "0 2px 0 #c8c3b8" }}
                      >
                        {s.key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <p className="text-[10px] text-center" style={{ color: "#c0c8be" }}>
              Shortcuts work anywhere on the page (except when typing in a text field)
            </p>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}
