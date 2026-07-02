import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

interface CommunityBuild {
  id: string;
  user_id: string | null;
  display_name: string;
  is_anonymous: boolean;
  system_snapshot: Record<string, unknown>;
  location_snapshot: Record<string, unknown> | null;
  total_cost_aud: number | null;
  tags: string[];
  system_type: string;
  voltage: number;
  upvotes: number;
  view_count: number;
  published_at: string;
  is_verified: boolean;
  verified_at: string | null;
  verified_by: string | null;
  featured_region: string | null;
}

const REGIONS = [
  { value: "", label: "No region" },
  { value: "AU", label: "Australia" },
  { value: "EU", label: "Europe" },
  { value: "UK", label: "United Kingdom" },
  { value: "US", label: "United States" },
  { value: "NZ", label: "New Zealand" },
  { value: "CA", label: "Canada" },
];

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function BuildRow({
  build, onVerify, onUnverify, onSetRegion, verifying, accent, border, text, textMuted, textFaint, cardBg, sidebarBg,
}: {
  build: CommunityBuild;
  onVerify: (id: string, region: string) => void;
  onUnverify: (id: string) => void;
  onSetRegion: (id: string, region: string) => void;
  verifying: string | null;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}) {
  const meta = SYSTEM_TYPE_META[build.system_type] ?? SYSTEM_TYPE_META.van;
  const ec = (build.system_snapshot?.existingComponents ?? {}) as Record<string, Record<string, unknown>>;
  const loc = build.location_snapshot as Record<string, unknown> | null;
  const [regionPick, setRegionPick] = useState(build.featured_region ?? "");
  const isLoading = verifying === build.id;
  const componentCount = [ec.battery, ec.inverter, ec.panels, ec.mppt, ec.dcdc].filter(Boolean).length;

  return (
    <div
      className="rounded-xl p-4"
      style={{
        border: `1px solid ${build.is_verified ? "rgba(34,197,94,0.3)" : border}`,
        background: build.is_verified ? "rgba(34,197,94,0.03)" : cardBg,
      }}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${meta.color}12`, border: `1px solid ${meta.color}20` }}>
          <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <p className="text-sm font-bold" style={{ color: text }}>
              {(build.system_snapshot?.name as string) ?? "Unnamed Build"}
            </p>
            {build.is_verified && (
              <span className="flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "#16a34a" }}>
                <i className="ri-shield-check-fill text-[9px]" />VERIFIED
              </span>
            )}
            {build.featured_region && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}>
                {REGIONS.find((r) => r.value === build.featured_region)?.label ?? build.featured_region}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap text-[10px] mb-2" style={{ color: textFaint }}>
            <span className="flex items-center gap-1">
              <i className={`${meta.icon} text-[9px]`} style={{ color: meta.color }} />
              {meta.label}
            </span>
            <span style={{ color: border }}>·</span>
            <span>{build.voltage}V</span>
            {!build.is_anonymous && (
              <>
                <span style={{ color: border }}>·</span>
                <span className="flex items-center gap-1">
                  <i className="ri-user-line text-[9px]" />{build.display_name}
                </span>
              </>
            )}
            {(loc?.locationName as string | undefined) && (
              <>
                <span style={{ color: border }}>·</span>
                <span className="flex items-center gap-1">
                  <i className="ri-map-pin-line text-[9px]" />
                  {((loc!.locationName as string)).split(",")[0]}
                </span>
              </>
            )}
            <span style={{ color: border }}>·</span>
            <span>{timeAgo(build.published_at)}</span>
            <span style={{ color: border }}>·</span>
            <span>{componentCount} components</span>
            <span style={{ color: border }}>·</span>
            <span className="flex items-center gap-1">
              <i className="ri-arrow-up-line text-[9px]" />{build.upvotes} upvotes
            </span>
          </div>

          {componentCount > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {ec.battery && (
                <span className="text-[9px] px-2 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.08)", color: "#c2410c", border: "1px solid rgba(249,115,22,0.2)" }}>
                  {((ec.battery.ah as number) ?? 0) * ((ec.battery.qty as number) ?? 1)}Ah {String(ec.battery.chemistry ?? "").toUpperCase()}
                </span>
              )}
              {ec.panels && (
                <span className="text-[9px] px-2 py-0.5 rounded-full" style={{ background: "rgba(234,179,8,0.08)", color: "#a16207", border: "1px solid rgba(234,179,8,0.2)" }}>
                  {((ec.panels.qty as number) ?? 0) * ((ec.panels.watts as number) ?? 0)}W solar
                </span>
              )}
              {ec.inverter && (
                <span className="text-[9px] px-2 py-0.5 rounded-full" style={{ background: "rgba(124,58,237,0.08)", color: "#6d28d9", border: "1px solid rgba(124,58,237,0.2)" }}>
                  {(ec.inverter.watts as number) ?? "?"}W inverter
                </span>
              )}
              {build.total_cost_aud && (
                <span className="text-[9px] px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.08)", color: "#15803d", border: "1px solid rgba(34,197,94,0.2)" }}>
                  ~${build.total_cost_aud.toLocaleString()} AUD
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={regionPick}
              onChange={(e) => { setRegionPick(e.target.value); onSetRegion(build.id, e.target.value); }}
              className="rounded-lg px-2 py-1 text-[10px] outline-none cursor-pointer"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
            >
              {REGIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>

            {build.is_verified ? (
              <button
                onClick={() => onUnverify(build.id)}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }}
              >
                {isLoading ? <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] border-t-[var(--color-danger)] rounded-full animate-spin" /> : <i className="ri-shield-cross-line text-[10px]" />}
                Remove Verified
              </button>
            ) : (
              <button
                onClick={() => onVerify(build.id, regionPick)}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", color: "#15803d" }}
              >
                {isLoading ? <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] border-t-[var(--color-success)] rounded-full animate-spin" /> : <i className="ri-shield-check-line text-[10px]" />}
                Verify &amp; Feature
              </button>
            )}

            {build.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 ml-auto">
                {build.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}>#{tag}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerifiedBuildsTab() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const palette = usePalette();
  const [builds, setBuilds] = useState<CommunityBuild[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "verified" | "unverified">("all");
  const [search, setSearch] = useState("");

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("community_rigs").select("*").order("upvotes", { ascending: false });
    if (!error && data) setBuilds(data as CommunityBuild[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleVerify = async (id: string, region: string) => {
    setVerifying(id);
    const { error } = await supabase.from("community_rigs").update({
      is_verified: true, verified_at: new Date().toISOString(), verified_by: user?.id ?? null, featured_region: region || null,
    }).eq("id", id);
    if (error) { showToast("Failed to verify build", "error"); } else {
      setBuilds((prev) => prev.map((b) => b.id === id ? { ...b, is_verified: true, verified_at: new Date().toISOString(), featured_region: region || null } : b));
      showToast("Build verified and featured!", "success");
    }
    setVerifying(null);
  };

  const handleUnverify = async (id: string) => {
    setVerifying(id);
    const { error } = await supabase.from("community_rigs").update({ is_verified: false, verified_at: null, verified_by: null, featured_region: null }).eq("id", id);
    if (error) { showToast("Failed to remove verification", "error"); } else {
      setBuilds((prev) => prev.map((b) => b.id === id ? { ...b, is_verified: false, verified_at: null, featured_region: null } : b));
      showToast("Verification removed", "info");
    }
    setVerifying(null);
  };

  const handleSetRegion = async (id: string, region: string) => {
    await supabase.from("community_rigs").update({ featured_region: region || null }).eq("id", id);
    setBuilds((prev) => prev.map((b) => b.id === id ? { ...b, featured_region: region || null } : b));
  };

  const verifiedCount = builds.filter((b) => b.is_verified).length;
  const unverifiedCount = builds.length - verifiedCount;

  const filtered = builds
    .filter((b) => filter === "all" || (filter === "verified" ? b.is_verified : !b.is_verified))
    .filter((b) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        ((b.system_snapshot?.name as string) ?? "").toLowerCase().includes(q) ||
        (b.display_name ?? "").toLowerCase().includes(q) ||
        (b.system_type ?? "").toLowerCase().includes(q)
      );
    });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: text }}>Verified Builds</h2>
          <p className="text-sm mt-0.5" style={{ color: textMuted }}>
            {builds.length} total ·{" "}
            <span className="font-semibold" style={{ color: "#16a34a" }}>{verifiedCount} verified</span>
            {" · "}
            <span style={{ color: textFaint }}>{unverifiedCount} pending review</span>
          </p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
          <i className="ri-refresh-line text-xs" />Refresh
        </button>
      </div>

      {/* How it works callout */}
      <div className="rounded-xl px-4 py-3 flex items-start gap-3" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
        <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: accent }} />
        <div>
          <p className="text-xs font-bold mb-0.5" style={{ color: text }}>How verified builds work</p>
          <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>
            Verified builds appear in the <strong>Featured Builds</strong> section on the Community Builds page.
            Assign a region to slot them into the regional grid. Up to 4 verified builds show as featured — highest upvotes first.
            Builds without a region still get the verified badge but don&apos;t appear in the featured grid.
          </p>
        </div>
      </div>

      {/* Featured grid preview */}
      {verifiedCount > 0 && (
        <div className="rounded-xl p-4" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Featured Grid Preview</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {builds.filter((b) => b.is_verified && b.featured_region).sort((a, b) => b.upvotes - a.upvotes).slice(0, 4).map((b) => {
              const meta = SYSTEM_TYPE_META[b.system_type] ?? SYSTEM_TYPE_META.van;
              return (
                <div key={b.id} className="rounded-xl p-3" style={{ background: cardBg, border: "1px solid rgba(34,197,94,0.2)" }}>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
                    <span className="text-[10px] font-bold truncate" style={{ color: textMuted }}>{REGIONS.find((r) => r.value === b.featured_region)?.label ?? b.featured_region}</span>
                  </div>
                  <p className="text-[10px] font-bold truncate" style={{ color: text }}>{(b.system_snapshot?.name as string) ?? "Build"}</p>
                  <p className="text-[9px]" style={{ color: textFaint }}>{b.display_name}</p>
                  <div className="flex items-center gap-1 mt-1.5">
                    <i className="ri-shield-check-fill text-[9px]" style={{ color: "#16a34a" }} />
                    <span className="text-[9px]" style={{ color: "#16a34a" }}>Verified</span>
                  </div>
                </div>
              );
            })}
            {Array.from({ length: Math.max(0, 4 - builds.filter((b) => b.is_verified && b.featured_region).length) }).map((_, i) => (
              <div key={`empty-${i}`} className="rounded-xl p-3 flex items-center justify-center" style={{ border: `1px dashed ${border}`, background: "transparent" }}>
                <p className="text-[9px] text-center" style={{ color: textFaint }}>Empty slot<br />verify a build</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          {(["all", "verified", "unverified"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={filter === f
                ? { background: accent, color: "white" }
                : { color: textMuted }}
            >
              {f === "all" ? `All (${builds.length})` : f === "verified" ? `Verified (${verifiedCount})` : `Unverified (${unverifiedCount})`}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search builds..."
            className="w-full rounded-xl pl-8 pr-3 py-2 text-xs focus:outline-none transition-colors"
            style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
            onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
            onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
          />
        </div>
      </div>

      {/* Build list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl gap-3" style={{ border: `1px dashed ${border}`, background: sidebarBg }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
            <i className="ri-community-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="text-sm font-medium" style={{ color: textMuted }}>No builds found</p>
          <p className="text-xs" style={{ color: textFaint }}>Community builds will appear here once users share them</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((build) => (
            <BuildRow
              key={build.id}
              build={build}
              onVerify={handleVerify}
              onUnverify={handleUnverify}
              onSetRegion={handleSetRegion}
              verifying={verifying}
              accent={accent}
              border={border}
              text={text}
              textMuted={textMuted}
              textFaint={textFaint}
              cardBg={cardBg}
              sidebarBg={sidebarBg}
            />
          ))}
        </div>
      )}
    </div>
  );
}
