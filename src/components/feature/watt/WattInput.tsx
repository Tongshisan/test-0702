import { useState, useRef, useEffect, useCallback } from "react";
import { type PageContextData } from "./types";

interface Props {
  onSend: (text: string, imageUrl?: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  loading: boolean;
  pageContext: PageContextData | null;
  isOffline?: boolean;
  disabled?: boolean;
  isDarkBackground?: boolean;
  rigName?: string;
  /** When true and conversation is empty, show centered typewriter input */
  isConversationEmpty?: boolean;
  /** Cycling suggestions for the typewriter when conversation is empty */
  typewriterSuggestions?: string[];
  /** When true, render the input in a large, centered layout (empty state mode) */
  centeredMode?: boolean;
}

// ── Typewriter hook — same speed as home page (master reference) ─────────
function useTypewriter(texts: string[], speed = 60, pause = 2200) {
  const [display, setDisplay] = useState("");
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"typing" | "deleting" | "waiting">("typing");

  useEffect(() => {
    if (texts.length === 0) return;
    const full = texts[idx % texts.length] ?? "";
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

export default function WattInput({
  onSend,
  onStop,
  isStreaming,
  loading,
  pageContext,
  isOffline,
  disabled,
  isDarkBackground,
  rigName,
  isConversationEmpty,
  typewriterSuggestions,
  centeredMode,
}: Props) {
  const [text, setText] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Typewriter cycling — same speed as home page (60ms, 2200ms pause)
  const typewriterText = useTypewriter(typewriterSuggestions ?? [], 60, 2200);

  // Listen for watt:prefill events
  useEffect(() => {
    const handlePrefill = (e: Event) => {
      const detail = (e as CustomEvent<{ text: string }>).detail;
      if (!detail?.text) return;
      setText(detail.text);
      setIsFocused(true);
      setTimeout(() => {
        textareaRef.current?.focus();
        const ta = textareaRef.current;
        if (ta) {
          ta.style.height = "auto";
          ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
        }
      }, 100);
    };
    window.addEventListener("watt:prefill", handlePrefill);
    return () => window.removeEventListener("watt:prefill", handlePrefill);
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, [text]);

  // Paste image
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => setImagePreview(ev.target?.result as string);
            reader.readAsDataURL(file);
          }
        }
      }
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, []);

  const handleSend = useCallback(() => {
    if (!text.trim() && !imagePreview) return;
    onSend(text.trim(), imagePreview ?? undefined);
    setText("");
    setImagePreview(null);
  }, [text, imagePreview, onSend]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => setImagePreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  }, []);

  const showTypewriter = isConversationEmpty && (typewriterSuggestions?.length ?? 0) > 0;
  const showOverlay = showTypewriter && !isFocused && !text;

  // ── Focus helper ─────────────────────────────────────────────────────
  const focusInput = () => {
    textareaRef.current?.focus();
  };

