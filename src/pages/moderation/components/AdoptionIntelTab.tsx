import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ─────────────────────────────────────────────────────────────────────

type SignalType = "watt_failure" | "stuck_rig" | "unanswered_question" | "new_user_no_rig" | "feature_never_used";

interface AdoptionSignal {
  id: string;
  type: SignalType;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  userAvatar: string | null;
  detail: string;
  subDetail?: string;
  ageHours: number;
  priority: "high" | "medium" | "low";
}

interface UserProfile {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
  region: string | null;
  rigCount: number;
  rigComplete: boolean;
  featureAdoption: string[];
}

interface OutreachRecord {
  userId: string;
  sentAt: string;
  message: string;
}

interface OutreachTemplate {
  id: string;
  label: string;
  icon: string;
  forTypes: SignalType[];
  message: string;
}

const OUTREACH_TEMPLATES: OutreachTemplate[] = [
  {
    id: "welcome_no_rig",
    label: "Welcome — no rig yet",
    icon: "ri-hand-heart-line",
    forTypes: ["new_user_no_rig"],
    message:
      "Hey! Welcome to the community — I'm one of the advocates here and I just wanted to say hi. If you're thinking about setting up your first rig and not sure where to start, I've been through it myself and happy to point you in the right direction. No pressure at all, just here if you need it!",
  },
  {
    id: "stuck_rig",
    label: "Stuck on rig setup",
    icon: "ri-tools-line",
    forTypes: ["stuck_rig"],
    message:
      "Hey! I noticed you started setting up your rig a little while back — just wanted to check in and see if you got stuck anywhere or if there's anything I can help with. Sometimes the first setup can feel a bit overwhelming but it gets easier once you get going!",
  },
  {
    id: "watt_followup",
    label: "Watt couldn't help — I can",
    icon: "ri-robot-line",
    forTypes: ["watt_failure"],
    message:
      "Hey! I saw you had a question that might not have been fully answered — I'm one of the community advocates here and I'd love to help if I can. What were you trying to figure out? Happy to take a look.",
  },
  {
    id: "unanswered_question",
    label: "Your question needs an answer",
    icon: "ri-question-answer-line",
    forTypes: ["unanswered_question"],
    message:
      "Hey! I spotted your question in the community and wanted to make sure it doesn't get lost. I'll try to get someone with the right knowledge to take a look — and if I can help directly I will. Thanks for contributing to the community!",
  },
  {
    id: "feature_nudge",
    label: "Feature you haven't tried",
    icon: "ri-lightbulb-line",
    forTypes: ["feature_never_used"],
    message:
      "Hey! I noticed you've been active for a while but haven't tried the Trip Planner yet — it's one of the most useful features once you've got your rig set up. Happy to walk you through it if you're interested!",
  },
  {
    id: "general_checkin",
    label: "General check-in",
    icon: "ri-chat-smile-2-line",
    forTypes: ["watt_failure", "stuck_rig", "unanswered_question", "new_user_no_rig", "feature_never_used"],
    message:
      "Hey! Just checking in — I'm one of the community advocates here. How are you finding things so far? If there's anything you're trying to figure out or any features you haven't explored yet, I'm happy to help point you in the right direction.",
  },
];

const SIGNAL_META: Record<SignalType, { label: string; icon: string; color: string; description: string }> = {
  watt_failure: {
    label: "Watt couldn't help",
    icon: "ri-robot-line",
    color: "var(--color-warning)",
    description: "User asked Watt something and got a poor response or no follow-up action",
  },
  stuck_rig: {
    label: "Stuck on rig setup",
    icon: "ri-tools-line",
    color: "#e8a020",
    description: "Started a rig 3+ days ago but hasn't made progress",
  },
  unanswered_question: {
    label: "Unanswered question",
    icon: "ri-question-line",
    color: "var(--color-danger)",
    description: "Community question with no answers after 2 hours",
  },
  new_user_no_rig: {
    label: "New user — no rig",
    icon: "ri-user-add-line",
    color: "#8b5cf6",
    description: "Joined within 3 days and hasn't started a rig yet",
  },
  feature_never_used: {
    label: "Feature adoption gap",
    icon: "ri-lightbulb-line",
    color: "#14b8a6",
    description: "Active 7+ days but has never used a key feature (Watt, Trip Planner, etc.)",
  },
};

// ── User Profile Quick-View ────────────────────────────────────────────────────

