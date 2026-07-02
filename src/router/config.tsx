import { Suspense } from "react";
import lazyWithRetry from "./lazyWithRetry";
import type { RouteObject } from "react-router-dom";
import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import PageSkeleton from "../components/base/PageSkeleton";
import SkeletonRoute from "../components/base/SkeletonRoute";
import CheckoutLoadingPage from "@/pages/checkout-loading/page";
import { SafeRender } from "@/components/base/SafeRender";

const Home                = lazyWithRetry(() => import("../pages/home/page"));
const NotFound            = lazyWithRetry(() => import("../pages/NotFound"));
const PrivacyPolicy       = lazyWithRetry(() => import("../pages/privacy/page"));
const AboutPage           = lazyWithRetry(() => import("../pages/about/page"));
const LoginPage           = lazyWithRetry(() => import("../pages/auth/page"));
const PromotionsPage      = lazyWithRetry(() => import("../pages/promotions/page"));
const ElectricalBasicsPage    = lazyWithRetry(() => import("../pages/electrical-basics/page"));
const ElectricalDeepDivePage  = lazyWithRetry(() => import("../pages/electrical-deep-dive/page"));
const TroubleshootingPage     = lazyWithRetry(() => import("../pages/troubleshooting/page"));
const FAQPage             = lazyWithRetry(() => import("../pages/faq/page"));
const AdminPage           = lazyWithRetry(() => import("../pages/admin/page"));
const StripeSetupPage    = lazyWithRetry(() => import("../pages/admin/stripe-setup/page"));
const AdLauncherPage     = lazyWithRetry(() => import("../pages/admin/AdLauncher"));
const GuidesPage          = lazyWithRetry(() => import("../pages/guides/page"));
const SupportPage         = lazyWithRetry(() => import("../pages/support/page"));
const OffloadPage        = lazyWithRetry(() => import("../pages/offload/page"));
const ProfilePage         = lazyWithRetry(() => import("../pages/profile/page"));
const PanelCheckerPage    = lazyWithRetry(() => import("../pages/panel-checker/page"));
const CableCheckerPage    = lazyWithRetry(() => import("../pages/cable-checker/page"));
const CableReferencePage  = lazyWithRetry(() => import("../pages/cable-checker/reference/page"));
const VoltageUpgradePage  = lazyWithRetry(() => import("../pages/voltage-upgrade/page"));
const LithiumUpgradePage  = lazyWithRetry(() => import("../pages/lithium-upgrade/page"));
const InverterLoadPlanPage = lazyWithRetry(() => import("../pages/inverter-load-plan/page"));
const SolarWiringPage     = lazyWithRetry(() => import("../pages/solar-wiring/page"));
const BatteryBankPage     = lazyWithRetry(() => import("../pages/battery-bank/page"));
const GlossaryPage        = lazyWithRetry(() => import("../pages/glossary/page"));
const BuyersGuidePage     = lazyWithRetry(() => import("../pages/buyers-guide/page"));
const RegulationsPage     = lazyWithRetry(() => import("../pages/regulations/page"));
const ComparePage         = lazyWithRetry(() => import("../pages/compare/page"));
const RoadmapPage         = lazyWithRetry(() => import("../pages/roadmap/page"));
const ImpactCalculatorPage = lazyWithRetry(() => import("../pages/impact-calculator/page"));
const PriceTrackerPage     = lazyWithRetry(() => import("../pages/price-tracker/page"));
const UsageTrackerPage     = lazyWithRetry(() => import("../pages/usage-tracker/page"));
const SavedQuotesPage      = lazyWithRetry(() => import("../pages/saved-quotes/page"));
const PricingPage          = lazyWithRetry(() => import("../pages/pricing/page"));
const PricingSuccessPage   = lazyWithRetry(() => import("../pages/pricing/success/page"));
const TermsPage            = lazyWithRetry(() => import("../pages/terms/page"));
const NotificationsPage    = lazyWithRetry(() => import("../pages/notifications/page"));
const SecurityPage           = lazyWithRetry(() => import("../pages/security/page"));
const SecurityHallOfFamePage = lazyWithRetry(() => import("../pages/security/hall-of-fame/page"));
const ReportIssuePage        = lazyWithRetry(() => import("../pages/report-issue/page"));
const SentinelPeerReviewPage = lazyWithRetry(() => import("../pages/sentinel/peer-review/page"));
const GuardianApprovalsPage  = lazyWithRetry(() => import("../pages/sentinel/guardian-approvals/page"));
const SentinelAnalyticsPage  = lazyWithRetry(() => import("../pages/sentinel/analytics/page"));
const SentinelAdvisoryPage   = lazyWithRetry(() => import("../pages/sentinel/advisory/page"));
const ContributePage         = lazyWithRetry(() => import("../pages/contribute/page"));
const ContributorProfilePage = lazyWithRetry(() => import("../pages/contributor/page"));
const ChangelogPage        = lazyWithRetry(() => import("../pages/changelog/page"));
const SiteGuidePage        = lazyWithRetry(() => import("../pages/site-guide/page"));
const InstallerHubPage     = lazyWithRetry(() => import("../pages/installer-hub/page"));
const BrandLearnPage       = lazyWithRetry(() => import("../pages/learn/components/BrandLearnPage"));
const EventsPage           = lazyWithRetry(() => import("../pages/events/page"));
const ChallengesPage       = lazyWithRetry(() => import("../pages/challenges/page"));
const InstallerVerificationPage = lazyWithRetry(() => import("../pages/installer-verification/page"));
const RulesRegistryPage      = lazyWithRetry(() => import("../pages/rules/page"));
const PublicWireGuidePage    = lazyWithRetry(() => import("../pages/public-wire-guide/page"));
const ShortcutsPage        = lazyWithRetry(() => import("../pages/shortcuts/page"));
const MPPTSizerPage        = lazyWithRetry(() => import("../pages/mppt-sizer/page"));
const InverterSizerPage    = lazyWithRetry(() => import("../pages/inverter-sizer/page"));
const DCDCSizerPage        = lazyWithRetry(() => import("../pages/dcdc-sizer/page"));
const MonitoringSelectorPage = lazyWithRetry(() => import("../pages/monitoring-selector/page"));
const PanelPositionerPage   = lazyWithRetry(() => import("../pages/panel-positioner/page"));
const CampsitesPage         = lazyWithRetry(() => import("../pages/campsites/page"));
const MonitoringConnectPage = lazyWithRetry(() => import("../pages/monitoring-connect/page"));
const CommunityHubPage       = lazyWithRetry(() => import("../pages/community-hub/page"));
const MonitoringDiagnosticPage = lazyWithRetry(() => import("../pages/admin/components/RenogyDiagnosticPage"));

