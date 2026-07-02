import { useState } from "react";
import { supabase } from "@/lib/supabase";

interface Props {
  targetUserId: string;
  targetDisplayName: string;
  onClose: () => void;
  onMuted: () => void;
}

const DURATIONS = [
  { label: "1 hour", hours: 1, severity: "low" },
  { label: "24 hours", hours: 24, severity: "low" },
  { label: "3 days", hours: 72, severity: "medium" },
  { label: "7 days", hours: 168, severity: "medium" },
  { label: "30 days", hours: 720, severity: "high" },
  { label: "Permanent", hours: 87600, severity: "high" }, // 10 years
];

const REASONS = [
  {
    value: "spam",
    label: "Spam",
    severity: "low",
    suggested: "Your recent posts were flagged as spam. Please keep content relevant to off-grid solar and electrical systems. You can post again after your mute period ends.",
  },
  {
    value: "off_topic",
    label: "Off-Topic / Irrelevant",
    severity: "low",
    suggested: "Your posts were off-topic for this community. Please keep questions and answers focused on off-grid solar, batteries, and electrical systems.",
  },
  {
    value: "disrespectful",
    label: "Disrespectful Behaviour",
    severity: "medium",
    suggested: "Your recent posts were disrespectful to other community members. We expect all members to engage constructively and respectfully, even when disagreeing.",
  },
  {
    value: "misinformation",
    label: "Dangerous Misinformation",
    severity: "medium",
    suggested: "Your post contained incorrect technical information that could cause harm. Incorrect wiring or electrical advice can cause fires or injury. Please only share advice you are confident in.",
  },
  {
    value: "harassment",
    label: "Harassment",
    severity: "high",
    suggested: "Your behaviour constitutes harassment of another community member. This is a serious violation of our community guidelines and will not be tolerated.",
  },
  {
    value: "hate_speech",
    label: "Hate Speech / Discrimination",
    severity: "high",
    suggested: "Your post contained hate speech or discriminatory content. This is a zero-tolerance violation. Your account has been muted and may be permanently suspended.",
  },
];

const SEVERITY_COLORS: Record<string, string> = {
  low: "#22c55e",
  medium: "#f59e0b",
  high: "#ef4444",
};

export default function MuteModal({ targetUserId, targetDisplayName, onClose, onMuted }: Props) {
  const [selectedReason, setSelectedReason] = useState(REASONS[0]);
  const [selectedDuration, setSelectedDuration] = useState(DURATIONS[1]);
  const [message, setMessage] = useState(REASONS[0].suggested);
  const [muting, setMuting] = useState(false);

  const handleReasonChange = (reason: typeof REASONS[0]) => {
    setSelectedReason(reason);
    setMessage(reason.suggested);
    // Auto-suggest duration based on severity
    if (reason.severity === "low") setSelectedDuration(DURATIONS[1]); // 24h
    if (reason.severity === "medium") setSelectedDuration(DURATIONS[3]); // 7 days
    if (reason.severity === "high") setSelectedDuration(DURATIONS[4]); // 30 days
  };

  const handleMute = async () => {
    setMuting(true);
    const muteUntil = new Date(Date.now() + selectedDuration.hours * 60 * 60 * 1000).toISOString();

    await supabase.from("profiles").update({
      muted_until: muteUntil,
      mute_reason: selectedReason.value,
      mute_note: message,
    }).eq("id", targetUserId);

    // Send notification
    await supabase.from("community_notifications").insert({
      user_id: targetUserId,
      type: "mod_message",
      title: `Your account has been muted (${selectedDuration.label})`,
      body: message,
    });

    setMuting(false);
    onMuted();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="border rounded-2xl w-full max-w-lg flex flex-col overflow-hidden max-h-[90vh]" style={{ background: "#faf8f4", borderColor: "var(--color-surface-border)" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0" style={{ borderColor: "#e0dbd0" }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] flex-shrink-0">
              <i className="ri-volume-mute-line text-[var(--color-warning)] text-sm" />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--color-ink)]">Mute Member</p>
              <p className="text-[10px] text-[var(--color-ink-muted)]">{targetDisplayName}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--color-ink-faint)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] cursor-pointer transition-colors">
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-4">
          {/* Reason */}
          <div>
            <p className="text-[10px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest mb-2">Reason</p>
            <div className="flex flex-col gap-1.5">
              {REASONS.map((r) => (
                <button
                  key={r.value}
                  onClick={() => handleReasonChange(r)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer`}
                  style={selectedReason.value === r.value
                    ? { background: "#f0ece4", borderColor: "#c8c0b4" }
                    : { background: "#f8f6f1", borderColor: "#e0dbd0" }}
                  onMouseEnter={(e) => { if (selectedReason.value !== r.value) (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
                  onMouseLeave={(e) => { if (selectedReason.value !== r.value) (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; }}
                >
                  <div
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: SEVERITY_COLORS[r.severity] }}
                  />
                  <span className="text-sm text-[var(--color-ink-muted)] flex-1">{r.label}</span>
                  <span
                    className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full"
                    style={{
                      color: SEVERITY_COLORS[r.severity],
                      backgroundColor: `${SEVERITY_COLORS[r.severity]}15`,
                    }}
                  >
                    {r.severity}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Duration */}
          <div>
            <p className="text-[10px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest mb-2">Duration</p>
            <div className="grid grid-cols-3 gap-1.5">
              {DURATIONS.map((d) => (
                <button
                  key={d.label}
                  onClick={() => setSelectedDuration(d)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap`}
                  style={selectedDuration.label === d.label
                    ? { background: "rgba(232,160,32,0.1)", borderColor: "rgba(232,160,32,0.3)", color: "#d4a020" }
                    : { background: "#f8f6f1", borderColor: "#e0dbd0", color: "#6b7c6e" }}
                  onMouseEnter={(e) => { if (selectedDuration.label !== d.label) { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.color = "#1c2b1e"; } }}
                  onMouseLeave={(e) => { if (selectedDuration.label !== d.label) { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; } }}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Message to member */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest">Message to Member</p>
              <span className="text-[10px] text-[var(--color-ink-faint)]">Sent by email + notification</span>
            </div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 500))}
              rows={5}
              className="w-full border rounded-xl px-4 py-3 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none resize-none leading-relaxed"
              style={{ background: "#ffffff", borderColor: "var(--color-surface-border)" }}
            />
            <p className="text-[10px] text-[var(--color-ink-faint)] mt-1 text-right">{message.length}/500</p>
          </div>

          {/* Preview */}
          <div className="rounded-xl p-4" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
            <p className="text-[10px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest mb-2">Summary</p>
            <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
              <strong className="text-[var(--color-ink)]">{targetDisplayName}</strong> will be muted for{" "}
              <strong className="text-[var(--color-warning)]">{selectedDuration.label}</strong> for{" "}
              <strong className="text-[var(--color-ink)]">{selectedReason.label.toLowerCase()}</strong>.
              They will receive an email and in-app notification with your message.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t flex-shrink-0 flex gap-2" style={{ borderColor: "#e0dbd0" }}>
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer whitespace-nowrap transition-colors" style={{ borderColor: "var(--color-surface-border)" }}>
            Cancel
          </button>
          <button
            onClick={handleMute}
            disabled={muting || !message.trim()}
            className="flex-1 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-sm text-[var(--color-warning)] font-bold hover:bg-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] cursor-pointer disabled:opacity-40 whitespace-nowrap transition-colors"
          >
            {muting ? "Muting..." : `Mute for ${selectedDuration.label}`}
          </button>
        </div>
      </div>
    </div>
  );
}
