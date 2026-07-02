import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { UserRow, PaletteProps, formatDate, formatRelative, TIER_META } from "./types";

// ─── Types ────────────────────────────────────────────────────────────────────
interface ModAction {
  id: string;
  action_type: string;
  reason: string | null;
  created_at: string;
  appeal_status: string | null;
}

interface UserFlag {
  id: string;
  target_type: string;
  reason: string | null;
  created_at: string;
}

interface LoginAnomaly {
  id: string;
  anomaly_type: string;
  severity: string;
  ip_address: string | null;
  location_approx: string | null;
  was_blocked: boolean;
  created_at: string;
}

// ─── Admin Notes ──────────────────────────────────────────────────────────────
function AdminNotesPanel({ user, onUpdate, accent, border, text, textFaint, cardBg }: {
  user: UserRow; onUpdate: (p: Partial<UserRow>) => void;
  accent: string; border: string; text: string; textFaint: string; cardBg: string;
}) {
  const existingNotes = (user.metadata as Record<string, unknown> | null)?.admin_notes as string ?? "";
  const [notes, setNotes] = useState(existingNotes);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const newMeta = { ...(user.metadata ?? {}), admin_notes: notes, admin_notes_updated_at: new Date().toISOString() };
    await supabase.from("profiles").update({ metadata: newMeta }).eq("id", user.id);
    onUpdate({ metadata: newMeta });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.2)" }}>
        <i className="ri-lock-line text-[var(--color-warning)] text-sm flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-[var(--color-warning)] leading-relaxed">
          Internal notes are <strong>never visible to the user</strong>. Use for support context, billing notes, or team handover info.
        </p>
      </div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Add internal notes... e.g. Extended trial for high-value prospect, Founding member #4 treat with care"
        rows={4}
        className="w-full text-xs px-3 py-2.5 rounded-xl focus:outline-none resize-none leading-relaxed"
        style={{ border: `1px solid ${notes !== existingNotes ? accent : border}`, color: text, background: cardBg, transition: "border-color 0.15s" }}
      />
      <div className="flex items-center justify-between">
        <p className="text-[9px]" style={{ color: textFaint }}>
          {(user.metadata as Record<string, unknown> | null)?.admin_notes_updated_at
            ? `Last updated ${formatRelative((user.metadata as Record<string, unknown>).admin_notes_updated_at as string)}`
            : "No notes yet"}
        </p>
        <button onClick={handleSave} disabled={saving || notes === existingNotes}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all disabled:opacity-40 whitespace-nowrap"
          style={saved ? { background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" } : { background: `${accent}12`, color: accent, border: `1px solid ${accent}25` }}>
          {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : saved ? <i className="ri-checkbox-circle-line text-xs" /> : <i className="ri-save-line text-xs" />}
          {saved ? "Saved" : "Save Notes"}
        </button>
      </div>
    </div>
  );
}

