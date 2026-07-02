import { useState, useRef, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem } from "@/lib/systemData";
import { screenContent } from "@/lib/contentScreening";
import ContentViolationBanner from "@/pages/community/components/ContentViolationBanner";
import SimilarQuestionsPanel from "@/pages/community/components/SimilarQuestionsPanel";
import AttachedBuildCard from "@/pages/community/components/AttachedBuildCard";
import type { CommunityQuestion } from "@/pages/community/page";
import { useEscClose } from "@/hooks/useEscClose";
import { loadBuildPhotos } from "@/lib/buildPhotos";
import type { BuildPhoto } from "@/lib/buildPhotos";
import WattModalIntroChip from "@/components/feature/watt/WattModalIntroChip";
import { useSpellingAssist } from "@/lib/spellingAssist";

const PRESET_TAGS = ["Battery", "Solar Panels", "MPPT", "Inverter", "DC-DC", "Wiring", "Build & Install", "Van", "Cabin", "Marine", "Sizing", "Troubleshooting", "Lithium", "AGM", "General"];
const MAX_PHOTOS = 4;
const MAX_FILE_MB = 8;
const MAX_CUSTOM_TAGS = 2;
const TAG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9\- ]{0,19}$/;

const QUESTION_TEMPLATES = [
  {
    id: "sizing",
    label: "Sizing Question",
    icon: "ri-ruler-line",
    color: "var(--color-warning)",
    tags: ["Sizing"],
    body: `My system setup:\n- Vehicle/install type: (van / cabin / boat / home)\n- System voltage: (12V / 24V)\n- Battery type & capacity: (e.g. 200Ah LiFePO4)\n- Solar panels: (e.g. 2x 200W)\n- MPPT charger: (e.g. Victron 100/50)\n\nWhat I'm trying to figure out:\n\n\nWhat I've already tried or calculated:\n`,
  },
  {
    id: "troubleshooting",
    label: "Troubleshooting",
    icon: "ri-tools-line",
    color: "#ef4444",
    tags: ["Troubleshooting"],
    body: `The problem I'm experiencing:\n\n\nMy system setup:\n- System voltage: (12V / 24V)\n- Battery type & capacity:\n- Charger / MPPT / DC-DC model:\n\nWhen does it happen:\n\n\nWhat I've already checked or tried:\n\n\nAny error codes or warning lights:\n`,
  },
  {
    id: "product",
    label: "Product Recommendation",
    icon: "ri-shopping-bag-line",
    color: "var(--color-success)",
    tags: ["General"],
    body: `What I'm looking for:\n\n\nMy system:\n- System voltage: (12V / 24V)\n- Battery type:\n- Use case: (van / cabin / boat)\n\nMy budget: $\n\nBrands I've already looked at:\n\n\nWhat matters most to me (price / quality / brand support / size):\n`,
  },
  {
    id: "build",
    label: "Build & Install",
    icon: "ri-hammer-line",
    color: "var(--color-build)",
    tags: ["Build & Install"],
    body: `What I'm trying to install or build:\n\n\nMy rig type: (van / cabin / boat / shed)\nBuild phase: (planning / battery / solar / distribution / commissioning)\n\nMy system:\n- System voltage: (12V / 24V)\n- Battery type & capacity:\n- Solar panels:\n\nWhat I'm stuck on or need advice about:\n\n\nWhat I've already done or tried:\n`,
  },
  {
    id: "wiring",
    label: "Wiring / Install",
    icon: "ri-plug-line",
    color: "#38bdf8",
    tags: ["Wiring"],
    body: `What I'm trying to wire up:\n\n\nMy system voltage: (12V / 24V)\n\nComponents involved:\n- Battery:\n- Charger / MPPT / DC-DC:\n- Inverter (if applicable):\n\nWhat I'm unsure about:\n\n\nI've attached a photo / diagram: (yes / no)\n`,
  },
];

const EXPERIENCE_SIGNALS = {
  brandNames: ["victron", "redarc", "renogy", "enerdrive", "battle born", "epoch", "ampere time", "jinko", "longi", "epever", "morningstar", "sterling", "growatt", "xantrex", "sunpower", "sunman", "trojan", "aims power"],
  negativeWords: ["failed", "broke", "broken", "warranty", "refund", "disappointed", "terrible", "awful", "rubbish", "garbage", "scam", "avoid", "worst", "useless", "defective", "faulty", "dead", "stopped working", "gave up", "returned"],
  positiveWords: ["impressed", "amazing", "excellent", "recommend", "love", "great product", "fantastic", "brilliant", "outstanding", "best purchase"],
  ownershipWords: ["my ", "i bought", "i own", "i have", "i purchased", "i installed", "i got", "we bought", "we have"],
  timeWords: ["after", "months", "weeks", "days", "years", "since", "ago", "last week", "last month"],
  resolutionWords: ["they replaced", "they refunded", "still waiting", "sorted", "resolved", "fixed", "no response", "ignored"],
};

