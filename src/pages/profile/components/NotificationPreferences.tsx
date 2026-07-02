import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

// ── Types ─────────────────────────────────────────────────────────────────────

interface NotifItemPrefs {
  inApp: boolean;
  email: boolean;
}

interface QuietHours {
  enabled: boolean;
  from: string; // "HH:MM"
  to: string;   // "HH:MM"
  days: number[]; // 0=Sun, 1=Mon, ... 6=Sat
}

interface NotifPrefs {
  answers_to_my_questions: NotifItemPrefs;
  replies_to_my_answers: NotifItemPrefs;
  questions_in_my_tags: NotifItemPrefs;
  new_builds_published: NotifItemPrefs;
  system_health_alerts: NotifItemPrefs;
  upgrade_recommendations: NotifItemPrefs;
  community_digest: NotifItemPrefs;
  quiet_hours?: QuietHours;
}

type NotifKey = keyof NotifPrefs;

const DEFAULT_PREFS: NotifPrefs = {
  answers_to_my_questions:  { inApp: true,  email: true  },
  replies_to_my_answers:    { inApp: true,  email: false },
  questions_in_my_tags:     { inApp: true,  email: false },
  new_builds_published:     { inApp: false, email: false },
  system_health_alerts:     { inApp: true,  email: true  },
  upgrade_recommendations:  { inApp: false, email: false },
  community_digest:         { inApp: true,  email: true  },
};

const NOTIF_GROUPS: {
  label: string;
  icon: string;
  color: string;
  items: { key: NotifKey; label: string; desc: string }[];
}[] = [
  {
    label: "Community Q&A",
    icon: "ri-question-answer-line",
    color: "#e8a020",
    items: [
      { key: "answers_to_my_questions", label: "Answers to my questions", desc: "When someone answers a question you asked" },
      { key: "replies_to_my_answers",   label: "Replies to my answers",   desc: "When someone replies to a comment you posted" },
      { key: "questions_in_my_tags",    label: "New questions in my tags", desc: "New questions with tags you follow" },
    ],
  },
  {
    label: "Builds & Community",
    icon: "ri-tools-line",
    color: "#2d6a4f",
    items: [
      { key: "new_builds_published", label: "New community builds", desc: "When someone publishes a verified build" },
      { key: "community_digest",     label: "Community digest",     desc: "A summary of top questions and builds" },
    ],
  },
  {
    label: "My System",
    icon: "ri-stack-line",
    color: "#38bdf8",
    items: [
      { key: "system_health_alerts",    label: "System health alerts",    desc: "When your system health score changes" },
      { key: "upgrade_recommendations", label: "Upgrade recommendations", desc: "When we detect a component upgrade opportunity" },
    ],
  },
];

// ── Mini toggle — 44px touch target wrapper ───────────────────────────────────
function MiniToggle({ checked, onChange, color }: { checked: boolean; onChange: (v: boolean) => void; color: string }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="relative flex items-center justify-center cursor-pointer flex-shrink-0"
      style={{ minWidth: 44, minHeight: 44 }}
      aria-checked={checked}
      role="switch"
    >
      <span
        className="relative w-9 h-5 rounded-full transition-colors flex-shrink-0"
        style={{ background: checked ? color : "var(--color-border)" }}
      >
        <span
          className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
          style={{ transform: checked ? "translateX(17px)" : "translateX(2px)" }}
        />
      </span>
    </button>
  );
}

