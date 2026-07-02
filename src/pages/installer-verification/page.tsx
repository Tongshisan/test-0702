import HubShell from "@/components/feature/HubShell";
import VerificationQueue from "./components/VerificationQueue";

export default function InstallerVerificationPage() {
  return (
    <HubShell
        hubName="Installer Verification"
        hubTagline="Community-reviewed installer directory"
        hubColor="#22c55e"
        hubIcon="ri-shield-check-line"
        hubTheme="community"
        tabs={[]}
        activeTab=""
        onTabChange={() => {}}
        heroCTA={{ label: "Find Installers", to: "/installer-finder", icon: "ri-search-line" }}
        heroSecondaryCTA={{ label: "Submit One", to: "/installer-finder", icon: "ri-add-line" }}
        seoTitle="Installer Verification — Community Review Queue"
        seoDescription="Review and verify community-submitted installers."
        canonical="/installer-verification"
        heroStats={[
          { label: "Criteria", value: "5 checks", icon: "ri-checkbox-multiple-line" },
          { label: "Community", value: "Driven", icon: "ri-group-line" },
          { label: "Quality", value: "Verified", icon: "ri-shield-check-line" },
          { label: "Free", value: "Listings", icon: "ri-price-tag-3-line" },
        ]}
      >
        <VerificationQueue />
      </HubShell>
  );
}