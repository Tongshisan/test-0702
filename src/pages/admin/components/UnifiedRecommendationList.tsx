import { useState } from "react";

interface Recommendation {
  id: string;
  category: string;
  title: string;
  description: string;
  priority: "P0" | "P1" | "P2" | "P3";
  effort: "1 day" | "2-3 days" | "1 week" | "2-3 weeks" | "1 month" | "2+ months";
  impact: "Critical" | "High" | "Medium" | "Low";
  status: "Not Started" | "In Progress" | "Done" | "Blocked";
  source: string;
  relatedFiles: string[];
}

const RECOMMENDATIONS: Recommendation[] = [
  // ── P0: CRITICAL — DO NOW ──
  {
    id: "R001",
    category: "Navigation & UX",
    title: "Kill /dashboard — redirect to / and fix all 'My Dashboard' links",
    description: "The dashboard page is redundant with the home page. All 'My Dashboard' links across the app point to a worse experience. Redirect /dashboard → /, fix links in LoggedInHero, CompanionStrip, StageAwareHomeBody, ActiveBuilderHomeBody.",
    priority: "P0",
    effort: "2-3 days",
    impact: "Critical",
    status: "Done",
    source: "Lobby+Rig Plan",
    relatedFiles: ["src/pages/home/components/LoggedInHero.tsx", "src/pages/home/components/CompanionHome.tsx", "src/router/config.tsx"],
  },
  {
    id: "R002",
    category: "Navigation & UX",
    title: "Consolidate home page below-fold into single CompanionHome",
    description: "Three competing below-fold implementations exist (CompanionHome, StageAwareHomeBody, LoggedInHomeBody). Merge missing pieces into CompanionHome, delete redundant files. Add Energy Deep Dive collapsible, Streak section, BuildersLikeYou + ConvoyTripCard.",
    priority: "P0",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Lobby+Rig Plan",
    relatedFiles: ["src/pages/home/page.tsx", "src/pages/home/components/CompanionHome.tsx"],
  },
  {
    id: "R003",
    category: "Rig Hub",
    title: "Deduplicate Rig Hub Overview + Readiness tabs",
    description: "RigHubDashboard renders in BOTH Overview and Readiness tabs. Remove from Overview, add Next Best Action widget instead. Readiness tab becomes the ONLY place for deep health analysis.",
    priority: "P0",
    effort: "2-3 days",
    impact: "High",
    status: "Done",
    source: "Lobby+Rig Plan",
    relatedFiles: ["src/pages/rig-hub/page.tsx", "src/pages/rig-hub/components/RigHubDashboard.tsx"],
  },
  {
    id: "R004",
    category: "Terminology",
    title: "Merge useActiveBuild + useActiveRig + useActiveSetup into single hook",
    description: "Three hooks track the same saved_systems row with different names and storage. Merge into unified useActiveRig with localStorage + Supabase sync + broadcast events.",
    priority: "P0",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Terminology Plan",
    relatedFiles: ["src/hooks/useActiveBuild.ts", "src/hooks/useActiveRig.ts", "src/hooks/useActiveSetup.ts"],
  },
  {
    id: "R005",
    category: "Data Fidelity",
    title: "Wire WhatsNewStrip to real content_changelog data",
    description: "WhatsNewStrip uses mock data. Wire to content_changelog table with DB triggers on product/brand updates. Show real 'New Guide: Victron SmartSolar 100/30 Setup' entries.",
    priority: "P0",
    effort: "2-3 days",
    impact: "Medium",
    status: "Done",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/home/components/WhatsNewStrip.tsx"],
  },
  {
    id: "R006",
    category: "Data Fidelity",
    title: "Wire ComponentShelf to real user_products + product_learn_links",
    description: "ComponentShelf shows random guide counts. Wire to product_learn_links table for real guide counts per product. Use user_products to show 'Guide for YOUR Victron MPPT'.",
    priority: "P0",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/learn/components/ComponentShelf.tsx", "src/pages/learn/components/NextRecommended.tsx"],
  },
  {
    id: "R007",
    category: "Safety & Trust",
    title: "Create safety schema tables (user_blocks, user_connections, message_requests, privacy_settings, reports, audit_log, held_messages, safety_mode_log)",
    description: "8 new tables with full RLS policies, indexes, and foreign keys. Foundation for all safety features. Includes user_blocks, user_connections, message_requests, user_privacy_settings, user_reports, connection_audit_log, held_messages, safety_mode_log.",
    priority: "P0",
    effort: "1 week",
    impact: "Critical",
    status: "Done",
    source: "Safety Build Plan",
    relatedFiles: ["supabase/migrations/20260427_safety_schema.sql"],
  },

  // ── P1: HIGH IMPACT — DO THIS MONTH ──
  {
    id: "R008",
    category: "Rig Hub",
    title: "Add Next Best Action widget to Rig Hub Overview tab",
    description: "Dynamic single CTA based on rig state: No loads → 'Add Your First Load', Loads but no components → 'Run Component Wizard', Components but no location → 'Set Your Location', Everything good → 'Plan a Trip', Health < 50 → 'Fix Critical Issues'.",
    priority: "P1",
    effort: "2-3 days",
    impact: "High",
    status: "Done",
    source: "Lobby+Rig Plan",
    relatedFiles: ["src/pages/rig-hub/page.tsx", "src/hooks/useNextBestAction.ts"],
  },
  {
    id: "R009",
    category: "User Lifecycle",
    title: "Build 'Audit Existing Rig' flow for pre-built vans",
    description: "Users who bought a van with solar already installed need reverse-engineering. Upload photos of battery, panels, controller, inverter → Claude Vision identifies → fuzzy-match products DB → auto-populate rig with confidence scores → user reviews.",
    priority: "P1",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Recommendation List",
    relatedFiles: ["src/pages/rig-hub/components/AuditExistingRig.tsx"],
  },
  {
    id: "R010",
    category: "User Lifecycle",
    title: "Auto-generated Shopping List / BOM from Component Wizard",
    description: "'Generate Shopping List' button in Component Wizard results. Structured BOM with component specs, estimated price range, affiliate links, price comparison, group buy detection, PDF/CSV export.",
    priority: "P1",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Recommendation List",
    relatedFiles: ["src/pages/rig-hub/components/ShoppingList.tsx"],
  },
  {
    id: "R011",
    category: "User Lifecycle",
    title: "'First Power' Commissioning Ceremony in Build Guide",
    description: "When user marks 'First Power On' as complete: celebration burst + confetti, System Birth Certificate generated, health score calculated, 'My rig is alive!' community share option, monitoring connect prompt.",
    priority: "P1",
    effort: "2-3 days",
    impact: "High",
    status: "Done",
    source: "Recommendation List",
    relatedFiles: ["src/components/feature/SystemBirthCertificate.tsx", "src/components/feature/FirstPowerCeremony.tsx", "src/pages/build-guide/page.tsx"],
  },
  {
    id: "R012",
    category: "Campsites",
    title: "Add legal status layer to campsites (legal_status, max_nights, permit_required, bylaw_source)",
    description: "Currently ZERO legal/bylaw data. Add columns to campsites table, new camping_bylaws table for zone-level rules, seed from AU/NZ/US sources. Show '14-night limit', 'Permit required' badges. This is the #1 asked feature.",
    priority: "P1",
    effort: "2-3 weeks",
    impact: "Critical",
    status: "Done",
    source: "Integration Strategy",
    relatedFiles: ["src/pages/campsites/page.tsx", "src/pages/campsites/components/LegalStatusBadge.tsx", "src/pages/campsites/components/CampsiteLegalDrawer.tsx", "src/pages/trip-planner/components/TripLegalAdvisor.tsx"],
  },
  {
    id: "R013",
    category: "Monitoring → Learn",
    title: "Build monitoring-learn-trigger Edge Function",
    description: "Analyzes monitoring_readings for anomalies and surfaces relevant learn content. Battery not reaching 100% → 'Battery not reaching full charge' module. SOC < 20% recurring → 'Sizing & Autonomy' module. MPPT stuck in bulk → 'MPPT not entering absorption' troubleshooting.",
    priority: "P1",
    effort: "1 week",
    impact: "Critical",
    status: "Done",
    source: "Integration Strategy",
    relatedFiles: ["supabase/functions/monitoring-learn-trigger/index.ts", "src/pages/learn/components/MonitoringLearnNudge.tsx"],
  },
  {
    id: "R014",
    category: "Product Content",
    title: "Build fault code database (Victron, Renogy, REDARC, Outback)",
    description: "New fault_codes table with brand, model, code, severity, description, fix_steps. Seed with Victron MPPT errors (1-67), MultiPlus faults, Renogy E-codes, REDARC fault lights. Searchable lookup in troubleshooting page.",
    priority: "P1",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/fault-codes/page.tsx", "supabase/functions/fault-code-lookup/index.ts", "supabase/migrations/20260427_r014_fault_codes.sql"],
  },
  {
    id: "R015",
    category: "Safety & Trust",
    title: "Build Block system (useBlocks hook + BlockButton + BlockedUsersList)",
    description: "Full block system: block/unblock users, isBlocked check, blocked users list in settings. Blocked users can't message, can't see you in nearby builders, can't follow. Wire into UserMiniProfile, messages, nearby builders.",
    priority: "P1",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Safety Build Plan",
    relatedFiles: ["src/hooks/useBlocks.ts", "src/components/feature/BlockButton.tsx", "src/pages/profile/components/BlockedUsersList.tsx"],
  },
  {
    id: "R016",
    category: "Safety & Trust",
    title: "Build Message Request Gate (useMessageRequests + inbox + send flow)",
    description: "Privacy-based messaging: if user sets 'connections only', strangers must send a message request first. Request inbox with accept/reject/block/view profile. Wire into UserMiniProfile 'Message' button.",
    priority: "P1",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Safety Build Plan",
    relatedFiles: ["src/hooks/useMessageRequests.ts", "src/pages/messages/components/MessageRequestInbox.tsx", "src/components/feature/MessageRequestGate.tsx"],
  },
  {
    id: "R017",
    category: "Safety & Trust",
    title: "Build DM content screening (screen-message Edge Function)",
    description: "Reuses contentScreening.ts logic. Additional checks: phone numbers, location sharing, 'meet up' patterns. Flagged messages go to held_messages table. Sender sees 'Message is being reviewed' toast.",
    priority: "P1",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Safety Build Plan",
    relatedFiles: ["supabase/functions/screen-message/index.ts", "src/pages/moderation/components/HeldMessagesTab.tsx", "src/pages/community/components/ContentViolationBanner.tsx"],
  },
  {
    id: "R018",
    category: "Sentinel Program",
    title: "Add 'Report Inaccuracy' buttons to product pages + 'Challenge This Claim' to fact-check badges",
    description: "Wire report buttons into spec_pending_corrections and fact_check_claims tables. Pre-fill product ID / claim. Show 30pt / 40pt reward badges. Drives community accuracy program.",
    priority: "P1",
    effort: "2-3 days",
    impact: "Medium",
    status: "Done",
    source: "Sentinel Program",
    relatedFiles: ["src/components/feature/ReportInaccuracyButton.tsx", "src/components/feature/ChallengeClaimButton.tsx"],
  },
  {
    id: "R019",
    category: "Sentinel Program",
    title: "Build real Hall of Fame data from security_audit_log + community_points",
    description: "Replace mock entries with real verified security reports, spec corrections, fact check challenges. Link each entry to contributor profile. Show actual contribution counts.",
    priority: "P1",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Sentinel Program",
    relatedFiles: ["src/pages/security/hall-of-fame/page.tsx"],
  },
  {
    id: "R020",
    category: "Theme",
    title: "Fix Navbar — all 6 items use theme-aware colors (not hardcoded orange/gold)",
    description: "My Travel uses #f97316, My Community uses #e8a020. All should use var(--color-primary) for active, var(--color-ink-muted) for inactive. Subtle accent decoration per tab using cool/warm tokens.",
    priority: "P1",
    effort: "2-3 days",
    impact: "Medium",
    status: "Done",
    source: "Theme Unification",
    relatedFiles: ["src/pages/home/components/Navbar.tsx"],
  },
  {
    id: "R021",
    category: "Theme",
    title: "Fix modal shells — all modals match page theme (not random dark/light)",
    description: "Some modals use #1a1a1a dark, some use #ffffff. Standardize: backdrop = rgba(deep, 0.5) + blur, modal bg = surface, border = surface-border, text = ink. Audit all *Modal.tsx files.",
    priority: "P1",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Theme Unification",
    relatedFiles: ["src/components/base/ModalShell.tsx"],
  },

  // ── P2: MEDIUM IMPACT — NEXT MONTH ──
  {
    id: "R022",
    category: "Rig Hub",
    title: "Seasonal profile switching (Summer/Winter modes)",
    description: "Add 'season' to location_profiles. Two profiles per rig: Summer Camping and Winter Camping. Health score, trip viability, solar forecasts adapt to active season. Show seasonal comparison in Readiness tab.",
    priority: "P2",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Recommendation List",
    relatedFiles: ["src/pages/rig-hub/components/RigLocationsTab.tsx", "src/hooks/useRigReadiness.ts"],
  },
  {
    id: "R023",
    category: "Rig Hub",
    title: "Maintenance reminders & component ageing",
    description: "Auto-generated reminders based on install date + component type: AGM 18mo → capacity test, LiFePO4 2yr → BMS check, panels 3yr → clean + MC4 check, inverter annual → torques/fans. New Maintenance tab in Rig Hub.",
    priority: "P2",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Recommendation List",
    relatedFiles: ["src/pages/rig-hub/components/RigMaintenanceTab.tsx", "src/hooks/useMaintenanceSchedule.ts"],
  },
  {
    id: "R024",
    category: "Rig Hub",
    title: "Rig-type-specific task templates (van vs cabin vs boat)",
    description: "Expand taskTemplates.ts with rig-type-specific tasks. Van: 'Install roof rails', 'Run cables through conduit'. Cabin: 'Ground rod installation', 'Permit inspection'. Boat: 'ABYC compliance check', 'Bilge pump wiring'.",
    priority: "P2",
    effort: "2-3 days",
    impact: "Medium",
    status: "Done",
    source: "Recommendation List",
    relatedFiles: ["src/lib/taskTemplates.ts", "src/pages/rig-hub/components/RigHubTasks.tsx"],
  },
  {
    id: "R025",
    category: "Watt AI",
    title: "Watt 2.0 — Predictive & Proactive (daily briefing + anomaly detection + suggestions)",
    description: "Watt daily briefing: 'Good morning — battery at 82%, solar forecast 6.2kWh today'. Anomaly detection: 'Inverter draw 40% higher than usual — check for new loads'. Suggestions: 'Based on your build, check cable sizing for your new inverter'. Memory + multi-turn + action buttons.",
    priority: "P2",
    effort: "2-3 weeks",
    impact: "High",
    status: "Done",
    source: "Roadmap 11/10",
    relatedFiles: ["src/components/feature/watt/WattPanel.tsx", "src/hooks/useWattDailyBriefing.ts"],
  },
  {
    id: "R026",
    category: "Trip Planning",
    title: "Trip legal intelligence — permit checks + night limit validation",
    description: "Trip planner checks legal status for each stop. 'Permit required' warnings. Night limit validation: 'You have 16 nights at Apollo Bay but legal limit is 14'. Auto-suggest alternatives. 'Free & Legal' trip filter mode.",
    priority: "P2",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Integration Strategy",
    relatedFiles: ["src/pages/trip-planner/page.tsx", "src/pages/trip-planner/components/TripLegalAdvisor.tsx"],
  },
  {
    id: "R027",
    category: "Product Content",
    title: "Brand-dedicated learning paths (/learn/brands/victron, /renogy, /redarc)",
    description: "Each brand gets its own learning hub: all products, relevant guides, community experience reports, spec confidence scores, app configuration guides. Brands first: Victron, Renogy, REDARC, Battle Born, Blue Sea.",
    priority: "P2",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/learn/page.tsx", "src/router/config.tsx"],
  },
  {
    id: "R028",
    category: "Product Content",
    title: "Interactive Diagnostic Wizard (/diagnose)",
    description: "Symptom-first diagnostic: Step 1 pick symptom, Step 2 pick component from your build, Step 3 AI narrows to likely cause using monitoring data, Step 4 structured fix with confidence score, Step 5 'Did this fix it?' feedback loop.",
    priority: "P2",
    effort: "2-3 weeks",
    impact: "High",
    status: "Done",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/troubleshooting/page.tsx", "supabase/functions/diagnostic-wizard/index.ts"],
  },
  {
    id: "R029",
    category: "Community",
    title: "Community Q&A in Learn pages + Experience Reports in Product Guides",
    description: "Surface top-voted community_questions in relevant learn sections. Show '8 builders used the Victron 100/30 — here's what they found' in product guides. Link experience_reports to learn content.",
    priority: "P2",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/learn/components/RelatedCommunityStrip.tsx", "src/pages/buyers-guide/components/CommunityExperienceSection.tsx"],
  },
  {
    id: "R030",
    category: "Community",
    title: "'Build for a Friend' flow + 'Clone & Share' for community rigs",
    description: "User clicks 'Build for a Friend' on their rig → clone with friend's name → shareable link → friend gets guest experience with pre-filled rig → edits and saves. 'Save to My Rigs' on community rigs with one-click clone.",
    priority: "P2",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Recommendation List",
    relatedFiles: ["src/pages/community-rigs/page.tsx", "src/pages/rig-hub/components/RigIdentityHeader.tsx"],
  },
  {
    id: "R031",
    category: "Safety & Trust",
    title: "Safety Mode toggle + one-click activation",
    description: "One-click safety mode: sets all privacy to max, blocks new messages/follows, reports recent interactions, 24h cooldown before deactivation. Accessible from user menu, mobile nav, profile banner.",
    priority: "P2",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Safety Build Plan",
    relatedFiles: ["src/components/feature/SafetyModeToggle.tsx", "src/hooks/useSafetyMode.ts"],
  },
  {
    id: "R032",
    category: "Safety & Trust",
    title: "Pattern detection Edge Function (mass messaging, new account spam, mass blocking, impersonation)",
    description: "Runs every 15 mins via cron. Detects: 5+ messages in 10 mins to 3+ users with 0% reply rate, new account messages 10+ users immediately, 5+ users block same person in 24h, display name 80%+ similar to high-rep user. Auto-mutes or flags.",
    priority: "P2",
    effort: "1 week",
    impact: "High",
    status: "Done",
    source: "Safety Build Plan",
    relatedFiles: ["supabase/functions/detect-patterns/index.ts"],
  },
  {
    id: "R033",
    category: "Safety & Trust",
    title: "Report User modal + moderation hub tabs (Safety Alerts, User Reports, Held Messages, Safety Mode Log)",
    description: "Report flow: reason selection + details + case ID. New moderation tabs: SafetyAlertsTab (pattern alerts), UserReportsTab (report queue), HeldMessagesTab (DM review), SafetyModeLogTab (activation history). Quick actions: Suspend 24h / Mute 7d / Ban / Warn.",
    priority: "P2",
    effort: "2-3 weeks",
    impact: "High",
    status: "Done",
    source: "Safety Build Plan",
    relatedFiles: ["src/components/feature/ReportUserModal.tsx", "src/pages/moderation/page.tsx"],
  },
  {
    id: "R034",
    category: "Sentinel Program",
    title: "Auto-create test cases from verified community bug reports",
    description: "When bug report is verified, auto-generate test case in test_templates. Credit reporter in metadata. Show 'Community Submitted' filter in Testing Hub.",
    priority: "P2",
    effort: "1 week",
    impact: "Medium",
    status: "Not Started",
    source: "Sentinel Program",
    relatedFiles: ["src/pages/testing/page.tsx", "src/pages/testing/components/TestTemplatesPanel.tsx"],
  },
  {
    id: "R035",
    category: "Sentinel Program",
    title: "Peer review interface for Sleuths (500+ point users)",
    description: "Simple review queue for 500+ point users. Show pending submissions, allow approve/reject/comment. Award 15 points per review. Define 'low-risk' as single field change, no safety impact, datasheet-backed.",
    priority: "P2",
    effort: "1 week",
    impact: "Medium",
    status: "Not Started",
    source: "Sentinel Program",
    relatedFiles: ["src/pages/spec-review/page.tsx"],
  },
  {
    id: "R036",
    category: "Theme",
    title: "Expand palette to 6-color semantic token system (primary/secondary/accent/deep/warm/cool)",
    description: "Replace 4-pillar system with 6 semantic tokens. Add C5 (warm surface tint) and C6 (cool complement) to all 216 theme variants. Update tailwind.config.ts, applyPalette(), all components.",
    priority: "P2",
    effort: "2-3 weeks",
    impact: "Medium",
    status: "Done",
    source: "Theme Unification",
    relatedFiles: ["src/lib/palette.ts", "src/lib/themePalettes.ts", "tailwind.config.ts", "src/index.css"],
  },
  {
    id: "R037",
    category: "Terminology",
    title: "Rename user-facing 'Build' as noun → 'Rig' across all pages",
    description: "Systematic copy pass: 'Create Build' → 'Create Rig', 'My Builds' → 'My Rigs', 'Build Completeness' → 'Rig Completeness', 'Build Type' → 'Rig Type', etc. 60 files, ~1200 lines. NOT changing 'Build' as verb (Build Guide, Build Journal, Build Process).",
    priority: "P2",
    effort: "1 week",
    impact: "Medium",
    status: "In Progress",
    source: "Terminology Plan",
    relatedFiles: ["src/pages/rig-hub/BuildListPage.tsx", "src/pages/profile/page.tsx", "src/components/feature/BuildSelectorModal.tsx"],
  },

  // ── P3: FUTURE / NICE-TO-HAVE ──
  {
    id: "R038",
    category: "AI Content",
    title: "AI Topic Content Engine — dynamic Claude-generated content per skill level + life stage + components",
    description: "Replace static Electrical Basics + Deep Dive with dynamic content. /learn/topics/[slug] architecture. Content generation uses skillLevel + lifeStage + systemVoltage + batteryChemistry + components. Beginner gets analogies, expert gets tables. Cache in generated_content_cache.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "High",
    status: "Not Started",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/electrical-basics/page.tsx", "src/pages/electrical-deep-dive/page.tsx", "supabase/functions/generate-topic-content/index.ts"],
  },
  {
    id: "R039",
    category: "Gamification",
    title: "Build Readiness Score (0-100) + completion certificates + learning streaks",
    description: "Combines completed learn sections + quiz scores + build completeness + weak topics. 'Wire Safely' badge when score > 80. Module completion certificates (PDF-printable). Learning streaks with community points. Leaderboard.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "Medium",
    status: "Done",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/learn/components/BuildReadinessCard.tsx", "src/pages/profile/components/ImpactMetrics.tsx"],
  },
  {
    id: "R040",
    category: "Live Monitoring",
    title: "Component Health Checker (/health-check) — upload monitoring export for AI analysis",
    description: "User uploads monitoring CSV or connects live. AI scores battery health (0-100), identifies charging inefficiencies, flags abnormal draw patterns, compares to baseline. Output: Health Report card with personalised improvement tips.",
    priority: "P3",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Master Build Plan",
    relatedFiles: ["src/pages/live-dashboard/page.tsx", "supabase/functions/component-health-analyzer/index.ts"],
  },
  {
    id: "R041",
    category: "Installer Tools",
    title: "Installer-specific learn path + client management + quote builder",
    description: "Professional installer tools: client management (multiple rigs per client), quote builder (auto-generate from rig specs + labour rates), installation checklist with sign-off, commissioning report PDF, warranty tracker, service reminders.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "Medium",
    status: "Not Started",
    source: "Roadmap 11/10",
    relatedFiles: ["src/pages/installer/page.tsx", "src/pages/installer-tools/page.tsx"],
  },
  {
    id: "R042",
    category: "Offline Mode",
    title: "Service Worker offline caching + offline tool access + offline maps",
    description: "All calculators work without internet. Offline journal: write entries, sync when back online. Offline maps: cached campsite data for downloaded regions. Offline learn: downloaded modules. Sync queue for pending changes.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "High",
    status: "Not Started",
    source: "Roadmap 11/10",
    relatedFiles: ["public/sw.js", "src/lib/offlineStore.ts"],
  },
  {
    id: "R043",
    category: "Mobile",
    title: "PWA home screen icon + push notifications + quick actions + widgets",
    description: "PWA with home screen icon, push notifications for SOC alerts and daily summary. Quick actions: 'Log SOC', 'Add journal photo', 'Check cable size'. Home screen widgets: SOC widget, solar forecast widget. Voice input for Watt.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "Medium",
    status: "Not Started",
    source: "Roadmap 11/10",
    relatedFiles: ["public/manifest.json", "src/hooks/usePushNotifications.ts"],
  },
  {
    id: "R044",
    category: "Monetization",
    title: "Expert marketplace — verified experts for paid consultations",
    description: "Expert profiles with credentials, specialisations, reviews, hourly rate. Booking with calendar integration. Stripe for payments. Session types: 15min quick check, 1hr design review, 3hr remote troubleshooting. Post-session deliverable: written report, wiring diagram, parts list.",
    priority: "P3",
    effort: "1 month",
    impact: "Medium",
    status: "Done",
    source: "Roadmap 11/10",
    relatedFiles: ["supabase/functions/stripe-checkout/index.ts"],
  },
  {
    id: "R045",
    category: "Monetization",
    title: "Premium tiers: Builder ($9/mo), Nomad ($19/mo), Pro ($49/mo), Lifetime ($299)",
    description: "Free: 1 rig, basic tools, community, learn basics. Builder: unlimited rigs, all tools, project hub, photo gallery, priority support. Nomad: everything + trip planning, live monitoring, expert discounts, offline mode. Pro: API access, white-label reports, installer tools, client management.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "Medium",
    status: "Done",
    source: "Roadmap 11/10",
    relatedFiles: ["src/pages/pricing/page.tsx", "supabase/functions/stripe-product-setup/index.ts"],
  },
  {
    id: "R046",
    category: "Sentinel Program",
    title: "AI-assisted submission quality scoring + auto-escalation rules",
    description: "Edge function assesses submission quality, gives confidence score. Low confidence requires Guardian+ review. 3+ Guardian reports on same item = auto-flag for mod review. Pattern detection for coordinated abuse. Safety mode trigger for mass false reporting.",
    priority: "P3",
    effort: "1 week",
    impact: "Medium",
    status: "Done",
    source: "Sentinel Program",
    relatedFiles: ["supabase/functions/sentinel-quality-score/index.ts", "supabase/functions/sentinel-auto-escalate/index.ts"],
  },
  {
    id: "R047",
    category: "Sentinel Program",
    title: "Contributor analytics dashboard + regional chapters + annual summit",
    description: "Personal stats: submissions, approval rate, points earned. Trending: 'You're 50 points from Guardian!' Impact metrics: 'Your corrections helped 1,200 builders'. Regional AU/UK/EU/US chapters. Annual virtual summit for top 50.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "Low",
    status: "Done",
    source: "Sentinel Program",
    relatedFiles: ["src/pages/profile/components/ImpactMetrics.tsx"],
  },
  {
    id: "R048",
    category: "Safety & Trust",
    title: "Privacy settings panel (granular controls) + data export + location privacy + message retention",
    description: "Granular privacy: who can message me, who can see location, who can follow, profile visibility, auto-delete messages, read receipts, keyword filters, safety mode. Data export: JSON download of all user data. Location privacy: exact/region/state/hidden. Message retention: auto-delete after N days.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "Medium",
    status: "Done",
    source: "Safety Build Plan",
    relatedFiles: ["src/pages/profile/components/PrivacySettingsPanel.tsx", "src/pages/profile/components/DataExportPanel.tsx"],
  },
  {
    id: "R049",
    category: "Safety & Trust",
    title: "Connection system (follow/accept) + verification badges + impersonation protection",
    description: "Follow/connection system with request/accept. Verification badges: Identity, Build, Installer, Event Attendee, Top Contributor. Impersonation check on registration: compare display_name against high-reputation users, flag 80%+ similarity.",
    priority: "P3",
    effort: "2-3 weeks",
    impact: "Medium",
    status: "In Progress",
    source: "Safety Build Plan",
    relatedFiles: ["src/hooks/useConnections.ts", "src/components/feature/VerificationBadge.tsx", "supabase/functions/check-impersonation/index.ts"],
  },
  {
    id: "R050",
    category: "Theme",
    title: "Systematic removal of ~1,000 hardcoded hex colors across 500+ components",
    description: "Full color audit: replace all hardcoded hex with semantic tokens. Create ThemeButton, ThemeCard, ThemeBadge, ThemeModal base components. Add ESLint rules to prevent new hardcoded colors. Dark mode integration without !important hacks.",
    priority: "P3",
    effort: "1 month",
    impact: "Medium",
    status: "In Progress",
    source: "Theme Unification",
    relatedFiles: ["src/components/base/ThemeButton.tsx", "src/components/base/ThemeCard.tsx", "eslint.config.ts"],
  },
];

