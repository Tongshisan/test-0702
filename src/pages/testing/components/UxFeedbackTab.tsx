import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";

interface TaskFlow {
  id: string;
  title: string;
  description: string;
  route: string;
  steps: string[];
  uxQuestions: { id: string; question: string; type: "rating" | "yesno" | "text" }[];
  category: "core" | "community" | "support" | "onboarding";
  priority: "critical" | "high" | "medium";
}

const TASK_FLOWS: TaskFlow[] = [
  {
    id: "tf-system-create",
    title: "Create a System & Run the Wizard",
    description: "The core onboarding flow. Can a new user create a system, add loads, and get component recommendations without help?",
    route: "/my-systems",
    category: "core",
    priority: "critical",
    steps: [
      "Go to My Systems and create a new system (van, 24V, LiFePO4)",
      "Add at least 3 loads on the Loads page",
      "Run the Component Wizard all the way to Results",
      "Save the build",
    ],
    uxQuestions: [
      { id: "q1", question: "Did you know what to do on each page without reading instructions?", type: "yesno" },
      { id: "q2", question: "How easy was it to navigate between My Systems → Loads → Wizard? (1 = very hard, 5 = effortless)", type: "rating" },
      { id: "q3", question: "Was there any step where you got confused or didn't know what to do next?", type: "text" },
      { id: "q4", question: "Did the dropdown boxes and selectors feel easy to use? Were options easy to find?", type: "yesno" },
      { id: "q5", question: "What's the one thing you'd change about this flow?", type: "text" },
    ],
  },
  {
    id: "tf-get-help",
    title: "Use Get Help on a System",
    description: "The support triage flow. Does it feel smart and relevant, or generic?",
    route: "/my-systems",
    category: "support",
    priority: "critical",
    steps: [
      "Open any system in My Systems",
      "Click 'Get Help' on the system card",
      "Select a category (e.g. Charging Not Working)",
      "Describe a fake issue and click 'Find Solutions'",
      "Review the triage results",
    ],
    uxQuestions: [
      { id: "q1", question: "Did the triage results feel relevant to your system, or generic?", type: "yesno" },
      { id: "q2", question: "How useful were the 'Similar builds fixed this by...' cards? (1 = not useful, 5 = very useful)", type: "rating" },
      { id: "q3", question: "Was the issue category selection easy? Were the categories clear?", type: "yesno" },
      { id: "q4", question: "Did you notice the 'Find a verified installer' link? Was it prominent enough?", type: "yesno" },
      { id: "q5", question: "What would make this support flow feel smarter or more helpful?", type: "text" },
    ],
  },
  {
    id: "tf-community-feed",
    title: "Post to the Community Feed",
    description: "The new community conversation layer. Is it clear what to post and how?",
    route: "/community-hub",
    category: "community",
    priority: "high",
    steps: [
      "Go to the Community Feed",
      "Read 3 existing posts",
      "Click 'Share Something' and create a Debate Card post",
      "React to someone else's post",
      "Try the post type filters in the sidebar",
    ],
    uxQuestions: [
      { id: "q1", question: "Was it immediately clear what the Community Feed is for (vs the Q&A page)?", type: "yesno" },
      { id: "q2", question: "How easy was it to create a post? (1 = very hard, 5 = effortless)", type: "rating" },
      { id: "q3", question: "Did the post type options (Debate, Lesson, Snapshot, Weather) make sense?", type: "yesno" },
      { id: "q4", question: "Were the reaction buttons (Agree/Disagree/Helpful etc.) easy to find and use?", type: "yesno" },
      { id: "q5", question: "What's missing from the Community Feed that you'd expect to see?", type: "text" },
    ],
  },
  {
    id: "tf-installer-finder",
    title: "Find an Installer",
    description: "The installer directory. Can users find relevant installers and understand how the directory works?",
    route: "/installer-finder",
    category: "community",
    priority: "high",
    steps: [
      "Go to the Installer Finder",
      "Filter by your state",
      "Filter by a specialty (e.g. Van / Caravan)",
      "Open an installer card and review the details",
      "Try the 'Recommend an Installer' form",
    ],
    uxQuestions: [
      { id: "q1", question: "Was it clear this is a community-verified directory (not paid listings)?", type: "yesno" },
      { id: "q2", question: "How easy were the state and specialty filters to use? (1 = very hard, 5 = effortless)", type: "rating" },
      { id: "q3", question: "Did the installer cards give you enough information to make a decision?", type: "yesno" },
      { id: "q4", question: "Was the 'Recommend an Installer' form easy to complete?", type: "yesno" },
      { id: "q5", question: "What information is missing from the installer cards?", type: "text" },
    ],
  },
  {
    id: "tf-troubleshooting",
    title: "Diagnose an Issue via Troubleshooting",
    description: "The troubleshooting page. Does it feel relevant to the user's system, or like a generic list?",
    route: "/troubleshooting",
    category: "support",
    priority: "high",
    steps: [
      "Go to the Troubleshooting page with an active system set",
      "Notice whether the page filters to your system type",
      "Search for 'battery not charging'",
      "Open an issue card and read the causes",
      "Check if the 'Ask Community' shortcut at the bottom of each section is visible",
    ],
    uxQuestions: [
      { id: "q1", question: "Did the page feel relevant to your specific system, or like a generic list?", type: "yesno" },
      { id: "q2", question: "How easy was it to find the issue you were looking for? (1 = very hard, 5 = effortless)", type: "rating" },
      { id: "q3", question: "Were the causes listed in a logical order? Did the most likely cause come first?", type: "yesno" },
      { id: "q4", question: "Was the 'Ask Community' shortcut at the bottom of each section visible and useful?", type: "yesno" },
      { id: "q5", question: "What would make this page more useful for diagnosing your specific issue?", type: "text" },
    ],
  },
  {
    id: "tf-build-journal",
    title: "Log a Journal Entry & Share to Feed",
    description: "The Build Journal share flow. Is the share button discoverable? Does the post appear on the feed?",
    route: "/build-journal",
    category: "core",
    priority: "medium",
    steps: [
      "Go to the Build Journal",
      "Add a new journal entry (any type)",
      "Find the share button on the entry card",
      "Share it to the Community Feed",
      "Go to the Community Feed and verify it appears",
    ],
    uxQuestions: [
      { id: "q1", question: "Was the share button on the journal entry easy to find?", type: "yesno" },
      { id: "q2", question: "Was it clear what 'sharing to the Community Feed' means?", type: "yesno" },
      { id: "q3", question: "How smooth was the share flow? (1 = very clunky, 5 = seamless)", type: "rating" },
      { id: "q4", question: "Did the post appear correctly on the Community Feed?", type: "yesno" },
      { id: "q5", question: "What would make the journal → community share flow better?", type: "text" },
    ],
  },
  {
    id: "tf-upgrade-reveal",
    title: "Complete an Upgrade Stage & Share Reveal",
    description: "The Upgrade Reveal flow. Is the 'Mark Stage Complete' button discoverable? Does the share prompt feel natural?",
    route: "/upgrade-planner",
    category: "core",
    priority: "medium",
    steps: [
      "Go to the Upgrade Planner with an active system",
      "Expand Stage 1",
      "Find and click 'Mark Stage Complete'",
      "Review the 'Share your upgrade?' prompt",
      "Share the Upgrade Reveal to the Community Feed",
    ],
    uxQuestions: [
      { id: "q1", question: "Was the 'Mark Stage Complete' button easy to find?", type: "yesno" },
      { id: "q2", question: "Did the Upgrade Reveal share prompt feel natural and well-timed?", type: "yesno" },
      { id: "q3", question: "How clear was the before/after data in the reveal post? (1 = confusing, 5 = very clear)", type: "rating" },
      { id: "q4", question: "Would you actually share an upgrade reveal with the community?", type: "yesno" },
      { id: "q5", question: "What would make the upgrade reveal more compelling to share?", type: "text" },
    ],
  },
];

