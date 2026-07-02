/**
 * SubmitDumpPointModal — Community submission for dump stations and water points
 *
 * Lightweight modal that submits to campsite_submissions table with type="dump_point".
 * Admins can review and convert to full campsites or standalone dump points.
 */

import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";

interface Props {
  onClose: () => void;
  userId?: string | null;
}

export default function SubmitDumpPointModal({ onClose, userId }: Props) {
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [hasDumpStation, setHasDumpStation] = useState(true);
  const [hasPotableWater, setHasPotableWater] = useState(false);
  const [hasLpgRefill, setHasLpgRefill] = useState(false);
  const [isFree, setIsFree] = useState(true);
  const [description, setDescription] = useState("");

  const handleSubmit = useCallback(async () => {
    if (!name.trim()) {
      showToast("Please give this dump point a name", "warning");
      return;
    }
    if (!address.trim()) {
      showToast("Please provide a location or address", "warning");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("campsite_submissions").insert({
        user_id: userId ?? null,
        name: name.trim(),
        address: address.trim(),
        type: "dump_point",
        is_free: isFree,
        facilities: {
          dump_station: hasDumpStation,
          potable_water: hasPotableWater,
          lpg_refill: hasLpgRefill,
        },
        description: description.trim() || null,
        status: "pending",
      });

      if (error) throw error;

      showToast("Dump point submitted for community review. Thanks!", "success");
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Submission failed";
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  }, [name, address, hasDumpStation, hasPotableWater, hasLpgRefill, isFree, description, userId, onClose, showToast]);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      />
      <div
        className="relative rounded-2xl border w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6"
        style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              <i className="ri-map-pin-add-line mr-1.5" style={{ color: "var(--color-learn)" }} />
              Submit a dump point
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              Share a dump station, potable water tap, or LPG refill spot you found
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
              Name <span style={{ color: "var(--color-critical)" }}>*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Shell Truck Stop — Dubbo"
              className="w-full px-3 py-2.5 rounded-xl border text-sm"
              style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
              Location / Address <span style={{ color: "var(--color-critical)" }}>*</span>
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. Newell Highway, Dubbo NSW 2830"
              className="w-full px-3 py-2.5 rounded-xl border text-sm"
              style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-muted)" }}>
              What&apos;s available here?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { key: "dump", label: "Dump Station", icon: "ri-water-flash-line", value: hasDumpStation, set: setHasDumpStation, color: "#0ea5e9" },
                { key: "water", label: "Potable Water", icon: "ri-drop-line", value: hasPotableWater, set: setHasPotableWater, color: "#0ea5e9" },
                { key: "lpg", label: "LPG Refill", icon: "ri-fire-line", value: hasLpgRefill, set: setHasLpgRefill, color: "#f97316" },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => item.set((v) => !v)}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-center cursor-pointer transition-all"
                  style={item.value
                    ? { background: `${item.color}10`, borderColor: `${item.color}40`, color: item.color }
                    : { background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className={`${item.icon} text-sm`} />
                  <span className="text-[10px] font-bold">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: "var(--color-ink-muted)" }}>
              Cost
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setIsFree(true)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                style={isFree
                  ? { background: "rgba(34,197,94,0.10)", borderColor: "rgba(34,197,94,0.4)", color: "#22c55e" }
                  : { background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                <i className="ri-hand-coin-line" /> Free
              </button>
              <button
                onClick={() => setIsFree(false)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
                style={!isFree
                  ? { background: "rgba(249,115,22,0.10)", borderColor: "rgba(249,115,22,0.4)", color: "#f97316" }
                  : { background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                <i className="ri-coins-line" /> Paid
              </button>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
              Notes (optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Key code required, accessible 24/7, truck-only bay..."
              maxLength={500}
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl border text-sm resize-none"
              style={{ background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
            <p className="text-[9px] mt-1 text-right" style={{ color: "var(--color-ink-faint)" }}>
              {description.length}/500
            </p>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
              style={{ background: "var(--color-learn)" }}
            >
              {saving ? (
                <span className="flex items-center justify-center gap-1.5">
                  <i className="ri-loader-4-line animate-spin text-xs" /> Submitting...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-1.5">
                  <i className="ri-send-plane-line text-xs" /> Submit
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}