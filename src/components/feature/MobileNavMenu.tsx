import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { usePwaInstall } from "@/hooks/usePwaInstall";

interface MobileNavMenuProps {
  open: boolean;
  onClose: () => void;
  onOpenLogin: () => void;
  onOpenOffload: () => void;
  accent: string;
}

interface NavItem {
  to: string;
  icon: string;
  label: string;
  sub: string;
  accent?: string;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-black uppercase tracking-widest px-1 mb-2 mt-4 first:mt-0" style={{ color: "var(--color-ink-faint)" }}>
      {children}
    </p>
  );
}

function NavRow({ item, onClick, accent }: { item: NavItem; onClick: () => void; accent: string }) {
  const color = item.accent ?? accent;
  return (
    <Link
      to={item.to}
      onClick={onClick}
      className="flex items-center gap-3 px-3 py-3 rounded-xl transition-colors cursor-pointer active:scale-[0.98]"
      style={{ color: "var(--color-ink)" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${color}08`; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
    >
      <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${color}10` }}>
        <i className={`${item.icon} text-sm`} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{item.label}</p>
        <p className="text-[11px] leading-tight" style={{ color: "var(--color-ink-faint)" }}>{item.sub}</p>
      </div>
      <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
    </Link>
  );
}

export default function MobileNavMenu({ open, onClose, onOpenLogin, onOpenOffload, accent }: MobileNavMenuProps) {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const palette = usePalette();
  const { canInstall, promptInstall, installed } = usePwaInstall();
  const [pwaJustInstalled, setPwaJustInstalled] = useState(false);

  const isLoggedIn = !!user;

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const handlePwaInstall = async () => {
    const ok = await promptInstall();
    if (ok) setPwaJustInstalled(true);
  };

  const handleSignOut = async () => {
    onClose();
    await signOut();
    navigate("/");
  };

  const guestPrimary: NavItem[] = [
    { to: "/rigs", icon: "ri-tools-line", label: "My Rig", sub: "Plan, size, wire & monitor your build", accent: palette.primary },
    { to: "/travel-hub", icon: "ri-route-line", label: "On the Road", sub: "Campsites, trips, solar forecasts", accent: palette.premium },
    { to: "/community-hub", icon: "ri-group-line", label: "Community", sub: "Q&A, rigs, gear, events", accent: palette.connect },
    { to: "/learn-hub", icon: "ri-book-open-line", label: "Learn", sub: "Electrical 101, guides & glossary", accent: palette.learn },
  ];

  const loggedPrimary: NavItem[] = [
    { to: "/rigs", icon: "ri-tools-line", label: "My Rigs", sub: "Dashboard, systems, monitoring", accent: palette.primary },
    { to: "/rigs", icon: "ri-plug-2-line", label: "Load Planner", sub: "Size your loads and system", accent: palette.build },
    { to: "/trip-planner", icon: "ri-road-map-line", label: "Trip Planner", sub: "Plan routes and check viability", accent: palette.premium },
    { to: "/build-hub", icon: "ri-hammer-line", label: "Build Dashboard", sub: "Step-by-step installation", accent: palette.build },
    { to: "/community-hub", icon: "ri-group-line", label: "Community", sub: "Feed, Q&A, builds, leaderboard", accent: palette.connect },
    { to: "/learn-hub", icon: "ri-book-open-line", label: "Learn", sub: "Guides, deep dives, glossary", accent: palette.learn },
    { to: "/travel-hub", icon: "ri-route-line", label: "Travel", sub: "Campsites, trip planner, map", accent: palette.premium },
  ];

  const tools: NavItem[] = [
    { to: "/installation", icon: "ri-node-tree", label: "Installation", sub: "Cable sizing, wiring diagram & step-by-step install" },
    { to: "/cable-checker", icon: "ri-flashlight-line", label: "Cable Checker", sub: "Regulation-aware sizing" },
    { to: "/panel-checker", icon: "ri-sun-line", label: "Panel Checker", sub: "Solar panel string sizing" },
    { to: "/inverter-sizer", icon: "ri-flashlight-line", label: "Inverter Sizer", sub: "Match inverter to loads" },
    { to: "/mppt-sizer", icon: "ri-cpu-line", label: "MPPT Sizer", sub: "Charge controller sizing" },
    { to: "/dcdc-sizer", icon: "ri-battery-charge-line", label: "DC-DC Sizer", sub: "Alternator to house battery" },
  ];

  const support: NavItem[] = [
    { to: "/about", icon: "ri-information-line", label: "About", sub: "Who we are and our mission" },
    { to: "/faq", icon: "ri-question-answer-line", label: "FAQ", sub: "72+ questions answered" },
    { to: "/support-hub", icon: "ri-customer-service-2-line", label: "Support", sub: "Help center and contact" },
  ];

  if (!open) return null;

  return (
    <>
      {/* Dark scrim — no blur on the sheet, only here */}
      <div
        className="fixed inset-0 z-[200] md:hidden transition-opacity duration-300"
        style={{
          background: "rgba(10,18,12,0.45)",
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
        }}
        onClick={onClose}
        onTouchEnd={onClose}
        aria-hidden="true"
      />

      {/* Full-screen overlay menu — solid surface, NO backdrop-filter */}
      <div
        className="fixed inset-0 z-[210] md:hidden flex flex-col transition-all duration-300 ease-out"
        style={{
          background: "#f8f7f4",
          transform: open ? "translateX(0)" : "translateX(100%)",
          pointerEvents: open ? "auto" : "none",
          willChange: "transform",
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 flex-shrink-0" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: accent }}>
              <i className="ri-leaf-line text-white text-sm" />
            </div>
            <span className="font-bold text-sm" style={{ color: "var(--color-ink)" }}>Menu</span>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full cursor-pointer active:scale-95 transition-transform"
            style={{ background: `${accent}10`, color: "var(--color-ink-muted)" }}
            aria-label="Close menu"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-4 py-2">
          {/* Auth banner at top for guests */}
          {!isLoggedIn && (
            <div className="mb-3 p-4 rounded-2xl" style={{ background: `${accent}08`, border: `1px solid ${accent}18` }}>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to save your work</p>
              <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>Access your rigs, loads, and community across all devices.</p>
              <div className="flex gap-2">
                <button
                  onClick={() => { onClose(); onOpenLogin(); }}
                  className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: accent }}
                >
                  <i className="ri-login-box-line mr-1" />Sign In
                </button>
                <button
                  onClick={() => { onClose(); navigate("/auth"); }}
                  className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap border"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-user-add-line mr-1" />Join Free
                </button>
              </div>
            </div>
          )}

          {/* Logged-in: Quick actions */}
          {isLoggedIn && (
            <div className="grid grid-cols-4 gap-2 mb-3">
              {[
                { icon: "ri-robot-2-line", label: "Ask Watt", action: () => { onClose(); window.dispatchEvent(new CustomEvent("offgrid:open-watt")); } },
                { icon: "ri-brain-line", label: "Offload", action: onOpenOffload },
                { icon: "ri-route-line", label: "Plan Trip", action: () => { onClose(); navigate("/trip-planner"); } },
                { icon: "ri-plug-2-line", label: "Loads", action: () => { onClose(); navigate("/rigs"); } },
              ].map((btn) => (
                <button
                  key={btn.label}
                  onClick={btn.action}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-xl cursor-pointer active:scale-95 transition-transform"
                  style={{ background: `${accent}08`, border: `1px solid ${accent}12` }}
                >
                  <i className={`${btn.icon} text-sm`} style={{ color: accent }} />
                  <span className="text-[10px] font-semibold whitespace-nowrap" style={{ color: "var(--color-ink)" }}>{btn.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Primary nav */}
          <SectionTitle>{isLoggedIn ? "Your World" : "Explore"}</SectionTitle>
          <div className="flex flex-col gap-0.5">
            {(isLoggedIn ? loggedPrimary : guestPrimary).map((item) => (
              <NavRow key={item.to} item={item} onClick={onClose} accent={accent} />
            ))}
          </div>

          {/* Tools section */}
          <SectionTitle>Tools & Calculators</SectionTitle>
          <div className="flex flex-col gap-0.5">
            {tools.map((item) => (
              <NavRow key={item.to} item={item} onClick={onClose} accent={accent} />
            ))}
            <button
              onClick={() => { onClose(); navigate("/learn-hub"); }}
              className="flex items-center gap-3 px-3 py-3 rounded-xl transition-colors cursor-pointer"
              style={{ color: accent }}
            >
              <span className="text-sm font-semibold">See all tools</span>
              <i className="ri-arrow-right-line text-sm" />
            </button>
          </div>

          {/* Support */}
          <SectionTitle>Support</SectionTitle>
          <div className="flex flex-col gap-0.5">
            {support.map((item) => (
              <NavRow key={item.to} item={item} onClick={onClose} accent={accent} />
            ))}
          </div>

          {/* PWA Install */}
          {canInstall && !installed && !pwaJustInstalled && (
            <div className="mt-4 mb-2 p-4 rounded-2xl" style={{ background: `${palette.learn}08`, border: `1px solid ${palette.learn}18` }}>
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${palette.learn}12` }}>
                  <i className="ri-download-cloud-line text-lg" style={{ color: palette.learn }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Install App</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>Add to your home screen for offline access.</p>
                  <button
                    onClick={handlePwaInstall}
                    className="mt-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: palette.learn }}
                  >
                    <i className="ri-add-circle-line mr-1" />Install
                  </button>
                </div>
              </div>
            </div>
          )}

          {pwaJustInstalled && (
            <div className="mt-4 mb-2 p-4 rounded-2xl" style={{ background: "var(--color-success-10)", border: "1px solid var(--color-success-20)" }}>
              <div className="flex items-center gap-2">
                <i className="ri-check-line text-lg" style={{ color: "var(--color-success)" }} />
                <p className="text-sm font-semibold" style={{ color: "var(--color-success)" }}>App installed successfully</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 px-4 py-3" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
          {isLoggedIn ? (
            <div className="flex items-center gap-3">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="avatar" className="w-8 h-8 rounded-full object-cover" loading="lazy" />
              ) : (
                <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: `${accent}15` }}>
                  <i className="ri-user-line text-xs" style={{ color: accent }} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                  {profile?.display_name ?? user?.email?.split("@")[0]}
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Signed in</p>
              </div>
              <button
                onClick={handleSignOut}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ color: "#dc2626", background: "rgba(220,38,38,0.06)" }}
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>DIY Off-Grid Advisor</span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>v2.0</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}