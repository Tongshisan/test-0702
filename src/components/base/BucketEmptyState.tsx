import { Link } from "react-router-dom";
import { trackEvent } from "@/lib/telemetry";
import type { BucketId } from "@/lib/bucketRegistry";
import { getBucket } from "@/lib/bucketRegistry";

interface BucketEmptyStateProps {
  bucketId: BucketId;
  context?: "no_rigs" | "no_trips" | "no_posts" | "no_campsites" | "generic";
  customMessage?: string;
  customCta?: { label: string; route: string; icon: string };
}

const EMPTY_STATE_CONFIG: Record<string, { icon: string; title: string; body: string; cta: { label: string; route: string; icon: string } }> = {
  no_rigs: {
    icon: "ri-tools-line",
    title: "No rig set up yet",
    body: "Set up your first rig to unlock all the My Rig tools — load calculator, cable checker, monitoring, and more.",
    cta: { label: "Start Your Rig — 60 sec", route: "/new-rig", icon: "ri-hammer-line" },
  },
  no_trips: {
    icon: "ri-map-2-line",
    title: "No trips planned yet",
    body: "Plan your first trip to see solar forecasts, campsite matching, and route viability checks.",
    cta: { label: "Plan a Trip", route: "/trip-planner", icon: "ri-route-line" },
  },
  no_posts: {
    icon: "ri-group-line",
    title: "No activity yet",
    body: "Join the conversation — ask questions, share your build, or browse community rigs for inspiration.",
    cta: { label: "Browse Community", route: "/community-hub", icon: "ri-group-line" },
  },
  no_campsites: {
    icon: "ri-tent-line",
    title: "No campsites saved",
    body: "Discover solar-scored campsites and save your favorites for your next adventure.",
    cta: { label: "Find Campsites", route: "/campsites", icon: "ri-tent-line" },
  },
  generic: {
    icon: "ri-apps-line",
    title: "Nothing here yet",
    body: "Explore this bucket to discover tools and features built for your off-grid journey.",
    cta: { label: "Explore", route: "/", icon: "ri-arrow-right-line" },
  },
};

export default function BucketEmptyState({ bucketId, context = "generic", customMessage, customCta }: BucketEmptyStateProps) {
  const bucket = getBucket(bucketId);
  const config = EMPTY_STATE_CONFIG[context] || EMPTY_STATE_CONFIG.generic;

  const cta = customCta || config.cta;

  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      <div
        className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4"
        style={{ background: `${bucket.accentColor}10` }}
      >
        <i className={`${config.icon} text-2xl`} style={{ color: bucket.accentColor }} />
      </div>
      <h3 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>
        {config.title}
      </h3>
      <p className="text-sm max-w-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>
        {customMessage || config.body}
      </p>
      <Link
        to={cta.route}
        onClick={() => trackEvent("empty_state_cta_click", { bucketId, context })}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:-translate-y-0.5"
        style={{ background: bucket.accentColor }}
      >
        <i className={`${cta.icon} text-xs`} />
        {cta.label}
      </Link>
    </div>
  );
}