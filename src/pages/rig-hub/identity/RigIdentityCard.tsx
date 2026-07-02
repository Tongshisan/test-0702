/**
 * RigIdentityCard — Expandable summary card for the identity tab.
 *
 * Collapsed: icon + summary line + completion ring + "Edit".
 * Expanded: reveals children (edit form) with a smooth animation.
 */

import { useRef, useEffect, type ReactNode } from "react";
import { P } from "./constants";

interface Props {
  id: string;
  icon: string;
  iconColor?: string;
  title: string;
  summary: string;
  summaryColor?: string;
  emptyPrompt?: string;
  completion: number; // 0–100
  expanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  highlighted?: boolean;
  children: ReactNode;
}

export default function RigIdentityCard({
  id,
  icon,
  iconColor = P.a,
  title,
  summary,
  summaryColor,
  emptyPrompt,
  completion,
  expanded,
  onExpand,
  onCollapse,
  highlighted = false,
  children,
}: Props) {
  const contentRef = useRef<HTMLDivElement>(null);

  // Animate height on expand/collapse
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    if (expanded) {
      el.style.height = `${el.scrollHeight}px`;
      const timer = setTimeout(() => { el.style.height = "auto"; }, 350);
      return () => clearTimeout(timer);
    }
    el.style.height = `${el.scrollHeight}px`;
    requestAnimationFrame(() => {
      el.style.height = "0px";
    });
  }, [expanded]);

  const isEmpty = completion === 0;
  const displaySummary = isEmpty && emptyPrompt ? emptyPrompt : summary;
  const displaySummaryColor = isEmpty ? P.inkMuted : summaryColor;

  return (
    <div
      data-section={id}
      className={`rounded-2xl border overflow-hidden transition-all ${
        highlighted ? "highlight-ring" : ""
      } ${expanded ? "shadow-sm" : ""}`}
      style={{
        background: P.bg,
        borderColor: expanded ? `${iconColor}30` : P.border,
        boxShadow: expanded ? `0 1px 8px ${iconColor}08` : "none",
      }}
    >
      {/* ── Collapsed header (always visible, clickable to expand) ── */}
      <button
        onClick={expanded ? onCollapse : onExpand}
        className="w-full flex items-center gap-3 px-4 py-3.5 text-left cursor-pointer transition-colors hover:bg-black/[0.015]"
      >
        {/* Icon */}
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `${iconColor}12` }}
        >
          <i className={`${icon} text-base`} style={{ color: iconColor }} />
        </div>

        {/* Title + summary */}
        <div className="flex-1 min-w-0 text-left">
          <p className="text-sm font-extrabold" style={{ color: P.ink }}>{title}</p>
          <p
            className="text-[11px] truncate"
            style={{ color: displaySummaryColor ?? P.inkMuted }}
          >
            {displaySummary}
          </p>
        </div>

        {/* Completion ring */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="relative w-8 h-8">
            <svg width="32" height="32" className="-rotate-90">
              <circle
                cx="16" cy="16" r="12"
                fill="none"
                stroke={P.border}
                strokeWidth="3"
              />
              <circle
                cx="16" cy="16" r="12"
                fill="none"
                stroke={isEmpty ? P.border : iconColor}
                strokeWidth="3"
                strokeDasharray={2 * Math.PI * 12}
                strokeDashoffset={
                  2 * Math.PI * 12 - (Math.min(100, completion) / 100) * 2 * Math.PI * 12
                }
                strokeLinecap="round"
                style={{ transition: "stroke-dashoffset 0.5s ease" }}
              />
            </svg>
            {completion === 100 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <i className="ri-check-line text-[10px]" style={{ color: iconColor }} />
              </div>
            )}
          </div>

          {/* Edit / Done button */}
          <span
            className="text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer whitespace-nowrap transition-all"
            style={{
              background: expanded ? `${iconColor}12` : "transparent",
              borderColor: expanded ? `${iconColor}30` : P.border,
              color: expanded ? iconColor : P.inkFaint,
            }}
          >
            {expanded ? "Done" : "Edit"}
          </span>
        </div>
      </button>

      {/* ── Expanded content (animated height) ── */}
      <div
        ref={contentRef}
        className="overflow-hidden"
        style={{ height: 0, transition: "height 0.35s cubic-bezier(0.4,0,0.2,1)" }}
      >
        <div className="px-4 pb-4 pt-1 border-t" style={{ borderColor: `${P.border}60` }}>
          {children}
        </div>
      </div>
    </div>
  );
}