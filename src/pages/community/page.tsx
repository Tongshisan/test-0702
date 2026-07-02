import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useUrlIntent } from "@/hooks/useUrlIntent";
import { useCommunityStats } from "@/hooks/useCommunityStats";
import { useAuth } from "@/contexts/AuthContext";
import { getActiveSystem, loadAllSystems } from "@/lib/systemData";
import PageShell from "@/components/feature/PageShell";
import PageContextBar from "@/components/feature/PageContextBar";
import AskQuestionModal from "@/pages/community/components/AskQuestionModal";
import QuestionCard from "@/pages/community/components/QuestionCard";
import QuestionDetailModal from "@/pages/community/components/QuestionDetailModal";
import NotificationBell from "@/pages/community/components/NotificationBell";
import TagCloud from "@/pages/community/components/TagCloud";
import CommunitySidebar from "@/pages/community/components/CommunitySidebar";
import CommunityRulesModal from "@/pages/community/components/CommunityRulesModal";
import BrandInterestPicker from "@/pages/community/components/BrandInterestPicker";
import type { BrandInterest } from "@/pages/community/components/BrandInterestPicker";
import ExperienceReportModal from "@/pages/community/components/ExperienceReportModal";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import { usePageHelp } from "@/contexts/PageHelpContext";
import { searchQuestions } from "@/lib/smartSearch";
import CommunityLeaderboard from "@/pages/community/components/CommunityLeaderboard";
import QuestionListPanel from "@/pages/community/components/QuestionListPanel";
import CommunityEngagementStrip from "@/pages/community/components/CommunityEngagementStrip";
import { computeReputation } from "@/pages/community/components/ReputationBadge";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { isAnyMod } from "@/lib/supabase";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import { safeParseJson } from "@/lib/safeStorage";
import GuestPrompt from "@/components/feature/GuestPrompt";

