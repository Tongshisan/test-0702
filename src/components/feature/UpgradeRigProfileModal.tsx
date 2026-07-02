/**
 * UpgradeRigProfileModal — Migration prompt for existing users
 *
 * Sprint 8: Detects existing partial rig data and offers a one-time
 * "upgrade your rig profile" prompt. Not forced — graceful fallback.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  system: OffGridSystem;
  onClose: () => void;
}

const UPGRADE_DISMISSED_KEY = "offgrid_rig_upgrade_dismissed";

export default function UpgradeRigProfileModal({ system, onClose }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [show, setShow] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  useEffect(() => {
    // Check if already dismissed
    try {
      const dismissed = localStorage.getItem(UPGRADE_DISMISSED_KEY);
      if (dismissed) { onClose(); return; }
    } catch { /* ignore */ }

    // Detect what's missing from existing system
    const missing: string[] = [];
    if (!system.buildStatus) missing.push("build status");
    if (!system.primaryUse) missing.push("primary use");
    if (!system.locationHint) missing.push("location");
    if (!system.existingComponents?.battery && !system.existingComponents?.panels) {
      missing.push("component details");
    }

    // Only show if there's something meaningful to add
    if (missing.length >= 2) {
      setMissingFields(missing);
      setShow(true);
    } else {
      onClose();
    }
  }, [system, onClose]);

  const handleUpgrade = () => {
    navigate(`/rigs/${system.id}`);
    onClose();
  };

  const handleDismiss = () => {
    try { localStorage.setItem(UPGRADE_DISMISSED_KEY, "1"); } catch { /* ignore */ }
    setShow(false);
    onClose();
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/30 backdrop-blur-sm px-4">
      <div className="w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden" style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%)" }}>
              <i className="ri-arrow-up-circle-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Upgrade Your Rig Profile</h3>
          </div>
          <button onClick={handleDismiss} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0a89e" }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm mb-3" style={{ color: "var(--color-ink)" }}>
            We&apos;ve added new features that work best with a complete rig profile. Your <strong>{system.name || "rig"}</strong> is missing:
          </p>
          <div className="flex flex-col gap-1.5 mb-4">
            {missingFields.map((field) => (
              <div key={field} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "#faf8f4", border: "1px solid #e8e3da" }}>
                <i className="ri-add-line text-xs" style={{ color: "var(--color-learn)" }} />
                <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{field}</span>
              </div>
            ))}
          </div>
          <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>
            Upgrading takes under 2 minutes and unlocks health scores, better Watt responses, and personalised recommendations.
          </p>
          <div className="flex flex-col gap-2">
            <button
              onClick={handleUpgrade}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-magic-line" />
              Upgrade My Profile — 2 min
            </button>
            <button
              onClick={handleDismiss}
              className="w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ color: "#a0b0a4" }}
            >
              Maybe later — everything still works
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}