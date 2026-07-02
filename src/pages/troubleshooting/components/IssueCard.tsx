import { Link } from "react-router-dom";
import { useEffect } from "react";
import GlossaryTerm from "@/components/feature/GlossaryTerm";

// ── TroubleText — wraps known glossary terms in cause/fix text ────────────────
const TROUBLE_TERM_MAP: { pattern: RegExp; term: string }[] = [
  { pattern: /\bMPPT\b/g, term: "MPPT" },
  { pattern: /\bBMS\b/g, term: "BMS" },
  { pattern: /\bLiFePO4\b/g, term: "LiFePO4" },
  { pattern: /\bAGM\b/g, term: "AGM" },
  { pattern: /\bVoc\b/g, term: "Voc" },
  { pattern: /\bClass T\b/g, term: "Class T" },
  { pattern: /\bANL\b/g, term: "ANL" },
  { pattern: /\bDoD\b/g, term: "DoD" },
  { pattern: /\bSoC\b/g, term: "SoC" },
  { pattern: /\bC-rate\b/g, term: "C-rate" },
  { pattern: /\bAWG\b/g, term: "AWG" },
  { pattern: /\bRCD\b/g, term: "RCD" },
  { pattern: /\bGFCI\b/g, term: "GFCI" },
  { pattern: /\bVSR\b/g, term: "VSR" },
  { pattern: /\bampacity\b/gi, term: "Ampacity" },
  { pattern: /\bvoltage drop\b/gi, term: "Voltage Drop" },
  { pattern: /\bshunt\b/gi, term: "Shunt" },
];

function TroubleText({ text }: { text: string }) {
  type Seg = { type: "text"; value: string } | { type: "term"; term: string; value: string };
  const segments: Seg[] = [{ type: "text", value: text }];
  for (const { pattern, term } of TROUBLE_TERM_MAP) {
    const next: Seg[] = [];
    for (const seg of segments) {
      if (seg.type !== "text") { next.push(seg); continue; }
      const parts = seg.value.split(pattern);
      const matches = seg.value.match(pattern) ?? [];
      parts.forEach((part, i) => {
        if (part) next.push({ type: "text", value: part });
        if (matches[i]) next.push({ type: "term", term, value: matches[i] });
      });
    }
    segments.splice(0, segments.length, ...next);
  }
  return (
    <>
      {segments.map((seg, i) =>
        seg.type === "term"
          ? <GlossaryTerm key={i} term={seg.term}>{seg.value}</GlossaryTerm>
          : <span key={i}>{seg.value}</span>
      )}
    </>
  );
}

export interface Issue {
  id: number;
  category: string;
  severity: string;
  problem: string;
  icon: string;
  color: string;
  causes: string[];
  fix: string;
}

