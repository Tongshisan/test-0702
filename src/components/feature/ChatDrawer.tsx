import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useChatPresence, userBelongsToChannel } from "@/hooks/useChatPresence";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ─────────────────────────────────────────────────────────────────────
export type ChatChannel = "admins" | "moderators" | "testers" | "experts" | "fact-checkers" | "spec-reviewers";

interface ChatMessage {
  id: string;
  channel: ChatChannel;
  sender_id: string;
  sender_name: string;
  sender_role: string | null;
  content: string;
  pinned: boolean;
  pinned_by: string | null;
  pinned_at: string | null;
  mentions: string[];
  created_at: string;
}

interface ChannelConfig {
  id: ChatChannel;
  label: string;
  icon: string;
  color: string;
  description: string;
  requiredRole?: string;
  requiredFunctional?: string;
}

const CHANNELS: ChannelConfig[] = [
  { id: "admins",     label: "#admins",     icon: "ri-shield-user-line",    color: "var(--color-danger)", description: "Admin-only coordination",       requiredRole: "admin" },
  { id: "moderators", label: "#moderators", icon: "ri-user-star-line",      color: "var(--color-warning)", description: "Mod team collaboration",         requiredFunctional: "mod_community" },
  { id: "testers",    label: "#testers",    icon: "ri-test-tube-line",      color: "var(--color-success)", description: "QA testing coordination",        requiredFunctional: "tester" },
  { id: "experts",    label: "#experts",    icon: "ri-graduation-cap-line", color: "#a78bfa", description: "Technical expert channel",        requiredFunctional: "expert" },
  { id: "fact-checkers" as ChatChannel, label: "#fact-checkers", icon: "ri-microscope-line", color: "var(--color-success)", description: "Fact checker coordination", requiredFunctional: "fact_checker" },
  { id: "spec-reviewers" as ChatChannel, label: "#spec-reviewers", icon: "ri-database-2-line", color: "var(--color-success)", description: "Spec reviewer coordination", requiredFunctional: "spec_reviewer" },
];

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

