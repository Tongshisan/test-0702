import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminView } from "@/contexts/AdminViewContext";
import {
  UserRow, UserRole, UserSystem, DrawerState, DrawerTab, PaletteProps,
  ALL_ROLES, ROLE_META, MOD_ROLES, formatDate, formatRelative, getSubscriptionTier,
} from "./types";
import { Avatar, RolePill, TierPill, StatusBadge } from "./UserBadges";
import RigTab from "./RigTab";
import ActivityTab from "./ActivityTab";
import AccountTab from "./AccountTab";
import RolesPanel from "./RolesPanel";
import AdoptionTab from "./AdoptionTab";

// ─── Impersonate Panel ────────────────────────────────────────────────────────
function ImpersonatePanel({ user, onNavigate, accent, border, text, textMuted, textFaint, cardBg }: {
  user: UserRow; onNavigate: (to: string) => void;
} & PaletteProps) {
  const { user: adminUser } = useAuth();

  const logImpersonation = async (destination: string) => {
    if (!adminUser) return;
    await supabase.from("impersonation_audit_log").insert({
      admin_id: adminUser.id,
      target_user_id: user.id,
      action: "view_as",
      note: `Navigated to ${destination}`,
    }).then(() => {}).catch(() => {});
  };

  const DESTINATIONS = [
    { label: "My Rigs",          to: "/my-systems",       icon: "ri-car-line",           desc: "View their rigs" },
    { label: "Loads",            to: "/rigs",            icon: "ri-plug-line",           desc: "See their load profiles" },
    { label: "Component Wizard", to: "/component-wizard", icon: "ri-magic-line",          desc: "Run wizard as this user" },
    { label: "Profile",          to: "/profile",          icon: "ri-user-3-line",         desc: "View their profile" },
    { label: "Build Journal",    to: "/build-journal",    icon: "ri-book-2-line",         desc: "Read their build journal" },
    { label: "Community",        to: "/community",        icon: "ri-discuss-line",        desc: "See community as them" },
    { label: "Dashboard",        to: "/rigs",             icon: "ri-dashboard-line",      desc: "Their personal dashboard" },
    { label: "Notifications",    to: "/notifications",    icon: "ri-notification-3-line", desc: "Their notification inbox" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(234,88,12,0.08)", border: "1px solid rgba(234,88,12,0.2)" }}>
        <i className="ri-eye-line text-[var(--color-warning)] text-sm flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-[var(--color-warning)]">Admin View Mode</p>
          <p className="text-[10px] text-[var(--color-warning)] leading-relaxed mt-0.5">
            You&apos;ll see the app exactly as <strong>{user.display_name || user.email.split("@")[0]}</strong> sees it. No data will be modified.
          </p>
        </div>
      </div>
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-2.5" style={{ color: textFaint }}>Navigate to</p>
        <div className="grid grid-cols-2 gap-2">
          {DESTINATIONS.map((d) => (
            <button key={d.to} onClick={() => { logImpersonation(d.to); onNavigate(d.to); }}
              className="flex flex-col items-start gap-1 px-3 py-3 rounded-xl border transition-all cursor-pointer text-left"
              style={{ border: `1px solid ${border}`, background: cardBg }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.background = `${accent}06`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.background = cardBg ?? "#fff"; }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${accent}12` }}>
                <i className={`${d.icon} text-xs`} style={{ color: accent }} />
              </div>
              <p className="text-xs font-bold" style={{ color: text }}>{d.label}</p>
              <p className="text-[9px] leading-tight" style={{ color: textFaint }}>{d.desc}</p>
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Account Details</p>
        <div className="flex flex-col gap-2">
          {[
            { label: "User ID",      value: user.id,                                                    mono: true,  truncate: true },
            { label: "Email",        value: user.email,                                                 mono: false, truncate: false },
            { label: "Joined",       value: formatDate(user.created_at),                               mono: false, truncate: false },
            { label: "Last login",   value: formatRelative(user.last_sign_in_at ?? user.last_login_at), mono: false, truncate: false },
            { label: "Subscription", value: user.stripe_subscription_status ?? "None",                 mono: false, truncate: false },
            { label: "Watt AI",      value: `${user.watt_questions_used ?? 0} questions`,              mono: false, truncate: false },
            { label: "Points",       value: String(user.community_points_total ?? 0),                  mono: false, truncate: false },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-2">
              <span className="text-[10px]" style={{ color: textFaint }}>{item.label}</span>
              <span className={`text-[10px] font-semibold ${item.truncate ? "truncate max-w-[140px]" : ""} ${item.mono ? "font-mono" : ""}`} style={{ color: text }}>
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Roles Panel ──────────────────────────────────────────────────────────────
function RolesPanel({ userId, currentRoles, onChange, accent, border, text, textMuted, textFaint }: {
  userId: string; currentRoles: string[]; onChange: (r: string[]) => void;
  accent: string; border: string; text: string; textMuted: string; textFaint: string;
}) {
  const [saving, setSaving] = useState<string | null>(null);
  const toggleRole = async (role: string) => {
    setSaving(role);
    const hasRole = currentRoles.includes(role);
    const newRoles = hasRole ? currentRoles.filter((r) => r !== role) : [...currentRoles, role];
    await supabase.from("profiles").update({ roles: newRoles }).eq("id", userId);
    onChange(newRoles);
    setSaving(null);
  };
  return (
    <div className="flex flex-col gap-2">
      {MOD_ROLES.map((r) => {
        const active = currentRoles.includes(r.value);
        return (
          <button key={r.value} onClick={() => toggleRole(r.value)} disabled={saving === r.value}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer disabled:opacity-50 text-left"
            style={active ? { background: `${r.color}10`, border: `1px solid ${r.color}30`, color: r.color } : { background: "transparent", border: `1px solid ${border}`, color: textMuted }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: active ? `${r.color}15` : "color-mix(in srgb, #000 4%, transparent)" }}>
              {saving === r.value ? <i className="ri-loader-4-line text-xs animate-spin" /> : <i className={`${r.icon} text-xs`} style={{ color: active ? r.color : textMuted }} />}
            </div>
            <span className="text-xs font-semibold flex-1">{r.label}</span>
            {active && <i className="ri-checkbox-circle-fill text-sm flex-shrink-0" style={{ color: r.color }} />}
          </button>
        );
      })}
      <p className="text-[10px] leading-relaxed mt-1" style={{ color: textFaint }}>
        Functional roles are additive — a user can hold multiple. Admin always has full access.
      </p>
    </div>
  );
}

// ─── Overview Panel ───────────────────────────────────────────────────────────
function OverviewPanel({ localUser, drawer, accent, border, text, textMuted, textFaint, handleRoleChange, updatingRole, setActiveTab, handleNavigate }: {
  localUser: UserRow; drawer: DrawerState; accent: string; border: string; text: string; textMuted: string; textFaint: string;
  handleRoleChange: (r: UserRole) => void; updatingRole: boolean; setActiveTab: (t: DrawerTab) => void; handleNavigate: (to: string) => void;
}) {
  const isMuted = localUser.muted_until && new Date(localUser.muted_until) > new Date();
  const hasAdminNotes = !!(localUser.metadata as Record<string, unknown> | null)?.admin_notes;

  return (
    <div className="flex flex-col gap-5">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: "Rigs",     value: localUser.system_count,                color: accent },
          { label: "Features", value: localUser.features_used ?? 0,          color: "#7c3aed" },
          { label: "Loads",    value: localUser.load_count,                  color: "#0ea5e9" },
          { label: "Points",   value: localUser.community_points_total ?? 0, color: "#f59e0b" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
            <p className="text-lg font-black" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Engagement stats row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
          <div className="flex items-center gap-1.5 mb-1">
            <i className="ri-robot-line text-xs" style={{ color: "#f59e0b" }} />
            <p className="text-[9px] font-bold" style={{ color: text }}>Watt AI</p>
          </div>
          <p className="text-sm font-black" style={{ color: "#f59e0b" }}>{localUser.watt_questions_used ?? 0}</p>
          <p className="text-[9px]" style={{ color: textFaint }}>questions</p>
        </div>
        <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
          <div className="flex items-center gap-1.5 mb-1">
            <i className="ri-share-line text-xs" style={{ color: "#16a34a" }} />
            <p className="text-[9px] font-bold" style={{ color: text }}>Referral</p>
          </div>
          <p className="text-[10px] font-mono font-bold truncate" style={{ color: "#16a34a" }}>{localUser.referral_code ?? "—"}</p>
          {localUser.referred_by && <p className="text-[9px] truncate" style={{ color: textFaint }}>via {localUser.referred_by}</p>}
        </div>
        <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
          <div className="flex items-center gap-1.5 mb-1">
            <i className="ri-brain-line text-xs" style={{ color: "#0ea5e9" }} />
            <p className="text-[9px] font-bold" style={{ color: text }}>Skill</p>
          </div>
          <p className="text-[10px] font-bold capitalize" style={{ color: "#0ea5e9" }}>{localUser.knowledge_level ?? "—"}</p>
          <p className="text-[9px]" style={{ color: textFaint }}>level</p>
        </div>
      </div>

      {/* Tester stats (if tester role) */}
      {localUser.roles?.includes("tester") && (
        <div className="rounded-xl p-3" style={{ background: "rgba(124,58,237,0.04)", border: "1px solid rgba(124,58,237,0.15)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "#7c3aed" }}>Tester Stats</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Trust Score",  value: localUser.tester_trust_score ?? 0,   suffix: "" },
              { label: "Cases Run",    value: localUser.tester_cases_run ?? 0,     suffix: "" },
              { label: "Accuracy",     value: localUser.tester_accuracy_rate != null ? `${Math.round(Number(localUser.tester_accuracy_rate) * 100)}` : "—", suffix: "%" },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-sm font-black" style={{ color: "#7c3aed" }}>{s.value}{s.suffix}</p>
                <p className="text-[9px]" style={{ color: textFaint }}>{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Flags */}
      {(localUser.is_suspended || isMuted || (localUser.warning_count ?? 0) > 0) && (
        <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: "rgba(220,38,38,0.04)", border: "1px solid rgba(220,38,38,0.15)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest text-[var(--color-danger)]">Account Flags</p>
          {localUser.is_suspended && <div className="flex items-center gap-2 text-xs text-[var(--color-danger)]"><i className="ri-user-forbid-line text-sm" /><span className="font-semibold">Account suspended</span></div>}
          {isMuted && <div className="flex items-center gap-2 text-xs text-[var(--color-warning)]"><i className="ri-volume-mute-line text-sm" /><span className="font-semibold">Muted until {formatDate(localUser.muted_until)}</span>{localUser.mute_reason && <span className="text-[var(--color-warning)]">— {localUser.mute_reason}</span>}</div>}
          {(localUser.warning_count ?? 0) > 0 && <div className="flex items-center gap-2 text-xs" style={{ color: textMuted }}><i className="ri-alert-line text-sm text-[var(--color-warning)]" /><span>{localUser.warning_count} warning{(localUser.warning_count ?? 0) !== 1 ? "s" : ""} issued</span></div>}
        </div>
      )}

      {/* Admin notes preview */}
      {hasAdminNotes && (
        <div className="rounded-xl p-3" style={{ background: "rgba(245,158,11,0.05)", border: "1px solid rgba(245,158,11,0.2)" }}>
          <div className="flex items-center gap-1.5 mb-1.5">
            <i className="ri-sticky-note-line text-[var(--color-warning)] text-xs" />
            <p className="text-[10px] font-bold text-[var(--color-warning)]">Admin Note</p>
          </div>
          <p className="text-[10px] text-[color-mix(in_srgb,var(--color-warning)_80%,transparent)] leading-relaxed line-clamp-3">
            {(localUser.metadata as Record<string, unknown>).admin_notes as string}
          </p>
          <button onClick={() => setActiveTab("account")} className="text-[9px] font-semibold mt-1.5 cursor-pointer text-[var(--color-warning)] hover:text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)]">
            Edit note →
          </button>
        </div>
      )}

      {/* Primary role */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-2.5" style={{ color: textFaint }}>Primary Role</p>
        <div className="grid grid-cols-3 gap-1.5">
          {ALL_ROLES.map((r) => {
            const m = ROLE_META[r];
            const isActive = localUser.role === r;
            return (
              <button key={r} onClick={() => handleRoleChange(r)} disabled={updatingRole}
                className="flex flex-col items-center gap-1.5 px-2 py-3 rounded-xl border transition-all cursor-pointer disabled:opacity-50"
                style={isActive ? { background: m.bg, border: `1px solid ${m.border}`, color: m.color } : { background: "transparent", border: `1px solid ${border}`, color: textMuted }}>
                <i className={`${m.icon} text-base`} style={{ color: isActive ? m.color : textMuted }} />
                <span className="text-[10px] font-bold">{m.label}</span>
                {isActive && <i className="ri-checkbox-circle-fill text-xs" style={{ color: m.color }} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Functional roles */}
      {localUser.roles && localUser.roles.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: textFaint }}>Functional Roles</p>
          <div className="flex flex-wrap gap-1.5">
            {localUser.roles.map((r) => {
              const meta = MOD_ROLES.find((m) => m.value === r);
              return (
                <span key={r} className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: `${meta?.color ?? accent}12`, color: meta?.color ?? accent, border: `1px solid ${meta?.color ?? accent}25` }}>
                  <i className={`${meta?.icon ?? "ri-user-line"} text-[9px]`} />{meta?.label ?? r}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Rigs */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-2.5" style={{ color: textFaint }}>Rigs ({drawer.systems.length})</p>
        {drawer.loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
          </div>
        ) : drawer.systems.length === 0 ? (
          <div className="text-center py-6 rounded-xl" style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
            <i className="ri-inbox-line text-2xl mb-1" style={{ color: textFaint }} />
            <p className="text-xs" style={{ color: textFaint }}>No rigs yet</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {drawer.systems.map((sys: UserSystem) => (
              <button key={sys.id} onClick={() => handleNavigate(`/my-systems?systemId=${sys.id}`)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left w-full"
                style={{ border: `1px solid ${border}`, background: "color-mix(in srgb, #000 1%, transparent)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.background = `${accent}05`; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 1%, transparent)"; }}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${sys.system_color}20` }}>
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: sys.system_color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: text }}>{sys.name}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>
                    {[sys.vehicle_make, sys.vehicle_model].filter(Boolean).join(" ") || sys.system_type} · {sys.voltage}
                  </p>
                </div>
                <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: textFaint }} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Drawer ──────────────────────────────────────────────────────────────
