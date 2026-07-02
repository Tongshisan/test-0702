import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { getActiveSystem } from "@/lib/systemData";
import { searchQuestions } from "@/lib/smartSearch";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { isAnyMod } from "@/lib/supabase";
import { computeReputation } from "@/pages/community/components/ReputationBadge";
import type { CommunityQuestion, SortMode, TabMode } from "@/pages/community/types";
import QuestionListPanel from "@/pages/community/components/QuestionListPanel";
import AskQuestionModal from "@/pages/community/components/AskQuestionModal";
import QuestionDetailModal from "@/pages/community/components/QuestionDetailModal";
import CommunityRulesModal from "@/pages/community/components/CommunityRulesModal";
import GuestPrompt from "@/components/feature/GuestPrompt";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import { SkeletonCard } from "@/components/base/SkeletonLoader";
import { safeParseJson } from "@/lib/safeStorage";
import BrandFilterDropdown from "@/pages/community-hub/components/BrandFilterDropdown";

// ── Seed questions for when DB is empty ─────────────────────────────────────
const SEED_QUESTIONS: CommunityQuestion[] = [
  { id: "help-1", user_id: null, display_name: "DIY Off-Grid Team", title: "How do I create my first system build?", body: "I just signed up — where do I start? What is a 'system' and how do I set one up on this platform?", tags: ["Platform Help", "Getting Started", "My Systems"], system_type: null, voltage: null, upvotes: 42, answer_count: 1, best_answer_id: "help-ans-1", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 1).toISOString() },
  { id: "help-2", user_id: null, display_name: "DIY Off-Grid Team", title: "How do I add my loads (appliances) to my system?", body: "I have created a system but I am not sure how to add my fridge, lights, and other appliances. What is the Loads page and how does it work?", tags: ["Platform Help", "Loads", "Getting Started"], system_type: null, voltage: null, upvotes: 38, answer_count: 1, best_answer_id: "help-ans-2", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 3).toISOString() },
  { id: "help-3", user_id: null, display_name: "DIY Off-Grid Team", title: "What does the Component Wizard do and how do I use it?", body: "I keep seeing 'Component Wizard' mentioned. What does it actually do? Is it the same as the setup guide?", tags: ["Platform Help", "Component Wizard", "Getting Started"], system_type: null, voltage: null, upvotes: 35, answer_count: 1, best_answer_id: "help-ans-3", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 5).toISOString() },
  { id: "help-4", user_id: null, display_name: "DIY Off-Grid Team", title: "How do I share my rig in the community?", body: "I have completed my setup and want to show it to other members. Where do I go to share my rig and what information is shared?", tags: ["Platform Help", "Community", "Rigs"], system_type: null, voltage: null, upvotes: 29, answer_count: 1, best_answer_id: "help-ans-4", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 7).toISOString() },
  { id: "help-5", user_id: null, display_name: "DIY Off-Grid Team", title: "What is the health score and how is it calculated?", body: "My system shows a health score but I am not sure what it means. Is it based on my components, my usage, or something else?", tags: ["Platform Help", "Health Score", "Getting Started"], system_type: null, voltage: null, upvotes: 33, answer_count: 1, best_answer_id: "help-ans-5", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 2).toISOString() },
  { id: "help-6", user_id: null, display_name: "DIY Off-Grid Team", title: "How do I calculate the right cable size for my system?", body: "I am worried about voltage drop and safety. Does the platform have a tool to help me choose the right cable size for each run?", tags: ["Platform Help", "Cable", "Safety"], system_type: null, voltage: null, upvotes: 41, answer_count: 1, best_answer_id: "help-ans-6", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 4).toISOString() },
  { id: "help-7", user_id: null, display_name: "DIY Off-Grid Team", title: "Can I plan a trip and see how my system will perform?", body: "I want to take my van on a road trip. Is there a way to estimate how my system will handle different locations and seasons?", tags: ["Platform Help", "Trip Planner", "Getting Started"], system_type: null, voltage: null, upvotes: 27, answer_count: 1, best_answer_id: "help-ans-7", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 6).toISOString() },
  { id: "help-8", user_id: null, display_name: "DIY Off-Grid Team", title: "What do I need to know about battery chemistry for my setup?", body: "I see AGM, LiFePO4, and other battery types mentioned. How do I choose the right one for my build and budget?", tags: ["Platform Help", "Battery", "Getting Started"], system_type: null, voltage: null, upvotes: 36, answer_count: 1, best_answer_id: "help-ans-8", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 8).toISOString() },
];

