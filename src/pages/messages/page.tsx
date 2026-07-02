import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import MessageRequestInbox from "@/pages/messages/components/MessageRequestInbox";
import BlockButton from "@/components/feature/BlockButton";
import ReportUserModal from "@/components/feature/ReportUserModal";
import SecretConversationToggle from "@/components/feature/SecretConversationToggle";

interface Conversation {
  id: string;
  other_user_id: string;
  other_display_name: string;
  other_avatar_url: string | null;
  last_message: string;
  last_message_at: string;
  unread_count: number;
}

interface Message {
  id: string;
  sender_id: string;
  content: string;
  encrypted_content?: string | null;
  iv?: string | null;
  is_encrypted?: boolean;
  created_at: string;
  read_at: string | null;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function Avatar({ name, url, size = 36 }: { name: string; url?: string | null; size?: number }) {
  const initials = name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  const colors = ["var(--color-warning)", "var(--color-success)", "#8b5cf6", "#06b6d4", "#f43f5e", "#eab308"];
  const color = colors[name.charCodeAt(0) % colors.length];
  if (url) {
    return <img src={url} alt={name} className="rounded-full object-cover flex-shrink-0" style={{ width: size, height: size }} loading="lazy" />;
  }
  return (
    <div className="rounded-full flex items-center justify-center flex-shrink-0 text-white font-black" style={{ width: size, height: size, background: color, fontSize: size * 0.35 }}>
      {initials}
    </div>
  );
}

export default function MessagesPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialUserId = searchParams.get("user");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [newConvUserId, setNewConvUserId] = useState(initialUserId ?? "");
  const [showNewConv, setShowNewConv] = useState(!!initialUserId);
  const [showReportModal, setShowReportModal] = useState(false);
  const [secretModeActive, setSecretModeActive] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;