const CATEGORIES = Array.from(new Set(RECOMMENDATIONS.map((r) => r.category)));
const PRIORITIES = ["P0", "P1", "P2", "P3"];
const STATUSES = ["Not Started", "In Progress", "Done", "Blocked"];

export default function UnifiedRecommendationList() {
  const [filterCategory, setFilterCategory] = useState<string>("All");
  const [filterPriority, setFilterPriority] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = RECOMMENDATIONS.filter((r) => {
    if (filterCategory !== "All" && r.category !== filterCategory) return false;
    if (filterPriority !== "All" && r.priority !== filterPriority) return false;
    if (filterStatus !== "All" && r.status !== filterStatus) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const byPriority = {
    P0: filtered.filter((r) => r.priority === "P0"),
    P1: filtered.filter((r) => r.priority === "P1"),
    P2: filtered.filter((r) => r.priority === "P2"),
    P3: filtered.filter((r) => r.priority === "P3"),
  };

  const priorityColors: Record<string, { bg: string; border: string; text: string; label: string }> = {
    P0: { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", label: "CRITICAL — Do Now" },
    P1: { bg: "#fffbeb", border: "#fde68a", text: "#d97706", label: "High Impact — This Month" },
    P2: { bg: "#eff6ff", border: "#bfdbfe", text: "#2563eb", label: "Medium Impact — Next Month" },
    P3: { bg: "#f0fdf4", border: "#bbf7d0", text: "#16a34a", label: "Future / Nice-to-Have" },
  };

  return (
    <div className="flex flex-col gap-5 p-5 max-w-6xl mx-auto">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-black" style={{ color: "var(--color-ink)" }}>Unified Recommendation List</h2>
          <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>
            {RECOMMENDATIONS.length} recommendations across 10 source documents
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs" style={{ color: "var(--color-ink-muted)" }}>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]0" />P0: {RECOMMENDATIONS.filter((r) => r.priority === "P0").length}</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]0" />P1: {RECOMMENDATIONS.filter((r) => r.priority === "P1").length}</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" />P2: {RECOMMENDATIONS.filter((r) => r.priority === "P2").length}</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]0" />P3: {RECOMMENDATIONS.filter((r) => r.priority === "P3").length}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-2 bg-[var(--color-card)] border rounded-lg px-3 py-2 flex-1 min-w-[200px]" style={{ borderColor: "var(--color-border)" }}>
          <i className="ri-search-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recommendations..."
            className="bg-transparent text-xs flex-1 outline-none"
            style={{ color: "var(--color-ink)" }}
          />
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-3 py-2 rounded-lg text-xs border outline-none cursor-pointer"
          style={{ borderColor: "var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="px-3 py-2 rounded-lg text-xs border outline-none cursor-pointer"
          style={{ borderColor: "var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
        >
          <option value="All">All Priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 rounded-lg text-xs border outline-none cursor-pointer"
          style={{ borderColor: "var(--color-border)", background: "var(--color-card)", color: "var(--color-ink)" }}
        >
          <option value="All">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {(filterCategory !== "All" || filterPriority !== "All" || filterStatus !== "All" || search) && (
          <button
            onClick={() => { setFilterCategory("All"); setFilterPriority("All"); setFilterStatus("All"); setSearch(""); }}
            className="text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ color: "var(--color-learn)" }}
          >
            Reset
          </button>
        )}
        <span className="text-xs ml-auto" style={{ color: "#9aab9d" }}>{filtered.length} showing</span>
      </div>

      {/* List by priority */}
      <div className="flex flex-col gap-4">
        {PRIORITIES.map((pri) => {
          const items = byPriority[pri as keyof typeof byPriority];
          if (items.length === 0) return null;
          const colors = priorityColors[pri];
          return (
            <div key={pri} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ background: colors.text }} />
                <p className="text-xs font-black uppercase tracking-widest" style={{ color: colors.text }}>
                  {colors.label} ({items.length})
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {items.map((r) => {
                  const isExpanded = expanded === r.id;
                  return (
                    <div
                      key={r.id}
                      className="rounded-xl border overflow-hidden transition-all"
                      style={{ background: "var(--color-card)", borderColor: isExpanded ? colors.border : "var(--color-border)" }}
                    >
                      <button
                        onClick={() => setExpanded(isExpanded ? null : r.id)}
                        className="w-full flex items-start gap-3 px-4 py-3 text-left cursor-pointer"
                      >
                        <div className="flex-shrink-0 mt-0.5">
                          <span
                            className="text-[9px] font-black px-1.5 py-0.5 rounded-md"
                            style={{ background: colors.bg, color: colors.text }}
                          >
                            {r.id}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold leading-snug" style={{ color: "var(--color-ink)" }}>{r.title}</p>
                          <p className="text-[10px] mt-0.5 line-clamp-1" style={{ color: "#9aab9d" }}>{r.description}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-[9px] font-bold px-2 py-1 rounded-lg whitespace-nowrap" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)" }}>{r.effort}</span>
                          <span className="text-[9px] font-bold px-2 py-1 rounded-lg whitespace-nowrap" style={{ background: r.impact === "Critical" ? "#fef2f2" : r.impact === "High" ? "#fffbeb" : "#f0fdf4", color: r.impact === "Critical" ? "#dc2626" : r.impact === "High" ? "#d97706" : "#16a34a" }}>
                            {r.impact}
                          </span>
                          <i className={`ri-arrow-down-s-line text-xs transition-transform ${isExpanded ? "rotate-180" : ""}`} style={{ color: "#9aab9d" }} />
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="px-4 pb-4 pt-1 border-t" style={{ borderColor: "#f0ece4" }}>
                          <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>{r.description}</p>
                          <div className="flex flex-wrap gap-2 mb-3">
                            <span className="text-[9px] font-bold px-2 py-1 rounded-lg" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)" }}>Source: {r.source}</span>
                            <span className="text-[9px] font-bold px-2 py-1 rounded-lg" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)" }}>Status: {r.status}</span>
                          </div>
                          <div className="flex flex-col gap-1">
                            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Related Files</p>
                            <div className="flex flex-wrap gap-1">
                              {r.relatedFiles.map((f) => (
                                <span key={f} className="text-[9px] font-mono px-2 py-1 rounded-lg border" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", borderColor: "var(--color-surface-border)" }}>
                                  {f.split("/").slice(-2).join("/")}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
