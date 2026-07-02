import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

type TicketStatus = "open" | "in_progress" | "resolved" | "escalated";
type FilterStatus = "all" | TicketStatus;

interface Ticket {
  id: string;
  user_id: string;
  system_name: string;
  category: string;
  category_icon: string;
  category_color: string;
  description: string;
  status: TicketStatus;
  triage_results: { type: string; title: string; link?: string }[];
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  resolution: string | null;
  assigned_to: string | null;
  assigned_to_name: string | null;
  userDisplayName?: string;
  userEmail?: string;
}

const STATUS_CFG: Record<TicketStatus, { label: string; icon: string; color: string; bg: string }> = {
  open:        { label: "Open",        icon: "ri-time-line",             color: "var(--color-warning)", bg: "#f9731612" },
  in_progress: { label: "In Progress", icon: "ri-loader-3-line",         color: "#e8a020", bg: "#e8a02012" },
  resolved:    { label: "Resolved",    icon: "ri-checkbox-circle-line",  color: "var(--color-success)", bg: "#22c55e12" },
  escalated:   { label: "Escalated",   icon: "ri-arrow-up-circle-line",  color: "var(--color-danger)", bg: "#ef444412" },
};

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

function SlaBadge({ createdAt }: { createdAt: string }) {
  const hrs = Math.floor((Date.now() - new Date(createdAt).getTime()) / 3600000);
  if (hrs < 4) return <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">&lt; 4h</span>;
  if (hrs < 24) return <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">{hrs}h</span>;
  return <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] text-[var(--color-danger)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">{Math.floor(hrs / 24)}d old</span>;
}

