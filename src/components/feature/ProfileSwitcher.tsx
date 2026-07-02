import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";

export type ViewAsRole = "admin" | "scout" | "outfitter" | "convoy" | "installer";

// Singleton context — stored in module scope so any component can read it
let _viewAs: ViewAsRole = "admin";
let _listeners: Array<(r: ViewAsRole) => void> = [];

export function getViewAs(): ViewAsRole { return _viewAs; }
export function setViewAs(r: ViewAsRole) {
  _viewAs = r;
  _listeners.forEach((fn) => fn(r));
}
export function subscribeViewAs(fn: (r: ViewAsRole) => void) {
  _listeners.push(fn);
  return () => { _listeners = _listeners.filter((l) => l !== fn); };
}

// React hook — any component can call this to get the current simulated role
export function useViewAs(): ViewAsRole {
  const [role, setRole] = useState<ViewAsRole>(_viewAs);
  useEffect(() => {
    const unsub = subscribeViewAs(setRole);
    return unsub;
  }, []);
  return role;
}

const ROLES: { id: ViewAsRole; label: string; icon: string; color: string; desc: string }[] = [
  { id: "admin",     label: "Admin",     icon: "ri-shield-star-line",   color: "#f97316", desc: "Full access — your real view" },
  { id: "scout",     label: "Scout",     icon: "ri-compass-3-line",     color: "rgba(255,255,255,0.4)", desc: "Free tier — limited tools" },
  { id: "outfitter", label: "Outfitter", icon: "ri-tools-line",         color: "#22c55e", desc: "Paid tier — full tools, 3 systems" },
  { id: "convoy",    label: "Convoy",    icon: "ri-group-line",         color: "#f97316", desc: "Paid tier — community + 10 systems" },
  { id: "installer", label: "Installer", icon: "ri-briefcase-4-line",   color: "#f59e0b", desc: "Pro tier — unlimited + client tools" },
];

// Routes that are admin-only and should redirect away when simulating
const ADMIN_ONLY_ROUTES = ["/admin"];

export default function ProfileSwitcher() {
  const { profile } = useAuth();
  const [viewAs, setViewAsState] = useState<ViewAsRole>("admin");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Redirect away from admin-only pages when simulating a non-admin role
  useEffect(() => {
    if (viewAs !== "admin" && ADMIN_ONLY_ROUTES.some((r) => location.pathname.startsWith(r))) {
      navigate("/");
    }
  }, [location.pathname, viewAs, navigate]);

  if (profile?.role !== "admin") return null;

  const handleSwitch = (role: ViewAsRole) => {
    setViewAsState(role);
    setViewAs(role);
    setOpen(false);
    if (role !== "admin" && ADMIN_ONLY_ROUTES.some((r) => location.pathname.startsWith(r))) {
      navigate("/");
    }
  };

  const current = ROLES.find((r) => r.id === viewAs)!;
  const isSimulating = viewAs !== "admin";

  // Suppress unused state warning — open/setOpen kept for future use
  void open;

  return (
    <>
      {/* Simulation banner — shown when not in admin view */}
      {isSimulating && (
        <div
          className="fixed top-0 left-0 right-0 z-[600] flex items-center justify-between px-4 py-2 text-xs font-bold"
          style={{ backgroundColor: current.color, color: "#000" }}
        >
          <div className="flex items-center gap-2">
            <i className={`${current.icon} text-sm`} />
            Viewing as <strong>{current.label}</strong> — this is a simulation only, no data is changed
          </div>
          <button
            onClick={() => handleSwitch("admin")}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/20 hover:bg-black/30 transition-colors cursor-pointer whitespace-nowrap text-xs font-black"
          >
            <i className="ri-shield-star-line text-xs" />
            Return to Admin
          </button>
        </div>
      )}
    </>
  );
}