// ─── Subscription Info ──────────────────────────────────────────────────────────
function SubscriptionInfoPanel({ user, accent, border, text, textMuted, textFaint }: {
  user: UserRow; accent: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  const [subDetail, setSubDetail] = useState<{ current_period_end: string | null; cancel_at_period_end: boolean; interval: string | null } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user.stripe_subscription_id) return;
    setLoading(true);
    // Fetch from our edge function or directly from profiles if we store it
    // For now read from stripe_current_period_end if stored on profile
    const periodEnd = (user as Record<string, unknown>).stripe_current_period_end as string | null;
    if (periodEnd) {
      setSubDetail({ current_period_end: periodEnd, cancel_at_period_end: false, interval: null });
    }
    setLoading(false);
  }, [user]);

  const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
    active:   { label: "Active",    color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)" },
    trialing: { label: "Trialing",  color: "#0ea5e9", bg: "rgba(14,165,233,0.08)" },
    past_due: { label: "Past Due",  color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)" },
    canceled: { label: "Canceled",  color: "var(--color-ink-muted)", bg: "rgba(107,124,110,0.08)" },
    paused:   { label: "Paused",    color: "#d97706", bg: "rgba(217,119,6,0.08)" },
  };

  const status = user.stripe_subscription_status;
  const sm = STATUS_META[status ?? ""] ?? { label: status ?? "None", color: textMuted, bg: "color-mix(in srgb, #000 4%, transparent)" };
  const tier = user.stripe_subscription_tier;
  const isFounder = user.is_founding_member;

  if (!status && !tier && !isFounder) {
    return (
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
        <i className="ri-vip-diamond-line text-sm" style={{ color: textFaint }} />
        <p className="text-xs" style={{ color: textFaint }}>No active subscription — Scout (free)</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Status + tier row */}
      <div className="flex items-center gap-2 flex-wrap">
        {status && (
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full" style={{ background: sm.bg, color: sm.color }}>
            <i className="ri-checkbox-circle-line mr-1 text-[9px]" />{sm.label}
          </span>
        )}
        {tier && (
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full capitalize" style={{ background: `${accent}10`, color: accent }}>
            {tier}
          </span>
        )}
        {isFounder && (
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full" style={{ background: "rgba(180,83,9,0.1)", color: "#b45309" }}>
            <i className="ri-vip-crown-line mr-1 text-[9px]" />
            Founding #{user.founding_number ?? "?"} · {user.founding_tier}
          </span>
        )}
      </div>

      {/* Detail rows */}
      <div className="flex flex-col gap-1.5 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
        {[
          { label: "Customer ID",    value: user.stripe_customer_id ?? "—",      mono: true },
          { label: "Subscription ID", value: user.stripe_subscription_id ?? "—", mono: true },
          { label: "Tier",           value: tier ?? "scout",                     mono: false },
          { label: "Status",         value: status ?? "none",                    mono: false },
          { label: "Renewal date",   value: subDetail?.current_period_end ? formatDate(subDetail.current_period_end) : "—", mono: false },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-2">
            <span className="text-[10px]" style={{ color: textFaint }}>{row.label}</span>
            <span className={`text-[10px] font-semibold truncate max-w-[200px] ${row.mono ? "font-mono" : ""}`} style={{ color: text }}>
              {row.value}
            </span>
          </div>
        ))}
      </div>

      {loading && <p className="text-[9px]" style={{ color: textFaint }}>Loading subscription details...</p>}
    </div>
  );
}

// ─── Tier Override ────────────────────────────────────────────────────────────
function TierOverridePanel({ user, onUpdate, accent, border, text, textMuted, textFaint, cardBg }: {
  user: UserRow; onUpdate: (p: Partial<UserRow>) => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}) {
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const tiers = [
    { value: "scout",     label: "Scout (Free)",   color: "var(--color-ink-muted)", icon: "ri-compass-3-line" },
    { value: "builder",   label: "Builder",        color: "#0ea5e9", icon: "ri-tools-line" },
    { value: "traveller", label: "Traveller",      color: "var(--color-warning)", icon: "ri-map-2-line" },
    { value: "vanlifer",  label: "Vanlifer",       color: "var(--color-success)", icon: "ri-vip-diamond-line" },
  ];

  const currentTier = user.stripe_subscription_tier ?? (
    user.stripe_subscription_status === "active" || user.stripe_subscription_status === "trialing" ? "builder" : "scout"
  );

  const handleOverride = async (tier: string) => {
    setSaving(true);
    const isActive = tier !== "scout";
    await supabase.from("profiles").update({
      stripe_subscription_tier: tier === "scout" ? null : tier,
      stripe_subscription_status: isActive ? "active" : null,
      metadata: { ...(user.metadata ?? {}), tier_override: tier, tier_override_at: new Date().toISOString(), tier_override_by: "admin" },
    }).eq("id", user.id);
    onUpdate({
      stripe_subscription_tier: tier === "scout" ? null : tier,
      stripe_subscription_status: isActive ? "active" : null,
    });
    setToast(`Tier set to ${tier}`);
    setTimeout(() => setToast(null), 3000);
    setSaving(false);
  };

  return (
    <div className="flex flex-col gap-3 relative">
      {toast && (
        <div className="absolute -top-2 left-0 right-0 z-10 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: "rgba(22,163,74,0.12)", border: "1px solid rgba(22,163,74,0.25)", color: "#16a34a" }}>
          <i className="ri-checkbox-circle-line text-sm" />{toast}
        </div>
      )}
      <div className="flex items-start gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(14,165,233,0.05)", border: "1px solid rgba(14,165,233,0.2)" }}>
        <i className="ri-information-line text-[var(--color-info)] text-sm flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-[var(--color-info)] leading-relaxed">Manual override bypasses Stripe. Use for trial extensions, billing fixes, or special cases. Logged to metadata.</p>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {tiers.map((t) => {
          const isActive = currentTier === t.value;
          const m = TIER_META[t.value] ?? { color: t.color, bg: `${t.color}10` };
          return (
            <button key={t.value} onClick={() => handleOverride(t.value)} disabled={saving || isActive}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all cursor-pointer disabled:opacity-60 text-left"
              style={isActive ? { background: m.bg, border: `1px solid ${m.color}30`, color: m.color } : { border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
              <i className={`${t.icon} text-sm flex-shrink-0`} style={{ color: isActive ? m.color : textMuted }} />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold truncate">{t.label}</p>
              </div>
              {isActive && <i className="ri-checkbox-circle-fill text-sm flex-shrink-0" style={{ color: m.color }} />}
              {saving && !isActive && <i className="ri-loader-4-line animate-spin text-xs flex-shrink-0" style={{ color: textFaint }} />}
            </button>
          );
        })}
      </div>
      {(user.metadata as Record<string, unknown> | null)?.tier_override && (
        <p className="text-[9px]" style={{ color: textFaint }}>
          <i className="ri-edit-line" /> Override set {formatRelative((user.metadata as Record<string, unknown>).tier_override_at as string)} by admin
        </p>
      )}
    </div>
  );
}

