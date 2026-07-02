import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Shell from "@/components/feature/Shell";
import RigContextBar from "@/components/feature/RigContextBar";
import UnifiedContextBar, { type ContextBarBuild } from "@/components/feature/UnifiedContextBar";
import { useWatt } from "@/contexts/WattContext";
import { usePageHelp } from "@/contexts/PageHelpContext";
import { HelpButton } from "@/components/feature/PageHelpDrawer";

export interface HubTab {
  id: string;
  label: string;
  icon: string;
  badge?: string | number;
  locked?: boolean;
  lockedLabel?: string;
}

export interface PageContextData {
  icon: string;
  heading: string;
  description: string;
  color: string;
  aiPage: string;
}

export interface HubShellProps {
  hubName: string;
  hubTagline: string;
  hubColor: string;
  hubIcon: string;
  tabs: HubTab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  heroCTA?: { label: string; to?: string; onClick?: () => void; icon?: string };
  heroSecondaryCTA?: { label: string; to?: string; onClick?: () => void; icon?: string };
  rightSidebar?: React.ReactNode;
  children: React.ReactNode;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonical: string;
  schema?: Record<string, unknown>;
  heroStats?: { label: string; value: string | number; icon?: string }[];
  showBuildContext?: boolean;
  buildContextLabel?: string;
  contextBarBuild?: ContextBarBuild | null;
  contextBarFallback?: { message: string; action?: { label: string; to: string; icon?: string } };
  aboveTabs?: React.ReactNode;
  beforeMain?: React.ReactNode;
  afterMain?: React.ReactNode;
  fullWidthHeader?: React.ReactNode;
  hideHero?: boolean;
  hideFooter?: boolean;
  sidebarClassName?: string;
  fullWidth?: boolean;
  maxWidth?: string;
  /** Row 2 context bar — icon, heading, description, help drawer & AI chat */
  pageContext?: PageContextData | null;
}

