import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { supabase } from "@/lib/supabase";

interface StatItem {
  value: number;
  suffix: string;
  label: string;
  color: string;
}

interface PlatformStatsProps {
  stats?: StatItem[];
}

const MIN_MEMBERS_THRESHOLD = 500;
const STATIC_TOOLS_COUNT = 60; // factual — we ship ~60 calculators & tools

function AnimatedStat({ item, visible }: { item: StatItem; visible: boolean }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!visible) {
      setDisplay(0);
      return;
    }

    const duration = 1600;
    const startTime = Date.now();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(item.value * eased));
      if (progress < 1) requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }, [visible, item.value]);

  const formatted = item.value >= 1000
    ? `${Math.floor(display / 1000).toLocaleString()},${String(display % 1000).padStart(3, "0")}`
    : display.toLocaleString();

  return (
    <div className="flex flex-col items-center text-center">
      <span
        className="text-3xl md:text-4xl font-extrabold leading-none mb-1.5 tabular-nums"
        style={{ color: item.color }}
      >
        {formatted}{item.suffix}
      </span>
      <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
        {item.label}
      </span>
    </div>
  );
}

export default function PlatformStats({ stats }: PlatformStatsProps) {
  const [realStats, setRealStats] = useState<StatItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.2 });

  const fetchStats = useCallback(async () => {
    try {
      const [membersRes, countriesRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("is_suspended", false)
          .eq("deletion_requested", false),
        supabase
          .from("profiles")
          .select("country", { count: "exact", head: true })
          .not("country", "is", null)
          .neq("country", ""),
      ]);

      const memberCount = membersRes.count ?? 0;
      const countryCount = countriesRes.count ?? 0;

      // Only show social-proof stats if numbers are high enough to inspire confidence
      if (memberCount < MIN_MEMBERS_THRESHOLD) {
        setRealStats(null);
        setLoading(false);
        return;
      }

      const next: StatItem[] = [
        { value: STATIC_TOOLS_COUNT, suffix: "+", label: "Tools & calculators", color: "var(--color-build)" },
        { value: memberCount, suffix: "+", label: "Members worldwide", color: "var(--color-learn)" },
        { value: Math.max(countryCount, 1), suffix: "", label: "Countries covered", color: "var(--color-community)" },
      ];

      setRealStats(next);
    } catch {
      setRealStats(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const activeStats = stats ?? realStats ?? [];

  // Still loading — render nothing to avoid layout flash
  if (loading) return null;

  // Numbers too low — hide entirely so we don’t show "28 members"
  if (activeStats.length === 0) return null;

  return (
    <section className="w-full py-10 md:py-14" style={{ background: "var(--color-surface)" }}>
      <div
        ref={ref}
        className={`max-w-5xl mx-auto px-4 md:px-6 transition-all duration-700 ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
        }`}
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
          {activeStats.map((stat) => (
            <AnimatedStat key={stat.label} item={stat} visible={visible} />
          ))}
        </div>

        <div className="text-center mt-6">
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
            Numbers from real platform usage.{" "}
            <Link
              to="/transparency"
              className="font-semibold underline-offset-2 hover:underline cursor-pointer"
              style={{ color: "var(--color-learn)" }}
            >
              See how we count
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}