const COMMUNITY_HELP: PageHelpContent = {
  title: "Community Q&A",
  subtitle: "Ask questions, share knowledge, build together",
  icon: "ri-question-answer-line",
  color: "var(--color-build)",
  overview: "The Community Q&A is where real off-grid members help each other. Ask anything about sizing, wiring, troubleshooting, or product choices — and get answers from people who've actually done it. Reputation and badges show you who to trust.",
  steps: [
    { num: "01", icon: "ri-question-answer-line", title: "Ask a Question", desc: "Click 'Ask a Question' and describe your setup in detail — system voltage, battery type, what you've tried. Use a template to get started fast. Add up to 5 tags so the right people see it." },
    { num: "02", icon: "ri-chat-3-line", title: "Answer & Comment", desc: "Open any question and scroll to 'Add a Comment'. Be specific — explain the why, not just the what. You can reply directly to a specific comment using the Reply button." },
    { num: "03", icon: "ri-arrow-up-line", title: "Vote & Mark Best", desc: "Upvote questions and answers that are helpful. The question author can mark one answer as 'Best Answer' — this solves the thread and earns the answerer reputation." },
    { num: "04", icon: "ri-notification-3-line", title: "Subscribe for Updates", desc: "Click 'Subscribe' inside any thread to get notified when new answers are posted — even on questions you didn't ask. The bell icon shows all your alerts." },
    { num: "05", icon: "ri-user-3-line", title: "Click Any Username", desc: "Hover or click any author name to see their mini profile — reputation score, badges, stats, and what topics they know most about. Higher rep = more trusted answers." },
    { num: "06", icon: "ri-flag-line", title: "Flag Bad Content", desc: "Use the flag icon on any post to report spam, hate speech, or misinformation. Moderators review all flags. Repeated violations result in warnings then suspension." },
  ],
  tips: [
    { icon: "ri-information-line", text: "The more detail you give in your question, the better answers you'll get. Include your system voltage, battery type, and what you've already tried.", type: "info" },
    { icon: "ri-award-line", text: "Reputation is earned by posting, answering, receiving upvotes, and having answers marked as Best. Higher rep = more trusted by the community.", type: "success" },
    { icon: "ri-error-warning-line", text: "No personal contact info, external links, or hate speech. Posts from new members are reviewed before going live.", type: "warning" },
    { icon: "ri-sparkling-line", text: "Each question gets an AI Answer Suggestion based on the topic — you can agree, disagree, or use it as a starting point for your own answer.", type: "info" },
  ],
  relatedLinks: [
    { label: "Community Builds — browse real systems", to: "/community-rigs", icon: "ri-stack-line" },
    { label: "Component Wizard — size your system", to: "/component-wizard", icon: "ri-tools-line" },
    { label: "Site Guide — full platform overview", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

export interface CommunityQuestion {
  id: string;
  user_id: string | null;
  display_name: string | null;
  title: string;
  body: string;
  tags: string[];
  system_type: string | null;
  voltage: number | null;
  upvotes: number;
  answer_count: number;
  best_answer_id: string | null;
  is_solved: boolean;
  is_locked: boolean;
  is_featured?: boolean;
  featured_at?: string | null;
  status: string;
  flag_count?: number;
  moderation_note?: string;
  photo_urls?: string[];
  attached_system?: Record<string, unknown> | null;
  reactions?: Record<string, number>;
  created_at: string;
}

type SortMode = "newest" | "most_votes" | "most_answers" | "unanswered" | "trending";
type TabMode = "all" | "featured";

// ── Demo mode check ───────────────────────────────────────────────────────────
function isInDemoMode(): boolean {
  try {
    if (sessionStorage.getItem("offgrid_demo_mode") === "true") return true;
    const systems = safeParseJson(localStorage.getItem("offgrid_systems_v2"), [] as { name?: string }[]);
    return systems.some((s) =>
      s.name?.includes("(Sample)") || s.name?.includes("(Demo)")
    );
  } catch {
    return false;
  }
}

export default function CommunityPage() {
  const { user, profile, authReady } = useAuth();
  const navigate = useNavigate();
  const access = useFeatureAccess();
  const { registerHelp, clearHelp } = usePageHelp();
  useEffect(() => { registerHelp(COMMUNITY_HELP, "var(--color-build)"); return () => clearHelp(); }, [registerHelp, clearHelp]);

  // ── SEO ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    document.title = "Community Q&A — Off-Grid Solar Questions & Answers | DIY Off-Grid Advisor";
    const setMeta = (name: string, content: string, prop = false) => {
      const attr = prop ? "property" : "name";
      let el = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
      if (!el) { el = document.createElement("meta"); el.setAttribute(attr, name); document.head.appendChild(el); }
      el.setAttribute("content", content);
    };
    setMeta("description", "Ask off-grid solar questions and get answers from real DIY members. Community Q&A covering battery sizing, MPPT controllers, van builds, cabin solar, wiring, and troubleshooting.");
    setMeta("keywords", "off-grid solar community, DIY solar questions, van solar forum, battery sizing help, MPPT questions, off-grid troubleshooting, solar Q&A");
    setMeta("og:title", "Community Q&A — Off-Grid Solar Questions & Answers", true);
    setMeta("og:description", "Real questions from real off-grid builders. Get answers from people who&apos;ve actually done it — van builds, cabin solar, battery sizing, wiring, and more.", true);
    setMeta("og:type", "website", true);
    setMeta("og:url", "https://diyoffgridadvisor.com/community", true);
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", "Community Q&A — Off-Grid Solar Questions & Answers");
    setMeta("twitter:description", "Ask off-grid solar questions and get answers from real DIY members. Van builds, battery sizing, MPPT, wiring, and troubleshooting.");

    const existing = document.getElementById("ld-community");
    if (existing) existing.remove();
    const script = document.createElement("script");
    script.id = "ld-community";
    script.type = "application/ld+json";
    script.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "QAPage",
      "name": "Off-Grid Solar Community Q&A",
      "description": "Community Q&A for DIY off-grid solar builders. Ask questions and get answers from real builders.",
      "url": "https://diyoffgridadvisor.com/community",
      "publisher": { "@type": "Organization", "name": "DIY Off-Grid Advisor", "url": "https://diyoffgridadvisor.com" },
    });
    document.head.appendChild(script);

    return () => { document.getElementById("ld-community")?.remove(); };
  }, []);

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
  const [rulesAccepted, setRulesAccepted] = useState<boolean | null>(null);
  const [isDemoUser, setIsDemoUser] = useState(false);
  const [showAskGate, setShowAskGate] = useState(false);
  const [showReactGate, setShowReactGate] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [askPrefillTag, setAskPrefillTag] = useState<string | null>(null);
  const [askPrefillBody, setAskPrefillBody] = useState<string | null>(null);

  // ── URL intent refs — used by useUrlIntent to fire after auth is ready ──────
  const pendingModalIntent = useRef<string | null>(null);
  const pendingQuestionIntent = useRef<string | null>(null);
  const pendingPrefillTag = useRef<string | null>(null);
  const pendingPrefillBody = useRef<string | null>(null);

  // ── URL intent: capture params immediately on mount ───────────────────────
  useUrlIntent({
    modal: (value) => { pendingModalIntent.current = value; },
    question: (id) => { pendingQuestionIntent.current = id; },
    prefillTag: (tag) => { pendingPrefillTag.current = tag; },
    prefillBody: (body) => { pendingPrefillBody.current = body; },
  }, []);

  // ── Fire URL intents once auth + questions are ready ─────────────────────
  useEffect(() => {
    if (!authReady) return;

    // Handle ?modal=ask or ?modal=experience
    const modalIntent = pendingModalIntent.current;
    if (modalIntent) {
      pendingModalIntent.current = null;
      if (modalIntent === "ask") {
        // Small delay so the page renders first
        setTimeout(() => handleAskQuestion(), 300);
      } else if (modalIntent === "experience") {
        setTimeout(() => setExperienceReportOpen(true), 300);
      }
    }

    // Handle ?question=:id — fetch from DB then open modal
    const questionIntent = pendingQuestionIntent.current;
    if (questionIntent) {
      pendingQuestionIntent.current = null;
      // Check seed questions first
      const allSeeds: CommunityQuestion[] = [
        { id: "help-1", user_id: null, display_name: "DIY Off-Grid Team", title: "How do I create my first system build?", body: "I just signed up — where do I start? What is a 'system' and how do I set one up on this platform?", tags: ["Platform Help", "Getting Started", "My Systems"], system_type: null, voltage: null, upvotes: 42, answer_count: 1, best_answer_id: "help-ans-1", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 30).toISOString() },
        { id: "seed-1", user_id: null, display_name: "VanLifeMike", title: "200Ah LiFePO4 enough for a full-time van in winter?", body: "Running a 12V system in my Transit.", tags: ["Battery", "Lithium", "Van", "Sizing"], system_type: "van", voltage: 12, upvotes: 14, answer_count: 3, best_answer_id: "ans-1", is_solved: true, is_locked: false, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 2).toISOString() },
      ];
      const seedMatch = allSeeds.find((s) => s.id === questionIntent);
      if (seedMatch) {
        setTimeout(() => setSelectedQuestion(seedMatch), 300);
        return;
      }
      // Fetch from Supabase
      supabase
        .from("community_questions")
        .select("*")
        .eq("id", questionIntent)
        .eq("status", "approved")
        .maybeSingle()
        .then(({ data }) => {
          if (data) setTimeout(() => setSelectedQuestion(data as CommunityQuestion), 300);
        });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);
  const [myQuestionCountThisMonth, setMyQuestionCountThisMonth] = useState(0);
  const [postSuccessMsg, setPostSuccessMsg] = useState<string | null>(null);

  // Brand interest state
  const [brandInterests, setBrandInterests] = useState<BrandInterest[]>([]);
  const [brandPickerOpen, setBrandPickerOpen] = useState(false);
  const [inferredBrands, setInferredBrands] = useState<BrandInterest[]>([]);
  const [brandFilterActive, setBrandFilterActive] = useState(false);
  const [experienceReportOpen, setExperienceReportOpen] = useState(false);

  const activeSystem = getActiveSystem();
  const isAdmin = profile?.role === "admin";
  // Use isAnyMod() which correctly checks the roles[] array for mod_community/mod_tech
  const isMod = isAnyMod(profile);
  const communityStats = useCommunityStats();

  // Check if user has accepted rules
  useEffect(() => {
    if (!user || !authReady) return;
    supabase.from("profiles").select("community_rules_accepted").eq("id", user.id).maybeSingle().then(({ data }) => {
      setRulesAccepted((data as { community_rules_accepted?: boolean } | null)?.community_rules_accepted ?? false);
    });
  }, [user, authReady]);

  // Load brand interests + check if first visit
  useEffect(() => {
    if (!user || !authReady) return;

    supabase.from("profiles")
      .select("community_rules_accepted, brand_interests")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const d = data as { community_rules_accepted?: boolean; brand_interests?: BrandInterest[] } | null;
        setRulesAccepted(d?.community_rules_accepted ?? false);

        const saved = d?.brand_interests;
        // null/undefined = never set (first visit), [] = set but empty
        if (saved === null || saved === undefined) {
          // First visit — infer from systems and show picker
          const allSystems = loadAllSystems();
          const BRAND_KEYWORDS: Record<string, string> = {
            victron: "Victron Energy",
            redarc: "Redarc",
            renogy: "Renogy",
            enerdrive: "Enerdrive",
            "battle born": "Battle Born",
            battleborn: "Battle Born",
            epoch: "Epoch Batteries",
            "ampere time": "Ampere Time",
            amperetime: "Ampere Time",
            jinko: "Jinko Solar",
            longi: "LONGi Solar",
            epever: "Epever",
            morningstar: "Morningstar",
            sterling: "Sterling Power",
            growatt: "Growatt",
            xantrex: "Xantrex",
            sunpower: "SunPower",
            sunman: "Sunman",
            trojan: "Trojan",
            aims: "Aims Power",
          };

          const detectedBrands = new Set<string>();
          allSystems.forEach((sys) => {
            const sysStr = JSON.stringify(sys).toLowerCase();
            Object.entries(BRAND_KEYWORDS).forEach(([keyword, brand]) => {
              if (sysStr.includes(keyword)) detectedBrands.add(brand);
            });
          });

          const inferred: BrandInterest[] = Array.from(detectedBrands).map((brand) => ({
            brand,
            type: "owns" as const,
            source: "system" as const,
          }));

          setInferredBrands(inferred);
          setBrandInterests(inferred);
          // Show picker after a short delay so page loads first
          setTimeout(() => setBrandPickerOpen(true), 800);
        } else {
          setBrandInterests(saved);
          // Auto-enable brand filter if they have interests set
          if (saved.length > 0) setBrandFilterActive(true);
        }
      });
  }, [user, authReady]);

  useEffect(() => {
    setIsDemoUser(isInDemoMode());
  }, []);

  // Count questions asked this month for Scout limit
  useEffect(() => {
    if (!user || !authReady || access.maxQuestionsPerMonth === null) return;
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    supabase
      .from("community_questions")
      .select("id", { count: "exact" })
      .eq("user_id", user.id)
      .gte("created_at", startOfMonth.toISOString())
      .then(({ count }) => {
        setMyQuestionCountThisMonth(count ?? 0);
      });
  }, [user, authReady, access.maxQuestionsPerMonth]);

  const handleAskQuestion = () => {
    if (!user) {
      // Show GuestPrompt modal instead of hard redirect
      setShowAskGate(true);
      return;
    }
    if (isDemoUser) return;
    // Check monthly question limit for Scout
    if (access.maxQuestionsPerMonth !== null && myQuestionCountThisMonth >= access.maxQuestionsPerMonth) {
      setShowAskGate(true);
      return;
    }
    if (rulesAccepted === false) {
      setPendingAsk(true);
      setRulesOpen(true);
    } else {
      setAskOpen(true);
    }
  };

  const handleRulesAccepted = () => {
    setRulesAccepted(true);
    setRulesOpen(false);
    if (pendingAsk) { setPendingAsk(false); setAskOpen(true); }
  };

  const handleBrandPickerClose = () => {
    setBrandPickerOpen(false);
    // Reload brand interests from DB
    if (user) {
      supabase.from("profiles").select("brand_interests").eq("id", user.id).maybeSingle()
        .then(({ data }) => {
          const saved = (data as { brand_interests?: BrandInterest[] } | null)?.brand_interests ?? [];
          setBrandInterests(saved);
          if (saved.length > 0) setBrandFilterActive(true);
        });
    }
  };

  // Fetch answered question IDs, subscribed question IDs, and own reputation for the logged-in user
  useEffect(() => {
    if (!user || !authReady) return;
    Promise.all([
      supabase.from("community_answers").select("question_id").eq("user_id", user.id),
      supabase.from("community_subscriptions").select("question_id").eq("user_id", user.id),
      supabase.from("community_questions").select("id").eq("user_id", user.id).eq("status", "approved"),
      supabase.from("community_answers").select("id, upvotes").eq("user_id", user.id),
      supabase.from("community_answers").select("id").eq("user_id", user.id).eq("is_best_answer", true),
    ]).then(([answersRes, subsRes, myQsRes, myAnsRes, myBestRes]) => {
      const answeredIds = new Set((answersRes.data ?? []).map((a: { question_id: string }) => a.question_id));
      const watchingIds = new Set((subsRes.data ?? []).map((s: { question_id: string }) => s.question_id));
      setMyAnsweredQuestionIds(answeredIds);
      setWatchingQuestionIds(watchingIds);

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
  }, [user, authReady]);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      let query = supabase
        .from("community_questions")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false });

      if (filterStatus === "solved") query = query.eq("is_solved", true);
      if (filterStatus === "open") query = query.eq("is_solved", false);
      if (filterTag) query = query.contains("tags", [filterTag]);

      const { data: approved, error } = await query.limit(100);
      if (error) throw error;
      let allQuestions = (approved as CommunityQuestion[]) ?? [];

      if (user) {
        const { data: pending } = await supabase
          .from("community_questions")
          .select("*")
          .eq("user_id", user.id)
          .eq("status", "pending")
          .order("created_at", { ascending: false });
        if (pending && pending.length > 0) {
          allQuestions = [...(pending as CommunityQuestion[]), ...allQuestions];
        }
      }

      setQuestions(allQuestions);
    } catch {
      setFetchError("Couldn't load questions — check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [filterTag, filterStatus, user]);

  useEffect(() => {
    if (!authReady) return;
    fetchQuestions();
  }, [fetchQuestions, authReady]);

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

  // Brand filter logic
  const applyBrandFilter = (qs: CommunityQuestion[]): CommunityQuestion[] => {
    if (!brandFilterActive || brandInterests.length === 0) return qs;
    const brandNames = brandInterests.map((b) => b.brand.toLowerCase());
    return qs.filter((q) => {
      const text = `${q.title} ${q.body} ${(q.tags ?? []).join(" ")}`.toLowerCase();
      return brandNames.some((b) => text.includes(b.toLowerCase()));
    });
  };

  const myQuestions = user ? questions.filter((q) => q.user_id === user.id) : [];
  const myAnsweredQuestions = user ? questions.filter((q) => myAnsweredQuestionIds.has(q.id)) : [];
  const watchingQuestions = user ? questions.filter((q) => watchingQuestionIds.has(q.id)) : [];

  const baseList = myQuestionsOnly && user
    ? myQuestions
    : myAnswersOnly && user
      ? myAnsweredQuestions
      : watchingOnly && user
        ? watchingQuestions
        : activeTab === "featured"
          ? questions.filter((q) => q.is_featured)
          : questions;

  const brandFiltered = (myQuestionsOnly || myAnswersOnly || watchingOnly)
    ? baseList
    : applyBrandFilter(baseList);

  const filtered = searchQuery.trim()
    ? searchQuestions(searchQuery, brandFiltered, 1.0).map((r) => r.item)
    : applySort(brandFiltered);

  const seedQuestions: CommunityQuestion[] = [
    // ── Platform Help (pinned how-to questions) ──
    { id: "help-1", user_id: null, display_name: "DIY Off-Grid Team", title: "How do I create my first system build?", body: "I just signed up — where do I start? What is a 'system' and how do I set one up on this platform?", tags: ["Platform Help", "Getting Started", "My Systems"], system_type: null, voltage: null, upvotes: 42, answer_count: 1, best_answer_id: "help-ans-1", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 30).toISOString() },
    { id: "help-2", user_id: null, display_name: "DIY Off-Grid Team", title: "How do I add my loads (appliances) to my system?", body: "I have created a system but I am not sure how to add my fridge, lights, and other appliances. What is the Loads page and how does it work?", tags: ["Platform Help", "Loads", "Getting Started"], system_type: null, voltage: null, upvotes: 38, answer_count: 1, best_answer_id: "help-ans-2", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 29).toISOString() },
    { id: "help-3", user_id: null, display_name: "DIY Off-Grid Team", title: "What does the Component Wizard do and how do I use it?", body: "I keep seeing 'Component Wizard' mentioned. What does it actually do? Is it the same as the setup guide?", tags: ["Platform Help", "Component Wizard", "Getting Started"], system_type: null, voltage: null, upvotes: 35, answer_count: 1, best_answer_id: "help-ans-3", is_solved: true, is_locked: true, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 28).toISOString() },
    { id: "help-4", user_id: null, display_name: "DIY Off-Grid Team", title: "How do I read the Solar Profile chart on the Location page?", body: "I added my location and I can see a chart with bars for each month. What does it mean? What are the orange and green bars?", tags: ["Platform Help", "Solar Profile", "Location"], system_type: null, voltage: null, upvotes: 29, answer_count: 1, best_answer_id: "help-ans-4", is_solved: true, is_locked: true, is_featured: false, status: "approved", created_at: new Date(Date.now() - 86400000 * 27).toISOString() },
    { id: "help-5", user_id: null, display_name: "DIY Off-Grid Team", title: "What is the System Health Score and how is it calculated?", body: "My system shows a health score percentage. What does this mean? Is a higher score always better? What makes it go up or down?", tags: ["Platform Help", "Health Score", "My Systems"], system_type: null, voltage: null, upvotes: 31, answer_count: 1, best_answer_id: "help-ans-5", is_solved: true, is_locked: true, is_featured: false, status: "approved", created_at: new Date(Date.now() - 86400000 * 26).toISOString() },
    // ── Community questions ──
    { id: "seed-1", user_id: null, display_name: "VanLifeMike", title: "200Ah LiFePO4 enough for a full-time van in winter?", body: "Running a 12V system in my Transit. Loads are about 80Ah/day in summer but I'm worried about winter in Victoria. Currently have 400W of panels. Will 200Ah get me through cloudy weeks?", tags: ["Battery", "Lithium", "Van", "Sizing"], system_type: "van", voltage: 12, upvotes: 14, answer_count: 3, best_answer_id: "ans-1", is_solved: true, is_locked: false, is_featured: true, status: "approved", created_at: new Date(Date.now() - 86400000 * 2).toISOString() },
    { id: "seed-2", user_id: null, display_name: "SolarSarah", title: "Victron MPPT 100/50 vs 150/70 — which for 600W panels?", body: "I have 3x 200W panels (Voc 24.3V each) wired in series. That gives me 72.9V Voc. The 100/50 maxes at 100V input. Am I cutting it too close? Should I go 150/70?", tags: ["MPPT", "Solar Panels", "Sizing"], system_type: null, voltage: 24, upvotes: 9, answer_count: 2, best_answer_id: null, is_solved: false, is_locked: false, status: "approved", created_at: new Date(Date.now() - 86400000 * 1).toISOString() },
    { id: "seed-3", user_id: null, display_name: "OffGridOliver", title: "DC-DC charger keeps cutting out at highway speeds", body: "Installed a Redarc BCDC1225D. Works fine around town but cuts out after 20-30 mins on the highway. Alternator is a 120A standard unit. Wiring is 6mm² with 40A fuse. Any ideas?", tags: ["DC-DC", "Troubleshooting", "Van"], system_type: "van", voltage: 12, upvotes: 7, answer_count: 4, best_answer_id: "ans-x", is_solved: true, is_locked: false, status: "approved", created_at: new Date(Date.now() - 86400000 * 3).toISOString() },
    { id: "seed-4", user_id: null, display_name: "CabinBuilder", title: "Best battery chemistry for a remote cabin — no vehicle charging", body: "Building a 24V system for a cabin in the Snowy Mountains. No vehicle, just solar. Gets down to -10°C in winter. LiFePO4 or AGM? Budget is around $3k for batteries.", tags: ["Battery", "Cabin", "Sizing", "Lithium", "AGM"], system_type: "cabin", voltage: 24, upvotes: 22, answer_count: 6, best_answer_id: "ans-y", is_solved: true, is_locked: false, status: "approved", created_at: new Date(Date.now() - 86400000 * 5).toISOString() },
    { id: "seed-5", user_id: null, display_name: "MarineMax", title: "Inverter sizing for a 2000W induction cooktop on a boat", body: "Want to run an induction cooktop occasionally. The cooktop is rated 2000W but I've read they can surge higher. What size inverter do I actually need? Pure sine only I assume?", tags: ["Inverter", "Marine", "Sizing"], system_type: "marine", voltage: 24, upvotes: 11, answer_count: 2, best_answer_id: null, is_solved: false, is_locked: false, status: "approved", created_at: new Date(Date.now() - 86400000 * 0.5).toISOString() },
  ];

  const displayQuestions = (myQuestionsOnly || myAnswersOnly || watchingOnly)
    ? filtered
    : questions.length > 0
      ? filtered
      : searchQuery.trim()
        ? searchQuestions(searchQuery, seedQuestions, 1.0).map((r) => r.item)
        : applySort(
            (activeTab === "featured" ? seedQuestions.filter((q) => q.is_featured) : seedQuestions).filter((q) => {
              if (filterStatus === "solved" && !q.is_solved) return false;
              if (filterStatus === "open" && q.is_solved) return false;
              if (filterTag && !q.tags.includes(filterTag)) return false;
              return true;
            })
          );

  const featuredCount = questions.filter((q) => q.is_featured).length || seedQuestions.filter((q) => q.is_featured).length;

  const sortOptions: { id: SortMode; label: string; icon: string }[] = [
    { id: "newest", label: "Newest", icon: "ri-time-line" },
    { id: "trending", label: "Trending", icon: "ri-fire-line" },
    { id: "most_votes", label: "Most Votes", icon: "ri-arrow-up-line" },
    { id: "most_answers", label: "Most Answers", icon: "ri-chat-3-line" },
    { id: "unanswered", label: "Unanswered", icon: "ri-question-mark" },
  ];

  return (
    <PageShell
      seoTitle="Community Q&A — Off-Grid Solar Questions & Answers | DIY Off-Grid Advisor"
      seoDescription="Ask off-grid solar questions and get answers from real DIY members. Community Q&A covering battery sizing, MPPT controllers, van builds, cabin solar, wiring, and troubleshooting."
      seoKeywords="off-grid solar community, DIY solar questions, van solar forum, battery sizing help, MPPT questions"
      canonical="/community"
      background="#faf9f6"
    >
      <PageContextBar
        icon="ri-question-answer-line"
        heading="Ask the community — real builders, real answers"
        description="Get help with sizing, wiring, troubleshooting, and product choices from people who've actually done it."
        color="var(--color-build)"
        aiPage="community"
      />
      <div>
        {/* Post success banner */}
        {postSuccessMsg && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[300] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-lg max-w-md w-full mx-4 bg-white border border-[var(--color-success)]/20">
            <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 bg-[var(--color-success)]/10">
              <i className="ri-checkbox-circle-fill text-base text-[var(--color-success)]" />
            </div>
            <p className="text-sm flex-1 leading-snug text-stone-700">{postSuccessMsg}</p>
            <button onClick={() => setPostSuccessMsg(null)} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0 text-stone-400">
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        )}

        {/* Watt intro */}
        <div className="max-w-5xl mx-auto px-6 pt-4">
          <WattPageIntroBanner pagePath="/community" />
        </div>

        {/* Hero */}
        <div className="border-b border-stone-200 bg-gradient-to-b from-stone-50 to-[#faf9f6]">
          <div className="max-w-5xl mx-auto px-6 py-12">
            <div className="flex items-start justify-between gap-6 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-full text-[var(--color-success)] bg-[var(--color-success)]/10 border border-[var(--color-success)]/20">Community</span>
                </div>
                <h1 className="text-3xl font-black mb-2 text-stone-800">Ask the Community</h1>
                <p className="text-sm max-w-lg leading-relaxed text-stone-500">Real questions from real off-grid builders. Get answers from people who&apos;ve actually done it.</p>
                {activeSystem && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-stone-400">
                    <i className="ri-stack-line text-[var(--color-success)]" />
                    Active system: <span className="font-medium text-stone-500">{activeSystem.name}</span>
                    <span className="text-stone-300">·</span>
                    <span>{activeSystem.voltage}V</span>
                  </div>
                )}
                {user && access.maxQuestionsPerMonth !== null && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      myQuestionCountThisMonth >= access.maxQuestionsPerMonth
                        ? "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)]"
                        : ""
                    }`} style={myQuestionCountThisMonth < (access.maxQuestionsPerMonth ?? 999) ? { background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "#6b7c6e" } : {}}>
                      {myQuestionCountThisMonth}/{access.maxQuestionsPerMonth} questions this month
                    </span>
                    {myQuestionCountThisMonth >= access.maxQuestionsPerMonth && (
                      <button onClick={() => navigate("/pricing")} className="text-[10px] cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                        Upgrade for unlimited →
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {user && <NotificationBell onOpenQuestion={(qId) => { const q = questions.find((x) => x.id === qId); if (q) setSelectedQuestion(q); }} />}
                {user && (
                  <button
                    onClick={() => isDemoUser ? undefined : setExperienceReportOpen(true)}
                    disabled={isDemoUser}
                    className={`flex items-center gap-2 border font-bold px-4 py-3 rounded-xl transition-colors whitespace-nowrap ${
                      isDemoUser
                        ? "cursor-not-allowed"
                        : "cursor-pointer"
                    }`}
                    style={isDemoUser
                      ? { background: "color-mix(in srgb, var(--color-learn) 4%, transparent)", borderColor: "#e0dbd0", color: "#a0b0a4" }
                      : { background: "rgba(232,160,32,0.1)", borderColor: "rgba(232,160,32,0.3)", color: "#e8a020" }
                    }
                  >
                    <i className="ri-star-smile-line" />Share Experience
                    {isDemoUser && <i className="ri-lock-line text-xs" />}
                  </button>
                )}
                <button
                  onClick={handleAskQuestion}
                  disabled={isDemoUser}
                  className={`flex items-center gap-2 font-bold px-5 py-3 rounded-xl transition-colors whitespace-nowrap ${isDemoUser ? "cursor-not-allowed" : "cursor-pointer"}`}
                  style={isDemoUser
                    ? { background: "#e0dbd0", color: "#a0b0a4" }
                    : { background: "var(--color-learn)", color: "#ffffff" }
                  }
                  onMouseEnter={(e) => { if (!isDemoUser) (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 80%, black)"; }}
                  onMouseLeave={(e) => { if (!isDemoUser) (e.currentTarget as HTMLElement).style.background = "var(--color-learn)"; }}
                >
                  <i className="ri-question-answer-line" />Ask a Question
                  {isDemoUser && <i className="ri-lock-line text-xs" />}
                </button>
              </div>
            </div>

            {/* Demo mode lock banner */}
            {isDemoUser && (
              <div className="mt-6 flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.2)" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(232,160,32,0.12)" }}>
                  <i className="ri-flask-line text-sm" style={{ color: "#e8a020" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color: "#e8a020" }}>You&apos;re in demo mode — posting is locked</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "#a0b0a4" }}>You can browse and read all posts. To ask questions or share experiences, remove your sample data or sign up with a real account.</p>
                </div>
                <button
                  onClick={() => navigate("/signup")}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                  style={{ background: "#e8a020" }}
                >
                  Sign up free
                </button>
              </div>
            )}

            {/* Stats */}
            <div className={`grid gap-4 mt-8 ${user && myRepScore !== null ? "grid-cols-4" : "grid-cols-3"}`}>
              {[
                { label: "Questions", value: (questions.filter(q => q.status === "approved").length || seedQuestions.length).toString(), icon: "ri-question-line", color: "#15803d" },
                { label: "Solved", value: (questions.filter(q => q.is_solved).length || seedQuestions.filter(q => q.is_solved).length).toString(), icon: "ri-checkbox-circle-line", color: "#15803d" },
                { label: "Members", value: communityStats.members, icon: "ri-group-line", color: "#d97706" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl p-4 flex items-center gap-3 bg-white border border-stone-200">
                  <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${stat.color}12` }}>
                    <i className={`${stat.icon} text-base`} style={{ color: stat.color }} />
                  </div>
                  <div>
                    <p className="text-xl font-black text-stone-800">{stat.value}</p>
                    <p className="text-[10px] uppercase tracking-wider text-stone-400">{stat.label}</p>
                  </div>
                </div>
              ))}
              {user && myRepScore !== null && (
                <Link
                  to="/profile?tab=reputation"
                  className="rounded-xl p-4 flex items-center gap-3 group transition-all bg-white border border-stone-200 hover:border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-warning)_3%,transparent)]"
                >
                  <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0 bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]">
                    <i className="ri-star-line text-base text-[var(--color-warning)]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xl font-black text-stone-800">{myRepScore}</p>
                    <p className="text-[10px] uppercase tracking-wider text-stone-400">My Reputation</p>
                  </div>
                  <i className="ri-arrow-right-line text-xs opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 text-[var(--color-warning)]" />
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Ask Watt redirect banner */}
        {activeSystem && (
          <div className="mt-6 flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "var(--color-build-06)", border: "1px solid var(--color-build-15)" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-build-15)" }}>
              <i className="ri-robot-line text-sm" style={{ color: "var(--color-build)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Quick build questions? Ask Watt first.</p>
              <p className="text-[11px]" style={{ color: "#6b7c6e" }}>Watt knows your {activeSystem.name} and answers instantly. Save the community for discussions and deep dives.</p>
            </div>
            <button
              onClick={() => navigate("/support-hub")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-question-answer-line text-xs" />
              Ask Watt
            </button>
          </div>
        )}

        <div className="max-w-5xl mx-auto px-6 py-8">
          {/* Mobile filter button */}
          <div className="flex items-center justify-between mb-4 lg:hidden">
            <p className="text-sm font-bold text-stone-600">{displayQuestions.length} question{displayQuestions.length !== 1 ? "s" : ""}</p>
            <button
              onClick={() => setSidebarOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 bg-white text-sm font-semibold text-stone-600 cursor-pointer min-h-[44px]"
            >
              <i className="ri-filter-3-line text-sm" />
              Filters
              {(filterTag || filterStatus !== "all" || myQuestionsOnly || myAnswersOnly || watchingOnly || brandFilterActive) && (
                <span className="w-2 h-2 rounded-full bg-[var(--color-success)] flex-shrink-0" />
              )}
            </button>
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Sidebar — desktop inline, mobile drawer */}
            <CommunitySidebar
              user={user}
              isMod={isMod}
              activeTab={activeTab}
              sortMode={sortMode}
              filterStatus={filterStatus}
              filterTag={filterTag}
              myQuestionsOnly={myQuestionsOnly}
              myAnswersOnly={myAnswersOnly}
              watchingOnly={watchingOnly}
              brandInterests={brandInterests}
              brandFilterActive={brandFilterActive}
              questions={questions}
              myQuestions={myQuestions}
              myAnsweredQuestions={myAnsweredQuestions}
              watchingQuestions={watchingQuestions}
              searchQuery={searchQuery}
              featuredCount={featuredCount}
              isOpen={sidebarOpen}
              onClose={() => setSidebarOpen(false)}
              onSetActiveTab={setActiveTab}
              onSetSortMode={setSortMode}
              onSetFilterStatus={setFilterStatus}
              onSetFilterTag={setFilterTag}
              onSetMyQuestionsOnly={setMyQuestionsOnly}
              onSetMyAnswersOnly={setMyAnswersOnly}
              onSetWatchingOnly={setWatchingOnly}
              onSetBrandFilterActive={setBrandFilterActive}
              onOpenBrandPicker={() => setBrandPickerOpen(true)}
              onSetSearchQuery={setSearchQuery}
            />

            {/* Engagement strip — stats, daily prompt, hot question */}
            <CommunityEngagementStrip
              questions={questions}
              onAskQuestion={() => setAskOpen(true)}
              onSelectQuestion={(id) => {
                const q = questions.find((qq) => qq.id === id);
                if (q) setSelectedQuestion(q);
              }}
            />

            {/* Question list — extracted to QuestionListPanel */}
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
              brandFilterActive={brandFilterActive}
              brandInterests={brandInterests}
              isAdmin={isAdmin}
              isMod={isMod}
              loading={loading}
              fetchError={fetchError}
              isDemoUser={isDemoUser}
              onSelectQuestion={setSelectedQuestion}
              onRefetch={fetchQuestions}
              onAskQuestion={handleAskQuestion}
              onSetFilterTag={setFilterTag}
              onSetSortMode={(m) => setSortMode(m as typeof sortMode)}
              onSetBrandFilterActive={setBrandFilterActive}
              onSetMyAnswersOnly={setMyAnswersOnly}
              onSetWatchingOnly={setWatchingOnly}
              onSetActiveTab={setActiveTab}
            />
          </div>
        </div>
      </div>



      <CommunityRulesModal
        open={rulesOpen}
        onAccepted={handleRulesAccepted}
        onClose={() => { setRulesOpen(false); setPendingAsk(false); }}
      />

      <ExperienceReportModal
        open={experienceReportOpen}
        onClose={() => setExperienceReportOpen(false)}
        onSubmitted={() => setExperienceReportOpen(false)}
      />

      <BrandInterestPicker
        open={brandPickerOpen}
        onClose={handleBrandPickerClose}
        inferredBrands={inferredBrands}
      />

      <AskQuestionModal
        open={askOpen}
        onClose={() => setAskOpen(false)}
        onSubmitted={fetchQuestions}
        onPosted={(status, title) => {
          if (status === "pending") {
            setPostSuccessMsg(`Question posted! It's under review and will go live once approved. Check "My Questions" to track it.`);
          } else {
            setPostSuccessMsg(`"${title}" is live — scroll down to see it.`);
          }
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
          allQuestions={questions.length > 0 ? questions : seedQuestions}
        />
      )}

      {/* Ask question gate — guest prompt or monthly limit */}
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
      {showAskGate && user && access.maxQuestionsPerMonth !== null && myQuestionCountThisMonth >= access.maxQuestionsPerMonth && (
        <UpgradePrompt
          target="builder"
          feature="Monthly question limit reached"
          description={`Scout accounts can ask ${access.maxQuestionsPerMonth} question${access.maxQuestionsPerMonth !== 1 ? "s" : ""} per month. Upgrade to Builder or Vanlifer for unlimited questions.`}
          variant="modal"
          onDismiss={() => setShowAskGate(false)}
        />
      )}

      {/* React/vote gate — guest prompt or upgrade */}
      {showReactGate && !user && (
        <GuestPrompt
          action="vote and interact"
          benefit="Upvote helpful answers, subscribe to threads, and build your reputation in the community."
          context="inline"
          icon="ri-arrow-up-line"
          color="var(--color-build)"
          onDismiss={() => setShowReactGate(false)}
        />
      )}
      {showReactGate && user && (
        <UpgradePrompt
          target="builder"
          feature="Voting & reactions"
          description="Upvote questions and react to answers to help surface the best content. Available on Builder and above."
          variant="modal"
          onDismiss={() => setShowReactGate(false)}
        />
      )}
    </PageShell>
  );
}
