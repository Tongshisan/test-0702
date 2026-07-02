import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import {
  UserRow, UserRole, DrawerState, DrawerTab, SortKey, TierFilter,
  ALL_ROLES, ROLE_META, MOD_ROLES, getSubscriptionTier, formatDate, formatRelative,
} from "./users/types";
import { Avatar, RolePill, TierPill, StatusBadge } from "./users/UserBadges";
import UserDrawer from "./users/UserDrawer";
import InviteToHubModal from "./InviteToHubModal";

const TIER_FILTERS: { id: TierFilter; label: string; icon: string; color: string }[] = [
  { id: "all",       label: "All Tiers",  icon: "ri-user-line",        color: "var(--color-ink-muted)" },
  { id: "founding",  label: "Founding",   icon: "ri-vip-crown-line",   color: "#b45309" },
  { id: "vanlifer",  label: "Vanlifer",   icon: "ri-vip-diamond-line", color: "var(--color-success)" },
  { id: "builder",   label: "Builder",    icon: "ri-tools-line",       color: "#0ea5e9" },
  { id: "traveller", label: "Traveller",  icon: "ri-map-2-line",       color: "#f59e0b" },
  { id: "scout",     label: "Scout",      icon: "ri-compass-3-line",   color: "var(--color-ink-muted)" },
];

