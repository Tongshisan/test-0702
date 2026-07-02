import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface TripStreakData {
  totalTrips: number;
  nightsOffGrid: number;
  currentStreak: number; // consecutive months with a trip
  longestStreak: number;
  thisYearTrips: number;
}

export default function TripStreakCounter() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<TripStreakData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const load = async () => {
      const { data: trips } = await supabase
        .from("trips")
        .select("start_date, status")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false });

      if (!trips) { setLoading(false); return; }

      const totalTrips = trips.length;
      const thisYear = new Date().getFullYear();
      const thisYearTrips = trips.filter((t) => t.start_date && new Date(t.start_date).getFullYear() === thisYear).length;

      // Count nights from trip_stops
      const { data: stops } = await supabase
        .from("trip_stops")
        .select("nights, trip_id")
        .in("trip_id", trips.map((t) => (t as { id: string }).id ?? "").filter(Boolean));

      const nightsOffGrid = (stops ?? []).reduce((sum, s) => sum + ((s as { nights: number | null }).nights ?? 0), 0);

      // Calculate streak: consecutive months with at least one trip
      const monthsWithTrips = new Set(
        trips
          .filter((t) => t.start_date)
          .map((t) => {
            const d = new Date((t as { start_date: string }).start_date);
            return `${d.getFullYear()}-${d.getMonth()}`;
          })
      );

      let currentStreak = 0;
      const now = new Date();
      for (let i = 0; i < 24; i++) {
        const checkMonth = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${checkMonth.getFullYear()}-${checkMonth.getMonth()}`;
        if (monthsWithTrips.has(key)) {
          currentStreak++;
        } else if (i === 0) {
          // Current month doesn't count against streak if no trip yet
          continue;
        } else {
          break;
        }
      }

      // Longest streak
      let longest = 0;
      let current = 0;
      const sortedMonths = Array.from(monthsWithTrips).sort();
      for (let i = 0; i < sortedMonths.length; i++) {
        if (i === 0) { current = 1; }
        else {
          const [prevY, prevM] = sortedMonths[i - 1].split("-").map(Number);
          const [currY, currM] = sortedMonths[i].split("-").map(Number);
          const prevTotal = prevY * 12 + prevM;
          const currTotal = currY * 12 + currM;
          if (currTotal === prevTotal + 1) { current++; }
          else { current = 1; }
        }
        longest = Math.max(longest, current);
      }

      setData({ totalTrips, nightsOffGrid, currentStreak, longestStreak: longest, thisYearTrips });
      setLoading(false);
    };
    load();
  }, [user]);

  if (!user || loading || !data) return null;
  if (data.totalTrips === 0) return null;

  const milestones = [
    { threshold: 1, label: "First Trip", icon: "ri-road-map-line", color: "var(--color-warning)" },
    { threshold: 5, label: "Weekend Warrior", icon: "ri-sun-line", color: "#eab308" },
    { threshold: 10, label: "Seasoned Traveller", icon: "ri-compass-3-line", color: "var(--color-success)" },
    { threshold: 25, label: "Off-Grid Nomad", icon: "ri-trophy-line", color: "var(--color-info)" },
    { threshold: 50, label: "Solar Legend", icon: "ri-vip-crown-line", color: "var(--color-danger)" },
  ];

  const currentMilestone = milestones.filter((m) => data.totalTrips >= m.threshold).pop() ?? milestones[0];
  const nextMilestone = milestones.find((m) => m.threshold > data.totalTrips);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${currentMilestone.color}12`, border: `1px solid ${currentMilestone.color}25` }}>
          <i className={`${currentMilestone.icon} text-sm`} style={{ color: currentMilestone.color }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Travel Stats</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{currentMilestone.label} · {data.nightsOffGrid} nights off-grid</p>
        </div>
        {data.currentStreak > 1 && (
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
            <i className="ri-fire-line text-[10px]" style={{ color: "var(--color-warning)" }} />
            <span className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>{data.currentStreak} month streak</span>
          </div>
        )}
      </div>

      <div className="p-4">
        <div className="grid grid-cols-3 gap-2 mb-3">
          {[
            { label: "Trips", value: data.totalTrips, icon: "ri-route-line", color: "var(--color-warning)" },
            { label: "Nights", value: data.nightsOffGrid, icon: "ri-moon-line", color: "var(--color-info)" },
            { label: "This Year", value: data.thisYearTrips, icon: "ri-calendar-line", color: "var(--color-success)" },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col items-center gap-1 p-2.5 rounded-xl" style={{ background: "#f8f6f1" }}>
              <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
              <span className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{stat.value}</span>
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{stat.label}</span>
            </div>
          ))}
        </div>

        {nextMilestone && (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, ((data.totalTrips - (milestones.find((m) => m.threshold < nextMilestone.threshold && data.totalTrips >= m.threshold)?.threshold ?? 0)) / (nextMilestone.threshold - (milestones.find((m) => m.threshold < nextMilestone.threshold && data.totalTrips >= m.threshold)?.threshold ?? 0))) * 100)}%`,
                  background: nextMilestone.color,
                }}
              />
            </div>
            <span className="text-[9px] font-bold whitespace-nowrap" style={{ color: "#a0b0a4" }}>
              {nextMilestone.threshold - data.totalTrips} to {nextMilestone.label}
            </span>
          </div>
        )}

        <button
          onClick={() => navigate("/trip-planner")}
          className="w-full flex items-center justify-center gap-2 mt-3 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-warning)" }}
        >
          <i className="ri-add-line" />Plan Another Trip
        </button>
      </div>
    </div>
  );
}