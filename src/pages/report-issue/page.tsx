import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import { supabase } from "@/lib/supabase";

const bg = "#f8f6f1";
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";

type ReportType = "security" | "spec" | "fact" | "bug" | null;

interface BugForm {
  title: string;
  description: string;
  steps: string;
  expected: string;
  actual: string;
  severity: "low" | "medium" | "high" | "critical";
}

const REPORT_CARDS = [
  {
    id: "security" as const,
    icon: "ri-shield-keyhole-line",
    title: "Security Vulnerability",
    subtitle: "Private disclosure",
    description: "Found a security issue? Report it privately. We respond within 48 hours and credit you in our Hall of Fame.",
    color: "#ef4444",
    badge: "Private",
    badgeColor: "#ef4444",
    points: 50,
    cta: "Report Securely",
    note: "Your report is private and only visible to admins.",
  },
  {
    id: "spec" as const,
    icon: "ri-database-2-line",
    title: "Inaccurate Product Spec",
    subtitle: "Spec correction queue",
    description: "Spotted wrong specs on a product? Submit a correction. Verified corrections earn reputation points and a changelog credit.",
    color: "var(--color-warning)",
    badge: "30 pts",
    badgeColor: "var(--color-warning)",
    points: 30,
    cta: "Submit Correction",
    note: "Goes to the Spec Review queue for verification.",
  },
  {
    id: "fact" as const,
    icon: "ri-check-double-line",
    title: "Challenge a Fact Check",
    subtitle: "Fact check debate",
    description: "Disagree with a fact-check verdict? Submit counter-evidence. If upheld, you earn points and the record gets corrected.",
    color: "var(--color-success)",
    badge: "40 pts",
    badgeColor: "var(--color-success)",
    points: 40,
    cta: "Challenge Claim",
    note: "Goes to the Fact Check queue for arbiter review.",
  },
  {
    id: "bug" as const,
    icon: "ri-bug-line",
    title: "Platform Bug",
    subtitle: "Bug report",
    description: "Found something broken? Report it. Verified bugs earn reputation points and get credited when the fix ships.",
    color: "#8b5cf6",
    badge: "20 pts",
    badgeColor: "#8b5cf6",
    points: 20,
    cta: "Report Bug",
    note: "Goes to the Testing queue for verification.",
  },
];

function SecurityForm({ onClose, accent }: { onClose: () => void; accent: string }) {
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    await supabase.from("bug_reports").insert({
      title: `[SECURITY] ${title.trim()}`,
      description: description.trim(),
      severity,
      status: "open",
      reported_by: user?.id ?? null,
      category: "security",
      is_private: true,
    });
    setSubmitted(true);
    setSubmitting(false);
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#22c55e15", border: "1px solid #22c55e25" }}>
          <i className="ri-shield-check-line text-3xl text-[var(--color-success)]" />
        </div>
        <p className="text-lg font-extrabold mb-2" style={{ color: text }}>Report received</p>
        <p className="text-sm mb-1" style={{ color: textMuted }}>We&apos;ll respond within 48 hours.</p>
        <p className="text-xs mb-6" style={{ color: textFaint }}>Your report is private and only visible to admins.</p>
        <button onClick={onClose} className="px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
          Done
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl p-3" style={{ background: "#ef444408", border: "1px solid #ef444420" }}>
        <div className="flex items-center gap-2">
          <i className="ri-lock-line text-xs text-[var(--color-danger)]" />
          <p className="text-xs font-semibold" style={{ color: textMuted }}>This report is private. Only admins can see it.</p>
        </div>
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>Vulnerability Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. XSS in community post editor"
          className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none"
          style={{ background: bg, border: `1px solid ${border}`, color: text }}
        />
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>Severity</label>
        <div className="flex gap-2 flex-wrap">
          {(["low", "medium", "high", "critical"] as const).map((s) => {
            const colors: Record<string, string> = { low: "var(--color-success)", medium: "#eab308", high: "var(--color-warning)", critical: "#ef4444" };
            return (
              <button
                key={s}
                onClick={() => setSeverity(s)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer capitalize whitespace-nowrap transition-all"
                style={severity === s
                  ? { background: `${colors[s]}15`, border: `1px solid ${colors[s]}35`, color: colors[s] }
                  : { background: cardBg, border: `1px solid ${border}`, color: textMuted }
                }
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>Description &amp; Steps to Reproduce</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, 500))}
          placeholder="Describe the vulnerability, how to reproduce it, and what impact it could have..."
          rows={5}
          className="w-full rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none"
          style={{ background: bg, border: `1px solid ${border}`, color: text }}
        />
        <p className="text-[10px] mt-1 text-right" style={{ color: textFaint }}>{description.length}/500</p>
      </div>
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={!title.trim() || !description.trim() || submitting}
          className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ background: "#ef4444" }}
        >
          {submitting ? "Submitting..." : "Submit Securely"}
        </button>
      </div>
    </div>
  );
}

