import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import CannedResponses from "./CannedResponses";
import ModNotesPanel from "./ModNotesPanel";

interface FoundUser {
  id: string;
  display_name: string;
  is_suspended: boolean;
  warning_count: number;
}

const REASON_CODES = [
  { value: "spam", label: "Spam" },
  { value: "hate_speech", label: "Hate Speech" },
  { value: "misinformation", label: "Misinformation" },
  { value: "privacy", label: "Privacy Violation" },
  { value: "off_topic", label: "Off-Topic" },
  { value: "guideline_reminder", label: "Guideline Reminder" },
  { value: "other", label: "Other" },
];

const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const sidebarBg = "#f2ede6";

interface Props {
  preSelectedUser?: FoundUser | null;
  preSelectedKey?: number;
}

export default function ModMessageTab({ preSelectedUser, preSelectedKey }: Props) {
  const { user } = useAuth();

  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<FoundUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<FoundUser | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [reasonCode, setReasonCode] = useState("guideline_reminder");
  const [messageBody, setMessageBody] = useState("");
  const [sending, setSending] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentHistory, setSentHistory] = useState<{ id: string; target_name: string; message: string; reason_code: string; created_at: string }[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (preSelectedUser) {
      setSelectedUser(preSelectedUser);
      setSearchQuery("");
      setSearchResults([]);
      setSearchError(null);
      setMessageBody("");
      setReasonCode("guideline_reminder");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preSelectedKey]);

  const searchUser = useCallback(async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchResults([]);
    setSelectedUser(null);
    setSearchError(null);

    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, is_suspended, warning_count")
      .ilike("display_name", `%${searchQuery.trim()}%`)
      .limit(5);

    if (!data || data.length === 0) {
      setSearchError(`No user found matching "${searchQuery}". Try their exact display name.`);
    } else if (data.length === 1) {
      setSelectedUser(data[0] as FoundUser);
    } else {
      setSearchResults(data as FoundUser[]);
    }
    setSearching(false);
  }, [searchQuery]);

  const sendMessage = async () => {
    if (!selectedUser || !messageBody.trim() || !user) return;
    setSending(true);
    setErrorMsg(null);

    try {
      await supabase.from("community_mod_messages").insert({
        moderator_user_id: user.id,
        recipient_user_id: selectedUser.id,
        reason_code: reasonCode,
        message: messageBody.trim(),
      });

      await supabase.from("community_notifications").insert({
        user_id: selectedUser.id,
        type: "mod_message",
        title: "Message from a moderator",
        body: messageBody.trim(),
      });

      await supabase.from("community_audit_log").insert({
        actor_user_id: user.id,
        target_user_id: selectedUser.id,
        action_type: "mod_message_sent",
        target_type: "profile",
        note: `Mod message to ${selectedUser.display_name} — Reason: ${reasonCode}`,
        is_public: false,
      });

      setSuccessMsg(`Message sent to ${selectedUser.display_name}`);
      setSelectedUser(null);
      setSearchQuery("");
      setSearchResults([]);
      setMessageBody("");
      setReasonCode("guideline_reminder");
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch {
      setErrorMsg("Failed to send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setSelectedUser(null);
    setSearchQuery("");
    setSearchResults([]);
    setSearchError(null);
  };

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <div className="rounded-xl p-5 flex flex-col gap-4" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        <div>
          <p className="text-sm font-bold mb-1" style={{ color: text }}>Send Moderator Message</p>
          <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
            Send a direct in-app message to a community member. This appears as a notification in their bell. Use this for guideline reminders, content feedback, or warnings before formal action.
          </p>
        </div>

        {preSelectedUser && selectedUser?.id === preSelectedUser.id && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)" }}>
            <i className="ri-arrow-right-circle-line text-[var(--color-warning)] text-sm" />
            <p className="text-xs" style={{ color: "#92400e" }}>Pre-filled from Warnings tab — {preSelectedUser.display_name}</p>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-checkbox-circle-line text-[var(--color-success)] text-sm" />
            <p className="text-xs text-[var(--color-success)]">{successMsg}</p>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
            <p className="text-xs text-[var(--color-danger)]">{errorMsg}</p>
          </div>
        )}

        {!selectedUser ? (
          <div className="flex flex-col gap-3">
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Step 1 — Find User</p>
            <div className="flex gap-2">
              <input
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setSearchError(null); setSearchResults([]); }}
                onKeyDown={(e) => { if (e.key === "Enter") searchUser(); }}
                placeholder="Search by display name..."
                className="flex-1 rounded-lg px-3 py-2 text-sm focus:outline-none"
                style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
              />
              <button
                onClick={searchUser}
                disabled={!searchQuery.trim() || searching}
                className="px-4 py-2 rounded-lg text-sm font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap transition-colors"
                style={{ background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.25)", color: "#92400e" }}
              >
                {searching ? "Searching..." : "Find"}
              </button>
            </div>

            {searchError && <p className="text-xs text-[var(--color-danger)]">{searchError}</p>}

            {searchResults.length > 1 && (
              <div className="flex flex-col gap-1.5">
                <p className="text-[11px]" style={{ color: textFaint }}>{searchResults.length} users found — select one:</p>
                {searchResults.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => { setSelectedUser(u); setSearchResults([]); }}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors cursor-pointer text-left"
                    style={{ background: cardBg, border: `1px solid ${border}` }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#f59e0b"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                  >
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0" style={{ background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.2)", color: "#92400e" }}>
                      {u.display_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: text }}>{u.display_name}</p>
                      <p className="text-[10px]" style={{ color: textFaint }}>
                        {u.warning_count ?? 0} warning{(u.warning_count ?? 0) !== 1 ? "s" : ""} ·{" "}
                        <span className={u.is_suspended ? "text-[var(--color-danger)]" : "text-[var(--color-success)]"}>
                          {u.is_suspended ? "Suspended" : "Active"}
                        </span>
                      </p>
                    </div>
                    <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: textFaint }} />
                  </button>
                ))}
              </div>
            )}
            <p className="text-[11px]" style={{ color: textFaint }}>Search by display name only.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Step 2 — Compose Message</p>

            <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.18)" }}>
              <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.25)", color: "#92400e" }}>
                {selectedUser.display_name.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: text }}>{selectedUser.display_name}</p>
                <p className="text-xs" style={{ color: textMuted }}>
                  {selectedUser.warning_count ?? 0} warning{(selectedUser.warning_count ?? 0) !== 1 ? "s" : ""} ·{" "}
                  <span className={selectedUser.is_suspended ? "text-[var(--color-danger)]" : "text-[var(--color-success)]"}>
                    {selectedUser.is_suspended ? "Suspended" : "Active"}
                  </span>
                </p>
              </div>
              <button onClick={reset} className="text-xs px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-colors" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                Change
              </button>
            </div>

            {/* Mod notes panel for this user */}
            <ModNotesPanel
              userId={selectedUser.id}
              userName={selectedUser.display_name}
              accent="#f59e0b"
              border={border}
              text={text}
              textMuted={textMuted}
              textFaint={textFaint}
              cardBg={cardBg}
              sidebarBg={sidebarBg}
            />

            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: textFaint }}>Reason Category</p>
              <div className="flex flex-wrap gap-1.5">
                {REASON_CODES.map((r) => (
                  <button
                    key={r.value}
                    onClick={() => setReasonCode(r.value)}
                    className="text-xs px-2.5 py-1 rounded-full border transition-colors cursor-pointer whitespace-nowrap"
                    style={reasonCode === r.value
                      ? { background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)", color: "#92400e" }
                      : { border: `1px solid ${border}`, color: textMuted, background: cardBg }
                    }
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Message</p>
                <CannedResponses
                  onSelect={(text) => setMessageBody(text)}
                  border={border}
                  text={text}
                  textMuted={textMuted}
                  textFaint={textFaint}
                  cardBg={cardBg}
                  sidebarBg={sidebarBg}
                />
              </div>
              <textarea
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value.slice(0, 500))}
                placeholder="Write your message to the user. Be clear, fair, and constructive. This will appear in their notifications..."
                rows={5}
                className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none"
                style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
              />
              <div className="flex items-center justify-between mt-1">
                <p className="text-[10px]" style={{ color: textFaint }}>The user will see this as an in-app notification. Be professional.</p>
                <span className={`text-[10px] ${messageBody.length >= 450 ? "text-[var(--color-warning)]" : ""}`} style={{ color: messageBody.length >= 450 ? "#d97706" : textFaint }}>{messageBody.length}/500</span>
              </div>
            </div>

            <button
              onClick={sendMessage}
              disabled={!messageBody.trim() || sending}
              className="py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.25)", color: "#92400e" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(245,158,11,0.2)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(245,158,11,0.12)"; }}
            >
              {sending ? "Sending..." : `Send Message to ${selectedUser.display_name}`}
            </button>
          </div>
        )}
      </div>

      {/* Tips panel */}
      <div className="rounded-xl p-4" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>When to use mod messages</p>
        <div className="flex flex-col gap-2">
          {[
            { icon: "ri-information-line", color: "#0284c7", text: "First-time guideline reminder — before issuing a formal warning" },
            { icon: "ri-chat-3-line", color: "#16a34a", text: "Feedback on removed content — explain what was wrong and how to improve" },
            { icon: "ri-alert-line", color: "#d97706", text: "Pre-suspension notice — give the user a chance to respond" },
            { icon: "ri-shield-check-line", color: textFaint, text: "Positive reinforcement — thank a user for great contributions" },
          ].map((tip) => (
            <div key={tip.text} className="flex items-start gap-2.5">
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className={`${tip.icon} text-xs`} style={{ color: tip.color }} />
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>{tip.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}