/**
 * KeyboardShortcutsModal
 *
 * Global keyboard shortcut handler + modal for role dashboards.
 * Shortcuts:
 *   G then A → /admin
 *   G then M → /moderation
 *   G then Q → /review (Quality Hub)
 *   G then T → /testing
 *   ? → open this modal
 *   Escape → close modal
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { usePalette } from "@/hooks/usePalette";

interface ShortcutGroup {
  label: string;
  shortcuts: { keys: string[]; description: string }[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    label: "Navigation",
    shortcuts: [
      { keys: ["G", "A"], description: "Go to Admin Panel" },
      { keys: ["G", "M"], description: "Go to Advocate Hub" },
      { keys: ["G", "F"], description: "Go to Fact Check Hub" },
      { keys: ["G", "S"], description: "Go to Specs Hub" },
      { keys: ["G", "T"], description: "Go to Testing Hub" },
    ],
  },
  {
    label: "General",
    shortcuts: [
      { keys: ["?"], description: "Show keyboard shortcuts" },
      { keys: ["Esc"], description: "Close modal / cancel" },
    ],
  },
];

interface KeyboardShortcutsModalProps {
  /** Which workspaces this user has access to */
  hasAdmin?: boolean;
  hasMod?: boolean;
  hasQA?: boolean;
  hasTester?: boolean;
  hasFactChecker?: boolean;
  hasSpecReviewer?: boolean;
}

export default function KeyboardShortcutsModal({
  hasAdmin = false,
  hasMod = false,
  hasQA = false,
  hasTester = false,
  hasFactChecker = false,
  hasSpecReviewer = false,
}: KeyboardShortcutsModalProps) {
  const navigate = useNavigate();
  const palette = usePalette();
  const [open, setOpen] = useState(false);
  const [gPressed, setGPressed] = useState(false);
  const [gTimer, setGTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Don't fire when typing in inputs
    const target = e.target as HTMLElement;
    if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;

    const key = e.key.toUpperCase();

    // ? → open shortcuts modal
    if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      setOpen((v) => !v);
      return;
    }

    // Escape → close modal
    if (e.key === "Escape") {
      setOpen(false);
      setGPressed(false);
      if (gTimer) clearTimeout(gTimer);
      return;
    }

    // G → start sequence
    if (key === "G" && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      setGPressed(true);
      if (gTimer) clearTimeout(gTimer);
      const timer = setTimeout(() => setGPressed(false), 1500);
      setGTimer(timer);
      return;
    }

    // G + [A/M/Q/T] sequences
    if (gPressed) {
      if (gTimer) clearTimeout(gTimer);
      setGPressed(false);

      if (key === "A" && hasAdmin) { e.preventDefault(); navigate("/admin"); }
      else if (key === "M" && hasMod) { e.preventDefault(); navigate("/moderation"); }
      else if (key === "F" && hasFactChecker) { e.preventDefault(); navigate("/fact-check"); }
      else if (key === "S" && hasSpecReviewer) { e.preventDefault(); navigate("/spec-review"); }
      else if (key === "T" && hasTester) { e.preventDefault(); navigate("/testing"); }
    }
  }, [gPressed, gTimer, navigate, hasAdmin, hasMod, hasQA, hasTester]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => { if (gTimer) clearTimeout(gTimer); };
  }, [gTimer]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-[10px] font-semibold transition-colors cursor-pointer"
        style={{ color: textFaint }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
        title="Keyboard shortcuts (?)"
      >
        <i className="ri-keyboard-line text-[10px]" />
        <span className="hidden lg:inline">Shortcuts</span>
        <kbd className="px-1 py-0.5 rounded text-[9px] font-mono" style={{ background: sidebarBg, border: `1px solid ${border}` }}>?</kbd>
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ backgroundColor: "color-mix(in srgb, #000 30%, transparent)" }}
      onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
    >
      <div className="w-full max-w-md rounded-2xl overflow-hidden shadow-xl" style={{ background: cardBg, border: `1px solid ${border}` }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${accent}15` }}>
              <i className="ri-keyboard-line text-sm" style={{ color: accent }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Keyboard Shortcuts</p>
              <p className="text-[10px]" style={{ color: textFaint }}>Press ? to toggle this panel</p>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
            style={{ color: textFaint }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {/* G-sequence hint */}
          {gPressed && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl animate-pulse" style={{ background: `${accent}10`, border: `1px solid ${accent}25` }}>
              <kbd className="px-2 py-1 rounded text-xs font-mono font-bold" style={{ background: cardBg, border: `1px solid ${border}`, color: accent }}>G</kbd>
              <span className="text-xs font-semibold" style={{ color: accent }}>pressed — now press A, M, Q, or T</span>
            </div>
          )}

          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>{group.label}</p>
              <div className="flex flex-col gap-2">
                {group.shortcuts.map((s) => {
                  // Check if this shortcut is available to this user
                  const isNavShortcut = s.keys.length === 2 && s.keys[0] === "G";
                  const dest = s.keys[1];
                  const available = !isNavShortcut || (
                    (dest === "A" && hasAdmin) ||
                    (dest === "M" && hasMod) ||
                    (dest === "F" && hasFactChecker) ||
                    (dest === "S" && hasSpecReviewer) ||
                    (dest === "T" && hasTester)
                  );

                  return (
                    <div
                      key={s.keys.join("+")}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl"
                      style={{
                        background: available ? sidebarBg : "#f8f8f8",
                        border: `1px solid ${border}`,
                        opacity: available ? 1 : 0.4,
                      }}
                    >
                      <span className="text-xs" style={{ color: available ? textMuted : textFaint }}>{s.description}</span>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {s.keys.map((k, i) => (
                          <>
                            {i > 0 && <span key={`sep-${i}`} className="text-[10px]" style={{ color: textFaint }}>then</span>}
                            <kbd
                              key={k}
                              className="px-2 py-1 rounded text-[10px] font-mono font-bold"
                              style={{ background: cardBg, border: `1px solid ${border}`, color: available ? text : textFaint }}
                            >
                              {k}
                            </kbd>
                          </>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <p className="text-[10px] text-center" style={{ color: textFaint }}>
            Shortcuts are disabled when typing in input fields
          </p>
        </div>
      </div>
    </div>
  );
}
