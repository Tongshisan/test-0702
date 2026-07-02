import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import BulkActionsBar from "./ModBulkActions";

interface FlaggedItem {
  id: string;
  target_id: string;
  target_type: string;
  reason: string;
  created_at: string;
  reporter_user_id: string;
  content_preview?: string;
  content_user?: string;
}

type FlagGroup = "all" | "spam" | "hate_speech" | "misinformation" | "other";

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

const FLAG_GROUPS: { id: FlagGroup; label: string; icon: string; color: string; keywords: string[] }[] = [
  { id: "spam",          label: "Spam",           icon: "ri-spam-line",          color: "var(--color-warning)", keywords: ["spam", "advertising", "promotional", "self_promotion"] },
  { id: "hate_speech",   label: "Hate Speech",    icon: "ri-emotion-unhappy-line",color: "var(--color-danger)", keywords: ["hate", "harassment", "abuse", "offensive", "discriminat"] },
  { id: "misinformation",label: "Misinformation", icon: "ri-error-warning-line",  color: "var(--color-warning)", keywords: ["misinformation", "false", "incorrect", "misleading", "wrong"] },
  { id: "other",         label: "Other",          icon: "ri-flag-line",           color: "#a0b0a4", keywords: [] },
];

function classifyFlag(reason: string): FlagGroup {
  const r = reason.toLowerCase();
  for (const g of FLAG_GROUPS) {
    if (g.id === "other") continue;
    if (g.keywords.some((k) => r.includes(k))) return g.id;
  }
  return "other";
}

