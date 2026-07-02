import { Link } from "react-router-dom";
import type { HistoryEntry } from "../types";
import TripModeHistory from "./TripModeHistory";

interface TripModeSidebarProps {
  history: HistoryEntry[];
  systemsCount: number;
  onRerun: (entry: HistoryEntry) => void;
}

export default function TripModeSidebar({ history, systemsCount, onRerun }: TripModeSidebarProps) {
  return (
    <div className="flex flex-col gap-5">
      {/* Recent checks */}
      <TripModeHistory history={history} onRerun={onRerun} />

      {/* Quick links */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="px-5 py-4 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>Plan Your Trip</p>
        </div>
        <div className="p-4 flex flex-col gap-2">
          {[
            { icon: "ri-route-line", label: "Multi-Stop Trip Planner", sub: "Plan stops with per-stop solar forecasts", to: "/trip-planner", color: "#f97316" },
            { icon: "ri-tent-line", label: "Campsite Finder", sub: "Solar-scored campsites with legal status", to: "/campsites", color: "var(--color-success)" },
            { icon: "ri-layout-grid-line", label: "Trip Templates", sub: "Pre-built routes for popular destinations", to: "/trip-templates", color: "#38bdf8" },
            { icon: "ri-tools-line", label: "My Rigs", sub: "Manage your rigs and components", to: "/rigs", color: "#a78bfa" },
          ].map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="flex items-center gap-3 p-3 rounded-xl transition-all cursor-pointer"
              style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${link.color}12`, border: `1px solid ${link.color}25` }}>
                <i className={`${link.icon} text-sm`} style={{ color: link.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>{link.label}</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{link.sub}</p>
              </div>
              <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "#c8d4ca" }} />
            </Link>
          ))}
        </div>
      </div>

      {/* Solar tips */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{ background: "#fff", border: "1px solid #e0dbd0" }}
      >
        <div className="px-5 py-4 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>On-Road Solar Tips</p>
        </div>
        <div className="p-4 flex flex-col gap-2.5">
          {[
            { icon: "ri-compass-3-line", tip: "Park with panels facing north (AU/NZ) or south (US/EU) for maximum output", color: "#f97316" },
            { icon: "ri-leaf-line", tip: "Avoid shade from trees, roof racks, and antennas — even partial shade kills output", color: "var(--color-success)" },
            { icon: "ri-drop-line", tip: "Clean panels every 3-4 days on dusty roads — dust reduces output 10-25%", color: "#38bdf8" },
            { icon: "ri-car-line", tip: "Drive 2-3h on low-solar days to top up via alternator/DC-DC charger", color: "#f97316" },
            { icon: "ri-moon-line", tip: "Reduce loads at night — fridge efficiency, LED lighting, and phone charging are the big wins", color: "#a78bfa" },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${item.color}12` }}>
                <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>{item.tip}</p>
            </div>
          ))}
        </div>
      </div>

      {/* My Systems link */}
      {systemsCount > 0 && (
        <Link
          to="/rigs"
          className="flex items-center gap-3 p-4 rounded-2xl cursor-pointer transition-all"
          style={{ background: "#fff", border: "1px solid #e0dbd0" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-tools-line text-sm" style={{ color: "var(--color-success)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Manage My Rigs</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Update specs for more accurate results</p>
          </div>
          <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "#c8d4ca" }} />
        </Link>
      )}
    </div>
  );
}