// ── Channel pill ──────────────────────────────────────────────────────────────
function ChannelCell({ label, checked, onChange, color }: {
  icon: string; label: string; checked: boolean; onChange: (v: boolean) => void; color: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-[8px] uppercase tracking-wider font-bold" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
      <MiniToggle checked={checked} onChange={onChange} color={color} />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function NotificationPreferences() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [mutedUntil, setMutedUntil] = useState<string | null>(null); // ISO date string or null
  const [quietHours, setQuietHours] = useState<QuietHours>({
    enabled: false,
    from: "22:00",
    to: "07:00",
    days: [0, 1, 2, 3, 4, 5, 6],
  });
  const [quietExpanded, setQuietExpanded] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("notification_preferences")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const saved = (data as { notification_preferences?: Partial<NotifPrefs> & { muted_until?: string } } | null)?.notification_preferences;
        if (saved) {
          // Migrate old boolean format to new {inApp, email} format
          const migrated: NotifPrefs = { ...DEFAULT_PREFS };
          (Object.keys(DEFAULT_PREFS) as NotifKey[]).forEach((k) => {
            const v = (saved as Record<string, unknown>)[k];
            if (typeof v === "boolean") {
              migrated[k] = { inApp: v, email: false };
            } else if (v && typeof v === "object" && "inApp" in (v as object)) {
              migrated[k] = v as NotifItemPrefs;
            }
          });
          setPrefs(migrated);
          if (saved.muted_until) setMutedUntil(saved.muted_until);
          if ((saved as { quiet_hours?: QuietHours }).quiet_hours) {
            setQuietHours((saved as { quiet_hours?: QuietHours }).quiet_hours!);
          }
        }
        setLoading(false);
      });
  }, [user]);

  const updateItem = (key: NotifKey, channel: "inApp" | "email", value: boolean) => {
    setPrefs((prev) => ({ ...prev, [key]: { ...prev[key], [channel]: value } }));
    setDirty(true);
  };

  const isMuted = mutedUntil ? new Date(mutedUntil) > new Date() : false;

  const handleMuteToggle = (days: number | null) => {
    if (days === null) {
      setMutedUntil(null);
      setDirty(true);
    } else {
      const until = new Date();
      until.setDate(until.getDate() + days);
      setMutedUntil(until.toISOString());
      setDirty(true);
    }
  };

  const muteLabel = () => {
    if (!mutedUntil) return null;
    const d = new Date(mutedUntil);
    const now = new Date();
    const diffDays = Math.ceil((d.getTime() - now.getTime()) / 86400000);
    if (diffDays <= 0) return null;
    if (diffDays === 1) return "until tomorrow";
    if (diffDays <= 7) return `for ${diffDays} more days`;
    return `until ${d.toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`;
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    const payload = { ...prefs, muted_until: mutedUntil ?? undefined, quiet_hours: quietHours };
    const { error } = await supabase
      .from("profiles")
      .update({ notification_preferences: payload })
      .eq("id", user.id);
    if (error) showToast("Failed to save preferences", "error");
    else { showToast("Notification preferences saved", "success"); setDirty(false); }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-learn) 20%, transparent)", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* ── Mute all master toggle ── */}
      <div className="rounded-xl border border-[var(--color-surface-border)] overflow-hidden">
        <div className="flex items-center gap-3 px-3 py-2.5" style={{ background: isMuted ? "color-mix(in srgb, var(--color-warning) 6%, transparent)" : "var(--color-surface)" }}>
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: isMuted ? "color-mix(in srgb, var(--color-warning) 12%, transparent)" : "color-mix(in srgb, var(--color-ink-muted) 5%, transparent)" }}>
            <i className={`${isMuted ? "ri-volume-mute-line" : "ri-notification-3-line"} text-sm`} style={{ color: isMuted ? "var(--color-warning)" : "var(--color-ink-faint)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
              {isMuted ? `All notifications muted ${muteLabel() ?? ""}` : "All notifications active"}
            </p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
              {isMuted ? "Individual settings paused while muted" : "Pause all notifications temporarily"}
            </p>
          </div>
          {isMuted && (
            <button
              onClick={() => handleMuteToggle(null)}
              className="text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap transition-colors"
              style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
            >
              Unmute
            </button>
          )}
        </div>
        {!isMuted && (
          <div className="flex border-t border-[var(--color-surface-border)]">
            {[
              { label: "1 day", days: 1 },
              { label: "3 days", days: 3 },
              { label: "1 week", days: 7 },
              { label: "1 month", days: 30 },
            ].map((opt, i) => (
              <button
                key={opt.days}
                onClick={() => handleMuteToggle(opt.days)}
                className={`flex-1 py-2 text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${i > 0 ? "border-l border-[var(--color-surface-border)]" : ""}`}
                style={{ color: "var(--color-ink-faint)" }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Column headers */}
      <div className="flex items-center justify-end gap-4 pr-1">
        <div className="flex items-center gap-1.5">
          <i className="ri-notification-3-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>In-App</span>
        </div>
        <div className="flex items-center gap-1.5">
          <i className="ri-mail-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
          <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Email</span>
        </div>
      </div>

      {/* Notification groups */}
      {NOTIF_GROUPS.map((group) => (
        <div key={group.label}>
          <div className="flex items-center gap-1.5 mb-2">
            <i className={`${group.icon} text-[10px]`} style={{ color: group.color }} />
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: group.color }}>{group.label}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            {group.items.map((item) => {
              const itemPrefs = prefs[item.key];
              const isActive = itemPrefs.inApp || itemPrefs.email;
              return (
                <div
                  key={item.key}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-[var(--color-surface-border)] transition-colors"
                  style={{ background: isActive ? "var(--color-surface)" : "var(--color-card)" }}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold leading-tight" style={{ color: isActive ? "var(--color-ink)" : "var(--color-ink-faint)" }}>{item.label}</p>
                    <p className="text-[9px] mt-0.5 leading-tight" style={{ color: "var(--color-ink-faint)" }}>{item.desc}</p>
                  </div>
                  {/* In-app toggle */}
                  <ChannelCell
                    icon="ri-notification-3-line"
                    label="App"
                    checked={itemPrefs.inApp}
                    onChange={(v) => updateItem(item.key, "inApp", v)}
                    color={group.color}
                  />
                  {/* Email toggle */}
                  <ChannelCell
                    icon="ri-mail-line"
                    label="Email"
                    checked={itemPrefs.email}
                    onChange={(v) => updateItem(item.key, "email", v)}
                    color={group.color}
                  />
                  {/* spacer to prevent layout shift */}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* ── Quiet Hours ── */}
      <div className="rounded-xl border border-[var(--color-surface-border)] overflow-hidden">
        <button
          onClick={() => setQuietExpanded((v) => !v)}
          className="w-full flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors text-left"
          style={{ background: quietHours.enabled ? "color-mix(in srgb, #38bdf8 5%, transparent)" : "transparent" }}
        >
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: quietHours.enabled ? "color-mix(in srgb, #38bdf8 12%, transparent)" : "color-mix(in srgb, var(--color-ink-muted) 5%, transparent)" }}>
            <i className="ri-moon-line text-sm" style={{ color: quietHours.enabled ? "#38bdf8" : "var(--color-ink-faint)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Quiet Hours</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
              {quietHours.enabled
                ? `Active ${quietHours.from}–${quietHours.to} on selected days`
                : "Schedule a recurring do-not-disturb window"}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {quietHours.enabled && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(56,189,248,0.12)", color: "#38bdf8" }}>ON</span>
            )}
            <i className={`${quietExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
          </div>
        </button>

        {quietExpanded && (
          <div className="border-t border-[var(--color-surface-border)] px-3 py-3 flex flex-col gap-3">
            {/* Enable toggle */}
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>Enable quiet hours</span>
              <MiniToggle
                checked={quietHours.enabled}
                onChange={(v) => { setQuietHours((q) => ({ ...q, enabled: v })); setDirty(true); }}
                color="#38bdf8"
              />
            </div>

            {/* Time range */}
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>From</label>
                <input
                  type="time"
                  value={quietHours.from}
                  onChange={(e) => { setQuietHours((q) => ({ ...q, from: e.target.value })); setDirty(true); }}
                  disabled={!quietHours.enabled}
                  className="w-full rounded-lg border px-2 py-1.5 text-xs focus:outline-none disabled:opacity-40"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink)", background: "var(--color-surface)" }}
                />
              </div>
              <div className="flex-shrink-0 mt-4">
                <i className="ri-arrow-right-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <div className="flex-1">
                <label className="text-[9px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>To</label>
                <input
                  type="time"
                  value={quietHours.to}
                  onChange={(e) => { setQuietHours((q) => ({ ...q, to: e.target.value })); setDirty(true); }}
                  disabled={!quietHours.enabled}
                  className="w-full rounded-lg border px-2 py-1.5 text-xs focus:outline-none disabled:opacity-40"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink)", background: "var(--color-surface)" }}
                />
              </div>
            </div>

            {/* Day selector */}
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Active on</label>
              <div className="flex gap-1">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d, i) => {
                  const active = quietHours.days.includes(i);
                  return (
                    <button
                      key={d}
                      disabled={!quietHours.enabled}
                      onClick={() => {
                        setQuietHours((q) => ({
                          ...q,
                          days: active ? q.days.filter((x) => x !== i) : [...q.days, i].sort(),
                        }));
                        setDirty(true);
                      }}
                      className="flex-1 py-1.5 rounded-lg text-[9px] font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40"
                      style={active
                        ? { background: "color-mix(in srgb, #38bdf8 12%, transparent)", border: "1px solid color-mix(in srgb, #38bdf8 30%, transparent)", color: "#0ea5e9" }
                        : { background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-ink-faint)" }}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
              In-app notifications will be suppressed during quiet hours. Email notifications are unaffected.
            </p>
          </div>
        )}
      </div>

      {/* Info note */}
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)]">
        <i className="ri-information-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
          <strong style={{ color: "var(--color-ink-muted)" }}>In-App</strong> — notifications slide in from the bottom-right and appear in the bell icon history.
          <br />
          <strong style={{ color: "var(--color-ink-muted)" }}>Email</strong> — sent to your registered email address. Digest emails batch multiple items.
        </p>
      </div>

      {/* Save button */}
      {dirty && (
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          style={{ background: "var(--color-learn)" }}
        >
          {saving ? (
            <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
          ) : (
            <><i className="ri-save-line" />Save Preferences</>
          )}
        </button>
      )}
    </div>
  );
}