export default function ModFlagsTab() {
  const { user } = useAuth();
  const [items, setItems] = useState<FlaggedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<FlagGroup>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [escalatingId, setEscalatingId] = useState<string | null>(null);
  const [escalationReason, setEscalationReason] = useState("");

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data: flags } = await supabase
      .from("community_flags")
      .select("*")
      .not("reason", "ilike", "[resolved:%]")
      .order("created_at", { ascending: false })
      .limit(100);

    if (!flags) { setItems([]); setLoading(false); return; }

    const typedFlags = flags as FlaggedItem[];
    const questionIds = typedFlags.filter((f) => f.target_type === "question").map((f) => f.target_id);
    const answerIds = typedFlags.filter((f) => f.target_type === "answer").map((f) => f.target_id);

    const [qRes, aRes] = await Promise.all([
      questionIds.length > 0
        ? supabase.from("community_questions").select("id, body, display_name").in("id", questionIds)
        : Promise.resolve({ data: [] }),
      answerIds.length > 0
        ? supabase.from("community_answers").select("id, body, display_name").in("id", answerIds)
        : Promise.resolve({ data: [] }),
    ]);

    const contentMap: Record<string, { body: string; display_name: string }> = {};
    [...(qRes.data ?? []), ...(aRes.data ?? [])].forEach((row) => {
      const r = row as { id: string; body: string; display_name: string };
      contentMap[r.id] = r;
    });

    const enriched: FlaggedItem[] = typedFlags.map((f) => ({
      ...f,
      content_preview: contentMap[f.target_id]?.body?.slice(0, 150) ?? "(deleted)",
      content_user: contentMap[f.target_id]?.display_name ?? "Unknown",
    }));
    setItems(enriched);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const resolve = async (flag: FlaggedItem, action: "dismiss" | "remove") => {
    if (action === "remove") {
      const table = flag.target_type === "question" ? "community_questions" : "community_answers";
      await supabase.from(table).update({ status: "removed" }).eq("id", flag.target_id);
    }
    await supabase.from("community_flags").update({ reason: `[resolved:${action}] ${flag.reason}` }).eq("id", flag.id);
    if (user) {
      await supabase.from("community_audit_log").insert({
        actor_user_id: user.id,
        action_type: action === "remove" ? "content_removed" : "flag_dismissed",
        target_id: flag.target_id, target_type: flag.target_type,
        note: `Flag ${action === "remove" ? "resolved — content removed" : "dismissed"}: ${flag.reason}`,
        is_public: false,
      });
    }
    setItems((prev) => prev.filter((f) => f.id !== flag.id));
    setSuccessMsg(action === "remove" ? "Content removed and flag resolved." : "Flag dismissed.");
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const escalate = async (flag: FlaggedItem) => {
    if (!user || !escalationReason.trim()) return;
    await supabase.from("mod_escalations").insert({
      created_by: user.id,
      item_type: flag.target_type,
      item_id: flag.target_id,
      reason: escalationReason.trim(),
      status: "open",
    });
    setEscalatingId(null);
    setEscalationReason("");
    setSuccessMsg("Flag escalated to admin queue.");
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(filtered.map((f) => f.id)));
  const clearSelection = () => setSelected(new Set());

  const bulkDismiss = async () => {
    if (!user || selected.size === 0) return;
    setBulkLoading(true);
    const toProcess = items.filter((f) => selected.has(f.id));
    for (const flag of toProcess) {
      await supabase.from("community_flags").update({ reason: `[resolved:dismiss] ${flag.reason}` }).eq("id", flag.id);
    }
    await supabase.from("community_audit_log").insert({
      actor_user_id: user.id, action_type: "bulk_flag_dismissed",
      target_type: "community_flag",
      note: `Bulk dismissed ${toProcess.length} flags`, is_public: false,
    });
    setItems((prev) => prev.filter((f) => !selected.has(f.id)));
    clearSelection();
    setSuccessMsg(`${toProcess.length} flags dismissed`);
    setTimeout(() => setSuccessMsg(null), 3500);
    setBulkLoading(false);
  };

  const bulkRemove = async () => {
    if (!user || selected.size === 0) return;
    setBulkLoading(true);
    const toProcess = items.filter((f) => selected.has(f.id));
    for (const flag of toProcess) {
      const table = flag.target_type === "question" ? "community_questions" : "community_answers";
      await supabase.from(table).update({ status: "removed" }).eq("id", flag.target_id);
      await supabase.from("community_flags").update({ reason: `[resolved:remove] ${flag.reason}` }).eq("id", flag.id);
    }
    await supabase.from("community_audit_log").insert({
      actor_user_id: user.id, action_type: "bulk_content_removed",
      target_type: "community_flag",
      note: `Bulk removed ${toProcess.length} flagged items`, is_public: false,
    });
    setItems((prev) => prev.filter((f) => !selected.has(f.id)));
    clearSelection();
    setSuccessMsg(`${toProcess.length} items removed`);
    setTimeout(() => setSuccessMsg(null), 3500);
    setBulkLoading(false);
  };

  // Filter
  const filtered = items.filter((f) => {
    const matchesSearch = !search.trim() || (
      (f.content_preview ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (f.content_user ?? "").toLowerCase().includes(search.toLowerCase()) ||
      f.reason.toLowerCase().includes(search.toLowerCase())
    );
    const matchesGroup = groupFilter === "all" || classifyFlag(f.reason) === groupFilter;
    return matchesSearch && matchesGroup;
  });

  // Group the filtered items by flag type for display
  const grouped: { group: typeof FLAG_GROUPS[0]; items: FlaggedItem[] }[] = FLAG_GROUPS
    .map((g) => ({ group: g, items: filtered.filter((f) => classifyFlag(f.reason) === g.id) }))
    .filter((g) => g.items.length > 0);

  const displayItems = groupFilter === "all" ? grouped : [{ group: FLAG_GROUPS.find((g) => g.id === groupFilter)!, items: filtered }];

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: border, borderTopColor: textFaint }} />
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
            placeholder="Search by content, user, or flag reason..."
            className="w-full pl-8 pr-8 py-2 rounded-xl text-sm focus:outline-none"
            style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>
      </div>

      {/* Group filter pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setGroupFilter("all")}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
          style={groupFilter === "all"
            ? { background: "#f2ede6", border: `1px solid ${border}`, color: text }
            : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}>
          All types
          <span className="text-[9px] font-black px-1 rounded" style={{ background: "color-mix(in srgb, #0000.06)", color: textMuted }}>{items.length}</span>
        </button>
        {FLAG_GROUPS.map((g) => {
          const count = items.filter((f) => classifyFlag(f.reason) === g.id).length;
          if (count === 0) return null;
          const isActive = groupFilter === g.id;
          return (
            <button key={g.id} onClick={() => setGroupFilter(g.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={isActive
                ? { background: `${g.color}12`, border: `1px solid ${g.color}30`, color: g.color }
                : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}>
              <i className={`${g.icon} text-[10px]`} />
              {g.label}
              <span className="text-[9px] font-black px-1 rounded" style={{ background: "color-mix(in srgb, #0000.06)", color: textMuted }}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Result count + select all */}
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: textFaint }}>
          {filtered.length} flag{filtered.length !== 1 ? "s" : ""}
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
        accent="var(--color-warning)"
        border={border}
        text={text}
        textMuted={textMuted}
        actions={[
          {
            label: `Dismiss ${selected.size}`,
            icon: "ri-check-line",
            color: textMuted,
            bg: cardBg,
            border: border,
            onClick: bulkDismiss,
            loading: bulkLoading,
          },
          {
            label: `Remove ${selected.size} items`,
            icon: "ri-delete-bin-line",
            color: "#dc2626",
            bg: "rgba(239,68,68,0.1)",
            border: "rgba(239,68,68,0.25)",
            onClick: bulkRemove,
            loading: bulkLoading,
          },
        ]}
      />

      {successMsg && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
          <i className="ri-checkbox-circle-line text-[var(--color-success)] text-sm" />
          <p className="text-xs text-[var(--color-success)]">{successMsg}</p>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-flag-line text-[var(--color-success)] text-2xl" />
          </div>
          <p className="text-sm font-semibold" style={{ color: textMuted }}>{search ? "No flags match your search" : "No flagged content"}</p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>{search ? "Try a different search term" : "All flags have been resolved"}</p>
          {search && <button onClick={() => setSearch("")} className="mt-2 text-xs font-semibold cursor-pointer" style={{ color: "#16a34a" }}>Clear search</button>}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {displayItems.map(({ group, items: groupItems }) => (
            <div key={group.id}>
              {groupFilter === "all" && (
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${group.color}12` }}>
                    <i className={`${group.icon} text-[10px]`} style={{ color: group.color }} />
                  </div>
                  <p className="text-xs font-bold" style={{ color: group.color }}>{group.label}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${group.color}12`, color: group.color }}>{groupItems.length}</span>
                  <div className="flex-1 h-px" style={{ background: border }} />
                </div>
              )}
              <div className="flex flex-col gap-2">
                {groupItems.map((flag) => (
                  <div key={flag.id} className="flex items-start gap-2">
                    <button
                      onClick={() => toggleSelect(flag.id)}
                      className="mt-3 w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 cursor-pointer transition-all"
                      style={selected.has(flag.id)
                        ? { background: "rgba(249,115,22,0.15)", border: "1.5px solid rgba(249,115,22,0.5)" }
                        : { background: "transparent", border: `1.5px solid ${border}` }}
                    >
                      {selected.has(flag.id) && <i className="ri-check-line text-[10px] text-[var(--color-warning)]" />}
                    </button>
                    <div className="flex-1 min-w-0 rounded-xl p-4 flex flex-col gap-3" style={{ background: "rgba(245,158,11,0.04)", border: "1px solid rgba(245,158,11,0.15)" }}>
                      <div className="flex items-start gap-3">
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(245,158,11,0.12)" }}>
                          <i className="ri-flag-line text-[var(--color-warning)] text-sm" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase whitespace-nowrap" style={{ background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.2)", color: "#92400e" }}>{flag.target_type}</span>
                            <span className="text-[9px] capitalize" style={{ color: textMuted }}>{flag.reason.replace(/_/g, " ")}</span>
                            <span className="text-[9px] ml-auto whitespace-nowrap" style={{ color: textFaint }}>{timeAgo(flag.created_at)}</span>
                          </div>
                          <p className="text-xs leading-relaxed line-clamp-2" style={{ color: textMuted }}>
                            <span className="font-semibold" style={{ color: text }}>{flag.content_user}: </span>
                            {flag.content_preview}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-2" style={{ borderTop: `1px solid ${border}` }}>
                        <button onClick={() => resolve(flag, "dismiss")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap transition-colors" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                          <i className="ri-check-line text-xs" />Dismiss
                        </button>
                        <button onClick={() => resolve(flag, "remove")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ml-auto transition-colors" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.16)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.1)"; }}>
                          <i className="ri-delete-bin-line text-xs" />Remove Content
                        </button>
                        {/* Escalate button */}
                        {escalatingId === flag.id ? (
                          <div className="flex flex-col gap-1.5 flex-1">
                            <textarea
                              value={escalationReason}
                              onChange={(e) => setEscalationReason(e.target.value.slice(0, 200))}
                              placeholder="Why are you escalating this to admin?"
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
                                onClick={() => escalate(flag)}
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
                            onClick={() => setEscalatingId(flag.id)}
                            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                            style={{ color: textFaint }}
                            title="Escalate to admin"
                          >
                            <i className="ri-arrow-up-circle-line text-[10px]" />Escalate
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}