function UserProfileDrawer({
  userId,
  onClose,
  onReach,
  signal,
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
}: {
  userId: string;
  onClose: () => void;
  onReach: () => void;
  signal: AdoptionSignal;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data: p } = await supabase
        .from("profiles")
        .select("id, display_name, email, avatar_url, created_at, region")
        .eq("id", userId)
        .maybeSingle();

      if (!p) { setLoading(false); return; }

      const { data: rigs } = await supabase
        .from("saved_systems")
        .select("id, is_complete")
        .eq("user_id", userId)
        .is("deleted_at", null);

      const { data: events } = await supabase
        .from("usage_events")
        .select("event_type")
        .eq("user_id", userId)
        .limit(100);

      const eventTypes = new Set((events ?? []).map((e) => e.event_type));
      const featureAdoption: string[] = [];
      if (eventTypes.has("watt_message")) featureAdoption.push("Watt");
      if (eventTypes.has("trip_planned")) featureAdoption.push("Trip Planner");
      if (eventTypes.has("load_calculated")) featureAdoption.push("Load Calculator");
      if (eventTypes.has("solar_calculated")) featureAdoption.push("Solar Sizer");

      setProfile({
        id: p.id,
        display_name: p.display_name,
        email: p.email,
        avatar_url: p.avatar_url,
        created_at: p.created_at,
        region: p.region,
        rigCount: (rigs ?? []).length,
        rigComplete: (rigs ?? []).some((r) => r.is_complete),
        featureAdoption,
      });
      setLoading(false);
    };
    load();
  }, [userId]);

  const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl"
        style={{ background: cardBg, border: `1px solid ${border}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-5 py-4 rounded-t-2xl"
          style={{ borderBottom: `1px solid ${border}` }}
        >
          <p className="text-sm font-bold flex-1" style={{ color: text }}>User Profile</p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textMuted }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-4">
          {loading ? (
            <div className="flex flex-col gap-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-8 rounded-lg animate-pulse" style={{ background: `${accent}08` }} />
              ))}
            </div>
          ) : profile ? (
            <>
              <div className="flex items-center gap-3">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt="avatar" className="w-12 h-12 rounded-full object-cover flex-shrink-0" loading="lazy" />
                ) : (
                  <div className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `${accent}15` }}>
                    <i className="ri-user-line text-lg" style={{ color: accent }} />
                  </div>
                )}
                <div>
                  <p className="text-sm font-bold" style={{ color: text }}>{profile.display_name ?? "User"}</p>
                  <p className="text-[10px]" style={{ color: textFaint }}>{profile.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Joined", value: `${daysSince(profile.created_at)}d ago` },
                  { label: "Region", value: profile.region ?? "Unknown" },
                  { label: "Rigs", value: profile.rigCount === 0 ? "None" : `${profile.rigCount} rig${profile.rigCount > 1 ? "s" : ""}` },
                  { label: "Build status", value: profile.rigComplete ? "Complete" : profile.rigCount > 0 ? "Incomplete" : "Not started" },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg p-2.5" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                    <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: textFaint }}>{item.label}</p>
                    <p className="text-xs font-semibold" style={{ color: text }}>{item.value}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Features used</p>
                {profile.featureAdoption.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.featureAdoption.map((f) => (
                      <span key={f} className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: `${accent}12`, color: accent }}>{f}</span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: textFaint }}>No key features used yet</p>
                )}
              </div>
              <button
                onClick={onReach}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{ background: accent, color: "#fff" }}
              >
                <i className="ri-send-plane-line" />
                Reach out to this user
              </button>
            </>
          ) : (
            <p className="text-sm text-center" style={{ color: textFaint }}>Could not load profile</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Outreach Modal ─────────────────────────────────────────────────────────────

function OutreachModal({
  signal,
  outreachHistory,
  onClose,
  onSent,
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
}: {
  signal: AdoptionSignal;
  outreachHistory: OutreachRecord[];
  onClose: () => void;
  onSent: (signalId: string) => void;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}) {
  const { user } = useAuth();
  const [selectedTemplate, setSelectedTemplate] = useState<OutreachTemplate | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const relevantTemplates = OUTREACH_TEMPLATES.filter((t) => t.forTypes.includes(signal.type));
  const meta = SIGNAL_META[signal.type];

  const lastOutreach = outreachHistory
    .filter((r) => r.userId === signal.userId)
    .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime())[0];

  const daysSinceLastOutreach = lastOutreach
    ? Math.floor((Date.now() - new Date(lastOutreach.sentAt).getTime()) / 86400000)
    : null;

  const handleSelectTemplate = (t: OutreachTemplate) => {
    setSelectedTemplate(t);
    setMessage(t.message);
  };

  const handleSend = async () => {
    if (!message.trim() || !user) return;
    setSending(true);
    try {
      await supabase.from("chat_messages").insert({
        sender_id: user.id,
        recipient_id: signal.userId,
        content: message.trim(),
        channel: "direct",
        created_at: new Date().toISOString(),
      });
    } catch {
      // silently fail
    } finally {
      setSending(false);
      setSent(true);
      setTimeout(() => {
        onSent(signal.id);
        onClose();
      }, 1200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto"
        style={{ background: cardBg, border: `1px solid ${border}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-5 py-4 sticky top-0 z-10 rounded-t-2xl"
          style={{ background: cardBg, borderBottom: `1px solid ${border}` }}
        >
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}15` }}>
            <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold truncate" style={{ color: text }}>
              Reach out to {signal.userName ?? "this user"}
            </p>
            <p className="text-[10px] truncate" style={{ color: textFaint }}>
              {meta.label} · {signal.ageHours < 24 ? `${signal.ageHours}h ago` : `${Math.floor(signal.ageHours / 24)}d ago`}
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0" style={{ color: textMuted }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {/* Last outreach warning */}
          {daysSinceLastOutreach !== null && daysSinceLastOutreach < 7 && (
            <div className="rounded-xl p-3 flex items-center gap-2" style={{ background: "#f9731608", border: "1px solid #f9731625" }}>
              <i className="ri-time-line text-sm text-[var(--color-warning)] flex-shrink-0" />
              <p className="text-xs" style={{ color: textMuted }}>
                You reached out to this user <strong>{daysSinceLastOutreach === 0 ? "today" : `${daysSinceLastOutreach}d ago`}</strong>. Consider waiting a bit longer before messaging again.
              </p>
            </div>
          )}

          {/* Signal context */}
          <div className="rounded-xl p-3" style={{ background: `${meta.color}08`, border: `1px solid ${meta.color}25` }}>
            <p className="text-xs font-semibold mb-1" style={{ color: text }}>Why this user is in the queue</p>
            <p className="text-xs" style={{ color: textMuted }}>{signal.detail}</p>
            {signal.subDetail && <p className="text-[10px] mt-1" style={{ color: textFaint }}>{signal.subDetail}</p>}
          </div>

          {/* Template picker */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Choose a starting point</p>
            <div className="flex flex-col gap-1.5">
              {relevantTemplates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => handleSelectTemplate(t)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer w-full"
                  style={{
                    border: `1px solid ${selectedTemplate?.id === t.id ? accent : border}`,
                    background: selectedTemplate?.id === t.id ? `${accent}08` : sidebarBg,
                  }}
                >
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}12` }}>
                    <i className={`${t.icon} text-xs`} style={{ color: accent }} />
                  </div>
                  <span className="text-xs font-semibold" style={{ color: selectedTemplate?.id === t.id ? accent : text }}>{t.label}</span>
                  {selectedTemplate?.id === t.id && <i className="ri-check-line text-xs ml-auto flex-shrink-0" style={{ color: accent }} />}
                </button>
              ))}
            </div>
          </div>

          {/* Message editor */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Your message — edit to personalise</p>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write a warm, personal message..."
              rows={6}
              maxLength={500}
              className="w-full rounded-xl px-3 py-2.5 text-sm placeholder-stone-300 focus:outline-none resize-none"
              style={{ border: `1px solid ${border}`, color: text, background: `${textFaint}08` }}
            />
            <div className="flex items-center justify-between mt-1">
              <p className="text-[10px]" style={{ color: textFaint }}>Keep it warm and personal — not a system message</p>
              <p className="text-[10px]" style={{ color: textFaint }}>{message.length}/500</p>
            </div>
          </div>

          <button
            onClick={handleSend}
            disabled={!message.trim() || sending || sent}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
            style={{ background: sent ? "var(--color-success)" : accent }}
          >
            {sent ? <><i className="ri-check-line" />Sent!</> : sending ? <><i className="ri-loader-3-line animate-spin" />Sending...</> : <><i className="ri-send-plane-line" />Send message</>}
          </button>

          <p className="text-[10px] text-center" style={{ color: textFaint }}>
            The user will receive this as a direct message from you — not from the system. They won&apos;t know you saw a dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Signal Card ────────────────────────────────────────────────────────────────

function SignalCard({
  signal,
  onReach,
  onDismiss,
  onSnooze,
  onViewProfile,
  outreachHistory,
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
}: {
  signal: AdoptionSignal;
  onReach: (s: AdoptionSignal) => void;
  onDismiss: (id: string) => void;
  onSnooze: (id: string) => void;
  onViewProfile: (s: AdoptionSignal) => void;
  outreachHistory: OutreachRecord[];
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
}) {
  const meta = SIGNAL_META[signal.type];
  const priorityColor = signal.priority === "high" ? "var(--color-danger)" : signal.priority === "medium" ? "var(--color-warning)" : "#e8a020";

  const lastOutreach = outreachHistory
    .filter((r) => r.userId === signal.userId)
    .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime())[0];

  const daysSinceOutreach = lastOutreach
    ? Math.floor((Date.now() - new Date(lastOutreach.sentAt).getTime()) / 86400000)
    : null;

  return (
    <div
      className="flex items-start gap-3 p-4 rounded-xl transition-all"
      style={{
        border: `1px solid ${signal.priority === "high" ? `${priorityColor}30` : border}`,
        background: signal.priority === "high" ? `${priorityColor}04` : cardBg,
      }}
    >
      {/* Avatar */}
      <button
        onClick={() => onViewProfile(signal)}
        className="flex-shrink-0 mt-0.5 cursor-pointer"
        title="View profile"
      >
        {signal.userAvatar ? (
          <img src={signal.userAvatar} alt="avatar" className="w-9 h-9 rounded-full object-cover hover:ring-2 transition-all" loading="lazy" style={{ ringColor: accent }} />
        ) : (
          <div className="w-9 h-9 rounded-full flex items-center justify-center hover:ring-2 transition-all" style={{ background: `${meta.color}15`, ringColor: accent }}>
            <i className="ri-user-line text-sm" style={{ color: meta.color }} />
          </div>
        )}
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-1">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => onViewProfile(signal)}
              className="text-xs font-bold cursor-pointer hover:underline"
              style={{ color: text }}
            >
              {signal.userName ?? signal.userEmail?.split("@")[0] ?? "User"}
            </button>
            <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ color: meta.color, background: `${meta.color}12` }}>
              <i className={`${meta.icon} text-[8px]`} />
              {meta.label}
            </span>
            {signal.priority === "high" && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] text-[var(--color-danger)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">High priority</span>
            )}
            {daysSinceOutreach !== null && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: `${accent}12`, color: accent }}>
                <i className="ri-send-plane-line text-[8px] mr-0.5" />
                Reached out {daysSinceOutreach === 0 ? "today" : `${daysSinceOutreach}d ago`}
              </span>
            )}
          </div>
          <span className="text-[10px] flex-shrink-0" style={{ color: textFaint }}>
            {signal.ageHours < 1 ? "Just now" : signal.ageHours < 24 ? `${signal.ageHours}h ago` : `${Math.floor(signal.ageHours / 24)}d ago`}
          </span>
        </div>
        <p className="text-xs leading-relaxed mb-2" style={{ color: textMuted }}>{signal.detail}</p>
        {signal.subDetail && <p className="text-[10px] mb-2" style={{ color: textFaint }}>{signal.subDetail}</p>}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onReach(signal)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}20`; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}12`; }}
          >
            <i className="ri-send-plane-line text-xs" />Reach out
          </button>
          <button
            onClick={() => onSnooze(signal.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ border: `1px solid ${border}`, color: textMuted }}
            title="Remind me in 24h"
          >
            <i className="ri-time-line text-xs" />Snooze 24h
          </button>
          <button
            onClick={() => onDismiss(signal.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ border: `1px solid ${border}`, color: textFaint }}
          >
            <i className="ri-eye-off-line text-xs" />Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