function BugReportForm({ onClose, accent }: { onClose: () => void; accent: string }) {
  const { user } = useAuth();
  const [form, setForm] = useState<BugForm>({ title: "", description: "", steps: "", expected: "", actual: "", severity: "medium" });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.description.trim()) return;
    setSubmitting(true);
    const fullDesc = [
      form.description,
      form.steps ? `\n\nSteps to reproduce:\n${form.steps}` : "",
      form.expected ? `\n\nExpected: ${form.expected}` : "",
      form.actual ? `\n\nActual: ${form.actual}` : "",
    ].join("").trim();

    await supabase.from("bug_reports").insert({
      title: form.title.trim(),
      description: fullDesc,
      severity: form.severity,
      status: "open",
      reported_by: user?.id ?? null,
      category: "community_report",
    });
    setSubmitted(true);
    setSubmitting(false);
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#8b5cf615", border: "1px solid #8b5cf625" }}>
          <i className="ri-checkbox-circle-line text-3xl" style={{ color: "#8b5cf6" }} />
        </div>
        <p className="text-lg font-extrabold mb-2" style={{ color: text }}>Bug reported!</p>
        <p className="text-sm mb-1" style={{ color: textMuted }}>Our testing team will verify and triage it.</p>
        <p className="text-xs mb-6" style={{ color: textFaint }}>You&apos;ll earn 20 reputation points when it&apos;s verified.</p>
        <button onClick={onClose} className="px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
          Done
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>Bug Title</label>
        <input
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          placeholder="e.g. Load calculator crashes when adding 3rd load"
          className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none"
          style={{ background: bg, border: `1px solid ${border}`, color: text }}
        />
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>Severity</label>
        <div className="flex gap-2 flex-wrap">
          {(["low", "medium", "high", "critical"] as const).map((s) => {
            const colors: Record<string, string> = { low: "var(--color-success)", medium: "#eab308", high: "var(--color-warning)", critical: "#ef4444" };
            return (
              <button
                key={s}
                onClick={() => setForm((f) => ({ ...f, severity: s }))}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer capitalize whitespace-nowrap transition-all"
                style={form.severity === s
                  ? { background: `${colors[s]}15`, border: `1px solid ${colors[s]}35`, color: colors[s] }
                  : { background: cardBg, border: `1px solid ${border}`, color: textMuted }
                }
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>What happened?</label>
        <textarea
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value.slice(0, 500) }))}
          placeholder="Describe the bug..."
          rows={3}
          className="w-full rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none"
          style={{ background: bg, border: `1px solid ${border}`, color: text }}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>Steps to reproduce</label>
          <textarea
            value={form.steps}
            onChange={(e) => setForm((f) => ({ ...f, steps: e.target.value.slice(0, 300) }))}
            placeholder="1. Go to...\n2. Click...\n3. See error"
            rows={3}
            className="w-full rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none"
            style={{ background: bg, border: `1px solid ${border}`, color: text }}
          />
        </div>
        <div>
          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>Expected</label>
            <input
              value={form.expected}
              onChange={(e) => setForm((f) => ({ ...f, expected: e.target.value }))}
              placeholder="What should have happened?"
              className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none"
              style={{ background: bg, border: `1px solid ${border}`, color: text }}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: textFaint }}>Actual</label>
            <input
              value={form.actual}
              onChange={(e) => setForm((f) => ({ ...f, actual: e.target.value }))}
              placeholder="What actually happened?"
              className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none"
              style={{ background: bg, border: `1px solid ${border}`, color: text }}
            />
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={!form.title.trim() || !form.description.trim() || submitting}
          className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ background: "#8b5cf6" }}
        >
          {submitting ? "Submitting..." : "Report Bug"}
        </button>
      </div>
    </div>
  );
}

