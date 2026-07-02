import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useEscClose } from "@/hooks/useEscClose";
import { usePalette } from "@/hooks/usePalette";

// ── Types ─────────────────────────────────────────────────────────────────────
type FeedbackType = "bug" | "data" | "feature";

interface FeedbackContext {
  productName?: string;
  productId?: string;
  fieldName?: string;
  reportedValue?: string;
  prefillType?: FeedbackType;
}

interface FeedbackDrawerProps {
  open: boolean;
  onClose: () => void;
  context?: FeedbackContext;
}

// ── Floating trigger button ───────────────────────────────────────────────────
export function FeedbackButton({ onClick }: { onClick: () => void }) {
  const palette = usePalette();
  return (
    <button
      onClick={onClick}
      className="fixed bottom-6 right-6 z-[90] flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-semibold shadow-lg transition-all cursor-pointer whitespace-nowrap group"
      style={{
        background: "var(--color-surface)",
        borderColor: "var(--color-surface-border)",
        color: "var(--color-ink-muted)",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = palette.primary;
        (e.currentTarget as HTMLElement).style.color = "var(--color-ink)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "var(--color-surface-border)";
        (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)";
      }}
    >
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
        <i className="ri-feedback-line text-sm group-hover:text-[var(--color-accent)] transition-colors" />
      </div>
      <span className="hidden sm:inline">Feedback</span>
    </button>
  );
}

// ── Tab config ────────────────────────────────────────────────────────────────
const TABS: { id: FeedbackType; label: string; icon: string; desc: string; color: string }[] = [
  {
    id: "bug",
    label: "Bug Report",
    icon: "ri-bug-line",
    desc: "Something broke or isn't working right",
    color: "text-[var(--color-danger)]",
  },
  {
    id: "data",
    label: "Data Issue",
    icon: "ri-database-2-line",
    desc: "A product spec, price or detail is wrong",
    color: "text-[var(--color-warning)]",
  },
  {
    id: "feature",
    label: "Feature Request",
    icon: "ri-lightbulb-line",
    desc: "An idea or improvement you'd like to see",
    color: "text-[var(--color-success)]",
  },
];

const TAB_ACCENT: Record<FeedbackType, { border: string; bg: string; text: string; btn: string }> = {
  bug:     { border: "border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)]",     bg: "bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)]",     text: "text-[var(--color-danger)]",     btn: "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)]" },
  data:    { border: "border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)]",   text: "text-[var(--color-warning)]",   btn: "bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)]" },
  feature: { border: "border-[color-mix(in_srgb,var(--color-success)_30%,transparent)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]", text: "text-[var(--color-success)]", btn: "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_30%,transparent)]" },
};

