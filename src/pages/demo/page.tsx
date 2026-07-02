import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { useAuth } from "@/contexts/AuthContext";
import PageSEO from "@/components/base/PageSEO";
import { safeParseJson } from "@/lib/safeStorage";

// ── Analytics helpers ─────────────────────────────────────────────────────────

function trackDemoEvent(event: string, meta?: Record<string, unknown>) {
  try {
    const key = "offgrid_demo_analytics";
    const existing = safeParseJson(localStorage.getItem(key), [] as unknown[]);
    existing.push({ event, ts: new Date().toISOString(), ...meta });
    localStorage.setItem(key, JSON.stringify(existing.slice(-50)));
  } catch { /* noop */ }
}

// ── Upgrade CTA Banner ────────────────────────────────────────────────────────

function UpgradeCTABanner({ onDismiss }: { onDismiss: () => void }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleCTA = () => {
    trackDemoEvent("demo_upgrade_cta_clicked", { destination: user ? "/my-systems" : "/signup" });
    navigate(user ? "/rigs" : "/signup");
  };

  return (
    <div className="relative rounded-2xl p-6 md:p-8 overflow-hidden" style={{ background: "linear-gradient(135deg, #f0ece4, #fff)", border: "1px solid #d6cfc4" }}>
      <button
        onClick={onDismiss}
        className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
        style={{ color: "#9aab9d" }}
      >
        <i className="ri-close-line text-sm" />
      </button>

      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center gap-6">
        {/* Icon */}
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.2)" }}>
          <i className="ri-rocket-2-line text-2xl" style={{ color: "var(--color-warning)" }} />
        </div>

        {/* Text */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full" style={{ color: "var(--color-learn)", background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}>Ready to build yours?</span>
          </div>
          <h3 className="text-xl font-black mb-1.5" style={{ color: "#1c2b1e" }}>
            That was the demo — now build your real system
          </h3>
          <p className="text-sm leading-relaxed max-w-lg" style={{ color: "#6b7c6e" }}>
            Everything you just saw works with your actual components, your location, and your real loads. Takes about 10 minutes to set up. No credit card needed.
          </p>

          {/* Social proof */}
          <div className="flex items-center gap-4 mt-3 flex-wrap">
            {[
              { icon: "ri-user-line", text: "Free to start" },
              { icon: "ri-time-line", text: "10 min setup" },
              { icon: "ri-shield-check-line", text: "No credit card" },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-1.5 text-xs" style={{ color: "#9aab9d" }}>
                <i className={`${item.icon} text-[10px]`} />
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CTAs */}
        <div className="flex flex-col gap-2.5 flex-shrink-0">
          <button
            onClick={handleCTA}
            className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-black text-white transition-colors cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-warning)" }}
          >
            <i className="ri-add-circle-line" />
            {user ? "Build My System" : "Get Started Free"}
          </button>
          <button
            onClick={() => { trackDemoEvent("demo_sample_build_clicked"); navigate("/rigs"); }}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
            style={{ border: "1px solid #d6cfc4", color: "#6b7c6e" }}
          >
            <i className="ri-stack-line text-xs" />
            Or explore a sample build first
          </button>
        </div>
      </div>
    </div>
  );
}

// ── What you can do strip ─────────────────────────────────────────────────────

function FeatureStrip() {
  const navigate = useNavigate();
  const features = [
    { icon: "ri-car-line", color: "var(--color-warning)", label: "My Systems", sub: "Create & manage your rig", to: "/my-systems" },
    { icon: "ri-plug-2-line", color: "var(--color-success)", label: "Load Planner", sub: "Calculate daily Wh usage", to: "/rigs" },
    { icon: "ri-stack-line", color: "#a78bfa", label: "Component Wizard", sub: "Size every component", to: "/component-wizard" },
    { icon: "ri-road-map-line", color: "#38bdf8", label: "Trip Mode", sub: "Will my system cope?", to: "/trip-mode" },
    { icon: "ri-community-line", color: "#f59e0b", label: "Community Builds", sub: "Browse real builds", to: "/community-rigs" },
    { icon: "ri-git-branch-line", color: "#10b981", label: "Cable Checker", sub: "AWG/mm² + fuse sizing", to: "/cable-checker" },
  ];

  return (
    <div className="mt-8">
      <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: "#9aab9d" }}>Everything included — free to start</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {features.map((f) => (
          <button
            key={f.label}
            onClick={() => { trackDemoEvent("demo_feature_explore_clicked", { feature: f.label }); navigate(f.to); }}
            className="flex flex-col items-center gap-2 p-4 rounded-xl transition-all cursor-pointer group text-center"
            style={{ background: "#fff", border: "1px solid #e0dbd0" }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${f.color}15`, border: `1px solid ${f.color}25` }}>
              <i className={`${f.icon} text-base`} style={{ color: f.color }} />
            </div>
            <div>
              <p className="text-xs font-bold leading-tight" style={{ color: "#1c2b1e" }}>{f.label}</p>
              <p className="text-[9px] mt-0.5 leading-tight" style={{ color: "#9aab9d" }}>{f.sub}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function DemoPage() {
  const navigate = useNavigate();
  const [showCTA, setShowCTA] = useState(false);
  const [ctaDismissed, setCtaDismissed] = useState(false);

  useEffect(() => {
    trackDemoEvent("demo_page_viewed");
    const timer = setTimeout(() => setShowCTA(true), 30000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    try {
      const events = safeParseJson(localStorage.getItem("offgrid_demo_analytics"), [] as { event: string }[]);
      const prevViews = events.filter((e) => e.event === "demo_page_viewed").length;
      if (prevViews > 1) setShowCTA(true);
    } catch { /* noop */ }
  }, []);

  return (
    <PageShell seoTitle="Demo — See Off-Grid Solar Advisor in Action | DIY Off-Grid Advisor" seoDescription="Explore a fully-loaded sample off-grid solar system." seoKeywords="off-grid solar demo, solar system design demo, DIY solar planner demo" canonical="/demo">
      <main>
        {/* Demo hero section */}
        <div className="relative py-16 px-6 overflow-hidden" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderBottom: "1px solid #e0dbd0" }}>
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold mb-5" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-learn)" }}>
              <i className="ri-play-circle-line" />
              Interactive Demo
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold mb-4 leading-tight" style={{ color: "#1c2b1e" }}>
              See Off-Grid Advisor in action
            </h1>
            <p className="text-sm max-w-xl mx-auto leading-relaxed mb-8" style={{ color: "#6b7c6e" }}>
              Explore a fully-loaded sample system — health score, component wizard, load calculator, and more. No signup required.
            </p>
            <button
              onClick={() => { trackDemoEvent("demo_try_sample_clicked"); navigate("/new-rig"); }}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#1e4d38"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#2d6a4f"; }}
            >
              <i className="ri-eye-line" />
              Try a sample system — no signup
            </button>
          </div>
        </div>

        {/* Post-demo content */}
        <div className="max-w-5xl mx-auto px-6 pb-16">
          {showCTA && !ctaDismissed && (
            <div className="mt-8 animate-[fadeIn_0.4s_ease]">
              <UpgradeCTABanner onDismiss={() => { setCtaDismissed(true); trackDemoEvent("demo_upgrade_cta_dismissed"); }} />
            </div>
          )}
          <FeatureStrip />
        </div>
      </main>
    </PageShell>
  );
}