function TicketDetailPanel({ ticket, onClose, onStatusChange, onAssign, onUnassign, accent, border, text, textMuted, textFaint, cardBg }: {
  ticket: Ticket;
  onClose: () => void;
  onStatusChange: (id: string, status: TicketStatus, note?: string) => void;
  onAssign: (id: string) => void;
  onUnassign: (id: string) => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string;
}) {
  const [resolution, setResolution] = useState(ticket.resolution ?? "");
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [replySent, setReplySent] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [similarTickets, setSimilarTickets] = useState<Ticket[]>([]);
  const statusCfg = STATUS_CFG[ticket.status];

  useEffect(() => {
    // Load similar resolved tickets
    const loadSimilar = async () => {
      const { data } = await supabase
        .from("support_tickets")
        .select("id, category, description, resolution, created_at, system_name")
        .eq("status", "resolved")
        .eq("category", ticket.category)
        .neq("id", ticket.id)
        .not("resolution", "is", null)
        .order("resolved_at", { ascending: false })
        .limit(3);
      if (data) setSimilarTickets(data as Ticket[]);
    };
    loadSimilar();
  }, [ticket.id, ticket.category]);

  const handleSendReply = async () => {
    if (!replyText.trim()) return;
    setSendingReply(true);
    try {
      // Send as a direct message to the user
      await supabase.from("chat_messages").insert({
        sender_id: ticket.assigned_to ?? null,
        recipient_id: ticket.user_id,
        content: replyText.trim(),
        channel: "direct",
        created_at: new Date().toISOString(),
      });
      setReplySent(true);
      setReplyText("");
      setTimeout(() => setReplySent(false), 2000);
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto"
        style={{ background: cardBg, border: `1px solid ${border}` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 sticky top-0 z-10 rounded-t-2xl" style={{ background: cardBg, borderBottom: `1px solid ${border}` }}>
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${ticket.category_color ?? accent}15` }}>
            <i className={`${ticket.category_icon ?? "ri-ticket-line"} text-base`} style={{ color: ticket.category_color ?? accent }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold truncate" style={{ color: text }}>{ticket.category}</p>
            <p className="text-[10px] truncate" style={{ color: textFaint }}>
              {ticket.userDisplayName ?? "User"} · {ticket.system_name}
            </p>
          </div>
          <span
            className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap"
            style={{ color: statusCfg.color, background: statusCfg.bg, borderColor: `${statusCfg.color}30` }}
          >
            <i className={`${statusCfg.icon} text-[9px]`} />
            {statusCfg.label}
          </span>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors flex-shrink-0 ml-1" style={{ color: textMuted }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {/* Issue */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Issue Description</p>
            <p className="text-sm leading-relaxed rounded-xl p-3" style={{ color: textMuted, background: `${textFaint}10`, border: `1px solid ${border}` }}>
              {ticket.description}
            </p>
          </div>

          {/* User info */}
          <div className="rounded-xl p-3" style={{ background: `${accent}06`, border: `1px solid ${accent}20` }}>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>User</p>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${accent}20` }}>
                <i className="ri-user-line text-xs" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-xs font-semibold" style={{ color: text }}>{ticket.userDisplayName ?? "Unknown user"}</p>
                {ticket.userEmail && <p className="text-[10px]" style={{ color: textFaint }}>{ticket.userEmail}</p>}
              </div>
            </div>
          </div>

          {/* Triage resources */}
          {ticket.triage_results && ticket.triage_results.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Resources Already Suggested to User</p>
              <div className="flex flex-col gap-1.5">
                {ticket.triage_results.map((r, i) => (
                  <div key={i} className="flex items-center gap-2 p-2.5 rounded-lg" style={{ background: `${textFaint}08`, border: `1px solid ${border}` }}>
                    <i className="ri-link-m text-xs flex-shrink-0" style={{ color: textFaint }} />
                    <p className="text-xs flex-1 truncate" style={{ color: textMuted }}>{r.title}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Similar resolved tickets */}
          {similarTickets.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Similar Resolved Tickets</p>
              <div className="flex flex-col gap-1.5">
                {similarTickets.map((t) => (
                  <div key={t.id} className="rounded-xl p-3" style={{ background: "#22c55e06", border: "1px solid #22c55e20" }}>
                    <p className="text-xs font-semibold mb-0.5" style={{ color: text }}>{t.system_name}</p>
                    <p className="text-[10px] line-clamp-2 mb-1" style={{ color: textMuted }}>{t.description}</p>
                    {t.resolution && (
                      <p className="text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>
                        <i className="ri-checkbox-circle-line mr-1" />
                        {t.resolution.slice(0, 100)}{t.resolution.length > 100 ? "..." : ""}
                      </p>
                    )}
                    {t.resolution && (
                      <button
                        onClick={() => setReplyText(t.resolution ?? "")}
                        className="mt-1.5 text-[10px] font-bold cursor-pointer hover:opacity-70 transition-opacity"
                        style={{ color: textFaint }}
                      >
                        Use this resolution →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* In-hub reply composer */}
          {ticket.status !== "resolved" && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Reply to User</p>
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type a reply — this will be sent as a direct message to the user..."
                rows={3}
                maxLength={500}
                className="w-full rounded-xl px-3 py-2.5 text-sm placeholder-stone-300 focus:outline-none resize-none"
                style={{ border: `1px solid ${border}`, color: text, background: `${textFaint}08` }}
              />
              <div className="flex items-center justify-between mt-1.5">
                <p className="text-[10px]" style={{ color: textFaint }}>{replyText.length}/500</p>
                <button
                  onClick={handleSendReply}
                  disabled={!replyText.trim() || sendingReply || replySent}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
                  style={{ background: replySent ? "var(--color-success)" : `${accent}15`, border: `1px solid ${replySent ? "var(--color-success)" : accent}`, color: replySent ? "var(--color-success)" : accent }}
                >
                  {replySent ? <><i className="ri-check-line" />Sent!</> : sendingReply ? <><i className="ri-loader-3-line animate-spin" />Sending...</> : <><i className="ri-send-plane-line" />Send reply</>}
                </button>
              </div>
            </div>
          )}

          {/* Resolution note */}
          {ticket.status !== "resolved" && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Resolution Note (internal)</p>
              <textarea
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                placeholder="What fixed this? Internal note for the team..."
                rows={2}
                maxLength={500}
                className="w-full rounded-xl px-3 py-2.5 text-sm placeholder-stone-300 focus:outline-none resize-none"
                style={{ border: `1px solid ${border}`, color: text, background: `${textFaint}08` }}
              />
            </div>
          )}

          {ticket.resolution && ticket.status === "resolved" && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>What Fixed It</p>
              <p className="text-sm leading-relaxed rounded-xl p-3" style={{ color: textMuted, background: "#22c55e08", border: "1px solid #22c55e25" }}>
                {ticket.resolution}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-2" style={{ borderTop: `1px solid ${border}` }}>
            {ticket.status === "escalated" && (
              <button
                onClick={() => { onStatusChange(ticket.id, "in_progress", resolution || undefined); onClose(); }}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
                style={{ background: accent }}
              >
                <i className="ri-loader-3-line" />Claim — Mark In Progress
              </button>
            )}
            {/* Assignment controls */}
            <div className="flex gap-2">
              {!ticket.assigned_to ? (
                <button
                  onClick={() => { onAssign(ticket.id); }}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
                >
                  <i className="ri-user-add-line" />Assign to Me
                </button>
              ) : (
                <div className="flex-1 flex items-center justify-between px-3 py-2 rounded-xl" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
                  <span className="text-xs" style={{ color: textMuted }}>Assigned to <strong style={{ color: accent }}>{ticket.assigned_to_name}</strong></span>
                  <button
                    onClick={() => { onUnassign(ticket.id); }}
                    className="text-[10px] font-semibold cursor-pointer"
                    style={{ color: textFaint }}
                  >
                    Unassign
                  </button>
                </div>
              )}
            </div>
            {(ticket.status === "escalated" || ticket.status === "in_progress" || ticket.status === "open") && (
              <button
                onClick={() => { onStatusChange(ticket.id, "resolved", resolution || undefined); onClose(); }}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white bg-[var(--color-success)] cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
              >
                <i className="ri-checkbox-circle-line" />Mark Resolved
              </button>
            )}
            <div className="flex gap-2">
              {!confirmDelete ? (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors"
                  style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
                >
                  <i className="ri-delete-bin-line text-sm" />Close Ticket
                </button>
              ) : (
                <>
                  <button
                    onClick={async () => { await supabase.from("support_tickets").delete().eq("id", ticket.id); onClose(); }}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white bg-[var(--color-danger)] cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
                  >Confirm Close</button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 flex items-center justify-center py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors"
                    style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
                  >Cancel</button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SupportQueueTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: {
  accent: string; border: string; text: string; textMuted: string; textFaint: string;
  cardBg: string; sidebarBg: string;
}) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("escalated");
  const { user, profile } = useAuth();
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [search, setSearch] = useState("");

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const query = supabase
        .from("support_tickets")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(100);

      const { data } = filterStatus === "all"
        ? await query.in("status", ["open", "in_progress", "escalated"])
        : await query.eq("status", filterStatus);

      if (!data || data.length === 0) {
        setTickets([]);
        setLoading(false);
        return;
      }

      // Enrich with user profile
      const userIds = [...new Set(data.map((t) => t.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, email")
        .in("id", userIds);

      const profileMap = new Map<string, { display_name: string | null; email: string | null }>();
      (profiles ?? []).forEach((p) => profileMap.set(p.id, p));

      setTickets(data.map((t) => ({
        ...t,
        userDisplayName: profileMap.get(t.user_id)?.display_name ?? undefined,
        userEmail: profileMap.get(t.user_id)?.email ?? undefined,
        status: t.status as TicketStatus,
        triage_results: (t.triage_results ?? []) as Ticket["triage_results"],
        assigned_to: t.assigned_to ?? null,
        assigned_to_name: t.assigned_to_name ?? null,
      })));
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  const handleStatusChange = async (id: string, status: TicketStatus, note?: string) => {
    await supabase.from("support_tickets").update({
      status,
      resolution: note ?? null,
      resolved_at: status === "resolved" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    await fetchTickets();
  };

  const handleAssign = async (id: string) => {
    if (!user || !profile?.display_name) return;
    await assignTicket(id, user.id, profile.display_name);
  };

  const assignTicket = async (id: string, userId: string, userName: string) => {
    await supabase.from("support_tickets").update({
      assigned_to: userId,
      assigned_to_name: userName,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    await fetchTickets();
  };

  const unassignTicket = async (id: string) => {
    await supabase.from("support_tickets").update({
      assigned_to: null,
      assigned_to_name: null,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    await fetchTickets();
  };

  const counts = {
    escalated: tickets.filter((t) => t.status === "escalated").length,
    all: tickets.length,
    open: tickets.filter((t) => t.status === "open").length,
    in_progress: tickets.filter((t) => t.status === "in_progress").length,
    resolved: 0,
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Banner */}
      <div className="rounded-xl p-4" style={{ background: "#ef444406", border: "1px solid #ef444425" }}>
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#ef444415" }}>
            <i className="ri-customer-service-2-line text-sm text-[var(--color-danger)]" />
          </div>
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: text }}>Support Queue</p>
            <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
              Escalated tickets are support requests your users couldn&apos;t resolve on their own.
              These came through the &quot;Get Help&quot; flow on a system — the user tried the triage steps
              and still needs a human. Claim and respond quickly.
            </p>
          </div>
        </div>
      </div>

      {/* Search + Status filter row */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by user name or issue description..."
            className="w-full pl-8 pr-8 py-2 rounded-xl text-sm focus:outline-none"
            style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {([["escalated", "Escalated", "var(--color-danger)"], ["all", "All active", textMuted], ["open", "Open", "var(--color-warning)"], ["in_progress", "In Progress", "#e8a020"]] as const).map(([f, label, color]) => {
            const isActive = filterStatus === f;
            const count = counts[f as keyof typeof counts] ?? 0;
            return (
              <button
                key={f}
                onClick={() => setFilterStatus(f as FilterStatus)}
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
          <button
            onClick={fetchTickets}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
            disabled={loading}
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Ticket list */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: `${accent}06`, border: `1px solid ${border}` }} />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl text-center" style={{ border: `1px solid ${border}`, background: `${accent}04` }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-checkbox-circle-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="text-base font-bold mb-1" style={{ color: text }}>No tickets in this queue</p>
          <p className="text-sm" style={{ color: textMuted }}>
            {filterStatus === "escalated" ? "No escalated tickets — users are self-resolving." : "No open support tickets."}
          </p>
        </div>
      ) : (() => {
          const visibleTickets = tickets.filter((t) => {
            if (!search.trim()) return true;
            const s = search.toLowerCase();
            return (
              t.description.toLowerCase().includes(s) ||
              (t.userDisplayName ?? "").toLowerCase().includes(s) ||
              t.category.toLowerCase().includes(s)
            );
          });
          return (
            <>
              <p className="text-xs" style={{ color: textFaint }}>
                {visibleTickets.length} ticket{visibleTickets.length !== 1 ? "s" : ""}
                {search && ` matching "${search}"`}
              </p>
              <div className="flex flex-col gap-3">
                {visibleTickets.map((ticket) => {
                  const statusCfg = STATUS_CFG[ticket.status];
                  const age = daysSince(ticket.created_at);
                  const isUrgent = ticket.status === "escalated" && age >= 1;
                  return (
                    <button
                      key={ticket.id}
                      onClick={() => setSelectedTicket(ticket)}
                      className="w-full flex items-start gap-3 p-4 rounded-xl text-left transition-all cursor-pointer"
                      style={{
                        border: `1px solid ${isUrgent ? "#ef444430" : border}`,
                        background: isUrgent ? "#ef444405" : cardBg,
                      }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = isUrgent ? "#ef444430" : border; }}
                    >
                      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: `${ticket.category_color ?? accent}12` }}>
                        <i className={`${ticket.category_icon ?? "ri-ticket-line"} text-sm`} style={{ color: ticket.category_color ?? accent }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold leading-tight" style={{ color: text }}>{ticket.category}</p>
                            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold whitespace-nowrap" style={{ color: statusCfg.color, background: statusCfg.bg }}>
                              <i className={`${statusCfg.icon} text-[8px]`} />{statusCfg.label}
                            </span>
                          </div>
                          <SlaBadge createdAt={ticket.created_at} />
                        </div>
                        <p className="text-xs leading-relaxed line-clamp-2 mb-1.5" style={{ color: textMuted }}>{ticket.description}</p>
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="text-[10px]" style={{ color: textFaint }}>{ticket.userDisplayName ?? "Unknown user"}</span>
                          <span className="text-[10px]" style={{ color: textFaint }}>·</span>
                          <span className="text-[10px]" style={{ color: textFaint }}>{ticket.system_name}</span>
                          {ticket.assigned_to && (
                            <><span className="text-[10px]" style={{ color: textFaint }}>·</span><span className="text-[10px] font-semibold" style={{ color: accent }}>Assigned to {ticket.assigned_to_name}</span></>
                          )}
                          {ticket.triage_results?.length > 0 && (
                            <><span className="text-[10px]" style={{ color: textFaint }}>·</span><span className="text-[10px]" style={{ color: textFaint }}>{ticket.triage_results.length} resources tried</span></>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          );
        })()
      }

      {selectedTicket && (
        <TicketDetailPanel
          ticket={selectedTicket}
          onClose={() => { setSelectedTicket(null); fetchTickets(); }}
          onStatusChange={handleStatusChange}
          onAssign={handleAssign}
          onUnassign={unassignTicket}
          accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg}
        />
      )}
    </div>
  );
}
