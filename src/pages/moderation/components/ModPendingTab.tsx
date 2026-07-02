import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { awardPoints } from "@/lib/communityPoints";
import BulkActionsBar from "./ModBulkActions";

interface PendingQuestion {
  id: string;
  display_name: string | null;
  user_id: string | null;
  title: string;
  body: string;
  tags: string[];
  created_at: string;
  flag_count: number;
}

type SortMode = "oldest" | "newest" | "most_flagged";

function timeAgo(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const sidebarBg = "#f2ede6";

export default function ModPendingTab() {
  const { user } = useAuth();
  const [items, setItems] = useState<PendingQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("oldest");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("community_questions")
      .select("id, display_name, user_id, title, body, tags, created_at, flag_count")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(100);
    setItems((data as PendingQuestion[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const approve = async (q: PendingQuestion) => {
    await supabase.from("community_questions").update({ status: "approved" }).eq("id", q.id);
    if (q.user_id) {
      await supabase.from("community_notifications").insert({
        user_id: q.user_id, type: "approved",
        title: "Your post has been approved! +5 rep",
        body: `"${q.title}" is now live in the community.`,
        link_question_id: q.id,
      });
      awardPoints(q.user_id, "QUESTION_APPROVED", q.id, "question", `Question approved: "${q.title}"`);
    }
    if (user) {
      await supabase.from("community_audit_log").insert({
        actor_user_id: user.id, action_type: "question_approved",
        target_id: q.id, target_type: "community_question",
        note: `Approved: "${q.title}"`, is_public: false,
      });
    }
    setItems((prev) => prev.filter((p) => p.id !== q.id));
  };

  const reject = async (q: PendingQuestion, reason: string) => {
    await supabase.from("community_questions").update({ status: "removed", moderation_note: reason }).eq("id", q.id);
    if (q.user_id) {
      await supabase.from("community_notifications").insert({
        user_id: q.user_id, type: "mod_message",
        title: "Your post was not approved",
        body: reason || "Your post did not meet community guidelines.",
        link_question_id: q.id,
      });
    }
    if (user) {
      await supabase.from("community_audit_log").insert({
        actor_user_id: user.id, action_type: "question_rejected",
        target_id: q.id, target_type: "community_question",
        note: `Rejected: "${q.title}" — ${reason}`, is_public: false,
      });
    }
    setItems((prev) => prev.filter((p) => p.id !== q.id));
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(filtered.map((q) => q.id)));
  const clearSelection = () => setSelected(new Set());

  const bulkApprove = async () => {
    if (!user || selected.size === 0) return;
    setBulkLoading(true);
    const toApprove = items.filter((q) => selected.has(q.id));
    for (const q of toApprove) {
      await supabase.from("community_questions").update({ status: "approved" }).eq("id", q.id);
      if (q.user_id) {
        await supabase.from("community_notifications").insert({
          user_id: q.user_id, type: "approved",
          title: "Your post has been approved! +5 rep",
          body: `"${q.title}" is now live in the community.`,
          link_question_id: q.id,
        });
        awardPoints(q.user_id, "QUESTION_APPROVED", q.id, "question", `Question approved: "${q.title}"`);
      }
    }
    await supabase.from("community_audit_log").insert({
      actor_user_id: user.id, action_type: "bulk_question_approved",
      target_type: "community_question",
      note: `Bulk approved ${toApprove.length} posts`, is_public: false,
    });
    setItems((prev) => prev.filter((q) => !selected.has(q.id)));
    clearSelection();
    setBulkLoading(false);
  };

  const bulkReject = async () => {
    if (!user || selected.size === 0) return;
    setBulkLoading(true);
    const toReject = items.filter((q) => selected.has(q.id));
    for (const q of toReject) {
      await supabase.from("community_questions").update({ status: "removed", moderation_note: "Does not meet community guidelines." }).eq("id", q.id);
      if (q.user_id) {
        await supabase.from("community_notifications").insert({
          user_id: q.user_id, type: "mod_message",
          title: "Your post was not approved",
          body: "Your post did not meet community guidelines.",
          link_question_id: q.id,
        });
      }
    }
    await supabase.from("community_audit_log").insert({
      actor_user_id: user.id, action_type: "bulk_question_rejected",
      target_type: "community_question",
      note: `Bulk rejected ${toReject.length} posts`, is_public: false,
    });
    setItems((prev) => prev.filter((q) => !selected.has(q.id)));
    clearSelection();
    setBulkLoading(false);
  };

  // Filter + sort
  const filtered = items
    .filter((q) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return q.title.toLowerCase().includes(s) || (q.display_name ?? "").toLowerCase().includes(s) || q.body.toLowerCase().includes(s);
    })
    .sort((a, b) => {
      if (sort === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (sort === "most_flagged") return (b.flag_count ?? 0) - (a.flag_count ?? 0);
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${border}`, borderTopColor: textFaint }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, author, or content..."
            className="w-full pl-8 pr-8 py-2 rounded-xl text-sm focus:outline-none"
            style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortMode)}
          className="rounded-xl px-3 py-2 text-sm focus:outline-none cursor-pointer"
          style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
        >
          <option value="oldest">Oldest first</option>
          <option value="newest">Newest first</option>
          <option value="most_flagged">Most flagged first</option>
        </select>
      </div>

      {/* Result count + select all */}
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: textFaint }}>
          {filtered.length} post{filtered.length !== 1 ? "s" : ""} pending
          {search && ` matching "${search}"`}
        </p>
        {filtered.length > 1 && (
          <button
            onClick={selected.size === filtered.length ? clearSelection : selectAll}
            className="text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{ color: textMuted }}
          >
            {selected.size === filtered.length ? "Deselect all" : "Select all"}
          </button>
        )}
      </div>

      {/* Bulk actions bar */}
      <BulkActionsBar
        selectedCount={selected.size}
        onSelectAll={selectAll}
        onClearSelection={clearSelection}
        accent="#16a34a"
        border={border}
        text={text}
        textMuted={textMuted}
        actions={[
          {
            label: `Approve ${selected.size}`,
            icon: "ri-checkbox-circle-line",
            color: "#16a34a",
            bg: "rgba(34,197,94,0.1)",
            border: "rgba(34,197,94,0.25)",
            onClick: bulkApprove,
            loading: bulkLoading,
          },
          {
            label: `Reject ${selected.size}`,
            icon: "ri-close-circle-line",
            color: "#dc2626",
            bg: "rgba(239,68,68,0.1)",
            border: "rgba(239,68,68,0.25)",
            onClick: bulkReject,
            loading: bulkLoading,
          },
        ]}
      />

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-checkbox-circle-line text-[var(--color-success)] text-2xl" />
          </div>
          <p className="text-sm font-semibold" style={{ color: textMuted }}>{search ? "No posts match your search" : "All clear"}</p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>{search ? "Try a different search term" : "No posts pending approval"}</p>
          {search && <button onClick={() => setSearch("")} className="mt-2 text-xs font-semibold cursor-pointer" style={{ color: "#16a34a" }}>Clear search</button>}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((q) => (
            <div key={q.id} className="flex items-start gap-2">
              <button
                onClick={() => toggleSelect(q.id)}
                className="mt-3 w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 cursor-pointer transition-all"
                style={selected.has(q.id)
                  ? { background: "rgba(34,197,94,0.15)", border: "1.5px solid rgba(34,197,94,0.5)" }
                  : { background: "transparent", border: `1.5px solid ${border}` }}
              >
                {selected.has(q.id) && <i className="ri-check-line text-[10px] text-[var(--color-success)]" />}
              </button>
              <div className="flex-1 min-w-0">
                <PendingCard q={q} onApprove={() => approve(q)} onReject={(r) => reject(q, r)} onEscalate={(id, reason) => {
                  supabase.from("mod_escalations").insert({
                    created_by: user!.id,
                    item_type: "community_question",
                    item_id: id,
                    reason: reason.trim(),
                    status: "open",
                  }).then(() => setItems((prev) => prev.filter((p) => p.id !== id)));
                }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PendingCard({ q, onApprove, onReject, onEscalate }: { q: PendingQuestion; onApprove: () => void; onReject: (r: string) => void; onEscalate?: (id: string, reason: string) => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("Does not meet community guidelines.");
  const [escalatingId, setEscalatingId] = useState<string | null>(null);
  const [escalationReason, setEscalationReason] = useState("");

  return (
    <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0" style={{ background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.2)", color: "#92400e" }}>
          {(q.display_name ?? "U").slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <span className="text-xs font-semibold" style={{ color: text }}>{q.display_name ?? "Anonymous"}</span>
            <span className="text-[9px]" style={{ color: textFaint }}>{timeAgo(q.created_at)}</span>
            {q.flag_count > 0 && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }}>
                {q.flag_count} flag{q.flag_count !== 1 ? "s" : ""}
              </span>
            )}
          </div>
          <p className="text-sm font-bold leading-snug mb-1" style={{ color: text }}>{q.title}</p>
          <p className="text-xs leading-relaxed line-clamp-3" style={{ color: textMuted }}>{q.body}</p>
          {q.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {q.tags.map((t) => (
                <span key={t} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: cardBg, border: `1px solid ${border}`, color: textFaint }}>{t}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      {rejecting ? (
        <div className="flex flex-col gap-2 pt-2" style={{ borderTop: `1px solid ${border}` }}>
          <div className="relative">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value.slice(0, 300))}
              rows={2}
              className="w-full rounded-lg px-3 py-2 text-xs focus:outline-none resize-none"
              style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
            />
            <span className={`absolute bottom-2 right-2 text-[9px] ${reason.length >= 270 ? "text-[var(--color-warning)]" : ""}`} style={{ color: reason.length >= 270 ? "#d97706" : textFaint }}>
              {reason.length}/300
            </span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setRejecting(false)} className="flex-1 py-2 rounded-lg text-xs cursor-pointer whitespace-nowrap transition-colors" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>Back</button>
            <button onClick={() => onReject(reason)} className="flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }}>Confirm Reject</button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 pt-2" style={{ borderTop: `1px solid ${border}` }}>
          <button onClick={() => setRejecting(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap transition-colors" style={{ border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.08)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
            <i className="ri-close-circle-line text-xs" />Reject
          </button>
          {/* Escalate button */}
          {escalatingId === q.id ? (
            <div className="flex flex-col gap-1.5 flex-1">
              <textarea
                value={escalationReason}
                onChange={(e) => setEscalationReason(e.target.value.slice(0, 200))}
                placeholder="Why escalate this post to admin?"
                rows={2}
                className="w-full rounded-lg px-2 py-1 text-xs resize-none focus:outline-none"
                style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
              />
              <div className="flex gap-1.5">
                <button
                  onClick={() => { setEscalatingId(null); setEscalationReason(""); }}
                  className="px-2 py-1 rounded text-[10px] font-semibold cursor-pointer"
                  style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => { onEscalate?.(q.id, escalationReason); setEscalatingId(null); setEscalationReason(""); }}
                  disabled={!escalationReason.trim()}
                  className="px-2 py-1 rounded text-[10px] font-bold cursor-pointer disabled:opacity-40"
                  style={{ background: "#ef444412", border: "1px solid #ef444425", color: "var(--color-danger)" }}
                >
                  Escalate
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setEscalatingId(q.id)}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap"
              style={{ color: textFaint }}
            >
              <i className="ri-arrow-up-circle-line text-[10px]" />Escalate
            </button>
          )}
          <button onClick={onApprove} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ml-auto transition-colors" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)", color: "#16a34a" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(34,197,94,0.16)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(34,197,94,0.1)"; }}>
            <i className="ri-checkbox-circle-line text-xs" />Approve
          </button>
        </div>
      )}
    </div>
  );
}
