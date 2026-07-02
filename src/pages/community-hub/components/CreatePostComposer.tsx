import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { getActiveSystem } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ───────────────────────────────────────────────────────────────────
interface Props {
  open: boolean;
  onClose: () => void;
  onPosted: () => void;
  defaultType?: string;
  prefillTitle?: string;
  prefillBody?: string;
  prefillTags?: string[];
}

interface PostType {
  value: string;
  label: string;
  icon: string;
  color: string;
  desc: string;
  placeholderTitle: string;
  placeholderBody: string;
  labelTitle: string;
  labelBody: string;
}

interface PhotoFile {
  id: string;
  file: File;
  preview: string;
  caption: string;
}

interface AiReview {
  duplicateRisk: "low" | "medium" | "high";
  similarPosts: { title: string; id: string }[];
  titleSuggestion: string | null;
  suggestedTags: string[];
  audienceEstimate: number;
  toneCheck: "good" | "vague" | "heated";
  toneFeedback: string;
  aiInsight: string | null;
}

// ── Post Types (7 types, not 4) ──────────────────────────────────────────────
const POST_TYPES: PostType[] = [
  {
    value: "question",
    label: "Ask a Question",
    icon: "ri-questionnaire-line",
    color: "var(--color-learn)",
    desc: "Get answers from 2,400+ members. Attach your system for better replies.",
    placeholderTitle: "e.g. Should I wire my MPPT in series or parallel for a 24V system?",
    placeholderBody: "Describe your setup, what you've tried, and what you're stuck on. The more detail, the better the answers.",
    labelTitle: "Your Question",
    labelBody: "Details & Context",
  },
  {
    value: "build_update",
    label: "Build Update",
    icon: "ri-hammer-line",
    color: "var(--color-warning)",
    desc: "Share progress on your rig. Photos get 3x more engagement.",
    placeholderTitle: "e.g. Just installed my 600W array — here's the before/after",
    placeholderBody: "What did you do? What worked? What would you do differently? Share the real story.",
    labelTitle: "What Changed",
    labelBody: "The Story",
  },
  {
    value: "win",
    label: "Win / Milestone",
    icon: "ri-trophy-line",
    color: "var(--color-success)",
    desc: "Hit 100% health? First night off-grid? Celebrate with the community.",
    placeholderTitle: "e.g. First full week off-grid — zero generator use!",
    placeholderBody: "What milestone did you hit? How long did it take? What made it possible?",
    labelTitle: "The Milestone",
    labelBody: "How You Got Here",
  },
  {
    value: "lesson",
    label: "Lessons Learned",
    icon: "ri-error-warning-line",
    color: "var(--color-danger)",
    desc: "A mistake so others don't have to make it. The most valued content.",
    placeholderTitle: "e.g. I undersized my cable run and here's what happened",
    placeholderBody: "What did you do? What went wrong? What would you do differently? Be specific — it helps everyone.",
    labelTitle: "What Happened",
    labelBody: "What Went Wrong & What You'd Do Differently",
  },
  {
    value: "debate",
    label: "Start a Debate",
    icon: "ri-discuss-line",
    color: "var(--color-build)",
    desc: "Share a strong opinion. Change some minds. Keep it constructive.",
    placeholderTitle: "e.g. LiFePO4 is always worth the premium — change my mind.",
    placeholderBody: "Explain your position. Be specific — the more detail, the better the debate. Cite your experience.",
    labelTitle: "Your Position",
    labelBody: "Your Reasoning",
  },
  {
    value: "snapshot",
    label: "System Snapshot",
    icon: "ri-dashboard-line",
    color: "var(--color-build)",
    desc: "Share your system's current state. Health score, loads, weather.",
    placeholderTitle: "e.g. Running 94% health score heading into a cloudy week",
    placeholderBody: "What's your system doing right now? Any concerns or wins to share? Include your setup details.",
    labelTitle: "System Status",
    labelBody: "Details & Observations",
  },
  {
    value: "photo",
    label: "Photo Post",
    icon: "ri-image-line",
    color: "var(--color-community)",
    desc: "Show off your rig. Cable runs, panel arrays, van interiors.",
    placeholderTitle: "e.g. Finally got my cable management looking clean",
    placeholderBody: "Describe what's in the photo. What are you showing? Why does it matter? What would you do differently?",
    labelTitle: "Photo Title",
    labelBody: "What's In The Photo",
  },
];

