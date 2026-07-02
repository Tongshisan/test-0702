import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import ShareMyRigModal from "@/pages/community-hub/components/ShareMyRigModal";

interface FeaturedRig {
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
  image: string;
}

function getRigName(snapshot: Record<string, unknown> | null): string {
  if (!snapshot) return "Unnamed Rig";
  return (snapshot.nickname as string) ?? (snapshot.name as string) ?? "Unnamed Rig";
}

function getRigImage(snapshot: Record<string, unknown> | null): string {
  if (!snapshot) return "";
  return (snapshot.photoUrl as string) ?? (snapshot.photo_url as string) ?? "";
}

function getRigChemistry(snapshot: Record<string, unknown> | null): string {
  if (!snapshot) return "LiFePO4";
  const ec = snapshot.existingComponents as Record<string, unknown> | null;
  const battery = ec?.battery as Record<string, unknown> | null;
  return (battery?.chemistry as string) ?? "LiFePO4";
}

function getRigLocation(snapshot: Record<string, unknown> | null, featuredRegion: string | null): string {
  if (featuredRegion) return featuredRegion;
  if (!snapshot) return "Unknown";
  return (snapshot.locationHint as string) ?? (snapshot.location as string) ?? "Unknown";
}

function getRigHealth(snapshot: Record<string, unknown> | null, upvotes: number): number {
  const baseHealth = 75;
  const upvoteBonus = Math.min(upvotes * 2, 20);
  const snap = snapshot as Record<string, unknown> | null;
  const hasComponents = !!(snap?.existingComponents ?? snap?.atomicInventory);
  const componentBonus = hasComponents ? 5 : 0;
  return Math.min(99, baseHealth + upvoteBonus + componentBonus);
}