function isInDemoMode(): boolean {
  try {
    if (sessionStorage.getItem("offgrid_demo_mode") === "true") return true;
    const systems = safeParseJson(localStorage.getItem("offgrid_systems_v2"), [] as { name?: string }[]);
    return systems.some((s) => s.name?.includes("(Sample)") || s.name?.includes("(Demo)"));
  } catch { return false; }
}

export default function CommunityQATab({
  selectedBrands = [] as string[],
  onBrandsChange = (() => {}) as (brands: string[]) => void,
}: {
  selectedBrands?: string[];
  onBrandsChange?: (brands: string[]) => void;
}) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const access = useFeatureAccess();
  const isAdmin = profile?.role === "admin";
  const isMod = isAnyMod(profile);

  const [questions, setQuestions] = useState<CommunityQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [pendingAsk, setPendingAsk] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<CommunityQuestion | null>(null);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"all" | "open" | "solved">("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [activeTab, setActiveTab] = useState<TabMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [myQuestionsOnly, setMyQuestionsOnly] = useState(false);
  const [myAnswersOnly, setMyAnswersOnly] = useState(false);
  const [watchingOnly, setWatchingOnly] = useState(false);
  const [myAnsweredQuestionIds, setMyAnsweredQuestionIds] = useState<Set<string>>(new Set());
  const [watchingQuestionIds, setWatchingQuestionIds] = useState<Set<string>>(new Set());
  const [myRepScore, setMyRepScore] = useState<number | null>(null);
  const [rulesAccepted, setRulesAccepted] = useState<boolean | null>(() => {
    // Cache in localStorage to avoid re-querying on every mount
    try { const v = localStorage.getItem("offgrid_community_rules_v2"); return v === "true" ? true : null; }
    catch { return null; }
  });
  const [isDemoUser, setIsDemoUser] = useState(false);
  const [showAskGate, setShowAskGate] = useState(false);
  const [myQuestionCountThisMonth, setMyQuestionCountThisMonth] = useState(0);
  const [postSuccessMsg, setPostSuccessMsg] = useState<string | null>(null);

  useEffect(() => { setIsDemoUser(isInDemoMode()); }, []);

  useEffect(() => {
    if (!user || rulesAccepted === true) return;
    supabase.from("profiles").select("community_rules_accepted").eq("id", user.id).maybeSingle().then(({ data }) => {
      const accepted = (data as { community_rules_accepted?: boolean } | null)?.community_rules_accepted ?? false;
      setRulesAccepted(accepted);
      if (accepted) try { localStorage.setItem("offgrid_community_rules_v2", "true"); } catch { /* ignore */ }
    });
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Defer all user-specific queries until AFTER the main question list loads
  // This prevents 7 simultaneous queries competing on mount and slowing the list
  useEffect(() => {
    if (!user || loading) return;
    // Monthly question count (only needed for Scout tier limit)
    if (access.maxQuestionsPerMonth !== null) {
      const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0, 0, 0, 0);
      supabase.from("community_questions").select("id", { count: "exact" }).eq("user_id", user.id).gte("created_at", startOfMonth.toISOString())
        .then(({ count }) => setMyQuestionCountThisMonth(count ?? 0));
    }
    // Answered/watching/rep — batch into one Promise.all, deferred
    Promise.all([
      supabase.from("community_answers").select("question_id").eq("user_id", user.id),
      supabase.from("community_subscriptions").select("question_id").eq("user_id", user.id),
      supabase.from("community_questions").select("id").eq("user_id", user.id).eq("status", "approved"),
      supabase.from("community_answers").select("id, upvotes").eq("user_id", user.id),
      supabase.from("community_answers").select("id").eq("user_id", user.id).eq("is_best_answer", true),
    ]).then(([answersRes, subsRes, myQsRes, myAnsRes, myBestRes]) => {
      setMyAnsweredQuestionIds(new Set((answersRes.data ?? []).map((a: { question_id: string }) => a.question_id)));
      setWatchingQuestionIds(new Set((subsRes.data ?? []).map((s: { question_id: string }) => s.question_id)));
      const myAnswers = (myAnsRes.data ?? []) as { id: string; upvotes: number }[];
      const rep = computeReputation({
        questionCount: (myQsRes.data ?? []).length,
        answerCount: myAnswers.length,
        upvotesReceived: myAnswers.reduce((sum, a) => sum + (a.upvotes ?? 0), 0),
        bestAnswerCount: (myBestRes.data ?? []).length,
        isSuspended: false,
        warningCount: 0,
      });
      setMyRepScore(rep.score);
    });
  }, [user, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      let query = supabase.from("community_questions").select("*").eq("status", "approved").order("created_at", { ascending: false });
      if (filterStatus === "solved") query = query.eq("is_solved", true);
      if (filterStatus === "open") query = query.eq("is_solved", false);
      if (filterTag) query = query.contains("tags", [filterTag]);
      const { data: approved, error } = await query.limit(100);
      if (error) throw error;
      let allQuestions = (approved as CommunityQuestion[]) ?? [];
      if (user) {
        const { data: pending } = await supabase.from("community_questions").select("*").eq("user_id", user.id).eq("status", "pending").order("created_at", { ascending: false });
        if (pending && pending.length > 0) allQuestions = [...(pending as CommunityQuestion[]), ...allQuestions];
      }
      setQuestions(allQuestions);
    } catch {
      setFetchError("Couldn't load questions — check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [filterTag, filterStatus, user]);

  useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

  const applySort = (qs: CommunityQuestion[]): CommunityQuestion[] => {
    const now = Date.now();
    switch (sortMode) {
      case "most_votes": return [...qs].sort((a, b) => b.upvotes - a.upvotes);
      case "most_answers": return [...qs].sort((a, b) => b.answer_count - a.answer_count);
      case "unanswered": return qs.filter((q) => q.answer_count === 0);
      case "trending": return [...qs].sort((a, b) => {
        const scoreA = a.upvotes * 2 + a.answer_count * 3 - (now - new Date(a.created_at).getTime()) / 3600000;
        const scoreB = b.upvotes * 2 + b.answer_count * 3 - (now - new Date(b.created_at).getTime()) / 3600000;
        return scoreB - scoreA;
      });
      default: return qs;
    }
  };

  const myQuestions = user ? questions.filter((q) => q.user_id === user.id) : [];
  const myAnsweredQuestions = user ? questions.filter((q) => myAnsweredQuestionIds.has(q.id)) : [];
  const watchingQuestions = user ? questions.filter((q) => watchingQuestionIds.has(q.id)) : [];

  const baseList = myQuestionsOnly && user ? myQuestions : myAnswersOnly && user ? myAnsweredQuestions : watchingOnly && user ? watchingQuestions : activeTab === "featured" ? questions.filter((q) => q.is_featured) : questions;

  const filtered = searchQuery.trim() ? searchQuestions(searchQuery, baseList, 1.0).map((r) => r.item) : applySort(baseList);

  const displayQuestions = questions.length > 0 ? filtered : searchQuery.trim() ? searchQuestions(searchQuery, SEED_QUESTIONS, 1.0).map((r) => r.item) : applySort(activeTab === "featured" ? SEED_QUESTIONS.filter((q) => q.is_featured) : SEED_QUESTIONS);

  const handleAskQuestion = () => {
    if (!user) {
      setShowAskGate(true);
      return;
    }
    if (isDemoUser) return;
    if (access.maxQuestionsPerMonth !== null && myQuestionCountThisMonth >= access.maxQuestionsPerMonth) {
      setShowAskGate(true);
      return;
    }
    if (rulesAccepted === false) { setPendingAsk(true); setRulesOpen(true); }
    else { setAskOpen(true); }
  };

  const handleRulesAccepted = () => {
    setRulesAccepted(true);
    setRulesOpen(false);
    if (pendingAsk) { setPendingAsk(false); setAskOpen(true); }
  };

  const activeSystem = getActiveSystem();

  return (
    <div className="flex flex-col gap-4">
      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Questions", value: (questions.filter(q => q.status === "approved").length || SEED_QUESTIONS.length).toString(), icon: "ri-question-line", color: "var(--color-success)" },
          { label: "Solved", value: (questions.filter(q => q.is_solved).length || SEED_QUESTIONS.filter(q => q.is_solved).length).toString(), icon: "ri-checkbox-circle-line", color: "var(--color-success)" },
          { label: "Members", value: "—", icon: "ri-group-line", color: "var(--color-warning)" },
          ...(user && myRepScore !== null ? [{ label: "My Rep", value: String(myRepScore), icon: "ri-star-line", color: "var(--color-warning)" }] : []),
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl p-3 flex items-center gap-3" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${stat.color} 12%, transparent)` }}>
              <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
            </div>
            <div>
              <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
              <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Ask button + search */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm focus:outline-none"
            style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
          />
        </div>
        <button
          onClick={handleAskQuestion}
          disabled={isDemoUser}
          className={`flex items-center gap-2 font-bold px-4 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${isDemoUser ? "cursor-not-allowed" : "cursor-pointer"}`}
          style={isDemoUser ? { background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" } : { background: "var(--color-learn)", color: "var(--color-card)" }}
        >
          <i className="ri-question-answer-line" />Ask a Question
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {(["all", "open", "solved"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilterStatus(f)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={filterStatus === f
              ? { background: "var(--color-learn-10)", color: "var(--color-learn)", border: "1px solid var(--color-learn-20)" }
              : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }
            }
          >
            {f === "all" ? "All" : f === "open" ? "Open" : "Solved"}
          </button>
        ))}
        {user && (
          <>
            <button onClick={() => setMyQuestionsOnly((v) => !v)} className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap" style={myQuestionsOnly ? { background: "var(--color-learn-10)", color: "var(--color-learn)", border: "1px solid var(--color-learn-20)" } : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>
              My Questions
            </button>
            <button onClick={() => setMyAnswersOnly((v) => !v)} className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap" style={myAnswersOnly ? { background: "var(--color-learn-10)", color: "var(--color-learn)", border: "1px solid var(--color-learn-20)" } : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>
              My Answers
            </button>
          </>
        )}
        <BrandFilterDropdown
          selectedBrands={selectedBrands}
          onBrandsChange={onBrandsChange}
          label="Brand"
        />
      </div>

      {/* Question list */}
      {loading ? (
        <div className="flex flex-col gap-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <QuestionListPanel
          questions={questions}
          displayQuestions={displayQuestions}
          filterTag={filterTag}
          filterStatus={filterStatus}
          sortMode={sortMode}
          activeTab={activeTab}
          myQuestionsOnly={myQuestionsOnly}
          myAnswersOnly={myAnswersOnly}
          watchingOnly={watchingOnly}
          brandFilterActive={selectedBrands.length > 0}
          brandInterests={selectedBrands.map((b) => ({ brand: b }))}
          isAdmin={isAdmin}
          isMod={isMod}
          loading={loading}
          fetchError={fetchError}
          isDemoUser={isDemoUser}
          onSelectQuestion={setSelectedQuestion}
          onRefetch={fetchQuestions}
          onAskQuestion={handleAskQuestion}
          onSetFilterTag={setFilterTag}
          onSetSortMode={(m) => setSortMode(m as SortMode)}
          onSetBrandFilterActive={() => {}}
          onSetMyAnswersOnly={setMyAnswersOnly}
          onSetWatchingOnly={setWatchingOnly}
          onSetActiveTab={setActiveTab}
        />
      )}

      {/* Post success toast */}
      {postSuccessMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[300] flex items-center gap-3 px-5 py-3.5 rounded-2xl max-w-md w-full mx-4" style={{ background: "var(--color-card)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <i className="ri-checkbox-circle-fill" style={{ color: "var(--color-success)" }} />
          <p className="text-sm" style={{ color: "var(--color-ink)" }}>{postSuccessMsg}</p>
        </div>
      )}

      {/* Modals */}
      <CommunityRulesModal open={rulesOpen} onAccepted={handleRulesAccepted} onClose={() => { setRulesOpen(false); setPendingAsk(false); }} />

      <AskQuestionModal
        open={askOpen}
        onClose={() => setAskOpen(false)}
        onSubmitted={fetchQuestions}
        onPosted={(status, title) => {
          if (status === "pending") setPostSuccessMsg(`Question posted! It's under review and will go live once approved.`);
          else setPostSuccessMsg(`"${title}" is live — scroll down to see it.`);
          setTimeout(() => setPostSuccessMsg(null), 8000);
        }}
        activeSystem={activeSystem}
        existingQuestions={questions.filter(q => q.status === "approved")}
        onViewQuestion={(q) => { setAskOpen(false); setSelectedQuestion(q); }}
      />

      {selectedQuestion && (
        <QuestionDetailModal
          question={selectedQuestion}
          onClose={() => setSelectedQuestion(null)}
          onUpdated={fetchQuestions}
          isAdmin={isAdmin}
          isMod={isMod}
          allQuestions={questions.length > 0 ? questions : SEED_QUESTIONS}
        />
      )}

      {showAskGate && !user && (
        <GuestPrompt
          action="ask questions in the community"
          benefit="Get answers from real DIY members who've actually done it. Your question history and reputation start from day one."
          context="modal"
          icon="ri-question-answer-line"
          color="var(--color-build)"
          onDismiss={() => setShowAskGate(false)}
        />
      )}
      {showAskGate && user && (
        <UpgradePrompt
          target="builder"
          feature="Monthly question limit reached"
          description={`Scout accounts can ask ${access.maxQuestionsPerMonth} question${access.maxQuestionsPerMonth !== 1 ? "s" : ""} per month. Upgrade to Builder or Vanlifer for unlimited questions.`}
          variant="modal"
          onDismiss={() => setShowAskGate(false)}
        />
      )}
    </div>
  );
}