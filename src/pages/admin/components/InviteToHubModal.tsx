/**
 * InviteToHubModal — invite someone by email to a hub role
 * Creates a role_invitations record + sends a notification email (via edge function if available)
 * Shows pending invitations list with revoke option
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { MOD_ROLES, RoleInvitation, formatDate, formatRelative } from "./users/types";
import { usePalette } from "@/hooks/usePalette";

interface Props {
  onClose: () => void;
}

export default function InviteToHubModal({ onClose }: Props) {
  const palette = usePalette();
  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const { user: adminUser } = useAuth();

  const [email, setEmail] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<RoleInvitation[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);

  const loadInvitations = useCallback(async () => {
    setLoadingInvites(true);
    const { data } = await supabase
      .from("role_invitations")
      .select("*")
      .is("accepted_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(20);
    setInvitations((data ?? []) as RoleInvitation[]);
    setLoadingInvites(false);
  }, []);

  useEffect(() => { loadInvitations(); }, [loadInvitations]);

  const toggleRole = (role: string) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSend = async () => {
    if (!email.trim() || selectedRoles.length === 0) return;
    setSending(true);
    setError(null);
    try {
      // Check if user already exists
      const { data: existing } = await supabase
        .from("profiles")
        .select("id, roles, display_name")
        .eq("email", email.trim().toLowerCase())
        .maybeSingle();

      if (existing) {
        // User exists — grant roles directly
        const currentRoles = (existing.roles as string[]) ?? [];
        const newRoles = [...new Set([...currentRoles, ...selectedRoles])];
        await supabase.from("profiles").update({ roles: newRoles }).eq("id", existing.id);

        // Log each grant
        for (const role of selectedRoles) {
          if (!currentRoles.includes(role)) {
            await supabase.from("role_audit_log").insert({
              target_user_id: existing.id,
              admin_user_id: adminUser?.id ?? null,
              action: "grant",
              role_value: role,
              note: note || "Granted via hub invite",
            });
            // Notify user
            const roleMeta = MOD_ROLES.find((r) => r.value === role);
            await supabase.from("community_notifications").insert({
              user_id: existing.id,
              type: "role_granted",
              title: `You've been added to ${roleMeta?.label ?? role}`,
              body: `An admin has granted you ${roleMeta?.label ?? role} access.${note ? ` Note: ${note}` : ""}`,
              is_read: false,
              created_at: new Date().toISOString(),
            }).then(() => {}).catch(() => {});
          }
        }
        setSent(true);
        setEmail("");
        setSelectedRoles([]);
        setNote("");
        setTimeout(() => setSent(false), 4000);
      } else {
        // User doesn't exist — create invitation record
        const { error: invErr } = await supabase.from("role_invitations").insert({
          email: email.trim().toLowerCase(),
          roles: selectedRoles,
          invited_by: adminUser?.id ?? null,
          note: note || null,
        });
        if (invErr) throw invErr;
        setSent(true);
        setEmail("");
        setSelectedRoles([]);
        setNote("");
        setTimeout(() => setSent(false), 4000);
        loadInvitations();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send invitation");
    }
    setSending(false);
  };

  const handleRevoke = async (invId: string) => {
    setRevoking(invId);
    await supabase.from("role_invitations").update({ expires_at: new Date().toISOString() }).eq("id", invId);
    setInvitations((prev) => prev.filter((i) => i.id !== invId));
    setRevoking(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }}>
      <div className="w-full max-w-lg rounded-2xl flex flex-col max-h-[90vh]"
        style={{ background: "white", border: `1px solid ${border}`, boxShadow: "0 24px 64px color-mix(in srgb, #000 15%, transparent)" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 flex-shrink-0"
          style={{ borderBottom: `1px solid ${border}` }}>
          <div>
            <h2 className="text-sm font-black" style={{ color: text }}>Invite to Hub</h2>
            <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>
              Grant hub access by email. If they don&apos;t have an account yet, the invite is saved and applied when they sign up.
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer"
            style={{ color: textMuted }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}10`; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {/* Success */}
          {sent && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold"
              style={{ background: "rgba(22,163,74,0.1)", border: "1px solid rgba(22,163,74,0.25)", color: "#16a34a" }}>
              <i className="ri-checkbox-circle-line text-sm" />
              Access granted! If they don&apos;t have an account yet, the invite is saved for when they sign up.
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs"
              style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.2)", color: "#dc2626" }}>
              <i className="ri-error-warning-line text-sm" />{error}
            </div>
          )}

          {/* Email input */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-wider block mb-1.5" style={{ color: textFaint }}>
              Email Address
            </label>
            <input type="email" placeholder="user@example.com" value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full text-sm px-3 py-2.5 rounded-xl focus:outline-none"
              style={{ border: `1px solid ${email ? accent : border}`, color: text, transition: "border-color 0.15s" }} />
          </div>

          {/* Role selection */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-wider block mb-2" style={{ color: textFaint }}>
              Hub Access to Grant
            </label>
            <div className="grid grid-cols-2 gap-2">
              {MOD_ROLES.map((r) => {
                const active = selectedRoles.includes(r.value);
                return (
                  <button key={r.value} onClick={() => toggleRole(r.value)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                    style={active
                      ? { background: `${r.color}10`, border: `1px solid ${r.color}30`, color: r.color }
                      : { border: `1px solid ${border}`, color: textMuted }}>
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                      style={{ background: active ? `${r.color}15` : "color-mix(in srgb, #000 4%, transparent)" }}>
                      <i className={`${r.icon} text-xs`} style={{ color: active ? r.color : textMuted }} />
                    </div>
                    <span className="text-xs font-semibold flex-1">{r.label}</span>
                    {active && <i className="ri-checkbox-circle-fill text-sm flex-shrink-0" style={{ color: r.color }} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional note */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-wider block mb-1.5" style={{ color: textFaint }}>
              Note (optional)
            </label>
            <input type="text" placeholder="e.g. Beta tester for v2 launch" value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full text-sm px-3 py-2 rounded-xl focus:outline-none"
              style={{ border: `1px solid ${border}`, color: text }} />
          </div>

          {/* Send button */}
          <button onClick={handleSend}
            disabled={sending || !email.trim() || selectedRoles.length === 0}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-black cursor-pointer transition-all disabled:opacity-40 whitespace-nowrap text-white"
            style={{ background: accent }}>
            {sending
              ? <><i className="ri-loader-4-line animate-spin text-sm" />Sending...</>
              : <><i className="ri-send-plane-line text-sm" />Grant Access</>}
          </button>

          {/* Pending invitations */}
          {invitations.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: textFaint }}>
                Pending Invitations ({invitations.length})
              </p>
              <div className="flex flex-col gap-1.5">
                {loadingInvites ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
                  </div>
                ) : (
                  invitations.map((inv) => (
                    <div key={inv.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
                      style={{ background: "color-mix(in srgb, #000 2%, transparent)", border: `1px solid ${border}` }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate" style={{ color: text }}>{inv.email}</p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {inv.roles.map((r) => {
                            const meta = MOD_ROLES.find((m) => m.value === r);
                            return (
                              <span key={r} className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                                style={{ background: `${meta?.color ?? accent}12`, color: meta?.color ?? accent }}>
                                {meta?.label ?? r}
                              </span>
                            );
                          })}
                          <span className="text-[9px]" style={{ color: textFaint }}>
                            · expires {formatDate(inv.expires_at)}
                          </span>
                        </div>
                        <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>
                          Sent {formatRelative(inv.created_at)}
                          {inv.note && ` · ${inv.note}`}
                        </p>
                      </div>
                      <button onClick={() => handleRevoke(inv.id)} disabled={revoking === inv.id}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap flex-shrink-0"
                        style={{ border: "1px solid rgba(220,38,38,0.2)", color: "#dc2626" }}>
                        {revoking === inv.id ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-close-line text-[10px]" />}
                        Revoke
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