const OUTREACH_HISTORY_KEY = "advocate_outreach_history";
const SNOOZED_KEY = "advocate_snoozed_signals";

export default function AdoptionIntelTab({
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
  onMessageUser,
}: {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
  onMessageUser: (u: { id: string; display_name: string; warning_count: number; is_suspended: boolean }) => void;
}) {
  const [signals, setSignals] = useState<AdoptionSignal[]>([]);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [handledHistory, setHandledHistory] = useState<AdoptionSignal[]>([]);
  const [outreachTarget, setOutreachTarget] = useState<AdoptionSignal | null>(null);
  const [profileTarget, setProfileTarget] = useState<AdoptionSignal | null>(null);
  const [filterType, setFilterType] = useState<SignalType | "all">("all");
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [showHistory, setShowHistory] = useState(false);
  const [newSignalCount, setNewSignalCount] = useState(0);
  const autoRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Persist outreach history in localStorage
  const [outreachHistory, setOutreachHistory] = useState<OutreachRecord[]>(() => {
    try {
      return safeParseJson(localStorage.getItem(OUTREACH_HISTORY_KEY), [] as OutreachRecord[]);
    } catch {
      return [];
    }
  });

  // Snoozed signals (stored with wake-up time)
  const [snoozed, setSnoozed] = useState<Map<string, number>>(() => {
    try {
      const raw = safeParseJson(localStorage.getItem(SNOOZED_KEY), {} as Record<string, number>);
      return new Map(Object.entries(raw).map(([k, v]) => [k, v as number]));
    } catch {
      return new Map();
    }
  });

  const saveSnoozed = (map: Map<string, number>) => {
    localStorage.setItem(SNOOZED_KEY, JSON.stringify(Object.fromEntries(map)));
  };

  const fetchSignals = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const now = Date.now();
      const h2 = new Date(now - 2 * 3600000).toISOString();
      const h72 = new Date(now - 72 * 3600000).toISOString();
      const d3 = new Date(now - 3 * 86400000).toISOString();
      const d7 = new Date(now - 7 * 86400000).toISOString();

      const results: AdoptionSignal[] = [];

      // 1. Watt failures
      const { data: wattThreads } = await supabase
        .from("watt_messages")
        .select("id, user_id, content, created_at, thread_id")
        .eq("role", "user")
        .gte("created_at", h72)
        .order("created_at", { ascending: false })
        .limit(200);

      if (wattThreads && wattThreads.length > 0) {
        const frustrationKeywords = [
          "that didn't help", "not what i asked", "still confused",
          "doesn't make sense", "i don't understand", "can you explain",
          "what do you mean", "that's wrong", "incorrect", "not helpful",
          "useless", "wrong answer", "try again",
        ];
        const failedThreadIds = new Set<string>();
        wattThreads.forEach((m) => {
          const lower = (m.content ?? "").toLowerCase();
          if (frustrationKeywords.some((k) => lower.includes(k))) {
            failedThreadIds.add(m.thread_id ?? m.id);
          }
        });

        if (failedThreadIds.size > 0) {
          const userIds = [...new Set(
            wattThreads.filter((m) => failedThreadIds.has(m.thread_id ?? m.id)).map((m) => m.user_id)
          )].slice(0, 10);

          if (userIds.length > 0) {
            const { data: profiles } = await supabase.from("profiles").select("id, display_name, email, avatar_url").in("id", userIds);
            const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
            userIds.forEach((uid, i) => {
              const p = profileMap.get(uid);
              const msg = wattThreads.find((m) => m.user_id === uid);
              if (!msg) return;
              const ageHours = Math.floor((now - new Date(msg.created_at).getTime()) / 3600000);
              results.push({
                id: `watt_${uid}_${i}`,
                type: "watt_failure",
                userId: uid,
                userName: p?.display_name ?? null,
                userEmail: p?.email ?? null,
                userAvatar: p?.avatar_url ?? null,
                detail: `Asked Watt something that didn't land — follow-up message suggests they're still stuck.`,
                subDetail: `"${(msg.content ?? "").slice(0, 80)}${(msg.content ?? "").length > 80 ? "..." : ""}"`,
                ageHours,
                priority: ageHours < 6 ? "high" : "medium",
              });
            });
          }
        }
      }

      // 2. Stuck rigs
      const { data: stuckRigs } = await supabase
        .from("saved_systems")
        .select("id, user_id, name, created_at, is_complete")
        .eq("is_complete", false)
        .is("deleted_at", null)
        .lte("created_at", h72)
        .order("created_at", { ascending: false })
        .limit(30);

      if (stuckRigs && stuckRigs.length > 0) {
        const userIds = [...new Set(stuckRigs.map((r) => r.user_id))].slice(0, 15);
        const { data: profiles } = await supabase.from("profiles").select("id, display_name, email, avatar_url").in("id", userIds);
        const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
        const seenUsers = new Set<string>();
        stuckRigs.forEach((r) => {
          if (seenUsers.has(r.user_id)) return;
          seenUsers.add(r.user_id);
          const p = profileMap.get(r.user_id);
          const ageHours = Math.floor((now - new Date(r.created_at).getTime()) / 3600000);
          const ageDays = Math.floor(ageHours / 24);
          results.push({
            id: `stuck_${r.id}`,
            type: "stuck_rig",
            userId: r.user_id,
            userName: p?.display_name ?? null,
            userEmail: p?.email ?? null,
            userAvatar: p?.avatar_url ?? null,
            detail: `Started rig "${r.name ?? "Unnamed rig"}" ${ageDays} day${ageDays !== 1 ? "s" : ""} ago but hasn't completed the setup.`,
            subDetail: "A quick check-in could be all they need to get unstuck.",
            ageHours,
            priority: ageDays >= 7 ? "high" : ageDays >= 3 ? "medium" : "low",
          });
        });
      }

      // 3. Unanswered questions (2h+)
      const { data: unanswered } = await supabase
        .from("community_questions")
        .select("id, user_id, title, created_at, view_count")
        .eq("answer_count", 0)
        .eq("status", "approved")
        .lte("created_at", h2)
        .order("created_at", { ascending: true })
        .limit(15);

      if (unanswered && unanswered.length > 0) {
        const userIds = [...new Set(unanswered.map((q) => q.user_id))];
        const { data: profiles } = await supabase.from("profiles").select("id, display_name, email, avatar_url").in("id", userIds);
        const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
        unanswered.forEach((q) => {
          const p = profileMap.get(q.user_id);
          const ageHours = Math.floor((now - new Date(q.created_at).getTime()) / 3600000);
          results.push({
            id: `question_${q.id}`,
            type: "unanswered_question",
            userId: q.user_id,
            userName: p?.display_name ?? null,
            userEmail: p?.email ?? null,
            userAvatar: p?.avatar_url ?? null,
            detail: `Asked "${q.title}" — no answers after ${ageHours < 24 ? `${ageHours}h` : `${Math.floor(ageHours / 24)}d`}.`,
            subDetail: `${q.view_count ?? 0} views — people are reading it but no one has answered.`,
            ageHours,
            priority: ageHours >= 24 ? "high" : "medium",
          });
        });
      }

      // 4. New users (< 3 days) with no rig
      const { data: newProfiles } = await supabase
        .from("profiles")
        .select("id, display_name, email, avatar_url, created_at")
        .gte("created_at", d3)
        .order("created_at", { ascending: false })
        .limit(50);

      if (newProfiles && newProfiles.length > 0) {
        const userIds = newProfiles.map((p) => p.id);
        const { data: rigs } = await supabase.from("saved_systems").select("user_id").in("user_id", userIds).is("deleted_at", null);
        const usersWithRigs = new Set((rigs ?? []).map((r) => r.user_id));
        newProfiles.forEach((p) => {
          if (usersWithRigs.has(p.id)) return;
          const ageHours = Math.floor((now - new Date(p.created_at).getTime()) / 3600000);
          const ageDays = Math.floor(ageHours / 24);
          results.push({
            id: `newuser_${p.id}`,
            type: "new_user_no_rig",
            userId: p.id,
            userName: p.display_name ?? null,
            userEmail: p.email ?? null,
            userAvatar: p.avatar_url ?? null,
            detail: `Joined ${ageDays === 0 ? "today" : `${ageDays} day${ageDays !== 1 ? "s" : ""} ago`} and hasn't started a rig yet.`,
            subDetail: "A warm welcome message at this stage has the highest impact on retention.",
            ageHours,
            priority: ageDays === 0 ? "medium" : "low",
          });
        });
      }

      // 5. Feature adoption gap — active 7+ days, never used key features
      const { data: activeProfiles } = await supabase
        .from("profiles")
        .select("id, display_name, email, avatar_url, created_at")
        .lte("created_at", d7)
        .order("created_at", { ascending: false })
        .limit(100);

      if (activeProfiles && activeProfiles.length > 0) {
        const userIds = activeProfiles.map((p) => p.id);
        const { data: events } = await supabase
          .from("usage_events")
          .select("user_id, event_type")
          .in("user_id", userIds)
          .in("event_type", ["watt_message", "trip_planned", "load_calculated"])
          .limit(500);

        const usersWithFeatures = new Set((events ?? []).map((e) => e.user_id));

        activeProfiles.slice(0, 20).forEach((p) => {
          if (usersWithFeatures.has(p.id)) return;
          const ageHours = Math.floor((now - new Date(p.created_at).getTime()) / 3600000);
          const ageDays = Math.floor(ageHours / 24);
          results.push({
            id: `feature_${p.id}`,
            type: "feature_never_used",
            userId: p.id,
            userName: p.display_name ?? null,
            userEmail: p.email ?? null,
            userAvatar: p.avatar_url ?? null,
            detail: `Active for ${ageDays} days but hasn't used Watt, Trip Planner, or Load Calculator yet.`,
            subDetail: "These are the features with the highest retention impact — a nudge could unlock them.",
            ageHours,
            priority: "low",
          });
        });
      }

      // Sort: high priority first, then by age
      results.sort((a, b) => {
        const pOrder = { high: 0, medium: 1, low: 2 };
        if (pOrder[a.priority] !== pOrder[b.priority]) return pOrder[a.priority] - pOrder[b.priority];
        return b.ageHours - a.ageHours;
      });

      if (silent) {
        setNewSignalCount((prev) => Math.max(0, results.length - signals.length));
      }
      setSignals(results);
      setLastRefresh(new Date());
    } finally {
      if (!silent) setLoading(false);
    }
  }, [signals.length]);

  useEffect(() => {
    fetchSignals();
    // Auto-refresh every 5 minutes
    autoRefreshRef.current = setInterval(() => fetchSignals(true), 5 * 60 * 1000);
    return () => {
      if (autoRefreshRef.current) clearInterval(autoRefreshRef.current);
    };
  }, []);

  const handleDismiss = (id: string) => {
    const signal = signals.find((s) => s.id === id);
    if (signal) setHandledHistory((prev) => [signal, ...prev].slice(0, 20));
    setDismissed((prev) => new Set([...prev, id]));
  };

  const handleSnooze = (id: string) => {
    const wakeAt = Date.now() + 24 * 3600000;
    const newMap = new Map(snoozed);
    newMap.set(id, wakeAt);
    setSnoozed(newMap);
    saveSnoozed(newMap);
  };

  const handleSent = (id: string) => {
    const signal = signals.find((s) => s.id === id);
    if (signal) {
      const record: OutreachRecord = { userId: signal.userId, sentAt: new Date().toISOString(), message: "" };
      const updated = [record, ...outreachHistory].slice(0, 100);
      setOutreachHistory(updated);
      localStorage.setItem(OUTREACH_HISTORY_KEY, JSON.stringify(updated));
      setHandledHistory((prev) => [signal, ...prev].slice(0, 20));
    }
    setDismissed((prev) => new Set([...prev, id]));
  };

  // Filter out snoozed (not yet woken up) and dismissed
  const now = Date.now();
  const visibleSignals = signals.filter((s) => {
    if (dismissed.has(s.id)) return false;
    const snoozeWake = snoozed.get(s.id);
    if (snoozeWake && now < snoozeWake) return false;
    if (filterType !== "all" && s.type !== filterType) return false;
    return true;
  });

  const counts = {
    all: signals.filter((s) => !dismissed.has(s.id)).length,
    watt_failure: signals.filter((s) => !dismissed.has(s.id) && s.type === "watt_failure").length,
    stuck_rig: signals.filter((s) => !dismissed.has(s.id) && s.type === "stuck_rig").length,
    unanswered_question: signals.filter((s) => !dismissed.has(s.id) && s.type === "unanswered_question").length,
    new_user_no_rig: signals.filter((s) => !dismissed.has(s.id) && s.type === "new_user_no_rig").length,
    feature_never_used: signals.filter((s) => !dismissed.has(s.id) && s.type === "feature_never_used").length,
  };

  const highPriorityCount = visibleSignals.filter((s) => s.priority === "high").length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header banner */}
      <div className="rounded-xl p-4" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
            <i className="ri-heart-pulse-line text-sm" style={{ color: accent }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold mb-1" style={{ color: text }}>Adoption Intelligence — Needs a Hand</p>
            <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
              Behaviour-triggered signals — users who are stuck, confused, or at risk of churning.
              Reach out with a warm, personal message. The trigger is always something <strong>they did</strong>, not just that they&apos;re online.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {newSignalCount > 0 && (
              <span className="text-[10px] font-bold px-2 py-1 rounded-full animate-pulse" style={{ background: `${accent}15`, color: accent }}>
                +{newSignalCount} new
              </span>
            )}
            <button
              onClick={() => fetchSignals()}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
            >
              <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>
        <p className="text-[10px] mt-2" style={{ color: textFaint }}>
          Auto-refreshes every 5 min · Last refreshed {lastRefresh.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>

      {/* High priority alert */}
      {highPriorityCount > 0 && (
        <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: "#ef444408", border: "1px solid #ef444425" }}>
          <div className="w-2 h-2 rounded-full bg-[var(--color-danger)] animate-pulse flex-shrink-0" />
          <p className="text-xs font-bold text-[var(--color-danger)]">
            {highPriorityCount} high-priority signal{highPriorityCount !== 1 ? "s" : ""} — these users need attention soon
          </p>
        </div>
      )}

      {/* Signal type filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            ["all", "All signals", textMuted],
            ["watt_failure", "Watt failures", "var(--color-warning)"],
            ["stuck_rig", "Stuck rigs", "#e8a020"],
            ["unanswered_question", "Unanswered", "var(--color-danger)"],
            ["new_user_no_rig", "New users", "#8b5cf6"],
            ["feature_never_used", "Feature gaps", "#14b8a6"],
          ] as const
        ).map(([type, label, color]) => {
          const isActive = filterType === type;
          const count = counts[type as keyof typeof counts] ?? 0;
          return (
            <button
              key={type}
              onClick={() => setFilterType(type as SignalType | "all")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={{
                border: `1px solid ${isActive ? color : border}`,
                color: isActive ? color : textMuted,
                background: isActive ? `${color}10` : cardBg,
              }}
            >
              {label}
              <span className="text-[9px] font-bold px-1 rounded" style={{ background: isActive ? `${color}20` : `${textMuted}12` }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Signal list */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 rounded-xl animate-pulse" style={{ background: `${accent}06`, border: `1px solid ${border}` }} />
          ))}
        </div>
      ) : visibleSignals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl text-center" style={{ border: `1px solid ${border}`, background: `${accent}04` }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-checkbox-circle-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="text-base font-bold mb-1" style={{ color: text }}>
            {dismissed.size > 0 ? "All signals handled" : "No signals right now"}
          </p>
          <p className="text-sm" style={{ color: textMuted }}>
            {dismissed.size > 0
              ? `You've handled ${dismissed.size} signal${dismissed.size !== 1 ? "s" : ""} this session. Great work.`
              : "No users are showing adoption risk signals right now. Check back later."}
          </p>
          {dismissed.size > 0 && (
            <button onClick={() => setDismissed(new Set())} className="mt-3 text-xs font-semibold cursor-pointer hover:opacity-70 transition-opacity" style={{ color: accent }}>
              Show dismissed signals
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {visibleSignals.map((signal) => (
            <SignalCard
              key={signal.id}
              signal={signal}
              onReach={setOutreachTarget}
              onDismiss={handleDismiss}
              onSnooze={handleSnooze}
              onViewProfile={setProfileTarget}
              outreachHistory={outreachHistory}
              accent={accent}
              border={border}
              text={text}
              textMuted={textMuted}
              textFaint={textFaint}
              cardBg={cardBg}
            />
          ))}
        </div>
      )}

      {/* Handled this session */}
      {handledHistory.length > 0 && (
        <div>
          <button
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest cursor-pointer hover:opacity-70 transition-opacity"
            style={{ color: textFaint }}
          >
            <i className={showHistory ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} />
            Handled this session ({handledHistory.length})
          </button>
          {showHistory && (
            <div className="mt-2 flex flex-col gap-2">
              {handledHistory.map((s) => {
                const meta = SIGNAL_META[s.type];
                return (
                  <div key={s.id} className="flex items-center gap-2.5 px-3 py-2 rounded-xl opacity-60" style={{ border: `1px solid ${border}`, background: cardBg }}>
                    <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${meta.color}12` }}>
                      <i className={`${meta.icon} text-[9px]`} style={{ color: meta.color }} />
                    </div>
                    <p className="text-xs flex-1 truncate" style={{ color: textMuted }}>
                      {s.userName ?? s.userEmail?.split("@")[0] ?? "User"} — {meta.label}
                    </p>
                    <i className="ri-check-line text-xs flex-shrink-0" style={{ color: "var(--color-success)" }} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* How this works */}
      <div className="rounded-xl p-4" style={{ background: `${textFaint}06`, border: `1px solid ${border}` }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>How adoption signals work</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Object.entries(SIGNAL_META).map(([type, meta]) => (
            <div key={type} className="flex items-start gap-2.5">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${meta.color}12` }}>
                <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
              </div>
              <div>
                <p className="text-[11px] font-bold" style={{ color: text }}>{meta.label}</p>
                <p className="text-[10px]" style={{ color: textFaint }}>{meta.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Outreach modal */}
      {outreachTarget && (
        <OutreachModal
          signal={outreachTarget}
          outreachHistory={outreachHistory}
          onClose={() => setOutreachTarget(null)}
          onSent={handleSent}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
          cardBg={cardBg}
          sidebarBg={sidebarBg}
        />
      )}

      {/* User profile quick-view */}
      {profileTarget && (
        <UserProfileDrawer
          userId={profileTarget.userId}
          signal={profileTarget}
          onClose={() => setProfileTarget(null)}
          onReach={() => { setOutreachTarget(profileTarget); setProfileTarget(null); }}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
          cardBg={cardBg}
          sidebarBg={sidebarBg}
        />
      )}
    </div>
  );
}
