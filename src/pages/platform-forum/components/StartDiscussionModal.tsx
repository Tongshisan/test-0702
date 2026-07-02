import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { FORUM_CATEGORIES, type ForumCategory } from "@/mocks/platformForum";
import CategoryBadge from "./CategoryBadge";

interface Props {
  open: boolean;
  onClose: () => void;
  defaultCategory: ForumCategory | "";
  defaultTitle?: string;
  defaultBody?: string;
  onSubmit: (values: { title: string; body: string; category: ForumCategory; tags: string[] }) => Promise<void>;
}

export default function StartDiscussionModal({ open, onClose, defaultCategory, defaultTitle = "", defaultBody = "", onSubmit }: Props) {
  const { profile } = useAuth();
  const [title, setTitle] = useState(defaultTitle);
  const [body, setBody] = useState(defaultBody);
  const [category, setCategory] = useState<ForumCategory | "">(defaultCategory);
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (!open) return null;

  const isAdmin = profile?.role === "admin";
  const canProceed = !!category;
  const canSubmit = title.trim().length >= 5 && body.trim().length >= 20 && !!category;
  const selectedCategory = category ? FORUM_CATEGORIES.find((c) => c.id === category) : null;
  const isTeamOnly = selectedCategory && !selectedCategory.anyoneCanPost;
  const isBlocked = isTeamOnly && !isAdmin;

  const handleSubmit = async () => {
    if (!canSubmit || submitting || isBlocked) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const hashtagMatches = body.match(/#[a-zA-Z0-9_]+/g) ?? [];
      const tags = hashtagMatches.map((t) => t.slice(1).toLowerCase());
      await onSubmit({
        title: title.trim(),
        body: body.trim(),
        category: category as ForumCategory,
        tags,
      });
      setTitle("");
      setBody("");
      setCategory("");
      setStep(1);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to post. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!submitting) {
      setTitle("");
      setBody("");
      setCategory("");
      setStep(1);
      setSubmitError(null);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 md:p-6" style={{ background: "color-mix(in srgb, #0000.5)" }}>
      <div
        className="w-full max-w-xl rounded-3xl overflow-hidden flex flex-col shadow-2xl"
        style={{ background: "#fff", maxHeight: "92vh", animation: "composerSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid #f0ece4" }}>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              {[1, 2].map((s) => (
                <div
                  key={s}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all"
                  style={
                    s === step
                      ? { background: "var(--color-learn)", color: "#fff" }
                      : s < step
                        ? { background: "rgba(45,106,79,0.2)", color: "var(--color-learn)" }
                        : { background: "#f0ece4", color: "#a0b0a4" }
                  }
                >
                  {s < step ? <i className="ri-check-line" /> : s}
                </div>
              ))}
            </div>
            <h2 className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
              {step === 1 ? "Pick a category" : "Start a discussion"}
            </h2>
          </div>
          <button
            onClick={handleClose}
            disabled={submitting}
            className="w-8 h-8 flex items-center justify-center rounded-xl transition-all cursor-pointer hover:bg-stone-100 disabled:opacity-40"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5 md:p-6 flex flex-col gap-5">
          {submitError && (
            <div className="rounded-xl p-3 flex items-start gap-2" style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.15)" }}>
              <i className="ri-error-warning-line text-sm" style={{ color: "#ef4444" }} />
              <p className="text-xs" style={{ color: "#b91c1c" }}>{submitError}</p>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-3">
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Choose the category that best fits your discussion. This helps the right people find it.
              </p>
              <div className="grid grid-cols-1 gap-2">
                {FORUM_CATEGORIES.map((c) => {
                  const blocked = !c.anyoneCanPost && !isAdmin;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        if (blocked) return;
                        setCategory(c.id);
                        setTimeout(() => setStep(2), 180);
                      }}
                      disabled={blocked}
                      className="flex items-start gap-3 p-4 rounded-2xl text-left transition-all cursor-pointer group"
                      style={
                        blocked
                          ? { background: "#f5f3f0", border: "2px solid #e8e4dc", opacity: 0.6 }
                          : category === c.id
                            ? { background: `${c.color}08`, border: `2px solid ${c.color}50` }
                            : { background: "#faf8f4", border: "2px solid transparent" }
                      }
                      onMouseEnter={(e) => {
                        if (blocked || category === c.id) return;
                        e.currentTarget.style.borderColor = "#e0dbd0";
                        e.currentTarget.style.background = "#fff";
                      }}
                      onMouseLeave={(e) => {
                        if (blocked || category === c.id) return;
                        e.currentTarget.style.borderColor = "transparent";
                        e.currentTarget.style.background = "#faf8f4";
                      }}
                    >
                      <div
                        className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 transition-transform group-hover:scale-110"
                        style={{ background: `${c.color}15` }}
                      >
                        <i className={`${c.icon} text-lg`} style={{ color: c.color }} />
                      </div>
                      <div>
                        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                          {c.label}
                        </p>
                        <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                          {c.description}
                        </p>
                        {!c.anyoneCanPost && (
                          <p className="text-[10px] mt-1 font-semibold" style={{ color: "#d4a020" }}>
                            <i className="ri-shield-star-line mr-1 text-[10px]" />
                            {blocked ? "Team only — you cannot post here" : "Team posts only"}
                          </p>
                        )}
                      </div>
                      {category === c.id && !blocked && (
                        <div className="ml-auto flex-shrink-0">
                          <div
                            className="w-5 h-5 rounded-full flex items-center justify-center"
                            style={{ background: c.color }}
                          >
                            <i className="ri-check-line text-white text-xs" />
                          </div>
                        </div>
                      )}
                      {blocked && (
                        <div className="ml-auto flex-shrink-0">
                          <i className="ri-lock-line text-sm" style={{ color: "#d0ccc4" }} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              {isBlocked && (
                <div className="rounded-xl p-3 flex items-start gap-2" style={{ background: "rgba(232,160,32,0.05)", border: "1px solid rgba(232,160,32,0.2)" }}>
                  <i className="ri-shield-star-line text-sm" style={{ color: "#e8a020" }} />
                  <p className="text-xs" style={{ color: "#b47b1a" }}>
                    This category is restricted to team members only. Please choose a different category.
                  </p>
                </div>
              )}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. What's the best way to track panel degradation over time?"
                  className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none transition-all"
                  style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = "#6b7c6e60"; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = "#d6cfc4"; }}
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                  Body
                </label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share your thoughts, question, or idea in detail..."
                  rows={6}
                  className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none resize-none transition-all"
                  style={{ background: "#faf8f4", border: "1px solid #d6cfc4", color: "#1c2b1e" }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = "#6b7c6e60"; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = "#d6cfc4"; }}
                />
                <div className="flex items-center justify-between mt-1">
                  <p className="text-[10px]" style={{ color: body.length > 1500 ? "#f43f5e" : "#9aab9d" }}>
                    {body.length}/2000
                  </p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    {body.length > 100 ? "Good detail!" : "Add more detail for better engagement"}
                  </p>
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                  Category
                </label>
                <div className="flex items-center gap-2">
                  {category && <CategoryBadge category={category} />}
                  <button
                    onClick={() => setStep(1)}
                    disabled={submitting}
                    className="text-[10px] font-semibold cursor-pointer disabled:opacity-40"
                    style={{ color: "var(--color-learn)" }}
                  >
                    Change
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 flex items-center gap-3" style={{ borderTop: "1px solid #f0ece4" }}>
          {step > 1 && (
            <button
              onClick={() => setStep(1)}
              disabled={submitting}
              className="px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#fff" }}
            >
              Back
            </button>
          )}
          <div className="flex-1" />
          {step === 1 ? (
            <button
              onClick={() => canProceed && setStep(2)}
              disabled={!canProceed}
              className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              Continue
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={!canSubmit || submitting || isBlocked}
              className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap flex items-center gap-2"
              style={{ background: "var(--color-learn)" }}
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "rgba(255,255,255,0.5)", borderTopColor: "transparent" }} />
                  Posting...
                </>
              ) : (
                <>
                  <i className="ri-send-plane-line" />
                  Post Discussion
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
      `}</style>
    </div>
  );
}