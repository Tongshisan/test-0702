import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePageStatus } from "@/hooks/usePageStatus";
import Footer from "@/pages/home/components/Footer";

interface PageGateProps {
  featureId: string;
  children: React.ReactNode;
}

/**
 * Wraps a page and shows a Coming Soon or Maintenance screen
 * if the feature is not yet live. Admins always see the real page.
 *
 * Usage:
 *   export default function MyPage() {
 *     return (
 *       <PageGate featureId="my-feature">
 *         <MyPageContent />
 *       </PageGate>
 *     );
 *   }
 */
export default function PageGate({ featureId, children }: PageGateProps) {
  const { status, label, maintenanceMessage, loading, isGated } = usePageStatus(featureId);

  // While loading, render children immediately — avoids flash of gate screen
  // for pages that are live (the common case)
  if (loading) return <>{children}</>;

  // Not gated — render normally
  if (!isGated) return <>{children}</>;

  if (status === "maintenance") {
    return <MaintenanceScreen label={label} message={maintenanceMessage} />;
  }

  return <ComingSoonScreen label={label} />;
}

// ── Coming Soon screen ────────────────────────────────────────────────────────

function ComingSoonScreen({ label }: { label: string }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#f8f6f1" }}>
      <div className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="max-w-lg w-full text-center">
          {/* Icon */}
          <div className="w-20 h-20 flex items-center justify-center rounded-3xl mx-auto mb-8" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)" }}>
            <i className="ri-time-line text-4xl" style={{ color: "var(--color-learn)" }} />
          </div>

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold mb-6" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-learn)" }}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-learn)" }} />
            Coming Soon
          </div>

          <h1 className="text-3xl font-black mb-4" style={{ color: "var(--color-ink)" }}>
            {label || "This feature"} is on its way
          </h1>

          <p className="text-base leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
            We&apos;re putting the finishing touches on this one. It&apos;ll be worth the wait — check back soon or explore what&apos;s already live below.
          </p>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => navigate(-1)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "var(--color-learn)", color: "#ffffff" }}
              onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.opacity = "0.85"}
              onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.opacity = "1"}
            >
              <i className="ri-arrow-left-line" />
              Go Back
            </button>
            <button
              onClick={() => navigate("/")}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-learn)" }}
            >
              <i className="ri-home-line" />
              Home
            </button>
          </div>

          {/* What's live */}
          <div className="mt-14 pt-10" style={{ borderTop: "1px solid #e0dbd0" }}>
            <p className="text-xs font-bold uppercase tracking-widest mb-6" style={{ color: "#a0b0a4" }}>Available right now</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { icon: "ri-plug-2-line", label: "Load Planner", path: "/rigs" },
                { icon: "ri-tools-line", label: "My Rigs", path: "/rigs" },
                { icon: "ri-map-pin-line", label: "Trip Planner", path: "/trip-planner" },
                { icon: "ri-git-branch-line", label: "Cable Checker", path: "/cable-checker" },
                { icon: "ri-question-answer-line", label: "Community", path: "/community" },
                { icon: "ri-book-open-line", label: "Learn", path: "/electrical-basics" },
              ].map((item) => (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl cursor-pointer transition-all text-center"
                  style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
                  onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.borderColor = "color-mix(in srgb, var(--color-learn) 30%, transparent)"}
                  onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"}
                >
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)" }}>
                    <i className={`${item.icon} text-base`} style={{ color: "var(--color-learn)" }} />
                  </div>
                  <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}

// ── Maintenance screen ────────────────────────────────────────────────────────

function MaintenanceScreen({ label, message }: { label: string; message: string | null }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#f8f6f1" }}>
      <div className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="max-w-lg w-full text-center">
          {/* Icon */}
          <div className="w-20 h-20 flex items-center justify-center rounded-3xl mx-auto mb-8" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.2)" }}>
            <i className="ri-tools-line text-4xl" style={{ color: "#e8a020" }} />
          </div>

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold mb-6" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.2)", color: "#e8a020" }}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#e8a020" }} />
            Under Maintenance
          </div>

          <h1 className="text-3xl font-black mb-4" style={{ color: "var(--color-ink)" }}>
            {label || "This page"} is being updated
          </h1>

          <p className="text-base leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
            We&apos;re making some improvements. This won&apos;t take long — check back in a few minutes.
          </p>

          {message && (
            <div className="mb-8 px-5 py-4 rounded-xl text-sm text-left leading-relaxed" style={{ background: "rgba(232,160,32,0.06)", border: "1px solid rgba(232,160,32,0.2)", color: "#6b7c6e" }}>
              <i className="ri-information-line mr-2" style={{ color: "#e8a020" }} />
              {message}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => navigate(-1)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "#e8a020", color: "#ffffff" }}
            >
              <i className="ri-arrow-left-line" />
              Go Back
            </button>
            <button
              onClick={() => navigate("/")}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.2)", color: "#e8a020" }}
            >
              <i className="ri-home-line" />
              Home
            </button>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}