import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import HubShell from "@/components/feature/HubShell";
import LearnSmartSearch from "@/components/feature/LearnSmartSearch";
import LearnContinueStrip from "@/components/feature/LearnContinueStrip";
import RegionAwareLearnBanner from "@/components/feature/RegionAwareLearnBanner";
import SectionFeedback from "@/components/feature/SectionFeedback";
import UnifiedContextBar from "@/components/feature/UnifiedContextBar";
import { getFuzzySuggestion } from "@/lib/fuzzySearch";
import BuildReadinessCard from "@/pages/learn/components/BuildReadinessCard";
import { useRigReadiness } from "@/hooks/useRigReadiness";
import { useRigContext } from "@/hooks/useRigContext";
import { useSkillProfile } from "@/hooks/useSkillProfile";
import SkillAssessmentModal from "@/components/feature/SkillAssessmentModal";

const MODULES = [
  {
    id: "electrical-basics",
    label: "Electrical 101",
    icon: "ri-flashlight-line",
    desc: "Start here if you're new. Voltage, current, resistance, power — explained with real-world examples.",
    color: "var(--color-success)",
    topics: 24,
    level: "beginner",
    time: "45 min",
  },
  {
    id: "electrical-deep-dive",
    label: "Electrical Deep Dive",
    icon: "ri-microscope-line",
    desc: "Advanced DC analysis: voltage drop, wire sizing, fuse coordination, series/parallel battery configurations, and system topology.",
    color: "var(--color-warning)",
    topics: 18,
    level: "intermediate",
    time: "60 min",
  },
  {
    id: "regulations",
    label: "Regulations & Compliance",
    icon: "ri-shield-check-line",
    desc: "Standards and codes for AU/NZ (AS/NZS 3001.2, AS/NZS 5033), US (NEC, ABYC), UK, EU and India. What applies to your build.",
    color: "var(--color-build)",
    topics: 14,
    level: "all",
    time: "30 min",
  },
  {
    id: "glossary",
    label: "Glossary",
    icon: "ri-book-open-line",
    desc: "150+ off-grid terms defined — every abbreviation, unit, and piece of jargon in plain language.",
    color: "var(--color-community)",
    topics: 150,
    level: "all",
    time: "reference",
  },
  {
    id: "troubleshooting",
    label: "Troubleshooting",
    icon: "ri-tools-line",
    desc: "38 real-world problems across solar, battery, inverter, DC-DC, BMS, wiring, and monitoring. Causes ordered by likelihood.",
    color: "var(--color-danger)",
    topics: 38,
    level: "all",
    time: "reference",
  },
  {
    id: "fault-codes",
    label: "Fault Codes",
    icon: "ri-error-warning-line",
    desc: "Brand-specific error codes for Victron, Renogy, REDARC, Victron GX, and more. Searchable database.",
    color: "var(--color-danger)",
    topics: 42,
    level: "all",
    time: "reference",
  },
  {
    id: "sizing-calculator",
    label: "Sizing Calculator",
    icon: "ri-calculator-line",
    desc: "Interactive tools for solar array sizing, battery bank sizing, wire gauge selection, and fuse sizing.",
    color: "var(--color-travel)",
    topics: 6,
    level: "all",
    time: "20 min",
  },
  {
    id: "load-shedding",
    label: "Load Shedding",
    icon: "ri-battery-low-line",
    desc: "When your battery is running low, what do you turn off first? Prioritisation guide and automated load shedding strategies.",
    color: "var(--color-build)",
    topics: 8,
    level: "intermediate",
    time: "15 min",
  },
  {
    id: "guides",
    label: "How-To Guides",
    icon: "ri-hammer-line",
    desc: "Step-by-step wiring guides, installation walkthroughs, and build journal templates from real members.",
    color: "var(--color-success)",
    topics: 22,
    level: "all",
    time: "varies",
  },
];

const QUICK_REF_ITEMS = [
  { label: "Wire Sizing", icon: "ri-flashlight-line", to: "/installation", desc: "Cable amp ratings, voltage drop formulas" },
  { label: "Fuse Rules", icon: "ri-shield-check-line", to: "/rules", desc: "Fuse placement, discrimination, sizing" },
  { label: "Battery Types", icon: "ri-battery-2-charge-line", to: "/electrical-basics", desc: "AGM vs LiFePO4 vs GEL comparison" },
  { label: "MPPT Settings", icon: "ri-cpu-line", to: "/electrical-deep-dive", desc: "Bulk, absorption, float voltages by chemistry" },
  { label: "AU Regulations", icon: "ri-map-pin-line", to: "/regulations", desc: "AS/NZS 3001.2, AS/NZS 5033, SAE J1127" },
  { label: "Fault Codes", icon: "ri-error-warning-line", to: "/fault-codes", desc: "Victron, Renogy, REDARC error codes" },
];