  const loadConversations = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data } = await supabase
        .from("chat_messages")
        .select("id, sender_id, receiver_id, content, created_at, read_at")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order("created_at", { ascending: false })
        .limit(200);

      if (!data) { setLoading(false); return; }

      const convMap = new Map<string, Conversation>();
      for (const msg of data) {
        const otherId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
        if (!otherId) continue;
        const convKey = [user.id, otherId].sort().join("_");
        if (!convMap.has(convKey)) {
          convMap.set(convKey, {
            id: convKey,
            other_user_id: otherId,
            other_display_name: "Builder",
            other_avatar_url: null,
            last_message: msg.content ?? "",
            last_message_at: msg.created_at,
            unread_count: 0,
          });
        }
        const conv = convMap.get(convKey)!;
        if (msg.receiver_id === user.id && !msg.read_at) {
          conv.unread_count++;
        }
      }

      const otherIds = [...new Set([...convMap.values()].map((c) => c.other_user_id))];
      if (otherIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name, avatar_url")
          .in("id", otherIds);
        if (profiles) {
          for (const p of profiles) {
            for (const conv of convMap.values()) {
              if (conv.other_user_id === p.id) {
                conv.other_display_name = p.display_name ?? "Builder";
                conv.other_avatar_url = p.avatar_url ?? null;
              }
            }
          }
        }
      }

      const convList = [...convMap.values()].sort(
        (a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
      );
      setConversations(convList);

      if (initialUserId && !activeConvId) {
        const convKey = [user.id, initialUserId].sort().join("_");
        const existing = convList.find((c) => c.id === convKey);
        if (existing) {
          setActiveConvId(existing.id);
          setShowNewConv(false);
        }
      } else if (convList.length > 0 && !activeConvId) {
        setActiveConvId(convList[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [user, initialUserId, activeConvId]);

  const loadMessages = useCallback(async (convId: string) => {
    if (!user) return;
    const conv = conversations.find((c) => c.id === convId);
    if (!conv) return;

    const { data } = await supabase
      .from("chat_messages")
      .select("id, sender_id, content, encrypted_content, iv, is_encrypted, created_at, read_at")
      .or(
        `and(sender_id.eq.${user.id},receiver_id.eq.${conv.other_user_id}),and(sender_id.eq.${conv.other_user_id},receiver_id.eq.${user.id})`
      )
      .order("created_at", { ascending: true })
      .limit(100);

    if (data) {
      // Decrypt any encrypted messages
      const { decryptChatMessage } = await import("@/components/feature/SecretConversationToggle");
      const decryptedMessages = await Promise.all(
        data.map(async (msg) => {
          if (msg.is_encrypted && msg.encrypted_content && msg.iv) {
            const decrypted = await decryptChatMessage(user.id, msg.sender_id, msg.encrypted_content, msg.iv);
            return {
              ...msg,
              content: decrypted ?? "[Unable to decrypt]",
            };
          }
          return msg;
        })
      );
      setMessages(decryptedMessages as Message[]);
      await supabase
        .from("chat_messages")
        .update({ read_at: new Date().toISOString() })
        .eq("receiver_id", user.id)
        .eq("sender_id", conv.other_user_id)
        .is("read_at", null);
    }
  }, [user, conversations]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  useEffect(() => {
    if (activeConvId) loadMessages(activeConvId);
  }, [activeConvId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("messages_realtime")
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "chat_messages",
        filter: `receiver_id=eq.${user.id}`,
      }, () => {
        loadConversations();
        if (activeConvId) loadMessages(activeConvId);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, activeConvId, loadConversations, loadMessages]);

  const handleSend = async () => {
    if (!newMessage.trim() || !user || !activeConv) return;

    // Screen outgoing message for safety
    try {
      const { data: screenResult } = await supabase.functions.invoke("screen-message", {
        body: { content: newMessage.trim() },
      });

      if (screenResult && !screenResult.isClean) {
        showToast(`Message flagged: ${screenResult.flags.join(", ")}. Review before sending.`, "warning");
        await supabase.from("held_messages").insert({
          sender_id: user.id,
          receiver_id: activeConv.other_user_id,
          original_content: newMessage.trim(),
          hold_reason: screenResult.flags.join(", "),
          confidence_score: screenResult.confidenceScore,
          status: "released",
        });
      }
    } catch {
      // Screening failed, continue with send
    }

    setSending(true);
    try {
      let insertData: Record<string, unknown> = {
        sender_id: user.id,
        receiver_id: activeConv.other_user_id,
        created_at: new Date().toISOString(),
      };

      if (secretModeActive) {
        // E2EE: encrypt the message
        const { encryptChatMessage } = await import("@/components/feature/SecretConversationToggle");
        const encrypted = await encryptChatMessage(user.id, activeConv.other_user_id, newMessage.trim());
        if (encrypted) {
          insertData.encrypted_content = encrypted.ciphertext;
          insertData.iv = encrypted.iv;
          insertData.is_encrypted = true;
          insertData.content = "[Encrypted message]";
        } else {
          // Fallback to plaintext if encryption fails
          insertData.content = newMessage.trim();
          insertData.is_encrypted = false;
          showToast("Encryption unavailable. Sent as regular message.", "warning");
        }
      } else {
        insertData.content = newMessage.trim();
        insertData.is_encrypted = false;
      }

      const { error } = await supabase.from("chat_messages").insert(insertData);
      if (error) throw error;
      setNewMessage("");
      await loadMessages(activeConvId!);
      await loadConversations();
    } catch {
      showToast("Couldn't send message", "error");
    } finally {
      setSending(false);
    }
  };

  const handleStartConversation = async () => {
    if (!newConvUserId.trim() || !user) return;
    const convKey = [user.id, newConvUserId.trim()].sort().join("_");
    const existing = conversations.find((c) => c.id === convKey);
    if (existing) {
      setActiveConvId(existing.id);
      setShowNewConv(false);
      return;
    }
    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .eq("id", newConvUserId.trim())
      .maybeSingle();

    if (!profileData) {
      showToast("User not found", "error");
      return;
    }

    const newConv: Conversation = {
      id: convKey,
      other_user_id: newConvUserId.trim(),
      other_display_name: profileData.display_name ?? "Builder",
      other_avatar_url: profileData.avatar_url ?? null,
      last_message: "",
      last_message_at: new Date().toISOString(),
      unread_count: 0,
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveConvId(convKey);
    setShowNewConv(false);
    setNewConvUserId("");
  };

  const filteredConvs = conversations.filter((c) =>
    c.other_display_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!user) {
    return (
      <PageShell seoTitle="Messages | DIY Off-Grid Advisor" seoDescription="Direct messages between off-grid members.">
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center px-6">
            <i className="ri-message-3-line text-4xl mb-4 block" style={{ color: "#c0c8c2" }} />
            <p className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>Sign in to message members</p>
            <p className="text-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>Connect with members near you, ask questions, and share knowledge.</p>
            <button onClick={() => navigate("/auth")} className="px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              Sign In
            </button>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      seoTitle="Messages — Builder Network | DIY Off-Grid Advisor"
      seoDescription="Direct messages between off-grid members. Connect, ask questions, and share knowledge with members near you."
      seoKeywords="off-grid builder messages, van builder network, solar builder community"
      canonical="/messages"
      showFooter={false}
      contentPadding=""
      padding=""
    >
      <div className="flex" style={{ height: "calc(100vh - 72px)" }}>
        {/* ── Sidebar ── */}
        <div className="w-80 flex-shrink-0 border-r flex flex-col" style={{ background: "#fff", borderColor: "#e8e3da" }}>
          {/* Header */}
          <div className="p-4 border-b" style={{ borderColor: "#e8e3da" }}>
            <div className="flex items-center justify-between mb-3">
              <h1 className="text-base font-black" style={{ color: "var(--color-ink)" }}>Messages</h1>
              <button
                onClick={() => setShowNewConv(true)}
                className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer transition-all"
                style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}
              >
                <i className="ri-edit-line text-sm" />
              </button>
            </div>
            <div className="relative">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "#a0a89e" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-sm focus:outline-none"
                style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#1c2b1e" }}
              />
            </div>
          </div>

          {/* New conversation */}
          {showNewConv && (
            <div className="p-3 border-b" style={{ borderColor: "#e8e3da", background: "#faf8f4" }}>
              <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>New conversation</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newConvUserId}
                  onChange={(e) => setNewConvUserId(e.target.value)}
                  placeholder="User ID or username..."
                  className="flex-1 px-3 py-2 rounded-xl text-xs focus:outline-none"
                  style={{ background: "#fff", border: "1px solid #e8e3da", color: "#1c2b1e" }}
                />
                <button
                  onClick={handleStartConversation}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-learn)" }}
                >
                  Start
                </button>
                <button
                  onClick={() => setShowNewConv(false)}
                  className="px-2 py-2 rounded-xl text-xs cursor-pointer"
                  style={{ background: "#f0ece4", color: "#6b7c6e" }}
                >
                  <i className="ri-close-line" />
                </button>
              </div>
            </div>
          )}

          {/* Message Request Inbox */}
          <MessageRequestInbox />

          {/* Conversation list */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <i className="ri-loader-4-line animate-spin text-xl" style={{ color: "#a0a89e" }} />
              </div>
            ) : filteredConvs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <i className="ri-message-3-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No conversations yet</p>
                <p className="text-xs" style={{ color: "#9a9a8a" }}>Find members nearby and start a conversation</p>
                <button
                  onClick={() => navigate("/nearby-members")}
                  className="mt-3 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}
                >
                  Find Nearby Builders
                </button>
              </div>
            ) : (
              filteredConvs.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => { setActiveConvId(conv.id); setShowNewConv(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all cursor-pointer border-b"
                  style={{
                    background: activeConvId === conv.id ? "rgba(26,92,58,0.05)" : "transparent",
                    borderColor: "#f0ece4",
                    borderLeft: activeConvId === conv.id ? "3px solid var(--color-learn)" : "3px solid transparent",
                  }}
                >
                  <div className="relative flex-shrink-0">
                    <Avatar name={conv.other_display_name} url={conv.other_avatar_url} size={40} />
                    {conv.unread_count > 0 && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white" style={{ background: "#ef4444" }}>
                        {conv.unread_count}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{conv.other_display_name}</p>
                      <span className="text-[9px] flex-shrink-0" style={{ color: "#a0a89e" }}>{timeAgo(conv.last_message_at)}</span>
                    </div>
                    <p className="text-xs truncate mt-0.5" style={{ color: conv.unread_count > 0 ? "#1c2b1e" : "#9a9a8a", fontWeight: conv.unread_count > 0 ? 600 : 400 }}>
                      {conv.last_message || "Start a conversation..."}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* ── Chat area ── */}
        <div className="flex-1 flex flex-col min-w-0">
          {activeConv ? (
            <>
              {/* Chat header */}
              <div className="flex items-center gap-3 px-5 py-3.5 border-b" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                <Avatar name={activeConv.other_display_name} url={activeConv.other_avatar_url} size={36} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{activeConv.other_display_name}</p>
                  <p className="text-[10px]" style={{ color: "#9a9a8a" }}>Builder</p>
                </div>
                <div className="flex items-center gap-2">
                  <SecretConversationToggle
                    recipientId={activeConv.other_user_id}
                    isActive={secretModeActive}
                    onToggle={setSecretModeActive}
                  />
                  <button
                    onClick={() => navigate(`/community?user=${activeConv.other_user_id}`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ background: "#f0ece4", color: "#6b7c6e" }}
                  >
                    <i className="ri-user-line text-xs" />View Profile
                  </button>
                  <BlockButton targetUserId={activeConv.other_user_id} targetUserName={activeConv.other_display_name} variant="icon" size="sm" />
                  <button
                    onClick={() => setShowReportModal(true)}
                    className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer"
                    style={{ background: "rgba(220,38,38,0.08)", color: "#dc2626" }}
                    title="Report user"
                  >
                    <i className="ri-flag-line text-xs" />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3" style={{ background: "#f8f6f1" }}>
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center flex-1 text-center">
                    <i className="ri-message-3-line text-3xl mb-3" style={{ color: "#c0c8c2" }} />
                    <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Start the conversation</p>
                    <p className="text-xs" style={{ color: "#9a9a8a" }}>Say hi, ask about their build, or share a tip</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMe = msg.sender_id === user.id;
                    return (
                      <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                        {!isMe && (
                          <div className="mr-2 flex-shrink-0 mt-auto">
                            <Avatar name={activeConv.other_display_name} url={activeConv.other_avatar_url} size={28} />
                          </div>
                        )}
                        <div className="max-w-[70%]">
                          <div
                            className="px-4 py-2.5 rounded-2xl text-sm leading-relaxed"
                            style={isMe
                              ? { background: "var(--color-learn)", color: "#fff", borderBottomRightRadius: 4 }
                              : { background: "#fff", color: "#1c2b1e", border: "1px solid #e8e3da", borderBottomLeftRadius: 4 }
                            }
                          >
                            {msg.content}
                          </div>
                          <p className={`text-[9px] mt-1 ${isMe ? "text-right" : "text-left"}`} style={{ color: "#a0a89e" }}>
                            {timeAgo(msg.created_at)}
                            {isMe && msg.read_at && <span className="ml-1"><i className="ri-check-double-line" /></span>}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="p-4 border-t" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                <div className="flex gap-3 items-end">
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    placeholder="Type a message... (Enter to send)"
                    rows={1}
                    maxLength={1000}
                    className="flex-1 px-4 py-3 rounded-2xl text-sm focus:outline-none resize-none"
                    style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#1c2b1e", maxHeight: 120 }}
                  />
                  <button
                    onClick={handleSend}
                    disabled={!newMessage.trim() || sending}
                    className="w-10 h-10 flex items-center justify-center rounded-2xl text-white cursor-pointer disabled:opacity-40 flex-shrink-0 transition-all"
                    style={{ background: "var(--color-learn)" }}
                  >
                    {sending ? <i className="ri-loader-4-line animate-spin text-sm" /> : <i className="ri-send-plane-fill text-sm" />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6" style={{ background: "#f8f6f1" }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
                <i className="ri-message-3-line text-2xl" style={{ color: "var(--color-learn)" }} />
              </div>
              <p className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>Select a conversation</p>
              <p className="text-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>Choose a conversation from the sidebar or start a new one</p>
              <button
                onClick={() => navigate("/nearby-members")}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-map-pin-user-line" />Find Builders Near You
              </button>
            </div>
          )}
        </div>
      </div>
      {activeConv && (
        <ReportUserModal
          reportedUserId={activeConv.other_user_id}
          reportedUserName={activeConv.other_display_name}
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </PageShell>
  );
}
