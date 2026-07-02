import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import ModalShell from "@/components/base/ModalShell";
import { loadAllSystemsAsync } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";

const SYSTEM_TYPE_META: Record<string, { label: string; icon: string }> = {
  van: { label: "Van", icon: "ri-car-line" },
  rv: { label: "RV", icon: "ri-caravan-line" },
  caravan: { label: "Caravan", icon: "ri-caravan-line" },
  truck: { label: "Truck", icon: "ri-truck-line" },
  camper_trailer: { label: "Trailer", icon: "ri-tent-line" },
  rooftop_tent: { label: "Rooftop Tent", icon: "ri-tent-line" },
  cabin: { label: "Cabin", icon: "ri-home-3-line" },
  marine: { label: "Boat", icon: "ri-ship-line" },
  skoolie: { label: "Skoolie", icon: "ri-bus-2-line" },
};

const TAG_OPTIONS = [
  "Solar",
  "Battery",
  "LiFePO4",
  "Van Build",
  "Cabin Build",
  "Marine",
  "Victron",
  "Renogy",
  "DIY",
  "Full-Time",
  "Weekend",
  "Touring",
];

export default function ShareMyRigModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [rigs, setRigs] = useState<OffGridSystem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRigId, setSelectedRigId] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRigs = useCallback(async () => {
    if (!user || !open) return;
    setLoading(true);
    try {
      const systems = await loadAllSystemsAsync(user.id);
      setRigs(systems);
    } finally {
      setLoading(false);
    }
  }, [user, open]);

  useEffect(() => {
    if (open) {
      loadRigs();
      setSelectedRigId(null);
      setSelectedTags([]);
      setIsAnonymous(false);
      setError(null);
    }
  }, [open, loadRigs]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 5 ? [...prev, tag] : prev
    );
  };

  const handlePublish = async () => {
    if (!user) {
      showToast("Sign in to share your rig", "error");
      return;
    }
    if (!selectedRigId) {
      setError("Select a rig to share");
      return;
    }

    const rig = rigs.find((r) => r.id === selectedRigId);
    if (!rig) {
      setError("Rig not found");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      // Derive chemistry from existing components
      const ec = (rig as Record<string, unknown>).existingComponents as Record<string, unknown> | null;
      const battery = ec?.battery as Record<string, unknown> | null;
      const chemistry = (battery?.chemistry as string) ?? "LiFePO4";

      // Build snapshot from rig
      const systemSnapshot = {
        id: rig.id,
        name: rig.name,
        nickname: (rig as Record<string, unknown>).nickname ?? null,
        type: rig.type,
        voltage: rig.voltage,
        vehicleMake: rig.vehicleMake,
        vehicleModel: rig.vehicleModel,
        vehicleYear: rig.vehicleYear,
        vehicleColor: rig.vehicleColor,
        photoUrl: rig.photoUrl,
        buildStatus: (rig as Record<string, unknown>).buildStatus ?? null,
        primaryUse: (rig as Record<string, unknown>).primaryUse ?? null,
        existingComponents: ec,
        atomicInventory: (rig as Record<string, unknown>).atomicInventory ?? null,
        motto: (rig as Record<string, unknown>).motto ?? null,
        locationHint: (rig as Record<string, unknown>).locationHint ?? null,
        autonomyDays: (rig as Record<string, unknown>).autonomyDays ?? 2,
      };

      const { error: insertError } = await supabase.from("community_rigs").insert({
        user_id: user.id,
        display_name: isAnonymous ? null : (profile?.display_name ?? user.email?.split("@")[0] ?? "Anonymous"),
        is_anonymous: isAnonymous,
        system_snapshot: systemSnapshot,
        location_snapshot: null,
        total_cost_aud: null,
        tags: selectedTags.length > 0 ? selectedTags : null,
        system_type: rig.type,
        voltage: rig.voltage,
        upvotes: 0,
        view_count: 0,
        published_at: new Date().toISOString(),
        is_verified: false,
      });

      if (insertError) {
        console.error("Share rig error:", insertError);
        setError(insertError.message);
        showToast("Failed to share rig", "error", insertError.message);
        return;
      }

      showToast("Rig shared!", "success", "Your rig is now visible in the community spotlight.");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const cardBg = (rigId: string) =>
    selectedRigId === rigId
      ? {
          background: "var(--color-learn-08)",
          border: "2px solid var(--color-learn-40)",
        }
      : {
          background: "var(--color-surface-subtle)",
          border: "1px solid var(--color-border)",
        };

  return (
    <ModalShell open={open} onClose={onClose} title="Share Your Rig" icon="ri-stack-line" maxWidth="32rem">
      <div className="flex flex-col gap-4 p-5">
        {/* Rig selector */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider mb-2 block" style={{ color: "var(--color-ink)" }}>
            Choose a Rig
          </label>
          {loading ? (
            <div className="flex flex-col gap-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-16 rounded-xl skeleton-shimmer" style={{ background: "var(--color-surface-subtle)" }} />
              ))}
            </div>
          ) : rigs.length === 0 ? (
            <div className="text-center py-4 rounded-xl border border-dashed" style={{ borderColor: "var(--color-border)" }}>
              <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink-muted)" }}>
                No rigs found
              </p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                Set up a rig in your dashboard first, then come back to share it.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {rigs.map((rig) => {
                const meta = SYSTEM_TYPE_META[rig.type] ?? SYSTEM_TYPE_META.van;
                return (
                  <button
                    key={rig.id}
                    onClick={() => setSelectedRigId(rig.id)}
                    className="flex items-center gap-3 p-3 rounded-xl text-left transition-all cursor-pointer"
                    style={cardBg(rig.id)}
                  >
                    <div className="w-10 h-10 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-build-12)" }}>
                      <i className={`${meta.icon} text-sm`} style={{ color: "var(--color-build)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                        {rig.name}
                      </p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                        {meta.label} · {rig.voltage}V
                      </p>
                    </div>
                    {selectedRigId === rig.id && (
                      <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "var(--color-learn)" }}>
                        <i className="ri-check-line text-white text-[10px]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tags */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink)" }}>
            Tags (max 5)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {TAG_OPTIONS.map((tag) => (
              <button
                key={tag}
                onClick={() => toggleTag(tag)}
                className="px-2.5 py-1 rounded-full text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={
                  selectedTags.includes(tag)
                    ? {
                        background: "var(--color-learn-12)",
                        color: "var(--color-learn)",
                        border: "1px solid var(--color-learn-30)",
                      }
                    : {
                        background: "var(--color-surface-subtle)",
                        color: "var(--color-ink-faint)",
                        border: "1px solid var(--color-border)",
                      }
                }
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Anonymous toggle */}
        <div className="flex items-center gap-2.5">
          <input
            id="rig-anon"
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => setIsAnonymous(e.target.checked)}
            className="w-4 h-4 cursor-pointer"
          />
          <label htmlFor="rig-anon" className="text-xs font-semibold cursor-pointer" style={{ color: "var(--color-ink)" }}>
            Share anonymously
          </label>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
            <i className="ri-error-warning-line text-sm" />
            {error}
          </div>
        )}

        {/* Submit */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handlePublish}
            disabled={submitting || !selectedRigId}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
            style={{ background: "var(--color-build)" }}
          >
            {submitting ? (
              <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <i className="ri-share-forward-line text-[10px]" />
            )}
            {submitting ? "Publishing..." : "Share to Community"}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}
          >
            Cancel
          </button>
        </div>
      </div>
    </ModalShell>
  );
}