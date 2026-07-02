import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import { usePageHelp } from "@/contexts/PageHelpContext";
import { usePalette } from "@/hooks/usePalette";
import { useGlobalLayout } from "@/contexts/GlobalLayoutContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useOffloadCount } from "@/hooks/useOffloadCount";
import { getBucketForRoute } from "@/lib/bucketRegistry";
import { supabase } from "@/lib/supabase";


import MobileNavMenu from "@/components/feature/MobileNavMenu";
import UnifiedNotificationBell from "@/components/feature/UnifiedNotificationBell";
import PageHelpDrawer from "@/components/feature/PageHelpDrawer";
import LoginModal from "@/components/feature/LoginModal";
import OffloadCaptureModal from "@/components/feature/OffloadCaptureModal";
import UserMenuDashboard from "@/components/feature/UserMenuDashboard";
import TesterToolbar from "@/components/feature/TesterToolbar";

export default function UtilityTopBar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [offloadOpen, setOffloadOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [submissionSummary, setSubmissionSummary] = useState({ pending: 0, hasResponse: false });
  const offloadBreakdown = useOffloadCount();
  const offloadCount = offloadBreakdown.inbox;

  const palette = usePalette();
  const accent = palette.primary;
  const { user, profile, authReady, signOut } = useAuth();
  const { openWatt } = useWatt();
  const { helpContent, helpColor, drawerOpen, openDrawer, closeDrawer } = usePageHelp();
  const { toggleMobileSidebar } = useGlobalLayout();
  const location = useLocation();
  const userMenuRef = useRef<HTMLDivElement>(null);

  const isLoggedIn = !!user;
  const { activeRigId } = useActiveRig();
  const activeBucket = getBucketForRoute(location.pathname);

  // Scroll tracking for frosted glass
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Submission badge (logged-in only)
  useEffect(() => {
    if (!user?.id || !authReady) return;
    Promise.all([
      supabase.from("brand_requests").select("status,admin_notes").eq("submitted_by", user.id),
      supabase.from("product_requests").select("status,admin_notes").eq("user_id", user.id),
    ]).then(([b, p]) => {
      const all = [...(b.data ?? []), ...(p.data ?? [])] as { status: string; admin_notes: string | null }[];
      setSubmissionSummary({
        pending: all.filter((r) => r.status === "pending").length,
        hasResponse: all.some((r) => r.status !== "pending" && r.admin_notes),
      });
    }).catch(() => {});
  }, [user?.id, authReady]);

  // Listen for sidebar badge click → open offload modal
  useEffect(() => {
    const handler = () => setOffloadOpen(true);
    window.addEventListener("offgrid:sidebar-open-offload", handler);
    return () => window.removeEventListener("offgrid:sidebar-open-offload", handler);
  }, []);

  // Close user menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    if (userMenuOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [userMenuOpen]);

  // Keyboard shortcuts (NO 'c' handler — that lives in App.tsx to avoid double-open)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  const handleSignOutClick = () => { setUserMenuOpen(false); setSignOutConfirmOpen(true); };
  const handleSignOutConfirm = async () => {
    setSigningOut(true);
    sessionStorage.setItem("just_signed_out", "1");
    await signOut();
    setSignOutConfirmOpen(false);
    setSigningOut(false);
  };

  const T = {
    accent,
    bg: "var(--color-surface-muted)",
    border: "var(--color-border-light)",
    text: "var(--color-ink)",
    textMuted: "var(--color-ink-muted)",
    textFaint: "var(--color-ink-faint)",
  };

  const myRigUrl = isLoggedIn && activeRigId ? `/rigs/${activeRigId}` : "/rigs";

  const bucketLinks = [
    { label: "My Rig", to: myRigUrl, bucketId: "myRig" as const },
    { label: "Rig Build", to: "/project-hub", bucketId: "projects" as const },
    { label: "On the Road", to: "/travel-hub", bucketId: "onTheRoad" as const },
    { label: "Community", to: "/community-hub", bucketId: "community" as const },
    { label: "Learn", to: "/learn-hub", bucketId: "learn" as const },
    { label: "Support", to: "/support-hub", bucketId: "support" as const },
    { label: "Offload", to: "/offload", bucketId: "offload" as const },
  ];

  return (
    <>
      {/* Skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[9999] focus:px-4 focus:py-2 focus:rounded-xl focus:text-sm focus:font-bold focus:text-white focus:outline-none"
        style={{ background: T.accent }}
      >
        Skip to main content
      </a>

      {/* Accent hairline */}
      <div className="fixed top-0 left-0 w-full z-[101] h-[2px] pointer-events-none" style={{ background: T.accent, opacity: 0.4 }} />

      {/* ── Top bar ── */}
      <header
        className="fixed top-[2px] left-0 right-0 z-[100] h-14 flex items-center transition-all duration-200"
        style={{
          background: scrolled ? "rgba(248, 247, 244, 0.92)" : "rgba(248, 247, 244, 0.6)",
          backdropFilter: scrolled ? "blur(12px) saturate(1.1)" : "blur(8px)",
          WebkitBackdropFilter: scrolled ? "blur(12px) saturate(1.1)" : "blur(8px)",
          borderBottom: `1px solid ${scrolled ? T.border : "transparent"}`,
          boxShadow: scrolled ? "0 1px 3px rgba(28, 43, 30, 0.04)" : "none",
        }}
      >
        <div className="w-full px-3 md:px-5 flex items-center gap-3">

          {/* ── Left: hamburger + logo ── */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Hamburger (mobile) */}
            <button
              onClick={() => {
                if (isLoggedIn) {
                  toggleMobileSidebar();
                } else {
                  setMobileMenuOpen(true);
                }
              }}
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl cursor-pointer active:scale-95 transition-transform flex-shrink-0"
              style={{ color: T.textMuted, background: "var(--color-surface-muted)" }}
              aria-label="Open navigation"
            >
              <i className="ri-menu-3-line text-lg" />
            </button>

            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 cursor-pointer flex-shrink-0">
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-transform duration-200 hover:scale-105"
                style={{ background: T.accent }}
              >
                <i className="ri-leaf-line text-white text-xs" />
              </div>
              {/* Show text for guests always; logged-in only on mobile */}
              <span
                className={`font-bold text-sm whitespace-nowrap tracking-wide ${isLoggedIn ? "hidden sm:hidden md:hidden lg:block" : "hidden sm:block"}`}
                style={{ color: T.text }}
              >
                DIY Off-Grid Advisor
              </span>
            </Link>
          </div>

          {/* ── Center: 4 bucket pillars ── */}
          <div className="hidden md:flex flex-1 items-center justify-center gap-1">
            {bucketLinks.map((link) => {
              const isActive = activeBucket === link.bucketId;
              return (
                <Link
                  key={link.bucketId}
                  to={link.to}
                  className="px-3 py-1.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
                  style={{
                    color: isActive ? T.accent : T.textMuted,
                    background: isActive ? `${T.accent}08` : "transparent",
                    border: `1px solid ${isActive ? T.accent + "20" : "transparent"}`,
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) (e.currentTarget as HTMLElement).style.background = `${T.accent}04`;
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) (e.currentTarget as HTMLElement).style.background = "transparent";
                  }}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          {/* ── Right: utility + auth ── */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Ask Watt */}
            <button
              onClick={() => openWatt()}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap"
              style={{ background: `${T.accent}10`, border: `1px solid ${T.accent}25`, color: T.accent }}
              title="Ask Watt — your AI build companion"
            >
              <i className="ri-robot-2-line text-sm" />
              <span className="text-xs font-semibold hidden md:block">Ask Watt</span>
            </button>

            {/* Offload */}
            <button
              onClick={() => setOffloadOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer relative whitespace-nowrap"
              style={{ border: `1px solid ${T.border}`, color: T.textMuted, background: "transparent" }}
              title="Offload — get it out of your head (C)"
            >
              <i className="ri-brain-line text-sm" />
              <span className="text-xs hidden lg:block">Offload</span>
              {offloadCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white"
                  style={{ background: "var(--color-danger)", border: "2px solid white" }}
                >
                  {offloadCount > 9 ? "9+" : offloadCount}
                </span>
              )}
            </button>

            <TesterToolbar />

            {isLoggedIn ? (
              <>
                {user && !authReady ? (
                  <div className="w-6 h-6 rounded-full animate-pulse" style={{ background: `${T.accent}20` }} />
                ) : (
                  <>
                    <UnifiedNotificationBell />

                    {/* User avatar dropdown */}
                    <div className="relative" ref={userMenuRef}>
                      <button
                        onClick={() => setUserMenuOpen((v) => !v)}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-xl transition-all cursor-pointer"
                        style={{ border: `1px solid ${userMenuOpen ? T.accent + "40" : "transparent"}`, background: userMenuOpen ? `${T.accent}06` : "transparent" }}
                      >
                        <div className="relative flex-shrink-0">
                          {profile?.avatar_url ? (
                            <img src={profile.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                          ) : (
                            <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: `${T.accent}20` }}>
                              <i className="ri-user-line text-[10px]" style={{ color: T.accent }} />
                            </div>
                          )}
                          {submissionSummary.hasResponse && (
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full border-2 border-white" style={{ background: T.accent }} />
                          )}
                        </div>
                        <span className="hidden lg:block text-xs font-semibold leading-tight max-w-[100px] truncate" style={{ color: T.text }}>
                          {profile?.display_name ?? user?.email?.split("@")[0]}
                        </span>
                        <i className="ri-arrow-down-s-line text-xs hidden lg:block flex-shrink-0" style={{ color: T.textFaint }} />
                      </button>

                      {userMenuOpen && (
                        <UserMenuDashboard
                          open={userMenuOpen}
                          onClose={() => setUserMenuOpen(false)}
                          onSignOut={handleSignOutClick}
                          submissionSummary={submissionSummary}
                        />
                      )}
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="text-sm font-medium px-3 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap hidden sm:block"
                  style={{ color: T.textMuted, border: `1px solid ${T.border}` }}
                >
                  Sign in
                </Link>
                <Link
                  to="/auth?intent=signup"
                  className="text-sm font-bold px-3 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                  style={{ background: T.accent, color: "#ffffff" }}
                >
                  Join free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Modals & drawers ── */}
      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
      <OffloadCaptureModal open={offloadOpen} onClose={() => setOffloadOpen(false)} />
      {helpContent && <PageHelpDrawer open={drawerOpen} onClose={closeDrawer} content={helpContent} />}

      {/* Guest mobile nav */}
      {!isLoggedIn && (
        <MobileNavMenu
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          onOpenLogin={() => setLoginOpen(true)}
          onOpenOffload={() => setOffloadOpen(true)}
          accent={T.accent}
        />
      )}

      {/* Sign out confirm */}
      {signOutConfirmOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center"
          style={{ background: "rgba(28,43,12,0.5)", backdropFilter: "blur(4px)" }}
          onClick={(e) => { if (e.target === e.currentTarget) setSignOutConfirmOpen(false); }}
        >
          <div className="rounded-2xl w-full max-w-sm mx-4 overflow-hidden" style={{ background: "white", border: `1px solid ${T.border}` }}>
            <div className="px-6 pt-6 pb-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl mb-4" style={{ background: `${T.accent}10` }}>
                <i className="ri-logout-box-line text-xl" style={{ color: T.accent }} />
              </div>
              <h3 className="font-bold text-lg mb-1" style={{ color: T.text }}>Sign out?</h3>
              <p className="text-sm leading-relaxed" style={{ color: T.textMuted }}>
                You&apos;ll need to sign in again to access your saved setups and cloud sync.
              </p>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button
                onClick={() => setSignOutConfirmOpen(false)}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
                style={{ border: `1px solid ${T.border}`, color: T.textMuted }}
              >
                Cancel
              </button>
              <button
                onClick={handleSignOutConfirm}
                disabled={signingOut}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer whitespace-nowrap disabled:opacity-60 flex items-center justify-center gap-2"
                style={{ background: T.accent }}
              >
                {signingOut ? (
                  <><div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />Signing out...</>
                ) : (
                  "Sign out"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}