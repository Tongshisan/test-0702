/**
 * Guest Preview Dashboard — The critical post-wizard landing page
 *
 * Shows guest wizard results in a rich preview with locked feature teasers.
 * Soft signup nudge instead of a hard wall. This is where guest → signup
 * conversion happens.
 */

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { useCountUp } from "@/hooks/useCountUp";
import { safeParseJson } from "@/lib/safeStorage";

interface GuestPreview {
  name: string;
  type: string;
  region: { label: string; country: string; lat: number; lon: number; sunHours: number } | null;
  season: string[];
  loads: { id: string; label: string; watts: number; hours: number; isAc: boolean }[];
  sizing: { batteryAh: number; solarW: number; dailyWh: number; sunHours: number };
}

const GUEST_PREVIEW_KEY = "watt_preview_data";
const GUEST_REGION_KEY = "guest_region";

function AnimatedMetric({ value, unit, label, color, delay = 0 }: { value: number; unit: string; label: string; color: string; delay?: number }) {
  const animated = useCountUp(value, 1200, delay);
  return (
    <div className="rounded-2xl p-4 md:p-5 border" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${color}12` }}>
          <i className="ri-battery-line text-sm" style={{ color }} />
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>{label}</span>
      </div>
      <p className="text-2xl md:text-3xl font-black" style={{ color: "#1c2b1e" }}>
        {animated}
        <span className="text-base md:text-lg font-bold ml-0.5" style={{ color: "#a0a89e" }}>{unit}</span>
      </p>
    </div>
  );
}

/** Locked feature teaser card */
function LockedFeature({ icon, title, description, cta, color }: { icon: string; title: string; description: string; cta: string; color: string }) {
  return (
    <div className="rounded-xl border p-4 flex items-start gap-3 opacity-60 hover:opacity-80 transition-opacity" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${color}10` }}>
        <i className={`${icon} text-base`} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>{title}</p>
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#a0a89e" }}>LOCKED</span>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "#6b7c6e" }}>{description}</p>
        <p className="text-[10px] mt-1 font-semibold" style={{ color }}>{cta}</p>
      </div>
    </div>
  );
}

