import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { OffGridSystem } from "@/lib/systemData";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface MonitoringNudgeCardProps {
  system: OffGridSystem;
  isConnected: boolean;
  /** compact = slim banner style, default = full card */
  compact?: boolean;
  /** allow dismissing for this session */
  dismissible?: boolean;
}

function detectKnownBrand(system: OffGridSystem): string | null {
  const ec = system.existingComponents;
  const brands = [
    ec.battery?.brand,
    ec.mppt?.brand,
    ec.inverter?.brand,
    ec.panels?.brand,
    ec.dcdc?.brand,
  ].map((b) => (b ?? "").toLowerCase());

  if (brands.some((b) => b.includes("victron"))) return "Victron VRM";
  if (brands.some((b) => b.includes("renogy"))) return "Renogy ONE";
  if (brands.some((b) => b.includes("ecoflow"))) return "EcoFlow";
  if (brands.some((b) => b.includes("bluetti"))) return "Bluetti";
  return null;
}

function hasBuiltSystem(system: OffGridSystem): boolean {
  const ec = system.existingComponents;
  return !!(ec.battery || ec.panels || ec.mppt || ec.inverter);
}

export default function MonitoringNudgeCard({
  system,
  isConnected,
  compact = false,
  dismissible = true,
}: MonitoringNudgeCardProps) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const access = useFeatureAccess("monitoring_connect");
  const [dismissed, setDismissed] = useState(false);
  const [hasConnection, setHasConnection] = useState<boolean | null>(null);

  // Double-check connection status directly from DB (more reliable than prop)
  useEffect(() => {
    if (!user || !system.id) return;
    supabase
      .from("monitoring_connections")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("system_id", system.id)
      .eq("is_active", true)
      .then(({ count }) => setHasConnection((count ?? 0) > 0));
  }, [user, system.id]);

  // Check session dismiss
  useEffect(() => {
    try {
      const key = `monitoring_nudge_dismissed_${system.id}`;
      if (sessionStorage.getItem(key) === "1") setDismissed(true);
    } catch { /* ignore */ }
  }, [system.id]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(`monitoring_nudge_dismissed_${system.id}`, "1");
    } catch { /* ignore */ }
  };

  // Don't show if:
  // - already connected (from prop or DB check)
  // - not logged in
  // - system has no built components
  // - dismissed this session
  if (isConnected) return null;
  if (hasConnection === true) return null;
  if (!user) return null;
  if (!hasBuiltSystem(system)) return null;
  if (dismissed) return null;

  const knownBrand = detectKnownBrand(system);
  const isGated = !access.canAccess;
  const role = (profile?.role as string) ?? "scout";

  // ── Compact banner style ──────────────────────────────────────────────────────
  if (compact) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl border"
        style={{
          background: isGated ? "rgba(249,115,22,0.04)" : "rgba(34,197,94,0.04)",
          borderColor: isGated ? "rgba(249,115,22,0.2)" : "rgba(34,197,94,0.2)",
        }}
      >
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: isGated ? "rgba(249,115,22,0.1)" : "rgba(34,197,94,0.1)" }}>
          <i className="ri-pulse-line text-sm" style={{ color: isGated ? "var(--color-warning)" : "var(--color-success)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "#1c2b1e" }}>
            {knownBrand ? `Connect ${knownBrand}` : "Connect live monitoring"}
          </p>
          <p className="text-[10px] truncate" style={{ color: "#6b7c6e" }}>
            {isGated ? "Upgrade to Traveller to unlock" : "Pull live SOC and solar data"}
          </p>
        </div>
        <button
          onClick={() => navigate(isGated ? "/pricing?tier=traveller" : "/monitoring-connect")}
          className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-lg"
          style={{ background: isGated ? "rgba(249,115,22,0.1)" : "rgba(34,197,94,0.1)", color: isGated ? "var(--color-warning)" : "var(--color-success)" }}
        >
          {isGated ? "Upgrade" : "Connect"} <i className="ri-arrow-right-line text-[10px]" />
        </button>
        {dismissible && (
          <button onClick={handleDismiss} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer flex-shrink-0" style={{ color: "#a0b0a4" }}>
            <i className="ri-close-line text-xs" />
          </button>
        )}
      </div>
    );
  }

  // ── Full card style ───────────────────────────────────────────────────────────
  return (
    <div
      className="flex items-start gap-4 rounded-2xl border px-5 py-4 relative"
      style={{
        background: isGated ? "rgba(249,115,22,0.04)" : "rgba(34,197,94,0.04)",
        borderColor: isGated ? "rgba(249,115,22,0.2)" : "rgba(34,197,94,0.2)",
      }}
    >
      {dismissible && (
        <button
          onClick={handleDismiss}
          className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer"
          style={{ color: "#a0b0a4", background: "color-mix(in srgb, #000 4%, transparent)" }}
        >
          <i className="ri-close-line text-xs" />
        </button>
      )}

      <div
        className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
        style={{
          background: isGated ? "rgba(249,115,22,0.1)" : "rgba(34,197,94,0.1)",
          border: `1px solid ${isGated ? "rgba(249,115,22,0.25)" : "rgba(34,197,94,0.25)"}`,
        }}
      >
        <i className="ri-pulse-line text-lg" style={{ color: isGated ? "var(--color-warning)" : "var(--color-success)" }} />
      </div>

      <div className="flex-1 min-w-0 pr-6">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>
            {knownBrand
              ? `Connect your ${knownBrand} for live monitoring`
              : "Connect live monitoring"}
          </p>
          {isGated && (
            <span
              className="text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap"
              style={{ background: "rgba(249,115,22,0.12)", color: "var(--color-warning)", border: "1px solid rgba(249,115,22,0.25)" }}
            >
              TRAVELLER
            </span>
          )}
        </div>
        <p className="text-xs leading-relaxed mb-3" style={{ color: "#6b7c6e" }}>
          {knownBrand
            ? `We spotted ${knownBrand} in your build. Connect it to pull live battery SOC, solar yield and charge state directly into your dashboard — no more manual entry.`
            : "Pull live battery SOC, solar yield, and energy data directly into your dashboard. Supports Victron VRM, Renogy ONE, EcoFlow, and Bluetti."}
        </p>

        {/* Feature pills */}
        <div className="flex items-center gap-3 flex-wrap mb-3">
          {[
            { icon: "ri-battery-2-charge-line", label: "Auto SOC" },
            { icon: "ri-sun-line", label: "Live yield" },
            { icon: "ri-sparkling-line", label: "Smarter AI" },
            { icon: "ri-notification-3-line", label: "SOC alerts" },
          ].map((f) => (
            <div key={f.label} className="flex items-center gap-1">
              <i className={`${f.icon} text-xs`} style={{ color: isGated ? "var(--color-warning)" : "var(--color-success)" }} />
              <span className="text-[10px]" style={{ color: "#6b7c6e" }}>{f.label}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isGated ? (
            <>
              <button
                onClick={() => navigate("/pricing?tier=traveller")}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: "var(--color-warning)" }}
              >
                <i className="ri-road-map-line text-xs" />
                Get Traveller — A$25/mo
              </button>
              <span className="text-[10px]" style={{ color: "#a0b0a4" }}>or</span>
              <button
                onClick={() => navigate("/pricing?tier=vanlifer")}
                className="text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ color: "#eab308" }}
              >
                Vanlifer includes both →
              </button>
            </>
          ) : (
            <button
              onClick={() => navigate("/monitoring-connect")}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: "var(--color-success)" }}
            >
              <i className="ri-link text-xs" />
              Connect monitoring
            </button>
          )}
        </div>
      </div>
    </div>
  );
}