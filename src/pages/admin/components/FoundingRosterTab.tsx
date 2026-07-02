/**
 * FoundingRosterTab — dedicated view of all founding members
 * Shows: number, tier, name, email, join date, spots remaining counter
 */
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { formatDate } from "./users/types";

interface FoundingMember {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  founding_number: number | null;
  founding_tier: string | null;
  is_founding_member: boolean;
  created_at: string;
  stripe_subscription_status: string | null;
  country: string | null;
}

interface SpotData {
  tier: string;
  total_spots: number;
  claimed_spots: number;
}

const TIER_META: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  builder:  { label: "Builder",  color: "#16a34a", bg: "rgba(22,163,74,0.08)",  icon: "ri-hammer-line" },
  vanlifer: { label: "Vanlifer", color: "#d97706", bg: "rgba(217,119,6,0.08)",  icon: "ri-car-washing-line" },
};

export default function FoundingRosterTab() {
  const palette = usePalette();
  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const sidebarBg = "var(--color-surface-muted)";

  const [members, setMembers] = useState<FoundingMember[]>([]);
  const [spots, setSpots] = useState<SpotData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<"all" | "builder" | "vanlifer">("all");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [membersRes, spotsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, email, display_name, avatar_url, founding_number, founding_tier, is_founding_member, created_at, stripe_subscription_status, country")
          .eq("is_founding_member", true)
          .order("founding_number", { ascending: true }),
        supabase
          .from("founding_member_spots")
          .select("tier, total_spots, claimed_spots"),
      ]);
      setMembers((membersRes.data ?? []) as FoundingMember[]);
      setSpots((spotsRes.data ?? []) as SpotData[]);
      setLoading(false);
    };
    load();
  }, []);

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    const matchSearch = !q || m.email.toLowerCase().includes(q) || (m.display_name?.toLowerCase() ?? "").includes(q);
    const matchTier = tierFilter === "all" || m.founding_tier === tierFilter;
    return matchSearch && matchTier;
  });

  const totalSpots = spots.reduce((s, d) => s + d.total_spots, 0);
  const totalClaimed = spots.reduce((s, d) => s + d.claimed_spots, 0);
  const totalRemaining = totalSpots - totalClaimed;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Spots counter cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl p-4 text-center" style={{ background: "rgba(180,83,9,0.06)", border: "1px solid rgba(180,83,9,0.2)" }}>
          <p className="text-2xl font-black" style={{ color: "#b45309" }}>{totalClaimed}</p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Total Founding Members</p>
        </div>
        <div className="rounded-xl p-4 text-center" style={{ background: "rgba(22,163,74,0.06)", border: "1px solid rgba(22,163,74,0.2)" }}>
          <p className="text-2xl font-black" style={{ color: "#16a34a" }}>{totalRemaining}</p>
          <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>Spots Remaining</p>
        </div>
        {spots.map((s) => {
          const m = TIER_META[s.tier] ?? { label: s.tier, color: accent, bg: `${accent}08`, icon: "ri-user-line" };
          const remaining = s.total_spots - s.claimed_spots;
          const pct = Math.round((s.claimed_spots / s.total_spots) * 100);
          return (
            <div key={s.tier} className="rounded-xl p-4" style={{ background: m.bg, border: `1px solid ${m.color}25` }}>
              <div className="flex items-center gap-2 mb-2">
                <i className={`${m.icon} text-xs`} style={{ color: m.color }} />
                <p className="text-[10px] font-bold" style={{ color: m.color }}>{m.label}</p>
              </div>
              <div className="flex items-end justify-between mb-1.5">
                <p className="text-lg font-black" style={{ color: m.color }}>{s.claimed_spots}</p>
                <p className="text-[10px]" style={{ color: textFaint }}>{remaining} left</p>
              </div>
              <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: `${m.color}15` }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: m.color }} />
              </div>
              <p className="text-[9px] mt-1" style={{ color: textFaint }}>{pct}% claimed of {s.total_spots}</p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: textFaint }} />
          <input type="text" placeholder="Search founding members…" value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm focus:outline-none"
            style={{ border: `1px solid ${search ? accent : border}`, color: text, background: "white" }} />
        </div>
        <div className="flex gap-1">
          {(["all", "builder", "vanlifer"] as const).map((t) => (
            <button key={t} onClick={() => setTierFilter(t)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer whitespace-nowrap capitalize"
              style={tierFilter === t
                ? { background: `${accent}12`, color: accent, border: `1px solid ${accent}30` }
                : { border: `1px solid ${border}`, color: textMuted }}>
              {t === "all" ? "All tiers" : TIER_META[t]?.label ?? t}
            </button>
          ))}
        </div>
      </div>

      {/* Roster table */}
      <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>#</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Member</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Tier</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest hidden sm:table-cell" style={{ color: textFaint }}>Country</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest hidden md:table-cell" style={{ color: textFaint }}>Joined</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m, idx) => {
                const tierMeta = TIER_META[m.founding_tier ?? "builder"] ?? TIER_META.builder;
                const isActive = m.stripe_subscription_status === "active";
                return (
                  <tr key={m.id} className="transition-colors"
                    style={{ borderBottom: `1px solid ${border}`, background: idx % 2 === 0 ? "white" : "color-mix(in srgb, #000 1%, transparent)" }}>
                    {/* Number */}
                    <td className="px-4 py-3">
                      <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                        style={{ background: "rgba(180,83,9,0.1)", border: "1px solid rgba(180,83,9,0.2)" }}>
                        <span className="text-[11px] font-black" style={{ color: "#b45309" }}>
                          {m.founding_number ?? "—"}
                        </span>
                      </div>
                    </td>
                    {/* Member */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {m.avatar_url ? (
                          <img src={m.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover flex-shrink-0" loading="lazy" />
                        ) : (
                          <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                            style={{ background: "rgba(180,83,9,0.1)" }}>
                            <i className="ri-vip-crown-line text-xs" style={{ color: "#b45309" }} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate" style={{ color: text }}>
                            {m.display_name || m.email.split("@")[0]}
                          </p>
                          <p className="text-[10px] truncate" style={{ color: textFaint }}>{m.email}</p>
                        </div>
                      </div>
                    </td>
                    {/* Tier */}
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full w-fit whitespace-nowrap"
                        style={{ background: tierMeta.bg, color: tierMeta.color, border: `1px solid ${tierMeta.color}25` }}>
                        <i className={`${tierMeta.icon} text-[9px]`} />
                        {tierMeta.label}
                      </span>
                    </td>
                    {/* Country */}
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-xs" style={{ color: textMuted }}>{m.country ?? "—"}</span>
                    </td>
                    {/* Joined */}
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-xs" style={{ color: textFaint }}>{formatDate(m.created_at)}</span>
                    </td>
                    {/* Status */}
                    <td className="px-4 py-3">
                      <span className="text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap"
                        style={isActive
                          ? { background: "rgba(22,163,74,0.1)", color: "#16a34a" }
                          : { background: "rgba(107,124,110,0.08)", color: textMuted }}>
                        {isActive ? "Active" : m.stripe_subscription_status ?? "Unknown"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="py-14 text-center">
            <i className="ri-vip-crown-line text-3xl mb-3" style={{ color: textFaint }} />
            <p className="text-sm font-semibold" style={{ color: textMuted }}>
              {members.length === 0 ? "No founding members yet" : "No members match your filters"}
            </p>
          </div>
        )}

        <div className="px-4 py-2.5 flex items-center justify-between"
          style={{ borderTop: `1px solid ${border}`, background: sidebarBg }}>
          <p className="text-[10px]" style={{ color: textFaint }}>
            {filtered.length} of {members.length} founding members
          </p>
          <p className="text-[10px] font-bold" style={{ color: "#b45309" }}>
            <i className="ri-vip-crown-line mr-1" />
            {totalRemaining} spots remaining across all tiers
          </p>
        </div>
      </div>
    </div>
  );
}
