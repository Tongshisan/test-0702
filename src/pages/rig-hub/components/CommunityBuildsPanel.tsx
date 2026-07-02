// ── CommunityBuildsPanel — Show similar builds from the community
// Fixed: dead /community/builds/:id links now navigate to /community-rigs

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  system: OffGridSystem;
}

interface CommunityBuild {
  id: string;
  display_name: string;
  system_snapshot: Record<string, unknown> | null;
  location_snapshot: Record<string, unknown> | null;
  total_cost_aud: number | null;
  tags: string[] | null;
  upvotes: number;
  view_count: number;
  is_verified: boolean;
}

const A_SOFT = "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))";
const A_TEXT = "var(--color-learn)";
const A_LIGHT = "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))";

export default function CommunityBuildsPanel({ system }: Props) {
  const navigate = useNavigate();
  const [builds, setBuilds] = useState<CommunityBuild[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!system.type || !system.voltage) return;

    const load = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("community_builds")
        .select("id, display_name, system_snapshot, location_snapshot, total_cost_aud, tags, upvotes, view_count, is_verified")
        .eq("system_type", system.type)
        .eq("voltage", system.voltage)
        .order("upvotes", { ascending: false })
        .limit(4);

      if (data) {
        setBuilds(data.map((d) => ({
          id: d.id,
          display_name: d.display_name,
          system_snapshot: d.system_snapshot as Record<string, unknown> | null,
          location_snapshot: d.location_snapshot as Record<string, unknown> | null,
          total_cost_aud: d.total_cost_aud,
          tags: d.tags,
          upvotes: d.upvotes,
          view_count: d.view_count,
          is_verified: d.is_verified,
        })));
      }
      setLoading(false);
    };

    load();
  }, [system.type, system.voltage]);

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="flex items-center justify-center py-6">
          <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      </div>
    );
  }

  if (builds.length === 0) return null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="p-4 border-b" style={{ borderColor: "var(--color-border)" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: A_LIGHT }}>
              <i className="ri-community-line text-lg" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Builders Like You</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{system.voltage}V {system.type}s from the community</p>
            </div>
          </div>
          <a href="/community-rigs" className="text-[11px] font-bold cursor-pointer whitespace-nowrap" style={{ color: A_TEXT }}>
            Browse all <i className="ri-arrow-right-line text-[9px]" />
          </a>
        </div>
      </div>

      <div className="divide-y" style={{ borderColor: "var(--color-border)" }}>
        {builds.map((build) => {
          const snap = build.system_snapshot ?? {};
          const batteryAh = (snap.battery as Record<string, unknown> | undefined)?.totalAh as number | undefined;
          const solarW = (snap.solar as Record<string, unknown> | undefined)?.totalW as number | undefined;
          const loc = build.location_snapshot ?? {};
          const region = (loc.region as string | undefined) ?? (loc.country as string | undefined);

          return (
            <div
              key={build.id}
              onClick={() => navigate("/community-rigs")}
              className="flex items-start gap-3 px-4 py-3 cursor-pointer transition-all hover:bg-black/[0.02]"
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: A_SOFT }}>
                <i className="ri-car-line text-sm" style={{ color: A_TEXT }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{build.display_name}</p>
                  {build.is_verified && (
                    <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: A_SOFT, color: A_TEXT }}>
                      <i className="ri-verified-badge-line text-[7px] mr-0.5" />Verified
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  {batteryAh != null && (
                    <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{batteryAh}Ah battery</span>
                  )}
                  {solarW != null && (
                    <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{solarW}W solar</span>
                  )}
                  {build.total_cost_aud != null && (
                    <span className="text-[10px] font-semibold" style={{ color: A_TEXT }}>${Math.round(build.total_cost_aud)} AUD</span>
                  )}
                  {region && (
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      <i className="ri-map-pin-line text-[9px] mr-0.5" />{region}
                    </span>
                  )}
                </div>
                {build.tags && build.tags.length > 0 && (
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    {build.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="text-[8px] font-semibold px-1.5 py-0.5 rounded" style={{ background: A_SOFT, color: A_TEXT }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-1 flex-shrink-0">
                <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                  <i className="ri-thumb-up-line text-[9px] mr-0.5" />{build.upvotes}
                </span>
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  {build.view_count} views
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}