interface DrawerProps extends PaletteProps {
  drawer: DrawerState;
  onClose: () => void;
  onUpdate: (userId: string, patch: Partial<UserRow>) => void;
}

export default function UserDrawer({ drawer, onClose, onUpdate, accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: DrawerProps) {
  const { setViewedUser } = useAdminView();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<DrawerTab>(drawer.activeTab);
  const [localUser, setLocalUser] = useState<UserRow>(drawer.user);
  const [updatingRole, setUpdatingRole] = useState(false);

  const handleUserUpdate = (patch: Partial<UserRow>) => {
    const updated = { ...localUser, ...patch };
    setLocalUser(updated);
    onUpdate(localUser.id, patch);
  };

  const handleNavigate = (to: string) => {
    setViewedUser({ id: localUser.id, email: localUser.email, display_name: localUser.display_name, role: localUser.role });
    onClose();
    navigate(to);
  };

  const handleRoleChange = async (newRole: UserRole) => {
    setUpdatingRole(true);
    await supabase.from("profiles").update({ role: newRole, updated_at: new Date().toISOString() }).eq("id", localUser.id);
    handleUserUpdate({ role: newRole });
    setUpdatingRole(false);
  };

  const TABS: { id: DrawerTab; label: string; icon: string }[] = [
    { id: "overview",    label: "Overview",  icon: "ri-user-line" },
    { id: "rig",         label: "Rig",       icon: "ri-car-line" },
    { id: "adoption",   label: "Adoption",  icon: "ri-bar-chart-grouped-line" },
    { id: "activity",    label: "Activity",  icon: "ri-history-line" },
    { id: "impersonate", label: "View As",   icon: "ri-eye-line" },
    { id: "roles",       label: "Roles",     icon: "ri-shield-line" },
    { id: "account",     label: "Account",   icon: "ri-settings-3-line" },
  ];

  const hasAdminNotes = !!(localUser.metadata as Record<string, unknown> | null)?.admin_notes;
  const tier = getSubscriptionTier(localUser);

  return (
    <>
      <div className="fixed inset-0 z-40" style={{ background: "color-mix(in srgb, #000 25%, transparent)" }} onClick={onClose} />
      <div className="fixed right-0 top-0 h-full z-50 flex flex-col" style={{ width: "480px", background: cardBg, borderLeft: `1px solid ${border}`, boxShadow: "-12px 0 40px color-mix(in srgb, #000 8%, transparent)" }}>
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
          <Avatar user={localUser} size={10} accent={accent} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-bold truncate" style={{ color: text }}>{localUser.display_name || localUser.email.split("@")[0]}</p>
              <RolePill role={localUser.role} />
              {(tier !== "scout") && <TierPill user={localUser} />}
              <StatusBadge user={localUser} />
              {hasAdminNotes && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.12)", color: "#b45309", border: "1px solid rgba(245,158,11,0.25)" }}>
                  <i className="ri-sticky-note-line" /> Note
                </span>
              )}
            </div>
            <p className="text-[10px] truncate mt-0.5" style={{ color: textFaint }}>
              {localUser.email}
              {localUser.country && <span className="ml-2">· {[localUser.suburb, localUser.state, localUser.country].filter(Boolean).join(", ")}</span>}
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer transition-colors flex-shrink-0" style={{ color: textMuted }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}10`; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
            <i className="ri-close-line text-base" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-0.5 px-3 py-2 flex-shrink-0 overflow-x-auto" style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
              style={activeTab === t.id ? { background: `${accent}15`, color: accent, border: `1px solid ${accent}25` } : { color: textMuted, border: "1px solid transparent" }}>
              <i className={`${t.icon} text-[11px]`} />{t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {activeTab === "overview" && (
            <OverviewPanel localUser={localUser} drawer={drawer} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint}
              handleRoleChange={handleRoleChange} updatingRole={updatingRole} setActiveTab={setActiveTab} handleNavigate={handleNavigate} />
          )}
          {activeTab === "rig" && (
            <RigTab userId={localUser.id} systems={drawer.systems} loadingSystems={drawer.loading} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />
          )}
          {activeTab === "activity" && (
            <ActivityTab userId={localUser.id} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />
          )}
          {activeTab === "adoption" && (
            <AdoptionTab userId={localUser.id} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />
          )}
          {activeTab === "impersonate" && (
            <ImpersonatePanel user={localUser} onNavigate={handleNavigate} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />
          )}
          {activeTab === "roles" && (
            <RolesPanel
              userId={localUser.id}
              userDisplayName={localUser.display_name ?? localUser.email.split("@")[0]}
              currentRoles={localUser.roles ?? []}
              roleExpiry={localUser.role_expiry ?? null}
              onChange={(roles, expiry) => handleUserUpdate({ roles, role_expiry: expiry })}
              accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg}
            />
          )}
          {activeTab === "account" && (
            <AccountTab user={localUser} onUpdate={handleUserUpdate} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} cardBg={cardBg} />
          )}
        </div>
      </div>
    </>
  );
}
