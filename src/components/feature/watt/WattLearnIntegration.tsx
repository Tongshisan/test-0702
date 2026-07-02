/**
 * WattLearnIntegration — Inline "Ask Watt" buttons for learn pages.
 * Renders a floating strip at the bottom of any learn section with
 * context-aware actions: Explain with my build, Quiz me, Generate cheat sheet.
 */
import { useState } from "react";
import { useWatt } from "@/contexts/WattContext";
import { getActiveSystem } from "@/lib/systemData";

interface Props {
  sectionTitle: string;
  sectionContent?: string;
  page: string;
  compact?: boolean;
}

export default function WattLearnIntegration({ sectionTitle, sectionContent, page, compact = false }: Props) {
  const { openWatt } = useWatt();
  const [expanded, setExpanded] = useState(false);
  const activeSystem = getActiveSystem();

  const systemContext = activeSystem
    ? `My build: ${activeSystem.name}, ${activeSystem.voltage}V ${activeSystem.type}`
    : "";

  const actions = [
    {
      icon: "ri-robot-line",
      label: "Explain with my build",
      question: `Explain "${sectionTitle}" using my actual build as an example. ${systemContext}`,
      color: "var(--color-learn)",
    },
    {
      icon: "ri-question-line",
      label: "Quiz me on this",
      question: `Quiz me on "${sectionTitle}". Ask me 3 questions to test my understanding, then give me feedback.`,
      color: "#f97316",
    },
    {
      icon: "ri-file-list-3-line",
      label: "Cheat sheet",
      question: `Generate a quick cheat sheet for "${sectionTitle}" — key formulas, rules of thumb, and things to remember. ${systemContext}`,
      color: "#0891b2",
    },
  ];

  if (compact) {
    return (
      <div className="flex flex-wrap gap-1.5 mt-3">
        {actions.map((a) => (
          <button
            key={a.label}
            onClick={() => openWatt({ page, question: a.question })}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{
              background: `${a.color}10`,
              color: a.color,
              border: `1px solid ${a.color}20`,
            }}
          >
            <i className={`${a.icon} text-[9px]`} />
            {a.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      className="rounded-xl border overflow-hidden mt-4"
      style={{ background: "rgba(45,106,79,0.03)", borderColor: "rgba(45,106,79,0.15)" }}
    >
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2.5 px-4 py-3 cursor-pointer text-left"
      >
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "rgba(45,106,79,0.1)" }}
        >
          <i className="ri-robot-line text-xs" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1">
          <p className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>Ask Watt about this section</p>
          <p className="text-[10px]" style={{ color: "#6b7c6e" }}>Explain with your build · Quiz me · Cheat sheet</p>
        </div>
        <i
          className={`ri-arrow-down-s-line text-sm transition-transform ${expanded ? "rotate-180" : ""}`}
          style={{ color: "#a0b0a4" }}
        />
      </button>

      {expanded && (
        <div className="px-4 pb-4 flex flex-col gap-2 border-t" style={{ borderColor: "rgba(45,106,79,0.1)" }}>
          {actions.map((a) => (
            <button
              key={a.label}
              onClick={() => {
                setExpanded(false);
                openWatt({ page, question: a.question });
              }}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-all"
              style={{ background: "#fff", border: "1px solid #e0dbd0" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${a.color}40`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; }}
            >
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: `${a.color}10` }}
              >
                <i className={`${a.icon} text-xs`} style={{ color: a.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>{a.label}</p>
                <p className="text-[10px] truncate" style={{ color: "#6b7c6e" }}>
                  {a.label === "Explain with my build" && `"${sectionTitle}" using your ${activeSystem?.name ?? "build"}`}
                  {a.label === "Quiz me on this" && `3 questions on "${sectionTitle}"`}
                  {a.label === "Cheat sheet" && `Key formulas and rules for "${sectionTitle}"`}
                </p>
              </div>
              <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "#a0b0a4" }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
