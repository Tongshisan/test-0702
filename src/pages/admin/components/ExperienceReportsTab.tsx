import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ExperienceReport {
  id: string;
  created_at: string;
  user_id: string;
  brand: string;
  product_name: string;
  category: string;
  purchase_date: string | null;
  purchase_price: number | null;
  purchase_country: string | null;
  experience_type: "positive" | "negative" | "mixed";
  issue_type: string | null;
  title: string;
  body: string;
  resolution_status: string | null;
  rating: number | null;
  would_recommend: boolean | null;
  status: "pending" | "approved" | "rejected";
  mod_note: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  profiles?: { display_name: string | null; email: string | null } | null;
}

type FilterStatus = "pending" | "approved" | "rejected" | "all";

const EXPERIENCE_COLORS: Record<string, { bg: string; border: string; text: string; icon: string; label: string }> = {
  positive: { bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", text: "text-[var(--color-success)]", icon: "ri-thumb-up-line", label: "Positive" },
  negative: { bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",     border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",     text: "text-[var(--color-danger)]",     icon: "ri-thumb-down-line", label: "Negative" },
  mixed:    { bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",   text: "text-[var(--color-warning)]",   icon: "ri-scales-line",     label: "Mixed" },
};

const STATUS_STYLES: Record<string, { bg: string; border: string; text: string; icon: string }> = {
  pending:  { bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",   text: "text-[var(--color-warning)]",   icon: "ri-time-line" },
  approved: { bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", text: "text-[var(--color-success)]", icon: "ri-check-double-line" },
  rejected: { bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",     border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",     text: "text-[var(--color-danger)]",     icon: "ri-close-circle-line" },
};

function StarRating({ rating }: { rating: number | null }) {
  if (!rating) return <span className="text-[var(--color-ink-faint)] text-xs">No rating</span>;
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <i key={s} className={`${s <= rating ? "ri-star-fill" : "ri-star-line"} text-xs ${s <= rating ? "text-[var(--color-warning)]" : "text-white/15"}`} />
      ))}
      <span className="text-[10px] text-[var(--color-ink-muted)] ml-1">{rating}/5</span>
    </div>
  );
}