export const SEVERITY_CONFIG = {
  high: { label: "High Priority", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" },
  medium: { label: "Medium", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" },
  low: { label: "Low", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" },
};

export const CATEGORIES = [
  { id: "all", label: "All Issues", icon: "ri-list-check-2" },
  { id: "solar", label: "Solar", icon: "ri-sun-line" },
  { id: "battery", label: "Battery", icon: "ri-battery-2-charge-line" },
  { id: "inverter", label: "Inverter", icon: "ri-plug-2-line" },
  { id: "dcdc", label: "DC-DC / Alternator", icon: "ri-car-line" },
  { id: "bms", label: "BMS", icon: "ri-shield-line" },
  { id: "wiring", label: "Wiring", icon: "ri-git-branch-line" },
  { id: "mppt", label: "MPPT", icon: "ri-cpu-line" },
  { id: "monitoring", label: "Monitoring", icon: "ri-dashboard-line" },
];

export function IssueCard({ issue, onOpen, resolved }: { issue: Issue; onOpen: () => void; resolved: boolean }) {
  const sev = SEVERITY_CONFIG[issue.severity as keyof typeof SEVERITY_CONFIG];
  return (
    <div
      className={`border rounded-xl p-5 cursor-pointer transition-all group relative ${resolved ? "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" : ""}`}
      style={{ background: "var(--color-card)", borderColor: resolved ? undefined : "var(--color-surface-border)" }}
      onClick={onOpen}
    >
      {resolved && (
        <div className="absolute top-3 right-3 w-5 h-5 flex items-center justify-center rounded-full border" style={{ background: "rgba(34,197,94,0.1)", borderColor: "rgba(34,197,94,0.25)" }}>
          <i className="ri-check-line text-[var(--color-success)] text-[10px]" />
        </div>
      )}
      <div className="flex items-start gap-4">
        <div className={`w-10 h-10 flex items-center justify-center ${sev.bg} rounded-xl border ${sev.border} flex-shrink-0`}>
          <i className={`${issue.icon} ${issue.color} text-lg`} />
        </div>
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="text-sm font-bold leading-snug group-hover:text-[var(--color-danger)] transition-colors" style={{ color: "var(--color-ink)" }}>{issue.problem}</h3>
            {!resolved && <i className="ri-arrow-right-line group-hover:text-[var(--color-danger)] transition-colors flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />}
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-2">
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${sev.bg} ${sev.border} ${sev.color}`}>
              {sev.label}
            </span>
            <span className="text-[10px] flex items-center gap-1 capitalize" style={{ color: "var(--color-ink-faint)" }}>
              <i className={`${CATEGORIES.find(c => c.id === issue.category)?.icon ?? "ri-circle-line"} text-[10px]`} />
              {issue.category}
            </span>
            <span className="text-[10px] flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-list-check-2 text-[10px]" />
              {issue.causes.length} causes
            </span>
            {resolved && (
              <span className="text-[10px] text-[var(--color-success)] flex items-center gap-1 ml-auto">
                <i className="ri-check-double-line text-[10px]" />Resolved
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function IssueDetail({ issue, onClose, resolved, onToggleResolved }: {
  issue: Issue;
  onClose: () => void;
  resolved: boolean;
  onToggleResolved: () => void;
}) {
  const sev = SEVERITY_CONFIG[issue.severity as keyof typeof SEVERITY_CONFIG];

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-16 px-4">
      <div className="w-full max-w-2xl rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}>
        <div className={`${sev.bg} border-b ${sev.border} px-6 py-5`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className={`w-12 h-12 flex items-center justify-center ${sev.bg} rounded-xl border ${sev.border} flex-shrink-0`}>
                <i className={`${issue.icon} ${issue.color} text-xl`} />
              </div>
              <div>
                <h2 className="text-lg font-black mb-1 leading-snug" style={{ color: "var(--color-ink)" }}>{issue.problem}</h2>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${sev.bg} ${sev.border} ${sev.color}`}>
                    {sev.label}
                  </span>
                  <span className="text-[10px] capitalize" style={{ color: "var(--color-ink-faint)" }}>{issue.category}</span>
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-xl transition-all cursor-pointer flex-shrink-0"
              style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
            >
              <i className="ri-close-line" />
            </button>
          </div>
        </div>

        <div className="px-6 py-6 space-y-5">
          <div>
            <p className="text-xs uppercase tracking-wider font-semibold mb-3" style={{ color: "var(--color-ink-faint)" }}>Most likely causes — check in this order:</p>
            <div className="space-y-2">
              {issue.causes.map((cause, j) => (
                <div key={j} className="flex items-start gap-3 rounded-lg p-3" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-surface-border)" }}>
                  <span className={`text-xs font-black ${issue.color} flex-shrink-0 w-5`}>{j + 1}.</span>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}><TroubleText text={cause} /></p>
                </div>
              ))}
            </div>
          </div>

          <div className={`flex items-start gap-3 ${sev.bg} border ${sev.border} rounded-xl p-4`}>
            <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 rounded-lg" style={{ background: "var(--color-card)" }}>
              <i className={`ri-lightbulb-line ${sev.color} text-sm`} />
            </div>
            <div>
              <p className={`text-xs font-bold ${sev.color} mb-1`}>Quick Fix</p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}><TroubleText text={issue.fix} /></p>
            </div>
          </div>

          <button
            onClick={onToggleResolved}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer border"
            style={resolved
              ? { background: "color-mix(in srgb, var(--color-success) 8%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 30%, transparent)", color: "var(--color-success)" }
              : { background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
            }
          >
            <i className={resolved ? "ri-check-double-line" : "ri-check-line"} />
            {resolved ? "Marked as resolved" : "Mark as resolved"}
          </button>

          <div className="bg-gradient-to-r from-[var(--color-success)]/10 to-transparent border border-[var(--color-success)]/20 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-10 h-10 flex items-center justify-center bg-[var(--color-success)]/10 rounded-xl flex-shrink-0">
              <i className="ri-user-voice-line text-[var(--color-success)]" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>Still stuck?</p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Book a free consultation — we&apos;ll diagnose your specific issue step by step.</p>
            </div>
            <Link to="/support-hub" onClick={onClose} className="flex items-center gap-2 bg-[var(--color-success)] hover:bg-[var(--color-success)] text-white text-xs font-semibold px-4 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap flex-shrink-0">
              Book Free Consult <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
