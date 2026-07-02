/**
 * SystemBirthCertificate — Beautiful generated card when build is complete
 *
 * Build name, photo, date, location, key specs — shareable to community + social
 */

import { useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { fireConfetti } from "@/components/feature/CelebrationConfetti";

interface BuildSpec {
  label: string;
  value: string;
  icon: string;
}

interface Props {
  buildName: string;
  buildType: string;
  location?: string;
  date: string;
  specs: BuildSpec[];
  onDismiss?: () => void;
}

export default function SystemBirthCertificate({ buildName, buildType, location, date, specs, onDismiss }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  // Trigger confetti on mount
  useState(() => {
    fireConfetti();
  });

  const handleCopy = useCallback(() => {
    const text = `
🎉 I just built my off-grid system!

${buildName}
${buildType}${location ? ` · ${location}` : ""}

${specs.map((s) => `${s.label}: ${s.value}`).join("\n")}

Built with DIY Off-Grid Advisor
    `.trim();
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  }, [buildName, buildType, location, specs]);

  const handleShareCommunity = () => {
    setShared(true);
    setTimeout(() => {
      navigate("/community-hub");
    }, 800);
  };

  const handleShareSocial = () => {
    const text = `I just built my off-grid system: ${buildName} — ${specs.map((s) => `${s.label}: ${s.value}`).join(", ")}`;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center" style={{ background: "rgba(28,43,30,0.7)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-md mx-4">
        {/* Certificate card */}
        <div
          ref={cardRef}
          className="rounded-3xl overflow-hidden border-2"
          style={{
            background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a35 50%, #1c2b1e 100%)",
            borderColor: "var(--color-build)",
            boxShadow: "0 24px 64px color-mix(in srgb, #000 40%, transparent)",
          }}
        >
          {/* Top decorative strip */}
          <div className="h-2" style={{ background: "linear-gradient(90deg, var(--color-build), var(--color-learn), var(--color-connect), var(--color-premium))" }} />

          <div className="p-8 text-center">
            {/* Badge */}
            <div
              className="inline-flex items-center gap-2 text-[10px] font-black px-4 py-1.5 rounded-full tracking-widest uppercase mb-5"
              style={{ background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e" }}
            >
              <i className="ri-verified-badge-line" />
              System Birth Certificate
            </div>

            {/* Build name */}
            <h2 className="text-2xl font-black text-white mb-1">{buildName}</h2>
            <p className="text-sm text-white/50 mb-6">
              {buildType}
              {location && (
                <>
                  {" · "}
                  <span className="text-white/40">
                    <i className="ri-map-pin-line text-xs mr-1" />
                    {location}
                  </span>
                </>
              )}
            </p>

            {/* Date */}
            <div className="flex items-center justify-center gap-2 mb-6">
              <div className="h-px flex-1" style={{ background: "rgba(255,255,255,0.1)" }} />
              <span className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                <i className="ri-calendar-line text-[9px] mr-1" />
                {new Date(date).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}
              </span>
              <div className="h-px flex-1" style={{ background: "rgba(255,255,255,0.1)" }} />
            </div>

            {/* Specs grid */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              {specs.map((spec) => (
                <div
                  key={spec.label}
                  className="p-3 rounded-xl text-left"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <i className={`${spec.icon} text-[10px]`} style={{ color: "rgba(255,255,255,0.3)" }} />
                    <span className="text-[9px] font-bold uppercase tracking-widest text-white/30">{spec.label}</span>
                  </div>
                  <p className="text-sm font-bold text-white/80">{spec.value}</p>
                </div>
              ))}
            </div>

            {/* Footer quote */}
            <p className="text-xs italic text-white/30 mb-6">
              "From first wire to first power-up — built with confidence."
            </p>

            {/* Actions */}
            <div className="flex flex-col gap-2.5">
              <button
                onClick={handleShareCommunity}
                className="w-full flex items-center justify-center gap-2 text-white text-sm font-bold px-5 py-3 rounded-xl cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "var(--color-build)" }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.88"; }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
              >
                {shared ? (
                  <><i className="ri-check-line" /> Shared to Community!</>
                ) : (
                  <><i className="ri-share-line" /> Share to Community</>
                )}
              </button>

              <div className="flex gap-2.5">
                <button
                  onClick={handleCopy}
                  className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-xl cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.6)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "rgba(255,255,255,0.8)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; e.currentTarget.style.color = "rgba(255,255,255,0.6)"; }}
                >
                  <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
                  {copied ? "Copied!" : "Copy Text"}
                </button>
                <button
                  onClick={handleShareSocial}
                  className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-xl cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.6)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "rgba(255,255,255,0.8)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; e.currentTarget.style.color = "rgba(255,255,255,0.6)"; }}
                >
                  <i className="ri-twitter-x-line" />
                  Share on X
                </button>
              </div>

              <button
                onClick={onDismiss}
                className="text-[10px] font-semibold text-white/25 hover:text-white/40 transition-colors cursor-pointer"
              >
                Skip for now
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}