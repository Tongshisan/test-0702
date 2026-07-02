/**
 * RolesPanel — full roles management for a user
 * Features:
 * - Toggle functional roles (additive, multi-role supported)
 * - Per-role expiry picker (7d / 30d / 90d / no expiry)
 * - Role audit log (every grant/revoke logged with admin + timestamp)
 * - Hub notification sent to user when role is granted
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { MOD_ROLES, EXPIRY_OPTIONS, RoleAuditEntry, formatRelative, formatDate } from "./types";

interface Props {
  userId: string;
  userDisplayName: string;
  currentRoles: string[];
  roleExpiry: Record<string, string> | null;
  onChange: (roles: string[], expiry: Record<string, string>) => void;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg?: string;
}

export default function RolesPanel({
  userId, userDisplayName, currentRoles, roleExpiry, onChange,
  accent, border, text, textMuted, textFaint, cardBg,
}: Props) {
  const { user: adminUser } = useAuth();
  const [saving, setSaving] = useState<string | null>(null);
  const [expiryPicker, setExpiryPicker] = useState<string | null>(null);
  const [selectedExpiry, setSelectedExpiry] = useState<number>(30);
  const [auditLog, setAuditLog] = useState<RoleAuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);
  const [showAudit, setShowAudit] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showMsg = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    const { data } = await supabase
      .from("role_audit_log")
      .select("*")
      .eq("target_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);
    setAuditLog((data ?? []) as RoleAuditEntry[]);
    setAuditLoading(false);
  }, [userId]);

  useEffect(() => { if (showAudit) loadAudit(); }, [showAudit, loadAudit]);

  // Check for expired roles on mount and auto-revoke
  useEffect(() => {
    if (!roleExpiry) return;
    const now = new Date();
    const expired = Object.entries(roleExpiry).filter(([, exp]) => new Date(exp) < now).map(([role]) => role);
    if (expired.length === 0) return;
    const newRoles = currentRoles.filter((r) => !expired.includes(r));
    const newExpiry = { ...roleExpiry };
    expired.forEach((r) => delete newExpiry[r]);
    // Auto-revoke silently
    supabase.from("profiles").update({ roles: newRoles, role_expiry: newExpiry }).eq("id", userId).then(() => {
      expired.forEach((role) => {
        supabase.from("role_audit_log").insert({
          target_user_id: userId,
          admin_user_id: null,
          action: "expire",
          role_value: role,
          note: "Auto-expired",
        });
      });
      onChange(newRoles, newExpiry);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const toggleRole = async (roleValue: string, expiryDays?: number) => {
    setSaving(roleValue);
    setExpiryPicker(null);
    const hasRole = currentRoles.includes(roleValue);
    const newRoles = hasRole
      ? currentRoles.filter((r) => r !== roleValue)
      : [...currentRoles, roleValue];

    const newExpiry = { ...(roleExpiry ?? {}) };
    if (!hasRole && expiryDays && expiryDays > 0) {
      const exp = new Date();
      exp.setDate(exp.getDate() + expiryDays);
      newExpiry[roleValue] = exp.toISOString();
    } else if (hasRole) {
      delete newExpiry[roleValue];
    }

    await supabase.from("profiles").update({ roles: newRoles, role_expiry: newExpiry }).eq("id", userId);

    // Log to audit
    await supabase.from("role_audit_log").insert({
      target_user_id: userId,
      admin_user_id: adminUser?.id ?? null,
      action: hasRole ? "revoke" : "grant",
      role_value: roleValue,
      expires_at: (!hasRole && expiryDays && expiryDays > 0)
        ? new Date(Date.now() + expiryDays * 86400000).toISOString()
        : null,
      note: null,
    });

    // Send hub notification if granting
    if (!hasRole) {
      const roleMeta = MOD_ROLES.find((r) => r.value === roleValue);
      const hubName = roleMeta?.label ?? roleValue;
      await supabase.from("community_notifications").insert({
        user_id: userId,
        type: "role_granted",
        title: `You've been added to ${hubName}`,
        body: `An admin has granted you ${hubName} access. You can now access the ${hubName} hub.`,
        is_read: false,
        created_at: new Date().toISOString(),
      }).then(() => {}).catch(() => {});
    }

    onChange(newRoles, newExpiry);
    showMsg(hasRole ? `${roleValue} revoked` : `${roleValue} granted${expiryDays ? ` · expires in ${expiryDays}d` : ""}`);
    setSaving(null);
    if (showAudit) loadAudit();
  };

  const ACTION_META: Record<string, { label: string; color: string; icon: string }> = {
    grant:               { label: "Granted",      color: "#16a34a", icon: "ri-add-circle-line" },
    revoke:              { label: "Revoked",       color: "#dc2626", icon: "ri-close-circle-line" },
    expire:              { label: "Auto-expired",  color: "#d97706", icon: "ri-time-line" },
    primary_role_change: { label: "Role changed",  color: "#0ea5e9", icon: "ri-refresh-line" },
  };

  return (
    <div className="flex flex-col gap-4 relative">
      {toast && (
        <div className="absolute top-0 left-0 right-0 z-10 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold"
          style={{ background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }}>
          <i className="ri-checkbox-circle-line text-sm" />{toast}
        </div>
      )}

      {/* Info banner */}
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl"
        style={{ background: "rgba(14,165,233,0.05)", border: "1px solid rgba(14,165,233,0.2)" }}>
        <i className="ri-information-line text-[var(--color-info)] text-sm flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-[var(--color-info)] leading-relaxed">
          Functional roles are <strong>additive</strong> — a user can hold multiple simultaneously.
          Set an expiry to auto-revoke access after a set period. User is notified when a role is granted.
        </p>
      </div>

      {/* Role toggles */}
      <div className="flex flex-col gap-2">
        {MOD_ROLES.map((r) => {
          const active = currentRoles.includes(r.value);
          const expiry = roleExpiry?.[r.value];
          const isExpired = expiry ? new Date(expiry) < new Date() : false;
          const daysLeft = expiry
            ? Math.max(0, Math.ceil((new Date(expiry).getTime() - Date.now()) / 86400000))
            : null;
          const showingPicker = expiryPicker === r.value;

          return (
            <div key={r.value} className="rounded-xl overflow-hidden"
              style={{ border: active ? `1px solid ${r.color}30` : `1px solid ${border}` }}>
              {/* Main row */}
              <div className="flex items-center gap-3 px-3 py-2.5"
                style={{ background: active ? `${r.color}08` : "transparent" }}>
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: active ? `${r.color}15` : "color-mix(in srgb, #000 4%, transparent)" }}>
                  {saving === r.value
                    ? <i className="ri-loader-4-line text-xs animate-spin" style={{ color: r.color }} />
                    : <i className={`${r.icon} text-xs`} style={{ color: active ? r.color : textMuted }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold" style={{ color: active ? r.color : text }}>{r.label}</span>
                    {active && expiry && !isExpired && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: daysLeft! <= 7 ? "rgba(220,38,38,0.1)" : `${r.color}12`, color: daysLeft! <= 7 ? "#dc2626" : r.color }}>
                        <i className="ri-time-line mr-0.5" />
                        {daysLeft === 0 ? "Expires today" : `${daysLeft}d left`}
                      </span>
                    )}
                    {isExpired && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]">Expired</span>
                    )}
                  </div>
                  <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>
                    {active ? (expiry ? `Expires ${formatDate(expiry)}` : "No expiry set") : "Not assigned"}
                  </p>
                </div>
                {/* Expiry picker toggle (only when granting) */}
                {!active && (
                  <button
                    onClick={() => setExpiryPicker(showingPicker ? null : r.value)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap flex-shrink-0"
                    style={{ border: `1px solid ${border}`, color: textMuted }}>
                    <i className="ri-time-line text-[9px]" />
                    {selectedExpiry > 0 ? `${selectedExpiry}d` : "∞"}
                  </button>
                )}
                <button
                  onClick={() => {
                    if (!active && !showingPicker) {
                      toggleRole(r.value, selectedExpiry);
                    } else if (!active && showingPicker) {
                      toggleRole(r.value, selectedExpiry);
                    } else {
                      toggleRole(r.value);
                    }
                  }}
                  disabled={saving === r.value}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all disabled:opacity-50 whitespace-nowrap flex-shrink-0"
                  style={active
                    ? { background: "rgba(220,38,38,0.08)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.2)" }
                    : { background: `${r.color}10`, color: r.color, border: `1px solid ${r.color}25` }}>
                  {active ? <><i className="ri-close-line text-[10px]" />Revoke</> : <><i className="ri-add-line text-[10px]" />Grant</>}
                </button>
              </div>

              {/* Expiry picker dropdown */}
              {showingPicker && !active && (
                <div className="px-3 pb-3 pt-1 flex flex-wrap gap-1.5"
                  style={{ borderTop: `1px solid ${border}`, background: "color-mix(in srgb, #000 2%, transparent)" }}>
                  <p className="w-full text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: textFaint }}>
                    Access expires after:
                  </p>
                  {EXPIRY_OPTIONS.map((opt) => (
                    <button key={opt.value}
                      onClick={() => setSelectedExpiry(opt.value)}
                      className="px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                      style={selectedExpiry === opt.value
                        ? { background: `${r.color}15`, color: r.color, border: `1px solid ${r.color}30` }
                        : { border: `1px solid ${border}`, color: textMuted }}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[10px] leading-relaxed" style={{ color: textFaint }}>
        Admin always has full access regardless of functional roles.
        Expired roles are auto-revoked on next login.
      </p>

      {/* Audit log toggle */}
      <button
        onClick={() => setShowAudit((v) => !v)}
        className="flex items-center gap-2 text-[11px] font-bold cursor-pointer w-full px-3 py-2.5 rounded-xl transition-colors"
        style={{ border: `1px solid ${border}`, color: textMuted, background: showAudit ? "color-mix(in srgb, #000 2%, transparent)" : "transparent" }}>
        <i className="ri-history-line text-xs" />
        Role Audit Log
        <i className={`${showAudit ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} ml-auto text-xs`} />
      </button>

      {showAudit && (
        <div className="flex flex-col gap-1.5">
          {auditLoading ? (
            <div className="flex items-center justify-center py-4">
              <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
            </div>
          ) : auditLog.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
              style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px dashed ${border}` }}>
              <i className="ri-history-line text-sm" style={{ color: textFaint }} />
              <p className="text-xs" style={{ color: textFaint }}>No role changes recorded yet</p>
            </div>
          ) : (
            auditLog.map((entry) => {
              const meta = ACTION_META[entry.action] ?? { label: entry.action, color: textMuted, icon: "ri-circle-line" };
              const roleMeta = MOD_ROLES.find((r) => r.value === entry.role_value);
              return (
                <div key={entry.id} className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl"
                  style={{ background: `${meta.color}05`, border: `1px solid ${meta.color}15` }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                    style={{ background: `${meta.color}12` }}>
                    <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold" style={{ color: meta.color }}>{meta.label}</span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                        style={{ background: `${roleMeta?.color ?? accent}12`, color: roleMeta?.color ?? accent }}>
                        <i className={`${roleMeta?.icon ?? "ri-user-line"} mr-0.5 text-[9px]`} />
                        {roleMeta?.label ?? entry.role_value}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {entry.expires_at && (
                        <p className="text-[9px]" style={{ color: textFaint }}>
                          <i className="ri-time-line mr-0.5" />expires {formatDate(entry.expires_at)}
                        </p>
                      )}
                      {entry.note && <p className="text-[9px]" style={{ color: textFaint }}>{entry.note}</p>}
                    </div>
                    <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>
                      {formatRelative(entry.created_at)}
                      {entry.admin_display_name && ` · by ${entry.admin_display_name}`}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