function MentionHighlighter({ text, accent }: { text: string; accent: string }) {
  const parts = text.split(/(@\w+)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("@") ? (
          <span key={i} className="font-bold rounded px-0.5" style={{ color: accent, background: `${accent}15` }}>{part}</span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

// ── Channel View ──────────────────────────────────────────────────────────────
function ChannelView({
  channel, accent, border, text, textMuted, textFaint, cardBg, sidebarBg,
}: {
  channel: ChannelConfig;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const { user, profile } = useAuth();
  const { onlineInChannel, isOnline } = useChatPresence();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [pinnedMsg, setPinnedMsg] = useState<ChatMessage | null>(null);
  const [showPinned, setShowPinned] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isAdmin = profile?.role === "admin";

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("channel", channel.id)
      .order("created_at", { ascending: true })
      .limit(100);
    if (data) {
      const msgs = data as ChatMessage[];
      setMessages(msgs);
      const pinned = msgs.filter((m) => m.pinned).slice(-1)[0] ?? null;
      setPinnedMsg(pinned);
    }
    setLoading(false);
    setTimeout(scrollToBottom, 100);
  }, [channel.id]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  // Real-time subscription
  useEffect(() => {
    const chan = supabase
      .channel(`chat-${channel.id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "chat_messages",
        filter: `channel=eq.${channel.id}`,
      }, (payload) => {
        const newMsg = payload.new as ChatMessage;
        setMessages((prev) => [...prev, newMsg]);
        if (newMsg.pinned) setPinnedMsg(newMsg);
        setTimeout(scrollToBottom, 80);
      })
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "chat_messages",
        filter: `channel=eq.${channel.id}`,
      }, (payload) => {
        const updated = payload.new as ChatMessage;
        setMessages((prev) => prev.map((m) => m.id === updated.id ? updated : m));
        if (updated.pinned) setPinnedMsg(updated);
        else if (pinnedMsg?.id === updated.id) setPinnedMsg(null);
      })
      .on("postgres_changes", {
        event: "DELETE",
        schema: "public",
        table: "chat_messages",
        filter: `channel=eq.${channel.id}`,
      }, (payload) => {
        setMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
      })
      .subscribe();
    return () => { supabase.removeChannel(chan); };
  }, [channel.id, pinnedMsg]);

  const extractMentions = (content: string): string[] => {
    const matches = content.match(/@(\w+)/g) ?? [];
    return matches.map((m) => m.slice(1));
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || !user) return;
    setSending(true);
    const mentions = extractMentions(trimmed);
    const { data: inserted, error } = await supabase.from("chat_messages").insert({
      channel: channel.id,
      sender_id: user.id,
      sender_name: profile?.display_name ?? user.email?.split("@")[0] ?? "Unknown",
      sender_role: profile?.role ?? null,
      content: trimmed,
      pinned: false,
      mentions: [],
    }).select().maybeSingle();

    if (!error && mentions.length > 0) {
      // For each @mention, find the user and create an in-app notification
      for (const mention of mentions) {
        const { data: mentionedProfile } = await supabase
          .from("profiles")
          .select("id, display_name")
          .ilike("display_name", mention)
          .limit(1)
          .maybeSingle();
        if (mentionedProfile && mentionedProfile.id !== user.id) {
          await supabase.from("community_notifications").insert({
            user_id: mentionedProfile.id,
            type: "mention",
            title: `${profile?.display_name ?? "Someone"} mentioned you in ${channel.label}`,
            body: trimmed.slice(0, 120),
            link: `/${channel.id === "testers" ? "testing" : channel.id === "moderators" ? "moderation" : channel.id === "admins" ? "admin" : "testing"}?tab=inbox`,
            is_read: false,
            created_at: new Date().toISOString(),
          });
        }
      }
    }

    setSending(false);
    setInput("");
    if (!error) inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handlePin = async (msg: ChatMessage) => {
    if (!isAdmin) return;
    const newPinned = !msg.pinned;
    await supabase.from("chat_messages").update({
      pinned: newPinned,
      pinned_by: newPinned ? user?.id : null,
      pinned_at: newPinned ? new Date().toISOString() : null,
    }).eq("id", msg.id);
    if (newPinned) {
      // Unpin any other messages in this channel
      const otherPinned = messages.filter((m) => m.pinned && m.id !== msg.id);
      for (const op of otherPinned) {
        await supabase.from("chat_messages").update({ pinned: false, pinned_by: null, pinned_at: null }).eq("id", op.id);
      }
    }
  };

  const handleDelete = async (msgId: string) => {
    if (!isAdmin) return;
    await supabase.from("chat_messages").delete().eq("id", msgId);
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
  };

  // Online users in this channel's role (excluding self, then add 1 for self)
  const channelOnline = onlineInChannel(channel.id as import("@/components/feature/ChatDrawer").ChatChannel);
  const channelOnlineCount = channelOnline.filter((u) => u.user_id !== user?.id).length + (user ? 1 : 0);

  return (
    <div className="flex flex-col h-full">
      {/* Channel header */}
      <div className="flex items-center justify-between px-4 py-3 flex-shrink-0" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${channel.color}15` }}>
            <i className={`${channel.icon} text-sm`} style={{ color: channel.color }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: text }}>{channel.label}</p>
            <p className="text-[10px]" style={{ color: textFaint }}>{channel.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <div className="w-1.5 h-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0 animate-pulse" />
            <span className="text-[10px] font-bold text-[var(--color-success)]">{channelOnlineCount} online</span>
          </div>
        </div>
      </div>

      {/* Pinned message banner */}
      {pinnedMsg && (
        <button
          onClick={() => setShowPinned((v) => !v)}
          className="flex items-center gap-2 px-3 py-2 text-left w-full flex-shrink-0 transition-colors cursor-pointer"
          style={{ background: `${channel.color}08`, borderBottom: `1px solid ${channel.color}20` }}
        >
          <i className="ri-pushpin-fill text-[10px] flex-shrink-0" style={{ color: channel.color }} />
          <span className="text-[10px] font-semibold truncate flex-1" style={{ color: textMuted }}>
            <span className="font-bold" style={{ color: channel.color }}>Pinned:</span>{" "}
            {pinnedMsg.content.slice(0, 80)}{pinnedMsg.content.length > 80 ? "..." : ""}
          </span>
          <i className={showPinned ? "ri-arrow-up-s-line text-[10px] flex-shrink-0" : "ri-arrow-down-s-line text-[10px] flex-shrink-0"} style={{ color: textFaint }} />
        </button>
      )}

      {showPinned && pinnedMsg && (
        <div className="px-4 py-3 flex-shrink-0" style={{ background: `${channel.color}06`, borderBottom: `1px solid ${border}` }}>
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-[9px] font-bold" style={{ background: `${channel.color}20`, color: channel.color }}>
              {pinnedMsg.sender_name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold" style={{ color: text }}>{pinnedMsg.sender_name}</p>
              <p className="text-xs mt-0.5 leading-relaxed" style={{ color: textMuted }}>{pinnedMsg.content}</p>
            </div>
            {isAdmin && (
              <button
                onClick={(e) => { e.stopPropagation(); handlePin(pinnedMsg); setShowPinned(false); }}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] cursor-pointer whitespace-nowrap"
                style={{ color: textFaint, border: `1px solid ${border}` }}
              >
                <i className="ri-pushpin-line text-[9px]" />Unpin
              </button>
            )}
          </div>
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-1 min-h-0">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${channel.color}15` }}>
              <i className={`${channel.icon} text-xl`} style={{ color: channel.color }} />
            </div>
            <p className="text-xs font-semibold text-center" style={{ color: textMuted }}>
              No messages yet — start the conversation!
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => {
              const isMine = msg.sender_id === user?.id;
              const isConsecutive = idx > 0 && messages[idx - 1].sender_id === msg.sender_id &&
                (new Date(msg.created_at).getTime() - new Date(messages[idx - 1].created_at).getTime()) < 300000;
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2 group/msg ${isConsecutive ? "mt-0.5" : "mt-2"}`}
                >
                  {!isConsecutive ? (
                    <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold mt-0.5"
                      style={{ background: isMine ? `${accent}20` : `${channel.color}20`, color: isMine ? accent : channel.color }}>
                      {msg.sender_name.charAt(0).toUpperCase()}
                    </div>
                  ) : (
                    <div className="w-7 flex-shrink-0" />
                  )}

                  <div className="flex-1 min-w-0">
                    {!isConsecutive && (
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-[11px] font-bold" style={{ color: isMine ? accent : text }}>
                          {isMine ? "You" : msg.sender_name}
                        </span>
                        {msg.sender_role && (
                          <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wide" style={{
                            background: msg.sender_role === "admin" ? "rgba(239,68,68,0.1)" : `${channel.color}12`,
                            color: msg.sender_role === "admin" ? "#dc2626" : channel.color,
                          }}>
                            {msg.sender_role === "admin" ? "Admin" : msg.sender_role.replace(/_/g, " ")}
                          </span>
                        )}
                        <span className="text-[9px]" style={{ color: textFaint }}>{formatTime(msg.created_at)}</span>
                        {isOnline(msg.sender_id) && !isMine && (
                          <div className="w-1.5 h-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0 flex-shrink-0" title="Online" />
                        )}
                      </div>
                    )}
                    <div
                      className="px-3 py-1.5 rounded-xl text-xs leading-relaxed max-w-[280px]"
                      style={isMine
                        ? { background: `${accent}15`, color: text, border: `1px solid ${accent}20` }
                        : { background: msg.pinned ? `${channel.color}08` : "#f8f6f1", color: text, border: `1px solid ${msg.pinned ? `${channel.color}20` : border}` }
                      }
                    >
                      <MentionHighlighter text={msg.content} accent={accent} />
                      {msg.pinned && (
                        <i className="ri-pushpin-2-line ml-1.5 text-[9px]" style={{ color: channel.color }} />
                      )}
                    </div>
                  </div>

                  {/* Admin actions on hover */}
                  {isAdmin && (
                    <div className="opacity-0 group-hover/msg:opacity-100 flex items-center gap-1 flex-shrink-0 mt-1 transition-opacity">
                      <button
                        onClick={() => handlePin(msg)}
                        className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
                        style={{ color: msg.pinned ? channel.color : textFaint }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${channel.color}15`; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                        title={msg.pinned ? "Unpin message" : "Pin message"}
                      >
                        <i className="ri-pushpin-line text-[10px]" />
                      </button>
                      <button
                        onClick={() => handleDelete(msg.id)}
                        className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
                        style={{ color: textFaint }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.1)"; (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = textFaint; }}
                        title="Delete message"
                      >
                        <i className="ri-delete-bin-line text-[10px]" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input area */}
      <div className="flex-shrink-0 px-3 pb-3 pt-2" style={{ borderTop: `1px solid ${border}` }}>
        <div className="flex items-end gap-2 rounded-xl p-2" style={{ background: "#f8f6f1", border: `1px solid ${input.trim() ? accent : border}`, transition: "border-color 0.15s" }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${channel.label}… (Enter to send, Shift+Enter for newline)`}
            rows={1}
            maxLength={1000}
            className="flex-1 bg-transparent text-xs resize-none focus:outline-none leading-relaxed"
            style={{ color: text, minHeight: "20px", maxHeight: "100px" }}
          />
          <button
            onClick={handleSend}
            disabled={sending || !input.trim()}
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 transition-all cursor-pointer disabled:opacity-40"
            style={{ background: input.trim() ? accent : `${accent}20` }}
          >
            {sending
              ? <i className="ri-loader-4-line animate-spin text-xs text-white" />
              : <i className="ri-send-plane-fill text-xs" style={{ color: input.trim() ? "white" : accent }} />
            }
          </button>
        </div>
        <p className="text-[9px] mt-1" style={{ color: textFaint }}>@mention teammates to notify them in their inbox</p>
      </div>
    </div>
  );
}

// ── Online Members Panel ─────────────────────────────────────────────────────
function OnlineMembersPanel({
  onlineUsers, currentUserId, selfBelongsToChannel, channelLabel,
  accent, border, text, textMuted, textFaint, sidebarBg,
}: {
  onlineUsers: import("@/hooks/useChatPresence").PresenceUser[];
  currentUserId: string;
  selfBelongsToChannel: boolean;
  channelLabel: string;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; sidebarBg: string;
}) {
  const [expanded, setExpanded] = useState(false);
  // onlineUsers is already filtered to channel members excluding self
  const others = onlineUsers;
  const total = others.length + (selfBelongsToChannel ? 1 : 0);

  return (
    <div className="flex-shrink-0" style={{ borderTop: `1px solid ${border}`, background: sidebarBg }}>
      {/* Collapsed header — always visible */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors"
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}06`; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
      >
        {/* Avatar stack */}
        <div className="flex items-center flex-shrink-0">
          {/* Self dot */}
          <div className="relative w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold z-10" style={{ background: `${accent}20`, color: accent, border: `1.5px solid ${sidebarBg}` }}>
            Y
            <div className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0" style={{ border: `1.5px solid ${sidebarBg}` }} />
          </div>
          {others.slice(0, 3).map((u, i) => (
            <div
              key={u.user_id}
              className="relative -ml-2 w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0"
              style={{ background: "#e0dbd0", color: textMuted, border: `1.5px solid ${sidebarBg}`, zIndex: 9 - i }}
            >
              {u.avatar_url
                ? <img src={u.avatar_url} alt="" className="w-full h-full rounded-full object-cover" loading="lazy" />
                : (u.display_name ?? "?").charAt(0).toUpperCase()
              }
              <div className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0" style={{ border: `1.5px solid ${sidebarBg}` }} />
            </div>
          ))}
          {others.length > 3 && (
            <div className="-ml-2 w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0" style={{ background: "#e0dbd0", color: textMuted, border: `1.5px solid ${sidebarBg}` }}>
              +{others.length - 3}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0 flex-shrink-0" />
            <span className="text-[11px] font-bold" style={{ color: text }}>
              {total === 0 ? "No one online" : `${total} online in ${channelLabel}`}
            </span>
          </div>
          {others.length > 0 ? (
            <p className="text-[9px] truncate" style={{ color: textFaint }}>
              {others.slice(0, 2).map((u) => u.display_name ?? "Unknown").join(", ")}
              {others.length > 2 ? ` +${others.length - 2} more` : ""}
            </p>
          ) : selfBelongsToChannel ? (
            <p className="text-[9px]" style={{ color: textFaint }}>Just you right now</p>
          ) : (
            <p className="text-[9px]" style={{ color: textFaint }}>No members online</p>
          )}
        </div>
        <i className={expanded ? "ri-arrow-down-s-line text-xs flex-shrink-0" : "ri-arrow-up-s-line text-xs flex-shrink-0"} style={{ color: textFaint }} />
      </button>

      {/* Expanded member list */}
      {expanded && (
        <div className="px-4 pb-3 flex flex-col gap-1.5 max-h-[200px] overflow-y-auto">
          {/* Self — only show if they belong to this channel */}
          {selfBelongsToChannel && (
            <div className="flex items-center gap-2.5 py-1.5">
              <div className="relative w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0" style={{ background: `${accent}20`, color: accent }}>
                Me
                <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0" style={{ border: `2px solid ${sidebarBg}` }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: text }}>You</p>
                <p className="text-[9px]" style={{ color: textFaint }}>Active now</p>
              </div>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${accent}12`, color: accent }}>You</span>
            </div>
          )}

          {others.length === 0 && (
            <p className="text-[10px] py-2 text-center" style={{ color: textFaint }}>
              {selfBelongsToChannel ? "No other members online in this channel" : "No members online in this channel"}
            </p>
          )}

          {others.map((u) => {
            const lastSeen = new Date(u.last_seen_at);
            const secsAgo = Math.floor((Date.now() - lastSeen.getTime()) / 1000);
            const activeLabel = secsAgo < 60 ? "Active now" : `${Math.floor(secsAgo / 60)}m ago`;
            const roleLabel = u.role === "admin" ? "Admin" : (u.roles ?? []).map((r: string) => r.replace(/_/g, " ")).join(", ");
            return (
              <div key={u.user_id} className="flex items-center gap-2.5 py-1.5">
                <div className="relative w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0" style={{ background: "#e0dbd0", color: textMuted }}>
                  {u.avatar_url
                    ? <img src={u.avatar_url} alt="" className="w-full h-full rounded-full object-cover" loading="lazy" />
                    : (u.display_name ?? "?").charAt(0).toUpperCase()
                  }
                  <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0" style={{ border: `2px solid ${sidebarBg}` }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: text }}>{u.display_name ?? "Unknown"}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>{activeLabel}</p>
                </div>
                {roleLabel && (
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: u.role === "admin" ? "rgba(239,68,68,0.1)" : "rgba(34,197,94,0.1)", color: u.role === "admin" ? "#dc2626" : "#16a34a" }}>
                    {roleLabel}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Main ChatDrawer ───────────────────────────────────────────────────────────
interface ChatDrawerProps {
  defaultChannel?: ChatChannel;
}

export default function ChatDrawer({ defaultChannel = "testers" }: ChatDrawerProps) {
  const { user, profile } = useAuth();
  const palette = usePalette();
  const { onlineUsers } = useChatPresence();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [activeChannel, setActiveChannel] = useState<ChatChannel>(defaultChannel);
  const [unreadByChannel, setUnreadByChannel] = useState<Partial<Record<ChatChannel, number>>>({});
  const [lastReadAt] = useState<Partial<Record<ChatChannel, string>>>(() => {
    try {
      const stored = localStorage.getItem("chat_last_read");
      return safeParseJson(stored, {} as Record<string, unknown>);
    } catch {
      return {};
    }
  });

  const isAdmin = profile?.role === "admin";
  const functionalRoles: string[] = profile?.roles ?? [];

  // Self presence object (for channel membership check)
  const selfPresence = {
    user_id: user?.id ?? "",
    display_name: profile?.display_name ?? null,
    avatar_url: profile?.avatar_url ?? null,
    last_seen_at: new Date().toISOString(),
    role: profile?.role ?? null,
    roles: profile?.roles ?? [],
  };

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  // Determine which channels this user can access
  const accessibleChannels = CHANNELS.filter((ch) => {
    if (isAdmin) return true;
    if (ch.requiredRole && profile?.role !== ch.requiredRole) return false;
    if (ch.requiredFunctional && !functionalRoles.includes(ch.requiredFunctional)) return false;
    return true;
  });

  // Ensure active channel is accessible
  useEffect(() => {
    if (accessibleChannels.length > 0 && !accessibleChannels.find((c) => c.id === activeChannel)) {
      setActiveChannel(accessibleChannels[0].id);
    }
  }, [accessibleChannels, activeChannel]);

  // Count unread messages
  const fetchUnreadCounts = useCallback(async () => {
    const counts: Partial<Record<ChatChannel, number>> = {};
    for (const ch of accessibleChannels) {
      const lastRead = lastReadAt[ch.id];
      if (!lastRead) {
        const { count } = await supabase.from("chat_messages").select("id", { count: "exact", head: true }).eq("channel", ch.id).neq("sender_id", user?.id ?? "");
        counts[ch.id] = count ?? 0;
      } else {
        const { count } = await supabase.from("chat_messages").select("id", { count: "exact", head: true }).eq("channel", ch.id).gt("created_at", lastRead).neq("sender_id", user?.id ?? "");
        counts[ch.id] = count ?? 0;
      }
    }
    setUnreadByChannel(counts);
  }, [accessibleChannels, lastReadAt, user?.id]);

  useEffect(() => {
    if (user) fetchUnreadCounts();
  }, [user, fetchUnreadCounts]);

  // Mark channel as read when opened
  const markChannelRead = (channelId: ChatChannel) => {
    const now = new Date().toISOString();
    const updated = { ...lastReadAt, [channelId]: now };
    localStorage.setItem("chat_last_read", JSON.stringify(updated));
    setUnreadByChannel((prev) => ({ ...prev, [channelId]: 0 }));
  };

  const handleChannelSwitch = (channelId: ChatChannel) => {
    setActiveChannel(channelId);
    markChannelRead(channelId);
  };

  const handleOpen = () => {
    setOpen(true);
    markChannelRead(activeChannel);
  };

  const totalUnread = Object.values(unreadByChannel).reduce((sum, v) => sum + (v ?? 0), 0);
  const currentChannelConfig = CHANNELS.find((c) => c.id === activeChannel);

  // Channel-specific online count (role-filtered, including self if they belong)
  const getChannelOnlineCount = (channelId: ChatChannel): number => {
    const others = onlineUsers.filter(
      (u) => u.user_id !== user?.id && userBelongsToChannel(u, channelId)
    );
    const selfBelongs = userBelongsToChannel(selfPresence, channelId);
    return others.length + (selfBelongs ? 1 : 0);
  };

  // Active channel online users (for the panel)
  const activeChannelOnlineUsers = onlineUsers.filter(
    (u) => u.user_id !== user?.id && userBelongsToChannel(u, activeChannel)
  );

  if (!user || accessibleChannels.length === 0) return null;

  return (
    <>
      {/* FAB Toggle Button */}
      <div className="fixed bottom-6 right-6 z-[200]">
        {!open && (
          <button
            onClick={handleOpen}
            className="relative flex items-center gap-2 px-4 py-3 rounded-2xl font-semibold text-sm text-white cursor-pointer transition-all hover:scale-105 active:scale-95 whitespace-nowrap"
            style={{ background: accent, boxShadow: `0 4px 20px ${accent}40` }}
          >
            <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
              <i className="ri-message-3-line text-sm" />
            </div>
            <span className="text-xs">Team Chat</span>
            {totalUnread > 0 && (
              <div className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0 flex items-center justify-center text-[9px] font-black text-white">
                {totalUnread > 9 ? "9+" : totalUnread}
              </div>
            )}
            {/* Online count dot */}
            {onlineUsers.length > 0 && (
              <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" />
                <span className="text-[10px] opacity-80">{getChannelOnlineCount(activeChannel)}</span>
              </div>
            )}
          </button>
        )}
      </div>

      {/* Drawer — side on desktop, bottom sheet on mobile */}
      <div
        className={`fixed z-[199] flex flex-col transition-transform duration-300 ease-in-out ${
          isMobile
            ? `bottom-0 left-0 right-0 max-h-[85vh] rounded-t-2xl ${open ? "translate-y-0" : "translate-y-full"}`
            : `right-0 top-0 bottom-0 ${open ? "translate-x-0" : "translate-x-full"}`
        }`}
        style={isMobile
          ? { background: cardBg, borderTop: `1px solid ${border}` }
          : { width: "360px", background: cardBg, borderLeft: `1px solid ${border}`, boxShadow: open ? "-8px 0 32px color-mix(in srgb, #000 10%, transparent)" : "none" }
        }
      >
        {/* Drag handle — mobile only */}
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: border }} />
          </div>
        )}
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-4 py-3 flex-shrink-0" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}25` }}>
              <i className="ri-message-3-line text-sm" style={{ color: accent }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Team Chat</p>
              <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0" />
                <p className="text-[10px]" style={{ color: textFaint }}>
                  {getChannelOnlineCount(activeChannel)} online in channel
                </p>
              </div>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
            style={{ color: textMuted }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}10`; (e.currentTarget as HTMLElement).style.color = accent; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = textMuted; }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Channel tabs */}
        <div className="flex-shrink-0 px-3 py-2 flex gap-1 overflow-x-auto" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
          {accessibleChannels.map((ch) => {
            const isActive = activeChannel === ch.id;
            const unread = unreadByChannel[ch.id] ?? 0;
            return (
              <button
                key={ch.id}
                onClick={() => handleChannelSwitch(ch.id)}
                className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
                style={isActive
                  ? { background: `${ch.color}15`, color: ch.color, border: `1px solid ${ch.color}30` }
                  : { background: "transparent", color: textFaint, border: "1px solid transparent" }
                }
              >
                <i className={`${ch.icon} text-[11px]`} />
                <span>{ch.label}</span>
                {/* Online count badge for this channel */}
                {(() => {
                  const cnt = getChannelOnlineCount(ch.id);
                  return cnt > 0 ? (
                    <span
                      className="flex items-center gap-0.5 px-1 py-0.5 rounded-full text-[8px] font-bold"
                      style={{ background: "rgba(34,197,94,0.15)", color: "#16a34a" }}
                    >
                      <span className="w-1 h-1 rounded-full bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0 inline-block" />
                      {cnt}
                    </span>
                  ) : null;
                })()}
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0 flex items-center justify-center text-[8px] font-black text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Channel content — takes remaining height */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {currentChannelConfig && (
            <ChannelView
              key={activeChannel}
              channel={currentChannelConfig}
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

        {/* Online members panel — filtered to active channel's role */}
        <OnlineMembersPanel
          onlineUsers={activeChannelOnlineUsers}
          currentUserId={user?.id ?? ""}
          selfBelongsToChannel={userBelongsToChannel(selfPresence, activeChannel)}
          channelLabel={currentChannelConfig?.label ?? ""}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
          sidebarBg={sidebarBg}
        />
      </div>

      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-[198]"
          style={{ background: "color-mix(in srgb, #000 30%, transparent)" }}
          onClick={() => setOpen(false)}
        />
      )}
    </>
  );
}
