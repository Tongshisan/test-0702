/**
 * HubPageTemplate — Standard template for hub / dashboard pages with tabs.
 *
 * Use this as the starting point for:
 *   - Multi-tab hubs (Learn Hub, Community Hub, Travel Hub, etc.)
 *   - Any page that needs: HubShell + tabs + sidebar + hero stats
 *
 * Copy this file, rename it, and add your tab content components.
 */

import { useState } from "react";
import HubShell from "@/components/feature/HubShell";

const TABS = [
  { id: "overview", label: "Overview", icon: "ri-dashboard-line" },
  { id: "explore", label: "Explore", icon: "ri-compass-3-line" },
  { id: "activity", label: "Activity", icon: "ri-pulse-line" },
];

export default function HubPageTemplate() {
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <HubShell
      hubName="Hub Name"
      hubTagline="One-line description of what this hub is for."
      hubColor="var(--color-learn)"
      hubIcon="ri-apps-line"
      tabs={TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      heroCTA={{ label: "Primary Action", to: "/some-page", icon: "ri-arrow-right-line" }}
      heroSecondaryCTA={{ label: "Secondary", to: "/other-page", icon: "ri-book-open-line" }}
      seoTitle="Hub Name — Description | DIY Off-Grid Advisor"
      seoDescription="SEO description for this hub. Explain what users can find here."
      seoKeywords="hub, off-grid, solar, community, learn"
      canonical="/hub-slug"
      heroStats={[
        { label: "Items", value: "24", icon: "ri-list-check-2" },
        { label: "Users", value: "1.2k", icon: "ri-group-line" },
      ]}
      hideFooter
    >
      {/* Tab content */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="bg-white border rounded-2xl p-6" style={{ borderColor: "var(--color-surface-border)" }}>
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>Overview Tab</h3>
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>This is the default tab content. Replace with your actual overview widgets.</p>
          </div>
        </div>
      )}

      {activeTab === "explore" && (
        <div className="space-y-6">
          <div className="bg-white border rounded-2xl p-6" style={{ borderColor: "var(--color-surface-border)" }}>
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>Explore Tab</h3>
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Explore content goes here.</p>
          </div>
        </div>
      )}

      {activeTab === "activity" && (
        <div className="space-y-6">
          <div className="bg-white border rounded-2xl p-6" style={{ borderColor: "var(--color-surface-border)" }}>
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>Activity Tab</h3>
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Activity feed goes here.</p>
          </div>
        </div>
      )}
    </HubShell>
  );
}