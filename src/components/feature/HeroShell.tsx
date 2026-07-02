/**
 * HeroShell — Three standardized hero templates for all pages.
 *
 * Every page MUST use one of these — no more custom heroes.
 *
 * Variants:
 *   HubHero     — clean white bg, hub badge pill, big title, subtitle, stats, CTAs
 *   ContentHero — breadcrumbs, title, subtitle, optional badge, optional progress
 *   ToolHero    — compact bar with back button, title, optional tabs
 */

import { Link, useNavigate } from "react-router-dom";
import type React from "react";
import { buildHeroStyle } from "@/lib/heroStyle";
import WowStatsPills from "@/components/feature/WowStatsPills";

/* ──────────────────────────────────────────────────────────── */
/*  Shared Props                                               */
/* ──────────────────────────────────────────────────────────── */

interface CTA {
  label: string;
  to?: string;
  onClick?: () => void;
  icon?: string;
  variant?: "primary" | "secondary";
}

/* ──────────────────────────────────────────────────────────── */
/*  1. HubHero — Warm gradient, blobs, WowStatsPills, real CTAs  */
/* ──────────────────────────────────────────────────────────── */

export interface HubHeroProps {
  badgeLabel: string;
  badgeIcon: string;
  badgeColor: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  primaryCTA?: CTA;
  secondaryCTA?: CTA;
  stats?: { label: string; value: string | number; icon: string }[];
  children?: React.ReactNode;
}

