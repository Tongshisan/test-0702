import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface UserWarning {
  id: string;
  target_user_id: string;
  reason: string;
  action_type: string;
  created_at: string;
  display_name?: string;
  warning_count?: number;
  is_suspended?: boolean;
}

function timeAgo(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

interface Props {
  onMessageUser?: (u: { id: string; display_name: string; warning_count: number; is_suspended: boolean }) => void;
}

const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const sidebarBg = "#f2ede6";

export default function ModWarningsTab({ onMessageUser }: Props) {
  const { user } = useAuth();
  const [warnings, setWarnings] = useState<UserWarning[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<{ id: string; display_name: string; warning_count: number; is_suspended: boolean }[]>([]);
  const [foundUser, setFoundUser] = useState<{ id: string; display_name: string; warning_count: number; is_suspended: boolean } | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [action, setAction] = useState<"warning" | "suspend" | "unsuspend">("warning");
  const [applying, setApplying] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState("");
  const [showSuspendedOnly, setShowSuspendedOnly] = useState(false);

  const fetchWarnings = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("community_warning_actions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (!data) { setWarnings([]); setLoading(false); return; }

    const typedWarnings = data as UserWarning[];
    const userIds = [...new Set(typedWarnings.map((w) => w.target_user_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, warning_count, is_suspended")
      .in("id", userIds);

    const profileMap: Record<string, { display_name: string; warning_count: number; is_suspended: boolean }> = {};
    (profiles ?? []).forEach((p) => {
      const pr = p as { id: string; display_name: string; warning_count: number; is_suspended: boolean };
      profileMap[pr.id] = pr;
    });

    const enriched: UserWarning[] = typedWarnings.map((w) => ({
      ...w,
      display_name: profileMap[w.target_user_id]?.display_name ?? "Unknown",
      warning_count: profileMap[w.target_user_id]?.warning_count ?? 0,
      is_suspended: profileMap[w.target_user_id]?.is_suspended ?? false,
    }));
    setWarnings(enriched);
    setLoading(false);
  }, []);

  useEffect(() => { fetchWarnings(); }, [fetchWarnings]);

  const searchUser = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setFoundUser(null);
    setSearchResults([]);
    setSearchError(null);
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, warning_count, is_suspended")
      .ilike("display_name", `%${searchQuery.trim()}%`)
      .limit(5);
    if (!data || data.length === 0) {
      setSearchError(`No user found matching "${searchQuery}". Try their exact display name.`);
    } else if (data.length === 1) {
      setFoundUser(data[0] as { id: string; display_name: string; warning_count: number; is_suspended: boolean });
    } else {
      setSearchResults(data as { id: string; display_name: string; warning_count: number; is_suspended: boolean }[]);
    }
    setSearching(false);
  };

  const applyAction = async () => {
    if (!foundUser || !reason.trim() || !user) return;
    setApplying(true);

    await supabase.from("community_warning_actions").insert({
      moderator_user_id: user.id,
      target_user_id: foundUser.id,
      reason,
      action_type: action,
    });

    if (action === "warning") {
      const newCount = (foundUser.warning_count ?? 0) + 1;
      await supabase.from("profiles").update({ warning_count: newCount }).eq("id", foundUser.id);
      if (newCount >= 3) await supabase.from("profiles").update({ is_suspended: true }).eq("id", foundUser.id);
      await supabase.from("community_notifications").insert({
        user_id: foundUser.id, type: "warning",
        title: `Community warning (${newCount}/3)`, body: reason,
      });
    } else if (action === "suspend") {
      await supabase.from("profiles").update({ is_suspended: true }).eq("id", foundUser.id);
      await supabase.from("community_notifications").insert({
        user_id: foundUser.id, type: "warning",
        title: "Your account has been suspended", body: reason,
      });
    } else {
      await supabase.from("profiles").update({ is_suspended: false, warning_count: 0 }).eq("id", foundUser.id);
      await supabase.from("community_notifications").insert({
        user_id: foundUser.id, type: "approved",
        title: "Your account suspension has been lifted", body: reason,
      });
    }

    await supabase.from("community_audit_log").insert({
      actor_user_id: user.id,
      target_user_id: foundUser.id,
      action_type: action === "warning" ? "warning_issued" : action === "suspend" ? "user_suspended" : "user_unsuspended",
      target_type: "profile",
      note: `${action} applied to ${foundUser.display_name}: ${reason}`,
      is_public: false,
    });

    setSuccessMsg(`${action === "warning" ? "Warning issued" : action === "suspend" ? "User suspended" : "User unsuspended"} — ${foundUser.display_name}`);
    setFoundUser(null);
    setSearchResults([]);
    setSearchQuery("");
    setReason("");
    setApplying(false);
    fetchWarnings();
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Issue action form */}
      <div className="rounded-xl p-5 flex flex-col gap-4" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        <p className="text-sm font-bold" style={{ color: text }}>Issue Warning / Suspend / Unsuspend</p>

        {successMsg && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
            <i className="ri-checkbox-circle-line text-[var(--color-success)] text-sm" />
            <p className="text-xs text-[var(--color-success)]">{successMsg}</p>
          </div>
        )}

        {!foundUser ? (
          <>
            <div className="flex gap-2">
              <input
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setSearchError(null); setSearchResults([]); }}
                onKeyDown={(e) => { if (e.key === "Enter") searchUser(); }}
                placeholder="Search by display name..."
                className="flex-1 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/30"
                style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
              />
              <button
                onClick={searchUser}
                disabled={!searchQuery.trim() || searching}
                className="px-4 py-2 rounded-lg text-sm font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap transition-colors"
                style={{ background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.25)", color: "#92400e" }}
              >
                {searching ? "Searching..." : "Find User"}
              </button>
            </div>
            {searchError && <p className="text-xs text-[var(--color-danger)]">{searchError}</p>}
            {searchResults.length > 1 && (
              <div className="flex flex-col gap-1.5">
                <p className="text-[11px]" style={{ color: textFaint }}>{searchResults.length} users found — select one:</p>
                {searchResults.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => { setFoundUser(u); setSearchResults([]); }}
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
                        {u.warning_count} warning{u.warning_count !== 1 ? "s" : ""} ·{" "}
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
            <p className="text-[11px]" style={{ color: textFaint }}>Search by display name only. Email lookup is not available for privacy reasons.</p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)" }}>
              <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.25)", color: "#92400e" }}>
                {foundUser.display_name.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: text }}>{foundUser.display_name}</p>
                <p className="text-xs" style={{ color: textMuted }}>
                  {foundUser.warning_count} warning{foundUser.warning_count !== 1 ? "s" : ""} ·{" "}
                  <span className={foundUser.is_suspended ? "text-[var(--color-danger)]" : "text-[var(--color-success)]"}>
                    {foundUser.is_suspended ? "Suspended" : "Active"}
                  </span>
                </p>
              </div>
              <button
                onClick={() => { setFoundUser(null); setSearchQuery(""); setSearchError(null); }}
                className="text-xs px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-colors"
                style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; }}
              >
                Change
              </button>
            </div>

            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value.slice(0, 300))}
              placeholder="Reason for this action (shown to user in their notifications)..."
              rows={3}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none resize-none"
              style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
            />

            <div className="flex gap-2">
              {(["warning", "suspend", "unsuspend"] as const).map((a) => (
                <button
                  key={a}
                  onClick={() => setAction(a)}
                  className="flex-1 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  style={action === a
                    ? a === "warning"
                      ? { background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)", color: "#92400e" }
                      : a === "suspend"
                      ? { background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.25)", color: "#dc2626" }
                      : { background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.25)", color: "#16a34a" }
                    : { border: `1px solid ${border}`, color: textMuted, background: cardBg }
                  }
                >
                  {a === "warning" ? "Issue Warning" : a === "suspend" ? "Suspend" : "Unsuspend"}
                </button>
              ))}
            </div>

            <p className="text-[11px] px-1" style={{ color: textFaint }}>
              <strong style={{ color: textMuted }}>Auto-suspend rule:</strong> 3 warnings triggers automatic suspension. Manual suspend is immediate.
            </p>

            <button
              onClick={applyAction}
              disabled={!reason.trim() || applying}
              className="py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={action === "warning"
                ? { background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.25)", color: "#92400e" }
                : action === "suspend"
                ? { background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#dc2626" }
                : { background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#16a34a" }
              }
            >
              {applying ? "Processing..." : `Confirm ${action === "warning" ? "Warning" : action === "suspend" ? "Suspension" : "Unsuspend"} — ${foundUser.display_name}`}
            </button>
          </>
        )}
      </div>

      {/* History */}
      <div>
        <div className="flex items-center gap-3 mb-3 flex-wrap">
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Recent Actions</p>
          <div className="flex-1 min-w-[120px]">
            <input
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              placeholder="Filter by user name..."
              className="w-full rounded-lg px-2.5 py-1.5 text-xs focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
          </div>
          <button
            onClick={() => setShowSuspendedOnly((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap"
            style={showSuspendedOnly
              ? { background: "#ef444412", border: "1px solid #ef444425", color: "var(--color-danger)" }
              : { background: cardBg, border: `1px solid ${border}`, color: textMuted }}
          >
            <i className="ri-forbid-line text-[9px]" />
            {showSuspendedOnly ? "Suspended only" : "All users"}
          </button>
          {historyFilter && (
            <button onClick={() => setHistoryFilter("")} className="text-[10px] cursor-pointer whitespace-nowrap transition-colors" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
              Clear
            </button>
          )}
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${border}`, borderTopColor: textFaint }} />
          </div>
        ) : warnings.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center rounded-xl" style={{ border: `1px solid ${border}` }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl mb-3" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <i className="ri-shield-check-line text-[var(--color-success)] text-xl" />
            </div>
            <p className="text-sm font-semibold" style={{ color: textMuted }}>No warning actions yet</p>
            <p className="text-xs mt-1" style={{ color: textFaint }}>Community is in good shape</p>
          </div>
        ) : (
          <>
            {historyFilter && (
              <p className="text-[10px] mb-2" style={{ color: textFaint }}>
                Showing {warnings.filter((w) => !historyFilter || (w.display_name ?? "").toLowerCase().includes(historyFilter.toLowerCase())).length} of {warnings.length} entries
              </p>
            )}
            <div className="flex flex-col gap-2">
              {warnings
                .filter((w) => {
                  if (historyFilter && !(w.display_name ?? "").toLowerCase().includes(historyFilter.toLowerCase())) return false;
                  if (showSuspendedOnly && !w.is_suspended) return false;
                  return true;
                })
                .map((w) => (
                <div key={w.id} className="flex items-start gap-3 p-3 rounded-xl" style={{
                  border: `1px solid ${w.action_type === "suspend" ? "rgba(239,68,68,0.2)" : w.action_type === "unsuspend" ? "rgba(34,197,94,0.2)" : "rgba(245,158,11,0.18)"}`,
                  background: w.action_type === "suspend" ? "rgba(239,68,68,0.04)" : w.action_type === "unsuspend" ? "rgba(34,197,94,0.04)" : "rgba(245,158,11,0.04)",
                }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{
                    background: w.action_type === "suspend" ? "rgba(239,68,68,0.12)" : w.action_type === "unsuspend" ? "rgba(34,197,94,0.12)" : "rgba(245,158,11,0.12)",
                  }}>
                    <i className={`text-xs ${w.action_type === "suspend" ? "ri-forbid-line text-[var(--color-danger)]" : w.action_type === "unsuspend" ? "ri-checkbox-circle-line text-[var(--color-success)]" : "ri-alert-line text-[var(--color-warning)]"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-xs font-semibold" style={{ color: text }}>{w.display_name}</span>
                      {w.is_suspended && <span className="text-[9px] px-1.5 py-0.5 rounded-full border whitespace-nowrap" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }}>Suspended</span>}
                      <span className="text-[9px] ml-auto whitespace-nowrap" style={{ color: textFaint }}>{timeAgo(w.created_at)}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>{w.reason}</p>
                  </div>
                  <button
                    onClick={() => onMessageUser?.({
                      id: w.target_user_id,
                      display_name: w.display_name ?? "Unknown",
                      warning_count: w.warning_count ?? 0,
                      is_suspended: w.is_suspended ?? false,
                    })}
                    title="Message this user"
                    className="w-6 h-6 flex items-center justify-center rounded-lg transition-colors cursor-pointer flex-shrink-0"
                    style={{ border: `1px solid ${border}`, color: textFaint, background: cardBg }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#f59e0b"; (e.currentTarget as HTMLElement).style.color = "#92400e"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textFaint; }}
                  >
                    <i className="ri-mail-send-line text-[10px]" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
