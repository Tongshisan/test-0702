/**
 * CancellationInterceptModal
 * Shown before user is redirected to Stripe portal to cancel.
 * Captures reason, shows what they'll lose, offers win-back discount.
 */
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  tier: string;
  onProceed: () => void;
  onStay: () => void;
}

const REASONS = [
  { value: "too_expensive", label: "Too expensive" },
  { value: "not_using_enough", label: "Not using it enough" },
  { value: "missing_features", label: "Missing features I need" },
  { value: "build_complete", label: "My build is complete" },
  { value: "switching_app", label: "Switching to another app" },
  { value: "temporary_pause", label: "Just need a break (temporary)" },
  { value: "other", label: "Other reason" },
];

const TIER_FEATURES: Record<string, string[]> = {
  vanlifer:  ["Live monitoring & Morning Briefing", "Unlimited systems & trips", "AI trip analysis", "Convoy mode", "Marketplace access", "Vanlifer community badge"],
  builder:   ["Component wizard & wire diagrams", "PDF exports", "Build journal", "Up to 5 systems", "Marketplace access", "Community reputation"],
  traveller: ["Live monitoring (Victron/Renogy)", "Morning Briefing", "Ask My System AI", "Unlimited trips", "Campsite compatibility scores"],
  scout:     [],
};

export default function CancellationInterceptModal({ tier, onProceed, onStay }: Props) {
  const { user } = useAuth();
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [step, setStep] = useState<"reason" | "winback">("reason");
  const [saving, setSaving] = useState(false);

  const features = TIER_FEATURES[tier] ?? TIER_FEATURES.builder;
  const showWinBack = reason === "too_expensive" || reason === "not_using_enough";

  const handleNext = async () => {
    if (!reason) return;
    setSaving(true);
    if (user) {
      await supabase.from("profiles").update({
        cancellation_reason: reason,
        cancellation_reason_detail: detail || null,
      }).eq("id", user.id);
    }
    setSaving(false);
    if (showWinBack) {
      setStep("winback");
    } else {
      onProceed();
    }
  };

  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const sidebarBg = "#f2ede6";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 50%, transparent)" }}>
      <div className="w-full max-w-md rounded-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ background: "white", border: `1px solid ${border}` }}>

        {step === "reason" && (
          <>
            <div className="px-5 py-4 flex items-start gap-3" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(220,38,38,0.1)" }}>
                <i className="ri-emotion-sad-line text-base text-[var(--color-danger)]" />
              </div>
              <div>
                <p className="text-sm font-black" style={{ color: text }}>Before you go...</p>
                <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Help us understand why you&apos;re leaving</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
              {/* What they'll lose */}
              {features.length > 0 && (
                <div className="rounded-xl p-3" style={{ background: "rgba(220,38,38,0.04)", border: "1px solid rgba(220,38,38,0.12)" }}>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-[var(--color-danger)]">You&apos;ll lose access to</p>
                  <div className="flex flex-col gap-1.5">
                    {features.map((f) => (
                      <div key={f} className="flex items-center gap-2">
                        <i className="ri-close-circle-line text-[var(--color-danger)] text-xs flex-shrink-0" />
                        <span className="text-xs" style={{ color: textMuted }}>{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reason picker */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: textFaint }}>Why are you canceling?</p>
                <div className="flex flex-col gap-1.5">
                  {REASONS.map((r) => (
                    <button key={r.value} onClick={() => setReason(r.value)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-all"
                      style={reason === r.value
                        ? { background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.25)", color: "#dc2626" }
                        : { border: `1px solid ${border}`, color: textMuted }}>
                      <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                        style={{ borderColor: reason === r.value ? "#dc2626" : "#d0cbc0" }}>
                        {reason === r.value && <div className="w-2 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0" />}
                      </div>
                      <span className="text-xs font-semibold">{r.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional detail */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>
                  Anything else? <span className="normal-case font-normal">(optional)</span>
                </label>
                <textarea value={detail} onChange={(e) => setDetail(e.target.value)} rows={2}
                  placeholder="Tell us more..."
                  className="w-full text-xs px-3 py-2 rounded-xl focus:outline-none resize-none"
                  style={{ border: `1px solid ${border}`, color: text }} />
              </div>
            </div>

            <div className="px-5 py-4 flex gap-3" style={{ borderTop: `1px solid ${border}` }}>
              <button onClick={onStay}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "rgba(22,163,74,0.1)", color: "#16a34a", border: "1px solid rgba(22,163,74,0.25)" }}>
                <i className="ri-heart-line mr-1.5" />Keep my plan
              </button>
              <button onClick={handleNext} disabled={!reason || saving}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                style={{ background: "rgba(220,38,38,0.08)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.2)" }}>
                {saving ? <i className="ri-loader-4-line animate-spin text-xs mr-1" /> : null}
                Continue to cancel
              </button>
            </div>
          </>
        )}

        {step === "winback" && (
          <>
            <div className="px-5 py-4 flex items-start gap-3" style={{ background: "rgba(234,179,8,0.06)", borderBottom: `1px solid ${border}` }}>
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(234,179,8,0.15)" }}>
                <i className="ri-gift-line text-base" style={{ color: "#d97706" }} />
              </div>
              <div>
                <p className="text-sm font-black" style={{ color: text }}>Wait — here&apos;s an offer</p>
                <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>We&apos;d love to keep you</p>
              </div>
            </div>

            <div className="px-5 py-5 flex flex-col gap-4">
              <div className="rounded-xl p-4 text-center" style={{ background: "rgba(234,179,8,0.06)", border: "1px solid rgba(234,179,8,0.2)" }}>
                <p className="text-2xl font-black mb-1" style={{ color: "#d97706" }}>1 Month Free</p>
                <p className="text-xs" style={{ color: textMuted }}>
                  Stay on your current plan and we&apos;ll credit your next month free.
                  No commitment — cancel anytime after.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button onClick={onStay}
                  className="w-full py-3 rounded-xl text-sm font-black cursor-pointer whitespace-nowrap text-white"
                  style={{ background: "#d97706" }}>
                  <i className="ri-gift-line mr-1.5" />Yes, give me the free month
                </button>
                <button onClick={onProceed}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{ border: `1px solid ${border}`, color: textMuted }}>
                  No thanks, cancel anyway
                </button>
              </div>

              <p className="text-[10px] text-center" style={{ color: textFaint }}>
                Credit applied automatically to your next invoice. No action needed.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