const LearnHubPage           = lazyWithRetry(() => import("../pages/learn-hub/page"));
const TravelHubPage          = lazyWithRetry(() => import("../pages/travel-hub/page"));
const PublicAdventuresPage   = lazyWithRetry(() => import("../pages/travel-hub/components/PublicAdventuresPage"));
const PublicTripPage        = lazyWithRetry(() => import("../pages/public-trip/page"));
const OfflinePacksPage      = lazyWithRetry(() => import("../pages/offline-packs/page"));
const FaultCodesPage        = lazyWithRetry(() => import("../pages/fault-codes/page"));
const DiagnosePage           = lazyWithRetry(() => import("../pages/diagnose/page"));
const RigHubPage        = lazyWithRetry(() => import("../pages/rig-hub/page"));
const RigListPage       = lazyWithRetry(() => import("../pages/rig-hub/BuildListPage"));
const RigPlannerPage    = lazyWithRetry(() => import("../pages/rig-hub/planner/page"));
const PublicRigPage       = lazyWithRetry(() => import("../pages/public-rig/page"));
const MarketplacePage     = lazyWithRetry(() => import("../pages/marketplace/page"));
const NewRigPage            = lazyWithRetry(() => import("../pages/new-rig/page"));
const CommunityRigsPage     = lazyWithRetry(() => import("../pages/community-rigs/page"));

