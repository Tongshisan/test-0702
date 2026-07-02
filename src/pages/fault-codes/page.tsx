import { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { supabase } from "@/lib/supabase";
import { useRigContext as useBuildContext } from "@/hooks/useRigContext";
import { useWatt } from "@/contexts/WattContext";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import { getFuzzySuggestion } from "@/lib/fuzzySearch";

interface FaultCode {
  id: string;
  brand: string;
  category: string;
  code: string;
  severity: "info" | "warning" | "critical" | "fatal";
  title: string;
  description: string;
  common_causes: string[];
  fix_steps: string[];
  affected_products: string[];
  confidence_score: number;
  fix_success_rate: number | null;
  source_url: string | null;
}

const SEVERITY_CONFIG = {
  info: { label: "Info", color: "text-[var(--color-info)]", bg: "bg-[var(--color-info)]/8", border: "border-[var(--color-info)]/20", dot: "bg-[var(--color-info)]" },
  warning: { label: "Warning", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", dot: "bg-[var(--color-warning)]" },
  critical: { label: "Critical", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", dot: "bg-[var(--color-danger)]" },
  fatal: { label: "Fatal", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)]", dot: "bg-[var(--color-danger)]" },
};

const BRAND_COLORS: Record<string, string> = {
  Victron: "#3b82f6",
  Renogy: "var(--color-warning)",
  REDARC: "#10b981",
  "Battle Born": "#8b5cf6",
  "Blue Sea": "#06b6d4",
};

function ConfidenceBar({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = pct >= 90 ? "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]0" : pct >= 70 ? "bg-[var(--color-warning)]" : "bg-[var(--color-danger)]";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1 rounded-full bg-stone-100 overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[10px] text-stone-400 tabular-nums">{pct}%</span>
    </div>
  );
}

function FaultCodeCard({ code, onOpen }: { code: FaultCode; onOpen: () => void }) {
  const sev = SEVERITY_CONFIG[code.severity];
  const brandColor = BRAND_COLORS[code.brand] ?? "#6b7280";

  return (
    <div
      onClick={onOpen}
      className="bg-white border border-stone-200 rounded-xl p-4 cursor-pointer hover:border-stone-300 transition-all group"
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 flex flex-col items-center gap-1">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl text-white font-black text-[10px]"
            style={{ background: brandColor }}
          >
            {code.brand.slice(0, 2).toUpperCase()}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="min-w-0">
              <span
                className="inline-block text-xs font-black mr-2"
                style={{ color: brandColor }}
              >
                {code.code}
              </span>
              <span className="text-xs font-semibold text-stone-800 group-hover:text-stone-900">{code.title}</span>
            </div>
            <i className="ri-arrow-right-line text-stone-300 group-hover:text-stone-500 transition-colors flex-shrink-0 text-xs mt-0.5" />
          </div>
          <p className="text-[11px] text-stone-500 leading-relaxed line-clamp-2 mb-2">{code.description}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full ${sev.bg} ${sev.border} ${sev.color} border`}>
              {sev.label}
            </span>
            <span className="text-[10px] text-stone-400">{code.category}</span>
            <span className="text-[10px] text-stone-300">·</span>
            <span className="text-[10px] text-stone-400">{code.common_causes.length} cause{code.common_causes.length !== 1 ? "s" : ""}</span>
            {code.confidence_score >= 0.9 && (
              <span className="text-[9px] font-semibold text-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] px-1.5 py-0.5 rounded-full">Verified</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FaultCodeDetail({ code, onClose }: { code: FaultCode; onClose: () => void }) {
  const sev = SEVERITY_CONFIG[code.severity];
  const brandColor = BRAND_COLORS[code.brand] ?? "#6b7280";
  const [helpful, setHelpful] = useState<"yes" | "no" | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-stone-900/60 backdrop-blur-sm pt-8 pb-16 px-4">
      <div className="w-full max-w-2xl bg-white border border-stone-200 rounded-2xl overflow-hidden">
        {/* Header */}
        <div className={`${sev.bg} border-b ${sev.border} px-6 py-5`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div
                className="w-12 h-12 flex items-center justify-center rounded-xl text-white font-black text-sm flex-shrink-0"
                style={{ background: brandColor }}
              >
                {code.brand.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-base font-black" style={{ color: brandColor }}>{code.code}</span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${sev.bg} ${sev.border} ${sev.color}`}>
                    {sev.label}
                  </span>
                </div>
                <h2 className="text-lg font-black text-stone-800 leading-snug">{code.title}</h2>
                <p className="text-xs text-stone-500 mt-0.5">{code.brand} · {code.category}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center bg-white/60 hover:bg-white rounded-xl text-stone-400 hover:text-stone-700 transition-all cursor-pointer flex-shrink-0"
            >
              <i className="ri-close-line" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-6 space-y-5">
          <p className="text-sm text-stone-600 leading-relaxed">{code.description}</p>

          {/* Confidence */}
          <div className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider mb-1">Community Confidence</p>
              <ConfidenceBar score={code.confidence_score} />
            </div>
            {code.fix_success_rate && (
              <div className="text-right flex-shrink-0">
                <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider mb-1">Fix Success Rate</p>
                <p className="text-sm font-black text-[var(--color-success)]">{Math.round(code.fix_success_rate * 100)}%</p>
              </div>
            )}
          </div>

          {/* Causes */}
          {code.common_causes.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-3">Common Causes</p>
              <div className="space-y-2">
                {code.common_causes.map((cause, i) => (
                  <div key={i} className="flex items-start gap-3 bg-stone-50 border border-stone-200 rounded-lg p-3">
                    <span className="text-xs font-black text-stone-400 flex-shrink-0 w-4">{i + 1}.</span>
                    <p className="text-xs text-stone-600 leading-relaxed">{cause}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Fix Steps */}
          {code.fix_steps.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-3">How to Fix</p>
              <div className="space-y-2">
                {code.fix_steps.map((step, i) => (
                  <div key={i} className="flex items-start gap-3 bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] rounded-lg p-3">
                    <div className="w-5 h-5 flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] flex-shrink-0 mt-0.5">
                      <span className="text-[9px] font-black text-[var(--color-success)]">{i + 1}</span>
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Affected products */}
          {code.affected_products.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Affected Products</p>
              <div className="flex flex-wrap gap-1.5">
                {code.affected_products.map((prod, i) => (
                  <span key={i} className="text-[10px] font-medium px-2 py-1 rounded-lg bg-stone-50 border border-stone-200 text-stone-600">
                    {prod}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Was this helpful */}
          <div className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-xl px-4 py-3">
            <p className="text-xs font-semibold text-stone-600">Did this fix work?</p>
            {helpful ? (
              <p className="text-xs text-stone-400 flex items-center gap-1.5">
                <i className="ri-check-line text-[var(--color-success)]" />
                Thanks — helps others!
              </p>
            ) : (
              <div className="flex items-center gap-2">
                <button onClick={() => setHelpful("yes")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-stone-200 bg-white text-stone-500 hover:border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] hover:text-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] transition-all cursor-pointer whitespace-nowrap">
                  <i className="ri-thumb-up-line" /> Yes
                </button>
                <button onClick={() => setHelpful("no")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-stone-200 bg-white text-stone-500 hover:border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] hover:text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] transition-all cursor-pointer whitespace-nowrap">
                  <i className="ri-thumb-down-line" /> No
                </button>
              </div>
            )}
          </div>

          {/* Source */}
          {code.source_url && (
            <div className="flex items-center gap-2">
              <i className="ri-external-link-line text-stone-300 text-xs" />
              <a
                href={code.source_url}
                target="_blank"
                rel="nofollow noreferrer"
                className="text-[10px] text-stone-400 hover:text-stone-600 transition-colors cursor-pointer"
              >
                Official source: {code.brand} documentation
              </a>
            </div>
          )}

          {/* CTA */}
          <div className="bg-gradient-to-r from-[var(--color-success)]/10 to-transparent border border-[var(--color-success)]/20 rounded-xl p-4 flex items-center gap-4">
            <div className="w-9 h-9 flex items-center justify-center bg-[var(--color-success)]/10 rounded-xl flex-shrink-0">
              <i className="ri-customer-service-2-line text-[var(--color-success)] text-sm" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-stone-800 mb-0.5">Still getting this fault?</p>
              <p className="text-xs text-stone-500">Book a free consult or ask the community.</p>
            </div>
            <Link to="/support-hub" onClick={onClose} className="flex items-center gap-1.5 bg-[var(--color-success)] text-white text-xs font-semibold px-4 py-2 rounded-full whitespace-nowrap cursor-pointer hover:bg-[var(--color-success)] transition-colors">
              Book Consult <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FaultCodesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const buildCtx = useBuildContext();
  const { openWatt } = useWatt();

  const [allCodes, setAllCodes] = useState<FaultCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [brandFilter, setBrandFilter] = useState(searchParams.get("brand") ?? "all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [openCode, setOpenCode] = useState<FaultCode | null>(null);
  const [myBuildOnly, setMyBuildOnly] = useState(false);
  const [fuzzySuggestion, setFuzzySuggestion] = useState<string | null>(null);

  // Brands from user's build
  const myBrands = buildCtx.components.map(c => c.brand).filter(Boolean);

  useEffect(() => {
    setLoading(true);
    supabase
      .from("fault_codes")
      .select("*")
      .order("brand")
      .then(({ data }) => {
        setAllCodes(data ?? []);
        setLoading(false);
      });
  }, []);

  // Sync search to URL
  useEffect(() => {
    const params: Record<string, string> = {};
    if (search) params.q = search;
    if (brandFilter !== "all") params.brand = brandFilter;
    setSearchParams(params, { replace: true });
  }, [search, brandFilter, setSearchParams]);

  const handleSearch = useCallback((val: string) => setSearch(val), []);

  const brands = Array.from(new Set(allCodes.map(c => c.brand))).sort();

  const filtered = allCodes.filter(c => {
    const matchBrand = brandFilter === "all" ? true : c.brand === brandFilter;
    const matchSeverity = severityFilter === "all" ? true : c.severity === severityFilter;
    const matchMyBuild = !myBuildOnly ? true : myBrands.includes(c.brand);
    const matchSearch = search === ""
      ? true
      : c.code.toLowerCase().includes(search.toLowerCase()) ||
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.description.toLowerCase().includes(search.toLowerCase()) ||
        c.common_causes.some(cause => cause.toLowerCase().includes(search.toLowerCase()));
    return matchBrand && matchSeverity && matchMyBuild && matchSearch;
  });

  // Fuzzy suggestion
  useEffect(() => {
    if (!search || filtered.length >= 3) {
      setFuzzySuggestion(null);
      return;
    }
    const candidates = allCodes.flatMap((c) => [c.code, c.title, c.brand]).filter(Boolean);
    const suggestion = getFuzzySuggestion(search, candidates, 0.45);
    setFuzzySuggestion(suggestion && suggestion.toLowerCase() !== search.toLowerCase() ? suggestion : null);
  }, [search, filtered.length, allCodes]);

  // Group by brand
  const byBrand = brands.reduce<Record<string, FaultCode[]>>((acc, brand) => {
    const codes = filtered.filter(c => c.brand === brand);
    if (codes.length > 0) acc[brand] = codes;
    return acc;
  }, {});

  return (
    <PageShell
      seoTitle="Off-Grid Fault Codes & Error Reference — Victron, Renogy, REDARC | DIY Off-Grid Advisor"
      seoDescription="Searchable fault code database for Victron MPPT, Renogy Rover, REDARC DC-DC chargers, Battle Born batteries. Find your error code, understand the cause, and fix it."
      seoKeywords="Victron error codes, Renogy fault codes, REDARC fault light, off-grid fault diagnosis, MPPT error, battery fault code, solar fault codes"
      canonical="/fault-codes"
      hero={
        <ContentHero
          breadcrumbs={[
            { label: "Learn", to: "/learn" },
            { label: "Troubleshooting", to: "/troubleshooting" },
            { label: "Fault Codes" },
          ]}
          title="Fault Code Reference"
          subtitle="Searchable error codes for Victron, Renogy, REDARC, Battle Born and more — causes, fixes, and community-verified success rates."
          badge={{ label: "Community Verified", icon: "ri-shield-check-line", color: "var(--color-learn)" }}
        />
      }
      maxWidth="max-w-5xl"
    >
      <PageSEO
        title="Off-Grid Fault Codes & Error Reference — Victron, Renogy, REDARC | DIY Off-Grid Advisor"
        description="Searchable fault code database for Victron MPPT, Renogy Rover, REDARC DC-DC chargers, Battle Born batteries. Find your error code, understand the cause, and fix it."
        keywords="Victron error codes, Renogy fault codes, REDARC fault light, off-grid fault diagnosis, MPPT error, battery fault code, solar fault codes"
        canonical="/fault-codes"
      />
          {/* Watt intro */}
          <WattPageIntroBanner pagePath="/fault-codes" />

          {/* Watt-first CTA */}
          <div className="rounded-2xl border p-5 mb-6" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(8,145,178,0.1)" }}>
                <i className="ri-robot-line text-xl" style={{ color: "#0891b2" }} />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Got a fault code? Ask Watt first.</p>
                <p className="text-xs" style={{ color: "#6b7c6e" }}>Tell me the brand and code — I'll explain it, check your build context, and suggest fixes instantly.</p>
              </div>
              <button
                onClick={() => openWatt({ question: "I have a fault code I need help with. Can you look it up and explain what it means?", page: "fault-codes" })}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
                style={{ background: "#0891b2" }}
              >
                <i className="ri-robot-line" />Ask Watt
              </button>
            </div>
          </div>

          {/* Search + filters */}
          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm" />
              <input
                type="text"
                value={search}
                onChange={e => handleSearch(e.target.value)}
                placeholder="Search — Error 38, Victron, battery over-voltage..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-stone-700 placeholder-stone-400 focus:outline-none focus:border-stone-400 transition-colors"
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-300 hover:text-stone-500 cursor-pointer">
                  <i className="ri-close-line text-sm" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={brandFilter}
                onChange={e => setBrandFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-stone-200 bg-white text-xs text-stone-600 focus:outline-none focus:border-stone-400 cursor-pointer"
              >
                <option value="all">All Brands</option>
                {brands.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
              <select
                value={severityFilter}
                onChange={e => setSeverityFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-stone-200 bg-white text-xs text-stone-600 focus:outline-none focus:border-stone-400 cursor-pointer"
              >
                <option value="all">All Severity</option>
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
                <option value="fatal">Fatal</option>
              </select>
              {buildCtx.components.length > 0 && (
                <button
                  onClick={() => setMyBuildOnly(v => !v)}
                  className={`h-10 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${myBuildOnly ? "bg-stone-800 text-white border-stone-800" : "bg-white text-stone-600 border-stone-200 hover:border-stone-300"}`}
                >
                  <i className={`ri-filter-3-line mr-1.5 ${myBuildOnly ? "" : "text-stone-400"}`} />
                  My Build Only
                </button>
              )}
            </div>
          </div>

          {/* Fuzzy "Did You Mean" banner */}
          {fuzzySuggestion && (
            <div className="mb-4 flex items-center gap-2 px-4 py-2.5 rounded-xl border" style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" }}>
              <i className="ri-question-line text-xs" style={{ color: "var(--color-warning)" }} />
              <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                Did you mean{" "}
                <button
                  onClick={() => { setSearch(fuzzySuggestion); }}
                  className="font-bold underline cursor-pointer"
                  style={{ color: "var(--color-warning)" }}
                >
                  {fuzzySuggestion}
                </button>
                ?
              </span>
            </div>
          )}

          {/* Results count */}
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs text-stone-400">
              <span className="font-semibold text-stone-700">{filtered.length}</span> fault code{filtered.length !== 1 ? "s" : ""}
              {search && ` matching "${search}"`}
              {myBuildOnly && " — your build only"}
            </p>
            {filtered.length < allCodes.length && (
              <button
                onClick={() => { setSearch(""); setBrandFilter("all"); setSeverityFilter("all"); setMyBuildOnly(false); }}
                className="text-xs text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          {/* Loading */}
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-24 rounded-xl bg-stone-100 animate-pulse" />
              ))}
            </div>
          )}

          {/* No results */}
          {!loading && filtered.length === 0 && (
            <div className="text-center py-16">
              <div className="w-12 h-12 flex items-center justify-center bg-stone-100 rounded-xl mx-auto mb-4">
                <i className="ri-search-line text-stone-400 text-xl" />
              </div>
              <p className="text-stone-500 text-sm font-medium mb-1">No fault codes found</p>
              <p className="text-stone-400 text-xs">Try a different search term or brand filter</p>
              <button onClick={() => { setSearch(""); setBrandFilter("all"); setSeverityFilter("all"); setMyBuildOnly(false); }} className="mt-4 text-xs text-[var(--color-success)] hover:text-[var(--color-success)] cursor-pointer font-semibold">
                Clear all filters
              </button>
            </div>
          )}

          {/* Grouped by brand */}
          {!loading && filtered.length > 0 && (
            <div className="space-y-8">
              {Object.entries(byBrand).map(([brand, codes]) => {
                const brandColor = BRAND_COLORS[brand] ?? "#6b7280";
                return (
                  <section key={brand}>
                    <div className="flex items-center gap-3 mb-3">
                      <div
                        className="w-8 h-8 flex items-center justify-center rounded-xl text-white font-black text-[10px] flex-shrink-0"
                        style={{ background: brandColor }}
                      >
                        {brand.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-black text-stone-800" style={{ color: brandColor }}>{brand}</h2>
                        <span className="text-[10px] text-stone-400">{codes.length} code{codes.length !== 1 ? "s" : ""}</span>
                      </div>
                      <div className="flex-1 h-px bg-stone-100" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {codes.map(code => (
                        <FaultCodeCard key={code.id} code={code} onOpen={() => setOpenCode(code)} />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {/* Bottom CTA */}
          <div className="mt-10 border-t border-stone-100 pt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link to="/troubleshooting" className="flex flex-col items-center gap-2 p-5 bg-white border border-stone-200 rounded-xl hover:border-stone-300 transition-all cursor-pointer text-center group">
              <div className="w-10 h-10 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] rounded-xl">
                <i className="ri-tools-line text-[var(--color-danger)]" />
              </div>
              <p className="text-sm font-semibold text-stone-700 group-hover:text-stone-900">Troubleshooting Guide</p>
              <p className="text-[11px] text-stone-400">Symptom-based diagnostic flows</p>
            </Link>
            <Link to="/community?modal=ask" className="flex flex-col items-center gap-2 p-5 bg-white border border-stone-200 rounded-xl hover:border-stone-300 transition-all cursor-pointer text-center group">
              <div className="w-10 h-10 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] rounded-xl">
                <i className="ri-discuss-line text-[var(--color-warning)]" />
              </div>
              <p className="text-sm font-semibold text-stone-700 group-hover:text-stone-900">Ask the Community</p>
              <p className="text-[11px] text-stone-400">Real members who've fixed it</p>
            </Link>
            <Link to="/support-hub" className="flex flex-col items-center gap-2 p-5 bg-white border border-stone-200 rounded-xl hover:border-stone-300 transition-all cursor-pointer text-center group">
              <div className="w-10 h-10 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] rounded-xl">
                <i className="ri-customer-service-2-line text-[var(--color-success)]" />
              </div>
              <p className="text-sm font-semibold text-stone-700 group-hover:text-stone-900">Book a Consult</p>
              <p className="text-[11px] text-stone-400">Free 30-minute expert session</p>
            </Link>
          </div>
      {openCode && (
      <FaultCodeDetail code={openCode} onClose={() => setOpenCode(null)} />
    )}
  </PageShell>
  );
}