function detectExperienceReport(text: string): { isExperience: boolean; confidence: number; hasBrand: boolean } {
  const lower = text.toLowerCase();
  let score = 0;
  const hasBrand = EXPERIENCE_SIGNALS.brandNames.some((b) => lower.includes(b));
  if (hasBrand) score += 2;
  if (EXPERIENCE_SIGNALS.negativeWords.some((w) => lower.includes(w))) score += 2;
  if (EXPERIENCE_SIGNALS.positiveWords.some((w) => lower.includes(w))) score += 1;
  if (EXPERIENCE_SIGNALS.ownershipWords.some((w) => lower.includes(w))) score += 1;
  if (EXPERIENCE_SIGNALS.timeWords.some((w) => lower.includes(w))) score += 1;
  if (EXPERIENCE_SIGNALS.resolutionWords.some((w) => lower.includes(w))) score += 2;
  return { isExperience: score >= 4, confidence: score, hasBrand };
}

function autoTitle(body: string): string {
  const first = body.split(/[\n.!?]/)[0].trim();
  if (first.length <= 100) return first || body.slice(0, 100);
  return first.slice(0, 97) + "...";
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
  onPosted?: (status: "pending" | "approved", title: string) => void;
  activeSystem: OffGridSystem | null;
  existingQuestions?: CommunityQuestion[];
  onViewQuestion?: (q: CommunityQuestion) => void;
}