const TripPlannerPage       = lazyWithRetry(() => import("../pages/trip-planner/page"));
const TripModePage          = lazyWithRetry(() => import("../pages/trip-mode/page"));
const TripCostPage          = lazyWithRetry(() => import("../pages/trip-cost/page"));
const NearbyMembersPage    = lazyWithRetry(() => import("../pages/nearby-members/page"));
const EventCheckInPage      = lazyWithRetry(() => import("../pages/event-check-in/page"));
const MessagesPage          = lazyWithRetry(() => import("../pages/messages/page"));
const LiveDashboardPage     = lazyWithRetry(() => import("../pages/live-dashboard/page"));
const IntegrationsPage      = lazyWithRetry(() => import("../pages/integrations/page"));
const HubHealthPage         = lazyWithRetry(() => import("../pages/hub-health/page"));
const ModerationPage        = lazyWithRetry(() => import("../pages/moderation/page"));
const DemoPage              = lazyWithRetry(() => import("../pages/demo/page"));
const TestingPage           = lazyWithRetry(() => import("../pages/testing/page"));
const FactCheckPage         = lazyWithRetry(() => import("../pages/fact-check/page"));
const SpecReviewPage        = lazyWithRetry(() => import("../pages/spec-review/page"));
const SignalMapPage         = lazyWithRetry(() => import("../pages/signal-map/page"));
const RvSafeRoutingPage     = lazyWithRetry(() => import("../pages/rv-safe-routing/page"));
const PushSetupPage         = lazyWithRetry(() => import("../pages/push-setup/page"));
const FunnelAnalyticsPage   = lazyWithRetry(() => import("../pages/funnel-analytics/page"));
const BuildComparePage      = lazyWithRetry(() => import("../pages/build-compare/page"));
const SolarForecastPage     = lazyWithRetry(() => import("../pages/solar-forecast/page"));
const CommunityDigestPage   = lazyWithRetry(() => import("../pages/community-digest/page"));
const MemberDealsPage       = lazyWithRetry(() => import("../pages/member-deals/page"));
const CreateEventPage       = lazyWithRetry(() => import("../pages/create-event/page"));
const TerrainPowerPage      = lazyWithRetry(() => import("../pages/terrain-power/page"));
const SocialDiscoveryPage   = lazyWithRetry(() => import("../pages/social-discovery/page"));
const GuestPreviewPage      = lazyWithRetry(() => import("../pages/preview/page"));
const FleetDashboardPage    = lazyWithRetry(() => import("../pages/fleet-dashboard/page"));
const SearchExperimentPage  = lazyWithRetry(() => import("../pages/search-experiment/page"));
const WattOpenPage          = lazyWithRetry(() => import("../pages/watt/page"));
const BuildGuidePage      = lazyWithRetry(() => import("../pages/build-guide/page"));
const InstallationPage  = lazyWithRetry(() => import("../pages/wiring/page"));
const IssuesPage          = lazyWithRetry(() => import("../pages/issues/page"));
const JournalPage         = lazyWithRetry(() => import("../pages/journal/page"));
const MaintenancePage     = lazyWithRetry(() => import("../pages/maintenance/page"));
const UpgradesPage        = lazyWithRetry(() => import("../pages/upgrades/page"));
const TasksPage           = lazyWithRetry(() => import("../pages/tasks/page"));
const ProjectHubPage     = lazyWithRetry(() => import("../pages/project-hub/page"));
const PlatformForumPage   = lazyWithRetry(() => import("../pages/platform-forum/page"));

/* ── wrap lazy components in Suspense ───────────────────────────── */
function S({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<SkeletonRoute />}>{children}</Suspense>;
}

/* ── auth guard helpers ─────────────────────────────────────────── */
function LoggedInGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

/* ── BUCKET REDIRECTS (legacy) ─────────────────────────────────── */
function BucketRedirect() {
  const { bucketId } = useParams();
  const map: Record<string, string> = {
    myRig: "/rigs",
    onTheRoad: "/travel-hub",
    community: "/community-hub",
    learn: "/learn-hub",
  };
  return <Navigate to={map[bucketId ?? ""] ?? "/"} replace />;
}