const ALL_TAGS = [
  "Battery", "Solar", "MPPT", "Inverter", "Wiring", "DC-DC", "Monitoring",
  "Van", "Boat", "Cabin", "Lifestyle", "Gear", "LiFePO4", "AGM", "12V", "24V",
  "Victron", "Redarc", "Renogy", "Safety", "Upgrade", "Troubleshooting", "Planning",
  "Full-time", "Weekend", "Marine", "Off-grid", "Generator", "Alternator",
];

const DRAFT_KEY = "offgrid_post_draft";
const MAX_CHARS = 2000;
const MAX_PHOTOS = 4;

// ── Smart tag suggestions based on content ──────────────────────────────────
function suggestTags(title: string, body: string, systemType: string | null, voltage: number | null, chemistry: string | null): string[] {
  const text = `${title} ${body}`.toLowerCase();
  const suggestions: string[] = [];

  const keywordMap: Record<string, string[]> = {
    battery: ["Battery"], lifepo4: ["LiFePO4"], agm: ["AGM"], lithium: ["LiFePO4"],
    solar: ["Solar"], panel: ["Solar"], mppt: ["MPPT"], inverter: ["Inverter"],
    wiring: ["Wiring"], cable: ["Wiring"], "dc-dc": ["DC-DC"], charger: ["DC-DC"],
    monitor: ["Monitoring"], victron: ["Victron"], redarc: ["Redarc"], renogy: ["Renogy"],
    van: ["Van"], sprinter: ["Van"], boat: ["Boat"], marine: ["Marine"], cabin: ["Cabin"],
    safety: ["Safety"], upgrade: ["Upgrade"], troubleshoot: ["Troubleshooting"],
    "full-time": ["Full-time"], weekend: ["Weekend"], offgrid: ["Off-grid"],
    generator: ["Generator"], alternator: ["Alternator"],
  };

  Object.entries(keywordMap).forEach(([keyword, tags]) => {
    if (text.includes(keyword)) {
      tags.forEach((t) => { if (!suggestions.includes(t)) suggestions.push(t); });
    }
  });

  if (voltage === 12) suggestions.push("12V");
  if (voltage === 24) suggestions.push("24V");

  if (chemistry) suggestions.push(chemistry);
  if (systemType) {
    const map: Record<string, string> = { van: "Van", boat: "Boat", marine: "Marine", cabin: "Cabin" };
    if (map[systemType]) suggestions.push(map[systemType]);
  }

  return suggestions.slice(0, 5);
}

// ── Tone analysis (simple heuristic) ─────────────────────────────────────────
function analyzeTone(title: string, body: string): { tone: "good" | "vague" | "heated"; feedback: string } {
  const text = `${title} ${body}`.toLowerCase();
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  if (wordCount < 15) {
    return { tone: "vague", feedback: "Your post is quite short. Specific posts get 4x more helpful replies. Can you add more detail about your setup and what you've tried?" };
  }

  const heatedWords = ["stupid", "idiot", "terrible", "worst", "garbage", "scam", "never buy", "avoid"];
  const hasHeated = heatedWords.some((w) => text.includes(w));
  if (hasHeated) {
    return { tone: "heated", feedback: "Your post sounds a bit heated. The community responds best to constructive, specific feedback. Want to rephrase with more detail?" };
  }

  return { tone: "good", feedback: "Great tone! Your post is specific and constructive." };
}

// ── (mock helpers removed — real AI via edge function below) ─────────────────

