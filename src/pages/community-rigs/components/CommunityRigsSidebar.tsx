import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import {
  OffGridSystem,
  loadAllSystemsAsync,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";

interface CommunityBuild {
  id: string;
  system_type: string;
  system_snapshot?: { name?: string } | null;
  display_name?: string;
  is_anonymous?: boolean;
  upvotes?: number;
}

interface Props {
  communityBuilds: CommunityBuild[];
  onOpenSimilar?: (build: CommunityBuild) => void;
  isPreview: boolean;
}

export default function CommunityRigsSidebar({
  communityBuilds,
  onOpenSimilar,
  isPreview,
}: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { savedIds, isSaved, toggle, count: savedCount } = useSavedBuilds();
  const [userRigs, setUserRigs] = useState<OffGridSystem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    loadAllSystemsAsync(user.id)
      .then((rigs) => {
        setUserRigs(rigs);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [user]);

  const userTypes = [...new Set(userRigs.map((r) => r.type))];
  const similarCount = communityBuilds.filter((b) =>
    userTypes.includes(b.system_type)
  ).length;

  // Resolve saved builds from communityBuilds list
  const savedBuilds = communityBuilds.filter((b) => savedIds.has(b.id));

  return (
    <div className="space-y-5">
      {/* Navigation */}
      <div
        className="rounded-xl border p-4"
        style={{
          background: "var(--color-card)",
          borderColor: "var(--color-border)",
        }}
      >
        <a
          href="/rigs"
          className="flex items-center gap-2 text-sm font-semibold cursor-pointer transition-colors"
          style={{ color: "var(--color-build)" }}
        >
          <div className="w-6 h-6 flex items-center justify-center">
            <i className="ri-arrow-left-line" />
          </div>
          Back to My Rig
        </a>
      </div>

      {/* Saved builds — real localStorage feature */}
      {savedCount > 0 && (
        <div
          className="rounded-xl border p-4"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-border)",
          }}
        >
          <h3
            className="text-[10px] font-black uppercase tracking-widest mb-3 flex items-center gap-1.5"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-heart-fill text-xs" style={{ color: "var(--color-build)" }} />
            Saved Builds
            <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
              {savedCount}
            </span>
          </h3>
          <div className="space-y-1.5">
            {savedBuilds.slice(0, 5).map((build) => {
              const meta = SYSTEM_TYPE_META[build.system_type as keyof typeof SYSTEM_TYPE_META] ?? SYSTEM_TYPE_META.van;
              return (
                <button
                  key={build.id}
                  onClick={() => onOpenSimilar?.(build)}
                  className="w-full flex items-center gap-2.5 p-2 rounded-lg text-left transition-colors cursor-pointer"
                  style={{ background: "var(--color-surface-muted)" }}
                >
                  <div
                    className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${meta.color}15` }}
                  >
                    <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                      {build.system_snapshot?.name || "Unnamed Build"}
                    </p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      {meta.label}
                    </p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); toggle(build.id); }}
                    className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0"
                  >
                    <i className="ri-heart-fill text-xs" style={{ color: "var(--color-build)" }} />
                  </button>
                </button>
              );
            })}
          </div>
          {savedBuilds.length > 5 && (
            <p className="mt-2 text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
              +{savedBuilds.length - 5} more saved
            </p>
          )}
        </div>
      )}

      {/* Your Fleet */}
      {user && userRigs.length > 0 && (
        <div
          className="rounded-xl border p-4"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-border)",
          }}
        >
          <h3
            className="text-[10px] font-black uppercase tracking-widest mb-3"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Your Fleet
          </h3>
          <div className="space-y-1.5">
            {userRigs.slice(0, 4).map((rig) => {
              const meta = SYSTEM_TYPE_META[rig.type];
              return (
                <a
                  key={rig.id}
                  href={`/rigs/${rig.id}`}
                  className="flex items-center gap-2.5 p-2 rounded-lg text-left transition-colors cursor-pointer"
                  style={{ background: "var(--color-surface-muted)" }}
                >
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${meta.color}15` }}
                  >
                    <i
                      className={`${meta.icon} text-sm`}
                      style={{ color: meta.color }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-xs font-semibold truncate"
                      style={{ color: "var(--color-ink)" }}
                    >
                      {rig.name || "Unnamed Rig"}
                    </p>
                    <p
                      className="text-[10px]"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      {meta.label} &middot; {rig.voltage}V
                    </p>
                  </div>
                  <div className="w-5 h-5 flex items-center justify-center">
                    <i
                      className="ri-arrow-right-s-line text-xs"
                      style={{ color: "var(--color-ink-faint)" }}
                    />
                  </div>
                </a>
              );
            })}
          </div>
          {userRigs.length > 4 && (
            <a
              href="/rigs"
              className="mt-2 text-[11px] font-medium block cursor-pointer hover:underline"
              style={{ color: "var(--color-build)" }}
            >
              View all {userRigs.length} rigs &rarr;
            </a>
          )}
        </div>
      )}

      {/* Matching builds teaser */}
      {user && similarCount > 0 && (
        <div
          className="rounded-xl border p-4"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-border)",
          }}
        >
          <h3
            className="text-[10px] font-black uppercase tracking-widest mb-2"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Similar to Your Setup
          </h3>
          <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
            {similarCount} community {similarCount === 1 ? "build" : "builds"} match
            your rig type{userTypes.length > 1 ? "s" : ""}
            {isPreview && (
              <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                Sample
              </span>
            )}
          </p>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {userTypes.slice(0, 3).map((type) => {
              const meta = SYSTEM_TYPE_META[type];
              return (
                <span
                  key={type}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold border"
                  style={{
                    background: `${meta.color}10`,
                    borderColor: `${meta.color}30`,
                    color: meta.color,
                  }}
                >
                  <i className={`${meta.icon} text-[10px]`} />
                  {meta.label.split(" / ")[0]}
                </span>
              );
            })}
          </div>
          <button
            onClick={() => {
              const firstMatch = communityBuilds.find((b) =>
                userTypes.includes(b.system_type)
              );
              if (firstMatch && onOpenSimilar) onOpenSimilar(firstMatch);
            }}
            className="w-full py-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap"
            style={{
              borderColor: "var(--color-build)",
              color: "var(--color-build)",
              background: "transparent",
            }}
          >
            Browse matching builds
          </button>
        </div>
      )}

      {/* Create your first rig */}
      {user && userRigs.length === 0 && !loading && (
        <div
          className="rounded-xl border p-4"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-border)",
          }}
        >
          <h3
            className="text-sm font-bold mb-1"
            style={{ color: "var(--color-ink)" }}
          >
            Create Your First Rig
          </h3>
          <p
            className="text-xs mb-3 leading-relaxed"
            style={{ color: "var(--color-ink-muted)" }}
          >
            You are browsing community builds but have not created a rig yet.
            Start with a template from this page or build from scratch.
          </p>
          <a
            href="/new-rig"
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-line" />
            Start Building
          </a>
        </div>
      )}

      {/* Guest CTA */}
      {!user && (
        <div
          className="rounded-xl border p-4"
          style={{
            background: "var(--color-card)",
            borderColor: "var(--color-border)",
          }}
        >
          <h3
            className="text-sm font-bold mb-1"
            style={{ color: "var(--color-ink)" }}
          >
            Start Your Own Rig
          </h3>
          <p
            className="text-xs mb-3 leading-relaxed"
            style={{ color: "var(--color-ink-muted)" }}
          >
            Browse builds for inspiration, then create your own off-grid setup.
            Sign in to save rigs and track your builds.
          </p>
          <a
            href="/new-rig"
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap mb-2"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-line" />
            Create a Rig
          </a>
          <a
            href="/auth"
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap"
            style={{
              borderColor: "var(--color-border)",
              color: "var(--color-ink-muted)",
            }}
          >
            <i className="ri-user-line" />
            Sign In to Save
          </a>
        </div>
      )}

      {/* Why copy? */}
      <div
        className="rounded-xl border p-4"
        style={{
          background: "var(--color-card)",
          borderColor: "var(--color-border)",
        }}
      >
        <h3
          className="text-[10px] font-black uppercase tracking-widest mb-2"
          style={{ color: "var(--color-ink-faint)" }}
        >
          Why copy a rig?
        </h3>
        <p
          className="text-xs leading-relaxed"
          style={{ color: "var(--color-ink-muted)" }}
        >
          Copying a community build copies the <strong>hardware setup</strong>{" "}
          (battery, solar panels, MPPT, inverter, DC-DC). You&apos;ll add your own{" "}
          <strong>loads and location</strong> afterwards.
        </p>
      </div>

      {/* Preview mode note in sidebar */}
      {isPreview && (
        <div
          className="rounded-xl border p-4"
          style={{
            background: "#fef3c7",
            borderColor: "#fbbf24",
          }}
        >
          <div className="flex items-start gap-2">
            <i className="ri-information-line text-sm text-amber-700 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-amber-900">
                Preview Mode
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                Community rigs are sample data. Once real builders start sharing,
                this sidebar will show live data, saved builds, and matching rigs.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}