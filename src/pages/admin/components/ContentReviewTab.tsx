import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

type ReviewStatus = "not_started" | "in_review" | "approved";

interface PageVerification {
  id?: string;
  page: string;
  page_label: string;
  verified_at?: string;
  verified_by?: string;
  notes?: string;
}

interface CommunitySignals {
  feedbackTotal: number;
  feedbackHelpful: number;
  learnRequests: number;
  bugReports: number;
}

interface ContentPage {
  id: string;
  label: string;
  route: string;
  priority: "critical" | "high" | "medium" | "low";
  description: string;
  recommendations: string[];
  todoIfNotFinal: string[];
}

const PRIORITY_CONFIG = {
  critical: { label: "Critical", color: "text-[var(--color-danger)]",   bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]" },
  high:     { label: "High",     color: "text-[#f97316]", bg: "bg-[#f97316]/10", border: "border-[#f97316]/25" },
  medium:   { label: "Medium",   color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" },
  low:      { label: "Low",      color: "text-[var(--color-ink-muted)]",  bg: "bg-[var(--color-surface-alt)]",      border: "border-[var(--color-border)]" },
};

const STATUS_CONFIG: Record<ReviewStatus, { label: string; icon: string; color: string; bg: string; border: string }> = {
  not_started: { label: "Not Started", icon: "ri-circle-line",       color: "text-white/30",    bg: "bg-[var(--color-surface-alt)]",        border: "border-[var(--color-border)]" },
  in_review:   { label: "In Review",   icon: "ri-eye-line",          color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_12%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" },
  approved:    { label: "Approved",    icon: "ri-check-double-line",  color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]" },
};

const CONTENT_PAGES: ContentPage[] = [
  {
    id: "electrical-basics",
    label: "Electrical 101",
    route: "/electrical-basics",
    priority: "high",
    description: "18-chapter beginner guide covering DC fundamentals, battery types, charging, solar basics and safety.",
    recommendations: [
      "Verify all voltage/current examples use correct Australian standards",
      "Check that lithium vs AGM comparisons reflect current market pricing",
      "Ensure the safety chapter covers AS/NZS 3000 wiring rules",
      "Add a 'what to read next' link at the end of each chapter",
      "Confirm all diagrams match the actual component wizard outputs",
    ],
    todoIfNotFinal: [
      "Read through all 18 chapters end-to-end",
      "Flag any calculations that need expert sign-off",
      "Check all internal links still resolve correctly",
      "Verify glossary terms match the /glossary page definitions",
    ],
  },
  {
    id: "electrical-deep-dive",
    label: "Electrical Deep Dive",
    route: "/electrical-deep-dive",
    priority: "high",
    description: "Advanced technical reference covering derating, cable sizing, MPPT calculations, BMS specs and system design.",
    recommendations: [
      "All cable sizing tables must reference AS/NZS 3008.1.1",
      "Derating factors should match the cable checker tool outputs exactly",
      "MPPT sizing examples should use real products from the component database",
      "Add worked examples for common system sizes (100Ah, 200Ah, 400Ah)",
      "Cross-reference with the Component Wizard results step",
    ],
    todoIfNotFinal: [
      "Have an electrician verify all derating calculations",
      "Check MPPT sizing formulas against manufacturer specs",
      "Ensure all product references exist in the product database",
      "Verify BMS specs are current for top-selling batteries",
    ],
  },
  {
    id: "guides",
    label: "How-To Guides",
    route: "/guides",
    priority: "high",
    description: "20+ step-by-step installation and setup guides covering panels, batteries, inverters, wiring and more.",
    recommendations: [
      "Each guide should have a difficulty rating and estimated time",
      "Add tool/parts lists at the start of each installation guide",
      "Ensure safety warnings are prominent and consistent across all guides",
      "Link each guide to relevant products in the component database",
      "Add a 'common mistakes' section to the top 5 most-read guides",
    ],
    todoIfNotFinal: [
      "Audit all 20+ guides for accuracy",
      "Check that step photos/diagrams are clear and correctly labelled",
      "Verify all product links resolve to real products",
      "Test that the guide search returns relevant results",
    ],
  },
  {
    id: "site-guide",
    label: "Site Guide",
    route: "/site-guide",
    priority: "critical",
    description: "The main onboarding reference — must accurately reflect the 4-step workflow: My Systems → Locations → Loads → Components.",
    recommendations: [
      "Must match the current 4-step flow exactly — any drift here confuses new users",
      "Add screenshots of each step from the actual app",
      "Include a 'what happens next' section after each step",
      "Link directly to each tool from the relevant section",
      "Add a FAQ section for the most common onboarding questions",
    ],
    todoIfNotFinal: [
      "Walk through the entire 4-step flow yourself and compare to the guide",
      "Update any screenshots that show old UI",
      "Verify all links in the guide go to the correct pages",
      "Check the guide matches what the onboarding modal says",
    ],
  },
  {
    id: "troubleshooting",
    label: "Troubleshooting Guide",
    route: "/troubleshooting",
    priority: "medium",
    description: "Diagnostic guide for common solar/battery issues — flat battery, no charge, inverter faults, BMS trips.",
    recommendations: [
      "Add a quick-diagnosis flowchart at the top",
      "Link each issue to the relevant community Q&A threads",
      "Include voltage readings that indicate each fault condition",
      "Add a 'when to call an electrician' section",
      "Cross-reference with the cable checker and component wizard",
    ],
    todoIfNotFinal: [
      "Verify all diagnostic steps are technically accurate",
      "Check that fault descriptions match real-world symptoms",
      "Add any new fault types reported in community Q&A",
    ],
  },
  {
    id: "faq",
    label: "FAQ",
    route: "/faq",
    priority: "medium",
    description: "40+ questions covering system sizing, product selection, installation, regulations and pricing.",
    recommendations: [
      "Pull the top 10 most-asked community questions and add them",
      "Ensure pricing FAQs reflect current market rates",
      "Add a 'can I do this myself?' section for DIY vs professional install",
      "Link each FAQ answer to the relevant deep-dive content",
      "Add schema.org FAQPage markup for SEO",
    ],
    todoIfNotFinal: [
      "Read all 40+ answers and check for accuracy",
      "Update any answers that reference old product names or prices",
      "Check that all internal links still work",
    ],
  },
  {
    id: "buyers-guide",
    label: "Buyer\'s Guide",
    route: "/buyers-guide",
    priority: "medium",
    description: "Product selection guide covering batteries, panels, inverters, chargers and accessories with recommendations by use case.",
    recommendations: [
      "Ensure all recommended products exist in the component database",
      "Add price ranges that reflect current market (mid-2025)",
      "Include a 'best for budget / best for quality' breakdown per category",
      "Link each recommendation to the compare tool",
      "Add a 'what to avoid' section for common cheap products with issues",
    ],
    todoIfNotFinal: [
      "Verify all product recommendations are still available",
      "Update pricing to reflect current market",
      "Check that brand recommendations align with verified partners",
    ],
  },
  {
    id: "regulations",
    label: "Regulations",
    route: "/regulations",
    priority: "medium",
    description: "Standards and compliance guide covering AU/NZ, EU, USA and Marine regulations for solar and battery installations.",
    recommendations: [
      "Verify AS/NZS 3000 references are current edition",
      "Add state-by-state AU variations (QLD, NSW, VIC differ on some rules)",
      "Include a 'what needs a licensed electrician' summary box",
      "Add links to official standards bodies for each region",
      "Note any recent regulatory changes (2024-2025)",
    ],
    todoIfNotFinal: [
      "Have a licensed electrician verify all AU/NZ content",
      "Check EU and USA sections against current standards",
      "Verify Marine standards are current (ABYC, ISO 13297)",
    ],
  },
  {
    id: "glossary",
    label: "Glossary",
    route: "/glossary",
    priority: "low",
    description: "Technical term definitions used across the platform — must be consistent with all other content.",
    recommendations: [
      "Ensure all terms used in Electrical 101 and Deep Dive are defined here",
      "Add abbreviations section (SOC, BMS, MPPT, PWM, etc.)",
      "Link glossary terms back to the relevant content pages",
      "Check definitions match industry-standard usage",
    ],
    todoIfNotFinal: [
      "Cross-reference with Electrical 101 and Deep Dive for missing terms",
      "Verify all definitions are technically accurate",
    ],
  },
];

// ── Community signals fetcher ──
async function fetchSignals(pageId: string): Promise<CommunitySignals> {
  const [sfRes, lrRes, fbRes] = await Promise.all([
    supabase.from("section_feedback").select("helpful").eq("page", pageId),
    supabase.from("learn_requests").select("id").eq("page", pageId),
    supabase.from("feedback").select("id, type").eq("page", pageId),
  ]);

  const sfData = sfRes.data ?? [];
  const lrData = lrRes.data ?? [];
  const fbData = fbRes.data ?? [];

  return {
    feedbackTotal:   sfData.length,
    feedbackHelpful: sfData.filter((r) => r.helpful).length,
    learnRequests:   lrData.length,
    bugReports:      fbData.filter((r) => r.type === "bug" || r.type === "error").length,
  };
}

// ── Status cycle dropdown ──
function StatusDropdown({
  status,
  onChange,
}: {
  status: ReviewStatus;
  onChange: (s: ReviewStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const cfg = STATUS_CONFIG[status];
  const order: ReviewStatus[] = ["not_started", "in_review", "approved"];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap ${cfg.bg} ${cfg.border} ${cfg.color} hover:opacity-80`}
      >
        <i className={`${cfg.icon} text-[10px]`} />
        {cfg.label}
        <i className="ri-arrow-down-s-line text-[10px] opacity-60" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-20 bg-[var(--color-card)] border border-[var(--color-border)] rounded-xl overflow-hidden min-w-[150px]">
            {order.map((s) => {
              const c = STATUS_CONFIG[s];
              return (
                <button
                  key={s}
                  onClick={() => { onChange(s); setOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap hover:bg-[var(--color-surface-alt)] ${s === status ? c.color : "text-[var(--color-ink-muted)]"}`}
                >
                  <i className={`${c.icon} text-[10px]`} />
                  {c.label}
                  {s === status && <i className="ri-check-line text-[10px] ml-auto" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Signal pill ──
function SignalPill({ icon, value, label, color }: { icon: string; value: number; label: string; color: string }) {
  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/4 border border-[var(--color-border)]`}>
      <i className={`${icon} text-[11px] ${color}`} />
      <span className={`text-[11px] font-bold ${value > 0 ? color : "text-[var(--color-ink-faint)]"}`}>{value}</span>
      <span className="text-[10px] text-white/25">{label}</span>
    </div>
  );
}

// ── Page card ──
function PageCard({
  page,
  verification,
  onSave,
}: {
  page: ContentPage;
  verification: PageVerification | null;
  onSave: (page: ContentPage, notes: string, status: ReviewStatus) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [signals, setSignals] = useState<CommunitySignals | null>(null);
  const [loadingSignals, setLoadingSignals] = useState(false);
  const [notes, setNotes] = useState(verification?.notes ?? "");
  const [status, setStatus] = useState<ReviewStatus>(() => {
    if (!verification?.verified_at) return "not_started";
    return (verification.notes?.startsWith("[approved]") ? "approved" : "in_review") as ReviewStatus;
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Derive status from verification data
  useEffect(() => {
    if (!verification) { setStatus("not_started"); return; }
    if (verification.verified_at) {
      const storedStatus = verification.notes?.match(/^\[(\w+)\]/)?.[1] as ReviewStatus | undefined;
      setStatus(storedStatus ?? "approved");
    }
    const cleanNotes = verification.notes?.replace(/^\[\w+\]\s*/, "") ?? "";
    setNotes(cleanNotes);
  }, [verification]);

  const handleExpand = async () => {
    setExpanded((v) => !v);
    if (!signals && !loadingSignals) {
      setLoadingSignals(true);
      const s = await fetchSignals(page.id);
      setSignals(s);
      setLoadingSignals(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    await onSave(page, notes, status);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const pCfg = PRIORITY_CONFIG[page.priority];
  const sCfg = STATUS_CONFIG[status];
  const isApproved = status === "approved";
  const lastReviewed = verification?.verified_at
    ? new Date(verification.verified_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })
    : null;

  return (
    <div className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${isApproved ? "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" : "border-[var(--color-border)]"}`}>
      {/* Card header — always visible */}
      <button
        onClick={handleExpand}
        className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.02] transition-colors cursor-pointer text-left"
      >
        {/* Status dot */}
        <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
          status === "approved" ? "bg-[var(--color-success)]" : status === "in_review" ? "bg-[var(--color-warning)]" : "bg-white/15"
        }`} />

        {/* Label + meta */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className={`text-sm font-semibold ${isApproved ? "text-white/50" : "text-white/80"}`}>{page.label}</p>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${pCfg.bg} ${pCfg.border} ${pCfg.color}`}>
              {pCfg.label}
            </span>
            {lastReviewed && (
              <span className="text-[10px] text-white/25 flex items-center gap-1">
                <i className="ri-calendar-check-line text-[10px]" />
                Reviewed {lastReviewed}
              </span>
            )}
          </div>
          <p className="text-[10px] text-white/30 mt-0.5 truncate">{page.description}</p>
        </div>

        {/* Status badge */}
        <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border flex-shrink-0 ${sCfg.bg} ${sCfg.border} ${sCfg.color}`}>
          <i className={`${sCfg.icon} text-[10px]`} />
          {sCfg.label}
        </span>

        {/* Expand chevron */}
        <i className={`ri-arrow-down-s-line text-white/25 text-sm flex-shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {/* Expanded detail panel */}
      {expanded && (
        <div className="border-t border-white/6 px-4 pb-4 pt-3 flex flex-col gap-4">

          {/* Community signals */}
          <div>
            <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-2">Community Signals</p>
            {loadingSignals ? (
              <div className="flex items-center gap-2 text-white/25 text-xs">
                <i className="ri-loader-4-line animate-spin text-xs" />
                Loading signals...
              </div>
            ) : signals ? (
              <div className="flex flex-wrap gap-2">
                <SignalPill
                  icon="ri-thumb-up-line"
                  value={signals.feedbackHelpful}
                  label="helpful"
                  color="text-[var(--color-success)]"
                />
                <SignalPill
                  icon="ri-thumb-down-line"
                  value={signals.feedbackTotal - signals.feedbackHelpful}
                  label="not helpful"
                  color="text-[var(--color-danger)]"
                />
                <SignalPill
                  icon="ri-lightbulb-line"
                  value={signals.learnRequests}
                  label="content requests"
                  color="text-[var(--color-warning)]"
                />
                <SignalPill
                  icon="ri-bug-line"
                  value={signals.bugReports}
                  label="bug reports"
                  color="text-[var(--color-danger)]"
                />
                {signals.feedbackTotal === 0 && signals.learnRequests === 0 && signals.bugReports === 0 && (
                  <p className="text-[11px] text-[var(--color-ink-faint)] italic">No community signals yet for this page</p>
                )}
              </div>
            ) : null}
          </div>

          {/* Two-column: todo + recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* What to do if not final */}
            <div>
              <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-2">
                <i className="ri-checkbox-line text-[10px] mr-1" />
                If Not Yet Approved — Do This
              </p>
              <div className="flex flex-col gap-1.5">
                {page.todoIfNotFinal.map((todo, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <div className="w-4 h-4 rounded border border-white/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[8px] text-white/25 font-bold">{i + 1}</span>
                    </div>
                    <p className="text-[11px] text-white/50 leading-relaxed">{todo}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Recommendations */}
            <div>
              <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-2">
                <i className="ri-star-line text-[10px] mr-1" />
                Recommendations
              </p>
              <div className="flex flex-col gap-1.5">
                {page.recommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <i className="ri-arrow-right-s-line text-[#f97316] text-xs flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-white/50 leading-relaxed">{rec}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Notes + status + actions */}
          <div className="flex flex-col gap-3 pt-2 border-t border-white/6">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-[10px] font-black text-white/25 uppercase tracking-widest">Admin Notes</p>
              <div className="flex items-center gap-2">
                <StatusDropdown status={status} onChange={setStatus} />
                <Link
                  to={page.route}
                  target="_blank"
                  className="flex items-center gap-1 text-[10px] text-white/25 hover:text-[#f97316] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-external-link-line text-[10px]" />
                  Open page
                </Link>
              </div>
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add your review notes here — what you checked, what needs fixing, what's outstanding..."
              rows={3}
              maxLength={1000}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] resize-none focus:outline-none focus:border-[var(--color-border)] transition-colors"
            />
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10px] text-[var(--color-ink-faint)]">{notes.length}/1000 characters</p>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#f97316] text-white hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {saving ? (
                  <><i className="ri-loader-4-line animate-spin text-xs" /> Saving...</>
                ) : saved ? (
                  <><i className="ri-check-line text-xs" /> Saved!</>
                ) : (
                  <><i className="ri-save-line text-xs" /> Save Review</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main component ──
export default function ContentReviewTab() {
  const { profile } = useAuth();
  const [verifications, setVerifications] = useState<Record<string, PageVerification>>({});
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<ReviewStatus | "all">("all");
  const [toast, setToast] = useState<string | null>(null);

  const fetchVerifications = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("page_verifications")
      .select("*")
      .in("page", CONTENT_PAGES.map((p) => p.id));
    if (data) {
      const map: Record<string, PageVerification> = {};
      data.forEach((v) => { map[v.page] = v; });
      setVerifications(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchVerifications(); }, [fetchVerifications]);

  const handleSave = async (page: ContentPage, notes: string, status: ReviewStatus) => {
    const existing = verifications[page.id];
    const payload = {
      page: page.id,
      page_label: page.label,
      verified_at: new Date().toISOString(),
      verified_by: profile?.id,
      notes: `[${status}] ${notes}`.trim(),
    };

    let error;
    if (existing?.id) {
      ({ error } = await supabase.from("page_verifications").update(payload).eq("id", existing.id));
    } else {
      ({ error } = await supabase.from("page_verifications").insert(payload));
    }

    if (!error) {
      setVerifications((prev) => ({
        ...prev,
        [page.id]: { ...payload, id: existing?.id },
      }));
      setToast(`${page.label} review saved`);
      setTimeout(() => setToast(null), 3000);
    }
  };

  // Derive status for each page
  const getPageStatus = (pageId: string): ReviewStatus => {
    const v = verifications[pageId];
    if (!v?.verified_at) return "not_started";
    const match = v.notes?.match(/^\[(\w+)\]/);
    return (match?.[1] as ReviewStatus) ?? "approved";
  };

  const approved    = CONTENT_PAGES.filter((p) => getPageStatus(p.id) === "approved").length;
  const inReview    = CONTENT_PAGES.filter((p) => getPageStatus(p.id) === "in_review").length;
  const notStarted  = CONTENT_PAGES.filter((p) => getPageStatus(p.id) === "not_started").length;
  const total       = CONTENT_PAGES.length;

  const filtered = CONTENT_PAGES.filter((p) =>
    filterStatus === "all" ? true : getPageStatus(p.id) === filterStatus
  );

  return (
    <div className="flex flex-col gap-5">

      {/* Progress summary */}
      <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-5">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-3">
          <div>
            <p className="text-sm font-bold text-[var(--color-ink)]">Content Review Progress</p>
            <p className="text-[11px] text-white/30 mt-0.5">
              Click any page to expand — add notes, set status, and see community signals.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xl font-black text-white">{approved}<span className="text-white/30 text-sm font-normal">/{total}</span></p>
              <p className="text-[10px] text-white/30">approved</p>
            </div>
          </div>
        </div>
        {/* Segmented bar */}
        <div className="w-full h-2.5 bg-white/8 rounded-full overflow-hidden flex">
          <div className="h-full bg-[var(--color-success)] transition-all duration-700" style={{ width: `${(approved / total) * 100}%` }} />
          <div className="h-full bg-[var(--color-warning)] transition-all duration-700" style={{ width: `${(inReview / total) * 100}%` }} />
          <div className="h-full bg-white/15 transition-all duration-700" style={{ width: `${(notStarted / total) * 100}%` }} />
        </div>
        <div className="flex items-center gap-4 mt-2 flex-wrap">
          {[
            { dot: "bg-[var(--color-success)]", label: "Approved", count: approved },
            { dot: "bg-[var(--color-warning)]",   label: "In Review", count: inReview },
            { dot: "bg-white/20",    label: "Not Started", count: notStarted },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${item.dot}`} />
              <span className="text-[11px] text-[var(--color-ink-muted)]">{item.label} <strong className="text-[var(--color-ink-muted)]">{item.count}</strong></span>
            </div>
          ))}
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {([
          { id: "all",         label: "All Pages",   count: total },
          { id: "not_started", label: "Not Started", count: notStarted },
          { id: "in_review",   label: "In Review",   count: inReview },
          { id: "approved",    label: "Approved",    count: approved },
        ] as const).map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterStatus(f.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
              filterStatus === f.id
                ? "bg-[#f97316]/15 border-[#f97316]/30 text-[#f97316]"
                : "bg-transparent border-[var(--color-border)] text-white/35 hover:border-white/15 hover:text-[var(--color-ink-muted)]"
            }`}
          >
            {f.label}
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-white/8">{f.count}</span>
          </button>
        ))}
      </div>

      {/* Page cards */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <i className="ri-loader-4-line text-2xl text-white/30 animate-spin" />
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((page) => (
            <PageCard
              key={page.id}
              page={page}
              verification={verifications[page.id] ?? null}
              onSave={handleSave}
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