// ── Component ─────────────────────────────────────────────────────────────────
export default function CreatePostComposer({ open, onClose, onPosted, defaultType = "", prefillTitle, prefillBody, prefillTags }: Props) {
  const { user, profile } = useAuth();
  const activeSystem = getActiveSystem();

  // ── State ──
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [postType, setPostType] = useState(""); // always start empty — user must pick
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [photos, setPhotos] = useState<PhotoFile[]>([]);
  const [attachSystem, setAttachSystem] = useState(!!activeSystem);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [aiReview, setAiReview] = useState<AiReview | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [showGuidelines, setShowGuidelines] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const typeMeta = POST_TYPES.find((t) => t.value === postType) ?? POST_TYPES[0];

  // ── Draft auto-save ──
  const saveDraft = useCallback(() => {
    const draft = { postType, title, body, selectedTags, photos: photos.map((p) => ({ caption: p.caption })), attachSystem, timestamp: Date.now() };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    setDraftSaved(true);
    setTimeout(() => setDraftSaved(false), 2000);
  }, [postType, title, body, selectedTags, photos, attachSystem]);

  useEffect(() => {
    if (!open) return;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(saveDraft, 3000);
    return () => { if (draftTimerRef.current) clearTimeout(draftTimerRef.current); };
  }, [title, body, selectedTags, photos, postType, attachSystem, open, saveDraft]);

  // ── Load draft on open ──
  useEffect(() => {
    if (!open) return;
    // Apply Watt prefill first
    if (prefillTitle || prefillBody) {
      if (prefillTitle) setTitle(prefillTitle);
      if (prefillBody) setBody(prefillBody);
      if (prefillTags?.length) setSelectedTags(prefillTags);
      if (defaultType) setPostType(defaultType);
      if (prefillTitle || prefillBody) setStep(2);
      return;
    }
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = safeParseJson(raw, null) as Record<string, unknown> | null;
      if (!draft) return;
      const age = Date.now() - ((draft.timestamp as number) ?? 0);
      if (age > 7 * 24 * 60 * 60 * 1000) { localStorage.removeItem(DRAFT_KEY); return; }
      if ((draft as any).title || (draft as any).body) {
        if ((draft as any).postType) setPostType((draft as any).postType);
        setTitle((draft as any).title ?? "");
        setBody((draft as any).body ?? "");
        setSelectedTags((draft as any).selectedTags ?? []);
        setAttachSystem((draft as any).attachSystem ?? !!activeSystem);
        if ((draft as any).postType && ((draft as any).title || (draft as any).body)) setStep(2);
      }
    } catch { /* ignore */ }
  }, [open, defaultType, activeSystem, prefillTitle, prefillBody, prefillTags]);

  // ── Reset on close ──
  useEffect(() => {
    if (!open) {
      setStep(1);
      setPostType(""); // always start with no type selected
      setTitle("");
      setBody("");
      setSelectedTags([]);
      setPhotos([]);
      setError("");
      setAiReview(null);
      setAttachSystem(!!activeSystem);
    }
  }, [open, defaultType, activeSystem]);

  // ── Smart tag suggestions ──
  const smartTags = suggestTags(title, body, activeSystem?.type ?? null, activeSystem?.voltage ?? null, activeSystem?.existingComponents?.battery?.chemistry ?? null);

  // ── Photo handling ──
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const remaining = MAX_PHOTOS - photos.length;
    const toAdd = Math.min(files.length, remaining);
    const newPhotos: PhotoFile[] = [];
    for (let i = 0; i < toAdd; i++) {
      const file = files[i];
      newPhotos.push({ id: `photo-${Date.now()}-${i}`, file, preview: URL.createObjectURL(file), caption: "" });
    }
    setPhotos((prev) => [...prev, ...newPhotos]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const p = prev.find((x) => x.id === id);
      if (p) URL.revokeObjectURL(p.preview);
      return prev.filter((x) => x.id !== id);
    });
  };

  const updateCaption = (id: string, caption: string) => {
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, caption } : p)));
  };

  // ── Tag handling ──
  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 5 ? [...prev, tag] : prev);
  };

  // ── AI Review — real edge function ──
  const runAiReview = useCallback(async () => {
    setAiLoading(true);
    setAiReview(null);
    try {
      const { data, error } = await supabase.functions.invoke("review-community-post", {
        body: {
          title,
          body,
          postType,
          tags: selectedTags,
          systemVoltage: activeSystem?.voltage ?? null,
          systemChemistry: activeSystem?.existingComponents?.battery?.chemistry ?? null,
          systemType: activeSystem?.type ?? null,
        },
      });
      if (error || !data) throw new Error("Review failed");
      setAiReview({
        duplicateRisk: data.duplicateRisk ?? "low",
        similarPosts: data.similarPosts ?? [],
        titleSuggestion: data.titleSuggestion ?? null,
        suggestedTags: (data.suggestedTags ?? []).filter((t: string) => !selectedTags.includes(t)),
        audienceEstimate: data.audienceEstimate ?? 800,
        toneCheck: data.toneCheck ?? "good",
        toneFeedback: data.toneFeedback ?? "Looks good!",
        aiInsight: data.aiInsight ?? null,
      });
    } catch {
      // Fallback: local heuristics if edge function fails
      const wordCount = `${title} ${body}`.split(/\s+/).filter(Boolean).length;
      const heatedWords = ["stupid", "idiot", "terrible", "worst", "garbage", "scam"];
      const hasHeated = heatedWords.some((w) => `${title} ${body}`.toLowerCase().includes(w));
      setAiReview({
        duplicateRisk: "low",
        similarPosts: [],
        titleSuggestion: null,
        suggestedTags: smartTags.filter((t) => !selectedTags.includes(t)).slice(0, 3),
        audienceEstimate: Math.min(600 + selectedTags.length * 150 + (postType === "question" ? 500 : 300), 2400),
        toneCheck: hasHeated ? "heated" : wordCount < 20 ? "vague" : "good",
        toneFeedback: hasHeated
          ? "Your post sounds a bit heated. The community responds best to constructive, specific feedback."
          : wordCount < 20
            ? "Your post is quite short. Specific posts get 4x more helpful replies."
            : "Great tone! Your post is specific and constructive.",
        aiInsight: null,
      });
    } finally {
      setAiLoading(false);
    }
  }, [title, body, postType, selectedTags, smartTags, activeSystem]);

  // ── Step navigation ──
  const canProceedToStep2 = !!postType; // must pick a type
  const canProceedToStep3 = title.trim().length >= 5 && body.trim().length >= 20;
  const canProceedToStep4 = canProceedToStep3;

  const goNext = () => {
    if (step === 1 && canProceedToStep2) setStep(2);
    else if (step === 2 && canProceedToStep3) { setStep(3); void runAiReview(); }
    else if (step === 3 && canProceedToStep4) setStep(4);
  };

  const goBack = () => {
    if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
  };

  // ── Submit ──
  const handleSubmit = async () => {
    if (!user) return;
    setError("");
    setSubmitting(true);
    try {
      const systemSnap = attachSystem && activeSystem ? {
        name: activeSystem.name,
        type: activeSystem.type,
        voltage: activeSystem.voltage,
        chemistry: activeSystem.existingComponents?.battery?.chemistry ?? null,
      } : null;

      // Convert photos to base64 for storage (in production, upload to Supabase Storage)
      const photoData = await Promise.all(
        photos.map(async (p) => {
          const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(p.file);
          });
          return { data: base64, caption: p.caption, name: p.file.name };
        })
      );

      const { error: insertError } = await supabase.from("community_posts").insert({
        user_id: user.id,
        display_name: profile?.display_name ?? "Anonymous",
        system_id: attachSystem && activeSystem ? activeSystem.id : null,
        system_snapshot: systemSnap,
        post_type: postType,
        title: title.trim(),
        body: body.trim(),
        tags: selectedTags,
        photos: photoData.length > 0 ? photoData : null,
        system_type: activeSystem?.type ?? null,
        voltage: activeSystem?.voltage ?? null,
        chemistry: activeSystem?.existingComponents?.battery?.chemistry ?? null,
        reaction_counts: {},
        comment_count: 0,
        is_published: true,
      });

      if (insertError) throw insertError;

      // Clear draft
      localStorage.removeItem(DRAFT_KEY);
      onPosted();
      onClose();
    } catch {
      setError("Something went wrong posting to the community. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  // ── Build context display ──
  const buildContext = activeSystem ? (
    <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
      <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${typeMeta.color}15` }}>
        <i className="ri-stack-line text-[10px]" style={{ color: typeMeta.color }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-bold truncate" style={{ color: "var(--color-ink)" }}>
          {activeSystem.name}
        </p>
        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          {activeSystem.voltage}V · {activeSystem.existingComponents?.battery?.chemistry ?? "Unknown"} · {activeSystem.type}
        </p>
      </div>
      <button
        onClick={() => setAttachSystem((v) => !v)}
        className="text-[10px] font-bold px-2 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap"
        style={attachSystem
          ? { background: `${typeMeta.color}15`, color: typeMeta.color, border: `1px solid ${typeMeta.color}30` }
          : { background: "#e0dbd0", color: "#9aab9d", border: "1px solid var(--color-surface-border)" }
        }
      >
        {attachSystem ? "Attached" : "Attach"}
      </button>
    </div>
  ) : null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 md:p-6" style={{ background: "color-mix(in srgb, #0000.5)" }}>
      <div
        className="w-full max-w-2xl rounded-3xl overflow-hidden flex flex-col shadow-2xl"
        style={{ background: "var(--color-card)", maxHeight: "92vh", animation: "composerSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
          <div className="flex items-center gap-3">
            {/* Step indicators */}
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all duration-300"
                  style={s === step
                    ? { background: typeMeta.color, color: "#fff" }
                    : s < step
                      ? { background: `${typeMeta.color}20`, color: typeMeta.color }
                      : { background: "#f0ece4", color: "#a0b0a4" }
                  }
                >
                  {s < step ? <i className="ri-check-line" /> : s}
                </div>
              ))}
            </div>
            <div>
              <h2 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                {step === 1 && "What are you sharing?"}
                {step === 2 && "Compose your post"}
                {step === 3 && "Watt is reviewing…"}
                {step === 4 && "Preview & publish"}
              </h2>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {draftSaved && <span className="flex items-center gap-1"><i className="ri-check-line" style={{ color: "var(--color-success)" }} /> Draft saved</span>}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl transition-all cursor-pointer hover:bg-stone-100" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-close-line" />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="overflow-y-auto flex-1 p-5 md:p-6 flex flex-col gap-5">

          {/* ═══════ STEP 1: Post Type ═══════ */}
          {step === 1 && (
            <div className="flex flex-col gap-4 animate-fadeIn">
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Choose the type that best fits what you want to share. This helps the community find and engage with your post.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {POST_TYPES.map((t) => (
                  <button
                    key={t.value}
                    onClick={() => { setPostType(t.value); setTimeout(() => setStep(2), 180); }}
                    className="flex items-start gap-3 p-4 rounded-2xl text-left transition-all duration-200 cursor-pointer group"
                    style={postType === t.value
                      ? { background: `${t.color}08`, border: `2px solid ${t.color}50`, boxShadow: `0 4px 20px ${t.color}10` }
                      : { background: "var(--color-surface)", border: "2px solid transparent" }
                    }
                    onMouseEnter={(e) => {
                      if (postType !== t.value) {
                        e.currentTarget.style.borderColor = "#e0dbd0";
                        e.currentTarget.style.background = "#fff";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (postType !== t.value) {
                        e.currentTarget.style.borderColor = "transparent";
                        e.currentTarget.style.background = "#faf8f4";
                      }
                    }}
                  >
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 transition-transform duration-200 group-hover:scale-110"
                      style={{ background: `${t.color}15` }}
                    >
                      <i className={`${t.icon} text-lg`} style={{ color: t.color }} />
                    </div>
                    <div>
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{t.label}</p>
                      <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{t.desc}</p>
                    </div>
                    {postType === t.value && (
                      <div className="ml-auto flex-shrink-0">
                        <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: t.color }}>
                          <i className="ri-check-line text-white text-xs" />
                        </div>
                      </div>
                    )}
                  </button>
                ))}
              </div>

              {/* Community guidelines teaser */}
              <button
                onClick={() => setShowGuidelines((v) => !v)}
                className="flex items-center gap-2 text-[11px] font-semibold cursor-pointer mt-1"
                style={{ color: "var(--color-ink-faint)" }}
              >
                <i className={`${showGuidelines ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
                Community guidelines
              </button>
              {showGuidelines && (
                <div className="rounded-xl p-4 text-[11px] leading-relaxed" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "#6b7c6e" }}>
                  <p className="font-bold mb-1" style={{ color: "var(--color-ink)" }}>Be specific, be kind, be helpful.</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    <li>Share your actual experience — not just opinions</li>
                    <li>Include your system details so others can relate</li>
                    <li>Photos get 3x more engagement — show your rig</li>
                    <li>Constructive debate is welcome; personal attacks are not</li>
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ═══════ STEP 2: Compose ═══════ */}
          {step === 2 && (
            <div className="flex flex-col gap-4 animate-fadeIn">
              {/* Build context hero */}
              {buildContext}

              {/* Title */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                  {typeMeta.labelTitle}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={typeMeta.placeholderTitle}
                  className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none transition-all"
                  style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "#1c2b1e" }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = typeMeta.color + "60"; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = "#d6cfc4"; }}
                />
              </div>

              {/* Body */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                  {typeMeta.labelBody}
                </label>
                <textarea
                  value={body}
                  onChange={(e) => { if (e.target.value.length <= MAX_CHARS) setBody(e.target.value); }}
                  placeholder={typeMeta.placeholderBody}
                  rows={6}
                  maxLength={MAX_CHARS}
                  className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none transition-all"
                  style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "#1c2b1e" }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = typeMeta.color + "60"; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = "#d6cfc4"; }}
                />
                <div className="flex items-center justify-between mt-1">
                  <p className="text-[10px]" style={{ color: body.length > 1500 ? "#f43f5e" : "#9aab9d" }}>
                    {body.length > 1500 && <i className="ri-error-warning-line mr-1" />}
                    {body.length}/{MAX_CHARS}
                  </p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    {body.length > 100 ? "Great detail!" : body.length > 30 ? "Keep going…" : "Add more detail for better replies"}
                  </p>
                </div>
              </div>

              {/* Photos */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "var(--color-ink-faint)" }}>
                  Photos <span className="font-normal">(optional, up to {MAX_PHOTOS})</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {photos.map((p) => (
                    <div key={p.id} className="relative w-24 h-24 rounded-xl overflow-hidden group" style={{ border: "1px solid var(--color-surface-border)" }}>
                      <img src={p.preview} alt="" className="w-full h-full object-cover" loading="lazy" />
                      <button
                        onClick={() => removePhoto(p.id)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        style={{ background: "color-mix(in srgb, #0000.6)", color: "#fff" }}
                      >
                        <i className="ri-close-line text-xs" />
                      </button>
                      <input
                        type="text"
                        value={p.caption}
                        onChange={(e) => updateCaption(p.id, e.target.value)}
                        placeholder="Caption…"
                        className="absolute bottom-0 left-0 right-0 px-2 py-1 text-[9px] bg-white/90 border-t"
                        style={{ borderColor: "var(--color-surface-border)", color: "#1c2b1e" }}
                      />
                    </div>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="w-24 h-24 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
                      style={{ background: "var(--color-surface)", border: "2px dashed #d6cfc4", color: "#9aab9d" }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = typeMeta.color + "60"; e.currentTarget.style.color = typeMeta.color; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#d6cfc4"; e.currentTarget.style.color = "#9aab9d"; }}
                    >
                      <i className="ri-image-add-line text-lg" />
                      <span className="text-[9px] font-semibold">Add photo</span>
                    </button>
                  )}
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoSelect} />
              </div>

              {/* Tags */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Tags</p>
                  {smartTags.length > 0 && (
                    <button
                      onClick={() => {
                        const toAdd = smartTags.filter((t) => !selectedTags.includes(t)).slice(0, 5 - selectedTags.length);
                        setSelectedTags((prev) => [...prev, ...toAdd]);
                      }}
                      className="text-[10px] font-semibold cursor-pointer flex items-center gap-1"
                      style={{ color: typeMeta.color }}
                    >
                      <i className="ri-magic-line" /> Add suggested ({smartTags.filter((t) => !selectedTags.includes(t)).length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_TAGS.map((tag) => (
                    <button
                      key={tag}
                      onClick={() => toggleTag(tag)}
                      className="text-[11px] px-2.5 py-1 rounded-full transition-all cursor-pointer whitespace-nowrap"
                      style={selectedTags.includes(tag)
                        ? { background: `${typeMeta.color}15`, color: typeMeta.color, border: `1px solid ${typeMeta.color}40` }
                        : smartTags.includes(tag)
                          ? { background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a" }
                          : { background: "#f0ece4", color: "#6b7c6e", border: "1px solid var(--color-surface-border)" }
                      }
                    >
                      {smartTags.includes(tag) && !selectedTags.includes(tag) && <i className="ri-sparkling-line mr-0.5" />}
                      {tag}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  {selectedTags.length}/5 selected · Tags help the right members find your post
                </p>
              </div>
            </div>
          )}

          {/* ═══════ STEP 3: AI Review ═══════ */}
          {step === 3 && (
            <div className="flex flex-col gap-4 animate-fadeIn">
              {aiLoading ? (
                <div className="flex flex-col items-center gap-3 py-12">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center animate-pulse" style={{ background: `${typeMeta.color}15` }}>
                    <i className="ri-brain-line text-xl" style={{ color: typeMeta.color }} />
                  </div>
                  <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Watt is reviewing your post…</p>
                  <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>Checking for duplicates, suggesting improvements, estimating reach</p>
                </div>
              ) : aiReview ? (
                <div className="flex flex-col gap-4">
                  {/* Audience preview */}
                  <div className="rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                    <div className="flex items-center gap-2 mb-2">
                      <i className="ri-group-line text-sm" style={{ color: "var(--color-success)" }} />
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Audience Reach</p>
                    </div>
                    <p className="text-2xl font-black" style={{ color: "var(--color-success)" }}>
                      ~{aiReview.audienceEstimate.toLocaleString()}
                    </p>
                    <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                      members will see this in their For You feed based on your tags and post type
                    </p>
                  </div>

                  {/* Duplicate check */}
                  {aiReview.duplicateRisk !== "low" && (
                    <div className="rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                      <div className="flex items-center gap-2 mb-2">
                        <i className="ri-file-copy-line text-sm" style={{ color: "var(--color-warning)" }} />
                        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Similar Posts Found</p>
                      </div>
                      <p className="text-[11px] mb-2" style={{ color: "var(--color-ink-muted)" }}>
                        Your post looks similar to existing content. Check these first to avoid duplicates:
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {aiReview.similarPosts.map((p) => (
                          <div key={p.id} className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-card)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                            <i className="ri-arrow-right-line text-xs" style={{ color: "var(--color-warning)" }} />
                            <span className="text-[11px] font-medium" style={{ color: "var(--color-ink)" }}>{p.title}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Title suggestion */}
                  {aiReview.titleSuggestion && (
                    <div className="rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}>
                      <div className="flex items-center gap-2 mb-2">
                        <i className="ri-lightbulb-line text-sm" style={{ color: "var(--color-learn)" }} />
                        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Title Suggestion</p>
                      </div>
                      <p className="text-[11px] mb-2" style={{ color: "var(--color-ink-muted)" }}>Try this for more engagement:</p>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 px-3 py-2 rounded-lg text-sm font-medium" style={{ background: "var(--color-card)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-ink)" }}>
                          {aiReview.titleSuggestion}
                        </div>
                        <button
                          onClick={() => setTitle(aiReview.titleSuggestion!)}
                          className="px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                          style={{ background: "var(--color-learn)", color: "#fff" }}
                        >
                          Use This
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Smart tags */}
                  {aiReview.suggestedTags.length > 0 && (
                    <div className="rounded-2xl p-4" style={{ background: "color-mix(in srgb, var(--color-build) 4%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 15%, transparent)" }}>
                      <div className="flex items-center gap-2 mb-2">
                        <i className="ri-price-tag-3-line text-sm" style={{ color: "var(--color-build)" }} />
                        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Suggested Tags</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {aiReview.suggestedTags.map((tag) => (
                          <button
                            key={tag}
                            onClick={() => toggleTag(tag)}
                            className="text-[11px] px-2.5 py-1 rounded-full cursor-pointer whitespace-nowrap transition-all"
                            style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}
                          >
                            <i className="ri-add-line mr-0.5" />{tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tone check */}
                  <div className="rounded-2xl p-4" style={{
                    background: aiReview.toneCheck === "good" ? "color-mix(in srgb, var(--color-success) 4%, transparent)" : aiReview.toneCheck === "vague" ? "color-mix(in srgb, var(--color-warning) 4%, transparent)" : "color-mix(in srgb, var(--color-danger) 4%, transparent)",
                    border: `1px solid ${aiReview.toneCheck === "good" ? "color-mix(in srgb, var(--color-success) 15%, transparent)" : aiReview.toneCheck === "vague" ? "color-mix(in srgb, var(--color-warning) 15%, transparent)" : "color-mix(in srgb, var(--color-danger) 15%, transparent)"}`,
                  }}>
                    <div className="flex items-center gap-2 mb-2">
                      <i className={`${aiReview.toneCheck === "good" ? "ri-emotion-happy-line" : aiReview.toneCheck === "vague" ? "ri-question-line" : "ri-emotion-unhappy-line"} text-sm`}
                        style={{ color: aiReview.toneCheck === "good" ? "var(--color-success)" : aiReview.toneCheck === "vague" ? "var(--color-warning)" : "var(--color-danger)" }}
                      />
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                        Tone Check: {aiReview.toneCheck === "good" ? "Great" : aiReview.toneCheck === "vague" ? "Could Be More Specific" : "Heated"}
                      </p>
                    </div>
                    <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{aiReview.toneFeedback}</p>
                  </div>

                  {/* Watt AI Insight */}
                  {aiReview.aiInsight && (
                    <div className="rounded-2xl p-4" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}>
                          <i className="ri-sparkling-2-line text-xs" style={{ color: "var(--color-build)" }} />
                        </div>
                        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Watt&apos;s Tip</p>
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{aiReview.aiInsight}</p>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {/* ═══════ STEP 4: Preview ═══════ */}
          {step === 4 && (
            <div className="flex flex-col gap-4 animate-fadeIn">
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>This is exactly how your post will look in the community feed:</p>

              {/* Preview card */}
              <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid var(--color-surface-border)" }}>
                <div className="px-5 pt-5 pb-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 font-black text-sm text-white" style={{ background: typeMeta.color }}>
                      {(profile?.display_name ?? "?")[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{profile?.display_name ?? "You"}</span>
                        <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Just now</span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: `${typeMeta.color}15`, color: typeMeta.color, border: `1px solid ${typeMeta.color}25` }}>
                          <i className={`${typeMeta.icon} text-[10px]`} />
                          {typeMeta.label}
                        </span>
                      </div>
                    </div>
                  </div>

                  <h3 className="text-sm font-bold mt-3 leading-snug" style={{ color: "var(--color-ink)" }}>{title}</h3>
                  <p className="text-xs leading-relaxed mt-2" style={{ color: "var(--color-ink-muted)" }}>
                    {body.length > 200 ? body.slice(0, 200) + "…" : body}
                  </p>

                  {photos.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {photos.slice(0, 2).map((p) => (
                        <div key={p.id} className="rounded-xl overflow-hidden h-32">
                          <img src={p.preview} alt={p.caption || ""} className="w-full h-full object-cover" loading="lazy" />
                        </div>
                      ))}
                      {photos.length > 2 && (
                        <div className="rounded-xl overflow-hidden h-32 flex items-center justify-center" style={{ background: "#f0ece4" }}>
                          <span className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>+{photos.length - 2} more</span>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {selectedTags.map((tag) => (
                        <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#6b7c6e", border: "1px solid var(--color-surface-border)" }}>{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="px-5 py-3 flex items-center gap-2" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>0 reactions · 0 comments</span>
                </div>
              </div>

              {error && (
                <p className="text-xs flex items-center gap-1.5" style={{ color: "#dc2626" }}>
                  <i className="ri-error-warning-line" />{error}
                </p>
              )}
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="px-6 py-4 flex items-center gap-3" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
          {step > 1 && (
            <button
              onClick={goBack}
              className="px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={{ border: "1px solid var(--color-surface-border)", color: "#6b7c6e", background: "#fff" }}
            >
              Back
            </button>
          )}
          <div className="flex-1" />
          {step < 4 ? (
            <button
              onClick={goNext}
              disabled={
                (step === 1 && !canProceedToStep2) ||
                (step === 2 && !canProceedToStep3) ||
                (step === 3 && !canProceedToStep4)
              }
              className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: typeMeta.color }}
            >
              {step === 1 && "Continue"}
              {step === 2 && "Review with Watt"}
              {step === 3 && "Preview Post"}
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap flex items-center gap-2"
              style={{ background: typeMeta.color }}
            >
              {submitting ? (
                <>
                  <i className="ri-loader-4-line animate-spin" /> Publishing…
                </>
              ) : (
                <>
                  <i className="ri-send-plane-line" /> Post to Community
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes composerSlideIn {
          from { opacity: 0; transform: scale(0.96) translateY(12px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}