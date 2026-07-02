import { useState, useEffect, useRef, useCallback } from "react";
import { useWatt } from "@/contexts/WattContext";

export default function TextSelectionWatt() {
  const { openWatt } = useWatt();
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [selectedText, setSelectedText] = useState("");
  const buttonRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    setVisible(false);
    setSelectedText("");
  }, []);

  useEffect(() => {
    const handleMouseUp = (e: MouseEvent) => {
      // Don't show inside the Watt panel itself
      const target = e.target as HTMLElement;
      if (target.closest("[data-watt-panel]")) return;

      setTimeout(() => {
        const selection = window.getSelection();
        const text = selection?.toString().trim() ?? "";

        if (text.length < 10) {
          hide();
          return;
        }

        const range = selection?.getRangeAt(0);
        if (!range) return;

        const rect = range.getBoundingClientRect();
        setPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + window.scrollY - 48,
        });
        setSelectedText(text);
        setVisible(true);

        // Auto-hide after 4 seconds
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = setTimeout(hide, 4000);
      }, 10);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
        hide();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };

    document.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [hide]);

  const handleAskWatt = () => {
    const question = selectedText.length > 80
      ? `What does this mean: "${selectedText.slice(0, 80)}..."`
      : `What does "${selectedText}" mean?`;
    hide();
    window.getSelection()?.removeAllRanges();
    openWatt({ question });
  };

  if (!visible || !selectedText) return null;

  return (
    <div
      ref={buttonRef}
      className="fixed z-[450] pointer-events-auto"
      style={{
        left: position.x,
        top: position.y,
        transform: "translateX(-50%)",
        animation: "fadeInUp 0.15s ease-out",
      }}
    >
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateX(-50%) translateY(6px); }
          to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
      `}</style>
      <button
        onClick={handleAskWatt}
        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
        style={{
          background: "linear-gradient(135deg, #1c2b1e 0%, #0f1a10 100%)",
          border: "1px solid rgba(34,197,94,0.3)",
          color: "#fff",
          boxShadow: "0 4px 20px color-mix(in srgb, #000 50%, transparent), 0 0 0 1px rgba(34,197,94,0.1)",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = "rgba(34,197,94,0.6)";
          (e.currentTarget as HTMLElement).style.boxShadow = "0 6px 24px color-mix(in srgb, #000 60%, transparent), 0 0 0 1px rgba(34,197,94,0.2)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = "rgba(34,197,94,0.3)";
          (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 20px color-mix(in srgb, #000 50%, transparent), 0 0 0 1px rgba(34,197,94,0.1)";
        }}
      >
        <div className="w-4 h-4 flex items-center justify-center rounded-md" style={{ background: "rgba(34,197,94,0.2)" }}>
          <i className="ri-robot-line text-[9px]" style={{ color: "#22c55e" }} />
        </div>
        Ask Watt
        <span className="text-[9px] px-1.5 py-0.5 rounded-md font-mono" style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}>
          {selectedText.slice(0, 20)}{selectedText.length > 20 ? "..." : ""}
        </span>
      </button>
    </div>
  );
}