export default function AskQuestionModal({ open, onClose, onSubmitted, onPosted, activeSystem, existingQuestions = [], onViewQuestion }: Props) {
  const { user, profile } = useAuth();
  const [body, setBody] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [violations, setViolations] = useState<ReturnType<typeof screenContent>["violations"]>([]);
  const [confirmedUnique, setConfirmedUnique] = useState(false);
  const [postCount, setPostCount] = useState<number | null>(null);
  const [rateLimitHit, setRateLimitHit] = useState(false);
  const [postsLast24h, setPostsLast24h] = useState(0);
  const [customTagInput, setCustomTagInput] = useState("");
  const [customTagError, setCustomTagError] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customTagInputRef = useRef<HTMLInputElement>(null);
  const [monthlyLimitHit, setMonthlyLimitHit] = useState(false);
  const [questionsThisMonth, setQuestionsThisMonth] = useState(0);
  const [attachBuild, setAttachBuild] = useState(false);
  const [experienceNudgeDismissed, setExperienceNudgeDismissed] = useState(false);
  const [buildPhotos, setBuildPhotos] = useState<BuildPhoto[]>([]);
  const [selectedBuildPhotoIds, setSelectedBuildPhotoIds] = useState<string[]>([]);
  const [loadingBuildPhotos, setLoadingBuildPhotos] = useState(false);

  // Spelling assistance
  const { suggestions: spellingSuggestions, applySuggestion } = useSpellingAssist(body, profile?.region ?? "au");

  const RATE_LIMIT = 5;
  const MONTHLY_FREE_LIMIT = 3;

  useEscClose(onClose, {
    enabled: open,
    confirmIfDirty: true,
    isDirty: body.trim().length > 0,
    confirmMessage: "You have an unsaved question. Are you sure you want to close?",
  });

  useEffect(() => {
    if (!open) {
      setBody(""); setSelectedTags([]); setPhotos([]); setPhotoPreviews([]); setViolations([]);
      setConfirmedUnique(false); setError(null); setRateLimitHit(false); setMonthlyLimitHit(false);
      setCustomTagInput(""); setCustomTagError(null); setExperienceNudgeDismissed(false);
      setBuildPhotos([]); setSelectedBuildPhotoIds([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !activeSystem || !user) return;
    setLoadingBuildPhotos(true);
    loadBuildPhotos(activeSystem.id).then((photos) => {
      setBuildPhotos(photos);
    }).finally(() => setLoadingBuildPhotos(false));
  }, [open, activeSystem?.id, user]);

  useEffect(() => {
    if (!user || !open) return;
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    Promise.all([
      supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "approved"),
      supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since24h),
      supabase.from("profiles").select("questions_this_month, questions_month_reset_at").eq("id", user.id).maybeSingle(),
    ]).then(([approvedRes, recentRes, profileRes]) => {
      setPostCount(approvedRes.count ?? 0);
      const recent = recentRes.count ?? 0;
      setPostsLast24h(recent);
      setRateLimitHit(recent >= RATE_LIMIT);

      const isPaidUser = ["builder", "traveller", "vanlifer", "fleet", "convoy", "outfitter", "installer", "admin"].includes(profile?.role ?? "");
      if (!isPaidUser && profileRes.data) {
        const pData = profileRes.data as { questions_this_month: number; questions_month_reset_at: string | null };
        const resetAt = pData.questions_month_reset_at ? new Date(pData.questions_month_reset_at) : null;
        const now = new Date();
        const isNewMonth = !resetAt || now.getFullYear() !== resetAt.getFullYear() || now.getMonth() !== resetAt.getMonth();
        const count = isNewMonth ? 0 : (pData.questions_this_month ?? 0);
        setQuestionsThisMonth(count);
        if (count >= MONTHLY_FREE_LIMIT) {
          setMonthlyLimitHit(true);
        }
      }
    });
  }, [user, open, profile?.role]);

  if (!open) return null;

  const isNewUser = postCount !== null && postCount < 3;
  const isPaidUser = ["builder", "traveller", "vanlifer", "fleet", "convoy", "outfitter", "installer", "admin"].includes(profile?.role ?? "");

  const applyTemplate = (tpl: typeof QUESTION_TEMPLATES[0]) => {
    setBody(tpl.body);
    setSelectedTemplate(tpl.id);
    tpl.tags.forEach((tag) => {
      if (!selectedTags.includes(tag) && selectedTags.length < 5) {
        setSelectedTags((prev) => [...prev, tag]);
      }
    });
  };

  if (monthlyLimitHit && !isPaidUser) {
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-t-2xl sm:rounded-2xl w-full max-w-md p-8 flex flex-col items-center gap-5 text-center">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-[#f97316]/15 border border-[#f97316]/25">
            <i className="ri-question-answer-line text-[#f97316] text-2xl" />
          </div>
          <div>
            <p className="font-bold text-base mb-1" style={{ color: "var(--color-ink)" }}>Monthly question limit reached</p>
            <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Free accounts can ask <strong style={{ color: "#3d5a40" }}>{MONTHLY_FREE_LIMIT} questions per month</strong>. You&apos;ve used all {MONTHLY_FREE_LIMIT} this month.
            </p>
            <p className="text-xs mt-2" style={{ color: "var(--color-ink-faint)" }}>Your limit resets at the start of next month.</p>
          </div>
          <div className="w-full rounded-xl p-4 text-left" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)" }}>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>You can still</p>
            <div className="flex flex-col gap-2">
              {[
                { icon: "ri-search-line", text: "Search all existing questions" },
                { icon: "ri-chat-3-line", text: "Answer any question — unlimited" },
                { icon: "ri-arrow-up-line", text: "Upvote helpful answers" },
                { icon: "ri-notification-3-line", text: "Subscribe to threads" },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-2">
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                    <i className={`${item.icon} text-xs`} style={{ color: "var(--color-learn)" }} />
                  </div>
                  <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{item.text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="w-full rounded-xl p-4 text-left" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.2)" }}>
            <p className="text-xs font-bold text-[#f97316] mb-1">Upgrade to Convoy — $15/mo</p>
            <p className="text-[11px] leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>Unlimited questions, instant publish (no moderation queue), and the full community experience.</p>
            <a href="/pricing" onClick={onClose} className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white font-bold text-sm transition-colors cursor-pointer whitespace-nowrap">
              <i className="ri-arrow-right-line" />See Convoy Plan
            </a>
          </div>
          <button onClick={onClose} className="w-full py-2.5 rounded-xl font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "#6b7c6e" }}>
            Close
          </button>
        </div>
      </div>
    );
  }

  if (rateLimitHit) {
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="rounded-t-2xl sm:rounded-2xl w-full max-w-md p-8 flex flex-col items-center gap-4 text-center" style={{ background: "#faf8f4", border: "1px solid #d6cfc4" }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]">
            <i className="ri-time-line text-[var(--color-warning)] text-2xl" />
          </div>
          <div>
            <p className="font-bold text-base mb-1" style={{ color: "var(--color-ink)" }}>Daily limit reached</p>
            <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              You&apos;ve posted {postsLast24h} questions in the last 24 hours — the maximum is {RATE_LIMIT}. This keeps the community focused and high quality.
            </p>
            <p className="text-xs mt-2" style={{ color: "var(--color-ink-faint)" }}>Your limit resets 24 hours after your first post today.</p>
          </div>
          <button onClick={onClose} className="w-full py-3 rounded-xl font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "#6b7c6e" }}>
            Got it
          </button>
        </div>
      </div>
    );
  }

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 5 ? [...prev, tag] : prev);
  };

  const customTagCount = selectedTags.filter((t) => !PRESET_TAGS.includes(t)).length;

  const handleAddCustomTag = () => {
    const raw = customTagInput.trim();
    if (!raw) return;
    if (!TAG_REGEX.test(raw)) { setCustomTagError("Letters, numbers, hyphens only — max 20 chars"); return; }
    if (selectedTags.includes(raw)) { setCustomTagError("Tag already added"); return; }
    if (customTagCount >= MAX_CUSTOM_TAGS) { setCustomTagError(`Max ${MAX_CUSTOM_TAGS} custom tags`); return; }
    if (selectedTags.length >= 5) { setCustomTagError("Max 5 tags total"); return; }
    const { blocked } = screenContent(raw);
    if (blocked) { setCustomTagError("Tag contains disallowed content"); return; }
    setSelectedTags((prev) => [...prev, raw]);
    setCustomTagInput("");
    setCustomTagError(null);
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const remaining = MAX_PHOTOS - photos.length;
    const toAdd = files.slice(0, remaining).filter((f) => {
      if (f.size > MAX_FILE_MB * 1024 * 1024) { setError(`"${f.name}" is too large — max ${MAX_FILE_MB}MB`); return false; }
      return true;
    });
    setPhotos((prev) => [...prev, ...toAdd]);
    toAdd.forEach((f) => { const r = new FileReader(); r.onload = (ev) => setPhotoPreviews((prev) => [...prev, ev.target?.result as string]); r.readAsDataURL(f); });
    e.target.value = "";
  };

  const removePhoto = (i: number) => { setPhotos((prev) => prev.filter((_, idx) => idx !== i)); setPhotoPreviews((prev) => prev.filter((_, idx) => idx !== i)); };

  const uploadPhotos = async (): Promise<string[]> => {
    if (photos.length === 0) return [];
    const urls: string[] = [];
    for (let i = 0; i < photos.length; i++) {
      const file = photos[i];
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `community/${user!.id}/${Date.now()}-${i}.${ext}`;
      const { error: upErr } = await supabase.storage.from("community-photos").upload(path, file, { upsert: false });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("community-photos").getPublicUrl(path);
      urls.push(data.publicUrl);
      setUploadProgress(Math.round(((i + 1) / photos.length) * 100));
    }
    return urls;
  };

  const handleSubmit = async () => {
    if (!body.trim()) { setError("Write something first!"); return; }
    if (!user) { setError("You need to be signed in to post."); return; }

    const result = screenContent(body);
    if (result.blocked) { setViolations(result.violations); return; }
    setViolations([]);

    setSubmitting(true);
    setError(null);
    setUploadProgress(0);

    const timeoutId = setTimeout(() => {
      setSubmitting(false);
      setError("Request timed out — please try again.");
    }, 15000);

    try {
      const photoUrls = await uploadPhotos();
      const selectedBuildUrls = buildPhotos
        .filter((p) => selectedBuildPhotoIds.includes(p.id))
        .map((p) => p.publicUrl);
      const allPhotoUrls = [...photoUrls, ...selectedBuildUrls];

      const generatedTitle = autoTitle(body);
      const voltageVal = activeSystem?.voltage ? parseInt(String(activeSystem.voltage), 10) : null;
      const status = isNewUser ? "pending" : "approved";

      const attachedSystemPayload = attachBuild && activeSystem ? {
        id: activeSystem.id ?? "active",
        name: activeSystem.name,
        type: activeSystem.type ?? "van",
        voltage: typeof activeSystem.voltage === "number" ? activeSystem.voltage : parseInt(String(activeSystem.voltage), 10),
        battery_ah: (activeSystem as Record<string, unknown>).battery_ah,
        battery_chemistry: (activeSystem as Record<string, unknown>).battery_chemistry,
        solar_watts: (activeSystem as Record<string, unknown>).solar_watts,
        inverter: (activeSystem as Record<string, unknown>).inverter,
        mppt: (activeSystem as Record<string, unknown>).mppt,
        dc_dc: (activeSystem as Record<string, unknown>).dc_dc,
      } : null;

      const { error: err } = await supabase.from("community_questions").insert({
        user_id: user.id,
        display_name: profile?.display_name ?? user.email?.split("@")[0] ?? "Anonymous",
        title: generatedTitle,
        body: body.trim(),
        tags: selectedTags.length > 0 ? selectedTags : [],
        system_type: activeSystem?.type ?? null,
        voltage: Number.isNaN(voltageVal) ? null : voltageVal,
        photo_urls: allPhotoUrls,
        attached_system: attachedSystemPayload,
        status,
      });

      if (err) throw err;

      fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/unified-notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY}` },
        body: JSON.stringify({
          type: "new_community_question",
          questionId: "new", title: generatedTitle, body: body.trim(), tags: selectedTags,
          displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Anonymous",
          userId: user.id, status, systemType: activeSystem?.type ?? null,
          voltage: activeSystem?.voltage ? parseInt(String(activeSystem.voltage), 10) : null,
        }),
      }).catch(() => {/* silent */});

      if (!isPaidUser) {
        (async () => {
          try {
            const now = new Date();
            const { data: pData } = await supabase.from("profiles").select("questions_this_month, questions_month_reset_at").eq("id", user.id).maybeSingle();
            if (pData) {
              const pd = pData as { questions_this_month: number; questions_month_reset_at: string | null };
              const resetAt = pd.questions_month_reset_at ? new Date(pd.questions_month_reset_at) : null;
              const isNewMonth = !resetAt || now.getFullYear() !== resetAt.getFullYear() || now.getMonth() !== resetAt.getMonth();
              await supabase.from("profiles").update({
                questions_this_month: isNewMonth ? 1 : (pd.questions_this_month ?? 0) + 1,
                questions_month_reset_at: isNewMonth ? now.toISOString() : pd.questions_month_reset_at,
              }).eq("id", user.id);
            }
          } catch {/* silent */}
        })();
      }

      if (selectedTags.length > 0) {
        (async () => {
          try {
            await Promise.all(selectedTags.map(async (tag) => {
              const isPreset = PRESET_TAGS.includes(tag);
              await supabase.from("community_tags").upsert(
                { name: tag, usage_count: 1, is_preset: isPreset },
                { onConflict: "name", ignoreDuplicates: false }
              );
            }));
          } catch {/* silent */}
        })();
      }

      clearTimeout(timeoutId);
      const postedTitle = generatedTitle;
      const postedStatus = status;
      setBody(""); setSelectedTags([]); setPhotos([]); setPhotoPreviews([]);
      onSubmitted();
      onPosted?.(postedStatus, postedTitle);
      onClose();
    } catch (e: unknown) {
      clearTimeout(timeoutId);
      const msg = e instanceof Error ? e.message : (e as { message?: string })?.message ?? "Unknown error";
      setError(`Failed to post: ${msg}`);
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const displayName = profile?.display_name ?? user?.email?.split("@")[0] ?? "You";
  const initials = displayName.slice(0, 2).toUpperCase();
  const showSimilar = body.trim().split(/\s+/).length >= 4 && existingQuestions.length > 0;
  const wordCount = body.trim().split(/\s+/).length;
  const experienceDetection = wordCount >= 8 ? detectExperienceReport(body) : null;
  const showExperienceNudge = !experienceNudgeDismissed && experienceDetection?.isExperience === true;

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[95vh] overflow-y-auto" style={{ background: "#faf8f4", border: "1px solid #d6cfc4" }}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 sticky top-0 z-10" style={{ background: "var(--color-surface-subtle)", borderBottom: "1px solid var(--color-surface-border)" }}>
          <div className="flex items-center gap-3">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Ask the Community</p>
            {!isPaidUser && (
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold ${
                questionsThisMonth >= MONTHLY_FREE_LIMIT - 1 ? "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] text-[var(--color-warning)]" : ""
              }`} style={questionsThisMonth < MONTHLY_FREE_LIMIT - 1 ? { background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "#9aab9d" } : {}}>
                <i className="ri-question-answer-line text-[10px]" />
                {questionsThisMonth}/{MONTHLY_FREE_LIMIT} this month
              </div>
            )}
            {isPaidUser && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border bg-[#f97316]/8 border-[#f97316]/20 text-[10px] font-bold text-[#f97316]/60">
                <i className="ri-infinity-line text-[10px]" />Unlimited
              </div>
            )}
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {/* Modal intro chip */}
        <div className="px-5 pt-3">
          <WattModalIntroChip pagePath="/community" />
        </div>

        <div className="p-5 flex flex-col gap-4">

          {/* Question templates */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Start with a template</p>
            <div className="grid grid-cols-2 gap-1.5">
              {QUESTION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => applyTemplate(tpl)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    selectedTemplate === tpl.id ? "border-[#f97316]/40 bg-[#f97316]/10" : ""
                  }`}
                  style={selectedTemplate !== tpl.id ? { background: "color-mix(in srgb, var(--color-learn) 4%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 12%, transparent)" } : {}}
                >
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${tpl.color}15` }}>
                    <i className={`${tpl.icon} text-xs`} style={{ color: tpl.color }} />
                  </div>
                  <span className="text-xs font-semibold" style={{ color: "#3d5a40" }}>{tpl.label}</span>
                </button>
              ))}
            </div>
            {selectedTemplate && (
              <button onClick={() => { setSelectedTemplate(null); setBody(""); }} className="mt-1.5 text-[10px] transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                Clear template
              </button>
            )}
          </div>

          {/* Community guidelines reminder */}
          <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)" }}>
            <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className="ri-shield-check-line text-xs" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "#3d5a40" }}>Community Guidelines:</strong> No swearing, hate speech, personal contact info (phone/email), or external links. Keep it helpful and on-topic.
            </p>
          </div>

          {/* Author row */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#f97316]/20 border border-[#f97316]/30 flex items-center justify-center flex-shrink-0 text-xs font-bold text-[#f97316]">{initials}</div>
            <div>
              <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{displayName}</p>
              {activeSystem && <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}><i className="ri-stack-line mr-1" />{activeSystem.name} &middot; {activeSystem.voltage}V</p>}
            </div>
          </div>

          {/* Main text area */}
          <textarea
            value={body}
            onChange={(e) => { setBody(e.target.value.slice(0, 2000)); setViolations([]); }}
            placeholder={`What's your question? e.g. "Will 200Ah LiFePO4 be enough for a full-time van in winter?"`}
            rows={5}
            autoFocus
            className="w-full bg-transparent border-0 text-sm focus:outline-none resize-none leading-relaxed"
            style={{ color: "var(--color-ink)" }}
          />

          {/* Spelling assistance */}
          {spellingSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {spellingSuggestions.map((s) => (
                <div key={s.word} className="flex items-center gap-1.5 text-[10px]">
                  <span className="px-2 py-1 rounded-full border" style={{ background: "#fef3c7", borderColor: "#f59e0b40", color: "#b45309" }}>
                    <i className="ri-question-line mr-0.5" />{s.word}
                  </span>
                  {s.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => {
                        const corrected = applySuggestion(s.word, suggestion);
                        setBody(corrected);
                      }}
                      className="px-2 py-1 rounded-full border text-[10px] font-semibold cursor-pointer transition-colors"
                      style={{ background: "#ecfdf5", borderColor: "#05966930", color: "#059669" }}
                    >
                      {suggestion}
                    </button>
                  ))}
                  {s.isRegional && (
                    <span className="text-[9px]" style={{ color: "#9ca3af" }}>
                      ({s.region} spelling)
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Experience report nudge */}
          {showExperienceNudge && (
            <div className="flex items-start gap-3 px-3 py-3 rounded-xl" style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.2)" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(245,158,11,0.12)" }}>
                <i className="ri-star-smile-line text-sm" style={{ color: "#d97706" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold mb-0.5" style={{ color: "#92400e" }}>This looks like a product experience</p>
                <p className="text-[11px] leading-relaxed" style={{ color: "#78716c" }}>
                  Sharing a real experience with a product or brand? An <strong style={{ color: "#57534e" }}>Experience Report</strong> format helps others find it and feeds into the Buyers Guide — and gives brands a fair chance to respond.
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <button onClick={() => setExperienceNudgeDismissed(true)} className="text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ color: "#a8a29e" }}>
                    Keep as question
                  </button>
                  <span className="text-[10px]" style={{ color: "#d6d3d1" }}>&middot;</span>
                  <span className="text-[10px] italic" style={{ color: "#d97706" }}>Experience Report format coming soon</span>
                </div>
              </div>
              <button onClick={() => setExperienceNudgeDismissed(true)} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer flex-shrink-0" style={{ color: "#a8a29e" }}>
                <i className="ri-close-line text-xs" />
              </button>
            </div>
          )}

          {/* Similar questions panel */}
          {showSimilar && (
            <SimilarQuestionsPanel query={body} questions={existingQuestions} onSelect={(q) => { onClose(); onViewQuestion?.(q); }} />
          )}

          {/* Unique confirmation */}
          {showSimilar && existingQuestions.some(() => true) && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={confirmedUnique} onChange={(e) => setConfirmedUnique(e.target.checked)} className="w-4 h-4 rounded accent-[#f97316] cursor-pointer" />
              <span className="text-xs text-white/40">I&apos;ve checked the above and my question is different</span>
            </label>
          )}

          {/* Photo previews */}
          {photoPreviews.length > 0 && (
            <div className={`grid gap-2 ${photoPreviews.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
              {photoPreviews.map((src, i) => (
                <div key={i} className="relative rounded-xl overflow-hidden bg-white/5 aspect-video">
                  <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
                  <button onClick={() => removePhoto(i)} className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer">
                    <i className="ri-close-line text-xs" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-white/6" />

          {/* Tags */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Tags (up to 5)</p>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{selectedTags.length}/5 selected</span>
            </div>

            {selectedTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {selectedTags.map((tag) => (
                  <button key={tag} onClick={() => toggleTag(tag)} className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[#f97316]/20 border border-[#f97316]/40 text-[#f97316] cursor-pointer whitespace-nowrap hover:bg-[#f97316]/30 transition-colors">
                    {tag}
                    <i className="ri-close-line text-[10px]" />
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 mb-3">
              {PRESET_TAGS.filter((t) => !selectedTags.includes(t)).map((tag) => (
                <button key={tag} onClick={() => toggleTag(tag)} disabled={selectedTags.length >= 5} className="text-[11px] px-2.5 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed" style={{ border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "#6b7c6e" }}>
                  {tag}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <input ref={customTagInputRef} type="text" value={customTagInput} onChange={(e) => { setCustomTagInput(e.target.value.slice(0, 20)); setCustomTagError(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddCustomTag(); } }} placeholder="Add custom tag... (press Enter)" className="w-full rounded-lg px-3 py-1.5 text-xs focus:outline-none" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "#1c2b1e" }} />
              </div>
              <button onClick={handleAddCustomTag} disabled={!customTagInput.trim() || selectedTags.length >= 5 || customTagCount >= MAX_CUSTOM_TAGS} className="px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "#3d5a40" }}>
                Add
              </button>
            </div>
            {customTagError && <p className="text-[10px] text-[var(--color-danger)] mt-1">{customTagError}</p>}
            <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>Custom tags: letters, numbers, hyphens only &middot; max {MAX_CUSTOM_TAGS} custom per post</p>
          </div>

          {/* Attach active build */}
          {activeSystem && (
            <div className={`rounded-xl border transition-all ${attachBuild ? "border-[#f97316]/30 bg-[#f97316]/5" : "border-white/8 bg-white/3"}`}>
              <button onClick={() => setAttachBuild((v) => !v)} className="w-full flex items-center gap-3 px-4 py-3 cursor-pointer">
                <div className={`w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 transition-colors ${attachBuild ? "bg-[#f97316]/20" : "bg-white/5"}`}>
                  <i className={`ri-stack-line text-sm ${attachBuild ? "text-[#f97316]" : "text-white/40"}`} />
                </div>
                <div className="flex-1 text-left">
                  <p className={`text-xs font-bold ${attachBuild ? "text-[#f97316]" : "text-white/50"}`}>Attach My Rig</p>
                  <p className="text-[10px] text-white/30">{activeSystem.name} &middot; {activeSystem.voltage}V — helps responders see your setup</p>
                </div>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${attachBuild ? "border-[#f97316] bg-[#f97316]" : "border-white/20"}`}>
                  {attachBuild && <i className="ri-check-line text-white text-[10px]" />}
                </div>
              </button>
              {attachBuild && (
                <div className="px-4 pb-3">
                  <AttachedBuildCard system={{
                    id: activeSystem.id ?? "active",
                    name: activeSystem.name,
                    type: activeSystem.type ?? "van",
                    voltage: typeof activeSystem.voltage === "number" ? activeSystem.voltage : parseInt(String(activeSystem.voltage), 10),
                    battery_ah: (activeSystem as Record<string, unknown>).battery_ah as number | undefined,
                    battery_chemistry: (activeSystem as Record<string, unknown>).battery_chemistry as string | undefined,
                    solar_watts: (activeSystem as Record<string, unknown>).solar_watts as number | undefined,
                    inverter: (activeSystem as Record<string, unknown>).inverter as string | undefined,
                    mppt: (activeSystem as Record<string, unknown>).mppt as string | undefined,
                    dc_dc: (activeSystem as Record<string, unknown>).dc_dc as string | undefined,
                  }} />
                </div>
              )}
            </div>
          )}

          {/* Attach build support gallery photos */}
          {activeSystem && buildPhotos.length > 0 && (
            <div className="rounded-xl border overflow-hidden" style={{ background: "rgba(34,197,94,0.04)", borderColor: "rgba(34,197,94,0.2)" }}>
              <button onClick={() => setSelectedBuildPhotoIds((prev) => prev.length === 0 ? buildPhotos.map((p) => p.id) : [])} className="w-full flex items-center gap-3 px-4 py-3 cursor-pointer">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: selectedBuildPhotoIds.length > 0 ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.05)" }}>
                  <i className={`ri-image-2-line text-sm`} style={{ color: selectedBuildPhotoIds.length > 0 ? "var(--color-success)" : "rgba(255,255,255,0.4)" }} />
                </div>
                <div className="flex-1 text-left">
                  <p className="text-xs font-bold" style={{ color: selectedBuildPhotoIds.length > 0 ? "var(--color-success)" : "rgba(255,255,255,0.5)" }}>Attach build photos</p>
                  <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                    {buildPhotos.length} photo{buildPhotos.length !== 1 ? "s" : ""} in your support gallery — helps people diagnose remotely
                  </p>
                </div>
                {loadingBuildPhotos ? (
                  <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "rgba(255,255,255,0.3)" }} />
                ) : (
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all`} style={selectedBuildPhotoIds.length > 0 ? { borderColor: "var(--color-success)", background: "var(--color-success)" } : { borderColor: "rgba(255,255,255,0.2)" }}>
                    {selectedBuildPhotoIds.length > 0 && <i className="ri-check-line text-white text-[10px]" />}
                  </div>
                )}
              </button>

              {buildPhotos.length > 0 && (
                <div className="px-4 pb-3 flex gap-2 flex-wrap">
                  {buildPhotos.map((photo) => {
                    const selected = selectedBuildPhotoIds.includes(photo.id);
                    return (
                      <button key={photo.id} onClick={() => { setSelectedBuildPhotoIds((prev) => prev.includes(photo.id) ? prev.filter((id) => id !== photo.id) : [...prev, photo.id]); }} className="relative w-16 h-16 rounded-xl overflow-hidden cursor-pointer border-2 transition-all" style={{ borderColor: selected ? "var(--color-success)" : "transparent" }} title={photo.slotId.replace(/_/g, " ")}>
                        <img src={photo.publicUrl} alt={photo.slotId} className="w-full h-full object-cover" loading="lazy" />
                        {selected && (
                          <div className="absolute inset-0 flex items-center justify-center" style={{ background: "rgba(34,197,94,0.35)" }}>
                            <i className="ri-check-line text-white text-sm" />
                          </div>
                        )}
                        <div className="absolute bottom-0 inset-x-0 px-1 py-0.5 text-center" style={{ background: "color-mix(in srgb, #0000.5)" }}>
                          <span className="text-[7px] text-white font-semibold leading-none">
                            {photo.slotId.replace(/_/g, " ").split(" ").slice(0, 2).join(" ")}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              {selectedBuildPhotoIds.length > 0 && (
                <div className="px-4 pb-3">
                  <p className="text-[10px]" style={{ color: "rgba(34,197,94,0.7)" }}>
                    <i className="ri-check-double-line text-[10px]" /> {selectedBuildPhotoIds.length} photo{selectedBuildPhotoIds.length !== 1 ? "s" : ""} will be attached to this question
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Pending notice for new users */}
          {isNewUser && (
            <div className="flex items-start gap-2 px-3 py-2.5 bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl">
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-time-line text-[var(--color-warning)] text-xs" />
              </div>
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                <strong className="text-[var(--color-warning)]">New member:</strong> Your first 3 posts are reviewed before going live. You&apos;ll be able to see your post as &quot;Pending&quot; in the community while it awaits approval.
              </p>
            </div>
          )}

          {/* Violations */}
          <ContentViolationBanner violations={violations} />

          {/* General error */}
          {error && (
            <div className="flex items-center gap-2 px-3 py-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl text-xs text-[var(--color-danger)]">
              <i className="ri-error-warning-line flex-shrink-0" />{error}
            </div>
          )}

          {/* Upload progress */}
          {submitting && uploadProgress > 0 && uploadProgress < 100 && (
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1 rounded-full bg-white/8 overflow-hidden">
                <div className="h-full bg-[#f97316] rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
              <span className="text-[10px] text-white/30">Uploading {uploadProgress}%</span>
            </div>
          )}

          {/* Bottom action bar */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <button onClick={() => fileInputRef.current?.click()} disabled={photos.length >= MAX_PHOTOS} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed" style={{ border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "#6b7c6e" }}>
                <i className="ri-image-add-line text-sm" />Photo
                {photos.length > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#f97316]/20 text-[#f97316]">{photos.length}</span>}
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoSelect} />
              <span className="text-[10px] ml-1" style={{ color: "var(--color-ink-faint)" }}>{body.length}/2000</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap" style={{ border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: "#6b7c6e" }}>Cancel</button>
              <button
                onClick={handleSubmit}
                disabled={submitting || !body.trim() || (showSimilar && !confirmedUnique && existingQuestions.length > 0)}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white font-bold transition-colors cursor-pointer text-sm disabled:opacity-40 whitespace-nowrap"
              >
                {submitting ? <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Posting...</>
                  : isNewUser ? <><i className="ri-time-line text-sm" />Submit for Review</>
                  : <><i className="ri-send-plane-line text-sm" />Post</>
                }
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}