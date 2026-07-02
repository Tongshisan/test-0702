import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import LearnAIPanel from "@/components/feature/LearnAIPanel";
import { useRigContext as useBuildContext } from "@/hooks/useRigContext";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import ReportPageIssue from "@/components/feature/ReportPageIssue";
import ContentFreshness from "@/components/base/ContentFreshness";
import LearnSidebar, { type LearnSidebarSection } from "@/components/feature/LearnSidebar";
import RelatedTopics from "@/components/feature/RelatedTopics";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import GlossaryTerm from "@/components/feature/GlossaryTerm";
import RegionAwareLearnBanner from "@/components/feature/RegionAwareLearnBanner";
import LearnPathStrip from "@/components/feature/LearnPathStrip";
import LearnRequestModal from "@/components/feature/LearnRequestModal";
import { useUrlIntent } from "@/hooks/useUrlIntent";
import LearnContinueStrip, { saveLastSection } from "@/components/feature/LearnContinueStrip";
import SectionReadMark from "@/components/feature/SectionReadMark";
import { useLearnSectionProgress } from "@/hooks/useLearnSectionProgress";
import GuideCard from "@/pages/guides/components/GuideCard";
import {
  GUIDES, GUIDE_MAP, COMPLETED_KEY, saveCompleted,
} from "@/pages/guides/guidesData";
import type { Guide } from "@/pages/guides/guidesData";
import { safeParseJson } from "@/lib/safeStorage";

const GUIDE_SIDEBAR_SECTIONS: LearnSidebarSection[] = [
  { id: "all-guides", label: "All Guides", icon: "ri-grid-line" },
  { id: "crimping", label: "Crimping", icon: "ri-tools-line" },
  { id: "cable", label: "Cable Prep", icon: "ri-git-branch-line" },
  { id: "wiring", label: "Component Wiring", icon: "ri-plug-2-line" },
  { id: "solar", label: "Solar Install", icon: "ri-sun-line" },
  { id: "testing", label: "Testing", icon: "ri-shield-check-line" },
];

// ── Guide step detail renderer — wraps known glossary terms ──────────────────
const GUIDE_TERM_MAP: { pattern: RegExp; term: string }[] = [
  { pattern: /\bMPPT\b/g, term: "MPPT" },
  { pattern: /\bPWM\b/g, term: "PWM" },
  { pattern: /\bLiFePO4\b/g, term: "LiFePO4" },
  { pattern: /\bAGM\b/g, term: "AGM" },
  { pattern: /\bBMS\b/g, term: "BMS" },
  { pattern: /\bVoc\b/g, term: "Voc" },
  { pattern: /\bClass T\b/g, term: "Class T" },
  { pattern: /\bANL\b/g, term: "ANL" },
  { pattern: /\bampacity\b/gi, term: "Ampacity" },
  { pattern: /\bvoltage drop\b/gi, term: "Voltage Drop" },
  { pattern: /\bDoD\b/g, term: "DoD" },
  { pattern: /\bSoC\b/g, term: "SoC" },
  { pattern: /\bC-rate\b/g, term: "C-rate" },
  { pattern: /\bAWG\b/g, term: "AWG" },
];

function GuideText({ text }: { text: string }) {
  type Seg = { type: "text"; value: string } | { type: "term"; term: string; value: string };
  const segments: Seg[] = [{ type: "text", value: text }];
  for (const { pattern, term } of GUIDE_TERM_MAP) {
    const next: Seg[] = [];
    for (const seg of segments) {
      if (seg.type !== "text") { next.push(seg); continue; }
      const parts = seg.value.split(pattern);
      const matches = seg.value.match(pattern) ?? [];
      parts.forEach((part, i) => {
        if (part) next.push({ type: "text", value: part });
        if (matches[i]) next.push({ type: "term", term, value: matches[i] });
      });
    }
    segments.splice(0, segments.length, ...next);
  }
  return (
    <>
      {segments.map((seg, i) =>
        seg.type === "term"
          ? <GlossaryTerm key={i} term={seg.term}>{seg.value}</GlossaryTerm>
          : <span key={i}>{seg.value}</span>
      )}
    </>
  );
}

