import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { getActiveSystem } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";

interface BuilderRig {
  id: string;
  name: string;
  author: string;
  avatar_initials: string;
  system_type: string;
  voltage: number;
  chemistry: string;
  health: number;
  location: string;
  tags: string[];
}

export default function BuilderMatchCard() {
  const [matchedRigs, setMatchedRigs] = useState<BuilderRig[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasFetched, setHasFetched] = useState(false);
  const activeSystem = getActiveSystem();

  useEffect(() => {
    let cancelled = false;

    async function fetchMatches() {
      setLoading(true);
      try {
        const { data } = await supabase
          .from("community_rigs")
          .select("*")
          .eq("is_published", true)
          .order("health", { ascending: false })
          .limit(10);

        if (cancelled) return;

        let rigs = (data ?? []) as BuilderRig[];

        if (activeSystem && rigs.length > 0) {
          rigs = rigs
            .filter((r) => r.voltage === activeSystem.voltage || r.chemistry === activeSystem.chemistry || r.system_type === activeSystem.type)
            .slice(0, 3);
        } else {
          rigs = rigs.slice(0, 3);
        }

        setMatchedRigs(rigs);
      } catch {
        setMatchedRigs([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setHasFetched(true);
        }
      }
    }

    fetchMatches();
    return () => { cancelled = true; };
  }, [activeSystem]);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4 mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="h-3 w-40 skeleton-shimmer mb-3" />
        <div className="h-3 w-full skeleton-shimmer" />
      </div>
    );
  }

  // No real rigs available — show CTA
  if (hasFetched && matchedRigs.length === 0) {
    return (
      <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-2">
            <i className="ri-user-search-line text-sm" style={{ color: "var(--color-community)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Members Like You</span>
          </div>
        </div>
        <div className="p-4 text-center">
          <div className="w-10 h-10 flex items-center justify-center rounded-full mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-user-search-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
            {activeSystem ? "No matching rigs found yet" : "Set up your rig to get matched"}
          </p>
          <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
            {activeSystem
              ? "Once more members share their rigs, we'll find builders with similar setups."
              : "We'll match you with members running similar voltage, chemistry, and build type."}
          </p>
          {!activeSystem && (
            <Link
              to="/new-rig"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-add-line" />Set Up Your Rig
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="flex items-center gap-2">
          <i className="ri-user-search-line text-sm" style={{ color: "var(--color-community)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Members Like You</span>
          {activeSystem && (
            <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-community) 15%, transparent)", color: "var(--color-community)" }}>
              Matched
            </span>
          )}
        </div>
        <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
          {activeSystem
            ? `Members with similar ${activeSystem.voltage}V ${activeSystem.chemistry} setups`
            : "Set up your rig to get personalised matches"}
        </p>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {matchedRigs.map((rig) => {
          const initials = (rig.author ?? "A").slice(0, 2).toUpperCase();
          const avatarColors = ["var(--color-warning)", "var(--color-success)", "var(--color-learn)"];
          const avatarColor = avatarColors[matchedRigs.indexOf(rig) % 3];
          return (
            <div key={rig.id} className="flex items-start gap-3">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-full font-black text-sm text-white flex-shrink-0"
                style={{ background: avatarColor }}
              >
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{rig.author}</span>
                </div>
                <p className="text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>
                  {rig.name} · {rig.voltage}V · {rig.chemistry}
                </p>
                <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                  {rig.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-4 pb-4">
        <Link
          to="/community-rigs"
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer"
          style={{ background: "var(--color-community)" }}
        >
          <i className="ri-stack-line" />
          Browse Community Rigs
        </Link>
      </div>
    </div>
  );
}