// ── Main drawer ───────────────────────────────────────────────────────────────
export default function FeedbackDrawer({ open, onClose, context }: FeedbackDrawerProps) {
  const { user } = useAuth();
  const palette = usePalette();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<FeedbackType>(context?.prefillType ?? "bug");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");

  // Bug fields
  const [bugTitle, setBugTitle] = useState("");
  const [bugDesc, setBugDesc] = useState("");
  const [bugEmail, setBugEmail] = useState(user?.email ?? "");

  // Data issue fields
  const [dataProduct, setDataProduct] = useState(context?.productName ?? "");
  const [dataField, setDataField] = useState(context?.fieldName ?? "");
  const [dataReported, setDataReported] = useState(context?.reportedValue ?? "");
  const [dataCorrect, setDataCorrect] = useState("");
  const [dataSource, setDataSource] = useState("");
  const [dataEmail, setDataEmail] = useState(user?.email ?? "");

  // Feature fields
  const [featureTitle, setFeatureTitle] = useState("");
  const [featureDesc, setFeatureDesc] = useState("");
  const [featureEmail, setFeatureEmail] = useState(user?.email ?? "");

  // Sync context when it changes
  useEffect(() => {
    if (context?.prefillType) setActiveTab(context.prefillType);
    if (context?.productName) setDataProduct(context.productName);
    if (context?.fieldName)   setDataField(context.fieldName);
    if (context?.reportedValue) setDataReported(context.reportedValue);
  }, [context]);

  // Sync email when user logs in
  useEffect(() => {
    if (user?.email) {
      setBugEmail(user.email);
      setDataEmail(user.email);
      setFeatureEmail(user.email);
    }
  }, [user?.email]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, onClose]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  useEscClose(onClose, {
    enabled: open,
    confirmIfDirty: true,
    isDirty: message.trim().length > 0,
    confirmMessage: "You have unsaved feedback. Are you sure you want to close?",
  });

  const currentPage = location.pathname;
  const accent = TAB_ACCENT[activeTab];

  const T = {
    accent: palette.primary,
    bg: "var(--color-surface)",
    surface: "var(--color-surface-subtle)",
    border: "var(--color-surface-border)",
    text: "var(--color-ink)",
    textMuted: "var(--color-ink-muted)",
    textFaint: "var(--color-ink-faint)",
  };

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);

    try {
      let payload: Record<string, unknown> = {
        user_id: user?.id ?? null,
        type: activeTab,
        context_page: currentPage,
        status: "pending",
        created_at: new Date().toISOString(),
      };

      if (activeTab === "bug") {
        if (!bugTitle.trim() || !bugDesc.trim()) { setError("Please fill in the title and description."); setSubmitting(false); return; }
        payload = { ...payload, title: bugTitle.trim(), message: bugDesc.trim(), submitter_email: bugEmail.trim() || null };
      } else if (activeTab === "data") {
        if (!dataProduct.trim() || !dataCorrect.trim()) { setError("Please fill in the product name and correct value."); setSubmitting(false); return; }
        payload = {
          ...payload,
          title: `Data issue: ${dataProduct.trim()}`,
          message: `Field: ${dataField || "unspecified"}\nReported value: ${dataReported || "unknown"}\nCorrect value: ${dataCorrect.trim()}`,
          context_product: dataProduct.trim(),
          field_name: dataField.trim() || null,
          reported_value: dataReported.trim() || null,
          correct_value: dataCorrect.trim(),
          source_url: dataSource.trim() || null,
          submitter_email: dataEmail.trim() || null,
        };
      } else {
        if (!featureTitle.trim() || !featureDesc.trim()) { setError("Please fill in the title and description."); setSubmitting(false); return; }
        payload = { ...payload, title: featureTitle.trim(), message: featureDesc.trim(), submitter_email: featureEmail.trim() || null };
      }

      const { data: inserted, error: dbError } = await supabase
        .from("feedback")
        .insert(payload)
        .select("id")
        .maybeSingle();
      if (dbError) throw dbError;

      // Fire email notification (non-blocking — don't fail submission if this errors)
      if (inserted?.id) {
        fetch(
          "https://brphbpdwbluahdhyasjt.supabase.co/functions/v1/unified-notify",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "feedback", record: { ...payload, id: inserted.id } }),
          }
        ).catch(() => {/* non-critical */});
      }

      setSubmitted(true);
    } catch (err) {
      console.error("Feedback submit error:", err);
      setError("Something went wrong — please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmitted(false);
    setBugTitle(""); setBugDesc("");
    setDataProduct(context?.productName ?? ""); setDataField(context?.fieldName ?? "");
    setDataReported(context?.reportedValue ?? ""); setDataCorrect(""); setDataSource("");
    setFeatureTitle(""); setFeatureDesc("");
    setError(null);
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-[95] bg-black/40 backdrop-blur-sm" />

      {/* Drawer */}
      <div
        ref={drawerRef}
        className="fixed bottom-0 right-0 sm:bottom-6 sm:right-6 z-[96] w-full sm:w-[440px] max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden"
        style={{ background: T.bg, border: `1px solid ${T.border}` }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 flex-shrink-0" style={{ borderBottom: `1px solid ${T.border}` }}>
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `color-mix(in srgb, ${T.accent} 12%, transparent)` }}
          >
            <i className="ri-feedback-line text-sm" style={{ color: T.accent }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: T.text }}>Send Feedback</p>
            <p className="text-[10px] mt-0.5" style={{ color: T.textFaint }}>Bug report · Data issue · Feature request</p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer flex-shrink-0"
            style={{ color: T.textFaint }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = T.surface; (e.currentTarget as HTMLElement).style.color = T.text; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = T.textFaint; }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {submitted ? (
          /* ── Success state ── */
          <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 text-center">
            <div
              className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4"
              style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}
            >
              <i className="ri-check-double-line text-[var(--color-success)] text-2xl" />
            </div>
            <p className="text-base font-bold mb-2" style={{ color: T.text }}>Thanks for the feedback!</p>
            <p className="text-sm leading-relaxed mb-6 max-w-xs" style={{ color: T.textMuted }}>
              {activeTab === "bug" && "We'll investigate and fix it as soon as possible."}
              {activeTab === "data" && "Our team will verify and update the product data. You're helping keep the database accurate."}
              {activeTab === "feature" && "Your idea has been added to our backlog. Check the roadmap to see it and vote on others."}
            </p>
            <div className="flex gap-2 flex-wrap justify-center">
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.textMuted }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = T.text; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = T.textMuted; }}
              >
                <i className="ri-add-line" /> Submit another
              </button>
              {activeTab === "feature" && (
                <a href="/roadmap" onClick={onClose} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)", color: "var(--color-success)" }}>
                  <i className="ri-map-2-line" /> View roadmap
                </a>
              )}
              <button
                onClick={onClose}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={{ background: `color-mix(in srgb, ${T.accent} 15%, transparent)`, border: `1px solid color-mix(in srgb, ${T.accent} 30%, transparent)`, color: T.accent }}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tab bar */}
            <div className="flex flex-shrink-0" style={{ borderBottom: `1px solid ${T.border}` }}>
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); setError(null); }}
                  className="flex-1 flex flex-col items-center gap-1 py-3 px-2 text-center transition-all cursor-pointer border-b-2"
                  style={
                    activeTab === tab.id
                      ? { borderColor: "currentColor", color: tab.color.replace("text-", "#").replace("red-", "var(--color-danger)").replace("amber-", "#f59e0b").replace("emerald-", "var(--color-success)"), background: T.surface }
                      : { borderColor: "transparent", color: T.textFaint }
                  }
                >
                  <i className={`${tab.icon} text-base`} />
                  <span className="text-[9px] font-bold uppercase tracking-wide whitespace-nowrap">{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Tab description */}
            <div className={`px-5 py-2.5 flex-shrink-0 ${accent.bg}`} style={{ borderBottom: `1px solid ${T.border}` }}>
              <p className={`text-[10px] ${accent.text} flex items-center gap-1.5`}>
                <i className={`${TABS.find(t => t.id === activeTab)?.icon} text-[10px]`} />
                {TABS.find(t => t.id === activeTab)?.desc}
              </p>
            </div>

            {/* Form body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">

              {/* ── BUG REPORT ── */}
              {activeTab === "bug" && (
                <>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>
                      What went wrong? <span style={{ color: "var(--color-danger)" }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={bugTitle}
                      onChange={e => setBugTitle(e.target.value)}
                      placeholder="e.g. Panel fit calculator shows wrong count"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>
                      Steps to reproduce / what you expected <span style={{ color: "var(--color-danger)" }}>*</span>
                    </label>
                    <textarea
                      value={bugDesc}
                      onChange={e => setBugDesc(e.target.value)}
                      rows={4}
                      maxLength={500}
                      placeholder="1. I went to the panel step&#10;2. Entered 3m × 1.5m zone&#10;3. Expected 4 panels but got 2"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors resize-none"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                    <p className="text-[9px] mt-1 text-right" style={{ color: T.textFaint }}>{bugDesc.length}/500</p>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: T.surface, border: `1px solid ${T.border}` }}>
                    <i className="ri-map-pin-line text-xs flex-shrink-0" style={{ color: T.textFaint }} />
                    <p className="text-[10px] flex-1" style={{ color: T.textFaint }}>Page: <span className="font-mono" style={{ color: T.textMuted }}>{currentPage}</span></p>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>Your email (optional — for follow-up)</label>
                    <input
                      type="email"
                      value={bugEmail}
                      onChange={e => setBugEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                  </div>
                </>
              )}

              {/* ── DATA ISSUE ── */}
              {activeTab === "data" && (
                <>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>
                      Product name <span style={{ color: "#f59e0b" }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={dataProduct}
                      onChange={e => setDataProduct(e.target.value)}
                      placeholder="e.g. Victron SmartSolar 100/30"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>Which field is wrong?</label>
                      <input
                        type="text"
                        value={dataField}
                        onChange={e => setDataField(e.target.value)}
                        placeholder="e.g. Max PV voltage"
                        className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                        style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>Value shown on site</label>
                      <input
                        type="text"
                        value={dataReported}
                        onChange={e => setDataReported(e.target.value)}
                        placeholder="e.g. 75V"
                        className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                        style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>
                      Correct value <span style={{ color: "#f59e0b" }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={dataCorrect}
                      onChange={e => setDataCorrect(e.target.value)}
                      placeholder="e.g. 100V"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>Source URL (datasheet / manufacturer page)</label>
                    <input
                      type="url"
                      value={dataSource}
                      onChange={e => setDataSource(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>Your email (optional)</label>
                    <input
                      type="email"
                      value={dataEmail}
                      onChange={e => setDataEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                  </div>
                </>
              )}

              {/* ── FEATURE REQUEST ── */}
              {activeTab === "feature" && (
                <>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>
                      Feature title <span style={{ color: "var(--color-success)" }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={featureTitle}
                      onChange={e => setFeatureTitle(e.target.value)}
                      placeholder="e.g. Export component list as PDF"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>
                      Describe the feature <span style={{ color: "var(--color-success)" }}>*</span>
                    </label>
                    <textarea
                      value={featureDesc}
                      onChange={e => setFeatureDesc(e.target.value)}
                      rows={4}
                      maxLength={500}
                      placeholder="What would it do? Why would it be useful? Any examples from other tools?"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors resize-none"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                    <p className="text-[9px] mt-1 text-right" style={{ color: T.textFaint }}>{featureDesc.length}/500</p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg px-3 py-2.5" style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.15)" }}>
                    <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <i className="ri-map-2-line text-[var(--color-success)]/60 text-xs" />
                    </div>
                    <p className="text-[10px] text-[var(--color-success)]/60 leading-relaxed">
                      Feature requests go on our public roadmap. Others can upvote your idea — popular requests get prioritised.
                    </p>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: T.textFaint }}>Your email (optional)</label>
                    <input
                      type="email"
                      value={featureEmail}
                      onChange={e => setFeatureEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg px-3 py-2 text-xs outline-none transition-colors"
                      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 40%, transparent)`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    />
                  </div>
                </>
              )}

              {/* Error */}
              {error && (
                <div className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}>
                  <i className="ri-error-warning-line text-[var(--color-danger)] text-xs flex-shrink-0" />
                  <p className="text-xs text-[var(--color-danger)]">{error}</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-4 flex items-center gap-3 flex-shrink-0" style={{ borderTop: `1px solid ${T.border}` }}>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${accent.btn}`}
              >
                {submitting ? (
                  <><div className="w-3.5 h-3.5 border border-current/30 border-t-current rounded-full animate-spin" />Submitting...</>
                ) : (
                  <><i className="ri-send-plane-line" />Submit {TABS.find(t => t.id === activeTab)?.label}</>
                )}
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={{ border: `1px solid ${T.border}`, color: T.textMuted }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = T.text; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = T.textMuted; }}
              >
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