function GuideDetail({ guide, onClose, completed, onMarkDone, onOpenNext, buildCtxProp }: {
  guide: Guide; onClose: () => void; completed: boolean; onMarkDone: () => void; onOpenNext: (g: Guide) => void; buildCtxProp?: ReturnType<typeof useBuildContext> | null;
}) {
  const [expandedMistake, setExpandedMistake] = useState<number | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const difficultyMeta = {
    Beginner:     { icon: "ri-seedling-line",   color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", desc: "No prior experience needed" },
    Intermediate: { icon: "ri-bar-chart-line",  color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",   desc: "Some electrical knowledge helpful" },
    Advanced:     { icon: "ri-flashlight-line", color: "text-[var(--color-danger)]",     bg: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]",     border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",     desc: "Experienced members only" },
  }[guide.difficulty];

  const nextGuide = guide.nextGuideId ? GUIDE_MAP[guide.nextGuideId] : null;

  const SEVERITY_CONFIG_LIGHT = {
    danger:  { bg: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",    badge: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",         label: "Safety Risk" },
    warning: { bg: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", badge: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", label: "Common Error" },
    info:    { bg: "bg-[#faf8f4]", border: "border-[#e0dbd0]", badge: "bg-[#f0ece4] text-[#5a6b5c] border-[#e0dbd0]", label: "Best Practice" },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto backdrop-blur-sm pt-8 pb-16 px-4" style={{ background: "rgba(28,43,30,0.5)" }}>
      <div className="w-full max-w-3xl rounded-2xl overflow-hidden border" style={{ background: "#fff", borderColor: "#e0dbd0" }}>

        {/* Header */}
        <div className={`${guide.bg} border-b ${guide.border} px-6 py-5`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className={`w-12 h-12 flex items-center justify-center ${guide.bg} rounded-xl border ${guide.border} flex-shrink-0`}>
                <i className={`${guide.icon} ${guide.color} text-xl`} />
              </div>
              <div>
                <h2 className="text-xl font-black mb-1" style={{ color: "var(--color-ink)" }}>{guide.title}</h2>
                <p className="text-sm leading-relaxed" style={{ color: "#5a6b5c" }}>{guide.subtitle}</p>
              </div>
            </div>
            <button onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0 transition-colors hover:bg-[#f0ece4]" style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>
              <i className="ri-close-line" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className={`flex items-center gap-2.5 ${difficultyMeta.bg} border ${difficultyMeta.border} rounded-xl px-3 py-2.5`}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f0ece4" }}>
                <i className={`${difficultyMeta.icon} ${difficultyMeta.color} text-sm`} />
              </div>
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#a0a89e" }}>Difficulty</p>
                <p className={`text-xs font-bold ${difficultyMeta.color} leading-tight`}>{guide.difficulty}</p>
                <p className="text-[9px] leading-tight hidden sm:block" style={{ color: "#7a8a7c" }}>{difficultyMeta.desc}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f0ece4" }}>
                <i className="ri-time-line text-sm" style={{ color: "#7a8a7c" }} />
              </div>
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#a0a89e" }}>Est. Time</p>
                <p className="text-xs font-bold leading-tight" style={{ color: "var(--color-ink)" }}>{guide.time}</p>
                <p className="text-[9px] leading-tight hidden sm:block" style={{ color: "#7a8a7c" }}>Approximate duration</p>
              </div>
            </div>
            <div className={`flex items-center gap-2.5 ${guide.bg} border ${guide.border} rounded-xl px-3 py-2.5`}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f0ece4" }}>
                <i className={`ri-list-check-2 ${guide.color} text-sm`} />
              </div>
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#a0a89e" }}>Steps</p>
                <p className={`text-xs font-bold ${guide.color} leading-tight`}>{guide.steps.length} steps</p>
                <p className="text-[9px] leading-tight hidden sm:block" style={{ color: "#7a8a7c" }}>Follow in order</p>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-6 space-y-6">
          {/* Safety note */}
          {guide.safetyNote && (
            <div className="rounded-xl p-4 flex items-start gap-3 border" style={{ background: "#fff5f5", borderColor: "#fecaca" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#fee2e2" }}><i className="ri-error-warning-line text-[var(--color-danger)]" /></div>
              <div>
                <p className="text-xs font-bold mb-1 uppercase tracking-wider text-[var(--color-danger)]">Safety First — Read Before Starting</p>
                <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{guide.safetyNote}</p>
              </div>
            </div>
          )}

          {/* Tools & Materials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {guide.tools.length > 0 && (
              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)" }}><i className="ri-hammer-line text-[#f97316] text-xs" /></div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Tools Required</p>
                  <span className="text-[9px] ml-auto" style={{ color: "#a0a89e" }}>{guide.tools.length} items</span>
                </div>
                <ul className="space-y-1.5">
                  {guide.tools.map((t) => (
                    <li key={t} className="flex items-start gap-2">
                      <i className="ri-checkbox-blank-circle-line text-[9px] mt-1 flex-shrink-0" style={{ color: "#f97316" }} />
                      <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{t}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {guide.materials.length > 0 && (
              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[var(--color-info)]/8"><i className="ri-shopping-bag-line text-[var(--color-info)] text-xs" /></div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Parts &amp; Materials</p>
                  <span className="text-[9px] ml-auto" style={{ color: "#a0a89e" }}>{guide.materials.length} items</span>
                </div>
                <ul className="space-y-1.5">
                  {guide.materials.map((m) => (
                    <li key={m} className="flex items-start gap-2">
                      <i className="ri-checkbox-blank-circle-line text-[var(--color-info)] text-[9px] mt-1 flex-shrink-0" />
                      <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{m}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Steps */}
          <div>
            <h3 className="text-sm font-bold mb-4" style={{ color: "var(--color-ink)" }}>Step-by-Step Instructions</h3>
            <div className="space-y-3">
              {guide.steps.map((step, i) => (
                <div key={i} className="flex gap-4 items-start">
                  <div className={`w-7 h-7 flex items-center justify-center rounded-full ${guide.bg} border ${guide.border} flex-shrink-0 mt-0.5`}>
                    <span className={`text-xs font-black ${guide.color}`}>{i + 1}</span>
                  </div>
                  <div className="flex-1 border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                    <p className="text-sm font-semibold mb-1.5" style={{ color: "var(--color-ink)" }}>{step.title}</p>
                    <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}><GuideText text={step.detail} /></p>
                    {step.warning && (
                      <div className="mt-3 flex items-start gap-2 rounded-lg px-3 py-2 border" style={{ background: "#fff5f5", borderColor: "#fecaca" }}>
                        <i className="ri-error-warning-line text-[var(--color-danger)] text-xs flex-shrink-0 mt-0.5" />
                        <p className="text-xs leading-relaxed text-[var(--color-danger)]">{step.warning}</p>
                      </div>
                    )}
                    {step.tip && (
                      <div className="mt-3 flex items-start gap-2 rounded-lg px-3 py-2 border" style={{ background: "rgba(249,115,22,0.05)", borderColor: "rgba(249,115,22,0.2)" }}>
                        <i className="ri-lightbulb-line text-[#f97316] text-xs flex-shrink-0 mt-0.5" />
                        <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{step.tip}</p>
                      </div>
                    )}
                    {step.toolLink && (
                      <Link to={step.toolLink.to} onClick={onClose} className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-info)] hover:text-[var(--color-info)] transition-colors cursor-pointer">
                        <i className={`${step.toolLink.icon} text-[11px]`} />
                        {step.toolLink.label}
                        <i className="ri-arrow-right-line text-[10px]" />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Common Mistakes */}
          {guide.mistakes.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                  <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
                </div>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Common Mistakes</h3>
                  <p className="text-[10px]" style={{ color: "#7a8a7c" }}>Read before you start — these are the errors that show up most often</p>
                </div>
                <div className="ml-auto flex items-center gap-1.5">
                  {guide.mistakes.filter(m => m.severity === "danger").length > 0 && (
                    <span className="text-[9px] font-bold text-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] px-1.5 py-0.5 rounded-full">
                      {guide.mistakes.filter(m => m.severity === "danger").length} safety
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                {guide.mistakes.map((m, i) => {
                  const cfg = SEVERITY_CONFIG_LIGHT[m.severity];
                  const isOpen = expandedMistake === i;
                  return (
                    <div key={i} className={`${cfg.bg} border ${cfg.border} rounded-xl overflow-hidden transition-all`}>
                      <button
                        onClick={() => setExpandedMistake(isOpen ? null : i)}
                        className="w-full flex items-start gap-3 px-4 py-3.5 text-left cursor-pointer transition-colors"
                      >
                        <div className="w-5 h-5 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5">
                          <i className={`${m.icon} text-xs ${m.severity === "danger" ? "text-[var(--color-danger)]" : m.severity === "warning" ? "text-[var(--color-warning)]" : "text-[#5a6b5c]"}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${cfg.badge}`}>{cfg.label}</span>
                            <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{m.title}</span>
                          </div>
                          <p className="text-[11px] leading-snug" style={{ color: "#7a8a7c" }}>{m.short}</p>
                        </div>
                        <div className={`w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}>
                          <i className="ri-arrow-down-s-line text-sm" style={{ color: "#a0a89e" }} />
                        </div>
                      </button>
                      {isOpen && (
                        <div className="px-4 pb-4 pt-0 border-t" style={{ borderColor: "#e0dbd0" }}>
                          <p className="text-xs leading-relaxed mt-3 mb-3" style={{ color: "#5a6b5c" }}><GuideText text={m.detail} /></p>
                          <div className="flex items-start gap-2 rounded-lg px-3 py-2.5 border" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
                            <i className="ri-check-line text-[var(--color-success)] text-xs flex-shrink-0 mt-0.5" />
                            <p className="text-xs leading-relaxed text-[var(--color-success)]"><span className="font-semibold">Fix: </span>{m.fix}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Claude AI Tutor */}
          <LearnAIPanel
            sectionTitle={guide.title}
            sectionContent={`${guide.subtitle} Steps: ${guide.steps.slice(0, 5).map((s, i) => `${i + 1}. ${s.title}: ${s.detail}`).join(" ")}`}
            buildContext={buildCtxProp && buildCtxProp.ready ? buildCtxProp : null}
            pageId="guides"
            sectionId={guide.id}
          />

          {/* Mark done + What's next */}
          <div className="border-t pt-5 space-y-3" style={{ borderColor: "#e0dbd0" }}>
            <button
              onClick={onMarkDone}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer border"
              style={completed
                ? { background: "rgba(34,197,94,0.08)", borderColor: "rgba(34,197,94,0.3)", color: "#16a34a" }
                : { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }
              }
            >
              <i className={completed ? "ri-check-double-line" : "ri-check-line"} />
              {completed ? "Marked as complete" : "Mark as complete"}
            </button>

            {nextGuide && (
              <div className="border rounded-xl p-4 flex items-center gap-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                <div className={`w-9 h-9 flex items-center justify-center ${nextGuide.bg} rounded-xl border ${nextGuide.border} flex-shrink-0`}>
                  <i className={`${nextGuide.icon} ${nextGuide.color} text-sm`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "#a0a89e" }}>Up Next</p>
                  <p className="text-xs font-semibold leading-tight truncate" style={{ color: "var(--color-ink)" }}>{nextGuide.title}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: "#7a8a7c" }}>{nextGuide.difficulty} · {nextGuide.time}</p>
                </div>
                <button
                  onClick={() => { onClose(); onOpenNext(nextGuide); }}
                  className={`flex items-center gap-1.5 ${nextGuide.color} text-xs font-semibold hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap flex-shrink-0`}
                >
                  Open guide <i className="ri-arrow-right-line" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GuideGrid({ guides, completedGuides, onOpen }: { guides: Guide[]; completedGuides: string[]; onOpen: (guide: Guide) => void; }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {guides.map((guide) => (
        <div key={guide.id} id={`guide-card-${guide.id}`}>
          <GuideCard guide={guide} onOpen={() => onOpen(guide)} completed={completedGuides.includes(guide.id)} />
        </div>
      ))}
    </div>
  );
}

export default function GuidesPage() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [openGuide, setOpenGuide] = useState<Guide | null>(null);
  const [completedGuides, setCompletedGuides] = useState<string[]>([]);
  const [readProgress, setReadProgress] = useState(0);
  const buildCtx = useBuildContext();
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const { readSections } = useLearnSectionProgress({
    page: "/guides",
    sectionIds: ["all-guides", "crimping", "cable", "wiring", "solar", "testing"],
  });

  useUrlIntent({
    modal: (value) => { if (value === "request") setRequestModalOpen(true); },
  });

  useEffect(() => {
    const canonical = localStorage.getItem(COMPLETED_KEY);
    if (canonical) {
      setCompletedGuides(safeParseJson(canonical, [] as string[]));
    } else {
      const legacy = localStorage.getItem("completedGuides");
      if (legacy) {
        const parsed = safeParseJson(legacy, [] as string[]);
        setCompletedGuides(parsed);
        localStorage.setItem(COMPLETED_KEY, JSON.stringify(parsed));
        localStorage.removeItem("completedGuides");
      }
    }
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0;
      setReadProgress(progress);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const toggleComplete = (guideId: string) => {
    const updated = completedGuides.includes(guideId)
      ? completedGuides.filter((id) => id !== guideId)
      : [...completedGuides, guideId];
    setCompletedGuides(updated);
    saveCompleted(new Set(updated));
  };

  const searchLower = search.toLowerCase();
  const filtered = search
    ? GUIDES.filter(
        (g) =>
          g.title.toLowerCase().includes(searchLower) ||
          g.subtitle.toLowerCase().includes(searchLower) ||
          g.steps.some((s) => s.title.toLowerCase().includes(searchLower))
      )
    : activeCategory === "all"
    ? GUIDES
    : GUIDES.filter((g) => g.category === activeCategory);

  const handleNavFilter = (id: string) => {
    if (id === "all-guides") {
      setActiveCategory("all");
    } else {
      setActiveCategory(id);
      const sec = GUIDE_SIDEBAR_SECTIONS.find(s => s.id === id);
      if (sec) {
        saveLastSection({
          page: "/guides",
          pageLabel: "How-To Guides",
          sectionId: id,
          sectionLabel: sec.label,
        });
      }
    }
  };

  const activeSidebarId = activeCategory === "all" ? "all-guides" : activeCategory;

  return (
    <PageShell
      seoTitle="How-To Guides — Off-Grid Solar Installation & Wiring | DIY Off-Grid Advisor"
      seoDescription="Step-by-step practical guides for every off-grid solar task — crimping cable lugs, installing MC4 connectors, wiring inverters, mounting solar panels, and commissioning your system."
      seoKeywords="off-grid solar guides, how to crimp cable lug, MC4 connector installation, solar panel wiring, inverter wiring guide"
      canonical="/guides"
      hero={
        <ContentHero
          breadcrumbs={[
            { label: "Learn Hub", to: "/learn-hub" },
            { label: "How-To Guides" },
          ]}
          title="Practical How-To Guides"
          subtitle="Step-by-step guides for every hands-on task in an off-grid build — from crimping your first lug to commissioning a complete system."
          badge={{ label: "Practical How-To Guides", icon: "ri-hammer-line", color: "var(--color-learn)" }}
        />
      }
      sidebar={
        <LearnSidebar
          sections={GUIDE_SIDEBAR_SECTIONS}
          pageTitle="How-To Guides"
          readProgress={readProgress}
          activeFilter={activeSidebarId}
          onFilterChange={handleNavFilter}
          filters={[]}
        />
      }
      sidebarPosition="left"
      maxWidth="max-w-7xl"
    >
      <PageSEO
        title="How-To Guides — Off-Grid Solar Installation & Wiring | DIY Off-Grid Advisor"
        description="Step-by-step practical guides for every off-grid solar task — crimping cable lugs, installing MC4 connectors, wiring inverters, mounting solar panels, and commissioning your system."
        keywords="off-grid solar guides, how to crimp cable lug, MC4 connector installation, solar panel wiring, inverter wiring guide"
        canonical="/guides"
        ogType="article"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          "name": "Off-Grid Solar How-To Guides",
          "description": "Step-by-step practical guides for every hands-on task in an off-grid solar build",
          "url": "https://www.diyoffgridadvisor.com/guides",
          "numberOfItems": GUIDES.length,
          "itemListElement": GUIDES.map((g, i) => ({
            "@type": "ListItem",
            "position": i + 1,
            "name": g.title,
            "description": g.subtitle,
          })),
        }}
      />
      <LearnPathStrip currentStep={3} />
      <LearnContinueStrip currentPage="/guides" />

      <LearnSmartSearch
        value={search}
        onChange={setSearch}
        placeholder="Search guides — e.g. crimp, MC4, inverter, commissioning..."
        resultCount={search ? filtered.length : undefined}
        resultLabel="guide"
        pageContext="Practical how-to guides for off-grid solar builds: crimping, cable prep, component wiring, solar installation, testing and commissioning"
      />
      <RegionAwareLearnBanner contentType="wiring" />

      <div className="py-3 border-b border-stone-200 mb-2 flex items-center justify-end">
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap text-stone-500 border-stone-200 bg-white hover:border-stone-300 hover:text-stone-700"
        >
          <i className="ri-printer-line text-[10px]" />
          Save as PDF
        </button>
      </div>

      <div className="py-6">
        {search ? (
          filtered.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-4 bg-stone-100 border border-stone-200">
                <i className="ri-search-line text-xl text-stone-400" />
              </div>
              <p className="text-sm text-stone-400">No guides matching &quot;{search}&quot;</p>
              <button onClick={() => setSearch("")} className="mt-3 text-xs cursor-pointer" style={{ color: "var(--color-learn)" }}>Clear search</button>
            </div>
          ) : (
            <GuideGrid guides={filtered} completedGuides={completedGuides} onOpen={setOpenGuide} />
          )
        ) : (
          <>
            {activeCategory !== "all" && (
              <div className="flex items-center gap-3 mb-6">
                <SectionReadMark isRead={readSections.has(activeCategory)} className="text-lg font-bold capitalize text-stone-800">
                  {activeCategory === "cable" ? "Cable Prep & Routing" : activeCategory === "wiring" ? "Component Wiring" : activeCategory === "solar" ? "Solar Installation" : activeCategory === "testing" ? "Testing & Commissioning" : "Crimping & Terminations"}
                </SectionReadMark>
                <span className="text-xs border rounded-full px-2 py-0.5 text-stone-500 bg-stone-100 border-stone-200">{filtered.length} guides</span>
              </div>
            )}
            <GuideGrid guides={filtered} completedGuides={completedGuides} onOpen={setOpenGuide} />
          </>
        )}
      </div>

      {completedGuides.length > 0 && (
        <div className="border-t border-stone-200 pt-6 mb-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-stone-800">Your Progress</p>
            <div className="flex items-center gap-3">
              <span className="text-xs text-stone-400">{completedGuides.length}/{GUIDES.length} guides completed</span>
              <button
                onClick={() => { setCompletedGuides([]); saveCompleted(new Set()); }}
                className="text-xs cursor-pointer transition-colors hover:opacity-70 whitespace-nowrap text-stone-400"
              >
                Reset all
              </button>
            </div>
          </div>
          <div className="h-2 rounded-full overflow-hidden bg-stone-200">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${(completedGuides.length / GUIDES.length) * 100}%`, background: "var(--color-learn)" }}
            />
          </div>
        </div>
      )}

      <div className="border-t border-stone-200 pt-8">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-4" style={{ background: "var(--color-learn-10)" }}>
            <i className="ri-customer-service-2-line text-xl" style={{ color: "var(--color-learn)" }} />
          </div>
          <h3 className="text-xl font-bold mb-2 text-stone-800">Need help with a specific task?</h3>
          <p className="text-sm text-stone-500 leading-relaxed mb-6 max-w-md mx-auto">
            Book a free 30-minute consultation with an off-grid expert. We&apos;ll walk through your specific installation step by step.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/support-hub" className="inline-flex items-center justify-center gap-2 text-white font-semibold text-sm px-6 py-3 rounded-full transition-opacity hover:opacity-80 whitespace-nowrap cursor-pointer" style={{ background: "var(--color-learn)" }}>
              <i className="ri-calendar-check-line" />
              Book a Consultation
            </Link>
            <Link to="/community?modal=ask" className="inline-flex items-center justify-center gap-2 border border-stone-200 text-stone-500 font-semibold text-sm px-6 py-3 rounded-full transition-colors whitespace-nowrap cursor-pointer">
              <i className="ri-discuss-line" />
              Ask the Community
            </Link>
          </div>
        </div>
      </div>

      <div className="pt-4 pb-2 flex items-center justify-between border-t border-stone-200 mt-4">
        <p className="text-xs text-stone-400">Missing a guide you need?</p>
        <button
          onClick={() => setRequestModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-stone-200 text-stone-500 hover:text-stone-700 hover:border-stone-300 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
        >
          <i className="ri-lightbulb-line text-[var(--color-warning)]" />
          Suggest a Guide
        </button>
      </div>
      <div className="mb-4">
        <ContentFreshness lastUpdated="2025-11-15" reviewedBy="DIY Off-Grid Advisor team" label="Guides last reviewed" />
      </div>
      <ReportPageIssue pageLabel="How-To Guides" defaultType="data" variant="banner" />

      {openGuide && (
        <GuideDetail
          guide={openGuide}
          onClose={() => setOpenGuide(null)}
          onMarkDone={() => toggleComplete(openGuide.id)}
          completed={completedGuides.includes(openGuide.id)}
          onOpenNext={(nextG) => { setOpenGuide(nextG); }}
          buildCtxProp={buildCtx}
        />
      )}

      <RelatedTopics currentPage="guides" />

      <LearnRequestModal isOpen={requestModalOpen} onClose={() => setRequestModalOpen(false)} defaultPage="guides" />
    </PageShell>
  );
}