export function HubHero({
  badgeLabel,
  badgeIcon,
  badgeColor,
  title,
  subtitle,
  primaryCTA,
  secondaryCTA,
  stats,
  children,
}: HubHeroProps) {
  const navigate = useNavigate();
  const heroStyle = buildHeroStyle(badgeColor);

  const renderCTA = (cta: CTA, isPrimary: boolean) => {
    const handle = () => {
      if (cta.onClick) cta.onClick();
      else if (cta.to) {
        // Hash links scroll to element, real routes navigate
        if (cta.to.startsWith("#")) {
          const id = cta.to.replace("#", "");
          const el = document.getElementById(id);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          navigate(cta.to);
        }
      }
    };
    const baseCls =
      "flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap";

    if (isPrimary) {
      return (
        <button
          key={cta.label}
          onClick={handle}
          className={baseCls}
          style={{ background: badgeColor, color: "var(--color-card)" }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.opacity = "0.88";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.opacity = "1";
          }}
        >
          {cta.icon && <i className={`${cta.icon} text-xs`} />}
          {cta.label}
        </button>
      );
    }
    return (
      <button
        key={cta.label}
        onClick={handle}
        className={`${baseCls} border`}
        style={{
          borderColor: "var(--color-border)",
          color: "var(--color-ink-muted)",
          background: "var(--color-card)",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor =
            "var(--color-border-hover, #c0b9ac)";
          (e.currentTarget as HTMLElement).style.background = "var(--color-card)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor =
            "var(--color-border)";
          (e.currentTarget as HTMLElement).style.background = "var(--color-card)";
        }}
      >
        {cta.icon && <i className={`${cta.icon} text-xs`} />}
        {cta.label}
      </button>
    );
  };

  return (
    <div
      className="relative overflow-hidden"
      style={{
        background: heroStyle.heroBg,
        borderBottom: `1px solid ${heroStyle.borderColor}`,
      }}
    >
      {/* Warm gradient blobs */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: heroStyle.dot1 }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: heroStyle.dot2 }}
      />

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-10 md:py-14 relative">
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-8 lg:gap-12">
          {/* Left: badge + title + subtitle + CTAs */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-3">
              <span
                className="text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full border"
                style={{
                  background: `${badgeColor}12`,
                  borderColor: `${badgeColor}40`,
                  color: badgeColor,
                }}
              >
                <i className={`${badgeIcon} mr-1 text-[9px]`} />
                {badgeLabel}
              </span>
            </div>
            <h1
              className="text-3xl md:text-4xl font-black mb-3 leading-tight"
              style={{ color: "var(--color-ink)" }}
            >
              {title}
            </h1>
            {subtitle && (
              <p
                className="text-sm md:text-base max-w-xl leading-relaxed"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {subtitle}
              </p>
            )}

            {/* CTAs */}
            {(primaryCTA || secondaryCTA) && (
              <div className="flex flex-wrap gap-3 mt-6">
                {primaryCTA && renderCTA(primaryCTA, true)}
                {secondaryCTA && renderCTA(secondaryCTA, false)}
              </div>
            )}

            {children}
          </div>

          {/* Right: WowStatsPills */}
          {stats && stats.length > 0 && (
            <div className="w-full lg:w-auto lg:min-w-[320px] flex-shrink-0">
              <WowStatsPills
                stats={stats.map((s) => ({ ...s, value: String(s.value) }))}
                hubColor={badgeColor}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────── */
/*  2. ContentHero                                             */
/* ──────────────────────────────────────────────────────────── */

export interface ContentHeroProps {
  breadcrumbs?: { label: string; to?: string }[];
  title: string;
  subtitle?: string;
  badge?: { label: string; color?: string; icon?: string };
  children?: React.ReactNode;
}

export function ContentHero({ breadcrumbs, title, subtitle, badge, children }: ContentHeroProps) {
  return (
    <div className="border-b" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-10">
        {/* Breadcrumbs */}
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1.5 mb-4 flex-wrap" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, i) => (
              <React.Fragment key={i}>
                {i > 0 && (
                  <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
                )}
                {crumb.to ? (
                  <Link
                    to={crumb.to}
                    className="text-[10px] font-semibold uppercase tracking-wider transition-colors hover:underline"
                    style={{ color: "var(--color-ink-muted)" }}
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        {/* Badge */}
        {badge && (
          <div className="flex items-center gap-2 mb-3">
            <span
              className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border"
              style={{ background: `${badge.color ?? "var(--color-learn)"}12`, borderColor: `${badge.color ?? "var(--color-learn)"}30`, color: badge.color ?? "var(--color-learn)" }}
            >
              {badge.icon && <i className={`${badge.icon} mr-1 text-[9px]`} />}
              {badge.label}
            </span>
          </div>
        )}

        {/* Title + subtitle */}
        <h1 className="text-2xl md:text-3xl font-black mb-2" style={{ color: "var(--color-ink)" }}>
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm max-w-2xl leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {subtitle}
          </p>
        )}

        {children}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────── */
/*  3. ToolHero                                                */
/* ──────────────────────────────────────────────────────────── */

export interface ToolHeroProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  tabs?: { id: string; label: string; icon?: string }[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  accentColor?: string;
  badge?: { label: string; color?: string; icon?: string };
}

export function ToolHero({
  title,
  subtitle,
  backTo,
  backLabel,
  tabs,
  activeTab,
  onTabChange,
  accentColor = "var(--color-learn)",
  badge,
}: ToolHeroProps) {
  const navigate = useNavigate();

  return (
    <div className="border-b" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-5 md:py-6">
        {/* Back button */}
        {backTo && (
          <button
            onClick={() => navigate(backTo)}
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider mb-3 transition-colors cursor-pointer"
            style={{ color: "var(--color-ink-muted)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accentColor; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
          >
            <i className="ri-arrow-left-line text-xs" />
            {backLabel ?? "Back"}
          </button>
        )}

        {/* Badge */}
        {badge && (
          <div className="flex items-center gap-2 mb-2">
            <span
              className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border"
              style={{ background: `${badge.color ?? accentColor}12`, borderColor: `${badge.color ?? accentColor}30`, color: badge.color ?? accentColor }}
            >
              {badge.icon && <i className={`${badge.icon} mr-1 text-[9px]`} />}
              {badge.label}
            </span>
          </div>
        )}

        {/* Title + subtitle */}
        <h1 className="text-xl md:text-2xl font-black" style={{ color: "var(--color-ink)" }}>
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm mt-1 max-w-xl" style={{ color: "var(--color-ink-muted)" }}>
            {subtitle}
          </p>
        )}

        {/* Tabs */}
        {tabs && tabs.length > 0 && onTabChange && (
          <div className="flex items-center gap-1 mt-4 overflow-x-auto">
            {tabs.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  onClick={() => onTabChange(tab.id)}
                  role="tab"
                  aria-selected={isActive}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
                  style={
                    isActive
                      ? { background: `${accentColor}12`, color: accentColor, border: `1px solid ${accentColor}30` }
                      : { background: "transparent", color: "var(--color-ink-muted)", border: "1px solid transparent" }
                  }
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLElement).style.background = "var(--color-card)";
                      (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                      (e.currentTarget as HTMLElement).style.borderColor = "transparent";
                    }
                  }}
                >
                  {tab.icon && <i className={`${tab.icon} text-xs`} />}
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
