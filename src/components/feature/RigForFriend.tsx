/**
 * BuildForFriend — Clone a rig and share it with a friend.
 *
 * Creates a read-only shareable snapshot of the rig with a unique share link.
 * The friend can view the build and optionally clone it into their own account.
 */

import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  system: OffGridSystem;
  onClose: () => void;
}

export default function BuildForFriend({ system, onClose }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState<"form" | "sharing" | "done">("form");
  const [friendName, setFriendName] = useState("");
  const [friendNote, setFriendNote] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const handleCreate = useCallback(async () => {
    if (!user || !friendName.trim()) return;
    setStep("sharing");

    try {
      // Create a community_rigs entry as a "shared build" with a special tag
      const shareId = `share-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const { error } = await supabase.from("community_rigs").insert({
        id: shareId,
        user_id: user.id,
        display_name: `${user.email?.split("@")[0] ?? "Builder"} (for ${friendName})`,
        is_anonymous: false,
        system_snapshot: system,
        location_snapshot: null,
        total_cost_aud: null,
        tags: ["shared-build", "for-friend"],
        system_type: system.type,
        voltage: parseInt(String(system.voltage), 10) || 12,
        upvotes: 0,
        view_count: 0,
        published_at: new Date().toISOString(),
        is_verified: false,
        featured_region: null,
      });

      if (error) throw error;

      const url = `${window.location.origin}/community-rigs/${shareId}`;
      setShareUrl(url);
      setStep("done");
    } catch {
      showToast("Couldn't create share link", "error");
      setStep("form");
    }
  }, [user, friendName, system, showToast]);

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  const handleWhatsApp = () => {
    const msg = `Hey ${friendName}! I built an off-grid system plan for you using DIY Off-Grid Advisor. Check it out here: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const handleEmail = () => {
    const subject = `Off-grid system plan for you — from ${user?.email?.split("@")[0] ?? "a friend"}`;
    const body = `Hey ${friendName},\n\nI built an off-grid system plan for you using DIY Off-Grid Advisor.\n\nCheck it out here: ${shareUrl}\n\n${friendNote ? `Note: ${friendNote}\n\n` : ""}You can view the full specs, components, and even clone it as a starting point for your own build.\n\nCheers!`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, "_blank");
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-md rounded-2xl border overflow-hidden"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
              <i className="ri-user-heart-line text-lg" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Build for a Friend</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Share your rig plan with someone</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5">
          {step === "form" && (
            <div className="space-y-4">
              {/* Rig preview */}
              <div className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
                  <i className="ri-tools-line text-sm" style={{ color: "var(--color-learn)" }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{system.name}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{system.voltage}V · {system.type}</p>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  Friend&apos;s name *
                </label>
                <input
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  placeholder="e.g. Sarah"
                  className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  Personal note (optional)
                </label>
                <textarea
                  value={friendNote}
                  onChange={(e) => setFriendNote(e.target.value)}
                  placeholder="e.g. This is sized for your Sprinter with a 200Ah battery..."
                  rows={3}
                  maxLength={500}
                  className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none resize-none"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)", color: "var(--color-ink)" }}
                />
              </div>

              <button
                onClick={handleCreate}
                disabled={!friendName.trim()}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 transition-all"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-share-line" />
                Create Share Link
              </button>
            </div>
          )}

          {step === "sharing" && (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <i className="ri-loader-4-line text-3xl animate-spin" style={{ color: "var(--color-learn)" }} />
              <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Creating share link...</p>
            </div>
          )}

          {step === "done" && (
            <div className="space-y-4">
              {/* Success */}
              <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)" }}>
                <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.12)" }}>
                  <i className="ri-check-line text-lg" style={{ color: "#22c55e" }} />
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Share link created!</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {friendName} can view the full build and clone it as their own.
                  </p>
                </div>
              </div>

              {/* URL */}
              <div className="flex items-center gap-2 p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-[10px] font-mono flex-1 truncate" style={{ color: "var(--color-ink-muted)" }}>{shareUrl}</p>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
                  style={{ background: copied ? "rgba(34,197,94,0.12)" : "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: copied ? "#22c55e" : "var(--color-learn)" }}
                >
                  <i className={`${copied ? "ri-check-line" : "ri-clipboard-line"} text-[10px]`} />
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>

              {/* Share options */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleWhatsApp}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "#25D366", color: "#fff" }}
                >
                  <i className="ri-whatsapp-line" />WhatsApp
                </button>
                <button
                  onClick={handleEmail}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap border"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-mail-line" />Email
                </button>
              </div>

              <button
                onClick={onClose}
                className="w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