export default function GuestPreviewPage() {
  const navigate = useNavigate();
  const [preview, setPreview] = useState<GuestPreview | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const raw = sessionStorage.getItem(GUEST_PREVIEW_KEY);
      if (raw) {
        setPreview(safeParseJson(raw, null) as GuestPreview | null);
      }
    } catch {
      setPreview(null);
    }
  }, []);

  // If no preview data, redirect to wizard
  useEffect(() => {
    if (mounted && preview === null) {
      const timer = setTimeout(() => navigate("/"), 1500);
      return () => clearTimeout(timer);
    }
  }, [mounted, preview, navigate]);

  if (!mounted || preview === null) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#f8f6f1" }}>
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-gray-200 border-t-gray-700 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm" style={{ color: "#6b7c6e" }}>Loading your preview...</p>
        </div>
      </div>
    );
  }

  const meta = SYSTEM_TYPE_META[preview.type as keyof typeof SYSTEM_TYPE_META] ?? SYSTEM_TYPE_META.van;
  const buildLabel = meta.label.split(" / ")[0];
  const days = Math.max(1, Math.floor((preview.sizing.batteryAh * 12 * 0.9) / Math.max(preview.sizing.dailyWh, 1)));

  const lockedFeatures = [
    {
      icon: "ri-dashboard-line",
      title: "Full Rig Dashboard",
      description: "See your SOC, solar yield, and system health in real-time.",
      cta: "Sign up free to unlock",
      color: "var(--color-learn)",
    },
    {
      icon: "ri-route-line",
      title: "Trip Planner",
      description: "Check if your system will cope at any destination before you leave.",
      cta: "Save your rig to plan trips",
      color: "#f97316",
    },
    {
      icon: "ri-git-branch-line",
      title: "Wiring Guide",
      description: "Auto-generated wiring diagram for your exact battery, panels, MPPT, and inverter.",
      cta: "Sign up to generate yours",
      color: "var(--color-build)",
    },
    {
      icon: "ri-tools-line",
      title: "Build Journal",
      description: "Track progress, log photos, and store component receipts.",
      cta: "Create your free build journal",
      color: "#8b5cf6",
    },
    {
      icon: "ri-question-answer-line",
      title: "Community Q&A",
      description: "Ask questions with your build attached. Get answers from real members.",
      cta: "Join the community — free",
      color: "#0891b2",
    },
    {
      icon: "ri-robot-2-line",
      title: "Ask Watt",
      description: "Your AI companion that knows your rig, your trips, and the community.",
      cta: "Sign up to chat with Watt",
      color: "#1a5c3a",
    },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#f8f6f1" }}>
      {/* Header */}
      <div className="border-b" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 cursor-pointer">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--color-learn)" }}>
              <i className="ri-leaf-line text-white text-xs" />
            </div>
            <span className="font-bold text-sm tracking-wide" style={{ color: "#1c2b1e" }}>DIY Off-Grid Advisor</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/auth"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-user-add-line text-xs" />
              Sign up free
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10">
        {/* Hero */}
        <div className="text-center mb-8">
          <div
            className="w-16 h-16 flex items-center justify-center rounded-full mx-auto mb-4"
            style={{ background: `${meta.color}12`, border: `2px solid ${meta.color}30` }}
          >
            <i className={`${meta.icon} text-2xl`} style={{ color: meta.color }} />
          </div>
          <h1 className="text-2xl md:text-3xl font-black mb-2" style={{ color: "#1c2b1e" }}>
            Your {buildLabel} is sized
          </h1>
          <p className="text-sm" style={{ color: "#6b7c6e" }}>
            Based on {preview.loads.length} loads in {preview.region?.label ?? "your region"} with{" "}
            {preview.sizing.sunHours} peak sun hours
          </p>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 gap-3 md:gap-4 mb-6">
          <AnimatedMetric value={preview.sizing.batteryAh} unit="Ah" label="Battery" color={meta.color} delay={200} />
          <AnimatedMetric value={preview.sizing.solarW} unit="W" label="Solar" color="var(--color-build)" delay={350} />
        </div>

        {/* Key insight */}
        <div className="rounded-2xl border p-4 mb-6" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
          <div className="flex items-start gap-3">
            <i className="ri-lightbulb-flash-line text-lg mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
            <div>
              <p className="text-sm leading-relaxed" style={{ color: "#1c2b1e" }}>
                That&apos;s enough to run your loads for{" "}
                <strong className="font-extrabold text-lg" style={{ color: "var(--color-learn)" }}>
                  {days} day{days !== 1 ? "s" : ""}
                </strong>{" "}
                without any sun.
              </p>
            </div>
          </div>
        </div>

        {/* Load list */}
        <div className="rounded-2xl border overflow-hidden mb-6" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
          <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Your loads</p>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
              {preview.loads.length} selected
            </span>
          </div>
          <div className="p-2 flex flex-wrap gap-1.5">
            {preview.loads.map((load) => (
              <span
                key={load.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold"
                style={{
                  background: load.isAc ? "rgba(249,115,22,0.08)" : "rgba(34,197,94,0.08)",
                  color: load.isAc ? "#f97316" : "#22c55e",
                  border: `1px solid ${load.isAc ? "rgba(249,115,22,0.2)" : "rgba(34,197,94,0.2)"}`,
                }}
              >
                {load.label}
                <span style={{ opacity: 0.6 }}>{load.watts}W</span>
              </span>
            ))}
          </div>
        </div>

        {/* Primary CTA */}
        <div className="flex flex-col gap-3 mb-8">
          <Link
            to="/auth"
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-user-add-line" />
            Lock in your {buildLabel.toLowerCase()} — free account
          </Link>
          <div className="flex gap-3">
            <button
              onClick={() => {
                sessionStorage.removeItem(GUEST_PREVIEW_KEY);
                sessionStorage.removeItem(GUEST_REGION_KEY);
                navigate("/");
              }}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
              style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#ffffff" }}
            >
              <i className="ri-refresh-line" />
              Start over
            </button>
            <Link
              to="/"
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
              style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "#ffffff" }}
            >
              <i className="ri-arrow-left-line" />
              Back to home
            </Link>
          </div>
          <p className="text-center text-[10px]" style={{ color: "#a0a89e" }}>
            No credit card · Your preview data carries over · Cancel anytime
          </p>
        </div>

        {/* Locked features grid */}
        <div className="mb-6">
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>
            What you unlock with a free account
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {lockedFeatures.map((f) => (
              <LockedFeature key={f.title} {...f} />
            ))}
          </div>
        </div>

        {/* Trust strip */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs" style={{ color: "#a0a89e" }}>
          <span className="flex items-center gap-1.5">
            <i className="ri-shield-check-line text-sm" style={{ color: "var(--color-learn)" }} />
            Scout tier — no credit card
          </span>
          <span className="flex items-center gap-1.5">
            <i className="ri-group-line text-sm" style={{ color: "var(--color-build)" }} />
            12,000+ members
          </span>
          <span className="flex items-center gap-1.5">
            <i className="ri-global-line text-sm" style={{ color: "var(--color-connect)" }} />
            AU · UK · US · EU · ZA
          </span>
        </div>
      </div>
    </div>
  );
}