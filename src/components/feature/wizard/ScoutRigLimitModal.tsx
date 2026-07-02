/**
 * ScoutRigLimitModal — shown when a Scout user tries to create a second rig
 *
 * Scout = 1 saved system max. Options:
 *   1. Replace existing rig (deletes old one, creates new)
 *   2. Upgrade to Builder (5 rigs)
 *   3. Upgrade to Vanlifer (unlimited rigs)
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ExistingRig {
  id: string;
  name: string;
  type: string;
}

interface Props {
  existingRig: ExistingRig;
  newRigName: string;
  onReplace: () => void;
  onClose: () => void;
}

export default function ScoutRigLimitModal({ existingRig, newRigName, onReplace, onClose }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [replacing, setReplacing] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const handleReplace = async () => {
    if (!confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    if (!user) return;
    setReplacing(true);
    try {
      // Delete old rig and related data from Supabase
      await Promise.all([
        supabase.from("saved_systems").delete().eq("id", existingRig.id).eq("user_id", user.id),
        supabase.from("load_profiles").delete().eq("system_id", existingRig.id),
        supabase.from("location_profiles").delete().eq("system_id", existingRig.id),
      ]);
      // Clean up localStorage
      try {
        const stored = localStorage.getItem("offgrid_saved_systems");
        if (stored) {
          const systems = JSON.parse(stored);
          const updated = systems.filter((s: { id: string }) => s.id !== existingRig.id);
          localStorage.setItem("offgrid_saved_systems", JSON.stringify(updated));
        }
      } catch { /* ignore */ }
      onReplace();
    } catch {
      setReplacing(false);
      setConfirmReplace(false);
    }
  };

  const RIG_ICONS: Record<string, string> = {
    van: "ri-car-line", rv: "ri-caravan-line", caravan: "ri-caravan-line",
    truck: "ri-truck-line", cabin: "ri-home-3-line", marine: "ri-ship-line",
    skoolie: "ri-bus-2-line", rooftop_tent: "ri-tent-line", camper_trailer: "ri-tent-line",
  };
  const rigIcon = RIG_ICONS[existingRig.type] ?? "ri-caravan-line";

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(4px)" }}>
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden"
        style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(180,132,60,0.12)", border: "1px solid rgba(180,132,60,0.25)" }}>
              <i className="ri-error-warning-line text-lg" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <h2 className="text-base font-extrabold" style={{ color: "var(--color-ink)" }}>Scout includes 1 rig</h2>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>You already have a saved rig</p>
            </div>
          </div>

          {/* Existing rig card */}
          <div
            className="flex items-center gap-3 px-3.5 py-3 rounded-xl mb-4"
            style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border-light)" }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(107,124,110,0.1)" }}>
              <i className={`${rigIcon} text-sm`} style={{ color: "var(--color-ink-muted)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{existingRig.name}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Your current saved rig</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            To save <strong style={{ color: "var(--color-ink)" }}>{newRigName}</strong>, you can replace your existing rig or upgrade for multiple rigs.
          </p>
        </div>

        {/* Options */}
        <div className="px-6 pb-6 flex flex-col gap-3">
          {/* Replace option */}
          <div className="rounded-xl border overflow-hidden" style={{ borderColor: confirmReplace ? "rgba(220,80,60,0.4)" : "var(--color-border)" }}>
            <button
              onClick={handleReplace}
              disabled={replacing}
              className="w-full flex items-start gap-3 px-4 py-3.5 cursor-pointer text-left transition-all"
              style={{ background: confirmReplace ? "rgba(220,80,60,0.06)" : "var(--color-surface)" }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "rgba(220,80,60,0.1)" }}>
                {replacing ? (
                  <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-danger)" }} />
                ) : (
                  <i className="ri-delete-bin-line text-sm" style={{ color: "var(--color-danger)" }} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: confirmReplace ? "var(--color-danger)" : "var(--color-ink)" }}>
                  {confirmReplace ? `Delete "${existingRig.name}" and continue` : "Replace existing rig"}
                </p>
                <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  {confirmReplace
                    ? "This permanently deletes your current rig and all its data. This can't be undone."
                    : `Permanently deletes "${existingRig.name}" — loads, components, and location profiles.`}
                </p>
              </div>
            </button>
            {confirmReplace && (
              <div className="px-4 pb-3 flex items-center gap-2">
                <button
                  onClick={() => setConfirmReplace(false)}
                  className="flex-1 py-2 rounded-lg text-xs font-semibold border cursor-pointer"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleReplace}
                  disabled={replacing}
                  className="flex-1 py-2 rounded-lg text-xs font-bold text-white cursor-pointer"
                  style={{ background: "var(--color-danger)" }}
                >
                  {replacing ? "Deleting..." : "Yes, delete and continue"}
                </button>
              </div>
            )}
          </div>

          {/* Upgrade to Builder */}
          <button
            onClick={() => navigate("/pricing?tier=builder")}
            className="flex items-start gap-3 px-4 py-3.5 rounded-xl border cursor-pointer text-left transition-all hover:opacity-90"
            style={{ background: "rgba(45,106,79,0.06)", borderColor: "rgba(45,106,79,0.25)" }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "rgba(45,106,79,0.12)" }}>
              <i className="ri-hammer-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>Upgrade to Builder — 5 rigs</p>
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}>
                  Most Popular
                </span>
              </div>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Wire diagrams, PDF exports, component wizard, and build journal. Keep all your rigs.
              </p>
            </div>
            <i className="ri-arrow-right-s-line text-sm flex-shrink-0 mt-1" style={{ color: "var(--color-success)" }} />
          </button>

          {/* Upgrade to Vanlifer */}
          <button
            onClick={() => navigate("/pricing?tier=vanlifer")}
            className="flex items-start gap-3 px-4 py-3.5 rounded-xl border cursor-pointer text-left transition-all hover:opacity-90"
            style={{ background: "rgba(184,149,58,0.06)", borderColor: "rgba(184,149,58,0.25)" }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "rgba(184,149,58,0.12)" }}>
              <i className="ri-car-washing-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold" style={{ color: "var(--color-learn)" }}>Vanlifer — unlimited rigs</p>
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, transparent)" }}>
                  Best Value
                </span>
              </div>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Everything in Builder + Traveller. Unlimited rigs, trips, and location profiles.
              </p>
            </div>
            <i className="ri-arrow-right-s-line text-sm flex-shrink-0 mt-1" style={{ color: "var(--color-learn)" }} />
          </button>

          <button
            onClick={onClose}
            className="text-xs font-semibold py-2.5 cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Cancel — go back to wizard
          </button>
        </div>
      </div>
    </div>
  );
}