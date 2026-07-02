import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import type React from "react";

const ACCENT = "var(--color-learn)";
const ACCENT_HOVER = "color-mix(in srgb, var(--color-learn) 80%, black)";

export default function CtaSection() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { ref: sectionRef, revealed } = useScrollReveal();

  // "See how it works" — for guests show the demo/sample system picker,
  // for logged-in users go straight to My Systems
  const handleSeeDemo = () => {
    if (user) {
      navigate("/rigs");
    } else {
      navigate("/new-rig");
    }
  };

  return (
    <section
      ref={sectionRef as React.RefObject<HTMLElement>}
      className="w-full py-20 relative overflow-hidden"
      style={{
        background: "var(--color-deep)",
        opacity: revealed ? 1 : 0,
        transform: revealed ? "translateY(0)" : "translateY(20px)",
        transition: "opacity 0.7s ease, transform 0.7s ease",
      }}
    >
      {/* Subtle leaf/diamond pattern overlay */}
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M40 0 L48 32 L80 40 L48 48 L40 80 L32 48 L0 40 L32 32 Z' fill='%232d6a4f' fill-opacity='0.5'/%3E%3C/svg%3E")`,
          backgroundSize: "80px 80px",
        }}
      />

      {/* Radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse 60% 60% at 50% 50%, color-mix(in srgb, var(--color-learn) 18%, transparent) 0%, transparent 70%)",
        }}
      />

      <div className="relative max-w-[800px] mx-auto px-6 text-center">
        {/* Badge */}
        <span
          className="inline-flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-full mb-6"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 10%, transparent)",
            border: "1px solid color-mix(in srgb, var(--color-learn) 25%, transparent)",
            color: "color-mix(in srgb, var(--color-learn) 80%, white)",
          }}
        >
          <i className="ri-leaf-line" />
          No credit card needed
        </span>

        <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4 leading-tight">
          From your first idea
          <br />
          to your hundredth sunrise off-grid.
        </h2>
        <p
          className="text-base leading-relaxed mb-6 max-w-lg mx-auto"
          style={{ color: "rgba(255,255,255,0.55)" }}
        >
          Seven pillars. Two foundations. Everything adapts to your rig, your skill level, and your location. And everything you give back makes it better for the next builder.
        </p>

        {/* 7+2 strip */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
          {[
            { label: "Understand It", icon: "ri-book-open-line" },
            { label: "Plan It", icon: "ri-map-pin-line" },
            { label: "Build It", icon: "ri-hammer-line" },
            { label: "Monitor It", icon: "ri-pulse-line" },
            { label: "Live With It", icon: "ri-sun-line" },
            { label: "Connect", icon: "ri-group-line" },
            { label: "Support", icon: "ri-robot-2-line" },
          ].map((p) => (
            <span
              key={p.label}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold"
              style={{
                background: "color-mix(in srgb, var(--color-learn) 10%, transparent)",
                border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)",
                color: "color-mix(in srgb, var(--color-learn) 80%, white)",
              }}
            >
              <i className={`${p.icon} text-xs`} />
              {p.label}
            </span>
          ))}
        </div>

        {/* Split CTA */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-4">
          <button
            onClick={() => user ? navigate("/rigs") : navigate("/new-rig")}
            className="inline-flex items-center justify-center gap-2 text-white font-bold text-sm px-8 py-3.5 rounded-full transition-all cursor-pointer whitespace-nowrap"
            style={{ background: ACCENT, border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = ACCENT_HOVER; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = ACCENT; }}
          >
            <i className="ri-rocket-2-line" />
            Start your rig — free
          </button>
          <Link
            to="/community-rigs"
            className="inline-flex items-center justify-center gap-2 font-semibold text-sm px-8 py-3.5 rounded-full transition-all cursor-pointer whitespace-nowrap"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "rgba(255,255,255,0.7)",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.10)";
              (e.currentTarget as HTMLElement).style.color = "#fff";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)";
              (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.7)";
            }}
          >
            <i className="ri-community-line" />
            Browse community rigs
          </Link>
        </div>

        {/* Foundation callout */}
        <p className="text-xs mb-8" style={{ color: "color-mix(in srgb, var(--color-learn) 50%, white)" }}>
          Underpinned by <span style={{ color: "color-mix(in srgb, var(--color-learn) 80%, white)" }}>Community</span> + <span style={{ color: "color-mix(in srgb, var(--color-learn) 80%, white)" }}>Ask Watt</span> — you&apos;re never building alone
        </p>

        {/* Social proof strip */}
        <div className="flex items-center justify-center gap-6 mt-4 flex-wrap">
          {[
            { icon: "ri-shield-check-line", text: "No credit card required" },
            { icon: "ri-global-line", text: "AU · UK · US · CA" },
            { icon: "ri-robot-2-line", text: "Ask Watt — answers in seconds" },
            { icon: "ri-group-line", text: "10,000+ members" },
          ].map((item) => (
            <div key={item.text} className="flex items-center gap-2">
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${item.icon} text-xs`} style={{ color: "color-mix(in srgb, var(--color-learn) 60%, white)" }} />
              </div>
              <span className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{item.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
