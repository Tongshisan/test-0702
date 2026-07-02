import { type ReactNode } from "react";
import WowStatsPills from "@/components/feature/WowStatsPills";

interface Stat {
  label: string;
  value: string;
  icon: string;
}

interface CTA {
  label: string;
  onClick?: () => void;
  icon?: string;
  variant?: "primary" | "secondary";
}

interface TryItHeroProps {
  badgeLabel: string;
  badgeIcon: string;
  badgeColor: string;
  title: ReactNode;
  subtitle: string;
  imageUrl?: string;
  primaryCTA?: CTA;
  secondaryCTA?: CTA;
  stats?: Stat[];
}

export default function TryItHero({
  badgeLabel,
  badgeIcon,
  badgeColor,
  title,
  subtitle,
  imageUrl,
  primaryCTA,
  secondaryCTA,
  stats,
}: TryItHeroProps) {
  return (
    <section className="relative overflow-hidden">
      {/* Background image + dark overlay — EXACTLY like LearnHero */}
      <div className="absolute inset-0">
        <img
          src={imageUrl ?? "https://readdy.ai/api/search-image?query=cinematic%20aerial%20photograph%20of%20diverse%20global%20landscapes%20collaged%20softly%20together%20Australian%20red%20earth%20European%20green%20hills%20American%20desert%20canyons%20New%20Zealand%20alpine%20lakes%20warm%20golden%20hour%20light%20unifying%20all%20regions%20travel%20photography%20editorial%20quality%20muted%20sophisticated%20color%20palette%20with%20no%20text%20no%20logos&width=1920&height=1080&seq=tryit-hero-default&orientation=landscape"}
          alt=""
          className="w-full h-full object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/65" />
      </div>

      {/* Content — EXACTLY like LearnHero layout */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 md:px-6 pt-16 pb-10">
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-8 lg:gap-14">
          {/* Left: badge + title + subtitle + CTAs */}
          <div className="flex-1 min-w-0">
            {/* Badge */}
            <div
              className="inline-flex items-center gap-2 rounded-full px-3 py-1 mb-3 border"
              style={{
                background: `${badgeColor}20`,
                borderColor: `${badgeColor}40`,
              }}
            >
              <i className={`${badgeIcon} text-xs`} style={{ color: badgeColor }} />
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: badgeColor }}>
                {badgeLabel}
              </span>
            </div>

            {/* Title */}
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-black text-white mb-3 leading-tight">
              {title}
            </h1>

            {/* Subtitle */}
            <p className="text-white/70 text-sm md:text-base max-w-lg leading-relaxed">
              {subtitle}
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap gap-3 mt-7">
              {primaryCTA && (
                <button
                  onClick={primaryCTA.onClick}
                  className="flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap hover:brightness-110"
                  style={{ background: badgeColor }}
                >
                  {primaryCTA.icon && (
                    <i className={`${primaryCTA.icon} text-xs`} />
                  )}
                  {primaryCTA.label}
                </button>
              )}
              {secondaryCTA && (
                <button
                  onClick={secondaryCTA.onClick}
                  className="flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold border transition-all cursor-pointer whitespace-nowrap hover:bg-white/10"
                  style={{
                    borderColor: "rgba(255,255,255,0.25)",
                    color: "#ffffff",
                    background: "transparent",
                  }}
                >
                  {secondaryCTA.icon && (
                    <i className={`${secondaryCTA.icon} text-xs`} />
                  )}
                  {secondaryCTA.label}
                </button>
              )}
            </div>
          </div>

          {/* Right: WowStatsPills */}
          {stats && stats.length > 0 && (
            <div className="w-full lg:w-auto lg:min-w-[320px] flex-shrink-0">
              <WowStatsPills
                stats={stats.map((s) => ({ ...s, value: s.value }))}
                hubColor={badgeColor}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
