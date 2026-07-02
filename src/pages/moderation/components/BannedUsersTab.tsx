import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface BannedUser {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  is_suspended: boolean;
  suspension_reason: string | null;
  suspended_at: string | null;
  suspended_by: string | null;
  warning_count: number;
  created_at: string;
}

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
  onMessageUser?: (u: { id: string; display_name: string; warning_count: number; is_suspended: boolean }) => void;
}

export default function BannedUsersTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg, onMessageUser }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<BannedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "suspended" | "warned">("all");
  const [unsuspending, setUnsuspending] = useState<string | null>(null);
  const [confirmUnsuspend, setConfirmUnsuspend] = useState<BannedUser | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("profiles")
      .select("id, display_name, email, avatar_url, is_suspended, suspension_reason, suspended_at, suspended_by, warning_count, created_at")
      .order("suspended_at", { ascending: false, nullsFirst: false });

    if (filter === "suspended") query = query.eq("is_suspended", true);
    else if (filter === "warned") query = query.gt("warning_count", 0).eq("is_suspended", false);
    else query = query.or("is_suspended.eq.true,warning_count.gt.0");

    const { data } = await query.limit(100);
    setUsers((data as BannedUser[]) ?? []);
    setLoading(false);
  }, [filter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleUnsuspend = async (u: BannedUser) => {
    if (!user) return;
    setUnsuspending(u.id);
    const { error } = await supabase
      .from("profiles")
      .update({ is_suspended: false, suspension_reason: null, suspended_at: null, suspended_by: null })
      .eq("id", u.id);
    if (error) {
      showToast("Failed to unsuspend user", "error");
    } else {
      // Log to audit
      await supabase.from("community_audit_log").insert({
        action: "user_unsuspended",
        target_id: u.id,
        target_type: "user",
        actor_id: user.id,
        notes: `Unsuspended ${u.display_name ?? u.email}`,
      });
      showToast(`${u.display_name ?? "User"} unsuspended`, "success");
      setConfirmUnsuspend(null);
      fetchUsers();
    }
    setUnsuspending(null);
  };

  const filtered = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (u.display_name ?? "").toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q);
  });

  const suspendedCount = users.filter((u) => u.is_suspended).length;
  const warnedCount = users.filter((u) => !u.is_suspended && u.warning_count > 0).length;

  return (
    <div className="flex flex-col gap-5">
      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Suspended", value: suspendedCount, color: "var(--color-danger)", icon: "ri-forbid-line" },
          { label: "Warned (active)", value: warnedCount, color: "var(--color-warning)", icon: "ri-alert-line" },
          { label: "Total actioned", value: users.length, color: accent, icon: "ri-user-settings-line" },
        ].map(({ label, value, color, icon }) => (
          <div key={label} className="rounded-2xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-xl mb-2" style={{ background: `${color}12`, border: `1px solid ${color}20` }}>
              <i className={`${icon} text-sm`} style={{ color }} />
            </div>
            <p className="text-xl font-black" style={{ color: text }}>{value}</p>
            <p className="text-xs" style={{ color: textMuted }}>{label}</p>
          </div>
        ))}
      </div>

      {/* Filters + search */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          {(["all", "suspended", "warned"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize whitespace-nowrap"
              style={filter === f ? { background: cardBg, color: accent, border: `1px solid ${accent}25` } : { color: textMuted }}
            >
              {f === "all" ? "All Actioned" : f === "suspended" ? "Suspended" : "Warned Only"}
            </button>
          ))}
        </div>
        <div className="flex-1 min-w-[200px] relative">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-8 pr-3 py-2 rounded-xl text-sm focus:outline-none"
            style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
          />
        </div>
      </div>

      {/* User list */}
      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: sidebarBg }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${accent}10` }}>
            <i className="ri-user-smile-line text-xl" style={{ color: accent }} />
          </div>
          <p className="text-sm font-bold" style={{ color: text }}>No users found</p>
          <p className="text-xs" style={{ color: textMuted }}>
            {search ? "Try a different search term" : "No users match this filter"}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((u) => (
            <div
              key={u.id}
              className="flex items-center gap-4 p-4 rounded-2xl"
              style={{
                background: u.is_suspended ? "#fef2f2" : cardBg,
                border: `1px solid ${u.is_suspended ? "#fecaca" : border}`,
              }}
            >
              {/* Avatar */}
              <div className="w-10 h-10 flex-shrink-0 rounded-full overflow-hidden flex items-center justify-center" style={{ background: `${accent}15` }}>
                {u.avatar_url ? (
                  <img src={u.avatar_url} alt={u.display_name ?? ""} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <i className="ri-user-line text-sm" style={{ color: accent }} />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold" style={{ color: text }}>{u.display_name ?? "Unknown"}</span>
                  {u.is_suspended && (
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-[var(--color-danger)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                      SUSPENDED
                    </span>
                  )}
                  {u.warning_count > 0 && (
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#fff7ed", color: "#ea580c", border: "1px solid #fed7aa" }}>
                      {u.warning_count} warning{u.warning_count !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <p className="text-xs truncate" style={{ color: textMuted }}>{u.email ?? "No email"}</p>
                {u.suspension_reason && (
                  <p className="text-xs mt-0.5 truncate" style={{ color: "#dc2626" }}>
                    <i className="ri-information-line mr-1" />
                    {u.suspension_reason}
                  </p>
                )}
                {u.suspended_at && (
                  <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>
                    Suspended {new Date(u.suspended_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {onMessageUser && (
                  <button
                    onClick={() => onMessageUser({ id: u.id, display_name: u.display_name ?? "User", warning_count: u.warning_count, is_suspended: u.is_suspended })}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all whitespace-nowrap"
                    style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}20` }}
                  >
                    <i className="ri-mail-send-line text-xs" />
                    Message
                  </button>
                )}
                {u.is_suspended && (
                  <button
                    onClick={() => setConfirmUnsuspend(u)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all whitespace-nowrap"
                    style={{ background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0" }}
                  >
                    <i className="ri-user-received-line text-xs" />
                    Unsuspend
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirm unsuspend modal */}
      {confirmUnsuspend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.4)" }}>
          <div className="rounded-2xl p-6 max-w-sm w-full" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
              <i className="ri-user-received-line text-xl text-[var(--color-success)]" />
            </div>
            <h3 className="text-base font-black mb-2" style={{ color: text }}>Unsuspend {confirmUnsuspend.display_name ?? "this user"}?</h3>
            <p className="text-sm mb-5" style={{ color: textMuted }}>
              This will restore their access to the platform. Their warning count will remain on record.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmUnsuspend(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: sidebarBg, color: textMuted, border: `1px solid ${border}` }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleUnsuspend(confirmUnsuspend)}
                disabled={unsuspending === confirmUnsuspend.id}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60"
                style={{ background: "#16a34a", color: "white" }}
              >
                {unsuspending === confirmUnsuspend.id ? "Unsuspending..." : "Confirm Unsuspend"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