export default function BuilderSpotlight() {
  const [rigs, setRigs] = useState<FeaturedRig[]>([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchRigs() {
      setLoading(true);
      try {
        const { data } = await supabase
          .from("community_rigs")
          .select("*, profiles:profiles(id, display_name)")
          .not("published_at", "is", null)
          .order("upvotes", { ascending: false })
          .limit(5);

        if (cancelled) return;

        if (data && data.length > 0) {
          const mapped: FeaturedRig[] = data.map((row: unknown) => {
            const r = row as {
              id: string;
              system_snapshot: Record<string, unknown> | null;
              system_type: string | null;
              voltage: number | null;
              tags: string[] | null;
              upvotes: number | null;
              featured_region: string | null;
              profiles: { display_name: string | null } | null;
            };
            const snapshot = r.system_snapshot;
            const profileName = r.profiles?.display_name ?? "Anonymous";
            return {
              id: r.id,
              name: getRigName(snapshot),
              author: profileName,
              avatar_initials: profileName.slice(0, 2).toUpperCase(),
              system_type: r.system_type ?? "van",
              voltage: r.voltage ?? 12,
              chemistry: getRigChemistry(snapshot),
              health: getRigHealth(snapshot, r.upvotes ?? 0),
              location: getRigLocation(snapshot, r.featured_region ?? null),
              tags: r.tags ?? [],
              image: getRigImage(snapshot),
            };
          });
          setRigs(mapped);
        } else {
          setRigs([]);
        }
      } catch (err) {
        console.error("[BuilderSpotlight] Fetch error:", err);
        setRigs([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchRigs();
    return () => { cancelled = true; };
  }, []);

  // Auto-rotate only if there are real rigs
  useEffect(() => {
    if (rigs.length <= 1) return;
    const interval = setInterval(() => {
      setIsAnimating(true);
      setTimeout(() => {
        setIndex((prev) => (prev + 1) % rigs.length);
        setIsAnimating(false);
      }, 300);
    }, 8000);
    return () => clearInterval(interval);
  }, [rigs.length]);

  // Loading skeleton
  if (loading) {
    return (
      <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
          <div className="h-3 w-32 skeleton-shimmer" />
        </div>
        <div className="flex flex-col sm:flex-row">
          <div className="sm:w-48 h-40 sm:h-auto skeleton-shimmer" />
          <div className="flex-1 p-4">
            <div className="h-4 w-3/4 skeleton-shimmer mb-2" />
            <div className="h-3 w-full skeleton-shimmer mb-1" />
            <div className="h-3 w-5/6 skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  // No rigs — show CTA
  if (rigs.length === 0) {
    return (
      <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-2">
            <i className="ri-stack-line text-sm" style={{ color: "var(--color-build)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Featured Community Rigs</span>
          </div>
        </div>
        <div className="p-5 text-center">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "var(--color-surface-muted)" }}>
            <i className="ri-stack-line text-xl" style={{ color: "var(--color-build)" }} />
          </div>
          <p className="text-xs font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
            No rigs shared yet — be the first
          </p>
          <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
            Share your off-grid build and get featured in the community spotlight.
          </p>
          <button
            onClick={() => setShowShareModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-circle-line" />Share Your Rig
          </button>
        </div>
        <ShareMyRigModal open={showShareModal} onClose={() => setShowShareModal(false)} />
      </div>
    );
  }

  const rig = rigs[index] ?? rigs[0];
  const initials = (rig.author ?? "A").slice(0, 2).toUpperCase();

  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="p-4" style={{ borderBottom: "1px solid var(--color-border)" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="ri-stack-line text-sm" style={{ color: "var(--color-build)" }} />
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Featured Community Rigs</span>
            {rigs.length > 1 && (
              <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                {rigs.length} featured
              </span>
            )}
          </div>
          <button
            onClick={() => setShowShareModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-circle-line text-[10px]" />Share Your Rig
          </button>
        </div>
      </div>

      <div className={`transition-opacity duration-300 ${isAnimating ? "opacity-0" : "opacity-100"}`}>
        <div className="flex flex-col sm:flex-row">
          <div className="sm:w-48 h-40 sm:h-auto flex-shrink-0 overflow-hidden" style={{ background: "var(--color-surface-subtle)" }}>
            {rig.image ? (
              <img
                src={rig.image}
                alt={rig.name}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <i className="ri-image-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
            )}
          </div>

          <div className="flex-1 p-4">
            <div className="flex items-start gap-3 mb-3">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-full font-black text-sm text-white flex-shrink-0"
                style={{ background: "var(--color-build)" }}
              >
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{rig.author}</span>
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)", color: "var(--color-build)", border: `1px solid color-mix(in srgb, var(--color-build) 20%, transparent)` }}>
                    {rig.system_type === "van" ? "Van Builder" : rig.system_type === "cabin" ? "Cabin Builder" : rig.system_type === "marine" ? "Marine Builder" : "Builder"}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-map-pin-line text-[9px] mr-0.5" />{rig.location ?? "Unknown"}
                  </span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-heart-pulse-line text-[9px] mr-0.5" />{rig.health}% health
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>{rig.name}</p>

            <div className="flex items-center gap-2 flex-wrap mb-3">
              {rig.tags.map((tag) => (
                <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-md font-semibold" style={{ background: "var(--color-learn-08)", color: "var(--color-learn)", border: "1px solid var(--color-learn-15)" }}>
                  {tag}
                </span>
              ))}
              <span className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                {rig.voltage}V · {rig.chemistry}
              </span>
            </div>

            <Link
              to="/community-rigs"
              className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-learn)" }}
            >
              View all community rigs →
            </Link>
          </div>
        </div>
      </div>

      {/* Dot indicators — only if multiple rigs */}
      {rigs.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 py-3" style={{ borderTop: "1px solid var(--color-border)" }}>
          {rigs.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className="w-2 h-2 rounded-full transition-all cursor-pointer"
              style={{
                background: i === index ? "var(--color-build)" : "var(--color-border)",
                transform: i === index ? "scale(1.2)" : "scale(1)",
              }}
            />
          ))}
        </div>
      )}

      <ShareMyRigModal open={showShareModal} onClose={() => setShowShareModal(false)} />
    </div>
  );
}