export default function UsersTab() {
  const palette = usePalette();
  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "suspended" | "muted" | "warned">("all");
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [ticketMap, setTicketMap] = useState<Map<string, number>>(new Map());
  const [lastSeenMap, setLastSeenMap] = useState<Map<string, string>>(new Map());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkRole, setBulkRole] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Total trackable features (must match AdoptionTab FEATURE_DEFINITIONS length)
  const TOTAL_FEATURES = 20;

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (profilesError) throw profilesError;

      const userIds = (profiles || []).map((p) => p.id as string);
      const [rigsRes, loadsRes, journalRes, ticketsRes, usageRes] = await Promise.all([
        supabase.from("saved_rigs").select("id, user_id").in("user_id", userIds),
        supabase.from("system_loads").select("id, user_id").in("user_id", userIds),
        supabase.from("build_journal_entries").select("id, user_id").in("user_id", userIds),
        supabase.from("support_tickets").select("user_id, status").in("user_id", userIds).eq("status", "open"),
        supabase.from("usage_events").select("user_id, feature_key, event_type, created_at").in("user_id", userIds).order("created_at", { ascending: false }).limit(2000),
      ]);

      const rigMap = new Map<string, number>();
      const loadMap = new Map<string, number>();
      const journalMap = new Map<string, number>();
      const tMap = new Map<string, number>();
      const lsMap = new Map<string, string>();
      // distinct features per user
      const featuresMap = new Map<string, Set<string>>();

      (rigsRes.data || []).forEach((r) => { const uid = r.user_id as string; rigMap.set(uid, (rigMap.get(uid) ?? 0) + 1); });
      (loadsRes.data || []).forEach((r) => { const uid = r.user_id as string; loadMap.set(uid, (loadMap.get(uid) ?? 0) + 1); });
      (journalRes.data || []).forEach((r) => { const uid = r.user_id as string; journalMap.set(uid, (journalMap.get(uid) ?? 0) + 1); });
      (ticketsRes.data || []).forEach((r) => { const uid = r.user_id as string; tMap.set(uid, (tMap.get(uid) ?? 0) + 1); });
      (usageRes.data || []).forEach((r) => {
        const uid = r.user_id as string;
        if (!lsMap.has(uid)) lsMap.set(uid, r.created_at as string);
        const fk = (r.feature_key as string | null) ?? (r.event_type as string | null);
        if (fk) {
          if (!featuresMap.has(uid)) featuresMap.set(uid, new Set());
          featuresMap.get(uid)!.add(fk);
        }
      });
      // Also count rig_created as a feature
      (rigsRes.data || []).forEach((r) => {
        const uid = r.user_id as string;
        if (!featuresMap.has(uid)) featuresMap.set(uid, new Set());
        featuresMap.get(uid)!.add("rig_created");
      });
      (journalRes.data || []).forEach((r) => {
        const uid = r.user_id as string;
        if (!featuresMap.has(uid)) featuresMap.set(uid, new Set());
        featuresMap.get(uid)!.add("build_journal");
      });

      setTicketMap(tMap);
      setLastSeenMap(lsMap);
      setUsers(
        (profiles || []).map((p) => ({
          ...p,
          roles: (p as { roles?: string[] }).roles ?? [],
          system_count: rigMap.get(p.id as string) ?? 0,
          load_count: loadMap.get(p.id as string) ?? 0,
          journal_count: journalMap.get(p.id as string) ?? 0,
          features_used: featuresMap.get(p.id as string)?.size ?? 0,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const openDrawer = async (user: UserRow, tab: DrawerTab = "overview") => {
    setDrawer({ user, systems: [], loading: true, activeTab: tab });
    const { data: setups } = await supabase
      .from("saved_systems")
      .select("id, name, system_type, system_color, voltage, vehicle_make, vehicle_model, vehicle_year, vehicle_color, build_status, primary_use, location_name, saved_at")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("saved_at", { ascending: false });
    const systems = (setups || []).map((s) => ({
      id: s.id as string,
      name: s.name as string,
      system_type: s.system_type as string,
      system_color: (s.system_color as string) ?? accent,
      voltage: s.voltage as string,
      vehicle_make: s.vehicle_make as string | null,
      vehicle_model: s.vehicle_model as string | null,
      vehicle_year: s.vehicle_year as number | null,
      vehicle_color: s.vehicle_color as string | null,
      build_status: s.build_status as string | null,
      primary_use: s.primary_use as string | null,
      location_name: s.location_name as string | null,
      saved_at: s.saved_at as string,
    }));
    setDrawer((prev) => prev ? { ...prev, systems, loading: false } : null);
  };

  const handleUserUpdate = (userId: string, patch: Partial<UserRow>) => {
    setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, ...patch } : u));
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("desc"); }
  };

  const filtered = users
    .filter((u) => {
      const q = search.toLowerCase();
      const matchSearch = !q || u.email.toLowerCase().includes(q) || (u.display_name?.toLowerCase() ?? "").includes(q);
      const matchRole = roleFilter === "all" || u.role === roleFilter;
      const isMuted = u.muted_until && new Date(u.muted_until) > new Date();
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "suspended" && u.is_suspended) ||
        (statusFilter === "muted" && isMuted) ||
        (statusFilter === "warned" && (u.warning_count ?? 0) > 0);
      const userTier = getSubscriptionTier(u);
      const matchTier = tierFilter === "all" || userTier === tierFilter;
      return matchSearch && matchRole && matchStatus && matchTier;
    })
    .sort((a, b) => {
      let av: string | number = 0, bv: string | number = 0;
      if (sortKey === "created_at") { av = a.created_at; bv = b.created_at; }
      else if (sortKey === "last_sign_in_at") { av = a.last_sign_in_at ?? a.last_login_at ?? ""; bv = b.last_sign_in_at ?? b.last_login_at ?? ""; }
      else if (sortKey === "system_count") { av = a.system_count; bv = b.system_count; }
      else if (sortKey === "email") { av = a.email; bv = b.email; }
      else if (sortKey === "community_points_total") { av = a.community_points_total ?? 0; bv = b.community_points_total ?? 0; }
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

  const SortBtn = ({ k, label }: { k: SortKey; label: string }) => (
    <button onClick={() => toggleSort(k)} className="flex items-center gap-1 cursor-pointer whitespace-nowrap" style={{ color: sortKey === k ? accent : textFaint }}>
      {label}
      <i className={`text-[9px] ${sortKey === k && sortDir === "asc" ? "ri-arrow-up-line" : "ri-arrow-down-line"}`} />
    </button>
  );

  // Churn risk — factors in feature adoption depth, rig count, and recency
  function getChurnRisk(user: UserRow): "high" | "medium" | null {
    const daysSinceJoin = (Date.now() - new Date(user.created_at).getTime()) / 86400000;
    const lastActive = user.last_sign_in_at ?? user.last_login_at;
    const daysSinceActive = lastActive ? (Date.now() - new Date(lastActive).getTime()) / 86400000 : 999;
    const featuresUsed = user.features_used ?? 0;
    const adoptionPct = Math.round((featuresUsed / TOTAL_FEATURES) * 100);
    if (daysSinceJoin < 3) return null;
    // High risk: no rigs, very low adoption, inactive
    if (user.system_count === 0 && adoptionPct < 10 && daysSinceActive > 14) return "high";
    if (user.system_count === 0 && daysSinceActive > 21) return "high";
    // Medium risk: low adoption or inactive but has some engagement
    if (adoptionPct < 20 && daysSinceActive > 10) return "medium";
    if (daysSinceActive > 30 && adoptionPct < 40) return "medium";
    // Paid user going quiet is also medium risk
    if (user.stripe_subscription_status === "active" && daysSinceActive > 14 && adoptionPct < 30) return "medium";
    return null;
  }

  // Bulk role grant/revoke
  const handleBulkRoleAction = async (roleValue: string, action: "grant" | "revoke") => {
    if (selectedIds.size === 0) return;
    setBulkSaving(true);
    const ids = Array.from(selectedIds);
    for (const uid of ids) {
      const user = users.find((u) => u.id === uid);
      if (!user) continue;
      const currentRoles = user.roles ?? [];
      const newRoles = action === "grant"
        ? [...new Set([...currentRoles, roleValue])]
        : currentRoles.filter((r) => r !== roleValue);
      await supabase.from("profiles").update({ roles: newRoles }).eq("id", uid);
      await supabase.from("role_audit_log").insert({
        target_user_id: uid,
        admin_user_id: null,
        action,
        role_value: roleValue,
        note: `Bulk ${action} by admin`,
      });
      handleUserUpdate(uid, { roles: newRoles });
    }
    setSelectedIds(new Set());
    setBulkRole(null);
    setBulkSaving(false);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((u) => u.id)));
    }
  };

  // CSV export of currently filtered list — full data including Stripe + founding
  const handleCsvExport = () => {
    const headers = [
      "Name", "Email", "Role", "Tier", "Country",
      "Systems", "Journal", "Points", "Watt AI",
      "Joined", "Last Active",
      "Sub Status", "Stripe Customer ID", "Stripe Sub ID",
      "Founding Member", "Founding Number", "Founding Tier",
      "Referred By", "Cancellation Reason",
    ];
    const rows = filtered.map((u) => [
      u.display_name ?? "",
      u.email,
      u.role,
      getSubscriptionTier(u),
      u.country ?? "",
      u.system_count,
      u.journal_count,
      u.community_points_total ?? 0,
      u.watt_questions_used ?? 0,
      formatDate(u.created_at),
      formatRelative(u.last_sign_in_at ?? u.last_login_at),
      u.stripe_subscription_status ?? "none",
      (u as Record<string, unknown>).stripe_customer_id ?? "",
      (u as Record<string, unknown>).stripe_subscription_id ?? "",
      u.is_founding_member ? "Yes" : "No",
      (u as Record<string, unknown>).founding_number ?? "",
      (u as Record<string, unknown>).founding_tier ?? "",
      (u as Record<string, unknown>).referred_by ?? "",
      (u as Record<string, unknown>).cancellation_reason ?? "",
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users-export-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const suspended = users.filter((u) => u.is_suspended).length;
  const muted = users.filter((u) => u.muted_until && new Date(u.muted_until) > new Date()).length;
  const warned = users.filter((u) => (u.warning_count ?? 0) > 0).length;
  const founding = users.filter((u) => u.is_founding_member).length;
  const paid = users.filter((u) => u.stripe_subscription_status === "active" || u.stripe_subscription_status === "trialing").length;
  const atRisk = users.filter((u) => getChurnRisk(u) !== null).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl p-6 text-center" style={{ background: "rgba(220,38,38,0.05)", border: "1px solid rgba(220,38,38,0.2)" }}>
        <i className="ri-error-warning-line text-[var(--color-danger)] text-2xl mb-2" />
        <p className="text-sm text-[var(--color-danger)] mb-3">{error}</p>
        <button onClick={fetchUsers} className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer" style={{ background: "var(--color-danger-10)", color: "var(--color-danger)", border: "1px solid var(--color-danger-30)" }}>Retry</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Stats strip */}
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-10 gap-2">
        {[
          { label: "Total",     value: users.length,                                          color: text,      icon: "ri-user-line" },
          { label: "Paid",      value: paid,                                                  color: "var(--color-success)", icon: "ri-vip-diamond-line" },
          { label: "Founding",  value: founding,                                              color: "#b45309", icon: "ri-vip-crown-line" },
          { label: "Admin",     value: users.filter((u) => u.role === "admin").length,        color: "var(--color-danger)", icon: "ri-shield-user-line" },
          { label: "Installer", value: users.filter((u) => u.role === "installer").length,    color: "#d97706", icon: "ri-briefcase-4-line" },
          { label: "Convoy",    value: users.filter((u) => u.role === "convoy").length,       color: "#ea580c", icon: "ri-group-line" },
          { label: "Suspended", value: suspended,                                             color: "var(--color-danger)", icon: "ri-user-forbid-line" },
          { label: "Muted",     value: muted,                                                 color: "#d97706", icon: "ri-volume-mute-line" },
          { label: "Warned",    value: warned,                                                color: "#f59e0b", icon: "ri-alert-line" },
          { label: "At Risk",   value: atRisk,                                                color: "#ea580c", icon: "ri-heart-pulse-line" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${s.color}12` }}>
              <i className={`${s.icon} text-[10px]`} style={{ color: s.color }} />
            </div>
            <div>
              <p className="text-sm font-black leading-none" style={{ color: s.color }}>{s.value}</p>
              <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tier filter strip */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] font-black uppercase tracking-widest flex-shrink-0" style={{ color: textFaint }}>Tier:</span>
        {TIER_FILTERS.map((t) => {
          const count = t.id === "all" ? users.length : users.filter((u) => getSubscriptionTier(u) === t.id).length;
          return (
            <button key={t.id} onClick={() => setTierFilter(t.id)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer whitespace-nowrap"
              style={tierFilter === t.id
                ? { background: `${t.color}12`, color: t.color, border: `1px solid ${t.color}30` }
                : { border: `1px solid ${border}`, color: textMuted }
              }>
              <i className={`${t.icon} text-[10px]`} />
              {t.label}
              <span className="text-[9px] font-bold px-1 py-0.5 rounded-full"
                style={{ background: tierFilter === t.id ? `${t.color}15` : "color-mix(in srgb, #000 6%, transparent)", color: tierFilter === t.id ? t.color : textFaint }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters row */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: textFaint }} />
          <input ref={searchRef} type="text" placeholder="Search name or email…" value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm focus:outline-none"
            style={{ border: `1px solid ${search ? accent : border}`, color: text, background: cardBg, transition: "border-color 0.15s" }} />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
              <i className="ri-close-line text-sm" />
            </button>
          )}
        </div>
        <div className="flex gap-1 flex-wrap">
          {(["all", ...ALL_ROLES] as const).map((r) => (
            <button key={r} onClick={() => setRoleFilter(r as "all" | UserRole)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer whitespace-nowrap"
              style={roleFilter === r ? { background: `${accent}12`, color: accent, border: `1px solid ${accent}30` } : { border: `1px solid ${border}`, color: textMuted }}>
              {r === "all" ? "All roles" : ROLE_META[r as UserRole].label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {(["all", "suspended", "muted", "warned"] as const).map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer whitespace-nowrap capitalize"
              style={statusFilter === s ? { background: "var(--color-danger-10)", color: "var(--color-danger)", border: "1px solid var(--color-danger-30)" } : { border: `1px solid ${border}`, color: textMuted }}>
              {s === "all" ? "All status" : s}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <button onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{ border: `1px solid ${accent}`, color: accent, background: `${accent}08` }}>
            <i className="ri-user-add-line text-xs" />Invite to Hub
          </button>
          <button onClick={handleCsvExport}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
            <i className="ri-file-excel-line text-xs" />Export CSV
          </button>
          <button onClick={fetchUsers} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
            <i className="ri-refresh-line text-xs" />Refresh
          </button>
        </div>
      </div>

      {/* Bulk action toolbar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl flex-wrap"
          style={{ background: `${accent}08`, border: `1px solid ${accent}25` }}>
          <span className="text-xs font-bold" style={{ color: accent }}>
            {selectedIds.size} user{selectedIds.size > 1 ? "s" : ""} selected
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px]" style={{ color: textFaint }}>Grant role:</span>
            {MOD_ROLES.map((r) => (
              <button key={r.value}
                onClick={() => handleBulkRoleAction(r.value, "grant")}
                disabled={bulkSaving}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                style={{ background: `${r.color}10`, color: r.color, border: `1px solid ${r.color}25` }}>
                <i className={`${r.icon} text-[9px]`} />{r.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px]" style={{ color: textFaint }}>Revoke role:</span>
            {MOD_ROLES.map((r) => (
              <button key={r.value}
                onClick={() => handleBulkRoleAction(r.value, "revoke")}
                disabled={bulkSaving}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                style={{ background: "var(--color-danger-10)", color: "var(--color-danger)", border: "1px solid var(--color-danger-30)" }}>
                <i className={`${r.icon} text-[9px]`} />{r.label}
              </button>
            ))}
          </div>
          {bulkSaving && <i className="ri-loader-4-line animate-spin text-sm" style={{ color: accent }} />}
          <button onClick={() => setSelectedIds(new Set())}
            className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap"
            style={{ border: `1px solid ${border}`, color: textMuted }}>
            <i className="ri-close-line text-[10px]" />Clear
          </button>
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
        <div className="overflow-x-auto">
          <table className="table-cards-mobile w-full text-left">
            <thead>
              <tr style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
                <th className="px-3 py-3 w-8">
                  <input type="checkbox"
                    checked={selectedIds.size === filtered.length && filtered.length > 0}
                    onChange={toggleSelectAll}
                    className="cursor-pointer rounded"
                    style={{ accentColor: accent }}
                  />
                </th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}><SortBtn k="email" label="User" /></th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Role / Tier</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest hidden sm:table-cell" style={{ color: textFaint }}><SortBtn k="system_count" label="Activity" /></th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest hidden md:table-cell" style={{ color: textFaint }}><SortBtn k="last_sign_in_at" label="Last Active" /></th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest hidden xl:table-cell" style={{ color: textFaint }}>Last Seen On</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest hidden lg:table-cell" style={{ color: textFaint }}><SortBtn k="created_at" label="Joined" /></th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user, idx) => {
                const isMuted = user.muted_until && new Date(user.muted_until) > new Date();
                const isEven = idx % 2 === 0;
                const hasNote = !!(user.metadata as Record<string, unknown> | null)?.admin_notes;
                const openTickets = ticketMap.get(user.id) ?? 0;
                const churnRisk = getChurnRisk(user);
                return (
                  <tr key={user.id} className="transition-colors cursor-pointer"
                    style={{ borderBottom: `1px solid ${border}`, background: selectedIds.has(user.id) ? `${accent}06` : isEven ? cardBg : "color-mix(in srgb, #000 1%, transparent)" }}
                    onClick={() => openDrawer(user)}
                    onMouseEnter={(e) => { if (!selectedIds.has(user.id)) (e.currentTarget as HTMLElement).style.background = `${accent}05`; }}
                    onMouseLeave={(e) => { if (!selectedIds.has(user.id)) (e.currentTarget as HTMLElement).style.background = isEven ? cardBg : "color-mix(in srgb, #000 1%, transparent)"; }}>
                    {/* Checkbox */}
                    <td className="px-3 py-3 w-8" data-label="Select" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox"
                        checked={selectedIds.has(user.id)}
                        onChange={() => toggleSelect(user.id)}
                        className="cursor-pointer rounded"
                        style={{ accentColor: accent }}
                      />
                    </td>
                    {/* User */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative flex-shrink-0">
                          <Avatar user={user} size={8} accent={accent} />
                          {user.is_suspended && <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[var(--color-danger)] flex items-center justify-center"><i className="ri-forbid-line text-[7px] text-white" /></div>}
                          {!user.is_suspended && isMuted && <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[var(--color-warning)] flex items-center justify-center"><i className="ri-volume-mute-line text-[7px] text-white" /></div>}
                          {user.is_founding_member && <div className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full flex items-center justify-center" style={{ background: "#b45309" }}><i className="ri-vip-crown-line text-[7px] text-white" /></div>}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-semibold truncate" style={{ color: text }}>{user.display_name || user.email.split("@")[0]}</p>
                            {hasNote && <i className="ri-sticky-note-line text-[10px] flex-shrink-0" style={{ color: "#b45309" }} />}
                            {openTickets > 0 && (
                              <span className="text-[9px] font-bold px-1 py-0.5 rounded-full flex-shrink-0 whitespace-nowrap" style={{ background: "var(--color-danger-10)", color: "var(--color-danger)" }}>
                                {openTickets} ticket{openTickets > 1 ? "s" : ""}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] truncate" style={{ color: textFaint }}>
                            {user.email}{user.country && <span className="ml-1">· {user.country}</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    {/* Role + Tier */}
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <RolePill role={user.role} />
                        <TierPill user={user} />
                      </div>
                    </td>
                    {/* Activity — rigs + feature adoption */}
                    <td className="px-4 py-3 hidden sm:table-cell" data-label="Activity">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1" title="Rigs">
                            <i className="ri-car-line text-[10px]" style={{ color: accent }} />
                            <span className="text-xs font-bold" style={{ color: text }}>{user.system_count}</span>
                            <span className="text-[9px]" style={{ color: textFaint }}>rigs</span>
                          </div>
                          <div className="flex items-center gap-1" title="Features used">
                            <i className="ri-bar-chart-grouped-line text-[10px]" style={{ color: "#7c3aed" }} />
                            <span className="text-xs font-bold" style={{ color: text }}>{user.features_used ?? 0}</span>
                            <span className="text-[9px]" style={{ color: textFaint }}>feat</span>
                          </div>
                        </div>
                        {/* Mini adoption bar */}
                        <div className="w-16 h-1 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 6%, transparent)" }}>
                          {(() => {
                            const pct = Math.round(((user.features_used ?? 0) / TOTAL_FEATURES) * 100);
                            const barColor = pct >= 60 ? "var(--color-success)" : pct >= 30 ? "var(--color-warning)" : "var(--color-danger)";
                            return <div className="h-full rounded-full" style={{ width: `${pct}%`, background: barColor }} />;
                          })()}
                        </div>
                      </div>
                    </td>
                    {/* Last active */}
                    <td className="px-4 py-3 hidden md:table-cell" data-label="Last Active">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-medium" style={{ color: (user.last_sign_in_at || user.last_login_at) ? "var(--color-success)" : textFaint }}>
                          {formatRelative(user.last_sign_in_at ?? user.last_login_at)}
                        </span>
                        {churnRisk && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full w-fit whitespace-nowrap"
                            style={{ background: churnRisk === "high" ? "var(--color-danger-10)" : "var(--color-warning-10)", color: churnRisk === "high" ? "var(--color-danger)" : "var(--color-warning)" }}>
                            {churnRisk === "high" ? "High churn risk" : "Churn risk"}
                          </span>
                        )}
                      </div>
                    </td>
                    {/* Last seen on (from usage_events) */}
                    <td className="px-4 py-3 hidden xl:table-cell" data-label="Last Seen">
                      <span className="text-[10px]" style={{ color: textFaint }}>
                        {lastSeenMap.get(user.id) ? formatRelative(lastSeenMap.get(user.id)!) : "—"}
                      </span>
                    </td>
                    {/* Joined */}
                    <td className="px-4 py-3 text-xs hidden lg:table-cell" data-label="Joined" style={{ color: textFaint }}>{formatDate(user.created_at)}</td>
                    {/* Actions */}
                    <td className="px-4 py-3" data-label="Actions" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => openDrawer(user, "impersonate")}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
                          style={{ background: `${accent}10`, color: accent, border: `1px solid ${accent}25` }}>
                          <i className="ri-eye-line text-[11px]" /><span className="hidden sm:inline">View As</span>
                        </button>
                        <button onClick={() => openDrawer(user, "account")}
                          className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
                          style={{ border: `1px solid ${border}`, color: textMuted }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-danger)"; (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}>
                          <i className="ri-settings-3-line text-xs" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="py-14 text-center">
            <i className="ri-user-search-line text-3xl mb-3" style={{ color: textFaint }} />
            <p className="text-sm font-semibold" style={{ color: textMuted }}>No users found</p>
            <p className="text-xs mt-1" style={{ color: textFaint }}>Try adjusting your search or filters</p>
          </div>
        )}

        <div className="px-4 py-2.5 flex items-center justify-between" style={{ borderTop: `1px solid ${border}`, background: sidebarBg }}>
          <p className="text-[10px]" style={{ color: textFaint }}>Showing {filtered.length} of {users.length} users</p>
          <div className="flex items-center gap-3">
            <p className="text-[10px]" style={{ color: textFaint }}>Click row to open · <strong>View As</strong> to impersonate</p>
            <button onClick={handleCsvExport} className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer whitespace-nowrap" style={{ color: accent }}>
              <i className="ri-file-excel-line text-[10px]" />Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Invite Modal */}
      {showInviteModal && <InviteToHubModal onClose={() => setShowInviteModal(false)} />}

      {/* Drawer */}
      {drawer && (
        <UserDrawer
          drawer={drawer}
          onClose={() => setDrawer(null)}
          onUpdate={handleUserUpdate}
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
  );
}
