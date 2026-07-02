/**
 * CommunitySidebar — Standardised sidebar for the Community Hub.
 *
 * Composes SidebarWidget wrappers around all sidebar sections.
 * Uses the unified sidebar widget system for consistent card styling,
 * title formatting, and spacing.
 */

import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import SidebarWidget from "@/components/feature/sidebar-widgets/SidebarWidget";
import BuildContextWidget from "@/components/feature/sidebar-widgets/BuildContextWidget";
import QuickActionsWidget from "@/components/feature/sidebar-widgets/QuickActionsWidget";
import SmartHandoffWidget from "@/components/feature/sidebar-widgets/SmartHandoffWidget";
import TrendingTagsWidget from "@/components/feature/sidebar-widgets/TrendingTagsWidget";
import DailyRituals from "@/pages/community-hub/components/DailyRituals";
import BuilderMatchCard from "@/pages/community-hub/components/BuilderMatchCard";
import MarketplaceSidebarWidget from "@/pages/marketplace/components/MarketplaceSidebarWidget";
import WattCommunityNudge from "@/pages/community-hub/components/WattCommunityNudge";
import RecentlyShippedWidget from "@/pages/community-hub/components/RecentlyShippedWidget";

const TRENDING_TAGS = [
  { label: "Battery" },
  { label: "LiFePO4" },
  { label: "Victron" },
  { label: "Van" },
  { label: "Solar" },
  { label: "MPPT" },
  { label: "DC-DC" },
  { label: "Wiring" },
  { label: "Inverter" },
  { label: "Cabin" },
];

interface CommunitySidebarProps {
  onOpenCreate?: (type?: string) => void;
}

export default function CommunitySidebar({ onOpenCreate }: CommunitySidebarProps) {
  const { user } = useAuth();
  const { activeRig, loading: rigLoading } = useActiveRig();

  return (
    <div className="sidebar-widget-stack">
      {/* Rig context — show real rig or clean CTA, never fake sample data */}
      {!rigLoading && activeRig ? (
        <BuildContextWidget
          system={{ name: activeRig.name, voltage: activeRig.voltage, type: activeRig.type }}
          contextLabel="Your Rig"
        />
      ) : !rigLoading && user ? (
        <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "var(--color-surface-muted)" }}>
              <i className="ri-stack-line text-xs" style={{ color: "var(--color-build)" }} />
            </div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>No rig set up yet</p>
          </div>
          <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
            Set up your rig to get personalised community recommendations and scores.
          </p>
          <Link
            to="/new-rig"
            className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-line" />Set Up Your Rig
          </Link>
        </div>
      ) : null}

      {/* Daily Digest & Rituals — merged */}
      <SidebarWidget title="Daily Digest" icon="ri-calendar-check-line">
        <DailyRituals />
      </SidebarWidget>

      {/* Member Matchmaking */}
      <SidebarWidget title="Member Match" icon="ri-heart-line">
        <BuilderMatchCard />
      </SidebarWidget>

      {/* Marketplace Widget */}
      <SidebarWidget title="Marketplace" icon="ri-store-line">
        <MarketplaceSidebarWidget buyerVoltage="12V" maxItems={3} />
      </SidebarWidget>

      {/* Watt + Quick Actions — merged */}
      <SidebarWidget title="Quick Actions" icon="ri-flashlight-line">
        <WattCommunityNudge userHasBuild={!!activeRig} />
        <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
          <QuickActionsWidget
            title=""
            icon=""
            actions={[
              {
                label: "Share Something",
                icon: "ri-add-line",
                onClick: () => onOpenCreate?.("question"),
                variant: "primary",
                color: "var(--color-connect)",
              },
              {
                label: "Get Help",
                icon: "ri-customer-service-2-line",
                to: "/support-hub",
                color: "var(--color-build)",
              },
              {
                label: "Find Installer",
                icon: "ri-map-pin-user-line",
                to: "/installer-hub",
                color: "var(--color-danger)",
              },
              {
                label: "Members Near Me",
                icon: "ri-group-line",
                to: "/nearby-members",
                color: "var(--color-success)",
              },
            ]}
          />
        </div>
      </SidebarWidget>

      {/* Roadmap link */}
      <SidebarWidget title="Platform Roadmap" icon="ri-roadster-line">
        <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
          See what we&apos;re building next and vote on upcoming features.
        </p>
        <Link
          to="/roadmap"
          className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "color-mix(in srgb, var(--color-connect) 10%, transparent)", color: "var(--color-connect)", border: "1px solid color-mix(in srgb, var(--color-connect) 20%, transparent)" }}
        >
          <i className="ri-arrow-right-circle-line" /> View Roadmap
        </Link>
      </SidebarWidget>

      {/* Recently Shipped */}
      <RecentlyShippedWidget />

      {/* Smart Handoffs */}
      <SmartHandoffWidget
        from="community"
        actions={[
          { to: "learn", context: { section: "electrical-basics" } },
          { to: "travel", context: { location: "Byron Bay" } },
          { to: "support" },
        ]}
        title="Related"
      />

      {/* Trending Topics */}
      <TrendingTagsWidget
        title="Trending Topics"
        icon="ri-fire-line"
        tags={TRENDING_TAGS}
        color="var(--color-connect)"
      />
    </div>
  );
}