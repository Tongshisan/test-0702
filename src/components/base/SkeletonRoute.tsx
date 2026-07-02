import { useLocation } from "react-router-dom";
import DashboardSkeleton from "@/components/base/DashboardSkeleton";
import RigHubSkeleton from "@/components/base/RigHubSkeleton";
import RigsListSkeleton from "@/components/base/RigsListSkeleton";
import TripPlannerSkeleton from "@/components/base/TripPlannerSkeleton";
import PageSkeleton from "@/components/base/PageSkeleton";

/**
 * SkeletonRoute — Global route-aware loading skeleton.
 * Automatically detects the current route and renders the matching
 * premium skeleton so the page layout feels instant while the
 * lazy component is still loading.
 */
export default function SkeletonRoute() {
  const location = useLocation();
  const path = location.pathname;

  // Dashboard / Home
  if (path === "/" || path === "/dashboard") {
    return <DashboardSkeleton />;
  }

  // Rig Hub (individual rig)
  if (path.startsWith("/rigs/")) {
    return <RigHubSkeleton />;
  }

  // Rigs List
  if (path === "/rigs" || path === "/builds") {
    return <RigsListSkeleton />;
  }

  // Trip Planner
  if (path === "/trip-planner" || path.startsWith("/trip-planner/")) {
    return <TripPlannerSkeleton />;
  }

  // Travel Hub / Trip-related pages use a hub-like skeleton
  if (
    path === "/travel-hub" ||
    path === "/trip-mode" ||
    path === "/trip-cost" ||
    path === "/terrain-power"
  ) {
    return <RigHubSkeleton />;
  }

  // Community hub (similar layout to rigs list)
  if (
    path === "/community-hub" ||
    path === "/community" ||
    path === "/community-rigs" ||
    path === "/community-digest" ||
    path === "/events" ||
    path === "/challenges"
  ) {
    return <RigsListSkeleton />;
  }

  // Learn hub
  if (
    path === "/learn-hub" ||
    path.startsWith("/learn/")
  ) {
    return <PageSkeleton />;
  }

  // Marketplace / tools with sidebar
  if (
    path === "/marketplace" ||
    path === "/member-deals" ||
    path === "/campsites" ||
    path === "/fleet" ||
    path === "/fleet-dashboard"
  ) {
    return <PageSkeleton />;
  }

  // Admin / testing / analytics pages
  if (
    path.startsWith("/admin") ||
    path === "/testing" ||
    path === "/funnel-analytics" ||
    path === "/search-experiment" ||
    path === "/moderation" ||
    path === "/hub-health" ||
    path === "/live-monitoring" ||
    path === "/live-dashboard"
  ) {
    return <PageSkeleton />;
  }

  // Default for all other pages
  return <PageSkeleton />;
}