import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminView } from "@/contexts/AdminViewContext";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { FileBugModal } from "@/pages/testing/components/FileBugModal";

interface TestAccount {
  id: string;
  email: string;
  display_name: string | null;
  role: string;
}

const AUTH_GATE_KEY = "auth_gate_dismissed";
const ONBOARDING_KEY = "onboarding_completed";
const TOUR_KEY = "onboarding_tour_done";
const WIZARD_DRAFT_KEY = "wizard_draft";

const SIMULATE_ROLES = [
  { id: "free",      label: "Scout (Free)",    icon: "ri-user-line",         color: "#a0b0a4" },
  { id: "builder",   label: "Builder",          icon: "ri-hammer-line",       color: "#f97316" },
  { id: "traveller", label: "Traveller",        icon: "ri-road-map-line",     color: "#eab308" },
  { id: "vanlifer",  label: "Vanlifer",         icon: "ri-caravan-line",      color: "#22c55e" },
  { id: "fleet",     label: "Fleet",            icon: "ri-group-2-line",      color: "#a78bfa" },
] as const;

type SimulateRoleId = (typeof SIMULATE_ROLES)[number]["id"];

type ToolbarSection = "session" | "accounts" | "simulate" | "resets";

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).catch(() => {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  });
}

function useSessionTimer(active: boolean) {
  const [seconds, setSeconds] = useState(0);
  const startRef = useRef(Date.now());

  useEffect(() => {
    if (!active) return;
    startRef.current = Date.now();
    const interval = setInterval(() => {
      setSeconds(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [active]);

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function TesterToolbar() {
  const { user, profile, signOut } = useAuth();
  const { viewedUser, setViewedUser, clearViewedUser, isViewingAs } = useAdminView();
  const palette = usePalette();
  const navigate = useNavigate();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<ToolbarSection>("session");
  const [testAccounts, setTestAccounts] = useState<TestAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showFileBug, setShowFileBug] = useState(false);
  const [simulatedRole, setSimulatedRole] = useState<SimulateRoleId | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const sessionTimer = useSessionTimer(!!user);

  const isAdmin = profile?.role === "admin";
  const isTester = isAdmin || (profile?.roles ?? []).includes("tester");

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }, []);

  const fetchTestAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    const { data } = await supabase
      .from("profiles")
      .select("id, email, display_name, role")
      .eq("role", "test_acc")
      .order("display_name", { ascending: true });
    setTestAccounts((data as TestAccount[]) ?? []);
    setLoadingAccounts(false);
  }, []);

  useEffect(() => {
    if (open && activeSection === "accounts") fetchTestAccounts();
  }, [open, activeSection, fetchTestAccounts]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Apply simulated role via AdminViewContext
  useEffect(() => {
    if (!simulatedRole) {
      if (isViewingAs && viewedUser?.id === "simulate") clearViewedUser();
      return;
    }
    setViewedUser({
      id: "simulate",
      email: user?.email ?? "",
      display_name: profile?.display_name ?? null,
      role: simulatedRole,
    });
  }, [simulatedRole]);

  if (!user || !isTester) return null;

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleResetAuthGate = () => {
    localStorage.removeItem(AUTH_GATE_KEY);
    showToast("Auth gate reset — will show on next visit");
  };

  const handleResetOnboarding = () => {
    localStorage.removeItem(ONBOARDING_KEY);
    localStorage.removeItem(TOUR_KEY);
    localStorage.removeItem(WIZARD_DRAFT_KEY);
    if (user?.id) {
      supabase.from("profiles").update({ onboarding_completed: false }).eq("id", user.id).then(() => {});
    }
    showToast("Onboarding state reset");
  };

  const handleClearLocalStorage = () => {
    if (!window.confirm("Clear ALL local storage? This will reset all local state including preferences.")) return;
    localStorage.clear();
    showToast("Local storage cleared — refreshing...");
    setTimeout(() => window.location.reload(), 1000);
  };

  const handleCopyUserId = () => {
    if (!user?.id) return;
    copyToClipboard(user.id);
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 2000);
  };

  const handleCopyBugReport = () => {
    const report = [
      `[Bug Report]`,
      `URL: ${window.location.href}`,
      `Path: ${location.pathname}`,
      `Role: ${profile?.role ?? "unknown"}${simulatedRole ? ` (simulating: ${simulatedRole})` : ""}`,
      `Extra roles: ${(profile?.roles ?? []).join(", ") || "none"}`,
      `Browser: ${navigator.userAgent}`,
      `Screen: ${window.screen.width}x${window.screen.height}`,
      `Timestamp: ${new Date().toISOString()}`,
      ``,
      `Description: [add here]`,
      `Steps to reproduce: [add here]`,
    ].join("\n");
    copyToClipboard(report);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2500);
    showToast("Bug report template copied!");
  };

  const handleSignOutForSwitch = async () => {
    setOpen(false);
    await signOut();
  };

  const handleSimulateRole = (roleId: SimulateRoleId | null) => {
    setSimulatedRole(roleId);
    if (roleId) {
      showToast(`Now viewing as ${SIMULATE_ROLES.find((r) => r.id === roleId)?.label ?? roleId}`);
    } else {
      clearViewedUser();
      showToast("Simulation cleared — back to your real role");
    }
  };

  // ── Render sections ────────────────────────────────────────────────────────

  const sections: { id: ToolbarSection; label: string; icon: string }[] = [
    { id: "session",  label: "Session",  icon: "ri-user-3-line" },
    { id: "accounts", label: "Accounts", icon: "ri-switch-line" },
    { id: "simulate", label: "Simulate", icon: "ri-eye-line" },
    { id: "resets",   label: "Resets",   icon: "ri-restart-line" },
  ];

  const renderSession = () => (
    <div className="flex flex-col gap-0">
      {/* Current identity */}
      <div className="px-4 py-3" style={{ borderBottom: `1px solid ${border}` }}>
        <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: textFaint }}>Current Session</p>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md truncate max-w-[180px]" style={{ background: `${accent}08`, color: textMuted, border: `1px solid ${border}` }}>
            {user?.email}
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${accent}12`, color: accent }}>
            {profile?.role ?? "unknown"}
          </span>
          {(profile?.roles ?? []).map((r) => (
            <span key={r} className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold" style={{ background: "#f0ece4", color: textMuted }}>
              +{r}
            </span>
          ))}
        </div>

        {/* Simulated role indicator */}
        {simulatedRole && (
          <div className="mt-2 flex items-center gap-2 px-2.5 py-1.5 rounded-xl" style={{ background: `${accent}10`, border: `1px solid ${accent}25` }}>
            <i className="ri-eye-line text-xs" style={{ color: accent }} />
            <p className="text-[10px] font-bold flex-1" style={{ color: accent }}>
              Simulating: {SIMULATE_ROLES.find((r) => r.id === simulatedRole)?.label}
            </p>
            <button
              onClick={() => handleSimulateRole(null)}
              className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ color: accent }}
            >
              Clear
            </button>
          </div>
        )}

        {/* Session timer */}
        <div className="flex items-center gap-3 mt-2">
          <div className="flex items-center gap-1.5">
            <i className="ri-time-line text-[10px]" style={{ color: textFaint }} />
            <span className="text-[10px]" style={{ color: textFaint }}>Session: <strong style={{ color: textMuted }}>{sessionTimer}</strong></span>
          </div>
        </div>

        {/* Current page path */}
        <div className="flex items-center gap-1.5 mt-1.5 px-2 py-1.5 rounded-lg" style={{ background: "#f8f6f1", border: `1px solid ${border}` }}>
          <i className="ri-map-pin-2-line text-[10px] flex-shrink-0" style={{ color: textFaint }} />
          <span className="text-[10px] font-mono flex-1 truncate" style={{ color: textMuted }}>{location.pathname}</span>
          <button
            onClick={() => { copyToClipboard(window.location.href); showToast("URL copied!"); }}
            className="flex-shrink-0 cursor-pointer"
            style={{ color: textFaint }}
          >
            <i className="ri-clipboard-line text-[10px]" />
          </button>
        </div>

        {/* Copy user ID */}
        <button
          onClick={handleCopyUserId}
          className="mt-2 flex items-center gap-1.5 text-[10px] cursor-pointer transition-colors"
          style={{ color: copiedUid ? accent : textMuted }}
        >
          <i className={`${copiedUid ? "ri-checkbox-circle-line" : "ri-clipboard-line"} text-xs`} />
          {copiedUid ? "Copied!" : `Copy user ID: ${user?.id?.slice(0, 12)}…`}
        </button>
      </div>

      {/* Quick actions */}
      <div className="px-4 py-3">
        <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: textFaint }}>Quick Actions</p>
        <div className="flex flex-col gap-1.5">
          {/* Go to Testing Hub */}
          <button
            onClick={() => { navigate("/testing"); setOpen(false); }}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer"
            style={{ border: `1px solid ${border}`, background: "transparent" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}06`; (e.currentTarget as HTMLElement).style.borderColor = `${accent}30`; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.borderColor = border; }}
          >
            <i className="ri-test-tube-line text-sm flex-shrink-0" style={{ color: accent }} />
            <div className="min-w-0">
              <p className="text-xs font-semibold" style={{ color: text }}>Go to Testing Hub</p>
              <p className="text-[10px]" style={{ color: textMuted }}>Test queue, UX tasks, feature coverage</p>
            </div>
            <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: textFaint }} />
          </button>

          {/* Report a bug */}
          <button
            onClick={() => { setShowFileBug(true); setOpen(false); }}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer"
            style={{ border: `1px solid ${border}`, background: "transparent" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.04)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(239,68,68,0.25)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.borderColor = border; }}
          >
            <i className="ri-bug-line text-sm flex-shrink-0 text-[var(--color-danger)]" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--color-danger)]">Report a Bug</p>
              <p className="text-[10px]" style={{ color: textMuted }}>Pre-filled with current page URL</p>
            </div>
            <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: textFaint }} />
          </button>

          {/* Copy bug report */}
          <button
            onClick={handleCopyBugReport}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer"
            style={{ border: `1px solid ${border}`, background: "transparent" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}06`; (e.currentTarget as HTMLElement).style.borderColor = `${accent}30`; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.borderColor = border; }}
          >
            <i className={`${copiedReport ? "ri-checkbox-circle-line" : "ri-file-copy-line"} text-sm flex-shrink-0`} style={{ color: copiedReport ? accent : textMuted }} />
            <div className="min-w-0">
              <p className="text-xs font-semibold" style={{ color: copiedReport ? accent : text }}>
                {copiedReport ? "Copied!" : "Copy Bug Report Template"}
              </p>
              <p className="text-[10px]" style={{ color: textMuted }}>URL, role, browser, screen, timestamp</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );

  const renderAccounts = () => (
    <div className="px-4 py-3">
      <p className="text-[9px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>
        Test Accounts
      </p>
      <p className="text-[10px] mb-3" style={{ color: textMuted }}>Sign out, then sign in as one of these accounts</p>
      {loadingAccounts ? (
        <div className="flex items-center gap-2 py-2">
          <div className="w-3.5 h-3.5 border border-t-transparent rounded-full animate-spin" style={{ borderColor: `${accent}50`, borderTopColor: accent }} />
          <span className="text-xs" style={{ color: textMuted }}>Loading test accounts...</span>
        </div>
      ) : testAccounts.length === 0 ? (
        <div className="py-3 text-center rounded-xl" style={{ background: "#f8f6f1", border: `1px solid ${border}` }}>
          <p className="text-xs" style={{ color: textMuted }}>No test accounts found</p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>
            Assign <code className="bg-gray-100 px-1 rounded">test_acc</code> role in Admin → Users
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 mb-3">
          {testAccounts.map((acc) => (
            <div
              key={acc.id}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl"
              style={{ background: "#faf9f7", border: `1px solid ${border}` }}
            >
              <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-[11px] font-bold text-white" style={{ background: accent }}>
                {(acc.display_name ?? acc.email).charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: text }}>{acc.display_name ?? acc.email.split("@")[0]}</p>
                <p className="text-[10px] truncate" style={{ color: textMuted }}>{acc.email}</p>
              </div>
              <button
                onClick={() => { copyToClipboard(acc.email); showToast(`Email copied: ${acc.email}`); }}
                title="Copy email"
                className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0 transition-colors"
                style={{ color: textMuted }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; }}
              >
                <i className="ri-clipboard-line text-xs" />
              </button>
            </div>
          ))}
        </div>
      )}
      <button
        onClick={handleSignOutForSwitch}
        className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
        style={{ border: `1px solid ${border}`, color: textMuted, background: "transparent" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}08`; (e.currentTarget as HTMLElement).style.color = accent; (e.currentTarget as HTMLElement).style.borderColor = `${accent}40`; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = textMuted; (e.currentTarget as HTMLElement).style.borderColor = border; }}
      >
        <i className="ri-logout-box-line text-xs" />
        Sign out to switch account
      </button>
    </div>
  );

  const renderSimulate = () => (
    <div className="px-4 py-3">
      <p className="text-[9px] font-black uppercase tracking-widest mb-1" style={{ color: textFaint }}>Simulate Role</p>
      <p className="text-[10px] mb-3" style={{ color: textMuted }}>
        View the app as a different subscription tier without switching accounts. Your data and actions are still as yourself.
      </p>
      <div className="flex flex-col gap-1.5">
        {/* Clear simulation option */}
        <button
          onClick={() => handleSimulateRole(null)}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer"
          style={{
            border: `1px solid ${!simulatedRole ? accent : border}`,
            background: !simulatedRole ? `${accent}08` : "transparent",
          }}
          onMouseEnter={(e) => { if (simulatedRole) { (e.currentTarget as HTMLElement).style.background = `${accent}06`; (e.currentTarget as HTMLElement).style.borderColor = `${accent}30`; } }}
          onMouseLeave={(e) => { if (simulatedRole) { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.borderColor = border; } }}
        >
          <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: !simulatedRole ? `${accent}15` : "#f0ece4" }}>
            <i className="ri-user-settings-line text-xs" style={{ color: !simulatedRole ? accent : textFaint }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: !simulatedRole ? accent : text }}>My Real Role</p>
            <p className="text-[10px]" style={{ color: textMuted }}>{profile?.role ?? "unknown"} — no simulation</p>
          </div>
          {!simulatedRole && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: accent }} />}
        </button>

        {SIMULATE_ROLES.map((r) => {
          const isActive = simulatedRole === r.id;
          return (
            <button
              key={r.id}
              onClick={() => handleSimulateRole(r.id)}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer"
              style={{
                border: `1px solid ${isActive ? r.color + "40" : border}`,
                background: isActive ? `${r.color}08` : "transparent",
              }}
              onMouseEnter={(e) => { if (!isActive) { (e.currentTarget as HTMLElement).style.background = `${r.color}05`; (e.currentTarget as HTMLElement).style.borderColor = `${r.color}30`; } }}
              onMouseLeave={(e) => { if (!isActive) { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.borderColor = border; } }}
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${r.color}15` }}>
                <i className={`${r.icon} text-xs`} style={{ color: r.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold" style={{ color: isActive ? r.color : text }}>{r.label}</p>
                <p className="text-[10px]" style={{ color: textMuted }}>
                  {r.id === "free" && "No paid features — Scout experience"}
                  {r.id === "builder" && "Build tools, wizard, health score"}
                  {r.id === "traveller" && "Monitoring, morning briefing, campsites"}
                  {r.id === "vanlifer" && "Full-time van life tier — all features"}
                  {r.id === "fleet" && "Installer / multi-rig / client management"}
                </p>
              </div>
              {isActive && <i className="ri-check-line text-sm flex-shrink-0" style={{ color: r.color }} />}
            </button>
          );
        })}
      </div>

      {simulatedRole && (
        <div className="mt-3 px-3 py-2.5 rounded-xl" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
          <p className="text-[10px]" style={{ color: accent }}>
            <i className="ri-information-line mr-1" />
            Tier gates and feature visibility are now showing as <strong>{SIMULATE_ROLES.find((r) => r.id === simulatedRole)?.label}</strong>. Your writes/saves still use your real account.
          </p>
        </div>
      )}
    </div>
  );

  const renderResets = () => (
    <div className="px-4 py-3">
      <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: textFaint }}>State Resets</p>
      <div className="flex flex-col gap-1.5">
        {[
          {
            icon: "ri-shield-keyhole-line",
            label: "Reset Auth Gate",
            sub: "Shows the auth prompt again on next visit",
            action: handleResetAuthGate,
            danger: false,
          },
          {
            icon: "ri-restart-line",
            label: "Reset Onboarding",
            sub: "Clears wizard + tour + onboarding DB flag",
            action: handleResetOnboarding,
            danger: false,
          },
          {
            icon: "ri-delete-bin-6-line",
            label: "Clear All Local Storage",
            sub: "Nuclear option — reloads the page after",
            action: handleClearLocalStorage,
            danger: true,
          },
        ].map((item) => (
          <button
            key={item.label}
            onClick={item.action}
            className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer"
            style={{ border: `1px solid ${border}`, background: "transparent" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = item.danger ? "rgba(239,68,68,0.06)" : `${accent}06`;
              (e.currentTarget as HTMLElement).style.borderColor = item.danger ? "rgba(239,68,68,0.3)" : `${accent}30`;
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "transparent";
              (e.currentTarget as HTMLElement).style.borderColor = border;
            }}
          >
            <i className={`${item.icon} text-sm flex-shrink-0 mt-0.5`} style={{ color: item.danger ? "#ef4444" : accent }} />
            <div className="min-w-0">
              <p className="text-xs font-semibold" style={{ color: item.danger ? "#ef4444" : text }}>{item.label}</p>
              <p className="text-[10px] mt-0.5" style={{ color: textMuted }}>{item.sub}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative" ref={containerRef}>
      {/* Toast */}
      {toast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] px-4 py-2.5 rounded-full text-xs font-bold text-white pointer-events-none"
          style={{ background: accent }}
        >
          {toast}
        </div>
      )}

      {/* Trigger button */}
      <button
        onClick={() => setOpen((v) => !v)}
        title="Tester Toolbar"
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
        style={{
          border: `1px solid ${simulatedRole ? accent + "60" : open ? accent + "50" : border}`,
          color: open || simulatedRole ? accent : textMuted,
          background: open || simulatedRole ? `${accent}08` : "transparent",
        }}
        onMouseEnter={(e) => {
          if (!open && !simulatedRole) {
            (e.currentTarget as HTMLElement).style.background = `${accent}06`;
            (e.currentTarget as HTMLElement).style.color = text;
          }
        }}
        onMouseLeave={(e) => {
          if (!open && !simulatedRole) {
            (e.currentTarget as HTMLElement).style.background = "transparent";
            (e.currentTarget as HTMLElement).style.color = textMuted;
          }
        }}
      >
        <i className={`${simulatedRole ? "ri-eye-line" : "ri-test-tube-line"} text-xs`} />
        <span className="hidden lg:inline">{simulatedRole ? SIMULATE_ROLES.find((r) => r.id === simulatedRole)?.label ?? "Test" : "Test"}</span>
        {simulatedRole && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 animate-pulse" style={{ background: accent }} />}
        <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown panel */}
      {open && (
        <div
          className="absolute right-0 top-[calc(100%+8px)] w-[340px] rounded-2xl overflow-hidden z-[200]"
          style={{ background: "white", border: `1px solid ${border}` }}
        >
          {/* Header */}
          <div className="px-4 py-3 flex items-center gap-2.5" style={{ borderBottom: `1px solid ${border}`, background: `${accent}06` }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
              <i className="ri-test-tube-line text-xs" style={{ color: accent }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: text }}>Tester Toolbar</p>
              <p className="text-[10px]" style={{ color: textMuted }}>
                {profile?.display_name ?? user?.email?.split("@")[0]} &middot; {isAdmin ? "Admin" : "Tester"} &middot; {sessionTimer}
              </p>
            </div>
            <button onClick={() => setOpen(false)} className="w-6 h-6 flex items-center justify-center cursor-pointer" style={{ color: textMuted }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Section tabs */}
          <div className="flex" style={{ borderBottom: `1px solid ${border}`, background: "#faf9f7" }}>
            {sections.map((s) => {
              const isActive = activeSection === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => { setActiveSection(s.id); if (s.id === "accounts") fetchTestAccounts(); }}
                  className="flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[9px] font-bold uppercase tracking-wide transition-all cursor-pointer whitespace-nowrap"
                  style={isActive
                    ? { color: accent, borderBottom: `2px solid ${accent}`, background: `${accent}06` }
                    : { color: textFaint, borderBottom: "2px solid transparent" }
                  }
                >
                  <i className={`${s.icon} text-sm`} />
                  {s.label}
                </button>
              );
            })}
          </div>

          {/* Section content — scrollable */}
          <div className="overflow-y-auto" style={{ maxHeight: "420px" }}>
            {activeSection === "session" && renderSession()}
            {activeSection === "accounts" && renderAccounts()}
            {activeSection === "simulate" && renderSimulate()}
            {activeSection === "resets" && renderResets()}
          </div>
        </div>
      )}

      {/* Quick bug file modal — shown from outside the dropdown */}
      {showFileBug && (
        <FileBugModal
          onClose={() => setShowFileBug(false)}
          onSubmitted={() => showToast("Bug filed — visible in Testing Hub → Bug Reports")}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
          initialUrl={window.location.href}
          initialPath={location.pathname}
        />
      )}
    </div>
  );
}
