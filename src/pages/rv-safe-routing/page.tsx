import HubShell from "@/components/feature/HubShell";
import RouteSafetyCheck from "./components/RouteSafetyCheck";

export default function RvSafeRoutingPage() {
  return (
    <HubShell
        hubName="RV-Safe Routing"
        hubTagline="Check your route for hazards before you drive"
        hubColor="#f97316"
        hubIcon="ri-shield-check-line"
        hubTheme="travel"
        tabs={[]}
        activeTab=""
        onTabChange={() => {}}
        heroCTA={{ label: "Trip Planner", to: "/trip-planner", icon: "ri-route-line" }}
        heroSecondaryCTA={{ label: "Campsites", to: "/campsites", icon: "ri-tent-line" }}
        seoTitle="RV-Safe Route Check — Bridge Clearances & Weight Limits"
        seoDescription="Check bridge clearances, weight limits, and steep grades on your route. Built for large vans and caravans."
        canonical="/rv-safe-routing"
        heroStats={[
          { label: "Bridges", value: "2.8m+", icon: "ri-building-2-line" },
          { label: "Grades", value: "12%+", icon: "ri-arrow-up-down-line" },
          { label: "Weight", value: "3.5t+", icon: "ri-scales-line" },
          { label: "Width", value: "2.8m+", icon: "ri-expand-horizontal-line" },
        ]}
      >
        <RouteSafetyCheck />
      </HubShell>
  );
}
