/**
 * RigMotto — Personal I.D. / Custom tagline for each rig
 *
 * Like Nike's "Personal I.D." — lets users add a motto, mantra,
 * or sticker text to their rig. Displayed on shareable cards,
 * profile, and rig identity bar.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { useToast } from "@/contexts/ToastContext";

interface RigMottoProps {
  motto: string | null;
  rigId: string;
  onSave: (motto: string) => void;
  compact?: boolean;
}

const SUGGESTIONS = [
  "Not all who wander are lost",
  "Powered by sunshine",
  "Off-grid since day one",
  "Home is where you park it",
  "Chasing horizons, not outlets",
  "Solar powered, soul recharged",
  "Built not bought",
  "Every sunset is a reset",
  "Less house, more home",
  "Wired for freedom",
];

export default function RigMotto({ motto, rigId, onSave, compact = false }: RigMottoProps) {
  const { showToast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(motto ?? "");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(motto ?? "");
  }, [motto]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const handleSave = useCallback(() => {
    const trimmed = draft.trim();
    if (trimmed.length > 60) {
      showToast("Motto must be 60 characters or less", "error");
      return;
    }
    onSave(trimmed);
    setIsEditing(false);
    setShowSuggestions(false);
    if (trimmed) {
      showToast("Rig motto saved", "success");
    }
  }, [draft, onSave, showToast]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSave();
    if (e.key === "Escape") {
      setIsEditing(false);
      setDraft(motto ?? "");
      setShowSuggestions(false);
    }
  }, [handleSave, motto]);

  const handleSuggestion = useCallback((s: string) => {
    setDraft(s);
    setShowSuggestions(false);
    inputRef.current?.focus();
  }, []);

  if (compact) {
    if (!motto) return null;
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "var(--color-learn)08" }}>
        <i className="ri-double-quotes-l text-[10px]" style={{ color: "var(--color-learn)" }} />
        <span className="text-[11px] italic" style={{ color: "var(--color-ink-muted)" }}>{motto}</span>
      </div>
    );
  }

  if (isEditing) {
    return (
      <div className="relative">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <i className="ri-double-quotes-l absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--color-ink-faint)" }} />
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Add a motto..."
              maxLength={60}
              className="w-full pl-8 pr-10 py-2 rounded-lg text-sm border outline-none focus:ring-2"
              style={{
                background: "var(--color-bg)",
                borderColor: "var(--color-surface-border)",
                color: "var(--color-ink)",
              }}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {draft.length}/60
            </span>
          </div>
          <button
            onClick={handleSave}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "var(--color-learn)", color: "white" }}
          >
            <i className="ri-check-line text-sm" />
          </button>
          <button
            onClick={() => {
              setIsEditing(false);
              setDraft(motto ?? "");
              setShowSuggestions(false);
            }}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
          >
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
          </button>
        </div>

        {/* Suggestions */}
        {showSuggestions && (
          <div
            className="absolute top-full left-0 right-0 mt-1 p-2 rounded-lg z-20 grid grid-cols-1 gap-1"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
          >
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => handleSuggestion(s)}
                className="text-left px-3 py-1.5 rounded-md text-xs cursor-pointer transition-colors hover:opacity-80"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {!showSuggestions && (
          <button
            onClick={() => setShowSuggestions(true)}
            className="mt-1 text-[10px] cursor-pointer"
            style={{ color: "var(--color-learn)" }}
          >
            <i className="ri-lightbulb-line mr-1" />
            Need inspiration?
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="group flex items-center gap-2 cursor-pointer"
      onClick={() => setIsEditing(true)}
    >
      {motto ? (
        <>
          <i className="ri-double-quotes-l text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-sm italic" style={{ color: "var(--color-ink-muted)" }}>{motto}</span>
          <i className="ri-pencil-line text-[10px] opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--color-ink-faint)" }} />
        </>
      ) : (
        <span className="text-xs flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-add-line" />
          Add a rig motto
        </span>
      )}
    </div>
  );
}