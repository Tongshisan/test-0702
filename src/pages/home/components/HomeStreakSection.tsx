/**
 * HomeStreakSection — Streak tracker + recent check-ins for home page
 *
 * Migrated from Dashboard LiveWithItTab.
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { usePalette } from "@/hooks/usePalette";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useSocHistory } from "@/hooks/useSocHistory";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  system: OffGridSystem | null;
}

interface CheckInEntry {
  id: string;
  soc: number;
  recorded_at: string;
  note: string | null;
}

export default function HomeStreakSection({ system }: Props) {
  const palette = usePalette();
  const { user } = useAuth();
  const [streak, setStreak] = useState(0);
  const [recentCheckIns, setRecentCheckIns] = useState<CheckInEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const { history: socHistory } = useSocHistory(system?.id ?? "", 14);

  useEffect(() => {
    if (!user || !system) { setLoading(false); return; }

    async function fetchData() {
      // Fetch check-ins from Supabase
      const { data } = await supabase
        .from("soc_history")
        .select("id, soc_percent, recorded_at, notes")
        .eq("user_id", user.id)
        .eq("system_id", system.id)
        .order("recorded_at", { ascending: false })
        .limit(7);

      if (data) {
        const entries = data.map((d) => ({
          id: d.id,
          soc: d.soc_percent as number,
          recorded_at: d.recorded_at as string,
          note: d.notes as string | null,
        }));
        setRecentCheckIns(entries);

        // Calculate streak
        const dates = entries.map((e) => new Date(e.recorded_at).toDateString());
        const uniqueDates = [...new Set(dates)];
        let currentStreak = 0;
        const today = new Date().toDateString();
        const yesterday = new Date(Date.now() - 86400000).toDateString();

        if (uniqueDates.includes(today) || uniqueDates.includes(yesterday)) {
          currentStreak = 1;
          for (let i = 1; i < 30; i++) {
            const checkDate = new Date(Date.now() - i * 86400000).toDateString();
            if (uniqueDates.includes(checkDate)) {
              currentStreak++;
            } else {
              break;
            }
          }
        }
        setStreak(currentStreak);
      }
      setLoading(false);
    }

    fetchData();
  }, [user, system?.id]);

  if (!system || loading) return null;

  const hasCheckIns = recentCheckIns.length > 0;
  if (!hasCheckIns) return null;

  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const today = new Date().getDay();
  const weekStart = new Date(Date.now() - ((today + 6) % 7) * 86400000);

  const checkedDays = new Set(
    recentCheckIns.map((c) => new Date(c.recorded_at).toDateString())
  );

  return (
    <section className="py-10 px-4 md:px-6" style={{ background: "var(--color-surface-subtle)", borderTop: "1px solid var(--color-surface-border)" }}>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${palette.build}10` }}>
              <i className="ri-fire-line text-lg" style={{ color: palette.build }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Your Streak</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {streak > 0 ? `${streak} day${streak !== 1 ? "s" : ""} in a row` : "Start checking in daily"}
              </p>
            </div>
          </div>
          <Link
            to="/live-monitoring"
            className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ color: palette.build }}
          >
            Full history →
          </Link>
        </div>

        {/* Week grid */}
        <div className="flex gap-2 mb-5">
          {days.map((day, i) => {
            const date = new Date(weekStart.getTime() + i * 86400000);
            const isChecked = checkedDays.has(date.toDateString());
            const isToday = date.toDateString() === new Date().toDateString();

            return (
              <div
                key={day + i}
                className="flex-1 flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all"
                style={{
                  background: isChecked ? `${palette.build}08` : "var(--color-card)",
                  borderColor: isToday ? palette.build : isChecked ? `${palette.build}30` : "var(--color-surface-border)",
                }}
              >
                <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{day}</span>
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-full"
                  style={{
                    background: isChecked ? palette.build : "var(--color-surface-muted)",
                  }}
                >
                  {isChecked && <i className="ri-check-line text-[10px] text-white" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent check-ins */}
        <div className="flex flex-col gap-2">
          {recentCheckIns.slice(0, 3).map((checkIn) => (
            <div
              key={checkIn.id}
              className="flex items-center gap-3 p-3 rounded-xl border"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <div
                className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{
                  background: checkIn.soc >= 80 ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : checkIn.soc >= 50 ? "color-mix(in srgb, var(--color-warning) 10%, transparent)" : "color-mix(in srgb, var(--color-danger) 10%, transparent)",
                }}
              >
                <i
                  className="ri-battery-2-charge-line text-sm"
                  style={{
                    color: checkIn.soc >= 80 ? "var(--color-success)" : checkIn.soc >= 50 ? "var(--color-warning)" : "var(--color-danger)",
                  }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                    {checkIn.soc}% SOC
                  </span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    {new Date(checkIn.recorded_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                  </span>
                </div>
                {checkIn.note && (
                  <p className="text-[10px] truncate" style={{ color: "var(--color-ink-muted)" }}>{checkIn.note}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}