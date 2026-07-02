import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useAccordion } from "@/hooks/useAccordion";
import { invalidatePageStatusCache } from "@/hooks/usePageStatus";

type FeatureStatus = "live" | "in_review" | "in_progress" | "coming_soon" | "maintenance";
type TestStatus = "untested" | "passing" | "failing" | "needs_retest" | null;

interface Feature {
  id: string;
  label: string;
  description: string;
  category: string;
  status: FeatureStatus;
  sort_order: number;
  updated_at: string;
  last_tested_at?: string | null;
  last_tested_by?: string | null;
  test_status?: TestStatus;
  test_case_count?: number | null;
  test_pass_count?: number | null;
}

const STATUS_CONFIG: Record<FeatureStatus, { label: string; icon: string; color: string; bgClass: string; borderClass: string }> = {
  live: { label: "Live", icon: "ri-check-double-line", color: "var(--color-success)", bgClass: "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" },
  in_review: { label: "In Review", icon: "ri-eye-line", color: "var(--color-warning)", bgClass: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" },
  in_progress: { label: "In Progress", icon: "ri-loader-3-line", color: "var(--color-warning)", bgClass: "bg-[var(--color-warning)]/8", borderClass: "border-[var(--color-warning)]/20" },
  coming_soon: { label: "Coming Soon", icon: "ri-time-line", color: "var(--color-ink-faint)", bgClass: "bg-[var(--color-surface-subtle)]", borderClass: "border-[var(--color-surface-border)]" },
  maintenance: { label: "Maintenance", icon: "ri-tools-line", color: "var(--color-danger)", bgClass: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]", borderClass: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" },
};

const TEST_STATUS_CONFIG: Record<NonNullable<TestStatus>, { label: string; color: string; bgClass: string }> = {
  passing: { label: "Passing", color: "var(--color-success)", bgClass: "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]" },
  failing: { label: "Failing", color: "var(--color-danger)", bgClass: "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]" },
  needs_retest: { label: "Needs Retest", color: "var(--color-warning)", bgClass: "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]" },
  untested: { label: "Untested", color: "var(--color-ink-faint)", bgClass: "bg-[var(--color-surface-subtle)]" },
};

const STATUS_ORDER: FeatureStatus[] = ["live", "in_review", "in_progress", "coming_soon", "maintenance"];

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 30) return `${d}d ago`;
  const m = Math.floor(d / 30);
  return `${m}mo ago`;
}

