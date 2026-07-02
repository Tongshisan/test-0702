import { useState } from "react";
import { Link } from "react-router-dom";
import { useRegion } from "@/hooks/useRegion";
import { useUserTier } from "@/hooks/useUserTier";
import { TIER_CONFIG } from "@/components/feature/TierBadge";

interface FooterProps {
  variant?: "full" | "minimal";
}

export default function Footer({ variant = "full" }: FooterProps) {
  const year = new Date().getFullYear();
  const region = useRegion();
  const { tier } = useUserTier();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const tierConfig = tier && tier !== "scout" ? TIER_CONFIG[tier] : null;
  const regionLabel = region.regionCode !== "GLOBAL" ? region.regionCode : null;

  // ── Minimal variant (workspace pages) ─────────────────────────────────────
  if (variant === "minimal") {
    return (
      <footer className="py-8 px-4" style={{ background: "var(--color-surface)", borderTop: "1px solid var(--color-border-light)" }}>
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium" style={{ color: "var(--color-ink-faint)" }}>
              &copy; {year} DIY Off-Grid Advisor
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="text-xs font-medium hover:underline cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>Privacy</Link>
            <Link to="/terms" className="text-xs font-medium hover:underline cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>Terms</Link>
            <Link to="/support-hub" className="text-xs font-medium hover:underline cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>Support</Link>
          </div>
        </div>
      </footer>
    );
  }

  // ── Full variant — dark, regional, compact ───────────────────────────────
  const learnLinks = [
    { label: "Electrical 101", href: "/electrical-basics" },
    { label: "Deep Dive", href: "/electrical-deep-dive" },
    { label: "Guides", href: "/guides" },
    { label: "Glossary", href: "/glossary" },
    { label: "FAQ", href: "/faq" },
    { label: "Troubleshooting", href: "/troubleshooting" },
  ];

  const toolLinks = [
    { label: "Load Planner", href: "/rigs" },
    { label: "Cable Checker", href: "/cable-checker" },
    { label: "MPPT Sizer", href: "/mppt-sizer" },
    { label: "Panel Checker", href: "/panel-checker" },
    { label: "Wire Guide", href: "/installation" },
    { label: "Live Monitoring", href: "/live-monitoring" },
  ];

  const companyLinks = [
    { label: "About", href: "/about" },
    { label: "Pricing", href: "/pricing" },
    { label: "Roadmap", href: "/roadmap" },
    { label: "Changelog", href: "/changelog" },
    { label: "Contribute", href: "/contribute" },
  ];

  const legalLinks = [
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
    { label: "Security", href: "/security" },
  ];

  const socials = [
    { icon: "ri-youtube-line", href: "#", label: "YouTube" },
    { icon: "ri-instagram-line", href: "#", label: "Instagram" },
    { icon: "ri-twitter-x-line", href: "#", label: "X / Twitter" },
    { icon: "ri-facebook-circle-line", href: "#", label: "Facebook" },
  ];

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer className="px-4 pt-12 pb-8 bg-foreground-950 text-background-50">
      <div className="max-w-6xl mx-auto">
        {/* Link grid */}
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 mb-10">
          {/* Learn */}
          <div className="min-w-[100px] flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-foreground-500">
              Learn
            </p>
            <ul className="flex flex-col gap-2">
              {learnLinks.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    className="text-xs transition-colors cursor-pointer hover:text-background-50 text-foreground-400"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Tools */}
          <div className="min-w-[100px] flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-foreground-500">
              Tools
            </p>
            <ul className="flex flex-col gap-2">
              {toolLinks.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    className="text-xs transition-colors cursor-pointer hover:text-background-50 text-foreground-400"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div className="min-w-[100px] flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-foreground-500">
              Company
            </p>
            <ul className="flex flex-col gap-2">
              {companyLinks.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    className="text-xs transition-colors cursor-pointer hover:text-background-50 text-foreground-400"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal + Social */}
          <div className="min-w-[100px] flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-foreground-500">
              Legal
            </p>
            <ul className="flex flex-col gap-2 mb-5">
              {legalLinks.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    className="text-xs transition-colors cursor-pointer hover:text-background-50 text-foreground-400"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  rel="nofollow noopener noreferrer"
                  target="_blank"
                  aria-label={s.label}
                  className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer bg-foreground-800 hover:bg-foreground-700 text-foreground-400 hover:text-background-50"
                >
                  <i className={`${s.icon} text-xs`} />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-foreground-800 pt-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-[11px] text-foreground-500">
            &copy; {year} DIY Off-Grid Advisor
          </span>
          <span className="text-[11px] text-foreground-600">
            Built for off-grid builders, everywhere.
          </span>
        </div>
      </div>
    </footer>
  );
}