export default function ReportIssuePage() {
  const navigate = useNavigate();
  const palette = usePalette();
  const accent = palette.learn;
  const [activeForm, setActiveForm] = useState<ReportType>(null);

  const handleCardClick = (id: ReportType) => {
    if (id === "spec") { navigate("/spec-review"); return; }
    if (id === "fact") { navigate("/fact-check"); return; }
    setActiveForm(id);
  };

  return (
    <PageShell
      seoTitle="Sentinel Program — Security & Bug Reports | DIY Off-Grid Advisor"
      seoDescription="Found something wrong? Report security issues, inaccurate specs, disputed facts, or platform bugs. Your report earns reputation points."
      seoKeywords="security report, bug report, off-grid platform security, sentinel program"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Report Issue" }]}
          title="Help Us Build a Better Platform"
          subtitle="Found something wrong? Whether it's a security issue, an inaccurate spec, a disputed fact, or a broken feature — your report earns reputation points and makes the platform safer for everyone."
          badge={{ label: "Sentinel Program", color: accent, icon: "ri-shield-star-line" }}
        />
      }
    >
      <div className="max-w-5xl mx-auto py-16">
          {!activeForm ? (
            <>
              <p className="text-[10px] font-black uppercase tracking-widest text-center mb-8" style={{ color: textFaint }}>Choose your report type</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {REPORT_CARDS.map((card) => (
                  <button
                    key={card.id}
                    onClick={() => handleCardClick(card.id)}
                    className="text-left rounded-2xl p-6 transition-all cursor-pointer group"
                    style={{ background: cardBg, border: `1px solid ${border}` }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.borderColor = card.color;
                      (e.currentTarget as HTMLElement).style.background = `${card.color}04`;
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.borderColor = border;
                      (e.currentTarget as HTMLElement).style.background = cardBg;
                    }}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${card.color}12`, border: `1px solid ${card.color}20` }}>
                        <i className={`${card.icon} text-xl`} style={{ color: card.color }} />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black px-2.5 py-1 rounded-full" style={{ background: `${card.badgeColor}12`, color: card.badgeColor, border: `1px solid ${card.badgeColor}25` }}>
                          {card.badge}
                        </span>
                      </div>
                    </div>
                    <h3 className="text-base font-extrabold mb-1" style={{ color: text }}>{card.title}</h3>
                    <p className="text-[11px] font-semibold mb-3" style={{ color: card.color }}>{card.subtitle}</p>
                    <p className="text-sm leading-relaxed mb-4" style={{ color: textMuted }}>{card.description}</p>
                    <div className="flex items-center justify-between">
                      <p className="text-[10px]" style={{ color: textFaint }}>{card.note}</p>
                      <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: card.color }}>
                        {card.cta}
                        <i className="ri-arrow-right-line text-xs" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Sentinel ladder teaser */}
              <div className="mt-12 rounded-2xl p-6" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${accent}15` }}>
                    <i className="ri-award-line text-lg" style={{ color: accent }} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold" style={{ color: text }}>The Sentinel Ladder</p>
                    <p className="text-xs" style={{ color: textMuted }}>Earn reputation points to unlock contributor privileges</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { tier: "Spotter", pts: "100+", icon: "ri-eye-line", desc: "Submit corrections & challenges" },
                    { tier: "Sleuth", pts: "500+", icon: "ri-search-eye-line", desc: "Peer review submissions" },
                    { tier: "Guardian", pts: "1,000+", icon: "ri-shield-user-line", desc: "Approve low-risk corrections" },
                    { tier: "Sentinel", pts: "2,500+", icon: "ri-star-line", desc: "Profile highlight + advisory access" },
                  ].map((tier) => (
                    <div key={tier.tier} className="rounded-xl p-3" style={{ background: cardBg, border: `1px solid ${border}` }}>
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg mb-2" style={{ background: `${accent}12` }}>
                        <i className={`${tier.icon} text-sm`} style={{ color: accent }} />
                      </div>
                      <p className="text-xs font-extrabold" style={{ color: text }}>{tier.tier}</p>
                      <p className="text-[10px] font-bold mb-1" style={{ color: accent }}>{tier.pts} pts</p>
                      <p className="text-[10px]" style={{ color: textFaint }}>{tier.desc}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between mt-4 flex-wrap gap-2">
                  <p className="text-xs" style={{ color: textMuted }}>No cash rewards — just reputation, recognition, and community standing.</p>
                  <a href="/security/hall-of-fame" className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: accent }}>
                    View Hall of Fame <i className="ri-arrow-right-line text-xs" />
                  </a>
                </div>
              </div>
            </>
          ) : (
            <div className="max-w-2xl mx-auto">
              <button
                onClick={() => setActiveForm(null)}
                className="flex items-center gap-1.5 text-sm font-semibold mb-6 cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
                style={{ color: textMuted }}
              >
                <i className="ri-arrow-left-line text-sm" />Back to report types
              </button>
              <div className="rounded-2xl p-6" style={{ background: cardBg, border: `1px solid ${border}` }}>
                {(() => {
                  const card = REPORT_CARDS.find((c) => c.id === activeForm)!;
                  return (
                    <>
                      <div className="flex items-center gap-3 mb-6 pb-4" style={{ borderBottom: `1px solid ${border}` }}>
                        <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${card.color}12` }}>
                          <i className={`${card.icon} text-lg`} style={{ color: card.color }} />
                        </div>
                        <div>
                          <h2 className="text-base font-extrabold" style={{ color: text }}>{card.title}</h2>
                          <p className="text-xs" style={{ color: textMuted }}>{card.note}</p>
                        </div>
                      </div>
                      {activeForm === "security" && <SecurityForm onClose={() => setActiveForm(null)} accent={accent} />}
                      {activeForm === "bug" && <BugReportForm onClose={() => setActiveForm(null)} accent={accent} />}
                    </>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
    </PageShell>
  );
}