// ─── Moderation History ───────────────────────────────────────────────────────
function ModerationHistoryPanel({ userId, accent, border, text, textMuted, textFaint }: {
  userId: string; accent: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  const [actions, setActions] = useState<ModAction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("community_warning_actions")
      .select("id, action_type, reason, created_at, appeal_status")
      .eq("target_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10)
      .then(({ data }) => { setActions((data ?? []) as ModAction[]); setLoading(false); });
  }, [userId]);

  const ACTION_META: Record<string, { label: string; color: string; icon: string }> = {
    warn:    { label: "Warning",    color: "var(--color-warning)", icon: "ri-alert-line" },
    mute:    { label: "Muted",      color: "#d97706", icon: "ri-volume-mute-line" },
    suspend: { label: "Suspended",  color: "var(--color-danger)", icon: "ri-user-forbid-line" },
    ban:     { label: "Banned",     color: "#7c3aed", icon: "ri-forbid-line" },
    note:    { label: "Note",       color: "var(--color-ink-muted)", icon: "ri-sticky-note-line" },
  };

  if (loading) return <div className="flex items-center justify-center py-4"><div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} /></div>;

  if (actions.length === 0) return (
    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
      <i className="ri-shield-check-line text-sm" style={{ color: textFaint }} />
      <p className="text-xs" style={{ color: textFaint }}>No moderation actions on record</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-1.5">
      {actions.map((a) => {
        const m = ACTION_META[a.action_type] ?? { label: a.action_type, color: textMuted, icon: "ri-shield-line" };
        return (
          <div key={a.id} className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: `${m.color}06`, border: `1px solid ${m.color}20` }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${m.color}12` }}>
              <i className={`${m.icon} text-[10px]`} style={{ color: m.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold" style={{ color: m.color }}>{m.label}</span>
                {a.appeal_status && (
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
                    style={{ background: a.appeal_status === "approved" ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "rgba(107,124,110,0.1)", color: a.appeal_status === "approved" ? "var(--color-success)" : textMuted }}>
                    Appeal: {a.appeal_status}
                  </span>
                )}
              </div>
              {a.reason && <p className="text-[10px] mt-0.5 truncate" style={{ color: textMuted }}>{a.reason}</p>}
              <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>{formatRelative(a.created_at)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Reports Filed Against User ───────────────────────────────────────────────
function ReportsPanel({ userId, accent, border, text, textMuted, textFaint }: {
  userId: string; accent: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  const [flags, setFlags] = useState<UserFlag[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // community_flags uses target_id — we look for flags where reporter is this user OR target is this user
    supabase.from("community_flags")
      .select("id, target_type, reason, created_at")
      .eq("reporter_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10)
      .then(({ data }) => { setFlags((data ?? []) as UserFlag[]); setLoading(false); });
  }, [userId]);

  if (loading) return <div className="flex items-center justify-center py-4"><div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} /></div>;

  if (flags.length === 0) return (
    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
      <i className="ri-flag-line text-sm" style={{ color: textFaint }} />
      <p className="text-xs" style={{ color: textFaint }}>No reports on record</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-1.5">
      {flags.map((f) => (
        <div key={f.id} className="flex items-start gap-2.5 px-3 py-2 rounded-xl" style={{ background: "rgba(220,38,38,0.04)", border: "1px solid rgba(220,38,38,0.12)" }}>
          <i className="ri-flag-line text-[var(--color-danger)] text-sm flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-[var(--color-danger)] capitalize">{f.target_type ?? "content"} flagged</span>
            </div>
            {f.reason && <p className="text-[10px] mt-0.5 truncate" style={{ color: textMuted }}>{f.reason}</p>}
            <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>{formatRelative(f.created_at)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Login Anomalies ──────────────────────────────────────────────────────────
function SecurityPanel({ userId, accent, border, text, textMuted, textFaint }: {
  userId: string; accent: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  const [anomalies, setAnomalies] = useState<LoginAnomaly[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("login_anomalies")
      .select("id, anomaly_type, severity, ip_address, location_approx, was_blocked, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(8)
      .then(({ data }) => { setAnomalies((data ?? []) as LoginAnomaly[]); setLoading(false); });
  }, [userId]);

  const SEVERITY_META: Record<string, { color: string; bg: string }> = {
    high:   { color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)" },
    medium: { color: "#d97706", bg: "rgba(217,119,6,0.08)" },
    low:    { color: "var(--color-ink-muted)", bg: "rgba(107,124,110,0.06)" },
  };

  if (loading) return <div className="flex items-center justify-center py-4"><div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} /></div>;

  if (anomalies.length === 0) return (
    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(22,163,74,0.05)", border: "1px solid rgba(22,163,74,0.2)" }}>
      <i className="ri-shield-check-line text-sm text-[var(--color-success)]" />
      <p className="text-xs text-[var(--color-success)]">No login anomalies detected</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-1.5">
      {anomalies.map((a) => {
        const sm = SEVERITY_META[a.severity] ?? SEVERITY_META.low;
        return (
          <div key={a.id} className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: sm.bg, border: `1px solid ${sm.color}20` }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${sm.color}12` }}>
              <i className="ri-shield-keyhole-line text-[10px]" style={{ color: sm.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold capitalize" style={{ color: sm.color }}>{a.anomaly_type.replace(/_/g, " ")}</span>
                <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full uppercase" style={{ background: `${sm.color}12`, color: sm.color }}>{a.severity}</span>
                {a.was_blocked && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]">Blocked</span>}
              </div>
              <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                {a.ip_address && <p className="text-[9px] font-mono" style={{ color: textMuted }}>{String(a.ip_address)}</p>}
                {a.location_approx && <p className="text-[9px]" style={{ color: textFaint }}>{a.location_approx}</p>}
              </div>
              <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>{formatRelative(a.created_at)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Send Notification ────────────────────────────────────────────────────────
function SendNotificationPanel({ user, accent, border, text, textMuted, textFaint, cardBg }: {
  user: UserRow; accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSend = async () => {
    if (!title.trim() || !body.trim()) return;
    setSending(true);
    try {
      await supabase.functions.invoke("send-push-notification", {
        body: { user_id: user.id, title: title.trim(), body: body.trim(), type: "admin_message" },
      });
      setSent(true);
      setTitle("");
      setBody("");
      setTimeout(() => setSent(false), 3000);
    } catch {
      // silent fail — notification may not be set up
    }
    setSending(false);
  };

  return (
    <div className="flex flex-col gap-2">
      {sent && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: "rgba(22,163,74,0.1)", border: "1px solid rgba(22,163,74,0.25)", color: "#16a34a" }}>
          <i className="ri-checkbox-circle-line text-sm" />Notification sent
        </div>
      )}
      <input type="text" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)}
        className="w-full text-xs px-3 py-2 rounded-lg focus:outline-none"
        style={{ border: `1px solid ${border}`, color: text, background: cardBg }} />
      <textarea placeholder="Message body..." value={body} onChange={(e) => setBody(e.target.value)} rows={3}
        className="w-full text-xs px-3 py-2 rounded-lg focus:outline-none resize-none"
        style={{ border: `1px solid ${border}`, color: text, background: cardBg }} />
      <button onClick={handleSend} disabled={sending || !title.trim() || !body.trim()}
        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all disabled:opacity-40 whitespace-nowrap"
        style={{ background: `${accent}12`, color: accent, border: `1px solid ${accent}25` }}>
        {sending ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-send-plane-line text-xs" />}
        Send Push Notification
      </button>
      <p className="text-[9px]" style={{ color: textFaint }}>Only delivered if user has push notifications enabled</p>
    </div>
  );
}

// ─── Support Tickets ──────────────────────────────────────────────────────────
function SupportTicketsPanel({ userId, accent, border, text, textMuted, textFaint }: {
  userId: string; accent: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  const [tickets, setTickets] = useState<{ id: string; category: string; description: string; status: string; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("support_tickets")
      .select("id, category, description, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => { setTickets((data ?? []) as typeof tickets); setLoading(false); });
  }, [userId]);

  const STATUS_META: Record<string, { color: string; bg: string }> = {
    open:       { color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)" },
    in_progress:{ color: "#d97706", bg: "rgba(217,119,6,0.08)" },
    resolved:   { color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)" },
    closed:     { color: "var(--color-ink-muted)", bg: "rgba(107,124,110,0.06)" },
  };

  if (loading) return <div className="flex items-center justify-center py-4"><div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} /></div>;

  if (tickets.length === 0) return (
    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
      <i className="ri-customer-service-2-line text-sm" style={{ color: textFaint }} />
      <p className="text-xs" style={{ color: textFaint }}>No support tickets</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-1.5">
      {tickets.map((t) => {
        const sm = STATUS_META[t.status] ?? STATUS_META.open;
        return (
          <div key={t.id} className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: sm.bg }}>
              <i className="ri-customer-service-2-line text-[10px]" style={{ color: sm.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold capitalize" style={{ color: text }}>{t.category ?? "General"}</span>
                <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full capitalize" style={{ background: sm.bg, color: sm.color }}>{t.status?.replace("_", " ")}</span>
              </div>
              {t.description && <p className="text-[10px] mt-0.5 line-clamp-1" style={{ color: textMuted }}>{t.description}</p>}
              <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>{formatRelative(t.created_at)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Watt AI Question Count ─────────────────────────────────────────────
function WattQuestionResetPanel({ user, onUpdate, accent, border, text, textMuted, textFaint, cardBg }: {
  user: UserRow; onUpdate: (p: Partial<UserRow>) => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}) {
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const used = user.watt_questions_used ?? 0;
  const resetAt = user.watt_questions_reset_at;

  const handleReset = async () => {
    setSaving(true);
    const now = new Date().toISOString();
    await supabase.from("profiles").update({
      watt_questions_used: 0,
      watt_questions_reset_at: now,
      metadata: {
        ...(user.metadata ?? {}),
        watt_questions_reset_by_admin: true,
        watt_questions_reset_at: now,
      },
    }).eq("id", user.id);
    onUpdate({
      watt_questions_used: 0,
      watt_questions_reset_at: now,
    });
    setConfirmReset(false);
    setToast("Watt AI questions reset to 0");
    setTimeout(() => setToast(null), 3000);
    setSaving(false);
  };

  return (
    <div className="flex flex-col gap-2">
      {toast && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: "rgba(22,163,74,0.1)", border: "1px solid rgba(22,163,74,0.25)", color: "#16a34a" }}>
          <i className="ri-checkbox-circle-line text-sm" />{toast}
        </div>
      )}
      <div className="flex items-start gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(14,165,233,0.05)", border: "1px solid rgba(14,165,233,0.2)" }}>
        <i className="ri-information-line text-[var(--color-info)] text-sm flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-[var(--color-info)] leading-relaxed">
          Watt AI has a monthly quota for free users. Resetting this count lets the user ask more questions immediately.
        </p>
      </div>
      <div className="flex items-center justify-between px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
        <div>
          <p className="text-sm font-black" style={{ color: used >= 3 ? "var(--color-danger)" : accent }}>{used}</p>
          <p className="text-[9px]" style={{ color: textFaint }}>questions used this month</p>
          {resetAt && <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>Reset at {formatDate(resetAt)}</p>}
        </div>
        {!confirmReset ? (
          <button onClick={() => setConfirmReset(true)} disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "rgba(234,88,12,0.08)", color: "#ea580c", border: "1px solid rgba(234,88,12,0.2)" }}>
            <i className="ri-refresh-line text-xs" />Reset
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button onClick={handleReset} disabled={saving}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-check-line text-xs" />}Yes, reset
            </button>
            <button onClick={() => setConfirmReset(false)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              style={{ border: `1px solid ${border}`, color: textMuted }}>Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Community Question Count ───────────────────────────────────────────
function CommunityQuestionResetPanel({ user, onUpdate, accent, border, text, textMuted, textFaint, cardBg }: {
  user: UserRow; onUpdate: (p: Partial<UserRow>) => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}) {
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const used = user.questions_this_month ?? 0;
  const resetAt = user.questions_month_reset_at;

  const handleReset = async () => {
    setSaving(true);
    const now = new Date().toISOString();
    await supabase.from("profiles").update({
      questions_this_month: 0,
      questions_month_reset_at: now,
      metadata: {
        ...(user.metadata ?? {}),
        community_questions_reset_by_admin: true,
        community_questions_reset_at: now,
      },
    }).eq("id", user.id);
    onUpdate({
      questions_this_month: 0,
      questions_month_reset_at: now,
    });
    setConfirmReset(false);
    setToast("Community questions reset to 0");
    setTimeout(() => setToast(null), 3000);
    setSaving(false);
  };

  return (
    <div className="flex flex-col gap-2">
      {toast && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)", color: "var(--color-success)" }}>
          <i className="ri-checkbox-circle-line text-sm" />{toast}
        </div>
      )}
      <div className="flex items-start gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(14,165,233,0.05)", border: "1px solid rgba(14,165,233,0.2)" }}>
        <i className="ri-information-line text-[var(--color-info)] text-sm flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-[var(--color-info)] leading-relaxed">
          Community questions have a monthly limit per tier. Resetting this count lets the user post more questions immediately.
        </p>
      </div>
      <div className="flex items-center justify-between px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
        <div>
          <p className="text-sm font-black" style={{ color: used >= 5 ? "var(--color-danger)" : accent }}>{used}</p>
          <p className="text-[9px]" style={{ color: textFaint }}>community questions this month</p>
          {resetAt && <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>Reset at {formatDate(resetAt)}</p>}
        </div>
        {!confirmReset ? (
          <button onClick={() => setConfirmReset(true)} disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "rgba(234,88,12,0.08)", color: "#ea580c", border: "1px solid rgba(234,88,12,0.2)" }}>
            <i className="ri-refresh-line text-xs" />Reset
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button onClick={handleReset} disabled={saving}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-check-line text-xs" />}Yes, reset
            </button>
            <button onClick={() => setConfirmReset(false)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              style={{ border: `1px solid ${border}`, color: textMuted }}>Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main AccountTab ──────────────────────────────────────────────────────────
interface Props extends PaletteProps {
  user: UserRow;
  onUpdate: (patch: Partial<UserRow>) => void;
}

export default function AccountTab({ user, onUpdate, accent, border, text, textMuted, textFaint, cardBg }: Props) {
  const [muteHours, setMuteHours] = useState(24);
  const [muteReason, setMuteReason] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [section, setSection] = useState<"main" | "moderation" | "security" | "notify">("main");

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };
  const isMuted = user.muted_until && new Date(user.muted_until) > new Date();

  const handleSuspend = async () => {
    setSaving("suspend");
    const newVal = !user.is_suspended;
    await supabase.from("profiles").update({ is_suspended: newVal }).eq("id", user.id);
    onUpdate({ is_suspended: newVal });
    showToast(newVal ? "User suspended" : "Suspension lifted");
    setSaving(null);
  };

  const handleMute = async () => {
    setSaving("mute");
    const until = new Date(Date.now() + muteHours * 3600000).toISOString();
    await supabase.from("profiles").update({ muted_until: until, mute_reason: muteReason || "Admin mute" }).eq("id", user.id);
    onUpdate({ muted_until: until, mute_reason: muteReason || "Admin mute" });
    showToast(`Muted for ${muteHours}h`);
    setSaving(null);
  };

  const handleUnmute = async () => {
    setSaving("unmute");
    await supabase.from("profiles").update({ muted_until: null, mute_reason: null }).eq("id", user.id);
    onUpdate({ muted_until: null, mute_reason: null });
    showToast("Mute removed");
    setSaving(null);
  };

  const handleResetWarnings = async () => {
    setSaving("warnings");
    await supabase.from("profiles").update({ warning_count: 0 }).eq("id", user.id);
    onUpdate({ warning_count: 0 });
    showToast("Warnings reset to 0");
    setSaving(null);
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const { data, error } = await supabase.functions.invoke("export-user-data", { body: { target_user_id: user.id } });
      if (error) throw error;
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `user-export-${user.email.replace("@", "-at-")}-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Export downloaded");
    } catch { showToast("Export failed — check edge function"); }
    setExporting(false);
  };

  const handleDeleteRequest = async () => {
    if (!confirm(`Mark ${user.display_name || user.email} for deletion? This is reversible.`)) return;
    setSaving("delete");
    await supabase.from("profiles").update({ deletion_requested: true, deletion_requested_at: new Date().toISOString() } as Record<string, unknown>).eq("id", user.id);
    showToast("Deletion request flagged");
    setSaving(null);
  };

  const SUB_SECTIONS = [
    { id: "main",       label: "Account",    icon: "ri-settings-3-line" },
    { id: "moderation", label: "Mod History", icon: "ri-shield-line" },
    { id: "security",   label: "Security",   icon: "ri-lock-line" },
    { id: "notify",     label: "Notify",     icon: "ri-notification-3-line" },
  ] as const;

  return (
    <div className="flex flex-col gap-4 relative">
      {toast && (
        <div className="absolute top-0 left-0 right-0 z-10 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }}>
          <i className="ri-checkbox-circle-line text-sm" />{toast}
        </div>
      )}

      {/* Sub-section nav */}
      <div className="flex gap-1 flex-wrap">
        {SUB_SECTIONS.map((s) => (
          <button key={s.id} onClick={() => setSection(s.id)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer whitespace-nowrap"
            style={section === s.id ? { background: `${accent}12`, color: accent, border: `1px solid ${accent}30` } : { border: `1px solid ${border}`, color: textMuted }}>
            <i className={`${s.icon} text-[10px]`} />{s.label}
          </button>
        ))}
      </div>

      {/* ── MAIN ── */}
      {section === "main" && (
        <>
          {/* Admin Notes */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Admin Notes</p>
            <AdminNotesPanel user={user} onUpdate={onUpdate} accent={accent} border={border} text={text} textFaint={textFaint} cardBg={cardBg ?? "#fff"} />
          </div>

          {/* Subscription Info */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Subscription</p>
            <SubscriptionInfoPanel user={user} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} />
          </div>

          {/* Tier Override */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Subscription Tier Override</p>
            <TierOverridePanel user={user} onUpdate={onUpdate} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg ?? "#fff"} />
          </div>

          {/* Question Quotas */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Watt AI Quota</p>
            <WattQuestionResetPanel user={user} onUpdate={onUpdate} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg ?? "#fff"} />
          </div>
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Community Question Quota</p>
            <CommunityQuestionResetPanel user={user} onUpdate={onUpdate} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg ?? "#fff"} />
          </div>

          {/* Support Tickets */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Support Tickets</p>
            <SupportTicketsPanel userId={user.id} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} />
          </div>

          {/* Account status */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Account Status</p>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold" style={{ color: text }}>Suspension</p>
                  <p className="text-[10px]" style={{ color: textFaint }}>Blocks all login access</p>
                </div>
                <button onClick={handleSuspend} disabled={saving === "suspend"}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  style={user.is_suspended ? { background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" } : { background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                  {saving === "suspend" ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className={user.is_suspended ? "ri-user-follow-line text-xs" : "ri-user-forbid-line text-xs"} />}
                  {user.is_suspended ? "Lift Suspension" : "Suspend Account"}
                </button>
              </div>
              <div style={{ borderTop: `1px solid ${border}`, paddingTop: "12px" }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-black" style={{ color: (user.warning_count ?? 0) >= 3 ? "var(--color-danger)" : text }}>{user.warning_count ?? 0}</span>
                    <span className="text-[10px]" style={{ color: textFaint }}>warnings issued</span>
                  </div>
                  {(user.warning_count ?? 0) > 0 && (
                    <button onClick={handleResetWarnings} disabled={saving === "warnings"}
                      className="text-[10px] font-semibold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                      style={{ color: textMuted, border: `1px solid ${border}` }}>Reset to 0</button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Mute */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Community Mute</p>
            {isMuted ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "rgba(217,119,6,0.08)", border: "1px solid rgba(217,119,6,0.2)" }}>
                  <i className="ri-volume-mute-line text-[var(--color-warning)] text-sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[var(--color-warning)]">Muted until {formatDate(user.muted_until)}</p>
                    {user.mute_reason && <p className="text-[10px] text-[var(--color-warning)] truncate">{user.mute_reason}</p>}
                  </div>
                </div>
                <button onClick={handleUnmute} disabled={saving === "unmute"}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                  {saving === "unmute" ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-volume-up-line text-xs" />}Remove Mute
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <select value={muteHours} onChange={(e) => setMuteHours(Number(e.target.value))}
                    className="flex-1 text-xs px-2 py-1.5 rounded-lg focus:outline-none cursor-pointer"
                    style={{ border: `1px solid ${border}`, color: text, background: cardBg }}>
                    {[1, 6, 12, 24, 48, 72, 168, 720].map((h) => (
                      <option key={h} value={h}>{h < 24 ? `${h}h` : h < 168 ? `${h / 24}d` : h < 720 ? `${h / 168}w` : "30d"}</option>
                    ))}
                  </select>
                  <button onClick={handleMute} disabled={saving === "mute"}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "rgba(217,119,6,0.1)", color: "#d97706", border: "1px solid rgba(217,119,6,0.25)" }}>
                    {saving === "mute" ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-volume-mute-line text-xs" />}Mute
                  </button>
                </div>
                <input type="text" placeholder="Reason (optional)" value={muteReason} onChange={(e) => setMuteReason(e.target.value)}
                  className="text-xs px-3 py-1.5 rounded-lg focus:outline-none"
                  style={{ border: `1px solid ${border}`, color: text, background: cardBg }} />
              </div>
            )}
          </div>

          {/* Data & Export */}
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Data & Actions</p>
            <div className="flex flex-col gap-2">
              <button onClick={handleExportData} disabled={exporting}
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors text-left whitespace-nowrap"
                style={{ border: `1px solid ${border}`, color: text, background: cardBg }}>
                {exporting ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-download-line text-xs" />}Export User Data (JSON)
              </button>
              <button onClick={async () => {
                setSaving("confirm");
                await supabase.from("community_audit_log").insert({ action_type: "admin_confirm_email", target_user_id: user.id, note: "Admin triggered email confirmation", created_at: new Date().toISOString() });
                showToast("Logged — use Supabase Auth dashboard to force-confirm");
                setSaving(null);
              }} disabled={saving === "confirm"}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors text-left whitespace-nowrap"
                style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
                <i className="ri-mail-check-line text-xs" />Force Email Confirmation
              </button>
            </div>
          </div>

          {/* Danger */}
          <div className="rounded-xl p-4" style={{ background: "rgba(220,38,38,0.03)", border: "1px solid rgba(220,38,38,0.12)" }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-[var(--color-danger)]">Danger Zone</p>
            <button onClick={handleDeleteRequest} disabled={saving === "delete"}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors text-left w-full whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              {saving === "delete" ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-delete-bin-line text-xs" />}Flag for Deletion
            </button>
          </div>
        </>
      )}

      {/* ── MODERATION ── */}
      {section === "moderation" && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Moderation Actions ({user.warning_count ?? 0} warnings)</p>
            <ModerationHistoryPanel userId={user.id} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} />
          </div>
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Reports Filed by User</p>
            <ReportsPanel userId={user.id} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} />
          </div>
        </div>
      )}

      {/* ── SECURITY ── */}
      {section === "security" && (
        <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Login Anomalies</p>
          <SecurityPanel userId={user.id} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} />
        </div>
      )}

      {/* ── NOTIFY ── */}
      {section === "notify" && (
        <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Send Push Notification</p>
          <SendNotificationPanel user={user} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg ?? "#fff"} />
        </div>
      )}
    </div>
  );
}