function ReportCard({
  report,
  onModerate,
}: {
  report: ExperienceReport;
  onModerate: (id: string, status: "approved" | "rejected", note: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [modNote, setModNote] = useState(report.mod_note ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const expCfg = EXPERIENCE_COLORS[report.experience_type] ?? EXPERIENCE_COLORS.mixed;
  const statusCfg = STATUS_STYLES[report.status] ?? STATUS_STYLES.pending;

  const daysSince = Math.floor((Date.now() - new Date(report.created_at).getTime()) / 86400000);

  const handleAction = async (action: "approved" | "rejected") => {
    setSaving(true);
    await onModerate(report.id, action, modNote);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${
      report.status === "approved" ? "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" :
      report.status === "rejected" ? "border-[color-mix(in_srgb,var(--color-danger)_15%,transparent)]" :
      "border-[var(--color-border)]"
    }`}>
      {/* Left accent stripe */}
      <div className="flex">
        <div className={`w-1 flex-shrink-0 ${
          report.experience_type === "positive" ? "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0" :
          report.experience_type === "negative" ? "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0" :
          "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0"
        }`} />

        <div className="flex-1 min-w-0">
          {/* Header row */}
          <button
            onClick={() => setExpanded((v) => !v)}
            className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.02] transition-colors cursor-pointer text-left"
          >
            {/* Experience type badge */}
            <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border flex-shrink-0 ${expCfg.bg} ${expCfg.border} ${expCfg.text}`}>
              <i className={`${expCfg.icon} text-[9px]`} />
              {expCfg.label}
            </span>

            {/* Brand + product */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-semibold text-white/80 truncate">{report.title}</p>
                <span className="text-[10px] text-white/30 flex-shrink-0">{report.brand} · {report.product_name}</span>
              </div>
              <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                <span className="text-[10px] text-white/25">
                  {report.profiles?.display_name ?? report.profiles?.email ?? "Anonymous"}
                </span>
                <span className="text-[10px] text-[var(--color-ink-faint)]">{daysSince === 0 ? "Today" : `${daysSince}d ago`}</span>
                {report.rating && <StarRating rating={report.rating} />}
              </div>
            </div>

            {/* Status badge */}
            <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border flex-shrink-0 ${statusCfg.bg} ${statusCfg.border} ${statusCfg.text}`}>
              <i className={`${statusCfg.icon} text-[10px]`} />
              {report.status.charAt(0).toUpperCase() + report.status.slice(1)}
            </span>

            <i className={`ri-arrow-down-s-line text-white/25 text-sm flex-shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>

          {/* Expanded detail */}
          {expanded && (
            <div className="border-t border-white/6 px-4 pb-4 pt-3 flex flex-col gap-4">

              {/* Report details grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Category", value: report.category || "—", icon: "ri-price-tag-3-line" },
                  { label: "Purchase Date", value: report.purchase_date ? new Date(report.purchase_date).toLocaleDateString("en-AU", { month: "short", year: "numeric" }) : "—", icon: "ri-calendar-line" },
                  { label: "Price Paid", value: report.purchase_price ? `$${report.purchase_price.toLocaleString()}` : "—", icon: "ri-money-dollar-circle-line" },
                  { label: "Country", value: report.purchase_country || "—", icon: "ri-map-pin-line" },
                  { label: "Issue Type", value: report.issue_type || "—", icon: "ri-error-warning-line" },
                  { label: "Resolution", value: report.resolution_status || "—", icon: "ri-checkbox-circle-line" },
                  { label: "Recommend", value: report.would_recommend === true ? "Yes" : report.would_recommend === false ? "No" : "—", icon: "ri-thumb-up-line" },
                  { label: "Rating", value: report.rating ? `${report.rating}/5` : "—", icon: "ri-star-line" },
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

              {/* Report body */}
              <div>
                <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-2">Report Content</p>
                <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-4">
                  <p className="text-sm text-[var(--color-ink)] leading-relaxed whitespace-pre-wrap">{report.body}</p>
                </div>
              </div>

              {/* Existing mod note (if already moderated) */}
              {report.mod_note && report.status !== "pending" && (
                <div className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl p-3">
                  <p className="text-[10px] font-black text-white/25 uppercase tracking-widest mb-1.5">Previous Mod Note</p>
                  <p className="text-xs text-white/50 italic">{report.mod_note}</p>
                </div>
              )}

              {/* Moderation panel */}
              <div className="flex flex-col gap-3 pt-2 border-t border-white/6">
                <p className="text-[10px] font-black text-white/25 uppercase tracking-widest">Moderation</p>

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
                    disabled={saving || report.status === "approved"}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                      report.status === "approved"
                        ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]"
                        : "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/25"
                    }`}
                  >
                    {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-check-double-line text-xs" />}
                    {report.status === "approved" ? "Approved" : "Approve"}
                  </button>

                  <button
                    onClick={() => handleAction("rejected")}
                    disabled={saving || report.status === "rejected"}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                      report.status === "rejected"
                        ? "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/20 border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] text-[var(--color-danger)]"
                        : "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/20"
                    }`}
                  >
                    {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-close-circle-line text-xs" />}
                    {report.status === "rejected" ? "Rejected" : "Reject"}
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

export default function ExperienceReportsTab() {
  const { profile } = useAuth();
  const [reports, setReports] = useState<ExperienceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("pending");
  const [filterType, setFilterType] = useState<"all" | "positive" | "negative" | "mixed">("all");
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<"newest" | "oldest" | "rating_high" | "brand_az">("newest");
  const [groupByBrand, setGroupByBrand] = useState(false);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("experience_reports")
      .select("*, profiles(display_name, email)")
      .order("created_at", { ascending: false });

    if (data) setReports(data as ExperienceReport[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const handleModerate = async (id: string, status: "approved" | "rejected", note: string) => {
    const { error } = await supabase
      .from("experience_reports")
      .update({
        status,
        mod_note: note || null,
        moderated_by: profile?.id,
        moderated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (!error) {
      setReports((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, status, mod_note: note || null, moderated_by: profile?.id ?? null, moderated_at: new Date().toISOString() }
            : r
        )
      );
      setToast(`Report ${status}`);
      setTimeout(() => setToast(null), 3000);

      // Fire email notification
      const report = reports.find((r) => r.id === id);
      if (report?.profiles?.email) {
        const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL;
        fetch(`${supabaseUrl}/functions/v1/unified-notify`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY}` },
          body: JSON.stringify({
            type: "experience_report_outcome",
            submitterEmail: report.profiles.email,
            reportTitle: report.title,
            brand: report.brand,
            productName: report.product_name,
            status,
            adminNotes: note || null,
          }),
        }).catch(() => {/* fire and forget */});
      }
    }
  };

  // Counts
  const counts = {
    all: reports.length,
    pending: reports.filter((r) => r.status === "pending").length,
    approved: reports.filter((r) => r.status === "approved").length,
    rejected: reports.filter((r) => r.status === "rejected").length,
  };

  const filtered = reports
    .filter((r) => {
      const statusMatch = filterStatus === "all" || r.status === filterStatus;
      const typeMatch = filterType === "all" || r.experience_type === filterType;
      const searchMatch = !search.trim() || (
        r.brand.toLowerCase().includes(search.toLowerCase()) ||
        r.product_name.toLowerCase().includes(search.toLowerCase()) ||
        r.title.toLowerCase().includes(search.toLowerCase()) ||
        (r.body ?? "").toLowerCase().includes(search.toLowerCase())
      );
      return statusMatch && typeMatch && searchMatch;
    })
    .sort((a, b) => {
      if (sortMode === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (sortMode === "rating_high") return (b.rating ?? 0) - (a.rating ?? 0);
      if (sortMode === "brand_az") return a.brand.localeCompare(b.brand);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime(); // newest
    });

  // Brand grouping
  const brandGroups: { brand: string; items: ExperienceReport[] }[] = groupByBrand
    ? Object.entries(
        filtered.reduce<Record<string, ExperienceReport[]>>((acc, r) => {
          if (!acc[r.brand]) acc[r.brand] = [];
          acc[r.brand].push(r);
          return acc;
        }, {})
      )
        .map(([brand, items]) => ({ brand, items }))
        .sort((a, b) => b.items.length - a.items.length)
    : [{ brand: "all", items: filtered }];

  return (
    <div className="flex flex-col gap-5">

      {/* Header summary */}
      <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <p className="text-sm font-bold text-[var(--color-ink)]">Experience Reports Moderation</p>
            <p className="text-[11px] text-white/30 mt-0.5">
              Approve reports to publish them to the Buyers Guide. Reject with a note to notify the author.
            </p>
          </div>
          <button onClick={fetchReports} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50">
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total Reports", value: counts.all, color: "#f97316", icon: "ri-file-list-3-line" },
            { label: "Pending Review", value: counts.pending, color: "#eab308", icon: "ri-time-line" },
            { label: "Approved", value: counts.approved, color: "#22c55e", icon: "ri-check-double-line" },
            { label: "Rejected", value: counts.rejected, color: "#f43f5e", icon: "ri-close-circle-line" },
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

      {/* Search + Sort */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs text-white/30" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by brand, product, or title..."
            className="w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:border-[var(--color-border-light)] transition-colors"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-white/30 hover:text-[var(--color-ink-muted)]">
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>
        <select
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
          className="rounded-xl px-3 py-2 text-xs focus:outline-none cursor-pointer bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-[var(--color-ink-muted)]"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="rating_high">Rating high–low</option>
          <option value="brand_az">Brand A–Z</option>
        </select>
        <button
          onClick={() => setGroupByBrand((v) => !v)}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
            groupByBrand ? "bg-[#f97316]/15 border-[#f97316]/30 text-[#f97316]" : "bg-[var(--color-surface-alt)] border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-muted)]"
          }`}
        >
          <i className="ri-group-line text-xs" />Group by brand
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          {(["pending", "all", "approved", "rejected"] as FilterStatus[]).map((s) => (
            <button key={s} onClick={() => setFilterStatus(s)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
                filterStatus === s ? "bg-[#f97316]/15 border-[#f97316]/30 text-[#f97316]" : "bg-transparent border-[var(--color-border)] text-white/35 hover:border-white/15 hover:text-[var(--color-ink-muted)]"
              }`}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-white/8">
                {s === "all" ? counts.all : counts[s as keyof typeof counts]}
              </span>
            </button>
          ))}
        </div>
        <div className="w-px h-4 bg-white/10" />
        <div className="flex items-center gap-1.5">
          {(["all", "positive", "negative", "mixed"] as const).map((t) => {
            const cfg = t !== "all" ? EXPERIENCE_COLORS[t] : null;
            return (
              <button key={t} onClick={() => setFilterType(t)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  filterType === t ? cfg ? `${cfg.bg} ${cfg.border} ${cfg.text}` : "bg-white/12 border-white/25 text-white" : "bg-transparent border-[var(--color-border)] text-white/35 hover:border-white/15 hover:text-[var(--color-ink-muted)]"
                }`}>
                {cfg && <i className={`${cfg.icon} text-[9px]`} />}
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Result count */}
      <p className="text-[10px] text-white/25">
        {filtered.length} report{filtered.length !== 1 ? "s" : ""}
        {search && ` matching "${search}"`}
        {groupByBrand && ` across ${brandGroups.length} brand${brandGroups.length !== 1 ? "s" : ""}`}
      </p>

      {/* Report list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <i className="ri-loader-4-line text-2xl text-white/30 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-[var(--color-surface-alt)]">
            <i className="ri-file-list-3-line text-xl text-[var(--color-ink-faint)]" />
          </div>
          <p className="text-sm text-white/30">
            {search ? `No reports matching "${search}"` : "No reports match this filter"}
          </p>
          {search && <button onClick={() => setSearch("")} className="text-xs text-[#f97316]/70 hover:text-[#f97316] cursor-pointer">Clear search</button>}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {brandGroups.map(({ brand, items: groupItems }) => (
            <div key={brand}>
              {groupByBrand && (
                <div className="flex items-center gap-3 mb-2">
                  <p className="text-xs font-bold text-white/50">{brand}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white/8 text-white/30">{groupItems.length}</span>
                  <div className="flex-1 h-px bg-white/8" />
                </div>
              )}
              <div className="flex flex-col gap-2">
                {groupItems.map((report) => (
                  <ReportCard key={report.id} report={report} onModerate={handleModerate} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] text-xs font-bold px-4 py-2.5 rounded-xl">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}
