import { useEffect, useRef, useState } from "react";
import { useEscClose } from "@/hooks/useEscClose";
import { useIsMobile } from "@/hooks/useMediaQuery";
import Portal from "@/components/base/Portal";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface HelpStep {
  num: string;
  title: string;
  desc: string;
  icon?: string;
}

export interface HelpTip {
  icon: string;
  text: string;
  type?: "info" | "warning" | "success";
}

export interface HelpImage {
  src: string;
  alt: string;
  caption?: string;
}

export interface PageHelpContent {
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  overview: string;
  steps: HelpStep[];
  tips?: HelpTip[];
  images?: HelpImage[];
  relatedLinks?: { label: string; to: string; icon: string }[];
}

interface PageHelpDrawerProps {
  open: boolean;
  onClose: () => void;
  content: PageHelpContent;
}

// ── Drawer ────────────────────────────────────────────────────────────────────

export default function PageHelpDrawer({ open, onClose, content }: PageHelpDrawerProps) {
  useEscClose(onClose, { enabled: open });
  const isMobile = useIsMobile();
  const drawerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Lock body scroll when open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  // Scroll content to top every time drawer opens
  useEffect(() => {
    if (open && contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [open]);

  return (
    <Portal>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-[299] bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />

      {/* Drawer panel — side on desktop, bottom sheet on mobile */}
      <div
        ref={drawerRef}
        className={`fixed z-[300] flex flex-col transition-transform duration-300 ease-out ${
          isMobile
            ? `bottom-0 left-0 right-0 max-h-[85vh] rounded-t-2xl border-t ${open ? "translate-y-0" : "translate-y-full"}`
            : `top-0 right-0 h-full w-full max-w-[480px] border-l ${open ? "translate-x-0" : "translate-x-full"}`
        }`}
        style={{
          background: "var(--color-card)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        {/* Drag handle — mobile only */}
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "var(--color-surface-border)" }} />
          </div>
        )}
        {/* Header — uses accent color from content.color */}
        <div
          className="flex items-start gap-4 px-6 py-5 flex-shrink-0 border-b"
          style={{
            borderColor: "var(--color-surface-border)",
            background: `color-mix(in srgb, ${content.color} 6%, var(--color-card))`,
          }}
        >
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{
              background: `color-mix(in srgb, ${content.color} 15%, var(--color-surface-alt))`,
              border: `1px solid color-mix(in srgb, ${content.color} 25%, var(--color-surface-border))`,
            }}
          >
            <i className={`${content.icon} text-lg`} style={{ color: content.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span
                className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full"
                style={{
                  background: `color-mix(in srgb, ${content.color} 12%, var(--color-surface-alt))`,
                  color: content.color,
                }}
              >
                How to use this page
              </span>
            </div>
            <h2 className="text-base font-bold leading-snug" style={{ color: "var(--color-ink)" }}>{content.title}</h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{content.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-all cursor-pointer flex-shrink-0"
            style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-alt)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-7" ref={contentRef}>

            {/* Overview */}
            <div>
              <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{content.overview}</p>
            </div>

            {/* Images */}
            {content.images && content.images.length > 0 && (
              <div className="space-y-3">
                {content.images.map((img) => (
                  <div key={img.src} className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--color-surface-border)" }}>
                    <img src={img.src} alt={img.alt} className="w-full object-cover object-top" style={{ maxHeight: "200px" }} />
                    {img.caption && (
                      <div className="px-3 py-2 border-t" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
                        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{img.caption}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Steps */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>How to use it</p>
              <div className="space-y-3">
                {content.steps.map((step, i) => (
                  <div key={step.num} className="flex gap-3">
                    <div className="flex flex-col items-center flex-shrink-0">
                      <div
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-[10px] font-black flex-shrink-0"
                        style={{
                          background: `color-mix(in srgb, ${content.color} 12%, var(--color-surface-alt))`,
                          border: `1px solid color-mix(in srgb, ${content.color} 25%, var(--color-surface-border))`,
                          color: content.color,
                        }}
                      >
                        {step.num}
                      </div>
                      {i < content.steps.length - 1 && (
                        <div className="w-px flex-1 mt-1.5" style={{ background: `color-mix(in srgb, ${content.color} 25%, var(--color-surface-border))`, minHeight: "12px" }} />
                      )}
                    </div>
                    <div className="flex-1 pb-3">
                      <div className="flex items-center gap-2 mb-1">
                        {step.icon && <i className={`${step.icon} text-xs`} style={{ color: content.color }} />}
                        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{step.title}</p>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tips */}
            {content.tips && content.tips.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Tips &amp; things to know</p>
                <div className="space-y-2">
                  {content.tips.map((tip, i) => {
                    const tipBg = tip.type === "warning"
                      ? "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface-alt))"
                      : tip.type === "success"
                        ? "color-mix(in srgb, var(--color-success) 8%, var(--color-surface-alt))"
                        : "var(--color-surface-alt)";
                    const tipBorder = tip.type === "warning"
                      ? "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-surface-border))"
                      : tip.type === "success"
                        ? "1px solid color-mix(in srgb, var(--color-success) 20%, var(--color-surface-border))"
                        : "1px solid var(--color-surface-border)";
                    const tipIconColor = tip.type === "warning"
                      ? "var(--color-warning)"
                      : tip.type === "success"
                        ? "var(--color-success)"
                        : "var(--color-ink-faint)";
                    return (
                      <div key={i} className="flex items-start gap-3 rounded-xl px-4 py-3" style={{ background: tipBg, border: tipBorder }}>
                        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <i className={`${tip.icon} text-xs`} style={{ color: tipIconColor }} />
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{tip.text}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Related links */}
            {content.relatedLinks && content.relatedLinks.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Related pages</p>
                <div className="space-y-1.5">
                  {content.relatedLinks.map((link) => (
                    <a
                      key={link.to}
                      href={link.to}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all cursor-pointer border"
                      style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${content.color} 30%, var(--color-surface-border))`; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)"; }}
                    >
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${content.color} 10%, var(--color-surface-alt))` }}>
                        <i className={`${link.icon} text-xs`} style={{ color: content.color }} />
                      </div>
                      <span className="text-sm flex-1" style={{ color: "var(--color-ink-muted)" }}>{link.label}</span>
                      <i className="ri-arrow-right-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Cross-links */}
            <div className="pt-2 pb-4 space-y-2">
              <a
                href="/site-guide"
                className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl transition-all cursor-pointer text-sm border"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
              >
                <i className="ri-map-2-line text-xs" />
                View full site guide
                <i className="ri-arrow-right-line text-xs" />
              </a>
              <a
                href="/site-guide"
                className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl transition-all cursor-pointer text-sm border"
                style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
              >
                <i className="ri-sparkling-line text-xs" />
                Ask AI assistant
                <i className="ri-arrow-right-line text-xs" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}

// ── Help button ──────────────────────────────────────────────────────────────

interface HelpButtonProps {
  onClick: () => void;
  color?: string;
  size?: "sm" | "md";
}

export function HelpButton({ onClick, color = "var(--color-build)", size = "sm" }: HelpButtonProps) {
  const sizeClasses = size === "sm" ? "w-7 h-7 text-xs" : "w-9 h-9 text-sm";
  return (
    <button
      onClick={onClick}
      title="How to use this page"
      className={`${sizeClasses} flex items-center justify-center rounded-lg border transition-all cursor-pointer whitespace-nowrap`}
      style={{
        background: `color-mix(in srgb, ${color} 10%, var(--color-surface-alt))`,
        borderColor: `color-mix(in srgb, ${color} 20%, var(--color-surface-border))`,
        color: `color-mix(in srgb, ${color} 80%, var(--color-ink-faint))`,
      }}
    >
      <i className="ri-question-line" />
    </button>
  );
}