import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

interface OnboardingStep {
  id: number;
  title: string;
  description: string;
  icon: string;
  action?: string;
  actionLabel?: string;
}

const ROLE_STEPS: Record<string, OnboardingStep[]> = {
  tester: [
    { id: 1, title: "Welcome to Testing Hub", description: "Your role is to verify platform features work correctly. You'll claim test cases, run through scenarios, and mark pass or fail.", icon: "ri-test-tube-line" },
    { id: 2, title: "Claim Your First Test Case", description: "Head to the Test Queue, find an untested case, and click 'Claim & Start Testing'. You have 24 hours to complete it.", icon: "ri-hand-coin-line", action: "/testing?tab=queue", actionLabel: "Go to Queue" },
    { id: 3, title: "File Bug Reports", description: "Found something broken outside of test cases? Use the Bug Reports tab to file free-form issues with screenshots and steps.", icon: "ri-bug-line", action: "/testing?tab=bugs", actionLabel: "View Bugs" },
    { id: 4, title: "Track Your Progress", description: "The Dashboard shows your monthly contribution stats, pass rates, and how you rank against other testers.", icon: "ri-bar-chart-line", action: "/testing?tab=dashboard", actionLabel: "View Dashboard" },
    { id: 5, title: "Join Team Chat", description: "Coordinate with other testers in the #testers channel. @mention teammates to get their attention.", icon: "ri-message-3-line" },
  ],
  mod_community: [
    { id: 1, title: "Welcome to Advocate Hub", description: "You are a community advocate — help users get started, reach out to people who are stuck, and keep the community healthy.", icon: "ri-heart-pulse-line" },
    { id: 2, title: "Review Flags", description: "Check the Flags tab for reported content. Approve, reject, or escalate based on community guidelines.", icon: "ri-flag-line", action: "/moderation?tab=flags", actionLabel: "Review Flags" },
    { id: 3, title: "Handle Support Tickets", description: "Users file support tickets that need your attention. Assign, resolve, or escalate them appropriately.", icon: "ri-customer-service-line", action: "/moderation?tab=support", actionLabel: "Support Queue" },
    { id: 4, title: "Use Canned Responses", description: "Save time with pre-written mod messages. You can customize them before sending.", icon: "ri-chat-smile-line" },
    { id: 5, title: "Handover Notes", description: "Leave notes for the next shift in the sidebar. This keeps context across mod team rotations.", icon: "ri-sticky-note-line" },
  ],
  fact_checker: [
    { id: 1, title: "Welcome to Fact Check Hub", description: "You verify knowledge base accuracy, calculator math, and AI-generated responses for correctness.", icon: "ri-microscope-line" },
    { id: 2, title: "Review the Queue", description: "Claims are submitted by users and need verification. Check sources, verify facts, and mark verdicts.", icon: "ri-list-check-3", action: "/fact-check?tab=queue", actionLabel: "View Queue" },
    { id: 3, title: "Use the Source Library", description: "Shared manufacturer URLs and reference documents are stored in the Source Library for quick access.", icon: "ri-book-open-line", action: "/fact-check?tab=source_library", actionLabel: "Source Library" },
    { id: 4, title: "Track Your Verdicts", description: "Your verdict history builds your accuracy score. Disputed verdicts are flagged for review.", icon: "ri-scales-line" },
    { id: 5, title: "Weekly Digest", description: "Check the dashboard widget for weekly stats — resolved claims, open items, and your contribution ranking.", icon: "ri-pie-chart-line", action: "/fact-check?tab=dashboard", actionLabel: "View Dashboard" },
  ],
  spec_reviewer: [
    { id: 1, title: "Welcome to Specs Hub", description: "You verify product specifications against manufacturer datasheets. Each task is a single field on one product.", icon: "ri-database-2-line" },
    { id: 2, title: "Pick a Micro-Task", description: "Tasks are bite-sized — 2-5 minutes each. Claim one from the queue, check the source, and confirm or correct.", icon: "ri-hand-coin-line", action: "/spec-review?tab=queue", actionLabel: "Task Queue" },
    { id: 3, title: "Use Quick Reference", description: "The Quick Reference panel shows common spec sources and verification tips. Keep it open while working.", icon: "ri-search-eye-line", action: "/spec-review?tab=quick_ref", actionLabel: "Quick Ref" },
    { id: 4, title: "Approval Workflow", description: "Some changes need a second pair of eyes. The Approval Workflow tab shows items pending your review.", icon: "ri-shield-check-line", action: "/spec-review?tab=approvals", actionLabel: "Approvals" },
    { id: 5, title: "Build Your Accuracy Score", description: "Your reviews are tracked. High accuracy = higher trust weighting. Gold standard tasks validate your work.", icon: "ri-trophy-line", action: "/spec-review?tab=leaderboard", actionLabel: "Leaderboard" },
  ],
  admin: [
    { id: 1, title: "Welcome to Admin Hub", description: "You have full platform access. Manage users, review all hub activity, and configure system settings.", icon: "ri-shield-user-line" },
    { id: 2, title: "User Management", description: "Review pending registrations, assign roles, and manage user permissions from the Users tab.", icon: "ri-user-settings-line", action: "/admin?tab=users", actionLabel: "Manage Users" },
    { id: 3, title: "Review All Hubs", description: "You can access every hub — Testing, Community, Fact Check, and Specs. Use the workspace switcher to navigate.", icon: "ri-apps-line" },
    { id: 4, title: "System Configuration", description: "Manage site config, environment status, and global settings from the Admin panel.", icon: "ri-settings-3-line", action: "/admin?tab=config", actionLabel: "Settings" },
    { id: 5, title: "Audit Everything", description: "All actions across all hubs are logged. Review the audit log for compliance and troubleshooting.", icon: "ri-file-list-3-line", action: "/admin?tab=audit", actionLabel: "Audit Log" },
  ],
};

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function RoleOnboarding({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [onboardingState, setOnboardingState] = useState<Record<string, { step: number; dismissed: boolean }>>({});
  const [loading, setLoading] = useState(true);

  const roles = profile?.roles ?? [];
  const isAdmin = profile?.role === "admin";
  const allRoles = isAdmin ? ["admin"] : roles;

  const fetchState = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from("onboarding_state").select("*").eq("user_id", user.id);
    const state: Record<string, { step: number; dismissed: boolean }> = {};
    (data ?? []).forEach((row: { role: string; step_completed: number; dismissed: boolean }) => {
      state[row.role] = { step: row.step_completed, dismissed: row.dismissed };
    });
    setOnboardingState(state);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchState(); }, [fetchState]);

  const advanceStep = async (role: string, step: number) => {
    if (!user) return;
    const nextStep = step + 1;
    const totalSteps = ROLE_STEPS[role]?.length ?? 5;
    const dismissed = nextStep >= totalSteps;
    await supabase.from("onboarding_state").upsert({
      user_id: user.id,
      role,
      step_completed: nextStep,
      dismissed,
      total_steps: totalSteps,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,role" });
    setOnboardingState((prev) => ({ ...prev, [role]: { step: nextStep, dismissed } }));
  };

  const dismiss = async (role: string) => {
    if (!user) return;
    await supabase.from("onboarding_state").upsert({
      user_id: user.id,
      role,
      step_completed: 5,
      dismissed: true,
      total_steps: 5,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,role" });
    setOnboardingState((prev) => ({ ...prev, [role]: { step: 5, dismissed: true } }));
  };

  if (loading) return null;

  const activeRoles = allRoles.filter((role) => {
    const state = onboardingState[role];
    return !state || !state.dismissed;
  });

  if (activeRoles.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      {activeRoles.map((role) => {
        const steps = ROLE_STEPS[role] ?? ROLE_STEPS.tester;
        const state = onboardingState[role] ?? { step: 0, dismissed: false };
        const currentStep = steps[state.step] ?? steps[steps.length - 1];
        const progress = ((state.step) / steps.length) * 100;

        return (
          <div key={role} className="rounded-xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="px-4 py-3 flex items-center justify-between" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${accent}15` }}>
                  <i className={`${currentStep.icon} text-xs`} style={{ color: accent }} />
                </div>
                <p className="text-xs font-bold" style={{ color: text }}>{role.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())} Onboarding</p>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${accent}15`, color: accent }}>Step {state.step + 1} of {steps.length}</span>
              </div>
              <button onClick={() => dismiss(role)} className="text-[10px] cursor-pointer" style={{ color: textFaint }}>Dismiss</button>
            </div>
            <div className="p-4 flex flex-col gap-3">
              <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: border }}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${progress}%`, background: accent }} />
              </div>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
                  <i className={`${currentStep.icon} text-lg`} style={{ color: accent }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: text }}>{currentStep.title}</p>
                  <p className="text-xs mt-0.5 leading-relaxed" style={{ color: textMuted }}>{currentStep.description}</p>
                  <div className="flex items-center gap-2 mt-2">
                    {currentStep.action && (
                      <button onClick={() => navigate(currentStep.action!)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
                        <i className="ri-arrow-right-line text-xs" />{currentStep.actionLabel}
                      </button>
                    )}
                    <button onClick={() => advanceStep(role, state.step)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}>
                      <i className="ri-check-line text-xs" />Mark Complete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}