function StatusBadge({ status }: { status: FeatureStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${cfg.bgClass} ${cfg.borderClass} whitespace-nowrap`} style={{ color: cfg.color }}>
      <i className={`${cfg.icon} text-[10px]`} />
      {cfg.label}
    </span>
  );
}

function StatusCycleButton({ status, onChange, saving, accent, border, text, textFaint }: {
  status: FeatureStatus; onChange: (next: FeatureStatus) => void; saving: boolean;
  accent: string; border: string; text: string; textFaint: string;
}) {
  const nextStatus = STATUS_ORDER[(STATUS_ORDER.indexOf(status) + 1) % STATUS_ORDER.length];
  const nextCfg = STATUS_CONFIG[nextStatus];
  return (
    <button
      onClick={() => onChange(nextStatus)}
      disabled={saving}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer whitespace-nowrap disabled:opacity-40"
      style={{ borderColor: border, color: textFaint, background: "transparent" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; (e.currentTarget as HTMLElement).style.color = accent; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.color = textFaint; }}
      title={`Set to: ${nextCfg.label}`}
    >
      {saving ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-arrow-right-line text-[10px]" />}
      → {nextCfg.label}
    </button>
  );
}

function FeatureRow({ feature, onStatusChange, onDeployReset, accent, border, text, textMuted, textFaint, sidebarBg }: {
  feature: Feature; onStatusChange: (id: string, status: FeatureStatus) => Promise<void>;
  onDeployReset: (id: string, label: string) => Promise<void>;
  accent: string; border: string; text: string; textMuted: string; textFaint: string; sidebarBg: string;
}) {
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleChange = async (next: FeatureStatus) => {
    setSaving(true);
    await onStatusChange(feature.id, next);
    setSaving(false);
  };

  const handleDeployReset = async () => {
    setResetting(true);
    await onDeployReset(feature.id, feature.label);
    setResetting(false);
  };

  const testCfg = feature.test_status ? TEST_STATUS_CONFIG[feature.test_status] : null;
  const passRate = feature.test_case_count && feature.test_case_count > 0
    ? Math.round(((feature.test_pass_count ?? 0) / feature.test_case_count) * 100)
    : null;

  const statusDotColor = feature.status === "live" ? "var(--color-success)"
    : feature.status === "in_review" ? "#eab308"
    : feature.status === "in_progress" ? "var(--color-warning)"
    : feature.status === "maintenance" ? "#ef4444"
    : "#a0b0a4";

  return (
    <div
      className="flex items-center gap-4 px-4 py-3.5 transition-colors"
      style={{ borderBottom: `1px solid ${border}` }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#f8f6f1"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
    >
      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: statusDotColor }} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-tight" style={{ color: text }}>{feature.label}</p>
        {feature.description && (
          <p className="text-[11px] mt-0.5 truncate" style={{ color: textFaint }}>{feature.description}</p>
        )}
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        {testCfg && (
          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${testCfg.bgClass} whitespace-nowrap`} style={{ color: testCfg.color }}>
            {testCfg.label}
          </span>
        )}
        {passRate !== null && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: border }}>
              <div
                className="h-full rounded-full"
                style={{ width: `${passRate}%`, backgroundColor: passRate >= 80 ? "var(--color-success)" : passRate >= 50 ? "#eab308" : "#ef4444" }}
              />
            </div>
            <span className="text-[9px] whitespace-nowrap" style={{ color: textFaint }}>{passRate}%</span>
          </div>
        )}
        {feature.last_tested_at && (
          <span className="text-[9px] whitespace-nowrap hidden lg:block" style={{ color: textFaint }} title={`Last tested: ${new Date(feature.last_tested_at).toLocaleString()}`}>
            <i className="ri-test-tube-line mr-0.5" />
            {timeAgo(feature.last_tested_at)}
          </span>
        )}
        {!feature.last_tested_at && (
          <span className="text-[9px] whitespace-nowrap hidden lg:block" style={{ color: textFaint }}>Never tested</span>
        )}
      </div>
      <StatusBadge status={feature.status} />
      <button
        onClick={handleDeployReset}
        disabled={resetting}
        title="Deploy Reset — mark all test cases for this feature as needs_retest"
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 hidden lg:flex"
        style={{ borderColor: "rgba(167,139,250,0.3)", color: "#a78bfa", background: "rgba(167,139,250,0.06)" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(167,139,250,0.12)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(167,139,250,0.06)"; }}
      >
        {resetting ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-refresh-line text-[10px]" />}
        Reset
      </button>
      <StatusCycleButton status={feature.status} onChange={handleChange} saving={saving} accent={accent} border={border} text={text} textFaint={textFaint} />
    </div>
  );
}

export default function FeatureStatusTab() {
  const { profile } = useAuth();
  const palette = usePalette();
  const [features, setFeatures] = useState<Feature[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<FeatureStatus | "all">("all");

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const fetchFeatures = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("feature_status")
      .select("id, label, description, category, status, sort_order, updated_at, last_tested_at, last_tested_by, test_status, test_case_count, test_pass_count")
      .order("sort_order", { ascending: true });
    if (data) setFeatures(data as Feature[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchFeatures(); }, [fetchFeatures]);

  const handleDeployReset = async (featureId: string, featureLabel: string) => {
    const { data: cases } = await supabase.from("test_cases").select("id").eq("feature_id", featureId).neq("archived", true);
    const count = cases?.length ?? 0;
    if (!count) { setToast(`No active test cases for "${featureLabel}"`); setTimeout(() => setToast(null), 3000); return; }
    if (!window.confirm(`Reset all ${count} test case(s) for "${featureLabel}" to needs_retest?\n\nUse this after deploying changes to this feature.`)) return;
    await supabase.from("test_cases").update({ status: "needs_retest", claimed_by: null, claimed_at: null, updated_at: new Date().toISOString() }).eq("feature_id", featureId).neq("archived", true);
    await supabase.from("feature_status").update({ test_status: "needs_retest", updated_at: new Date().toISOString() }).eq("id", featureId);
    setFeatures((prev) => prev.map((f) => f.id === featureId ? { ...f, test_status: "needs_retest" } : f));
    setToast(`Deploy reset: ${count} case(s) for "${featureLabel}" reset to needs_retest`);
    setTimeout(() => setToast(null), 3500);
  };

  const handleStatusChange = async (id: string, status: FeatureStatus) => {
    const feature = features.find((f) => f.id === id);
    const { error } = await supabase
      .from("feature_status")
      .update({ status, updated_at: new Date().toISOString(), updated_by: profile?.id })
      .eq("id", id);
    if (!error) {
      setFeatures((prev) => prev.map((f) => f.id === id ? { ...f, status } : f));
      invalidatePageStatusCache(id);
      // Write changelog entry
      if (feature) {
        await supabase.from("feature_changelog").insert({
          feature_id: id,
          feature_label: feature.label,
          changed_by: profile?.id ?? null,
          changed_by_name: profile?.display_name ?? profile?.email ?? null,
          from_status: feature.status,
          to_status: status,
          created_at: new Date().toISOString(),
        });
      }
      setToast("Status updated");
      setTimeout(() => setToast(null), 2000);
    }
  };

  const grouped = useMemo(() => features.reduce<Record<string, Feature[]>>((acc, f) => {
    if (filterStatus !== "all" && f.status !== filterStatus) return acc;
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {}), [features, filterStatus]);

  const groupKeys = useMemo(() => Object.keys(grouped), [grouped]);
  const accordion = useAccordion("admin-feature-status-accordion", groupKeys);

  const counts = {
    live: features.filter((f) => f.status === "live").length,
    in_review: features.filter((f) => f.status === "in_review").length,
    in_progress: features.filter((f) => f.status === "in_progress").length,
    coming_soon: features.filter((f) => f.status === "coming_soon").length,
    maintenance: features.filter((f) => f.status === "maintenance").length,
  };

  const neverTested = features.filter((f) => !f.last_tested_at).length;
  const failingCount = features.filter((f) => f.test_status === "failing").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Feature Status</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Control what shows as Live, In Review, In Progress, or Coming Soon. Test coverage shown inline.
          </p>
        </div>
        <button
          onClick={fetchFeatures}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Test health summary */}
      {!loading && features.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)" }}>
              <i className="ri-test-tube-line text-[var(--color-success)] text-sm" />
            </div>
            <div>
              <p className="text-lg font-black" style={{ color: text }}>{features.filter((f) => f.test_status === "passing").length}</p>
              <p className="text-[10px]" style={{ color: textFaint }}>passing</p>
            </div>
          </div>
          <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <div className={`w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 ${failingCount > 0 ? "bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)]" : "bg-[var(--color-surface-muted)]"}`}>
              <i className={`ri-close-circle-line text-sm ${failingCount > 0 ? "text-[var(--color-danger)]" : "text-[var(--color-ink-faint)]"}`} />
            </div>
            <div>
              <p className="text-lg font-black" style={{ color: failingCount > 0 ? "#ef4444" : text }}>{failingCount}</p>
              <p className="text-[10px]" style={{ color: textFaint }}>failing</p>
            </div>
          </div>
          <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--color-surface-muted)] flex-shrink-0">
              <i className="ri-time-line text-[var(--color-ink-faint)] text-sm" />
            </div>
            <div>
              <p className="text-lg font-black" style={{ color: textMuted }}>{neverTested}</p>
              <p className="text-[10px]" style={{ color: textFaint }}>never tested</p>
            </div>
          </div>
        </div>
      )}

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {(["all", "live", "in_review", "in_progress", "coming_soon", "maintenance"] as const).map((s) => {
          const count = s === "all" ? features.length : counts[s];
          const cfg = s === "all" ? null : STATUS_CONFIG[s];
          const isActive = filterStatus === s;
          return (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
              style={isActive
                ? { background: cfg ? `${cfg.color}15` : `${accent}15`, borderColor: cfg ? `${cfg.color}30` : `${accent}30`, color: cfg ? cfg.color : accent }
                : { background: "transparent", borderColor: border, color: textFaint }}
            >
              {cfg && <i className={`${cfg.icon} text-[10px]`} />}
              {s === "all" ? "All Features" : cfg!.label}
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black" style={{ background: "var(--color-surface-muted)", color: textMuted }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* How-to hint */}
      <div className="flex items-start gap-3 rounded-xl px-4 py-3" style={{ backgroundColor: `${accent}08`, border: `1px solid ${accent}20` }}>
        <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: accent }} />
        <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
          Click <strong style={{ color: text }}>→ [Next Status]</strong> to cycle a feature forward.
          <span className="text-[var(--color-success)] font-semibold"> Live</span> →
          <span className="text-[var(--color-warning)] font-semibold"> In Review</span> →
          <span className="text-[var(--color-warning)] font-semibold"> In Progress</span> →
          <span style={{ color: textFaint }} className="font-semibold"> Coming Soon</span> →
          <span className="text-[var(--color-danger)] font-semibold"> Maintenance</span>.
          Test coverage data is pulled from the Testing Hub automatically.
        </p>
      </div>

      {/* Feature groups */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {Object.entries(grouped).map(([category, items]) => {
            const isOpen = accordion.isOpen(category);
            const failCount = items.filter((f) => f.test_status === "failing").length;
            return (
              <div key={category} ref={accordion.setGroupRef(category)} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${isOpen ? `${accent}30` : border}`, background: cardBg }}>
                <button
                  onClick={() => accordion.toggle(category)}
                  className="w-full flex items-center justify-between px-4 py-2.5 cursor-pointer transition-colors"
                  style={{ background: isOpen ? `${accent}08` : sidebarBg }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = isOpen ? `${accent}10` : "#ebe6de"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = isOpen ? `${accent}08` : sidebarBg; }}
                >
                  <div className="flex items-center gap-2">
                    <i className={isOpen ? "ri-arrow-down-s-line text-sm" : "ri-arrow-right-s-line text-sm"} style={{ color: isOpen ? accent : textFaint }} />
                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: text }}>{category}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px]" style={{ color: textFaint }}>{items.length} features</span>
                    <span className="text-[10px] text-[var(--color-success)] font-semibold">{items.filter((f) => f.status === "live").length} live</span>
                    {failCount > 0 && (
                      <span className="text-[10px] text-[var(--color-danger)] font-semibold">{failCount} failing</span>
                    )}
                  </div>
                </button>
                {isOpen && (
                  <div>
                    {items.map((feature) => (
                      <FeatureRow
                        key={feature.id}
                        feature={feature}
                        onStatusChange={handleStatusChange}
                        onDeployReset={handleDeployReset}
                        accent={accent}
                        border={border}
                        text={text}
                        textMuted={textMuted}
                        textFaint={textFaint}
                        sidebarBg={sidebarBg}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {Object.keys(grouped).length === 0 && (
            <div className="text-center py-12 text-sm" style={{ color: textMuted }}>No features match this filter.</div>
          )}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] text-xs font-bold px-4 py-2.5 rounded-xl">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}
