import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useGlobalLayout } from "@/contexts/GlobalLayoutContext";
import DashboardSidebar from "@/pages/home/components/DashboardSidebar";
import UtilityTopBar from "./UtilityTopBar";

const SIDEBAR_COLLAPSE_KEY = "offgrid_sidebar_collapsed";

export default function GlobalAppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { mobileSidebarOpen, closeMobileSidebar } = useGlobalLayout();
  const location = useLocation();

  const isLoggedIn = !!user;
  const isAuthPage = location.pathname === "/auth" || location.pathname === "/auth/";

  // Persisted collapse state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = useCallback(() => {
    setSidebarCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    closeMobileSidebar();
  }, [location.pathname, closeMobileSidebar]);

  // Keyboard shortcut: Cmd/Ctrl+B toggles sidebar
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault();
        handleToggleSidebar();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [handleToggleSidebar]);

  if (isAuthPage) {
    // Auth pages: no shell, render normally
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--color-surface)" }}>
      {/* Top bar — always visible, fixed */}
      <UtilityTopBar />

      {/* Content area — starts below the fixed top bar (h-14 = 56px) */}
      <div className="pt-14 flex min-h-[calc(100vh-3.5rem)]">
        {/* Left sidebar — logged-in only */}
        {isLoggedIn && (
          <DashboardSidebar
            collapsed={sidebarCollapsed}
            onToggle={handleToggleSidebar}
            mobileOpen={mobileSidebarOpen}
            onMobileClose={closeMobileSidebar}
          />
        )}

        {/* Main content area */}
        <main className="flex-1 min-w-0" id="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}