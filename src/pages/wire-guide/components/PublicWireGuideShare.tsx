// ── Public Wire Guide Share Card ── Publish, share, and manage your public wire guide
// Rolls Royce: elegant toggle, instant link generation, copy-to-clipboard with toast,
// preview of what visitors will see. Clean, minimal, confident.

import { useState, useCallback } from "react";
import { useToast } from "@/contexts/ToastContext";
import { getActiveSystem, SYSTEM_TYPE_META } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";

interface Props {
  rigCode: string;
  system: import("@/lib/systemData").OffGridSystem;
  completedSteps: Set<string>;
  safetyChecks: Set<string>;
  commissioningSteps: Set<string>;
}

export default function PublicWireGuideShare({
  rigCode,
  system,
  completedSteps,
  safetyChecks,
  commissioningSteps,
}: Props) {
  const { showToast } = useToast();
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);

  const handlePublish = useCallback(async () => {
    setIsPublishing(true);

    try {
      // Generate public slug from rig code
      const publicSlug = rigCode.toUpperCase();
      const shareUrl = `${window.location.origin}/wire-guide/${publicSlug}`;

      // Save to Supabase
      const { error } = await supabase.from("wire_guide_publications").upsert(
        {
          rig_code: rigCode,
          system_id: system.id,
          system_name: system.name,
          system_type: system.type,
          system_voltage: system.voltage,
          step_completion: Object.fromEntries(
            [
              "w-prep-1", "w-prep-2", "w-prep-3",
              "w-batt-1", "w-batt-2", "w-batt-3",
              "w-solar-1", "w-solar-2", "w-solar-3",
              "w-chg-1", "w-chg-2", "w-chg-3",
              "w-dist-1", "w-dist-2", "w-dist-3", "w-dist-4",
              "w-test-1", "w-test-2", "w-test-3",
            ].map((id) => [id, completedSteps.has(id)])
          ),
          safety_check_completion: Object.fromEntries(
            Array.from({ length: 22 }, (_, i) => [`s-${i + 1}`, safetyChecks.has(`s-${i + 1}`)])
          ),
          commissioning_completion: Object.fromEntries(
            Array.from({ length: 7 }, (_, i) => [`comm-${i + 1}`, commissioningSteps.has(`comm-${i + 1}`)])
          ),
          is_public: true,
          public_slug: publicSlug,
        },
        { onConflict: "public_slug" }
      );

      if (error) throw error;

      setIsPublished(true);
      setPublicUrl(shareUrl);
      showToast("Public wire guide published!", "success");
    } catch {
      showToast("Failed to publish — try again", "error");
    } finally {
      setIsPublishing(false);
    }
  }, [rigCode, system, completedSteps, safetyChecks, commissioningSteps, showToast]);

  const handleCopyLink = useCallback(() => {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    showToast("Link copied to clipboard", "success");
  }, [publicUrl, showToast]);

  const handleShareNative = useCallback(async () => {
    if (!publicUrl) return;
    const meta = SYSTEM_TYPE_META[system.type];
    if (navigator.share) {
      try {
        await navigator.share({
          title: `How I wired my ${meta?.label ?? "rig"} — ${system.name}`,
          text: `View my step-by-step wiring guide for ${system.name} on DIY Off-Grid Advisor`,
          url: publicUrl,
        });
      } catch {
        // User cancelled
      }
    } else {
      handleCopyLink();
    }
  }, [publicUrl, system, handleCopyLink]);

  if (isPublished && publicUrl) {
    return (
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 border-b"
          style={{ borderColor: "rgba(34,197,94,0.2)", background: "rgba(34,197,94,0.06)" }}
        >
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}>
            <i className="ri-global-line text-sm" style={{ color: "#16a34a" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Public Wire Guide</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Anyone with this link can view your wiring guide</p>
          </div>
          <span className="ml-auto text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.1)", color: "#16a34a" }}>
            <i className="ri-check-line mr-0.5" />
            Live
          </span>
        </div>

        <div className="p-4 space-y-3">
          {/* URL display */}
          <div className="flex items-center gap-2">
            <div className="flex-1 rounded-xl border px-3 py-2.5 text-xs font-mono" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}>
              {publicUrl.replace(/^https?:\/\//, "")}
            </div>
            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{ background: "var(--color-learn)", color: "white" }}
            >
              <i className="ri-file-copy-line" />
              Copy
            </button>
          </div>

          {/* Share buttons */}
          <div className="flex gap-2">
            <button
              onClick={handleShareNative}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer border"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
            >
              <i className="ri-share-line" />
              Share
            </button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer border"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}
            >
              <i className="ri-external-link-line" />
              Preview
            </a>
          </div>

          {/* What visitors see */}
          <div className="rounded-xl border p-3" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Visitors will see
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { icon: "ri-list-check", label: "17 wiring steps" },
                { icon: "ri-shield-check-line", label: "Safety checklist" },
                { icon: "ri-rocket-line", label: "Commissioning sequence" },
                { icon: "ri-ruler-line", label: "Cable runs" },
                { icon: "ri-cpu-line", label: "System diagram" },
              ].map((item) => (
                <span
                  key={item.label}
                  className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg"
                  style={{ background: "var(--color-card)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
                >
                  <i className={item.icon} />
                  {item.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border p-5"
      style={{
        background: "linear-gradient(135deg, rgba(45,106,79,0.04) 0%, rgba(217,119,6,0.02) 100%)",
        borderColor: "color-mix(in srgb, var(--color-learn) 15%, var(--color-surface-border))",
      }}
    >
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(45,106,79,0.1)" }}>
          <i className="ri-earth-line text-xl" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
            Share Your Wire Guide
          </p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Publish a public version of your wiring guide. Share it on forums, social media, or with your installer. Perfect for "How I wired my van" build threads.
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={handlePublish}
              disabled={isPublishing}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{ background: "var(--color-learn)" }}
            >
              {isPublishing ? (
                <>
                  <i className="ri-loader-4-line animate-spin" />
                  Publishing...
                </>
              ) : (
                <>
                  <i className="ri-earth-line" />
                  Publish Public Guide
                </>
              )}
            </button>
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-shield-check-line mr-0.5" />
              You control what's visible
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}