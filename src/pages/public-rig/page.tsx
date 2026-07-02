/**
 * Public Rig View — Shareable public page for any rig
 *
 * Accessible via /public-rig/:code (e.g. /public-rig/B7X9K2)
 * Shows system overview, components, build journey without auth.
 * Used for sharing rigs on social media, forums, meetups.
 */

import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { normalizeAndValidateSystem, type ZodOffGridSystem } from "@/lib/systemSchema";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";
import FadeIn from "@/components/base/FadeIn";
import RigJourneyTimeline from "@/components/feature/RigJourneyTimeline";
import SystemDiagram from "@/components/feature/SystemDiagram";
import RigMotto from "@/components/feature/RigMotto";
import TierBadge, { TierAvatarFrame } from "@/components/feature/TierBadge";
import { getTierFromSubscription } from "@/components/feature/TierBadge";
import { useToast } from "@/contexts/ToastContext";

interface PublicRigData {
  system: ZodOffGridSystem;
  profile: {
    display_name: string | null;
    avatar_url: string | null;
    contributor_level: string | null;
  } | null;
  rigCode: string;
  isPublic: boolean;
}

export default function PublicRigPage() {
  const { code } = useParams<{ code: string }>();
  const [data, setData] = useState<PublicRigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  const [showEmbed, setShowEmbed] = useState(false);

  useEffect(() => {
    if (!code) {
      setError("No rig code provided");
      setLoading(false);
      return;
    }

    async function loadPublicRig() {
      try {
        // Find system by rig code
        const { data: systemRow, error: systemError } = await supabase
          .from("saved_systems")
          .select("*, profiles:user_id (display_name, avatar_url, contributor_level)")
          .eq("rig_code", code.toUpperCase())
          .maybeSingle();

        if (systemError || !systemRow) {
          setError("Rig not found — check the code and try again");
          setLoading(false);
          return;
        }

        // Check if public
        const isPublic = systemRow.rig_code_public === true;
        if (!isPublic) {
          setError("This rig is private — ask the owner to make it public");
          setLoading(false);
          return;
        }

        // Validate with Zod — never trust raw Supabase rows
        const system = normalizeAndValidateSystem({
          id: systemRow.id,
          name: systemRow.name,
          type: systemRow.system_type,
          color: systemRow.system_color ?? "#f97316",
          voltage: systemRow.voltage_num ?? 12,
          powerMode: systemRow.power_mode ?? "ac-dc",
          vehicleMake: systemRow.vehicle_make ?? null,
          vehicleModel: systemRow.vehicle_model ?? null,
          vehicleYear: systemRow.vehicle_year_text ?? null,
          vehicleColor: systemRow.vehicle_color ?? null,
          alternator: systemRow.alternator ?? null,
          existingComponents: systemRow.existing_components ?? {
            battery: null, inverter: null, panels: null, mppt: null, dcdc: null,
          },
          locationProfileIds: systemRow.location_profile_ids ?? [],
          activeLocationProfileId: systemRow.active_location_profile_id ?? null,
          photoUrl: systemRow.photo_url ?? null,
          sortOrder: systemRow.sort_order ?? 0,
          buildStatus: systemRow.build_status ?? null,
          primaryUse: systemRow.primary_use ?? null,
          locationHint: systemRow.location_hint ?? null,
          autonomyDays: systemRow.autonomy_days ?? 2,
          createdAt: systemRow.created_at,
          updatedAt: systemRow.updated_at,
        });

        setData({
          system,
          profile: systemRow.profiles ?? null,
          rigCode: code!.toUpperCase(),
          isPublic,
        });
      } catch {
        setError("Something went wrong loading this rig");
      } finally {
        setLoading(false);
      }
    }

    loadPublicRig();
  }, [code]);

  const handleShare = useCallback(async () => {
    const url = `${window.location.origin}/public-rig/${code}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Check out ${data?.system.name ?? "this rig"}`,
          text: `View this off-grid build on DIY Off-Grid Advisor`,
          url,
        });
      } catch {
        // User cancelled
      }
    } else {
      navigator.clipboard.writeText(url);
      showToast("Link copied to clipboard", "success", 2000);
    }
  }, [code, data, showToast]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--color-surface-subtle)" }}>
        <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-surface-border)", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "var(--color-surface-subtle)" }}>
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "var(--color-error)10" }}>
            <i className="ri-error-warning-line text-2xl" style={{ color: "var(--color-error)" }} />
          </div>
          <h1 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>Rig Not Found</h1>
          <p className="text-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>{error}</p>
          <a
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            style={{ background: "var(--color-learn)", color: "white" }}
          >
            <i className="ri-home-line" />
            Go Home
          </a>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { system, profile, rigCode } = data;
  const meta = SYSTEM_TYPE_META[system.type];
  const displayName = system.name;
  const tier = getTierFromSubscription(
    (profile?.stripe_subscription_status as string | null) ?? null,
    (profile?.stripe_subscription_id as string | null) ?? null
  );

  return (
    <div className="min-h-screen" style={{ background: "var(--color-surface-subtle)" }}>
      {/* SEO Meta */}
      <PublicRigMeta system={system} rigCode={rigCode} />

      {/* Header */}
      <div className="px-4 py-4 flex items-center justify-between" style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-surface-border)" }}>
        <a href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-learn)15" }}>
            <i className="ri-leaf-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Off-Grid Advisor</span>
        </a>
        <button
          onClick={handleShare}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer"
          style={{ background: "var(--color-learn)12", color: "var(--color-learn)" }}
        >
          <i className="ri-share-line" />
          Share
        </button>
      </div>

      <FadeIn>
        <div className="max-w-2xl mx-auto px-4 py-8">
          {/* Rig Hero Card */}
          <div
            className="rounded-2xl overflow-hidden mb-6"
            style={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-surface-border)",
            }}
          >
            {/* Hero gradient */}
            <div
              className="px-6 py-8 text-center"
              style={{
                background: `linear-gradient(135deg, ${meta.color}10 0%, var(--color-surface) 60%)`,
              }}
            >
              <TierAvatarFrame tier={tier} size="lg">
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{ background: `${meta.color}15` }}
                >
                  <i className={`${meta.icon} text-3xl`} style={{ color: meta.color }} />
                </div>
              </TierAvatarFrame>

              <h1 className="text-2xl font-bold mt-4" style={{ color: "var(--color-ink)" }}>
                {displayName}
              </h1>

              {system.name && system.name !== displayName && (
                <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>
                  "{system.name}"
                </p>
              )}

              <div className="flex items-center justify-center gap-2 mt-3 flex-wrap">
                <span
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold"
                  style={{ background: `${meta.color}15`, color: meta.color }}
                >
                  {meta.label}
                </span>
                <span
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold"
                  style={{ background: "var(--color-bg)", color: "var(--color-ink-muted)" }}
                >
                  {system.voltage}V
                </span>
                {system.vehicleMake && (
                  <span
                    className="px-2.5 py-1 rounded-full text-[10px] font-bold"
                    style={{ background: "var(--color-bg)", color: "var(--color-ink-muted)" }}
                  >
                    {system.vehicleMake} {system.vehicleModel}
                  </span>
                )}
                <TierBadge tier={tier} size="sm" />
              </div>

              {/* Motto */}
              {system.motto && (
                <div className="mt-4 flex items-center justify-center gap-1.5">
                  <i className="ri-double-quotes-l text-xs" style={{ color: "var(--color-ink-faint)" }} />
                  <span className="text-sm italic" style={{ color: "var(--color-ink-muted)" }}>{system.motto}</span>
                  <i className="ri-double-quotes-r text-xs" style={{ color: "var(--color-ink-faint)" }} />
                </div>
              )}
            </div>

            {/* Owner */}
            {profile && (
              <div
                className="px-6 py-3 flex items-center gap-3"
                style={{ borderTop: "1px solid var(--color-surface-border)" }}
              >
                <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center" style={{ background: "var(--color-bg)" }}>
                  {profile.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <i className="ri-user-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                    {profile.display_name ?? "Anonymous Builder"}
                  </p>
                  {profile.contributor_level && (
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {profile.contributor_level}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Rig Code */}
          <div
            className="rounded-xl p-4 mb-6 flex items-center justify-between"
            style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
          >
            <div>
              <p className="text-[10px] uppercase tracking-wider font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>
                Rig Code
              </p>
              <p className="text-xl font-mono font-bold tracking-[0.15em]" style={{ color: "var(--color-ink)" }}>
                {rigCode}
              </p>
            </div>
            <button
              onClick={() => navigator.clipboard.writeText(`${window.location.origin}/public-rig/${rigCode}`)}
              className="px-3 py-2 rounded-lg text-xs font-bold cursor-pointer"
              style={{ background: "var(--color-learn)12", color: "var(--color-learn)" }}
            >
              <i className="ri-file-copy-line mr-1" />
              Copy Link
            </button>
          </div>

          {/* System Diagram */}
          <div className="mb-6">
            <h2 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ color: "var(--color-ink)" }}>
              <i className="ri-cpu-line" style={{ color: "var(--color-learn)" }} />
              What's In This Rig
            </h2>
            <SystemDiagram />
          </div>

          {/* Build Journey */}
          <div className="mb-6">
            <h2 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ color: "var(--color-ink)" }}>
              <i className="ri-route-line" style={{ color: "var(--color-learn)" }} />
              Build Journey
            </h2>
            <RigJourneyTimeline />
          </div>

          {/* Embed Generator */}
          <div className="mb-6">
            <button
              onClick={() => setShowEmbed((v) => !v)}
              className="flex items-center gap-2 text-sm font-bold cursor-pointer mb-3"
              style={{ color: "var(--color-ink)" }}
            >
              <i className="ri-code-box-line" style={{ color: "var(--color-learn)" }} />
              Embed on Your Blog
              <i className={showEmbed ? "ri-arrow-up-s-line ml-auto" : "ri-arrow-down-s-line ml-auto"} />
            </button>
            {showEmbed && (
              <div
                className="rounded-xl p-4"
                style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
              >
                <p className="text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
                  Copy this code to embed your rig on any website or forum:
                </p>
                <div className="relative">
                  <pre
                    className="text-[10px] p-3 rounded-lg overflow-x-auto font-mono"
                    style={{ background: "var(--color-bg)", color: "var(--color-ink)", border: "1px solid var(--color-surface-border)" }}
                  >
{`<iframe
  src="${window.location.origin}/public-rig/${rigCode}?embed=true"
  width="100%"
  height="600"
  frameborder="0"
  style="border-radius: 12px; border: 1px solid #e0dbd0;"
  title="${displayName} — Off-Grid Build"
></iframe>`}
                  </pre>
                  <button
                    onClick={() => {
                      const embedCode = `<iframe src="${window.location.origin}/public-rig/${rigCode}?embed=true" width="100%" height="600" frameborder="0" style="border-radius: 12px; border: 1px solid #e0dbd0;" title="${displayName} — Off-Grid Build"></iframe>`;
                      navigator.clipboard.writeText(embedCode);
                      showToast("Embed code copied!", "success", 2000);
                    }}
                    className="absolute top-2 right-2 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer"
                    style={{ background: "var(--color-learn)", color: "white" }}
                  >
                    <i className="ri-file-copy-line mr-1" />
                    Copy
                  </button>
                </div>
                <p className="text-[10px] mt-2" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-information-line mr-1" />
                  Works on WordPress, Ghost, Notion, and most forum platforms that support HTML.
                </p>
              </div>
            )}
          </div>

          {/* CTA */}
          <div className="text-center py-6">
            <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>
              Want to build your own off-grid system?
            </p>
            <a
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer"
              style={{ background: "var(--color-learn)", color: "white" }}
            >
              <i className="ri-rocket-line" />
              Start Your Build
            </a>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}

// ── SEO Meta Component ─────────────────────────────────────────────────────
function PublicRigMeta({ system, rigCode }: { system: ZodOffGridSystem; rigCode: string }) {
  const meta = SYSTEM_TYPE_META[system.type] ?? SYSTEM_TYPE_META.van;
  const displayName = getDisplayName(system);
  const title = `${displayName} — ${meta.label} Build | Off-Grid Advisor`;
  const description = `View ${displayName}, a ${system.voltage}V ${meta.label.toLowerCase()} build. Rig code: ${rigCode}. See components, build journey, and system diagram.`;

  useEffect(() => {
    document.title = title;

    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(name.startsWith("og:") ? "property" : "name", name);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    setMeta("description", description);
    setMeta("og:title", title);
    setMeta("og:description", description);
    setMeta("og:type", "article");
    setMeta("og:url", `${window.location.origin}/public-rig/${rigCode}`);
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", title);
    setMeta("twitter:description", description);

    return () => {
      document.title = "DIY Off-Grid Advisor";
    };
  }, [title, description, rigCode]);

  return null;
}