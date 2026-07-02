/**
 * GracePeriodConfigPanel — configure past_due grace period + run revocation check
 */
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface Props {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}

export default function GracePeriodConfigPanel({ accent, border, text, textMuted, textFaint, cardBg }: Props) {
  const [graceDays, setGraceDays] = useState(7);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [revokeResult, setRevokeResult] = useState<{ revoked: number } | null>(null);
  const [pastDueCount, setPastDueCount] = useState(0);

  useEffect(() => {
    // Load config from site_config
    supabase.from("site_config").select("value").eq("key", "past_due_grace_days").maybeSingle()
      .then(({ data }) => { if (data?.value) setGraceDays(Number(data.value)); });
    // Count past due users
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("stripe_subscription_status", "past_due")
      .then(({ count }) => setPastDueCount(count ?? 0));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    await supabase.from("site_config").upsert({ key: "past_due_grace_days", value: String(graceDays) }, { onConflict: "key" });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    setSaving(false);
  };

  const handleRevokeExpired = async () => {
    setRevoking(true);
    setRevokeResult(null);
    // Find past_due users whose past_due_since is older than graceDays
    const cutoff = new Date(Date.now() - graceDays * 86400000).toISOString();
    const { data: expired } = await supabase.from("profiles")
      .select("id")
      .eq("stripe_subscription_status", "past_due")
      .lt("past_due_since", cutoff);

    let revoked = 0;
    for (const u of (expired ?? [])) {
      await supabase.from("profiles").update({
        stripe_subscription_status: "past_due_downgraded",
        stripe_subscription_tier: null,
      }).eq("id", u.id);
      revoked++;
    }
    setRevokeResult({ revoked });
    setRevoking(false);
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(220,38,38,0.05)", border: "1px solid rgba(220,38,38,0.15)" }}>
        <i className="ri-error-warning-line text-[var(--color-danger)] text-sm flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-[var(--color-danger)]">Past Due Access Control</p>
          <p className="text-[10px] text-[var(--color-danger)] mt-0.5">
            {pastDueCount} user{pastDueCount !== 1 ? "s" : ""} currently past due.
            After the grace period, their access is downgraded to Scout until payment is resolved.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Grace Period (days)</label>
          <div className="flex items-center gap-2">
            {[3, 7, 14, 30].map((d) => (
              <button key={d} onClick={() => setGraceDays(d)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                style={graceDays === d
                  ? { background: `${accent}15`, color: accent, border: `1px solid ${accent}30` }
                  : { border: `1px solid ${border}`, color: textMuted }}>
                {d}d
              </button>
            ))}
          </div>
        </div>
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap mt-4"
          style={saved
            ? { background: "rgba(22,163,74,0.1)", color: "#16a34a", border: "1px solid rgba(22,163,74,0.25)" }
            : { background: `${accent}12`, color: accent, border: `1px solid ${accent}25` }}>
          {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : saved ? <i className="ri-checkbox-circle-line text-xs" /> : <i className="ri-save-line text-xs" />}
          {saved ? "Saved" : "Save"}
        </button>
      </div>

      <div className="flex items-center gap-3 flex-wrap pt-2" style={{ borderTop: `1px solid ${border}` }}>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold" style={{ color: text }}>Run Access Revocation</p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>
            Downgrades all past_due users who have exceeded the {graceDays}-day grace period to Scout.
          </p>
        </div>
        <button onClick={handleRevokeExpired} disabled={revoking || pastDueCount === 0}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ background: "rgba(220,38,38,0.08)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.2)" }}>
          {revoking ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-user-forbid-line text-xs" />}
          Revoke Expired Access
        </button>
      </div>

      {revokeResult && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold"
          style={{ background: "rgba(22,163,74,0.1)", border: "1px solid rgba(22,163,74,0.25)", color: "#16a34a" }}>
          <i className="ri-checkbox-circle-line text-sm" />
          {revokeResult.revoked === 0 ? "No users exceeded the grace period" : `${revokeResult.revoked} user${revokeResult.revoked !== 1 ? "s" : ""} downgraded to Scout`}
        </div>
      )}
    </div>
  );
}
