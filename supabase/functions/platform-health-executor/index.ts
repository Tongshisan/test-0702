/**
 * Platform Health Executor — Executes platform improvement commands
 *
 * Receives structured commands from the Watt execution stack and:
 *   1. Validates the command
 *   2. Breaks it into implementation steps
 *   3. Returns a detailed execution plan
 *   4. (Future) Triggers actual code generation
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

interface HealthCommand {
  command: string;
  title: string;
  severity: string;
  effort: string;
  category: string;
}

interface ExecutionPlan {
  command: string;
  validated: boolean;
  steps: string[];
  estimatedTime: string;
  risks: string[];
  filesToModify: string[];
  dependencies: string[];
  canAutoExecute: boolean;
  reason: string;
}

// Command pattern recognition
const COMMAND_PATTERNS = [
  {
    pattern: /add.*nudge|add.*cta|add.*prompt/i,
    category: "ui_component",
    canAutoExecute: true,
    files: ["src/components/feature/", "src/pages/"],
  },
  {
    pattern: /build.*email|email.*sequence|welcome.*email/i,
    category: "email_system",
    canAutoExecute: false,
    files: ["supabase/functions/", "src/lib/"],
  },
  {
    pattern: /integrate.*scanner|barcode|scan/i,
    category: "integration",
    canAutoExecute: true,
    files: ["src/components/feature/", "src/pages/component-wizard/"],
  },
  {
    pattern: /push.*notification|notification.*system/i,
    category: "notification_system",
    canAutoExecute: false,
    files: ["supabase/functions/", "src/lib/"],
  },
  {
    pattern: /offline.*mode|pwa|service.*worker/i,
    category: "pwa_feature",
    canAutoExecute: false,
    files: ["public/sw.js", "src/lib/offlineStore.ts"],
  },
  {
    pattern: /3d.*visual|three\.js|react.*three/i,
    category: "3d_feature",
    canAutoExecute: false,
    files: ["src/components/feature/"],
  },
  {
    pattern: /trip.*sharing|share.*trip|social.*share/i,
    category: "social_feature",
    canAutoExecute: true,
    files: ["src/pages/trip-mode/", "src/pages/trip-planner/"],
  },
  {
    pattern: /ai.*recommend|recommend.*component|suggest.*alternative/i,
    category: "ai_feature",
    canAutoExecute: true,
    files: ["src/pages/component-wizard/", "src/components/feature/"],
  },
  {
    pattern: /real.*time.*collab|collaboration|cursor|presence/i,
    category: "collaboration",
    canAutoExecute: false,
    files: ["src/contexts/", "src/hooks/"],
  },
  {
    pattern: /widget|home.*screen|ios.*widget|android.*widget/i,
    category: "mobile_widget",
    canAutoExecute: false,
    files: ["src/components/feature/"],
  },
  {
    pattern: /video.*course|skillshare|learn.*video/i,
    category: "video_feature",
    canAutoExecute: false,
    files: ["src/pages/learn/", "src/pages/learn-hub/"],
  },
  {
    pattern: /challenge|gamification|leaderboard|badge|streak/i,
    category: "gamification",
    canAutoExecute: true,
    files: ["src/components/feature/", "src/pages/community/"],
  },
];

function analyzeCommand(command: string): ExecutionPlan {
  const matchedPattern = COMMAND_PATTERNS.find((p) => p.pattern.test(command));

  if (!matchedPattern) {
    return {
      command,
      validated: true,
      steps: [
        "1. Analyze the command requirements",
        "2. Identify affected components and pages",
        "3. Plan implementation approach",
        "4. Estimate effort and dependencies",
        "5. Await user confirmation before execution",
      ],
      estimatedTime: "Unknown — needs manual scoping",
      risks: ["Command pattern not recognized — may need custom implementation"],
      filesToModify: ["TBD — requires analysis"],
      dependencies: ["TBD — requires analysis"],
      canAutoExecute: false,
      reason: "Command pattern not in recognized set. I can plan but need you to confirm the approach before I generate code.",
    };
  }

  const steps: string[] = [];
  const risks: string[] = [];
  const dependencies: string[] = [];

  switch (matchedPattern.category) {
    case "ui_component":
      steps.push(
        "1. Create or modify the UI component",
        "2. Add conditional display logic (when to show the nudge)",
        "3. Wire up user action handlers",
        "4. Add tracking/analytics for engagement",
        "5. Test on mobile and desktop breakpoints"
      );
      risks.push("May conflict with existing UI elements", "Needs responsive design consideration");
      dependencies.push("User state/context for conditional display");
      break;

    case "email_system":
      steps.push(
        "1. Design email templates (HTML + text)",
        "2. Set up Supabase edge function for sending",
        "3. Configure trigger conditions (time-based, event-based)",
        "4. Add unsubscribe and preference management",
        "5. Set up delivery tracking and bounce handling"
      );
      risks.push("Email deliverability (spam folder risk)", "Needs SMTP provider setup");
      dependencies.push("SMTP provider (Resend/SendGrid)", "Email template system");
      break;

    case "integration":
      steps.push(
        "1. Identify integration points in existing component",
        "2. Add scanner trigger and result handling",
        "3. Map scanned data to component data model",
        "4. Add error handling for scan failures",
        "5. Test with real barcodes"
      );
      risks.push("Barcode format compatibility", "Camera permission handling");
      dependencies.push("Existing BarcodeScanner component");
      break;

    case "notification_system":
      steps.push(
        "1. Set up web push subscription flow",
        "2. Create notification templates per event type",
        "3. Build Supabase realtime trigger for events",
        "4. Add user preference management for notification types",
        "5. Test across browsers (Chrome, Safari, Firefox)"
      );
      risks.push("iOS Safari push notification limitations", "User permission denial rate");
      dependencies.push("VAPID keys for web push", "Service worker for background handling");
      break;

    case "pwa_feature":
      steps.push(
        "1. Audit current service worker capabilities",
        "2. Add caching strategies for offline data",
        "3. Implement background sync for form submissions",
        "4. Add offline indicator UI",
        "5. Test in airplane mode across all key flows"
      );
      risks.push("Cache invalidation complexity", "Storage quota limits on mobile");
      dependencies.push("IndexedDB for data storage", "Cache management strategy");
      break;

    case "3d_feature":
      steps.push(
        "1. Set up Three.js / React Three Fiber dependency",
        "2. Create 3D scene with van layout model",
        "3. Add component placement and wiring visualization",
        "4. Optimize for mobile GPU performance",
        "5. Add export/share functionality for 3D view"
      );
      risks.push("High bundle size increase", "Mobile performance concerns");
      dependencies.push("Three.js or @react-three/fiber", "3D model assets");
      break;

    case "social_feature":
      steps.push(
        "1. Create public trip page component",
        "2. Add shareable link generation",
        "3. Build social media embed cards (OpenGraph)",
        "4. Add invite-collaborator functionality",
        "5. Implement privacy controls for shared content"
      );
      risks.push("Privacy concerns with public trip data", "Social sharing rate may be low");
      dependencies.push("Public route handling", "OpenGraph meta generation");
      break;

    case "ai_feature":
      steps.push(
        "1. Identify recommendation trigger points in wizard",
        "2. Create AI suggestion card component",
        "3. Wire up to existing ask-my-system edge function",
        "4. Add reasoning display for each suggestion",
        "5. Track acceptance rate of AI recommendations"
      );
      risks.push("AI latency may slow wizard flow", "Recommendation quality varies");
      dependencies.push("ask-my-system edge function", "Component data model");
      break;

    case "collaboration":
      steps.push(
        "1. Set up Supabase realtime presence channel",
        "2. Add cursor position tracking and broadcasting",
        "3. Implement live edit locking/conflict resolution",
        "4. Add user avatar cursors in shared views",
        "5. Test with 2+ simultaneous users"
      );
      risks.push("Complex conflict resolution logic", "Realtime latency for remote users");
      dependencies.push("Supabase realtime channels", "Presence tracking system");
      break;

    case "mobile_widget":
      steps.push(
        "1. Research iOS/Android widget APIs",
        "2. Create widget UI design for SOC display",
        "3. Build data bridge from monitoring to widget",
        "4. Handle widget refresh scheduling",
        "5. Publish widget extensions for both platforms"
      );
      risks.push("Requires native app wrapper (Capacitor/Flutter)", "Platform-specific implementations");
      dependencies.push("Native app build pipeline", "WidgetKit (iOS) / Glance (Android)");
      break;

    case "video_feature":
      steps.push(
        "1. Set up video player component (Plyr/Video.js)",
        "2. Add progress tracking per video segment",
        "3. Build note-taking sidebar synchronized to timestamps",
        "4. Integrate Watt Q&A per video chapter",
        "5. Add video upload and management for admins"
      );
      risks.push("Video hosting costs", "Bandwidth for mobile users");
      dependencies.push("Video hosting (Mux/Cloudflare Stream)", "Video player library");
      break;

    case "gamification":
      steps.push(
        "1. Design challenge schema and rules engine",
        "2. Create leaderboard component",
        "3. Add badge/achievement system",
        "4. Build weekly challenge rotation logic",
        "5. Add social sharing for challenge completions"
      );
      risks.push("May feel gimmicky to serious users", "Cheating/exploitation of challenges");
      dependencies.push("Community points system", "Leaderboard ranking logic");
      break;
  }

  return {
    command,
    validated: true,
    steps,
    estimatedTime: matchedPattern.canAutoExecute ? "1-2 hours" : "4-8 hours",
    risks,
    filesToModify: matchedPattern.files,
    dependencies,
    canAutoExecute: matchedPattern.canAutoExecute,
    reason: matchedPattern.canAutoExecute
      ? "This is a recognized pattern I can implement directly. I'll generate the code changes and show you a preview before applying."
      : "This requires external dependencies or complex setup that needs manual configuration. I'll generate a detailed implementation guide you can follow.",
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const body = await req.json();
    const { command, title, severity, effort, category } = body as HealthCommand;

    if (!command) {
      return new Response(
        JSON.stringify({ error: "Missing command" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const plan = analyzeCommand(command);

    // Build response
    const response = {
      success: true,
      plan,
      summary: `I've analyzed "${title || command}" and broken it down into ${plan.steps.length} steps.`,
      nextAction: plan.canAutoExecute
        ? "I can generate the code for this right now. Say 'generate it' and I'll build the implementation."
        : "This needs some manual setup first. I've listed the dependencies you'll need to configure.",
    };

    return new Response(
      JSON.stringify(response),
      {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});