/* ── PUBLIC / SHARED ROUTES ────────────────────────────────────── */
const routes: RouteObject[] = [
  { path: "/", element: <S><Home /></S> },
  { path: "/about", element: <S><AboutPage /></S> },
  { path: "/pricing", element: <S><PricingPage /></S> },
  { path: "/pricing/success", element: <S><PricingSuccessPage /></S> },
  { path: "/checkout-loading", element: <S><CheckoutLoadingPage /></S> },
  { path: "/roadmap", element: <S><RoadmapPage /></S> },
  { path: "/changelog", element: <S><ChangelogPage /></S> },
  { path: "/terms", element: <S><TermsPage /></S> },
  { path: "/privacy", element: <S><PrivacyPolicy /></S> },

  /* ── SUPPORT ── */
  { path: "/support-hub", element: <S><SupportPage /></S> },

  /* ── OFFLOAD ── */
  { path: "/offload", element: <S><OffloadPage /></S> },

  { path: "/contribute", element: <S><ContributePage /></S> },
  { path: "/contributor/:username", element: <S><ContributorProfilePage /></S> },
  { path: "/faq", element: <S><FAQPage /></S> },
  { path: "/guides", element: <S><GuidesPage /></S> },
  { path: "/help", element: <Navigate to="/site-guide" replace /> },
  { path: "/user-guide", element: <Navigate to="/site-guide" replace /> },
  { path: "/site-guide", element: <S><SiteGuidePage /></S> },
  { path: "/product-manual", element: <Navigate to="/site-guide" replace /> },
  { path: "/regulations", element: <S><RegulationsPage /></S> },
  { path: "/glossary", element: <S><GlossaryPage /></S> },
  { path: "/buyers-guide", element: <S><BuyersGuidePage /></S> },
  { path: "/electrical-basics", element: <S><ElectricalBasicsPage /></S> },
  { path: "/electrical-deep-dive", element: <S><ElectricalDeepDivePage /></S> },
  { path: "/troubleshooting", element: <S><TroubleshootingPage /></S> },
  { path: "/fault-codes", element: <S><FaultCodesPage /></S> },
  { path: "/rules", element: <S><RulesRegistryPage /></S> },
  { path: "/shortcuts", element: <S><ShortcutsPage /></S> },
  { path: "/preview", element: <S><GuestPreviewPage /></S> },

  /* ── AUTH ───────────────────────────────────────────────────── */
  { path: "/auth", element: <S><LoginPage /></S> },
  { path: "/signup", element: <Navigate to="/auth?intent=signup" replace /> },

  /* ── WIZARD / PUBLIC TOOLS (no auth required) ───────────────── */
  { path: "/new-rig", element: <S><NewRigPage /></S> },
  { path: "/loads", element: <Navigate to="/rigs" replace /> },
  { path: "/panel-checker", element: <S><PanelCheckerPage /></S> },
  { path: "/cable-checker", element: <S><CableCheckerPage /></S> },
  { path: "/cable-checker/reference", element: <S><CableReferencePage /></S> },
  { path: "/panel-positioner", element: <S><PanelPositionerPage /></S> },
  { path: "/mppt-sizer", element: <S><MPPTSizerPage /></S> },
  { path: "/inverter-sizer", element: <S><InverterSizerPage /></S> },
  { path: "/dcdc-sizer", element: <S><DCDCSizerPage /></S> },
  { path: "/inverter-load-plan", element: <S><InverterLoadPlanPage /></S> },
  { path: "/solar-wiring", element: <S><SolarWiringPage /></S> },
  { path: "/battery-bank", element: <S><BatteryBankPage /></S> },
  { path: "/voltage-upgrade", element: <S><VoltageUpgradePage /></S> },
  { path: "/lithium-upgrade", element: <S><LithiumUpgradePage /></S> },
  { path: "/rig-compare", element: <S><BuildComparePage /></S> },
  { path: "/build-compare", element: <Navigate to="/rig-compare" replace /> },
  { path: "/compare", element: <S><ComparePage /></S> },
  { path: "/impact-calculator", element: <S><ImpactCalculatorPage /></S> },
  { path: "/price-tracker", element: <S><PriceTrackerPage /></S> },

  /* ── LEARN ────────────────────────────────────────────────────── */
  { path: "/learn", element: <Navigate to="/learn-hub" replace /> },
  { path: "/learn-hub", element: <S><LearnHubPage /></S> },
  { path: "/learn/:brandSlug", element: <S><BrandLearnPage /></S> },

  /* ── COMMUNITY (public browsing) ─────────────────────────────── */
  { path: "/community-hub", element: <S><CommunityHubPage /></S> },
  { path: "/community", element: <Navigate to="/community-hub?tab=qa" replace /> },
  { path: "/community-rigs", element: <S><CommunityRigsPage /></S> },
  { path: "/community-digest", element: <S><CommunityDigestPage /></S> },
  { path: "/platform-forum", element: <S><PlatformForumPage /></S> },
  { path: "/events", element: <S><EventsPage /></S> },
  { path: "/create-event", element: <S><CreateEventPage /></S> },
  { path: "/event-check-in", element: <S><EventCheckInPage /></S> },
  { path: "/nearby-members", element: <S><NearbyMembersPage /></S> },
  { path: "/social-discovery", element: <S><SocialDiscoveryPage /></S> },
  { path: "/challenges", element: <S><ChallengesPage /></S> },

  /* ── TRAVEL ─────────────────────────────────────────────────── */
  { path: "/travel-hub", element: <S><TravelHubPage /></S> },
  { path: "/trip-planner", element: <S><TripPlannerPage /></S> },
  { path: "/trip-mode", element: <S><TripModePage /></S> },
  { path: "/trip-cost", element: <S><TripCostPage /></S> },
  { path: "/terrain-power", element: <S><TerrainPowerPage /></S> },

  /* ── CAMPSITES — single canonical route ─────────────────────── */
  { path: "/campsites", element: <S><CampsitesPage /></S> },
  /* Legacy campsite sub-routes → redirect to /campsites */
  { path: "/campsite-map", element: <Navigate to="/campsites" replace /> },
  { path: "/campsite-matcher", element: <Navigate to="/campsites" replace /> },
  { path: "/campsite-reports", element: <Navigate to="/campsites" replace /> },
  { path: "/my-campsites", element: <Navigate to="/campsites" replace /> },
  { path: "/offline-map", element: <Navigate to="/campsites" replace /> },

  { path: "/offline-packs", element: <S><OfflinePacksPage /></S> },
  { path: "/signal-map", element: <S><SignalMapPage /></S> },
  { path: "/rv-safe-routing", element: <S><RvSafeRoutingPage /></S> },
  { path: "/public-trip/:token", element: <S><PublicTripPage /></S> },
  { path: "/adventures/:username", element: <S><PublicAdventuresPage /></S> },

  /* ── RIG HUB ─────────────────────────────────────────────────── */
  { path: "/rigs", element: <S><SafeRender name="RigListPage"><RigListPage /></SafeRender></S> },
  { path: "/rigs/:id", element: <S><SafeRender name="RigHubPage"><RigHubPage /></SafeRender></S> },
  { path: "/rig/:id/planner", element: <S><RigPlannerPage /></S> },
  { path: "/builds", element: <Navigate to="/rigs" replace /> },
  { path: "/builds/:id", element: <Navigate to="/rigs/:id" replace /> },
  { path: "/build-hub", element: <S><BuildGuidePage /></S> },
  { path: "/build-guide", element: <Navigate to="/build-hub" replace /> },
  { path: "/installation", element: <S><InstallationPage /></S> },
  { path: "/wiring", element: <Navigate to="/installation" replace /> },
  { path: "/issues", element: <S><IssuesPage /></S> },
  { path: "/journal", element: <S><JournalPage /></S> },
  { path: "/maintenance", element: <S><MaintenancePage /></S> },
  { path: "/upgrades", element: <S><UpgradesPage /></S> },
  { path: "/tasks", element: <S><TasksPage /></S> },
  { path: "/build-guide-progress", element: <Navigate to="/build-hub" replace /> },
  { path: "/build-journal", element: <Navigate to="/journal" replace /> },
  { path: "/build-log", element: <Navigate to="/journal" replace /> },
  { path: "/public-rig/:code", element: <S><PublicRigPage /></S> },
  { path: "/public-wire-guide/:slug", element: <S><PublicWireGuidePage /></S> },
  { path: "/components", element: <Navigate to="/rigs" replace /> },
  { path: "/upgrade-planner", element: <Navigate to="/upgrades" replace /> },
  { path: "/saved-quotes", element: <S><SavedQuotesPage /></S> },
  { path: "/usage-tracker", element: <S><UsageTrackerPage /></S> },
  { path: "/project-hub", element: <S><ProjectHubPage /></S> },

  /* ── MONITORING ──────────────────────────────────────────────── */
  { path: "/monitoring-selector", element: <S><MonitoringSelectorPage /></S> },
  { path: "/monitoring-connect", element: <S><MonitoringConnectPage /></S> },

  /* ── MARKETPLACE ─────────────────────────────────────────────── */
  { path: "/marketplace", element: <S><MarketplacePage /></S> },
  { path: "/member-deals", element: <S><MemberDealsPage /></S> },
  { path: "/promotions", element: <S><PromotionsPage /></S> },

  /* ── INSTALLER ───────────────────────────────────────────────── */
  { path: "/installer-hub", element: <S><InstallerHubPage /></S> },
  { path: "/installer-verification", element: <S><InstallerVerificationPage /></S> },

  /* ── FLEET ───────────────────────────────────────────────────── */
  { path: "/fleet", element: <S><FleetDashboardPage /></S> },

  /* ── SENTINEL ────────────────────────────────────────────────── */
  { path: "/report-issue", element: <S><ReportIssuePage /></S> },
  { path: "/fact-check", element: <S><FactCheckPage /></S> },
  { path: "/spec-review", element: <S><SpecReviewPage /></S> },
  { path: "/sentinel/peer-review", element: <S><SentinelPeerReviewPage /></S> },
  { path: "/sentinel/guardian-approvals", element: <S><GuardianApprovalsPage /></S> },
  { path: "/sentinel/analytics", element: <S><SentinelAnalyticsPage /></S> },
  { path: "/sentinel/advisory", element: <S><SentinelAdvisoryPage /></S> },

  /* ── SECURITY (single entry) ─────────────────────────────────── */
  { path: "/security", element: <S><SecurityPage /></S> },
  { path: "/security/hall-of-fame", element: <S><SecurityHallOfFamePage /></S> },
  { path: "/security-showcase", element: <Navigate to="/security" replace /> },
  { path: "/transparency", element: <Navigate to="/about" replace /> },

  /* ── ADMIN ───────────────────────────────────────────────────── */
  { path: "/admin", element: <S><AdminPage /></S> },
  { path: "/admin/stripe-setup", element: <S><StripeSetupPage /></S> },
  { path: "/admin/ads", element: <S><AdLauncherPage /></S> },
  { path: "/admin/monitoring-diagnostic", element: <S><MonitoringDiagnosticPage /></S> },
  { path: "/testing", element: <S><TestingPage /></S> },
  { path: "/funnel-analytics", element: <S><FunnelAnalyticsPage /></S> },
  { path: "/search-experiment", element: <S><SearchExperimentPage /></S> },
  { path: "/moderation", element: <S><ModerationPage /></S> },
  { path: "/hub-health", element: <S><HubHealthPage /></S> },
  { path: "/live-monitoring", element: <S><LiveDashboardPage /></S> },
  { path: "/live-monitoring-intro", element: <Navigate to="/live-monitoring" replace /> },
  { path: "/live-dashboard", element: <Navigate to="/live-monitoring" replace /> },

  /* ── LOGGED-IN ───────────────────────────────────────────────── */
  { path: "/profile", element: <S><LoggedInGuard><ProfilePage /></LoggedInGuard></S> },
  { path: "/profile/:tab", element: <S><LoggedInGuard><ProfilePage /></LoggedInGuard></S> },
  { path: "/notifications", element: <S><LoggedInGuard><NotificationsPage /></LoggedInGuard></S> },
  { path: "/messages", element: <S><LoggedInGuard><MessagesPage /></LoggedInGuard></S> },
  { path: "/push-setup", element: <S><LoggedInGuard><PushSetupPage /></LoggedInGuard></S> },
  { path: "/diagnose", element: <S><DiagnosePage /></S> },
  { path: "/health-check", element: <Navigate to="/diagnose" replace /> },
  { path: "/integrations", element: <S><LoggedInGuard><IntegrationsPage /></LoggedInGuard></S> },
  { path: "/solar-forecast", element: <S><SolarForecastPage /></S> },
  { path: "/demo", element: <S><DemoPage /></S> },
  { path: "/watt", element: <S><WattOpenPage /></S> },
  { path: "/bucket/:bucketId", element: <S><BucketRedirect /></S> },

  /* ── Legacy redirects ────────────────────────────────────────── */
  { path: "/dashboard", element: <Navigate to="/" replace /> },

  /* ── 404 catch-all ──────────────────────────────────────────── */
  { path: "*", element: <S><NotFound /></S> },
];

export default routes;