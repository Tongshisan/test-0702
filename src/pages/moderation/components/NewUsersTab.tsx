import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

type BuildFilter = "all" | "none" | "incomplete" | "complete";

interface UserRecord {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
  region: string | null;
  buildStatus: "none" | "incomplete" | "complete";
  setupCount: number;
  rigCompletionPct: number;
  lastLoginDays: number | null;
  welcomeSent: boolean;
}

const WELCOME_SENT_KEY = "advocate_welcome_sent";

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

function BuildStatusBadge({ status }: { status: UserRecord["buildStatus"] }) {
  const cfg = {
    none: { label: "No build", color: "var(--color-warning)", bg: "#f9731612" },
    incomplete: { label: "Incomplete build", color: "#e8a020", bg: "#e8a02012" },
    complete: { label: "Build complete", color: "var(--color-success)", bg: "#22c55e12" },
  }[status];
  return (
    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ color: cfg.color, background: cfg.bg }}>
      {cfg.label}
    </span>
  );
}

function RigProgressBar({ pct, accent }: { pct: number; accent: string }) {
  if (pct === 0) return null;
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: `${accent}15` }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, background: pct >= 80 ? "var(--color-success)" : pct >= 40 ? "#e8a020" : "var(--color-warning)" }}
        />
      </div>
      <span className="text-[9px] font-bold flex-shrink-0" style={{ color: pct >= 80 ? "var(--color-success)" : pct >= 40 ? "#e8a020" : "var(--color-warning)" }}>
        {pct}%
      </span>
    </div>
  );
}

