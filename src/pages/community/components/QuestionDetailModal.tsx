import { useState, useEffect, useCallback, useMemo, useRef, memo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PeopleAlsoAsked from "@/pages/community/components/PeopleAlsoAsked";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { isAnyMod } from "@/lib/supabase";
import { awardPoints } from "@/lib/communityPoints";
import type { CommunityQuestion } from "@/pages/community/page";
import { screenContent } from "@/lib/contentScreening";
import ContentViolationBanner from "@/pages/community/components/ContentViolationBanner";
import FlagButton from "@/pages/community/components/FlagButton";
import SubscribeButton from "@/pages/community/components/SubscribeButton";
import UserMiniProfile from "@/pages/community/components/UserMiniProfile";
import ReactionBar from "@/pages/community/components/ReactionBar";
import PhotoLightbox from "@/pages/community/components/PhotoLightbox";
import AttachedBuildCard from "@/pages/community/components/AttachedBuildCard";
import MuteModal from "@/pages/community/components/MuteModal";
import GuestPrompt from "@/components/feature/GuestPrompt";
import { useEscClose } from "@/hooks/useEscClose";
import { computeReputation } from "@/pages/community/components/ReputationBadge";
import ExpertBadge from "@/components/feature/ExpertBadge";
import ContributorTierBadge from "@/components/feature/ContributorTierBadge";

interface Answer {
  id: string;
  question_id: string;
  user_id: string | null;
  display_name: string | null;
  body: string;
  upvotes: number;
  is_best_answer: boolean;
  is_op_answer: boolean;
  created_at: string;
  edited_at?: string | null;
  flag_count?: number;
  status?: string;
  parent_answer_id?: string | null;
  reactions?: Record<string, number>;
}

interface ContributorStats {
  questionCount: number;
  answerCount: number;
  upvotesReceived: number;
  bestAnswerCount: number;
}

interface Props {
  question: CommunityQuestion;
  onClose: () => void;
  onUpdated: () => void;
  isAdmin: boolean;
  isMod?: boolean;
  allQuestions?: CommunityQuestion[];
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function canEdit(createdAt: string): boolean {
  return Date.now() - new Date(createdAt).getTime() < 30 * 60 * 1000;
}

function generateAiSuggestion(question: CommunityQuestion): string {
  const title = question.title.toLowerCase();
  const body = question.body.toLowerCase();
  const tags = question.tags.map((t) => t.toLowerCase());

  if (tags.includes("battery") && (title.includes("enough") || title.includes("sizing") || body.includes("ah"))) {
    return `Battery Sizing Guide\n\nTo size your battery bank correctly:\n\n1. Calculate daily consumption — add up all your loads (Wh/day). Include a 20% buffer for inefficiency.\n2. Apply autonomy days — multiply by how many days without solar you need (typically 2–3 days).\n3. Account for chemistry — LiFePO4 is usable to ~90%, AGM to ~50%. Divide your required Wh by the usable percentage.\n4. Check your voltage — divide total Wh by system voltage to get required Ah.\n\nExample: 1,500Wh/day × 2 days autonomy = 3,000Wh needed. At 12V LiFePO4 (90% usable): 3,000 ÷ (12 × 0.9) = 278Ah minimum.\n\nFor winter use, factor in reduced solar yield — you may need 30–50% more capacity than summer calculations suggest.`;
  }
  if (tags.includes("mppt") || title.includes("mppt") || body.includes("mppt")) {
    return `MPPT Charger Sizing\n\nKey rules for selecting an MPPT charger:\n\n1. Max PV input voltage — must exceed your panel array's Voc at coldest expected temperature. Add ~10% safety margin.\n2. Charge current — total panel watts ÷ battery voltage = required charge amps. Size the MPPT to handle this with 20% headroom.\n3. Series vs parallel — series wiring increases voltage, parallel increases current. Series is generally preferred for MPPT efficiency.\n\nVictron tip: For the 100/50, max PV input is 100V. Three 24V panels in series = ~72V Voc — within spec but close. The 150/70 gives more headroom for larger arrays.`;
  }
  if (tags.includes("dc-dc") || title.includes("dc-dc") || body.includes("bcdc") || body.includes("dc-dc")) {
    return `DC-DC Charger Troubleshooting\n\nCommon causes of DC-DC charger cutout:\n\n1. Alternator thermal derating — standard alternators reduce output when hot. At highway speeds after 20–30 mins, a 120A alternator may only output 60–70A.\n2. Wiring voltage drop — undersized cable causes voltage to sag under load. Use minimum recommended cable size (6mm² for 25A, 10mm² for 40A+).\n3. Poor earth/ground — the negative return path must be equal gauge to the positive.\n4. Temperature cutoff — the DC-DC itself may be overheating if in a poorly ventilated location.\n\nQuick test: Check voltage at the DC-DC input terminals while driving. If it drops below ~12.8V, you have a wiring or alternator output issue.`;
  }
  if (tags.includes("inverter") || title.includes("inverter")) {
    return `Inverter Sizing Guide\n\nTo correctly size an inverter:\n\n1. Continuous load — add up all AC loads you'll run simultaneously. This is your minimum inverter continuous rating.\n2. Surge/peak load — motors draw 2–7× their rated watts on startup. Your inverter must handle this surge.\n3. Pure sine vs modified sine — always use pure sine wave for sensitive electronics and motors.\n4. Induction cooktops — a 2000W cooktop typically surges to 2,200–2,500W on startup. Size your inverter to at least 3,000W continuous.\n\nRule of thumb: Size your inverter at 125% of your peak simultaneous AC load.`;
  }
  if ((tags.includes("lithium") || tags.includes("agm")) && (title.includes("vs") || title.includes("chemistry") || body.includes("lifepo4"))) {
    return `LiFePO4 vs AGM — Which to Choose?\n\nLiFePO4 advantages:\n- 90%+ usable capacity (vs ~50% for AGM)\n- 2,000–5,000 cycle life (vs 300–500 for AGM)\n- Lighter weight (roughly half)\n- Charges faster, accepts higher charge currents\n\nAGM advantages:\n- Lower upfront cost (roughly 3–4× cheaper per Ah)\n- No BMS required\n- Works fine in cold temperatures (LiFePO4 cannot charge below 0°C without heated cells)\n\nLong-term cost: LiFePO4 is almost always cheaper over 10 years when you factor in replacement cycles.`;
  }
  return `General Off-Grid Sizing Principles\n\n1. Load audit first — calculate your actual daily energy consumption in Wh.\n2. Size battery for autonomy — daily consumption × autonomy days ÷ usable % (90% LiFePO4, 50% AGM).\n3. Size solar for recharge — daily consumption ÷ peak sun hours ÷ system efficiency (0.75–0.85).\n4. Size MPPT for your array — total panel watts ÷ system voltage × 1.25 safety factor.\n5. Size inverter for peak AC load — simultaneous AC loads × 1.25 for surge headroom.\n\nUse the Component Wizard on this site to run these calculations automatically.`;
}

// ── Copy answer link ─────────────────────────────────────────────────────────
function CopyAnswerLink({ questionId, answerId }: { questionId: string; answerId: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    const url = `${window.location.origin}/community?question=${questionId}&answer=${answerId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };
  return (
    <button
      onClick={handleCopy}
      className={`flex items-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${copied ? "text-[var(--color-success)]" : "text-white/25 hover:text-white/60"}`}
      title="Copy link to this answer"
    >
      <i className={`text-[10px] ${copied ? "ri-checkbox-circle-line" : "ri-share-line"}`} />
      {copied ? "Copied!" : "Share"}
    </button>
  );
}

// ── Related questions strip ───────────────────────────────────────────────────
const RelatedQuestionsStrip = memo(function RelatedQuestionsStrip({
  questionId,
  tags,
  onClose,
}: {
  questionId: string;
  tags: string[];
  onClose: () => void;
}) {
  const [related, setRelated] = useState<{ id: string; title: string; answer_count: number; tags: string[] }[]>([]);

  useEffect(() => {
    if (!tags.length) return;
    supabase
      .from("community_questions")
      .select("id, title, answer_count, tags")
      .eq("status", "approved")
      .neq("id", questionId)
      .contains("tags", [tags[0]])
      .limit(4)
      .then(({ data }) => {
        if (data && data.length > 0) setRelated(data as { id: string; title: string; answer_count: number; tags: string[] }[]);
      });
  }, [questionId, tags]);

  if (related.length === 0) return null;

  return (
    <div className="rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-learn) 3%, transparent)", borderColor: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
      <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
          <i className="ri-links-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
        </div>
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Related questions</p>
      </div>
      <div className="flex flex-col divide-y" style={{ borderColor: "color-mix(in srgb, var(--color-learn) 8%, transparent)" }}>
        {related.map((q) => (
          <button
            key={q.id}
            onClick={() => {
              onClose();
              setTimeout(() => {
                window.dispatchEvent(new CustomEvent("open-community-question", { detail: { id: q.id } }));
              }, 100);
            }}
            className="flex items-start gap-3 px-4 py-3 text-left transition-colors cursor-pointer hover:bg-background-100"
          >
            <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className="ri-question-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium leading-snug" style={{ color: "var(--color-ink)" }}>{q.title}</p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{q.answer_count} answer{q.answer_count !== 1 ? "s" : ""}</p>
            </div>
            <i className="ri-arrow-right-s-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
          </button>
        ))}
      </div>
    </div>
  );
});

const SEED_ANSWERS: Record<string, Answer[]> = {
  "seed-1": [
    { id: "ans-1", question_id: "seed-1", user_id: null, display_name: "OffGridOliver", body: "200Ah LiFePO4 at 90% usable = 180Ah. At 80Ah/day that's 2.25 days autonomy — fine for summer. But in Victoria winter you might see 1.5-2 sun hours vs 5+ in summer. Your 400W panels would yield ~600-800Wh/day vs 2000Wh in summer. You'd be drawing down faster than you charge on cloudy days. I'd go 300Ah minimum for full-time winter use, or add a DC-DC charger if you drive regularly.", upvotes: 11, is_best_answer: true, is_op_answer: false, created_at: new Date(Date.now() - 86400000 * 1.5).toISOString(), reactions: { helpful: 8, insightful: 3 } },
    { id: "ans-1b", question_id: "seed-1", user_id: null, display_name: "SolarSarah", body: "Agree with Oliver. Also worth noting that LiFePO4 doesn't like charging below 0°C — if you're camping in the Vic high country in winter, make sure your BMS has low-temp cutoff protection. Most quality cells do but worth checking.", upvotes: 5, is_best_answer: false, is_op_answer: false, created_at: new Date(Date.now() - 86400000 * 1).toISOString(), reactions: { helpful: 4 } },
    { id: "ans-1c", question_id: "seed-1", user_id: null, display_name: "VanLifeMike", body: "Thanks both — really helpful. Going to go 300Ah and add a Victron DC-DC since I drive most days anyway.", upvotes: 2, is_best_answer: false, is_op_answer: true, created_at: new Date(Date.now() - 86400000 * 0.5).toISOString(), reactions: { thanks: 2 } },
  ],
  "seed-3": [
    { id: "ans-x1", question_id: "seed-3", user_id: null, display_name: "CabinBuilder", body: "Classic symptom of the alternator getting hot and reducing output. At highway speeds the alternator works harder and heats up. Most standard alternators derate significantly when hot — your 120A might only be putting out 60-70A after 20 mins. The BCDC sees the voltage drop and cuts out to protect itself. Try adding a temperature sensor if your BCDC supports it, or reduce the charge current setting.", upvotes: 8, is_best_answer: true, is_op_answer: false, created_at: new Date(Date.now() - 86400000 * 2.5).toISOString(), reactions: { helpful: 6, insightful: 2 } },
    { id: "ans-x2", question_id: "seed-3", user_id: null, display_name: "MarineMax", body: "Also check your wiring. 6mm² for a 25A BCDC is fine but make sure your negative return path is equally sized. A poor earth can cause exactly this symptom.", upvotes: 4, is_best_answer: false, is_op_answer: false, created_at: new Date(Date.now() - 86400000 * 2).toISOString(), reactions: { helpful: 3 } },
  ],
};

const MOD_REASONS = [
  { value: "spam", label: "Spam" },
  { value: "hate_speech", label: "Hate Speech" },
  { value: "misinformation", label: "Misinformation" },
  { value: "privacy", label: "Privacy Violation" },
  { value: "off_topic", label: "Off-Topic" },
  { value: "other", label: "Other" },
];

// Top contributor badge thresholds
function getContributorBadge(stats: ContributorStats): { label: string; color: string; icon: string } | null {
  const rep = computeReputation({ ...stats, isSuspended: false, warningCount: 0 });
  if (rep.score >= 500) return { label: "Expert", color: "var(--color-warning)", icon: "ri-award-fill" };
  if (rep.score >= 200) return { label: "Contributor", color: "var(--color-success)", icon: "ri-medal-line" };
  if (rep.score >= 50) return { label: "Helper", color: "var(--color-build)", icon: "ri-thumb-up-line" };
  return null;
}

export default function QuestionDetailModal({ question, onClose, onUpdated, isAdmin, isMod, allQuestions = [] }: Props) {
  const { user, profile } = useAuth();
  const [, setSearchParams] = useSearchParams();
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [loading, setLoading] = useState(true);
  const [answerBody, setAnswerBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const aiSuggestion = useMemo(() => generateAiSuggestion(question), [question.id]);
  const [votedAnswers, setVotedAnswers] = useState<Set<string>>(new Set());
  const [localUpvotes, setLocalUpvotes] = useState<Record<string, number>>({});
  const [questionVoted, setQuestionVoted] = useState(false);
  const [questionUpvotes, setQuestionUpvotes] = useState(question.upvotes);
  const [aiCollapsed, setAiCollapsed] = useState(false);
  const [aiVote, setAiVote] = useState<"agree" | "disagree" | null>(null);
  const [answerViolations, setAnswerViolations] = useState<ReturnType<typeof screenContent>["violations"]>([]);
  const commentBoxRef = useRef<HTMLDivElement>(null);

  // Photo lightbox
  const [lightboxPhotos, setLightboxPhotos] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Mute modal
  const [muteTarget, setMuteTarget] = useState<{ userId: string; displayName: string } | null>(null);

  // Contributor stats cache
  const [contributorStats, setContributorStats] = useState<Record<string, ContributorStats>>({});

  // Reply state
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [replyViolations, setReplyViolations] = useState<ReturnType<typeof screenContent>["violations"]>([]);

  // Edit state
  const [editingAnswerId, setEditingAnswerId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");

  // Mod delete modal
  const [modDeleteTarget, setModDeleteTarget] = useState<{ id: string; type: "question" | "answer"; userId: string | null; displayName: string } | null>(null);
  const [modReason, setModReason] = useState("spam");
  const [modMessage, setModMessage] = useState("");
  const [modDeleting, setModDeleting] = useState(false);

  // Duplicate marking
  const [markingDuplicate, setMarkingDuplicate] = useState(false);
  const [duplicateUrl, setDuplicateUrl] = useState("");

  // Edit own question
  const [editingQuestion, setEditingQuestion] = useState(false);
  const [editQuestionBody, setEditQuestionBody] = useState(question.body);

  const navigate = useNavigate();
  const isSuspended = (profile as { is_suspended?: boolean } | null)?.is_suspended ?? false;

  // ── Sync question ID to URL so the modal is shareable/bookmarkable ────────
  useEffect(() => {
    // Only real questions (not seed/help) get a shareable URL
    if (question.id.startsWith("seed-") || question.id.startsWith("help-")) return;
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("question", question.id);
      return next;
    }, { replace: true });
    return () => {
      // Clear the param when modal closes
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("question");
        return next;
      }, { replace: true });
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);
  // canModerate: admin OR any mod role (mod_community or mod_tech via roles array)
  const canModerate = isAdmin || isMod || isAnyMod(profile);

  // Fetch contributor stats for unique user IDs — 3 batch queries instead of N×3 individual queries
  const fetchContributorStats = useCallback(async (userIds: string[]) => {
    const unique = userIds.filter((id) => id && !contributorStats[id]);
    if (unique.length === 0) return;

    // 3 batch queries covering all unique user IDs at once
    const [qRes, aRes, bestRes, profRes] = await Promise.all([
      supabase.from("community_questions").select("user_id").in("user_id", unique).eq("status", "approved"),
      supabase.from("community_answers").select("user_id, upvotes").in("user_id", unique),
      supabase.from("community_answers").select("user_id").in("user_id", unique).eq("is_best_answer", true),
      // Read stored upvotes_received_total from profiles for efficiency
      supabase.from("profiles").select("id, upvotes_received_total").in("id", unique),
    ]);

    // Build lookup maps
    const questionCounts: Record<string, number> = {};
    const answerCounts: Record<string, number> = {};
    const upvoteSums: Record<string, number> = {};
    const bestCounts: Record<string, number> = {};
    const storedUpvotes: Record<string, number> = {};

    (qRes.data ?? []).forEach((r: { user_id: string }) => {
      questionCounts[r.user_id] = (questionCounts[r.user_id] ?? 0) + 1;
    });
    (aRes.data ?? []).forEach((r: { user_id: string; upvotes: number }) => {
      answerCounts[r.user_id] = (answerCounts[r.user_id] ?? 0) + 1;
      upvoteSums[r.user_id] = (upvoteSums[r.user_id] ?? 0) + (r.upvotes ?? 0);
    });
    (bestRes.data ?? []).forEach((r: { user_id: string }) => {
      bestCounts[r.user_id] = (bestCounts[r.user_id] ?? 0) + 1;
    });
    (profRes.data ?? []).forEach((r: { id: string; upvotes_received_total: number | null }) => {
      storedUpvotes[r.id] = r.upvotes_received_total ?? 0;
    });

    const results: Record<string, ContributorStats> = {};
    unique.forEach((uid) => {
      results[uid] = {
        questionCount: questionCounts[uid] ?? 0,
        answerCount: answerCounts[uid] ?? 0,
        // Prefer stored total; fall back to computed sum from this batch
        upvotesReceived: storedUpvotes[uid] ?? upvoteSums[uid] ?? 0,
        bestAnswerCount: bestCounts[uid] ?? 0,
      };
    });

    setContributorStats((prev) => ({ ...prev, ...results }));
  }, [contributorStats]);

  const fetchAnswers = useCallback(async () => {
    if (question.id.startsWith("seed-")) {
      setAnswers(SEED_ANSWERS[question.id] ?? []);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("community_answers")
      .select("*")
      .eq("question_id", question.id)
      .order("is_best_answer", { ascending: false })
      .order("upvotes", { ascending: false });
    const fetched = (data as Answer[]) ?? [];
    setAnswers(fetched);
    setLoading(false);
    // Fetch contributor stats for all answer authors
    const userIds = fetched.map((a) => a.user_id).filter(Boolean) as string[];
    if (userIds.length > 0) fetchContributorStats(userIds);
  }, [question.id, fetchContributorStats]);

  useEffect(() => { fetchAnswers(); }, [fetchAnswers]);

  const handleUpvote = async (ans: Answer) => {
    if (!user || votedAnswers.has(ans.id)) return;
    setVotedAnswers((prev) => new Set([...prev, ans.id]));
    setLocalUpvotes((prev) => ({ ...prev, [ans.id]: (prev[ans.id] ?? ans.upvotes) + 1 }));
    if (!ans.id.startsWith("ans-")) {
      await supabase.from("community_answers").update({ upvotes: ans.upvotes + 1 }).eq("id", ans.id);
      if (ans.user_id && ans.user_id !== user.id) {
        await supabase.from("community_notifications").insert({
          user_id: ans.user_id,
          type: "upvote",
          title: "Someone upvoted your answer",
          body: `Your comment on "${question.title}" was upvoted.`,
          link_question_id: question.id,
        });
        // Award upvote points to the answer author
        awardPoints(ans.user_id, "UPVOTE_RECEIVED", ans.id, "answer", `Upvote on answer in "${question.title}"`);
      }
    }
  };

  const handleQuestionUpvote = async () => {
    if (!user || questionVoted || question.id.startsWith("seed-")) return;
    setQuestionVoted(true);
    setQuestionUpvotes((v) => v + 1);
    await supabase.from("community_questions").update({ upvotes: questionUpvotes + 1 }).eq("id", question.id);
    if (question.user_id && question.user_id !== user.id) {
      await supabase.from("community_notifications").insert({
        user_id: question.user_id,
        type: "upvote",
        title: "Someone upvoted your question",
        body: `Your question "${question.title}" was upvoted.`,
        link_question_id: question.id,
      });
    }
  };

  const handleSubmitAnswer = async () => {
    if (!answerBody.trim() || !user) return;
    const result = screenContent(answerBody);
    if (result.blocked) { setAnswerViolations(result.violations); return; }
    setAnswerViolations([]);
    setSubmitting(true);
    await supabase.from("community_answers").insert({
      question_id: question.id,
      user_id: user.id,
      display_name: profile?.display_name ?? user.email?.split("@")[0] ?? "Anonymous",
      body: answerBody.trim(),
      is_op_answer: question.user_id === user.id,
    });
    await supabase.from("community_questions").update({ answer_count: question.answer_count + 1 }).eq("id", question.id);
    if (question.user_id && question.user_id !== user.id) {
      await supabase.from("community_notifications").insert({
        user_id: question.user_id,
        type: "answer",
        title: "Someone answered your question",
        body: `"${question.title}" got a new reply.`,
        link_question_id: question.id,
      });
    }
    const { data: subs } = await supabase.from("community_subscriptions").select("user_id").eq("question_id", question.id).neq("user_id", user.id);
    if (subs && subs.length > 0) {
      const notifRows = (subs as { user_id: string }[])
        .filter((s) => s.user_id !== question.user_id)
        .map((s) => ({ user_id: s.user_id, type: "answer", title: "New answer on a thread you follow", body: `"${question.title}" has a new comment.`, link_question_id: question.id }));
      if (notifRows.length > 0) await supabase.from("community_notifications").insert(notifRows);
    }
    // Award points to the answer author
    awardPoints(user.id, "ANSWER_POSTED", question.id, "answer", `Answer posted on "${question.title}"`);

    setAnswerBody("");
    setSubmitting(false);
    fetchAnswers();
    onUpdated();
  };

  const handleSubmitReply = async (parentId: string) => {
    if (!replyBody.trim() || !user) return;
    const result = screenContent(replyBody);
    if (result.blocked) { setReplyViolations(result.violations); return; }
    setReplyViolations([]);
    await supabase.from("community_answers").insert({
      question_id: question.id,
      user_id: user.id,
      display_name: profile?.display_name ?? user.email?.split("@")[0] ?? "Anonymous",
      body: replyBody.trim(),
      parent_answer_id: parentId,
      is_op_answer: question.user_id === user.id,
    });
    const parentAnswer = answers.find((a) => a.id === parentId);
    if (parentAnswer?.user_id && parentAnswer.user_id !== user.id) {
      await supabase.from("community_notifications").insert({
        user_id: parentAnswer.user_id,
        type: "answer",
        title: "Someone replied to your comment",
        body: `${profile?.display_name ?? "Someone"} replied to your comment on "${question.title}".`,
        link_question_id: question.id,
      });
    }
    setReplyBody("");
    setReplyingTo(null);
    fetchAnswers();
  };

  const handleEditAnswer = async (answerId: string) => {
    const result = screenContent(editBody);
    if (result.blocked) return;
    await supabase.from("community_answers").update({ body: editBody.trim(), edited_at: new Date().toISOString() }).eq("id", answerId);
    setEditingAnswerId(null);
    setEditBody("");
    fetchAnswers();
  };

  const handleDeleteOwnAnswer = async (answerId: string) => {
    await supabase.from("community_answers").update({ status: "removed" }).eq("id", answerId);
    fetchAnswers();
  };

  const handleMarkBest = async (answerId: string) => {
    if (!canModerate && question.user_id !== user?.id) return;
    await supabase.from("community_answers").update({ is_best_answer: false }).eq("question_id", question.id);
    await supabase.from("community_answers").update({ is_best_answer: true }).eq("id", answerId);
    await supabase.from("community_questions").update({ is_solved: true, best_answer_id: answerId }).eq("id", question.id);

    // Award best answer points to the answer author
    const bestAns = answers.find((a) => a.id === answerId);
    if (bestAns?.user_id) {
      awardPoints(bestAns.user_id, "BEST_ANSWER_MARKED", answerId, "answer", `Best answer on "${question.title}"`);
      await supabase.from("community_notifications").insert({
        user_id: bestAns.user_id,
        type: "approved",
        title: "Your answer was marked as Best!",
        body: `Your answer on "${question.title}" was selected as the best answer. +25 reputation points!`,
        link_question_id: question.id,
      });
    }

    fetchAnswers();
    onUpdated();
  };

  const handleModDelete = async () => {
    if (!modDeleteTarget || !user) return;
    setModDeleting(true);
    const table = modDeleteTarget.type === "question" ? "community_questions" : "community_answers";
    await supabase.from(table).update({ status: "removed", moderation_note: modMessage }).eq("id", modDeleteTarget.id);
    if (modDeleteTarget.userId) {
      await supabase.from("community_notifications").insert({
        user_id: modDeleteTarget.userId,
        type: "mod_message",
        title: `Your ${modDeleteTarget.type} was removed`,
        body: modMessage || `Reason: ${modReason}`,
        link_question_id: question.id,
      });
    }
    setModDeleting(false);
    setModDeleteTarget(null);
    setModMessage("");
    if (modDeleteTarget.type === "question") { onClose(); onUpdated(); }
    else fetchAnswers();
  };

  const handleLockThread = async () => {
    await supabase.from("community_questions").update({ is_locked: true }).eq("id", question.id);
    onUpdated();
  };

  const handleEditQuestion = async () => {
    const result = screenContent(editQuestionBody);
    if (result.blocked) return;
    await supabase.from("community_questions").update({ body: editQuestionBody.trim(), edited_at: new Date().toISOString() }).eq("id", question.id);
    setEditingQuestion(false);
    onUpdated();
  };

  const handleMarkDuplicate = async () => {
    if (!duplicateUrl.trim()) return;
    await supabase.from("community_questions").update({ moderation_note: `Duplicate of: ${duplicateUrl}` }).eq("id", question.id);
    setMarkingDuplicate(false);
    setDuplicateUrl("");
    onUpdated();
  };

  const openLightbox = (photos: string[], index: number) => {
    setLightboxPhotos(photos);
    setLightboxIndex(index);
  };

  const topLevelAnswers = answers.filter((a) => !a.parent_answer_id && a.status !== "removed");
  const getReplies = (parentId: string) => answers.filter((a) => a.parent_answer_id === parentId && a.status !== "removed");
  const sortedAnswers = [...topLevelAnswers].sort((a, b) => {
    if (a.is_best_answer && !b.is_best_answer) return -1;
    if (!a.is_best_answer && b.is_best_answer) return 1;
    return b.upvotes - a.upvotes;
  });

  const isDuplicate = !!(question as CommunityQuestion & { moderation_note?: string }).moderation_note?.startsWith("Duplicate of:");
  const duplicateRef = isDuplicate ? (question as CommunityQuestion & { moderation_note?: string }).moderation_note?.replace("Duplicate of: ", "") : null;
  const questionPhotos = question.photo_urls ?? [];
  const attachedSystem = question.attached_system as Parameters<typeof AttachedBuildCard>[0]["system"] | null | undefined;

  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const handleShareQuestion = () => {
    if (question.id.startsWith("seed-") || question.id.startsWith("help-")) return;
    const url = `${window.location.origin}/community?question=${question.id}`;
    navigator.clipboard.writeText(url).then(() => {
      setShareLinkCopied(true);
      setTimeout(() => setShareLinkCopied(false), 2000);
    }).catch(() => {});
  };

  useEscClose(onClose, {
    confirmIfDirty: true,
    isDirty: answerBody.trim().length > 0,
    confirmMessage: "You have an unsaved comment. Are you sure you want to close?",
  });

  return (
    <>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 lg:p-8" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="rounded-2xl w-full max-w-3xl h-[85vh] flex flex-col overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>

          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-6 py-4 flex-shrink-0" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                {question.is_featured && <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25 whitespace-nowrap"><i className="ri-star-fill text-[9px]" />FEATURED</span>}
                {question.is_solved && <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)", color: "var(--color-success)" }}><i className="ri-checkbox-circle-fill" />SOLVED</span>}
                {question.is_locked && <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-ink-muted)" }}><i className="ri-lock-line" />LOCKED</span>}
                {isDuplicate && <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[var(--color-info)]/15 text-[var(--color-info)] border border-[var(--color-info)]/25 whitespace-nowrap"><i className="ri-links-line" />DUPLICATE</span>}
                {question.tags.map((tag) => <span key={tag} className="text-[9px] px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "var(--color-ink-muted)" }}>{tag}</span>)}
              </div>
              <h2 className="font-bold text-lg leading-snug" style={{ color: "var(--color-ink)" }}>{question.title}</h2>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <UserMiniProfile displayName={question.display_name ?? "Anonymous"} userId={question.user_id}>
                  <span className="text-xs transition-colors cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>{question.display_name ?? "Anonymous"}</span>
                </UserMiniProfile>
                <ContributorTierBadge userId={question.user_id} compact />
                <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>·</span>
                <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{timeAgo(question.created_at)}</span>
                {(question as CommunityQuestion & { edited_at?: string }).edited_at && <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>(edited)</span>}
                {/* Mute button for mods — on question author */}
                {canModerate && question.user_id && !question.id.startsWith("seed-") && (
                  <button
                    onClick={() => setMuteTarget({ userId: question.user_id!, displayName: question.display_name ?? "User" })}
                    className="flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded-full border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)]/50 hover:text-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <i className="ri-volume-mute-line text-[9px]" />Mute
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {/* Share link button */}
              {!question.id.startsWith("seed-") && !question.id.startsWith("help-") && (
                <button
                  onClick={handleShareQuestion}
                  title="Copy shareable link"
                  className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer whitespace-nowrap"
                  style={shareLinkCopied ? { background: "color-mix(in srgb, var(--color-success) 12%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 30%, transparent)", color: "var(--color-success)" } : { background: "transparent", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className={`text-xs ${shareLinkCopied ? "ri-checkbox-circle-line" : "ri-share-line"}`} />
                  {shareLinkCopied ? "Copied!" : "Share"}
                </button>
              )}
              {user?.id === question.user_id && !question.id.startsWith("seed-") && canEdit(question.created_at) && (
                <button onClick={() => setEditingQuestion((v) => !v)} title="Edit your question" className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}>
                  <i className="ri-edit-line text-sm" />
                </button>
              )}
              {canModerate && (
                <div className="flex items-center gap-1">
                  <button onClick={() => setMarkingDuplicate(true)} title="Mark as duplicate" className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-info)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}><i className="ri-links-line text-sm" /></button>
                  <button onClick={handleLockThread} title="Lock thread" className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-warning)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}><i className="ri-lock-line text-sm" /></button>
                  <button onClick={() => setModDeleteTarget({ id: question.id, type: "question", userId: question.user_id, displayName: question.display_name ?? "User" })} title="Remove post" className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/10 text-white/30 hover:text-[var(--color-danger)] transition-colors cursor-pointer"><i className="ri-delete-bin-line text-sm" /></button>
                </div>
              )}
              <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer" style={{ color: "var(--color-ink-muted)" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}><i className="ri-close-line" /></button>
            </div>
          </div>

          <div className="overflow-y-auto flex-1 min-h-0 p-6 flex flex-col gap-5">

            {/* Duplicate banner */}
            {isDuplicate && duplicateRef && (
              <div className="flex items-start gap-3 px-4 py-3 bg-[var(--color-info)]/8 border border-[var(--color-info)]/20 rounded-xl">
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-links-line text-[var(--color-info)] text-sm" /></div>
                <div>
                  <p className="text-xs font-bold text-[var(--color-info)] mb-0.5">This question has been marked as a duplicate</p>
                  <p className="text-xs text-white/40">Original: <span className="text-[var(--color-info)]/70">{duplicateRef}</span></p>
                </div>
              </div>
            )}

            {/* Locked banner */}
            {question.is_locked && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0"><i className="ri-lock-line text-white/40 text-sm" /></div>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>This thread is locked. No new comments can be added.</p>
              </div>
            )}

            {/* Question body */}
            <div className="rounded-xl p-5" style={{ background: "color-mix(in srgb, var(--color-learn) 4%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
              {editingQuestion ? (
                <div className="flex flex-col gap-3">
                  <textarea value={editQuestionBody} onChange={(e) => setEditQuestionBody(e.target.value.slice(0, 2000))} rows={6} className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
                  <div className="flex gap-2">
                    <button onClick={() => setEditingQuestion(false)} className="px-4 py-2 rounded-xl text-sm cursor-pointer whitespace-nowrap" style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
                    <button onClick={handleEditQuestion} disabled={!editQuestionBody.trim()} className="px-4 py-2 rounded-xl bg-[#f97316]/20 border border-[#f97316]/30 text-sm text-[#f97316] font-bold hover:bg-[#f97316]/30 cursor-pointer disabled:opacity-40 whitespace-nowrap">Save Changes</button>
                  </div>
                </div>
              ) : (
                <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: "var(--color-ink)" }}>{question.body}</p>
              )}

              {/* Attached build card */}
              {attachedSystem && <AttachedBuildCard system={attachedSystem} />}

              {/* Photo grid with lightbox */}
              {questionPhotos.length > 0 && (
                <div className={`grid gap-2 mt-4 ${questionPhotos.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                  {questionPhotos.map((url, i) => (
                    <button
                      key={i}
                      onClick={() => openLightbox(questionPhotos, i)}
                      className="block rounded-xl overflow-hidden aspect-video cursor-zoom-in relative group" style={{ background: "var(--color-surface-muted)" }}
                    >
                      <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                        <div className="w-8 h-8 flex items-center justify-center rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                          <i className="ri-zoom-in-line text-white text-sm" />
                        </div>
                      </div>
                      {i === questionPhotos.length - 1 && questionPhotos.length > 2 && (
                        <div className="absolute bottom-2 right-2 text-[10px] font-bold text-white bg-black/60 px-1.5 py-0.5 rounded-full">
                          {questionPhotos.length} photos
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-3 mt-4 pt-4 flex-wrap" style={{ borderTop: "1px solid var(--color-border)" }}>
                <button
                  onClick={handleQuestionUpvote}
                  disabled={!user || questionVoted || question.id.startsWith("seed-")}
                  className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all cursor-pointer whitespace-nowrap disabled:cursor-not-allowed"
                  style={questionVoted ? { background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 30%, transparent)", color: "var(--color-warning)" } : { background: "transparent", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className={`ri-arrow-up-line text-xs ${questionVoted ? "text-[#f97316]" : ""}`} />{questionUpvotes} votes
                </button>
                <span className="flex items-center gap-1.5 text-xs" style={{ color: "var(--color-ink-muted)" }}><i className="ri-chat-3-line" />{question.answer_count} answers</span>
                <div className="ml-auto flex items-center gap-2">
                  <SubscribeButton questionId={question.id} />
                  {!question.id.startsWith("seed-") && <FlagButton targetId={question.id} targetType="question" currentFlagCount={(question as CommunityQuestion & { flag_count?: number }).flag_count ?? 0} />}
                </div>
              </div>

              {/* Reactions on question */}
              <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--color-border)" }}>
                <ReactionBar
                  targetId={question.id}
                  targetType="question"
                  reactions={question.reactions ?? {}}
                />
              </div>
            </div>

            {/* AI Suggestion */}
            <div className="border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/5 flex flex-col">
              <button onClick={() => setAiCollapsed((v) => !v)} className="flex items-center gap-2 px-4 py-2.5 w-full text-left cursor-pointer hover:bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/5 transition-colors rounded-t-xl">
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0"><i className="ri-sparkling-line text-[var(--color-warning)] text-sm" /></div>
                <span className="text-xs font-bold text-[var(--color-warning)] flex-1">Suggested Answer <span className="font-normal text-[var(--color-warning)]/50 text-[10px]">· based on your tags</span></span>
                {aiVote === "agree" && <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }}><i className="ri-thumb-up-fill text-[10px]" />Agreed</span>}
                {aiVote === "disagree" && <span className="flex items-center gap-1 text-[10px] font-bold text-[var(--color-danger)] bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20 px-2 py-0.5 rounded-full whitespace-nowrap"><i className="ri-thumb-down-fill text-[10px]" />Disagreed</span>}
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0"><i className={`${aiCollapsed ? "ri-arrow-down-s-line" : "ri-arrow-up-s-line"} text-[var(--color-warning)]/60 text-sm`} /></div>
              </button>
              {!aiCollapsed && (
                <div className="px-5 py-4 flex flex-col gap-4 border-t border-[color-mix(in_srgb,var(--color-warning)_15%,transparent)]">
                  <p className="text-sm text-white/60 leading-relaxed whitespace-pre-wrap">{aiSuggestion}</p>
                  {user && !question.id.startsWith("seed-") && (
                    <div className="flex items-center gap-3 pt-1 border-t border-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]">
                      <span className="text-[11px] text-white/30 font-medium">Does this answer help?</span>
                      <button onClick={() => { setAiVote("agree"); setAnswerBody(aiSuggestion); }} className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition-all cursor-pointer whitespace-nowrap ${aiVote === "agree" ? "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]" : "border-white/10 text-white/40 hover:border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] hover:text-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]"}`}><i className="ri-thumb-up-line text-xs" />Agree</button>
                      <button onClick={() => { setAiVote("disagree"); setAnswerBody(aiSuggestion); setTimeout(() => commentBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 100); }} className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition-all cursor-pointer whitespace-nowrap ${aiVote === "disagree" ? "bg-[var(--color-danger)]/15 border-[var(--color-danger)]/30 text-[var(--color-danger)]" : "border-white/10 text-white/40 hover:border-[var(--color-danger)]/30 hover:text-[var(--color-danger)] hover:bg-[var(--color-danger)]/8"}`}><i className="ri-thumb-down-line text-xs" />Disagree</button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Answers */}
            <div>
              <p className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>{topLevelAnswers.length} Comment{topLevelAnswers.length !== 1 ? "s" : ""}</p>
              {loading ? (
                <div className="flex items-center justify-center py-8"><div className="w-5 h-5 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" /></div>
              ) : sortedAnswers.length === 0 ? (
                <div className="text-center py-8 rounded-xl" style={{ border: "1px solid rgba(45,106,79,0.12)" }}><p className="text-sm" style={{ color: "var(--color-ink-faint)" }}>No comments yet — be the first to help!</p></div>
              ) : (
                <div className="flex flex-col gap-3">
                  {sortedAnswers.map((ans) => {
                    const upvoteCount = localUpvotes[ans.id] ?? ans.upvotes;
                    const hasVoted = votedAnswers.has(ans.id);
                    const isOwner = user?.id === ans.user_id;
                    const replies = getReplies(ans.id);
                    const isEditing = editingAnswerId === ans.id;
                    const stats = ans.user_id ? contributorStats[ans.user_id] : null;
                    const badge = stats ? getContributorBadge(stats) : null;

                    return (
                      <div key={ans.id} className="rounded-xl p-4" style={ans.is_best_answer ? { background: "color-mix(in srgb, var(--color-success) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" } : ans.is_op_answer ? { background: "rgba(249,115,22,0.05)", border: "1px solid rgba(249,115,22,0.15)" } : { background: "color-mix(in srgb, var(--color-learn) 4%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                        {/* Author row */}
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-ink)" }}>{(ans.display_name ?? "A").slice(0, 2).toUpperCase()}</div>
                          <div className="flex-1 min-w-0 flex items-center gap-1.5 flex-wrap">
                            <UserMiniProfile displayName={ans.display_name ?? "Anonymous"} userId={ans.user_id}>
                              <span className="text-xs font-semibold transition-colors cursor-pointer" style={{ color: "var(--color-ink)" }}>{ans.display_name ?? "Anonymous"}</span>
                            </UserMiniProfile>
                            {/* Contributor tier badge */}
                            <ContributorTierBadge userId={ans.user_id} compact />
                            {/* Top contributor badge */}
                            {badge && (
                              <span className="flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full border whitespace-nowrap" style={{ color: badge.color, borderColor: `${badge.color}30`, backgroundColor: `${badge.color}10` }}>
                                <i className={`${badge.icon} text-[9px]`} />{badge.label}
                              </span>
                            )}
                            {/* Verified expert badge */}
                            {ans.user_id && (
                              <ExpertBadge userId={ans.user_id} compact />
                            )}
                            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{timeAgo(ans.created_at)}</span>
                            {ans.edited_at && <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>(edited)</span>}
                            {/* Mute button for mods */}
                            {canModerate && ans.user_id && !question.id.startsWith("seed-") && (
                              <button
                                onClick={() => setMuteTarget({ userId: ans.user_id!, displayName: ans.display_name ?? "User" })}
                                className="flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full border border-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)]/40 hover:text-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <i className="ri-volume-mute-line text-[9px]" />Mute
                              </button>
                            )}
                          </div>
                          {ans.is_best_answer && <span className="flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }}><i className="ri-checkbox-circle-fill" />BEST</span>}
                          {ans.is_op_answer && !ans.is_best_answer && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/20 whitespace-nowrap">OP</span>}
                        </div>

                        {isEditing ? (
                          <div className="pl-9 flex flex-col gap-2">
                            <textarea value={editBody} onChange={(e) => setEditBody(e.target.value.slice(0, 2000))} rows={3} className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none resize-none" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
                            <div className="flex gap-2">
                              <button onClick={() => setEditingAnswerId(null)} className="px-3 py-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap" style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
                              <button onClick={() => handleEditAnswer(ans.id)} className="px-3 py-1.5 rounded-lg bg-[#f97316]/20 border border-[#f97316]/30 text-xs text-[#f97316] font-bold cursor-pointer whitespace-nowrap">Save</button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap pl-9" style={{ color: "var(--color-ink)" }}>{ans.body}</p>
                        )}

                        {/* Reactions on answer */}
                        <div className="pl-9 mt-2">
                          <ReactionBar
                            targetId={ans.id}
                            targetType="answer"
                            reactions={ans.reactions ?? {}}
                            compact
                          />
                        </div>

                        <div className="flex items-center gap-3 mt-2 pl-9 flex-wrap">
                          <button onClick={() => handleUpvote(ans)} disabled={!user || hasVoted} className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all cursor-pointer whitespace-nowrap disabled:cursor-not-allowed" style={hasVoted ? { background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 30%, transparent)", color: "var(--color-warning)" } : { background: "transparent", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                            <i className={`ri-arrow-up-line text-xs ${hasVoted ? "text-[#f97316]" : ""}`} />{upvoteCount}
                          </button>
                          {/* Copy answer link */}
                          {!question.id.startsWith("seed-") && !question.id.startsWith("help-") && !ans.id.startsWith("ans-") && (
                            <CopyAnswerLink questionId={question.id} answerId={ans.id} />
                          )}
                          {user && !question.is_locked && !question.id.startsWith("seed-") && (
                            <button onClick={() => { setReplyingTo(replyingTo === ans.id ? null : ans.id); setReplyBody(""); }} className="flex items-center gap-1 text-[10px] transition-colors cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-reply-line" />Reply
                            </button>
                          )}
                          {(canModerate || question.user_id === user?.id) && !ans.is_best_answer && !question.id.startsWith("seed-") && (
                            <button onClick={() => handleMarkBest(ans.id)} className="flex items-center gap-1 text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap" style={{ color: "var(--color-success)" }}>
                              <i className="ri-checkbox-circle-line" />Mark as Best
                            </button>
                          )}
                          {isOwner && canEdit(ans.created_at) && !question.id.startsWith("seed-") && (
                            <button onClick={() => { setEditingAnswerId(ans.id); setEditBody(ans.body); }} className="flex items-center gap-1 text-[10px] transition-colors cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-edit-line" />Edit
                            </button>
                          )}
                          {isOwner && !question.id.startsWith("seed-") && (
                            <button onClick={() => handleDeleteOwnAnswer(ans.id)} className="flex items-center gap-1 text-[10px] transition-colors cursor-pointer whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-delete-bin-line" />Delete
                            </button>
                          )}
                          {canModerate && !question.id.startsWith("seed-") && (
                            <button onClick={() => setModDeleteTarget({ id: ans.id, type: "answer", userId: ans.user_id, displayName: ans.display_name ?? "User" })} className="flex items-center gap-1 text-[10px] text-[var(--color-danger)]/40 hover:text-[var(--color-danger)] transition-colors cursor-pointer whitespace-nowrap ml-auto">
                              <i className="ri-shield-cross-line" />Mod Remove
                            </button>
                          )}
                          {!question.id.startsWith("seed-") && (
                            <div className={canModerate ? "" : "ml-auto"}>
                              <FlagButton targetId={ans.id} targetType="answer" currentFlagCount={ans.flag_count ?? 0} />
                            </div>
                          )}
                        </div>

                        {/* Reply box */}
                        {replyingTo === ans.id && (
                          <div className="mt-3 pl-9 flex flex-col gap-2">
                            <textarea value={replyBody} onChange={(e) => { setReplyBody(e.target.value.slice(0, 1000)); setReplyViolations([]); }} placeholder="Write a reply..." rows={2} className="w-full rounded-lg px-3 py-2 text-xs focus:outline-none resize-none" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
                            <ContentViolationBanner violations={replyViolations} />
                            <div className="flex gap-2">
                              <button onClick={() => setReplyingTo(null)} className="px-3 py-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap" style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
                              <button onClick={() => handleSubmitReply(ans.id)} disabled={!replyBody.trim()} className="px-3 py-1.5 rounded-lg bg-[#f97316]/20 border border-[#f97316]/30 text-xs text-[#f97316] font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap">Reply</button>
                            </div>
                          </div>
                        )}

                        {/* Nested replies */}
                        {replies.length > 0 && (
                          <div className="mt-3 pl-9 flex flex-col gap-2 ml-9" style={{ borderLeft: "2px solid var(--color-border)" }}>
                            {replies.map((reply) => (
                              <div key={reply.id} className="pl-3 py-2">
                                <div className="flex items-center gap-2 mb-1">
                                  <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>{(reply.display_name ?? "A").slice(0, 2).toUpperCase()}</div>
                                  <UserMiniProfile displayName={reply.display_name ?? "Anonymous"} userId={reply.user_id}>
                                    <span className="text-[10px] font-semibold text-white/50 hover:text-white/70 transition-colors cursor-pointer">{reply.display_name ?? "Anonymous"}</span>
                                  </UserMiniProfile>
                                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{timeAgo(reply.created_at)}</span>
                                </div>
                                <p className="text-xs leading-relaxed pl-7" style={{ color: "var(--color-ink-muted)" }}>{reply.body}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Related questions strip */}
            {!question.id.startsWith("seed-") && !question.id.startsWith("help-") && question.tags.length > 0 && (
              <RelatedQuestionsStrip questionId={question.id} tags={question.tags} onClose={onClose} />
            )}

            {/* People Also Asked */}
            {allQuestions.length > 0 && (
              <PeopleAlsoAsked
                currentQuestion={question}
                allQuestions={allQuestions}
                onSelect={(q) => { onClose(); setTimeout(() => window.dispatchEvent(new CustomEvent("open-community-question", { detail: { id: q.id, question: q } })), 100); }}
              />
            )}

            {/* Answer form */}
            {user && !question.id.startsWith("seed-") && !question.is_locked && isSuspended ? (
              <div className="text-center py-4 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]">
                <p className="text-[var(--color-danger)]/70 text-sm flex items-center justify-center gap-2">
                  <i className="ri-forbid-line" />Your account is currently suspended. You cannot post comments.
                </p>
              </div>
            ) : user && !question.id.startsWith("seed-") && !question.is_locked ? (
              <div ref={commentBoxRef}>
                <p className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Add a Comment</p>
                <textarea value={answerBody} onChange={(e) => { setAnswerBody(e.target.value.slice(0, 2000)); setAnswerViolations([]); }} placeholder="Share what you know. Be specific and helpful." rows={4} className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none mb-3" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <ContentViolationBanner violations={answerViolations} />
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{answerBody.length}/2000</span>
                  <button onClick={handleSubmitAnswer} disabled={submitting || !answerBody.trim()} className="flex items-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white font-bold px-5 py-2.5 rounded-xl transition-colors cursor-pointer text-sm disabled:opacity-50 whitespace-nowrap">
                    {submitting ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Posting...</> : <><i className="ri-send-plane-line" />Post Comment</>}
                  </button>
                </div>
              </div>
            ) : !user ? (
              <GuestPrompt
                action="comment and upvote"
                benefit="Join the community — ask questions, share answers, and build your reputation with real DIY builders."
                context="card"
                icon="ri-chat-3-line"
                color="#f97316"
              />
            ) : question.is_locked ? (
              <div className="text-center py-4 rounded-xl" style={{ border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)" }}><p className="text-sm flex items-center justify-center gap-2" style={{ color: "var(--color-ink-faint)" }}><i className="ri-lock-line" />This thread is locked</p></div>
            ) : null}
          </div>
        </div>

        {/* Mod delete modal */}
        {modDeleteTarget && (
          <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="rounded-2xl w-full max-w-md p-6 flex flex-col gap-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Remove {modDeleteTarget.type} &amp; notify {modDeleteTarget.displayName}</p>
                <button onClick={() => setModDeleteTarget(null)} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}><i className="ri-close-line" /></button>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Reason</p>
                <div className="flex flex-wrap gap-1.5">
                  {MOD_REASONS.map((r) => (
                    <button key={r.value} onClick={() => setModReason(r.value)} className={`text-xs px-2.5 py-1 rounded-full border transition-colors cursor-pointer whitespace-nowrap ${modReason === r.value ? "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_40%,transparent)] text-[var(--color-danger)]" : ""}`} style={modReason !== r.value ? { border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "var(--color-ink-muted)" } : {}}>{r.label}</button>
                  ))}
                </div>
              </div>
              <textarea value={modMessage} onChange={(e) => setModMessage(e.target.value.slice(0, 500))} placeholder="Explain to the user why this was removed..." rows={4} className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
              <div className="flex gap-2">
                <button onClick={() => setModDeleteTarget(null)} className="flex-1 py-2.5 rounded-xl text-sm cursor-pointer whitespace-nowrap" style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
                <button onClick={handleModDelete} disabled={modDeleting} className="flex-1 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] text-sm text-[var(--color-danger)] font-bold hover:bg-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] cursor-pointer disabled:opacity-40 whitespace-nowrap">
                  {modDeleting ? "Removing..." : "Remove & Notify"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mark duplicate modal */}
        {markingDuplicate && (
          <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="rounded-2xl w-full max-w-md p-6 flex flex-col gap-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Mark as Duplicate</p>
              <input value={duplicateUrl} onChange={(e) => setDuplicateUrl(e.target.value)} placeholder="Paste the URL or title of the original question..." className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }} />
              <div className="flex gap-2">
                <button onClick={() => setMarkingDuplicate(false)} className="flex-1 py-2.5 rounded-xl text-sm cursor-pointer whitespace-nowrap" style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}>Cancel</button>
                <button onClick={handleMarkDuplicate} disabled={!duplicateUrl.trim()} className="flex-1 py-2.5 rounded-xl bg-[var(--color-info)]/20 border border-[var(--color-info)]/30 text-sm text-[var(--color-info)] font-bold hover:bg-[var(--color-info)]/30 cursor-pointer disabled:opacity-40 whitespace-nowrap">Mark Duplicate</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Photo lightbox — rendered outside modal stack */}
      {lightboxPhotos.length > 0 && (
        <PhotoLightbox
          photos={lightboxPhotos}
          initialIndex={lightboxIndex}
          currentIndex={lightboxIndex}
          onNavigate={setLightboxIndex}
          onClose={() => setLightboxPhotos([])}
        />
      )}

      {/* Mute modal */}
      {muteTarget && (
        <MuteModal
          targetUserId={muteTarget.userId}
          targetDisplayName={muteTarget.displayName}
          onClose={() => setMuteTarget(null)}
          onMuted={() => setMuteTarget(null)}
        />
      )}
    </>
  );
}