  // ── Centered Mode (Claude-style empty state) ──────────────────────────
  if (centeredMode && isConversationEmpty) {
    return (
      <div
        className="w-full max-w-2xl mx-auto"
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        {/* Drag overlay */}
        {isDragging && (
          <div className="mb-3 flex items-center justify-center py-4 rounded-2xl border-2 border-dashed" style={{ borderColor: "rgba(34,197,94,0.3)", background: "rgba(34,197,94,0.04)" }}>
            <p className="text-xs font-semibold" style={{ color: "rgba(34,197,94,0.6)" }}>
              <i className="ri-image-add-line mr-1.5" />
              Drop image here
            </p>
          </div>
        )}

        {/* Centered input box — always light-themed since the Watt modal is light */}
        <div
          className="relative rounded-2xl border transition-all cursor-text"
          onClick={focusInput}
          style={{
            background: isDragging ? "rgba(34,197,94,0.08)" : "#fafafa",
            border: `1px solid ${isDragging ? "rgba(34,197,94,0.35)" : "#e5e5e5"}`,
            boxShadow: "0 8px 32px rgba(0,0,0,0.04)",
          }}
        >
          {/* Real textarea */}
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder=""
            className="w-full px-5 py-4 pr-14 rounded-2xl text-base resize-none focus:outline-none bg-transparent relative z-10"
            style={{
              color: disabled ? "#9ca3af" : "#1f2937",
              minHeight: 56,
              maxHeight: 160,
              lineHeight: "1.5",
            }}
            disabled={isStreaming || disabled}
          />

          {/* Typewriter overlay — shows when NOT focused and NO text */}
          {showOverlay && (
            <div
              className="absolute inset-0 flex items-center px-5 cursor-text"
              onClick={focusInput}
              style={{ zIndex: 5 }}
            >
              <span className="text-base" style={{ color: "#6b7280" }}>
                {typewriterText}
                <span
                  className="inline-block w-0.5 h-5 ml-0.5 align-middle"
                  style={{
                    background: "#6b7280",
                    animation: "pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite",
                  }}
                />
              </span>
            </div>
          )}

          {/* Static placeholder overlay — when no suggestions but still empty */}
          {!showOverlay && !isFocused && !text && !typewriterSuggestions?.length && (
            <div
              className="absolute inset-0 flex items-center px-5 cursor-text"
              onClick={focusInput}
              style={{ zIndex: 5 }}
            >
              <span className="text-base" style={{ color: "#6b7280" }}>
                {rigName ? `Ask about ${rigName}...` : "How can I help you today?"}
              </span>
            </div>
          )}

          {/* Send button inside the input */}
          <div className="absolute right-3 bottom-3 z-10">
            {isStreaming ? (
              <button
                onClick={onStop}
                className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all"
                style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.2)" }}
                aria-label="Stop response"
              >
                <i className="ri-stop-fill text-sm" style={{ color: "var(--color-danger)" }} />
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={(!text.trim() && !imagePreview) || loading || isOffline || disabled}
                className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all disabled:opacity-25"
                style={{ background: disabled ? "rgba(255,255,255,0.06)" : isOffline ? "rgba(255,255,255,0.06)" : "var(--color-build)", color: "#fff" }}
                aria-label="Send message"
              >
                <i className={`${disabled ? "ri-lock-line" : isOffline ? "ri-time-line" : "ri-arrow-up-line"} text-sm`} />
              </button>
            )}
          </div>
        </div>

        {/* Image preview */}
        {imagePreview && (
          <div className="mt-3 relative inline-block">
            <img src={imagePreview} alt="Attached" className="h-16 w-auto rounded-xl object-cover" style={{ border: "1px solid rgba(255,255,255,0.08)" }} />
            <button
              onClick={() => setImagePreview(null)}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer"
              style={{ background: "var(--color-danger)", color: "#fff" }}
            >
              <i className="ri-close-line text-[9px]" />
            </button>
          </div>
        )}

        {/* Bottom hint bar */}
        <div className="flex items-center justify-between mt-3 px-1">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all"
            style={{ color: disabled ? "#d1d5db" : "#6b7280" }}
            title="Attach image"
            aria-label="Attach image"
            disabled={isOffline || disabled}
          >
            <i className="ri-image-add-line text-sm" />
          </button>
          <p className="text-[9px]" style={{ color: "#9ca3af" }}>
            <kbd className="px-1 py-0.5 rounded text-[8px] font-mono" style={{ background: "#e5e7eb", color: "#6b7280" }}>↵</kbd> send
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (ev) => setImagePreview(ev.target?.result as string);
              reader.readAsDataURL(file);
            }
            e.target.value = "";
          }}
        />
      </div>
    );
  }

  // ── Standard Mode (bottom bar, messages present) ────────────────────
  return (
    <div
      className="flex-shrink-0 px-4 py-3"
      style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {/* Offline warning */}
      {isOffline && (
        <div className="mb-2 rounded-xl px-3 py-2 flex items-center gap-2" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.12)" }}>
          <i className="ri-wifi-off-line text-[10px]" style={{ color: "var(--color-danger)" }} />
          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.4)" }}>
            You&apos;re offline. Questions will queue and send when you&apos;re back online.
          </p>
        </div>
      )}

      {/* Image preview */}
      {imagePreview && (
        <div className="mb-2 relative inline-block">
          <img src={imagePreview} alt="Attached" className="h-16 w-auto rounded-lg object-cover" style={{ border: "1px solid rgba(255,255,255,0.08)" }} />
          <button
            onClick={() => setImagePreview(null)}
            className="absolute -top-1.5 -right-1.5 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer"
            style={{ background: "var(--color-danger)", color: "#fff" }}
          >
            <i className="ri-close-line text-[9px]" />
          </button>
        </div>
      )}

      {/* Drag overlay */}
      {isDragging && (
        <div className="mb-2 flex items-center justify-center py-4 rounded-xl" style={{ border: "2px dashed rgba(34,197,94,0.3)", background: "rgba(34,197,94,0.04)" }}>
          <p className="text-xs font-semibold" style={{ color: "rgba(34,197,94,0.6)" }}>
            <i className="ri-image-add-line mr-1.5" />
            Drop image here
          </p>
        </div>
      )}

      <div className="flex items-end gap-2 relative">
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              disabled ? "Upgrade to unlock Watt..." :
              isOffline ? "You&apos;re offline — type to queue..." :
              rigName ? `Ask about ${rigName}...` :
              pageContext ? `Ask about ${pageContext.page.replace("/", "")}...` :
              "Ask me anything..."
            }
            className="w-full px-4 py-3 pr-10 rounded-xl text-sm resize-none focus:outline-none"
            style={{
              background: isDragging ? "rgba(34,197,94,0.08)" : isDarkBackground ? "rgba(255,255,255,0.06)" : "#fafafa",
              border: `1px solid ${isDragging ? "rgba(34,197,94,0.35)" : isDarkBackground ? "rgba(255,255,255,0.1)" : "#e5e5e5"}`,
              color: disabled ? (isDarkBackground ? "rgba(255,255,255,0.25)" : "#9ca3af") : (isDarkBackground ? "rgba(255,255,255,0.85)" : "#1f2937"),
              minHeight: 44,
              maxHeight: 120,
              lineHeight: "1.5",
            }}
            disabled={isStreaming || disabled}
          />
        </div>

        {/* Send / Stop */}
        {isStreaming ? (
          <button
            onClick={onStop}
            className="w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer transition-all"
            style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.2)" }}
            aria-label="Stop response"
          >
            <i className="ri-stop-fill text-sm" style={{ color: "var(--color-danger)" }} />
          </button>
        ) : (
          <button
            onClick={handleSend}
            disabled={(!text.trim() && !imagePreview) || loading || isOffline || disabled}
            className="w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer transition-all disabled:opacity-25"
            style={{ background: disabled ? "rgba(255,255,255,0.06)" : isOffline ? "rgba(255,255,255,0.06)" : "var(--color-build)", color: "#fff" }}
            aria-label="Send message"
          >
            <i className={`${disabled ? "ri-lock-line" : isOffline ? "ri-time-line" : "ri-arrow-up-line"} text-sm`} />
          </button>
        )}
      </div>

      {/* Bottom toolbar */}
      <div className="flex items-center justify-between mt-2 px-1">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-11 h-11 flex items-center justify-center rounded-lg cursor-pointer transition-all"
          style={{ color: disabled ? (isDarkBackground ? "rgba(255,255,255,0.1)" : "#d1d5db") : (isDarkBackground ? "rgba(255,255,255,0.2)" : "#6b7280") }}
          title="Attach image"
          aria-label="Attach image"
          disabled={isOffline || disabled}
        >
          <i className="ri-image-add-line text-sm" />
        </button>
        <p className="text-[9px]" style={{ color: isDarkBackground ? "rgba(255,255,255,0.12)" : "#9ca3af" }}>
          <kbd className="px-1 py-0.5 rounded text-[8px] font-mono" style={{ background: isDarkBackground ? "rgba(255,255,255,0.05)" : "#e5e7eb", color: isDarkBackground ? "inherit" : "#6b7280" }}>↵</kbd> send
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => setImagePreview(ev.target?.result as string);
            reader.readAsDataURL(file);
          }
          e.target.value = "";
        }}
      />
    </div>
  );
}