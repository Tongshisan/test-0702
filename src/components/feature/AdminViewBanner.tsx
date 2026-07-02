import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminView } from "@/contexts/AdminViewContext";
import { useAuth } from "@/contexts/AuthContext";

export default function AdminViewBanner() {
  const { viewedUser, clearViewedUser, isViewingAs } = useAdminView();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  if (!isViewingAs || profile?.role !== "admin" || !viewedUser) return null;

  const initials = (viewedUser.display_name || viewedUser.email)
    .charAt(0)
    .toUpperCase();

  const handleExit = () => {
    clearViewedUser();
    navigate("/admin");
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-[var(--color-warning)] text-black">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-3">
        {/* Icon */}
        <div className="w-6 h-6 flex items-center justify-center bg-black/15 rounded-full flex-shrink-0">
          <i className="ri-eye-line text-xs" />
        </div>

        {/* Main label */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider whitespace-nowrap">
            Admin View As:
          </span>
          <div className="flex items-center gap-1.5 bg-black/15 rounded-full px-2.5 py-0.5">
            <div className="w-4 h-4 rounded-full bg-black/20 flex items-center justify-center text-[9px] font-bold flex-shrink-0">
              {initials}
            </div>
            <span className="text-xs font-semibold truncate max-w-[200px]">
              {viewedUser.display_name || viewedUser.email.split("@")[0]}
            </span>
            <span className="text-[10px] opacity-70 hidden sm:inline truncate">
              ({viewedUser.email})
            </span>
          </div>
        </div>

        {/* Quick nav links */}
        <div className="hidden md:flex items-center gap-1">
          {[
            { label: "Systems", to: "/rigs", icon: "ri-settings-3-line" },
            { label: "Loads", to: "/rigs", icon: "ri-plug-line" },
            { label: "Wizard", to: "/components", icon: "ri-magic-line" },
          ].map((link) => (
            <button
              key={link.to}
              onClick={() => navigate(link.to)}
              className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-black/15 hover:bg-black/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className={`${link.icon} text-[10px]`} />
              {link.label}
            </button>
          ))}
        </div>

        {/* Expand toggle on mobile */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="md:hidden w-6 h-6 flex items-center justify-center bg-black/15 rounded-full cursor-pointer flex-shrink-0"
        >
          <i className={`text-xs ${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
        </button>

        {/* Exit button */}
        <button
          onClick={handleExit}
          className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-black/20 hover:bg-black/35 transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
        >
          <i className="ri-close-line text-xs" />
          Exit View
        </button>
      </div>

      {/* Mobile expanded nav */}
      {expanded && (
        <div className="md:hidden border-t border-black/15 px-4 py-2 flex gap-2">
          {[
            { label: "My Systems", to: "/rigs", icon: "ri-settings-3-line" },
            { label: "Loads", to: "/rigs", icon: "ri-plug-line" },
            { label: "Component Wizard", to: "/components", icon: "ri-magic-line" },
          ].map((link) => (
            <button
              key={link.to}
              onClick={() => { navigate(link.to); setExpanded(false); }}
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-black/15 hover:bg-black/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className={`${link.icon} text-xs`} />
              {link.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
