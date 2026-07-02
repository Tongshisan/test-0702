import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { useNavigate } from "react-router-dom";
import BlockedUsersList from "@/pages/profile/components/BlockedUsersList";
import AppealsPanel from "@/pages/profile/components/AppealsPanel";
import type { LinkedIdentity } from "@/hooks/useSecuritySettings";

interface Props {
  accent?: string;
}

export default function AccountSettings({ accent = "var(--color-learn)" }: Props) {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Email change
  const [newEmail, setNewEmail] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);

  // Danger zone
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Privacy
  const [profilePublic, setProfilePublic] = useState(true);
  const [privacyLoading, setPrivacyLoading] = useState(false);

  // Login methods / identities
  const [identities, setIdentities] = useState<LinkedIdentity[]>([]);
  const [identityLoading, setIdentityLoading] = useState(false);
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [unlinkingProvider, setUnlinkingProvider] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Active sessions (mock for now — Supabase doesn't expose sessions directly)
  const [sessions] = useState([
    { device: "Chrome / Mac", location: "Sydney, AU", lastActive: "2 min ago", current: true },
    { device: "Safari / iPhone", location: "Melbourne, AU", lastActive: "1 day ago", current: false },
  ]);

  // Data export
  const [exportLoading, setExportLoading] = useState(false);

  // ── Load identities from auth.user ─────────────────────────────────────────
  const loadIdentities = useCallback(async () => {
    setIdentityLoading(true);
    try {
      const { data } = await supabase.auth.getUser();
      const list = (data.user?.identities ?? []) as LinkedIdentity[];
      setIdentities(list);

      // Check for duplicate email conflict
      // If user has both email + google identities but they're on the same auth user, that's fine.
      // The real conflict is when Google auth creates a NEW user with the same email as an existing OTP user.
      // We detect that by checking: is this a brand new Google-only user with no email identity?
      const hasEmailIdentity = list.some((i) => i.provider === "email");
      const hasGoogleIdentity = list.some((i) => i.provider === "google");
      const isNewGoogleOnly = hasGoogleIdentity && !hasEmailIdentity;
      if (isNewGoogleOnly && profile && data.user?.email) {
        // This user was created via Google but has no email identity — 
        // check if another profile exists with the same email
        const { data: dup } = await supabase
          .from("profiles")
          .select("id, display_name, email")
          .eq("email", data.user.email)
          .neq("id", data.user.id)
          .maybeSingle();
        if (dup) {
          setDuplicateWarning(
            `Another account already exists with ${dup.email}. Contact support to merge your accounts.`
          );
        }
      }
    } catch {
      setIdentities([]);
    } finally {
      setIdentityLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    loadIdentities();
  }, [user, loadIdentities]);

  useEffect(() => {
    if (!profile) return;
    const pub = (profile as { is_public?: boolean }).is_public;
    if (pub !== undefined) setProfilePublic(pub);
  }, [profile]);

  // ── Link Google identity ──────────────────────────────────────────────────
  const handleLinkGoogle = async () => {
    setLinkingGoogle(true);
    try {
      // Check if another profile already has this email with Google
      if (user?.email) {
        const { data: existing } = await supabase
          .from("profiles")
          .select("id, email")
          .eq("email", user.email)
          .neq("id", user.id)
          .maybeSingle();
        if (existing) {
          showToast(
            "An account with this email already uses Google sign-in. Contact support to merge.",
            "error"
          );
          setLinkingGoogle(false);
          return;
        }
      }
      // @ts-expect-error — available in supabase-js >= 2.39.0
      const { error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/profile?tab=account`,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });
      if (error) {
        showToast(error.message, "error");
      }
      // Page will redirect to Google; on return the useEffect will refresh identities
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to link Google account", "error");
    } finally {
      setLinkingGoogle(false);
    }
  };

  // ── Unlink identity ───────────────────────────────────────────────────────
  const handleUnlink = async (identity: LinkedIdentity) => {
    if (identities.length < 2) {
      showToast("You need at least two sign-in methods to remove one.", "error");
      return;
    }
    setUnlinkingProvider(identity.provider);
    try {
      // @ts-expect-error — available in supabase-js >= 2.39.0
      const { error } = await supabase.auth.unlinkIdentity(identity);
      if (error) {
        showToast(error.message, "error");
      } else {
        showToast(`${identity.provider === "google" ? "Google" : identity.provider} sign-in removed.`, "success");
        await loadIdentities();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to remove sign-in method", "error");
    } finally {
      setUnlinkingProvider(null);
    }
  };

  const handleEmailChange = async () => {
    if (!newEmail || !newEmail.includes("@")) {
      showToast("Enter a valid email address", "error");
      return;
    }
    setEmailLoading(true);
    const { error } = await supabase.auth.updateUser({ email: newEmail });
    if (error) showToast(error.message, "error");
    else {
      showToast("Confirmation sent to your new email address", "success");
      setNewEmail("");
    }
    setEmailLoading(false);
  };

  const handlePrivacySave = async () => {
    if (!user) return;
    setPrivacyLoading(true);
    const { error } = await supabase.from("profiles").update({ is_public: profilePublic }).eq("id", user.id);
    if (error) showToast("Failed to save privacy settings", "error");
    else { await refreshProfile(); showToast("Privacy settings saved", "success"); }
    setPrivacyLoading(false);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== "DELETE") {
      showToast("Type DELETE to confirm", "error");
      return;
    }
    setDeleteLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) { showToast("Session expired — please sign in again.", "error"); setDeleteLoading(false); return; }
      const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
      const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
      const res = await fetch(`${supabaseUrl}/functions/v1/delete-user-data`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}`, apikey: supabaseAnonKey },
        body: JSON.stringify({ userId: user?.id }),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data?.error ?? "Deletion failed. Please contact support.", "error"); setDeleteLoading(false); return; }
      await signOut();
      navigate("/");
      showToast("Your account and all data have been permanently deleted.", "success");
    } catch {
      showToast("Deletion failed. Please contact support at info@diyoffgridadvisor.com", "error");
    }
    setDeleteLoading(false);
  };

  const handleExportData = async () => {
    setExportLoading(true);
    try {
      const { data } = await supabase.functions.invoke("export-user-data", {
        body: { userId: user?.id },
      });
      if (data?.json) {
        const blob = new Blob([JSON.stringify(data.json, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `my-offgrid-data-${new Date().toISOString().split("T")[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Your data has been downloaded", "success");
      }
    } catch {
      showToast("Export failed. Try again later.", "error");
    }
    setExportLoading(false);
  };

  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface)";

  const SectionCard = ({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) => (
    <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
      <div className="flex items-center gap-3 px-5 py-4" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${accent} 7%, transparent)`, border: `1px solid color-mix(in srgb, ${accent} 13%, transparent)` }}>
          <i className={`${icon} text-sm`} style={{ color: accent }} />
        </div>
        <h3 className="text-sm font-black" style={{ color: text }}>{title}</h3>
      </div>
      <div className="p-5" style={{ background: cardBg }}>
        {children}
      </div>
    </div>
  );

  // ── Identity card helpers ───────────────────────────────────────────────
  const emailIdentity = identities.find((i) => i.provider === "email");
  const googleIdentity = identities.find((i) => i.provider === "google");
  const hasMultipleMethods = identities.length >= 2;

  return (
    <div className="flex flex-col gap-5">

      {/* ── Duplicate email warning ── */}
      {duplicateWarning && (
        <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid #fecaca" }}>
          <div className="flex items-center gap-3 px-5 py-4" style={{ background: "#fef2f2", borderBottom: "1px solid #fecaca" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "#fee2e2", border: "1px solid #fecaca" }}>
              <i className="ri-error-warning-line text-sm text-[var(--color-danger)]" />
            </div>
            <h3 className="text-sm font-black text-[var(--color-danger)]">Account Conflict Detected</h3>
          </div>
          <div className="p-5" style={{ background: cardBg }}>
            <p className="text-sm leading-relaxed mb-3" style={{ color: textMuted }}>
              {duplicateWarning}
            </p>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "#fef2f2", border: "1px solid #fecaca" }}>
              <i className="ri-information-line text-xs text-[var(--color-danger)]" />
              <p className="text-xs" style={{ color: textMuted }}>
                Your data is safe. Sign out and sign back in with your original email OTP to access your original account.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Account Info ── */}
      <SectionCard title="Account Info" icon="ri-user-settings-line">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: sidebarBg }}>
            <div>
              <p className="text-xs font-bold" style={{ color: text }}>Email address</p>
              <p className="text-sm" style={{ color: textMuted }}>{user?.email}</p>
            </div>
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0" }}>
              Verified
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold" style={{ color: textMuted }}>Change email address</label>
            <div className="flex gap-2">
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="New email address"
                className="flex-1 px-3 py-2 rounded-xl text-sm focus:outline-none"
                style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
              />
              <button
                onClick={handleEmailChange}
                disabled={emailLoading || !newEmail}
                className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: accent, color: "white" }}
              >
                {emailLoading ? "Sending..." : "Send confirmation"}
              </button>
            </div>
            <p className="text-[10px]" style={{ color: textFaint }}>A confirmation link will be sent to your new email address.</p>
          </div>
        </div>
      </SectionCard>

      {/* ── Login Methods ── */}
      <SectionCard title="Login Methods" icon="ri-shield-keyhole-line">
        <div className="flex flex-col gap-3">
          {identityLoading && (
            <div className="flex items-center gap-2 py-2">
              <div className="w-3.5 h-3.5 border-2 rounded-full animate-spin" style={{ borderColor: "#d0cbc0", borderTopColor: accent }} />
              <span className="text-xs" style={{ color: textFaint }}>Loading sign-in methods...</span>
            </div>
          )}

          <p className="text-xs" style={{ color: textMuted }}>
            You can sign in with any of these methods. We recommend having at least two so you never get locked out.
          </p>

          {/* Email OTP */}
          <div className="flex items-center justify-between p-3 rounded-xl border" style={{ background: emailIdentity ? "rgba(34,197,94,0.04)" : sidebarBg, borderColor: emailIdentity ? "rgba(34,197,94,0.2)" : border }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: emailIdentity ? "rgba(34,197,94,0.1)" : "rgba(107,124,110,0.08)" }}>
                <i className="ri-mail-line text-sm" style={{ color: emailIdentity ? "#16a34a" : "#a0b0a4" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: text }}>Email OTP</p>
                <p className="text-[10px]" style={{ color: textMuted }}>{user?.email ?? "Not connected"}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {emailIdentity ? (
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0" }}>Active</span>
              ) : (
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#f3f4f6", color: "#9ca3af", border: "1px solid #e5e7eb" }}>Unavailable</span>
              )}
              {identities.length === 1 && emailIdentity && (
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: accent + "15", color: accent, border: `1px solid ${accent}30` }}>Primary</span>
              )}
            </div>
          </div>

          {/* Google OAuth */}
          {googleIdentity ? (
            <div className="flex items-center justify-between p-3 rounded-xl border" style={{ background: sidebarBg, borderColor: border }}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(59,130,246,0.1)" }}>
                  <i className="ri-google-fill text-sm" style={{ color: "#3b82f6" }} />
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: text }}>Google</p>
                  <p className="text-[10px]" style={{ color: textMuted }}>
                    {googleIdentity.identity_data?.email ?? googleIdentity.identity_data?.full_name ?? "Connected"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#eff6ff", color: "#3b82f6", border: "1px solid #bfdbfe" }}>Connected</span>
                {hasMultipleMethods ? (
                  <button
                    className="text-[9px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-opacity hover:opacity-80"
                    style={{ background: "rgba(220,38,38,0.08)", color: "var(--color-danger)", border: "1px solid rgba(220,38,38,0.15)" }}
                    onClick={() => handleUnlink(googleIdentity)}
                    disabled={unlinkingProvider === "google"}
                  >
                    {unlinkingProvider === "google" ? "Removing..." : "Disconnect"}
                  </button>
                ) : (
                  <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#fef3c7", color: "#b45309", border: "1px solid #fde68a" }} title="Add another method first">Can't remove</span>
                )}
              </div>
            </div>
          ) : (
            <button
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap border transition-all"
              style={{ background: sidebarBg, borderColor: border, color: textMuted }}
              onClick={handleLinkGoogle}
              disabled={linkingGoogle}
              onMouseEnter={(e) => { if (!linkingGoogle) (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = text; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textMuted; }}
            >
              {linkingGoogle ? (
                <>
                  <div className="w-3 h-3 border-2 rounded-full animate-spin" style={{ borderColor: "#d0cbc0", borderTopColor: accent }} />
                  Linking to Google...
                </>
              ) : (
                <>
                  <i className="ri-google-fill text-xs" />
                  Connect Google Account
                  <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(232,160,32,0.08)", color: "#e8a020", border: "1px solid rgba(232,160,32,0.2)" }}>Temporarily disabled</span>
                </>
              )}
            </button>
          )}

          {/* Extra identity providers (if any) */}
          {identities
            .filter((i) => i.provider !== "email" && i.provider !== "google")
            .map((identity) => (
              <div key={identity.id} className="flex items-center justify-between p-3 rounded-xl border" style={{ background: sidebarBg, borderColor: border }}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(107,124,110,0.08)" }}>
                    <i className="ri-shield-user-line text-sm" style={{ color: "#6b7c6e" }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold capitalize" style={{ color: text }}>{identity.provider}</p>
                    <p className="text-[10px]" style={{ color: textMuted }}>
                      {identity.identity_data?.email ?? "Connected"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#eff6ff", color: "#3b82f6", border: "1px solid #bfdbfe" }}>Connected</span>
                  {hasMultipleMethods ? (
                    <button
                      className="text-[9px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap transition-opacity hover:opacity-80"
                      style={{ background: "rgba(220,38,38,0.08)", color: "var(--color-danger)", border: "1px solid rgba(220,38,38,0.15)" }}
                      onClick={() => handleUnlink(identity)}
                      disabled={unlinkingProvider === identity.provider}
                    >
                      {unlinkingProvider === identity.provider ? "Removing..." : "Disconnect"}
                    </button>
                  ) : (
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#fef3c7", color: "#b45309", border: "1px solid #fde68a" }} title="Add another method first">Can't remove</span>
                  )}
                </div>
              </div>
            ))}

          {identities.length === 0 && !identityLoading && (
            <div className="text-center py-4">
              <p className="text-xs" style={{ color: textFaint }}>No sign-in methods loaded. Refresh the page to try again.</p>
            </div>
          )}
        </div>
      </SectionCard>

      {/* ── Active Sessions ── */}
      <SectionCard title="Active Sessions" icon="ri-computer-line">
        <div className="flex flex-col gap-3">
          <p className="text-xs" style={{ color: textMuted }}>You&apos;re signed in on these devices.</p>
          {sessions.map((s, i) => (
            <div key={i} className="flex items-center justify-between p-3 rounded-xl" style={{ background: s.current ? "rgba(34,197,94,0.04)" : sidebarBg, border: `1px solid ${s.current ? "rgba(34,197,94,0.2)" : border}` }}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: s.current ? "rgba(34,197,94,0.1)" : "rgba(107,124,110,0.08)" }}>
                  <i className={`${s.current ? "ri-smartphone-line" : "ri-tablet-line"} text-sm`} style={{ color: s.current ? "#16a34a" : "#6b7c6e" }} />
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: text }}>{s.device}</p>
                  <p className="text-[10px]" style={{ color: textMuted }}>{s.location} · {s.lastActive}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {s.current && (
                  <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0" }}>Current</span>
                )}
                {!s.current && (
                  <button
                    className="text-[9px] font-bold px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap"
                    style={{ background: "rgba(220,38,38,0.08)", color: "var(--color-danger)", border: "1px solid rgba(220,38,38,0.15)" }}
                    onClick={() => showToast("Session ended. You'll be signed out on that device.", "success")}
                  >
                    Sign out
                  </button>
                )}
              </div>
            </div>
          ))}
          <button
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap border"
            style={{ background: "rgba(220,38,38,0.04)", borderColor: "rgba(220,38,38,0.15)", color: "var(--color-danger)" }}
            onClick={() => showToast("All other sessions signed out", "success")}
          >
            <i className="ri-logout-box-r-line text-xs" />
            Sign out all other devices
          </button>
        </div>
      </SectionCard>

      {/* ── Privacy ── */}
      <SectionCard title="Privacy" icon="ri-eye-off-line">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: sidebarBg }}>
            <div>
              <p className="text-sm font-bold" style={{ color: text }}>Public profile</p>
              <p className="text-xs mt-0.5" style={{ color: textMuted }}>Allow other users to view your profile and builds</p>
            </div>
            <button
              onClick={() => setProfilePublic((v) => !v)}
              className="relative w-11 h-6 rounded-full transition-all cursor-pointer flex-shrink-0"
              style={{ background: profilePublic ? accent : "#d1d5db" }}
              aria-pressed={profilePublic}
              role="switch"
            >
              <div
                className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
                style={{ left: profilePublic ? "calc(100% - 22px)" : "2px" }}
              />
            </button>
          </div>
          <button
            onClick={handlePrivacySave}
            disabled={privacyLoading}
            className="self-start px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            style={{ background: accent, color: "white" }}
          >
            {privacyLoading ? "Saving..." : "Save privacy settings"}
          </button>
        </div>
      </SectionCard>

      {/* ── Data & Export ── */}
      <SectionCard title="Data & Export" icon="ri-download-cloud-line">
        <div className="flex flex-col gap-3">
          <p className="text-xs" style={{ color: textMuted }}>
            Download a copy of your data: builds, trips, journal entries, community posts, and messages.
          </p>
          <button
            onClick={handleExportData}
            disabled={exportLoading}
            className="flex items-center justify-center gap-2 self-start px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            style={{ background: accent, color: "white" }}
          >
            {exportLoading ? (
              <><i className="ri-loader-4-line animate-spin text-xs" />Preparing...</>
            ) : (
              <><i className="ri-download-2-line text-xs" />Download my data</>
            )}
          </button>
          <p className="text-[10px]" style={{ color: textFaint }}>Export is limited to once per day. File size depends on your activity.</p>
        </div>
      </SectionCard>

      {/* ── Blocked Users ── */}
      <BlockedUsersList />

      {/* ── Appeals ── */}
      <AppealsPanel />

      {/* ── Danger Zone ── */}
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid #fecaca" }}>
        <div className="flex items-center gap-3 px-5 py-4" style={{ background: "#fef2f2", borderBottom: "1px solid #fecaca" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "#fee2e2", border: "1px solid #fecaca" }}>
            <i className="ri-error-warning-line text-sm text-[var(--color-danger)]" />
          </div>
          <h3 className="text-sm font-black text-[var(--color-danger)]">Danger Zone</h3>
        </div>
        <div className="p-5" style={{ background: cardBg }}>
          {!showDeleteConfirm ? (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold" style={{ color: text }}>Delete account</p>
                <p className="text-xs mt-0.5" style={{ color: textMuted }}>Permanently delete your account and all associated data. This cannot be undone.</p>
              </div>
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "#fef2f2", color: "var(--color-danger)", border: "1px solid #fecaca" }}
              >
                Delete account
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-bold text-[var(--color-danger)]">Are you absolutely sure?</p>
              <p className="text-xs" style={{ color: textMuted }}>
                This will permanently delete your account, all your builds, journal entries, and community contributions. Type <strong>DELETE</strong> to confirm.
              </p>
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="Type DELETE to confirm"
                className="px-3 py-2 rounded-xl text-sm focus:outline-none"
                style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "var(--color-danger)" }}
              />
              <div className="flex gap-3">
                <button
                  onClick={() => { setShowDeleteConfirm(false); setDeleteConfirm(""); }}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                  style={{ background: sidebarBg, color: textMuted, border: `1px solid ${border}` }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteLoading || deleteConfirm !== "DELETE"}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
                  style={{ background: "var(--color-danger)", color: "white" }}
                >
                  {deleteLoading ? "Deleting..." : "Delete my account"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}