export default function NewUsersTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg, onMessageUser }: {
  accent: string; border: string; text: string; textMuted: string; textFaint: string;
  cardBg: string; sidebarBg: string;
  onMessageUser: (u: { id: string; display_name: string; warning_count: number; is_suspended: boolean }) => void;
}) {
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<BuildFilter>("all");
  const [daysFilter, setDaysFilter] = useState<7 | 14 | 30>(30);
  const [searchTerm, setSearchTerm] = useState("");

  // Persist welcome-sent state in localStorage
  const [welcomeSentSet, setWelcomeSentSet] = useState<Set<string>>(() => {
    try {
      return new Set(safeParseJson(localStorage.getItem(WELCOME_SENT_KEY), [] as string[]));
    } catch {
      return new Set();
    }
  });

  const markWelcomeSent = (userId: string) => {
    const updated = new Set([...welcomeSentSet, userId]);
    setWelcomeSentSet(updated);
    localStorage.setItem(WELCOME_SENT_KEY, JSON.stringify([...updated]));
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const cutoff = new Date(Date.now() - daysFilter * 86400000).toISOString();
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, email, avatar_url, created_at, region, last_sign_in_at")
        .gte("created_at", cutoff)
        .order("created_at", { ascending: false })
        .limit(100);

      if (!profiles || profiles.length === 0) {
        setUsers([]);
        setLoading(false);
        return;
      }

      const userIds = profiles.map((p) => p.id);
      const { data: setups } = await supabase
        .from("saved_systems")
        .select("user_id, is_complete, completion_pct")
        .in("user_id", userIds)
        .is("deleted_at", null);

      const setupMap = new Map<string, { complete: boolean; pct: number }[]>();
      (setups ?? []).forEach((s) => {
        if (!setupMap.has(s.user_id)) setupMap.set(s.user_id, []);
        setupMap.get(s.user_id)!.push({ complete: s.is_complete ?? false, pct: s.completion_pct ?? (s.is_complete ? 100 : 0) });
      });

      const enriched: UserRecord[] = profiles.map((p) => {
        const userSetups = setupMap.get(p.id) ?? [];
        let buildStatus: UserRecord["buildStatus"] = "none";
        if (userSetups.length > 0 && userSetups.some((s) => s.complete)) buildStatus = "complete";
        else if (userSetups.length > 0) buildStatus = "incomplete";

        const maxPct = userSetups.length > 0
          ? Math.max(...userSetups.map((s) => s.pct))
          : 0;

        const lastLoginDays = (p as { last_sign_in_at?: string }).last_sign_in_at
          ? daysSince((p as { last_sign_in_at: string }).last_sign_in_at)
          : null;

        return {
          id: p.id,
          display_name: p.display_name,
          email: p.email,
          avatar_url: p.avatar_url,
          created_at: p.created_at,
          region: p.region,
          buildStatus,
          setupCount: userSetups.length,
          rigCompletionPct: maxPct,
          lastLoginDays,
          welcomeSent: welcomeSentSet.has(p.id),
        };
      });

      setUsers(enriched);
      setLoading(false);
    };
    load();
  }, [daysFilter, welcomeSentSet]);

  const filtered = users.filter((u) => {
    if (filter !== "all" && u.buildStatus !== filter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      if (!u.display_name?.toLowerCase().includes(q) && !u.email?.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const counts = {
    all: users.length,
    none: users.filter((u) => u.buildStatus === "none").length,
    incomplete: users.filter((u) => u.buildStatus === "incomplete").length,
    complete: users.filter((u) => u.buildStatus === "complete").length,
  };

  const handleMessage = (u: UserRecord) => {
    markWelcomeSent(u.id);
    onMessageUser({ id: u.id, display_name: u.display_name ?? "User", warning_count: 0, is_suspended: false });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Explanation banner */}
      <div className="rounded-xl p-4" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
            <i className="ri-heart-pulse-line text-sm" style={{ color: accent }} />
          </div>
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: text }}>Proactive user care</p>
            <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
              New users who haven&apos;t started or completed a build are the most likely to churn.
              Reach out to welcome them, offer help getting started, or invite them to share their setup.
              A quick message at this stage has the highest impact.
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2 flex-wrap">
          {(["all", "none", "incomplete", "complete"] as BuildFilter[]).map((f) => {
            const labels = { all: "All users", none: "No build", incomplete: "Incomplete", complete: "Build done" };
            const colors = { all: textMuted, none: "var(--color-warning)", incomplete: "#e8a020", complete: "var(--color-success)" };
            const isActive = filter === f;
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={{
                  border: `1px solid ${isActive ? colors[f] : border}`,
                  color: isActive ? colors[f] : textMuted,
                  background: isActive ? `${colors[f]}10` : cardBg,
                }}
              >
                {labels[f]}
                <span className="text-[9px] font-bold px-1 rounded" style={{ background: isActive ? `${colors[f]}20` : `${textMuted}15` }}>
                  {counts[f]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-lg text-xs border focus:outline-none"
              style={{ border: `1px solid ${border}`, color: text, background: cardBg, width: 160 }}
            />
          </div>
          <select
            value={daysFilter}
            onChange={(e) => setDaysFilter(Number(e.target.value) as 7 | 14 | 30)}
            className="px-2 py-1.5 rounded-lg text-xs border focus:outline-none cursor-pointer"
            style={{ border: `1px solid ${border}`, color: text, background: cardBg }}
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </div>
      </div>

      {/* User list */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: `${accent}06`, border: `1px solid ${border}` }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <i className="ri-user-search-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="text-sm font-semibold" style={{ color: textMuted }}>No users match this filter</p>
          <button
            onClick={() => { setFilter("all"); setSearchTerm(""); }}
            className="mt-2 text-xs font-semibold cursor-pointer hover:opacity-70 transition-opacity"
            style={{ color: accent }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((u) => (
            <div
              key={u.id}
              className="flex items-start gap-3 px-4 py-3 rounded-xl"
              style={{ border: `1px solid ${border}`, background: cardBg }}
            >
              {/* Avatar */}
              {u.avatar_url ? (
                <img src={u.avatar_url} alt="avatar" className="w-9 h-9 rounded-full object-cover flex-shrink-0 mt-0.5" loading="lazy" />
              ) : (
                <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: `${accent}15` }}>
                  <i className="ri-user-line text-sm" style={{ color: accent }} />
                </div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                  <p className="text-xs font-bold truncate" style={{ color: text }}>
                    {u.display_name ?? u.email?.split("@")[0] ?? "User"}
                  </p>
                  <BuildStatusBadge status={u.buildStatus} />
                  {u.welcomeSent && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: `${accent}12`, color: accent }}>
                      <i className="ri-check-line text-[8px] mr-0.5" />Welcome sent
                    </span>
                  )}
                  {u.region && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ color: textFaint, background: `${textFaint}12` }}>
                      {u.region}
                    </span>
                  )}
                </div>

                {/* Rig progress bar */}
                {u.buildStatus === "incomplete" && u.rigCompletionPct > 0 && (
                  <div className="mb-1.5 max-w-[200px]">
                    <RigProgressBar pct={u.rigCompletionPct} accent={accent} />
                  </div>
                )}

                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-[10px]" style={{ color: textFaint }}>
                    Joined {daysSince(u.created_at) === 0 ? "today" : `${daysSince(u.created_at)}d ago`}
                  </span>
                  {u.lastLoginDays !== null && (
                    <span
                      className="text-[10px] font-semibold"
                      style={{ color: u.lastLoginDays >= 3 ? "#ef4444" : u.lastLoginDays >= 1 ? "var(--color-warning)" : "var(--color-success)" }}
                    >
                      {u.lastLoginDays === 0 ? "Active today" : `Last login ${u.lastLoginDays}d ago`}
                    </span>
                  )}
                  {u.setupCount > 0 && (
                    <span className="text-[10px]" style={{ color: textFaint }}>{u.setupCount} setup{u.setupCount > 1 ? "s" : ""}</span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => handleMessage(u)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                  style={{ border: `1px solid ${border}`, color: textMuted, background: sidebarBg }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}
                >
                  <i className="ri-mail-send-line text-xs" />
                  {u.welcomeSent ? "Message" : "Welcome"}
                </button>
                {u.buildStatus === "none" && (
                  <button
                    onClick={() => navigate("/rigs")}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                    style={{ border: `1px solid ${accent}30`, color: accent, background: `${accent}10` }}
                  >
                    <i className="ri-compass-3-line text-xs" />Guide
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