const TABS = [
  { id: "modules", label: "Modules", icon: "ri-book-2-line" },
  { id: "progress", label: "My Progress", icon: "ri-trophy-line" },
  { id: "quick-ref", label: "Quick Reference", icon: "ri-file-list-3-line" },
];

const LEVEL_META: Record<string, { label: string; color: string; bg: string }> = {
  beginner: {
    label: "Beginner",
    color: "var(--color-success)",
    bg: "color-mix(in srgb, var(--color-success) 10%, transparent)",
  },
  intermediate: {
    label: "Intermediate",
    color: "var(--color-warning)",
    bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
  },
  advanced: {
    label: "Advanced",
    color: "var(--color-danger)",
    bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)",
  },
  all: {
    label: "All Levels",
    color: "var(--color-ink-faint)",
    bg: "var(--color-surface-muted)",
  },
};

export default function LearnHubPage() {
  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(urlTab || "modules");
  const [search, setSearch] = useState("");
  const [readProgress, setReadProgress] = useState(0);
  const [fuzzySuggestion, setFuzzySuggestion] = useState<string | null>(null);
  const [showAssessment, setShowAssessment] = useState(false);
  const [shareToast, setShareToast] = useState(false);
  const navigate = useNavigate();

  const rigContext = useRigContext();
  const { profile: skillProfile } = useSkillProfile();

  const [visitedCount] = useState(() => {
    try { return parseInt(localStorage.getItem("offgrid_learn_visited_count") || "0", 10); } catch { return 0; }
  });
  const [visitedPages] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem("offgrid_learn_visited_pages");
      return raw ? new Set<string>(JSON.parse(raw) as string[]) : new Set<string>();
    } catch { return new Set<string>(); }
  });

  const readiness = useRigReadiness(
    rigContext,
    skillProfile ?? undefined,
    visitedCount,
    MODULES.length,
    visitedPages
  );

  // Sync activeTab from URL search params
  useEffect(() => {
    if (urlTab && TABS.find((t) => t.id === urlTab)) {
      setActiveTab(urlTab);
    }
  }, [urlTab]);

  const handleShareProgress = useCallback(() => {
    const text = `My off-grid solar build readiness: ${readiness.score}/100 (${readiness.label}) — tracking progress on DIY Off-Grid Advisor`;
    if (navigator.share) {
      navigator.share({ title: "My Build Readiness Score", text, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text).then(() => {
        setShareToast(true);
        setTimeout(() => setShareToast(false), 2500);
      }).catch(() => {});
    }
  }, [readiness]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setReadProgress(docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const filtered = MODULES.filter((m) => {
    const q = search.toLowerCase();
    return (
      q === "" ||
      m.label.toLowerCase().includes(q) ||
      m.desc.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (!search || filtered.length >= 2) {
      setFuzzySuggestion(null);
      return;
    }
    const allLabels = MODULES.map((m) => m.label);
    const suggestion = getFuzzySuggestion(search, allLabels, 0.45);
    setFuzzySuggestion(
      suggestion && suggestion.toLowerCase() !== search.toLowerCase() ? suggestion : null
    );
  }, [search, filtered.length]);

  return (
    <>
      {/* Share progress toast */}
      {shareToast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[600] flex items-center gap-3 px-5 py-3 rounded-2xl text-sm font-semibold text-white"
          style={{
            background: "var(--color-learn)",
            boxShadow: "0 4px 24px color-mix(in srgb, var(--color-learn) 30%, transparent)",
          }}
        >
          <i className="ri-check-line" />
          Progress score copied to clipboard!
        </div>
      )}

      {/* Skill Assessment Modal */}
      {showAssessment && (
        <SkillAssessmentModal onClose={() => setShowAssessment(false)} />
      )}

      <HubShell
        hubName="Learn"
        hubTagline="Off-Grid learning hub"
        hubColor="var(--color-learn)"
        hubIcon="ri-graduation-cap-line"
        tabs={TABS}
        activeTab={activeTab}
        onTabChange={(id) => {
          setActiveTab(id);
          navigate(`/learn-hub?tab=${id}`, { replace: true });
        }}
        heroCTA={{
          label: "Start Learning",
          onClick: () => { navigate("/electrical-basics"); },
          icon: "ri-arrow-right-line",
        }}
        heroSecondaryCTA={{
          label: "Take Skill Assessment",
          onClick: () => { setShowAssessment(true); },
          icon: "ri-question-answer-line",
        }}
        seoTitle="Off-Grid Solar Learning Hub | DIY Off-Grid Advisor"
        seoDescription="Free off-grid solar education. Electrical 101, regulations, sizing calculators, troubleshooting guides, and 150+ term glossary — all tailored to your build."
        seoKeywords="off-grid solar learning, electrical basics, solar sizing, van life electrical, regulations compliance"
        canonical="/learn-hub"
        heroStats={[
          { label: "modules", value: MODULES.length, icon: "ri-book-2-line" },
          { label: "topics", value: "320+", icon: "ri-file-list-3-line" },
          { label: "fault codes", value: "42", icon: "ri-error-warning-line" },
          { label: "regions", value: "6", icon: "ri-shield-check-line" },
        ]}
        schema={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Off-Grid Solar Learning Hub",
          description:
            "Free off-grid solar education. Electrical 101, regulations, sizing, troubleshooting, and 150+ term glossary.",
          url: "https://www.diyoffgridadvisor.com/learn-hub",
        }}
        showBuildContext={false}
      >
        {/* ── MODULES TAB ── */}
        {activeTab === "modules" && (
          <div className="flex flex-col gap-6">
            <LearnContinueStrip currentPage="/learn-hub" />
            <RegionAwareLearnBanner contentType="standards" />

            {/* Search */}
            <LearnSmartSearch
              value={search}
              onChange={setSearch}
              placeholder="Search modules — e.g. wiring, battery sizing, regulations..."
              resultCount={search ? filtered.length : undefined}
              resultLabel="module"
            />

            {fuzzySuggestion && (
              <div
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border"
                style={{
                  background: "color-mix(in srgb, var(--color-warning) 6%, transparent)",
                  borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)",
                }}
              >
                <i className="ri-question-line text-xs" style={{ color: "var(--color-warning)" }} />
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  Did you mean{" "}
                  <button
                    onClick={() => setSearch(fuzzySuggestion)}
                    className="font-bold underline cursor-pointer"
                    style={{ color: "var(--color-warning)" }}
                  >
                    {fuzzySuggestion}
                  </button>
                  ?
                </span>
              </div>
            )}

            {/* Result count */}
            <div className="flex items-center justify-between">
              <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
                <span className="font-semibold" style={{ color: "var(--color-ink)" }}>
                  {filtered.length}
                </span>{" "}
                module{filtered.length !== 1 ? "s" : ""}
                {search && ` matching "${search}"`}
              </p>
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="text-xs cursor-pointer"
                  style={{ color: "var(--color-learn)" }}
                >
                  Clear search
                </button>
              )}
            </div>

            {/* Module grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 hub-stagger">
              {filtered.map((mod) => {
                const lm = LEVEL_META[mod.level] ?? LEVEL_META.all;
                return (
                  <button
                    key={mod.id}
                    onClick={() => navigate(`/${mod.id}`)}
                    className="flex flex-col gap-4 p-5 rounded-2xl border bg-[var(--color-card)] text-left transition-all cursor-pointer card-hover-lift animate-glow-hover"
                    style={{ borderColor: "var(--color-surface-border)" }}
                  >
                    {/* Icon + title row */}
                    <div className="flex items-start gap-3">
                      <div
                        className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                        style={{ background: `color-mix(in srgb, ${mod.color} 12%, transparent)` }}
                      >
                        <i className={`${mod.icon} text-base`} style={{ color: mod.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold leading-snug" style={{ color: "var(--color-ink)" }}>
                          {mod.label}
                        </p>
                        <p
                          className="text-xs mt-1 leading-relaxed"
                          style={{ color: "var(--color-ink-muted)" }}
                        >
                          {mod.desc}
                        </p>
                      </div>
                    </div>

                    {/* Meta row */}
                    <div className="flex items-center gap-2 flex-wrap pt-1 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                      <span
                        className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                        style={{ background: lm.bg, color: lm.color }}
                      >
                        {lm.label}
                      </span>
                      <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                        <i className="ri-file-list-3-line mr-0.5" />
                        {mod.topics} topics
                      </span>
                      <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                        <i className="ri-time-line mr-0.5" />
                        {mod.time}
                      </span>
                      <i className="ri-arrow-right-line text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }} />
                    </div>
                  </button>
                );
              })}
            </div>

            {filtered.length === 0 && (
              <div className="text-center py-16">
                <div
                  className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border"
                  style={{
                    background: "var(--color-surface-muted)",
                    borderColor: "var(--color-surface-border)",
                  }}
                >
                  <i className="ri-search-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
                </div>
                <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
                  No modules matching your search
                </p>
              </div>
            )}

            {/* Page feedback */}
            <div className="mt-4 pt-4 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
              <SectionFeedback page="learn-hub" sectionId="learn-hub-all" sectionLabel="Learn Hub" />
            </div>
          </div>
        )}

        {/* ── PROGRESS TAB ── */}
        {activeTab === "progress" && (
          <div className="flex flex-col gap-6">
            {/* Read progress bar */}
            <div
              className="rounded-xl border p-5"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <i className="ri-bar-chart-2-line text-sm" style={{ color: "var(--color-learn)" }} />
                  <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    Page Read Progress
                  </span>
                </div>
                <span className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                  {readProgress}%
                </span>
              </div>
              <div
                className="h-2 rounded-full overflow-hidden"
                style={{ background: "var(--color-surface-muted)" }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${readProgress}%`, background: "var(--color-learn)" }}
                />
              </div>
            </div>

            {/* Build readiness card */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <i className="ri-shield-star-line text-sm" style={{ color: "var(--color-success)" }} />
                  <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    Build Readiness Score
                  </span>
                </div>
                <button
                  onClick={handleShareProgress}
                  className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap hover:opacity-70 transition-all"
                  style={{ color: "var(--color-learn)" }}
                >
                  <i className="ri-share-line text-xs" />
                  Share score
                </button>
              </div>
              <BuildReadinessCard
                readiness={readiness}
                onTakeAssessment={() => setShowAssessment(true)}
              />
            </div>

            {/* Skill assessment CTA */}
            <button
              onClick={() => setShowAssessment(true)}
              className="w-full flex items-center justify-between px-5 py-4 rounded-xl border cursor-pointer transition-all card-hover-lift"
              style={{
                background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-card))",
                borderColor: "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))",
              }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 flex items-center justify-center rounded-xl"
                  style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}
                >
                  <i className="ri-question-answer-line text-sm" style={{ color: "var(--color-learn)" }} />
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    Take Skill Assessment
                  </p>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                    5 questions — get a personalised learning path
                  </p>
                </div>
              </div>
              <i className="ri-arrow-right-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            </button>
          </div>
        )}

        {/* ── QUICK REFERENCE TAB ── */}
        {activeTab === "quick-ref" && (
          <div className="flex flex-col gap-6">
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
              Quick access to commonly-referenced tables, formulas, and code sections.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 hub-stagger">
              {QUICK_REF_ITEMS.map((item) => (
                <button
                  key={item.label}
                  onClick={() => navigate(item.to)}
                  className="flex items-center gap-3 p-4 rounded-xl border text-left cursor-pointer card-hover-lift transition-all"
                  style={{
                    background: "var(--color-card)",
                    borderColor: "var(--color-surface-border)",
                  }}
                >
                  <div
                    className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                    style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}
                  >
                    <i className={`${item.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                      {item.label}
                    </p>
                    <p className="text-xs truncate" style={{ color: "var(--color-ink-muted)" }}>
                      {item.desc}
                    </p>
                  </div>
                  <i className="ri-arrow-right-line text-xs ml-auto flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                </button>
              ))}
            </div>

            {/* Suggest content */}
            <div
              className="flex items-start gap-4 p-5 rounded-xl border"
              style={{
                background: "var(--color-card)",
                borderColor: "var(--color-surface-border)",
              }}
            >
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}
              >
                <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-build)" }} />
              </div>
              <div>
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                  Missing something?
                </p>
                <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
                  Suggest a topic, formula, or guide you&apos;d like to see added.
                </p>
                <button
                  onClick={() => navigate("/support")}
                  className="text-xs font-bold cursor-pointer"
                  style={{ color: "var(--color-learn)" }}
                >
                  Suggest content →
                </button>
              </div>
            </div>
          </div>
        )}
      </HubShell>
    </>
  );
}