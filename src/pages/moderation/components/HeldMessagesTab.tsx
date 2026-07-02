import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface HeldMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  original_content: string;
  hold_reason: string;
  confidence_score: number | null;
  status: "held" | "released" | "blocked" | "reviewed";
  created_at: string;
  sender?: { display_name: string | null; avatar_url: string | null };
  receiver?: { display_name: string | null; avatar_url: string | null };
}

export default function HeldMessagesTab() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<HeldMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "held" | "released" | "blocked">("all");

  useEffect(() => {
    if (!user) return;
    loadMessages();
  }, [user]);

  const loadMessages = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("held_messages")
      .select("id, sender_id, receiver_id, original_content, hold_reason, confidence_score, status, created_at, sender:sender_id(display_name, avatar_url), receiver:receiver_id(display_name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(100);

    if (data) {
      setMessages(data.map((m) => ({
        id: m.id,
        sender_id: m.sender_id,
        receiver_id: m.receiver_id,
        original_content: m.original_content,
        hold_reason: m.hold_reason,
        confidence_score: m.confidence_score,
        status: m.status as HeldMessage["status"],
        created_at: m.created_at,
        sender: m.sender as { display_name: string | null; avatar_url: string | null } | undefined,
        receiver: m.receiver as { display_name: string | null; avatar_url: string | null } | undefined,
      })));
    }
    setLoading(false);
  };

  const updateStatus = async (id: string, status: HeldMessage["status"]) => {
    const { error } = await supabase.from("held_messages").update({ status, reviewed_by: user?.id, reviewed_at: new Date().toISOString() }).eq("id", id);
    if (!error) await loadMessages();
  };

  const filtered = filter === "all" ? messages : messages.filter((m) => m.status === filter);

  const statusColors: Record<string, { bg: string; color: string }> = {
    held: { bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)" },
    released: { bg: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)" },
    blocked: { bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" },
    reviewed: { bg: "rgba(107,124,110,0.08)", color: "#6b7c6e" },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }

  return (
    <div>
      <div className="flex gap-1 mb-4">
        {(["all", "held", "released", "blocked"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap capitalize"
            style={filter === f ? { background: "var(--color-learn)", color: "#fff" } : { background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
          >
            {f}
            {f !== "all" && <span className="ml-1.5 text-[9px]">({messages.filter((m) => m.status === f).length})</span>}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <i className="ri-mail-check-line text-3xl mb-3" style={{ color: "#d0cbc0" }} />
          <p className="text-sm font-medium" style={{ color: "#6b7c6e" }}>No held messages</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((msg) => {
            const sc = statusColors[msg.status] ?? statusColors.held;
            return (
              <div key={msg.id} className="rounded-2xl border p-4" style={{ borderColor: "#e0dbd0", background: "#fff" }}>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: sc.bg }}>
                    <i className="ri-mail-line text-sm" style={{ color: sc.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: sc.bg, color: sc.color }}>
                        {msg.status}
                      </span>
                      {msg.confidence_score && (
                        <span className="text-[9px]" style={{ color: "#9aab9d" }}>
                          Confidence: {Math.round(msg.confidence_score * 100)}%
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold mt-1" style={{ color: "#1c2b1e" }}>
                      {msg.sender?.display_name ?? "Unknown"} → {msg.receiver?.display_name ?? "Unknown"}
                    </p>
                    <p className="text-[10px] mt-1 px-2 py-1.5 rounded-lg" style={{ background: "#f8f6f1", color: "#6b7c6e" }}>
                      {msg.original_content}
                    </p>
                    <p className="text-[10px] mt-1" style={{ color: "#9aab9d" }}>
                      Reason: {msg.hold_reason}
                    </p>
                  </div>
                </div>
                {msg.status === "held" && (
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => updateStatus(msg.id, "released")}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-learn)" }}
                    >
                      Release
                    </button>
                    <button
                      onClick={() => updateStatus(msg.id, "blocked")}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-danger)" }}
                    >
                      Block
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}