export default function HubShell({
  hubName,
  hubTagline,
  hubColor,
  hubIcon,
  tabs = [],
  activeTab,
  onTabChange,
  heroCTA,
  heroSecondaryCTA,
  rightSidebar,
  children,
  seoTitle,
  seoDescription,
  seoKeywords,
  canonical,
  schema,
  heroStats,
  showBuildContext = false,
  buildContextLabel = "Active build",
  contextBarBuild,
  contextBarFallback,
  aboveTabs,
  beforeMain,
  afterMain,
  fullWidthHeader,
  hideHero = false,
  hideFooter = false,
  sidebarClassName,
  fullWidth = false,
  maxWidth = "max-w-7xl",
  pageContext,
}: HubShellProps) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const { openDrawer } = usePageHelp();
  const [scrolled, setScrolled] = useState(false);
  const [aiInputValue, setAiInputValue] = useState("");
  const [aiFocused, setAiFocused] = useState(false);
  const aiInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 80);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const activeTabData = tabs.find((t) => t.id === activeTab);

  // Resolve context bar
  let contextBar: React.ReactNode = null;
  if (showBuildContext) {
    contextBar = <RigContextBar contextLabel={buildContextLabel} />;
  } else if (contextBarBuild !== undefined) {
    contextBar = (
      <UnifiedContextBar
        build={contextBarBuild}
        fallbackMessage={contextBarFallback?.message}
        fallbackAction={contextBarFallback?.action}
      />
    );
  }

  const handleAiSubmit = () => {
    if (!aiInputValue.trim()) return;
    openWatt({ prefill: aiInputValue.trim(), page: pageContext?.aiPage ?? "hub", autoSend: true });
    setAiInputValue("");
    setAiFocused(false);
  };

  // ── Compact ribbon header ──
  // Row 1: [Icon] [Rig Name · Tab Name — centred] [stats — right]
  const header = (
    <>
      {/* Full-width custom header (replaces hero) */}
      {fullWidthHeader && (
        <div className="border-b border-background-200/70 overflow-hidden">
          <div className={`${maxWidth} mx-auto px-4 md:px-6 py-4 md:py-5`}>
            {fullWidthHeader}
          </div>
        </div>
      )}

      {/* ── Row 1: Compact Ribbon (52px) ── */}
      {!hideHero && !fullWidthHeader && (
        <div className="border-b border-background-200/70 overflow-hidden">
          <div className={`${maxWidth} mx-auto px-4 md:px-6 h-[52px] flex items-center gap-4`}>
            {/* Left: hub icon — always shown */}
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${hubColor} 15%, transparent)` }}
            >
              <i className={`${hubIcon} text-xs`} style={{ color: hubColor }} />
            </div>

            {/* Centre: Rig Name · Tab Name */}
            <div className="flex-1 min-w-0 flex items-center justify-center gap-2">
              <span className="text-sm font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                {hubTagline}
              </span>
              <span className="text-xs font-medium hidden sm:inline" style={{ color: "var(--color-ink-faint)" }}>
                · {hubName}
              </span>
            </div>

            {/* Right: Micro stats inline */}
            {heroStats && heroStats.length > 0 && (
              <div className="hidden md:flex items-center gap-2 flex-shrink-0">
                {heroStats.map((stat, i) => (
                  <span key={i} className="flex items-center gap-1 text-xs">
                    <i className={`${stat.icon || "ri-information-line"} text-[10px]`} style={{ color: hubColor }} />
                    <span className="font-semibold" style={{ color: "var(--color-ink)" }}>
                      {typeof stat.value === "number" ? stat.value.toLocaleString() : stat.value}
                    </span>
                    <span className="font-medium" style={{ color: "var(--color-ink-faint)" }}>
                      {stat.label}
                    </span>
                    {i < heroStats.length - 1 && (
                      <span className="mx-1" style={{ color: "var(--color-ink-faint)" }}>·</span>
                    )}
                  </span>
                ))}
              </div>
            )}

            {/* CTAs */}
            {(heroCTA || heroSecondaryCTA) && (
              <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
                {heroSecondaryCTA && (
                  <button
                    onClick={() => {
                      if (heroSecondaryCTA.onClick) heroSecondaryCTA.onClick();
                      else if (heroSecondaryCTA.to) navigate(heroSecondaryCTA.to);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-background-200/70 transition-all cursor-pointer whitespace-nowrap text-foreground-600 bg-background-50 hover:bg-background-100"
                  >
                    {heroSecondaryCTA.icon && <i className={`${heroSecondaryCTA.icon} mr-1 text-[10px]`} />}
                    {heroSecondaryCTA.label}
                  </button>
                )}
                {heroCTA && (
                  <button
                    onClick={() => {
                      if (heroCTA.onClick) heroCTA.onClick();
                      else if (heroCTA.to) navigate(heroCTA.to);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
                    style={{ background: hubColor }}
                  >
                    {heroCTA.icon && <i className={`${heroCTA.icon} mr-1 text-[10px]`} />}
                    {heroCTA.label}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Row 2: Page Context Bar ── */}
      {pageContext && !hideHero && !fullWidthHeader && (
        <div className="border-b border-background-200/70 overflow-hidden">
          <div className={`${maxWidth} mx-auto px-4 md:px-6 py-4`}>
            <div className="flex items-start justify-between gap-4 flex-wrap md:flex-nowrap">
              {/* Left: Icon + Heading + Description (stacked, matching RigTabShell) */}
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 mt-1"
                  style={{ background: `color-mix(in srgb, ${pageContext.color} 12%, transparent)` }}
                >
                  <i className={`${pageContext.icon} text-lg`} style={{ color: pageContext.color }} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-2xl font-black leading-snug" style={{ color: "var(--color-ink)" }}>
                    {pageContext.heading}
                  </h2>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>
                    {pageContext.description}
                  </p>
                </div>
              </div>

              {/* Right: AI Chat + Help */}
              <div className="flex items-center gap-2 flex-shrink-0 mt-2">
                {/* Compact inline AI chat — first, as requested */}
                <div
                  className={`flex items-center gap-2 rounded-lg border transition-all overflow-hidden ${aiFocused ? "w-[220px]" : "w-[155px]"}`}
                  style={{
                    background: aiFocused ? "var(--color-card)" : "var(--color-surface-subtle)",
                    borderColor: aiFocused
                      ? `color-mix(in srgb, ${pageContext.color} 30%, var(--color-surface-border))`
                      : "var(--color-surface-border)",
                  }}
                >
                  <div className="w-6 h-6 flex items-center justify-center flex-shrink-0 ml-1.5">
                    <i className="ri-robot-line text-[10px]" style={{ color: pageContext.color }} />
                  </div>
                  <input
                    ref={aiInputRef}
                    type="text"
                    value={aiInputValue}
                    onChange={(e) => setAiInputValue(e.target.value)}
                    onFocus={() => setAiFocused(true)}
                    onBlur={() => {
                      setTimeout(() => setAiFocused(false), 200);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAiSubmit();
                    }}
                    placeholder="Ask Watt..."
                    className="flex-1 text-[11px] py-1.5 outline-none bg-transparent min-w-0"
                    style={{ color: "var(--color-ink)" }}
                  />
                  {aiInputValue.trim() && (
                    <button
                      onClick={handleAiSubmit}
                      onMouseDown={(e) => e.preventDefault()}
                      className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mr-1 cursor-pointer transition-all"
                      style={{ background: `color-mix(in srgb, ${pageContext.color} 10%, transparent)`, color: pageContext.color }}
                    >
                      <i className="ri-arrow-right-line text-[10px]" />
                    </button>
                  )}
                </div>

                <HelpButton onClick={openDrawer} color={pageContext.color} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Build Context Bar */}
      {contextBar}

      {/* Above Tabs content */}
      {aboveTabs && (
        <div className={`${maxWidth} mx-auto px-4 md:px-6 py-4`}>
          {aboveTabs}
        </div>
      )}

      {/* ── Sticky Tab Bar (underline style) — hidden when only 1 tab ── */}
      <div
        className={`sticky top-14 z-[40] transition-all duration-200${tabs.length <= 1 ? " hidden" : ""}`}
        style={{
          background: scrolled
            ? "oklch(var(--background-50) / 0.94)"
            : "oklch(var(--background-50))",
          backdropFilter: scrolled ? "blur(16px) saturate(1.2)" : "none",
          WebkitBackdropFilter: scrolled ? "blur(16px) saturate(1.2)" : "none",
          borderBottom: "1px solid oklch(var(--background-200) / 0.7)",
        }}
      >
        <div className={`${maxWidth} mx-auto px-4 md:px-6`}>
          <div
            className="tab-scroll-container flex items-center overflow-x-auto"
            role="tablist"
          >
            {tabs.map((tab) => {
              const isActive = tab.id === activeTab;
              const isLocked = !!tab.locked;
              return (
                <button
                  key={tab.id}
                  onClick={() => !isLocked && onTabChange(tab.id)}
                  role="tab"
                  aria-selected={isActive}
                  title={isLocked ? tab.lockedLabel : undefined}
                  className={`relative flex items-center gap-1.5 px-4 py-3 text-sm font-semibold whitespace-nowrap flex-shrink-0 transition-all ${isLocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                  style={{
                    color: isActive ? hubColor : isLocked ? "oklch(var(--foreground-400))" : "oklch(var(--foreground-600))",
                    borderBottom: isActive
                      ? `2px solid ${hubColor}`
                      : "2px solid transparent",
                  }}
                >
                  <i className={`${tab.icon} text-xs`} />
                  {tab.label}
                  {isLocked && (
                    <i className="ri-lock-line text-[9px] ml-0.5" style={{ color: "oklch(var(--foreground-400))" }} />
                  )}
                  {tab.badge !== undefined && !isLocked && (
                    <span
                      className="text-[9px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center"
                      style={{
                        background: isActive
                          ? `color-mix(in srgb, ${hubColor} 15%, transparent)`
                          : "oklch(var(--background-100))",
                        color: isActive ? hubColor : "oklch(var(--foreground-500))",
                      }}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );

  return (
    <Shell
      seoTitle={seoTitle}
      seoDescription={seoDescription}
      seoKeywords={seoKeywords}
      canonical={canonical}
      schema={schema}
      header={header}
      sidebar={rightSidebar}
      sidebarClassName={sidebarClassName}
      sidebarStickyTop="lg:top-[100px]"
      maxWidth={maxWidth}
      beforeMain={
        <>
          {activeTabData && (
            <div className="lg:hidden flex items-center gap-2 mb-4">
              <i
                className={`${activeTabData.icon} text-sm`}
                style={{ color: hubColor }}
              />
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                {activeTabData.label}
              </span>
            </div>
          )}
          {beforeMain}
        </>
      }
      afterMain={afterMain}
      hideFooter={hideFooter}
      fullWidth={fullWidth}
    >
      {children}
    </Shell>
  );
}