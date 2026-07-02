import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface CommunityQuestion {
  id: string;
  created_at: string;
  user_id: string | null;
  display_name: string | null;
  title: string;
  body: string;
  tags: string[] | null;
  system_type: string | null;
  voltage: number | null;
  upvotes: number;
  answer_count: number;
  is_solved: boolean;
  status: "pending" | "approved" | "rejected" | "spam";
  flag_count: number;
  moderation_note: string | null;
  is_featured: boolean;
  photo_urls: string[] | null;
  profiles?: { display_name: string | null; email: string | null } | null;
}

type FilterStatus = "pending" | "approved" | "rejected" | "spam" | "all";

const STATUS_STYLES: Record<string, { bg: string; border: string; text: string; icon: string; label: string }> = {
  pending:  { bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",   text: "text-[var(--color-warning)]",   icon: "ri-time-line",           label: "Pending" },
  approved: { bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", text: "text-[var(--color-success)]", icon: "ri-check-double-line",   label: "Approved" },
  rejected: { bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",     border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",     text: "text-[var(--color-danger)]",     icon: "ri-close-circle-line",   label: "Rejected" },
  spam:     { bg: "bg-[var(--color-danger)]/20",    border: "border-[var(--color-danger)]/25",    text: "text-[var(--color-danger)]",    icon: "ri-spam-2-line",         label: "Spam" },
};

function QuestionCard({
  question,
  onModerate,
}: {
  question: CommunityQuestion;
  onModerate: (id: string, status: "approved" | "rejected" | "spam", note: string, featured: boolean) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [modNote, setModNote] = useState(question.moderation_note ?? "");
  const [featured, setFeatured] = useState(question.is_featured);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const statusCfg = STATUS_STYLES[question.status] ?? STATUS_STYLES.pending;
  const daysSince = Math.floor((Date.now() - new Date(question.created_at).getTime()) / 86400000);
  const authorName = question.display_name ?? question.profiles?.display_name ?? question.profiles?.email ?? "Anonymous";

  const handleAction = async (action: "approved" | "rejected" | "spam") => {
    setSaving(true);
    await onModerate(question.id, action, modNote, featured);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${
      question.status === "approved" ? "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" :
      question.status === "rejected" ? "border-[color-mix(in_srgb,var(--color-danger)_15%,transparent)]" :
      question.status === "spam"     ? "border-[var(--color-danger)]/15" :
      "border-[var(--color-border)]"
    }`}>
      {/* Left accent stripe */}
      <div className="flex">
        <div className={`w-1 flex-shrink-0 ${
          question.flag_count > 0 ? "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0" :
          question.status === "approved" ? "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0" :
          question.status === "spam" ? "bg-[var(--color-danger)]" :
          "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0"
        }`} />

        <div className="flex-1 min-w-0">
          {/* Header row */}
          <button
            onClick={() => setExpanded((v) => !v)}
            className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.02] transition-colors cursor-pointer text-left"
          >
            {/* Flag indicator */}
            {question.flag_count > 0 && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] text-[var(--color-danger)] flex-shrink-0">
                <i className="ri-flag-line text-[9px]" />
                {question.flag_count}
              </span>
            )}

            {/* Title + meta */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-semibold text-white/80 truncate">{question.title}</p>
                {question.is_featured && (
                  <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] text-[var(--color-warning)] flex-shrink-0">
                    <i className="ri-star-fill text-[9px]" />Featured
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                <span className="text-[10px] text-white/25">{authorName}</span>
                <span className="text-[10px] text-[var(--color-ink-faint)]">{daysSince === 0 ? "Today" : `${daysSince}d ago`}</span>
                {question.tags && question.tags.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap">
                    {question.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="text-[9px] text-white/30 bg-[var(--color-surface-alt)] border border-[var(--color-border)] px-1.5 py-0.5 rounded-md">{tag}</span>
                    ))}
                  </div>
                )}
                {question.answer_count > 0 && (
                  <span className="text-[10px] text-white/25 flex items-center gap-1">
                    <i className="ri-chat-3-line text-[9px]" />{question.answer_count} answers
                  </span>
                )}
              </div>
            </div>

            {/* Status badge */}
            <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border flex-shrink-0 ${statusCfg.bg} ${statusCfg.border} ${statusCfg.text}`}>
              <i className={`${statusCfg.icon} text-[10px]`} />
              {statusCfg.label}
            </span>

            <i className={`ri-arrow-down-s-line text-white/25 text-sm flex-shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>

          {/* Expanded detail */}
          {expanded && (
            <div className="border-t border-white/6 px-4 pb-4 pt-3 flex flex-col gap-4">

              {/* Meta grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "System Type", value: question.system_type || "—", icon: "ri-settings-4-line" },
                  { label: "Voltage", value: question.voltage ? `${question.voltage}V` : "—", icon: "ri-flashlight-line" },
                  { label: "Upvotes", value: String(question.upvotes), icon: "ri-arrow-up-line" },
                  { label: "Flags", value: String(question.flag_count), icon: "ri-flag-line" },
                ].map((item) => (
                  <div key={item.label} className="bg-[var(--color-surface-alt)] border border-white/6 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-1.5 mb-1">
                      <i className={`${item.icon} text-[10px] text-white/25`} />
                      <p className="text-[9px] text-white/25 uppercase tracking-widest font-bold">{item.label}</p>
                    </div>
                    <p className="text-xs text-[var(--color-ink)] font-semibold">{item.value}</p>
                  </div>
                ))}
              </div>

              {/* Question body */}
              <div>
                <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-2">Question Content</p>
                <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-4">
                  <p className="text-sm text-[var(--color-ink)] leading-relaxed whitespace-pre-wrap">{question.body}</p>
                </div>
              </div>

              {/* Photos */}
              {question.photo_urls && question.photo_urls.length > 0 && (
                <div>
                  <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-2">Attached Photos</p>
                  <div className="flex gap-2 flex-wrap">
                    {question.photo_urls.map((url, i) => (
                      <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                        className="w-20 h-20 rounded-lg overflow-hidden border border-[var(--color-border)] flex-shrink-0 cursor-pointer hover:border-white/25 transition-colors">
                        <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Existing mod note */}
              {question.moderation_note && question.status !== "pending" && (
                <div className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl p-3">
                  <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-1.5">Previous Mod Note</p>
                  <p className="text-xs text-white/50 italic">{question.moderation_note}</p>
                </div>
              )}

              {/* Moderation panel */}
              <div className="flex flex-col gap-3 pt-2 border-t border-white/6">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="text-[10px] font-black text-white/25 uppercase tracking-widest">Moderation</p>
                  {/* Feature toggle */}
                  <button
                    onClick={() => setFeatured((v) => !v)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                      featured
                        ? "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)]"
                        : "bg-[var(--color-surface-alt)] border-[var(--color-border)] text-white/35 hover:text-[var(--color-ink-muted)]"
                    }`}
                  >
                    <i className={`${featured ? "ri-star-fill" : "ri-star-line"} text-xs`} />
                    {featured ? "Featured" : "Mark as Featured"}
                  </button>
                </div>

                <textarea
                  value={modNote}
                  onChange={(e) => setModNote(e.target.value)}
                  placeholder="Add a mod note (optional) — visible to the author if rejected..."
                  rows={2}
                  maxLength={500}
                  className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] resize-none focus:outline-none focus:border-[var(--color-border)] transition-colors"
                />

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => handleAction("approved")}
                    disabled={saving || question.status === "approved"}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                      question.status === "approved"
                        ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]"
                        : "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_25%,transparent)]"
                    }`}
                  >
                    {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-check-double-line text-xs" />}
                    {question.status === "approved" ? "Approved" : "Approve"}
                  </button>

                  <button
                    onClick={() => handleAction("rejected")}
                    disabled={saving || question.status === "rejected"}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                      question.status === "rejected"
                        ? "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] text-[var(--color-danger)]"
                        : "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/20"
                    }`}
                  >
                    {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-close-circle-line text-xs" />}
                    {question.status === "rejected" ? "Rejected" : "Reject"}
                  </button>

                  <button
                    onClick={() => handleAction("spam")}
                    disabled={saving || question.status === "spam"}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                      question.status === "spam"
                        ? "bg-[var(--color-danger)]/30 border border-[var(--color-danger)]/30 text-[var(--color-danger)]"
                        : "bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20 text-[var(--color-danger)]/70 hover:bg-[var(--color-danger)]/20 hover:text-[var(--color-danger)]"
                    }`}
                  >
                    {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-spam-2-line text-xs" />}
                    {question.status === "spam" ? "Marked Spam" : "Mark Spam"}
                  </button>

                  {saved && (
                    <span className="flex items-center gap-1 text-[11px] text-[var(--color-success)] font-semibold">
                      <i className="ri-check-line text-xs" /> Saved
                    </span>
                  )}

                  <div className="ml-auto text-[10px] text-[var(--color-ink-faint)]">{modNote.length}/500</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CommunityQuestionsTab() {
  const { profile } = useAuth();
  const [questions, setQuestions] = useState<CommunityQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("pending");
  const [filterFlagged, setFilterFlagged] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("community_questions")
      .select("*, profiles(display_name, email)")
      .order("created_at", { ascending: false });

    if (data) setQuestions(data as CommunityQuestion[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

  const handleModerate = async (
    id: string,
    status: "approved" | "rejected" | "spam",
    note: string,
    featured: boolean,
  ) => {
    const { error } = await supabase
      .from("community_questions")
      .update({
        status,
        moderation_note: note || null,
        is_featured: featured,
      })
      .eq("id", id);

    if (!error) {
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === id
            ? { ...q, status, moderation_note: note || null, is_featured: featured }
            : q
        )
      );
      setToast(`Question ${status}`);
      setTimeout(() => setToast(null), 3000);

      // Fire email notification for rejected questions
      if (status === "rejected" && note) {
        const q = questions.find((x) => x.id === id);
        if (q?.profiles?.email) {
          const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL;
          fetch(`${supabaseUrl}/functions/v1/notify-community-question-outcome`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY}` },
            body: JSON.stringify({
              submitterEmail: q.profiles.email,
              questionTitle: q.title,
              status,
              adminNotes: note,
            }),
          }).catch(() => {/* fire and forget */});
        }
      }
    }
  };

  // Counts
  const counts = {
    all:      questions.length,
    pending:  questions.filter((q) => q.status === "pending").length,
    approved: questions.filter((q) => q.status === "approved").length,
    rejected: questions.filter((q) => q.status === "rejected").length,
    spam:     questions.filter((q) => q.status === "spam").length,
    flagged:  questions.filter((q) => q.flag_count > 0).length,
  };

  const filtered = questions.filter((q) => {
    const statusMatch = filterStatus === "all" || q.status === filterStatus;
    const flagMatch = !filterFlagged || q.flag_count > 0;
    return statusMatch && flagMatch;
  });

  return (
    <div className="flex flex-col gap-5">

      {/* Header summary */}
      <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <p className="text-sm font-bold text-[var(--color-ink)]">Community Questions Moderation</p>
            <p className="text-[11px] text-white/30 mt-0.5">
              Approve questions to publish them to the community. Reject with a note to notify the author. Mark spam to suppress without notification.
            </p>
          </div>
          <button
            onClick={fetchQuestions}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total",    value: counts.all,      color: "#f97316", icon: "ri-question-answer-line" },
            { label: "Pending",  value: counts.pending,  color: "#eab308", icon: "ri-time-line" },
            { label: "Approved", value: counts.approved, color: "#22c55e", icon: "ri-check-double-line" },
            { label: "Rejected", value: counts.rejected, color: "#f43f5e", icon: "ri-close-circle-line" },
            { label: "Flagged",  value: counts.flagged,  color: "#ef4444", icon: "ri-flag-line" },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[var(--color-surface-alt)] border border-white/6">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${stat.color}15` }}>
                <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
              </div>
              <div>
                <p className="text-xl font-black text-white leading-none">{stat.value}</p>
                <p className="text-[10px] text-white/35 mt-0.5">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {(["pending", "all", "approved", "rejected", "spam"] as FilterStatus[]).map((s) => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
              filterStatus === s
                ? "bg-[#f97316]/15 border-[#f97316]/30 text-[#f97316]"
                : "bg-transparent border-[var(--color-border)] text-white/35 hover:border-white/15 hover:text-[var(--color-ink-muted)]"
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-white/8">
              {s === "all" ? counts.all : counts[s as keyof typeof counts] ?? 0}
            </span>
          </button>
        ))}

        <div className="w-px h-4 bg-white/10" />

        <button
          onClick={() => setFilterFlagged((v) => !v)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
            filterFlagged
              ? "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] text-[var(--color-danger)]"
              : "bg-transparent border-[var(--color-border)] text-white/35 hover:border-white/15 hover:text-[var(--color-ink-muted)]"
          }`}
        >
          <i className="ri-flag-line text-[10px]" />
          Flagged Only
          {counts.flagged > 0 && (
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/20 text-[var(--color-danger)]">{counts.flagged}</span>
          )}
        </button>
      </div>

      {/* Question list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <i className="ri-loader-4-line text-2xl text-white/30 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-[var(--color-surface-alt)]">
            <i className="ri-question-answer-line text-xl text-[var(--color-ink-faint)]" />
          </div>
          <p className="text-sm text-white/30">No questions match this filter</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((question) => (
            <QuestionCard
              key={question.id}
              question={question}
              onModerate={handleModerate}
            />
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] text-xs font-bold px-4 py-2.5 rounded-xl">
          <i className="ri-check-line" />
          {toast}
        </div>
      )}
    </div>
  );
}
