/**
 * CommunityRigStatsPanel — "You're not alone" badge + community stats
 *
 * Shows: how many rigs match this type/voltage, popular components,
 * and average solar/battery sizing — gives the builder a benchmark.
 */

import { useCommunityRigStats } from "@/hooks/useCommunityRigStats";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
};

interface Props {
  systemType: string | null;
  voltage: number | null;
}

export default function CommunityRigStatsPanel({ systemType, voltage }: Props) {
  const { stats, loading } = useCommunityRigStats(systemType, voltage);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-group-line text-xs" style={{ color: P.aText }} />
          </div>
          <p className="text-xs font-extrabold" style={{ color: P.ink }}>Community</p>
        </div>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-group-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Community</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>Be the first to share your rig</p>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-3 text-center">
          <p className="text-[10px] mb-1" style={{ color: P.inkMuted }}>No matching community rigs yet.</p>
          <a href="/community-rigs" className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: P.aText }}>
            <i className="ri-share-forward-line text-[9px]" />Share your rig
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-group-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Community</p>
            <p className="text-[9px]" style={{ color: P.inkFaint }}>{stats.matchingType} rigs like yours</p>
          </div>
        </div>
        <a href="/community-rigs" className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: `${P.a}12`, color: P.aText, border: `1px solid ${P.a}30` }}>
          <i className="ri-share-forward-line text-[9px]" />Share
        </a>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="p-2.5 rounded-xl border" style={{ background: "var(--color-surface)", borderColor: P.border }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: P.inkFaint }}>Avg Solar</p>
          <p className="text-sm font-black" style={{ color: P.aText }}>{stats.avgSolarW ?? 0}W</p>
        </div>
        <div className="p-2.5 rounded-xl border" style={{ background: "var(--color-surface)", borderColor: P.border }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: P.inkFaint }}>Avg Battery</p>
          <p className="text-sm font-black" style={{ color: P.aText }}>{stats.avgBatteryAh ?? 0}Ah</p>
        </div>
      </div>

      {stats.popularComponents.length > 0 && (
        <div>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: P.inkFaint }}>Popular choices</p>
          <div className="flex flex-col gap-1.5">
            {stats.popularComponents.map((c) => (
              <div key={c.brand + c.model} className="flex items-center justify-between p-2 rounded-lg border" style={{ background: "var(--color-surface)", borderColor: P.border }}>
                <div className="flex items-center gap-2 min-w-0">
                  <i className="ri-star-line text-[10px]" style={{ color: P.aText }} />
                  <p className="text-[11px] font-semibold truncate" style={{ color: P.ink }}>{c.brand} {c.model}</p>
                </div>
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${P.a}12`, color: P.aText }}>
                  {c.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}