const CATEGORY_META: Record<string, { label: string; color: string; icon: string }> = {
  core:       { label: "Core Tools",   color: "var(--color-learn)", icon: "ri-tools-line" },
  community:  { label: "Community",    color: "#e8a020", icon: "ri-group-line" },
  support:    { label: "Support",      color: "#f97316", icon: "ri-customer-service-2-line" },
  onboarding: { label: "Onboarding",  color: "#38bdf8", icon: "ri-user-add-line" },
};

const PRIORITY_META: Record<string, { label: string; color: string }> = {
  critical: { label: "Critical",  color: "#ef4444" },
  high:     { label: "High",      color: "#f97316" },
  medium:   { label: "Medium",    color: "#e8a020" },
};

interface FeedbackState {
  [questionId: string]: string | number;
}

interface SubmittedFlow {
  flowId: string;
  submittedAt: string;
}

export default function UxFeedbackTab() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const palette = usePalette();
  const accent = palette.learn;

  const [activeFlow, setActiveFlow] = useState<TaskFlow | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedFlow[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [overallNotes, setOverallNotes] = useState("");

  const submittedIds = new Set(submitted.map((s) => s.flowId));

  const filteredFlows = filterCategory === "all"
    ? TASK_FLOWS
    : TASK_FLOWS.filter((f) => f.category === filterCategory);

  const handleSetRating = (qId: string, val: number) => {
    setFeedback((prev) => ({ ...prev, [qId]: val }));
  };

  const handleSetYesNo = (qId: string, val: string) => {
    setFeedback((prev) => ({ ...prev, [qId]: val }));
  };

  const handleSetText = (qId: string, val: string) => {
    setFeedback((prev) => ({ ...prev, [qId]: val }));
  };

  const handleSubmitFeedback = async () => {
    if (!activeFlow || !user) return;
    setSubmitting(true);
    try {
      const feedbackBody = activeFlow.uxQuestions.map((q) => ({
        question: q.question,
        answer: feedback[q.id] ?? "",
      }));

      await supabase.from("feedback").insert({
        user_id: user.id,
        display_name: profile?.display_name ?? "Tester",
        page: `ux-test:${activeFlow.id}`,
        type: "ux_task_feedback",
        body: JSON.stringify({
          flow: activeFlow.title,
          route: activeFlow.route,
          answers: feedbackBody,
          overallNotes: overallNotes.trim(),
          submittedAt: new Date().toISOString(),
        }),
        rating: null,
      });

      setSubmitted((prev) => [...prev, { flowId: activeFlow.id, submittedAt: new Date().toISOString() }]);
      setActiveFlow(null);
      setFeedback({});
      setOverallNotes("");
    } finally {
      setSubmitting(false);
    }
  };

  const completedCount = submittedIds.size;
  const totalCount = TASK_FLOWS.length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: "var(--color-ink)" }}>UX / UI Feedback Tasks</h2>
          <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>
            Complete each task flow and answer the UX questions. Your feedback goes directly to the product team.
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl" style={{ background: `${accent}10`, border: `1px solid ${accent}25` }}>
          <i className="ri-checkbox-circle-line text-sm" style={{ color: accent }} />
          <span className="text-sm font-bold" style={{ color: accent }}>{completedCount} / {totalCount} completed</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "#e0dbd0" }}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(completedCount / totalCount) * 100}%`, background: accent }} />
      </div>

      {/* How it works */}
      <div className="p-4 rounded-xl flex items-start gap-3" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
        <i className="ri-information-line text-sm mt-0.5 flex-shrink-0" style={{ color: accent }} />
        <div>
          <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>How UX testing works</p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Each task is a real user flow. Complete the steps as if you were a new user — don&apos;t skip anything. Then answer the UX questions honestly. We&apos;re looking for friction, confusion, and missing affordances — not bugs (those go in the Test Queue).
          </p>
        </div>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap">
        {[{ id: "all", label: "All Tasks", icon: "ri-layout-grid-line" }, ...Object.entries(CATEGORY_META).map(([id, m]) => ({ id, label: m.label, icon: m.icon }))].map((cat) => (
          <button
            key={cat.id}
            onClick={() => setFilterCategory(cat.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={filterCategory === cat.id
              ? { background: `${accent}15`, color: accent, border: `1px solid ${accent}30` }
              : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }
            }
          >
            <i className={`${cat.icon} text-xs`} />{cat.label}
          </button>
        ))}
      </div>

      {/* Task flow cards */}
      <div className="flex flex-col gap-3">
        {filteredFlows.map((flow) => {
          const catMeta = CATEGORY_META[flow.category];
          const priMeta = PRIORITY_META[flow.priority];
          const isDone = submittedIds.has(flow.id);

          return (
            <div
              key={flow.id}
              className="rounded-2xl overflow-hidden transition-all"
              style={{ background: "#fff", border: `1px solid ${isDone ? "#bbf7d0" : "#e0dbd0"}` }}
            >
              <div className="p-5">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: isDone ? "rgba(34,197,94,0.1)" : `${catMeta.color}12`, border: `1px solid ${isDone ? "#bbf7d0" : catMeta.color + "25"}` }}>
                    <i className={`${isDone ? "ri-checkbox-circle-fill" : catMeta.icon} text-base`} style={{ color: isDone ? "#16a34a" : catMeta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: `${priMeta.color}12`, color: priMeta.color, border: `1px solid ${priMeta.color}25` }}>{priMeta.label}</span>
                          <span className="text-[10px] font-semibold" style={{ color: catMeta.color }}>{catMeta.label}</span>
                          {isDone && <span className="text-[10px] font-bold text-[var(--color-success)] flex items-center gap-1"><i className="ri-check-line text-[10px]" />Submitted</span>}
                        </div>
                        <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{flow.title}</h3>
                        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{flow.description}</p>
                      </div>
                    </div>

                    {/* Steps preview */}
                    <div className="mt-3 flex flex-col gap-1">
                      {flow.steps.map((step, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <span className="text-[10px] font-black w-4 flex-shrink-0 mt-0.5" style={{ color: catMeta.color }}>{i + 1}.</span>
                          <p className="text-[11px] leading-snug" style={{ color: "var(--color-ink-muted)" }}>{step}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 mt-4 flex-wrap">
                      <button
                        onClick={() => navigate(flow.route)}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                        style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#faf8f4" }}
                      >
                        <i className="ri-external-link-line text-xs" />Open Page
                      </button>
                      <button
                        onClick={() => { setActiveFlow(flow); setFeedback({}); setOverallNotes(""); }}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                        style={{ background: isDone ? "#9aab9d" : catMeta.color }}
                      >
                        <i className={`${isDone ? "ri-refresh-line" : "ri-feedback-line"} text-xs`} />
                        {isDone ? "Re-submit Feedback" : "Submit UX Feedback"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Feedback modal */}
      {activeFlow && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.5)" }}>
          <div className="w-full max-w-lg rounded-2xl overflow-hidden flex flex-col" style={{ background: "#fff", maxHeight: "90vh" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid #e0dbd0" }}>
              <div>
                <h2 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>UX Feedback — {activeFlow.title}</h2>
                <p className="text-[11px] mt-0.5" style={{ color: "#9aab9d" }}>Answer honestly — there are no wrong answers.</p>
              </div>
              <button onClick={() => setActiveFlow(null)} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#9aab9d" }}>
                <i className="ri-close-line" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-5">
              {activeFlow.uxQuestions.map((q, i) => (
                <div key={q.id}>
                  <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink)" }}>
                    <span className="mr-1.5" style={{ color: "#9aab9d" }}>{i + 1}.</span>{q.question}
                  </p>

                  {q.type === "rating" && (
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((val) => (
                        <button
                          key={val}
                          onClick={() => handleSetRating(q.id, val)}
                          className="w-10 h-10 flex items-center justify-center rounded-xl text-sm font-bold transition-all cursor-pointer"
                          style={feedback[q.id] === val
                            ? { background: accent, color: "#fff", border: `1px solid ${accent}` }
                            : { background: "#faf8f4", color: "#6b7c6e", border: "1px solid #e0dbd0" }
                          }
                        >
                          {val}
                        </button>
                      ))}
                      <span className="text-[10px] ml-2" style={{ color: "#9aab9d" }}>1 = very hard · 5 = effortless</span>
                    </div>
                  )}

                  {q.type === "yesno" && (
                    <div className="flex items-center gap-2">
                      {["Yes", "No", "Partially"].map((val) => (
                        <button
                          key={val}
                          onClick={() => handleSetYesNo(q.id, val)}
                          className="px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                          style={feedback[q.id] === val
                            ? { background: val === "Yes" ? "rgba(34,197,94,0.15)" : val === "No" ? "rgba(239,68,68,0.12)" : `${accent}12`, color: val === "Yes" ? "#16a34a" : val === "No" ? "#dc2626" : accent, border: `1px solid ${val === "Yes" ? "#bbf7d0" : val === "No" ? "#fecaca" : accent + "30"}` }
                            : { background: "#faf8f4", color: "#6b7c6e", border: "1px solid #e0dbd0" }
                          }
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  )}

                  {q.type === "text" && (
                    <textarea
                      value={(feedback[q.id] as string) ?? ""}
                      onChange={(e) => { if (e.target.value.length <= 500) handleSetText(q.id, e.target.value); }}
                      placeholder="Your honest answer..."
                      rows={3}
                      maxLength={500}
                      className="w-full rounded-xl px-4 py-3 text-xs focus:outline-none resize-none"
                      style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }}
                    />
                  )}
                </div>
              ))}

              {/* Overall notes */}
              <div>
                <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink)" }}>Any other UX observations for this flow?</p>
                <textarea
                  value={overallNotes}
                  onChange={(e) => { if (e.target.value.length <= 500) setOverallNotes(e.target.value); }}
                  placeholder="Anything else you noticed — layout issues, confusing labels, missing affordances, spacing problems..."
                  rows={3}
                  maxLength={500}
                  className="w-full rounded-xl px-4 py-3 text-xs focus:outline-none resize-none"
                  style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }}
                />
                <p className="text-[10px] text-right mt-1" style={{ color: "#9aab9d" }}>{overallNotes.length}/500</p>
              </div>
            </div>

            <div className="px-5 py-4 flex items-center gap-3" style={{ borderTop: "1px solid #e0dbd0" }}>
              <button onClick={() => setActiveFlow(null)} className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer" style={{ border: "1px solid #e0dbd0", color: "#6b7c6e" }}>Cancel</button>
              <button
                onClick={handleSubmitFeedback}
                disabled={submitting}
                className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{ background: accent }}
              >
                {submitting ? "Submitting…" : "Submit Feedback"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
