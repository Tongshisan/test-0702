import { useState, useEffect } from "react";

interface ProgressiveDisclosureProps {
  children: React.ReactNode;
  defaultVisible?: number;
  showMoreLabel?: string;
  showLessLabel?: string;
  storageKey?: string;
}

/**
 * ProgressiveDisclosure — hides advanced content behind a "Show more" toggle.
 * Remembers user's preference per page via localStorage.
 */
export default function ProgressiveDisclosure({
  children,
  defaultVisible = 3,
  showMoreLabel = "Show advanced features",
  showLessLabel = "Hide advanced features",
  storageKey,
}: ProgressiveDisclosureProps) {
  const [expanded, setExpanded] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (storageKey) {
      try {
        const saved = localStorage.getItem(`pd_${storageKey}`);
        if (saved === "expanded") setExpanded(true);
      } catch { /* ignore */ }
    }
  }, [storageKey]);

  const handleToggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (storageKey) {
      try {
        localStorage.setItem(`pd_${storageKey}`, next ? "expanded" : "collapsed");
      } catch { /* ignore */ }
    }
  };

  const childrenArray = Array.isArray(children) ? children : [children];
  const visibleChildren = expanded ? childrenArray : childrenArray.slice(0, defaultVisible);
  const hasMore = childrenArray.length > defaultVisible;

  if (!mounted) {
    // SSR-safe: show default visible on first render
    return (
      <div className="flex flex-col gap-4">
        {childrenArray.slice(0, defaultVisible)}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {visibleChildren}
      {hasMore && (
        <button
          onClick={handleToggle}
          className="flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold cursor-pointer transition-all border"
          style={{
            background: expanded ? "#f8f6f1" : "#fff",
            borderColor: "#e0dbd0",
            color: "#6b7c6e",
          }}
        >
          <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} />
          {expanded ? showLessLabel : showMoreLabel}
          <span
            className="text-[10px] px-1.5 py-0.5 rounded-full"
            style={{ background: "#f0ece4", color: "#a0b0a4" }}
          >
            {childrenArray.length - defaultVisible} more
          </span>
        </button>
      )}
    </div>
  );
}

/** FirstTimeTooltip — shows a contextual tooltip on first visit, then dismisses forever */
export function FirstTimeTooltip({
  id,
  children,
  tip,
  position = "bottom",
}: {
  id: string;
  children: React.ReactNode;
  tip: string;
  position?: "top" | "bottom" | "left" | "right";
}) {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const seen = localStorage.getItem(`ftt_${id}`);
      if (!seen) {
        const timer = setTimeout(() => setShow(true), 800);
        return () => clearTimeout(timer);
      } else {
        setDismissed(true);
      }
    } catch { setDismissed(true); }
  }, [id]);

  const handleDismiss = () => {
    setShow(false);
    setDismissed(true);
    try { localStorage.setItem(`ftt_${id}`, "1"); } catch { /* ignore */ }
  };

  if (dismissed) return <>{children}</>;

  const positionClasses = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  return (
    <div className="relative inline-block">
      {children}
      {show && (
        <div
          className={`absolute z-50 w-56 p-3 rounded-xl ${positionClasses[position]}`}
          style={{
            background: "#fff",
            border: "1px solid #e0dbd0",
            boxShadow: "0 4px 16px rgba(28,43,30,0.10)",
            animation: "tooltipFadeIn 0.2s ease",
          }}
        >
          <style>{`@keyframes tooltipFadeIn { from { opacity:0; transform:translateY(3px); } to { opacity:1; transform:translateY(0); } }`}</style>
          <div className="flex items-start gap-2">
            <i className="ri-lightbulb-flash-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#e8a020" }} />
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink)" }}>{tip}</p>
          </div>
          <button
            onClick={handleDismiss}
            className="mt-2 text-[10px] font-bold cursor-pointer transition-colors"
            style={{ color: "#a0b0a4" }}
          >
            Got it
          </button>
        </div>
      )}
    </div>
  );
}