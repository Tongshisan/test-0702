import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import { loadAllSystems, SYSTEM_TYPE_META } from "@/lib/systemData";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { openPdfWindow } from "@/lib/pdfExport";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ComponentEntry {
  model: string;
  qty?: number;
  productId?: string | null;
  wiringMode?: string;
}

interface WizardComponents {
  inverter?: ComponentEntry | null;
  battery?: ComponentEntry | null;
  panels?: ComponentEntry | null;
  portablePanels?: ComponentEntry | null;
  mppt?: ComponentEntry | null;
  dcdc?: ComponentEntry | null;
  monitoring?: ComponentEntry | null;
  acCharger?: ComponentEntry | null;
  meta?: {
    setupName?: string;
    voltage?: number;
    totalWhDay?: number | null;
    wizardMode?: string;
    savedAt?: string;
  };
}

interface SavedQuote {
  id: string;
  system_id: string | null;
  title: string;
  components: WizardComponents;
  total_aud: number | null;
  notes: string | null;
  created_at: string;
  updated_at?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const COMPONENT_META: Record<string, { label: string; icon: string; color: string }> = {
  inverter:      { label: "Inverter",        icon: "ri-flashlight-line",        color: "#f97316" },
  battery:       { label: "Battery Bank",    icon: "ri-battery-2-charge-line",  color: "#22c55e" },
  panels:        { label: "Solar Panels",    icon: "ri-sun-line",               color: "#f59e0b" },
  portablePanels:{ label: "Portable Panels", icon: "ri-sun-foggy-line",         color: "#fbbf24" },
  mppt:          { label: "MPPT Charger",    icon: "ri-cpu-line",               color: "#38bdf8" },
  dcdc:          { label: "DC-DC Charger",   icon: "ri-charging-pile-2-line",   color: "#a78bfa" },
  monitoring:    { label: "Monitoring",      icon: "ri-dashboard-line",         color: "#34d399" },
  acCharger:     { label: "AC Charger",      icon: "ri-home-smile-line",        color: "#fb923c" },
};

function getComponentRows(components: WizardComponents) {
  const rows: { key: string; label: string; icon: string; color: string; model: string; qty: number }[] = [];
  const keys = ["inverter", "battery", "panels", "portablePanels", "mppt", "dcdc", "monitoring", "acCharger"] as const;
  for (const key of keys) {
    const entry = components[key];
    if (!entry?.model) continue;
    const meta = COMPONENT_META[key];
    rows.push({ key, label: meta.label, icon: meta.icon, color: meta.color, model: entry.model, qty: entry.qty ?? 1 });
  }
  return rows;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

// ── Quote Card ────────────────────────────────────────────────────────────────

interface QuoteCardProps {
  quote: SavedQuote;
  isExpanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
  systemName?: string;
  systemColor?: string;
}

function QuoteCard({ quote, isExpanded, onToggle, onDelete, systemName, systemColor }: QuoteCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rows = getComponentRows(quote.components);
  const meta = quote.components.meta;
  const accentColor = systemColor ?? "#f97316";

  const handlePrint = () => {
    openPdfWindow({
      title: quote.title,
      subtitle: "Component Shopping List",
      meta: [
        ...(meta?.voltage ? [{ label: "System Voltage", value: `${meta.voltage}V` }] : []),
        ...(meta?.totalWhDay ? [{ label: "Daily Load", value: `${meta.totalWhDay.toFixed(0)}Wh/day` }] : []),
        ...(meta?.wizardMode ? [{ label: "Wizard Mode", value: meta.wizardMode }] : []),
        ...(meta?.savedAt ? [{ label: "Saved", value: formatDate(meta.savedAt) }] : []),
        { label: "Components", value: rows.length.toString() },
      ],
      sections: [
        {
          title: "Component Selection",
          rows: rows.map((r) => ({
            label: r.model,
            value: r.qty > 1 ? `×${r.qty}` : "×1",
            sub: r.label,
          })),
        },
        ...(quote.notes ? [{
          title: "Notes",
          rows: [{ label: quote.notes, value: "" }],
        }] : []),
      ],
      accentColor: accentColor ?? "var(--color-learn)",
    });
  };

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
      {/* Header row */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-4 p-5 transition-colors cursor-pointer text-left hover:bg-[#f5f1ea]"
      >
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${accentColor}15` }}>
          <i className="ri-file-list-3-line text-lg" style={{ color: accentColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{quote.title}</p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            {systemName && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full border whitespace-nowrap"
                style={{ color: accentColor, backgroundColor: `${accentColor}15`, borderColor: `${accentColor}30` }}>
                {systemName}
              </span>
            )}
            {meta?.voltage && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#ede9e0", border: "1px solid #d6cfc4", color: "#9aab9d" }}>{meta.voltage}V</span>
            )}
            {meta?.totalWhDay && (
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{meta.totalWhDay.toFixed(0)}Wh/day</span>
            )}
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{rows.length} components</span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{formatDate(quote.updated_at ?? quote.created_at)}</span>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {meta?.wizardMode && (
            <span className="hidden sm:block text-[9px] px-1.5 py-0.5 rounded-full capitalize whitespace-nowrap" style={{ background: "#ede9e0", border: "1px solid #d6cfc4", color: "#9aab9d" }}>
              {meta.wizardMode} mode
            </span>
          )}
          <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} style={{ color: "var(--color-ink-faint)" }} />
        </div>
      </button>

      {/* Expanded detail */}
      {isExpanded && (
        <div className="p-5" style={{ borderTop: "1px solid #e0dbd0" }}>
          {quote.notes && (
            <p className="text-xs mb-4 italic leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{quote.notes}</p>
          )}

          {/* Component list */}
          <div className="space-y-2 mb-5">
            {rows.length === 0 ? (
              <p className="text-xs italic" style={{ color: "var(--color-ink-faint)" }}>No components recorded in this build.</p>
            ) : rows.map((row) => (
              <div key={row.key} className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ border: "1px solid #e0dbd0", background: "#faf8f4" }}>
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${row.color}15` }}>
                  <i className={`${row.icon} text-sm`} style={{ color: row.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{row.model}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{row.label}{row.qty > 1 ? ` × ${row.qty}` : ""}</p>
                </div>
                {row.qty > 1 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ color: "#6b7c6e", background: "#ede9e0", border: "1px solid #d6cfc4" }}>
                    ×{row.qty}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Action row */}
          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl transition-colors cursor-pointer text-xs font-semibold whitespace-nowrap hover:bg-[#f0ece4]"
              style={{ border: "1px solid #d6cfc4", color: "#6b7c6e" }}
            >
              <i className="ri-printer-line" />Print / Save PDF
            </button>
            <button
              onClick={() => setConfirmDelete(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)]/70 hover:text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] transition-colors cursor-pointer text-xs font-semibold whitespace-nowrap"
            >
              <i className="ri-delete-bin-line" />Delete
            </button>
          </div>

          {/* Delete confirm */}
          {confirmDelete && (
            <div className="mt-3 flex items-center gap-3 bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl px-4 py-3">
              <i className="ri-alert-line text-[var(--color-danger)] text-sm flex-shrink-0" />
              <p className="text-xs text-[var(--color-danger)] flex-1">Delete &quot;{quote.title}&quot;? This cannot be undone.</p>
              <button onClick={onDelete} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0 text-white cursor-pointer whitespace-nowrap">Delete</button>
              <button onClick={() => setConfirmDelete(false)} className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ border: "1px solid #d6cfc4", color: "#9aab9d" }}>Cancel</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function SavedQuotesPage() {
  const { user } = useAuth();
  const access = useFeatureAccess();
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState<SavedQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [systems] = useState(() => loadAllSystems());

  const fetchQuotes = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    setFetchError(null);
    try {
      const { data, error } = await supabase
        .from("saved_quotes")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      setQuotes((data as SavedQuote[]) ?? []);
    } catch {
      setFetchError("Couldn't load your saved builds — check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchQuotes(); }, [fetchQuotes]);

  const handleDelete = async (id: string) => {
    await supabase.from("saved_quotes").delete().eq("id", id);
    setQuotes((prev) => prev.filter((q) => q.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  return (
    <PageShell
      seoTitle="Saved Builds — DIY Off-Grid Advisor"
      seoDescription="Your saved component builds from the wizard."
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Saved Builds" }]}
          title="Saved Builds"
          subtitle="Your saved component builds from the wizard. Each build is a complete component selection sized to your system."
          badge={{ label: "Shopping List", color: "var(--color-learn)", icon: "ri-file-list-3-line" }}
        />
      }
    >
      <div className="max-w-4xl mx-auto py-8">

          {/* Not signed in */}
          {!user ? (
            <div className="text-center py-20">
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "var(--color-surface-muted)" }}>
                <i className="ri-file-list-3-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <h3 className="font-bold text-lg mb-2" style={{ color: "var(--color-ink)" }}>Sign in to view saved builds</h3>
              <p className="text-sm mb-6" style={{ color: "var(--color-ink-faint)" }}>Your builds are saved to your account when you complete the wizard.</p>
              <button
                onClick={() => navigate("/auth")}
                className="bg-[#f97316] hover:bg-[#ea580c] text-white font-bold px-6 py-3 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>
            </div>

          ) : !access.canSaveQuotes ? (
            /* Scout gate */
            <div className="py-10">
              <div className="relative rounded-2xl overflow-hidden" style={{ border: "1px solid #e0dbd0", background: "#fff" }}>
                {/* Blurred preview */}
                <div className="blur-sm pointer-events-none select-none p-6 space-y-3" aria-hidden="true">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="rounded-xl p-4 flex items-center gap-3" style={{ background: "#f5f1ea", border: "1px solid #e0dbd0" }}>
                      <div className="w-10 h-10 rounded-xl bg-[#f97316]/15 flex-shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-48 rounded" style={{ background: "#d6cfc4" }} />
                        <div className="h-2 w-32 rounded" style={{ background: "#e0dbd0" }} />
                      </div>
                      <div className="h-2 w-16 rounded" style={{ background: "#e0dbd0" }} />
                    </div>
                  ))}
                </div>
                {/* Overlay */}
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6 py-10" style={{ background: "linear-gradient(to top, #f8f6f1 60%, rgba(248,246,241,0.7) 100%)" }}>
                  <div className="w-14 h-14 flex items-center justify-center bg-[#f97316]/15 border border-[#f97316]/30 rounded-2xl mb-4">
                    <i className="ri-file-list-3-line text-[#f97316] text-2xl" />
                  </div>
                  <h3 className="font-bold text-lg mb-2 text-center" style={{ color: "var(--color-ink)" }}>Saved Builds — Outfitter+</h3>
                  <p className="text-sm text-center leading-relaxed mb-6 max-w-sm" style={{ color: "var(--color-ink-muted)" }}>
                    Save and revisit your component builds from the wizard. Upgrade to Outfitter to unlock shopping lists, cloud saves, and PDF exports.
                  </p>
                  <UpgradePrompt
                    feature="canSaveQuotes"
                    title="Unlock Saved Builds"
                    description="Save your component wizard results as a shopping list, access them from any device, and print them for when you're buying."
                    compact={false}
                  />
                </div>
              </div>
            </div>

          ) : loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
            </div>

          ) : fetchError ? (
            <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl" style={{ border: "2px dashed var(--color-surface-border)" }}>
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] mx-auto mb-4">
                <i className="ri-wifi-off-line text-2xl text-[color-mix(in_srgb,var(--color-danger)_60%,transparent)]" />
              </div>
              <h3 className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Couldn&apos;t load saved builds</h3>
              <p className="text-xs max-w-xs leading-relaxed mb-5" style={{ color: "var(--color-ink-muted)" }}>{fetchError}</p>
              <button
                onClick={() => fetchQuotes()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap"
                style={{ borderColor: "#e0dbd0", color: "#6b7c6e" }}
              >
                <i className="ri-refresh-line" />
                Try Again
              </button>
            </div>

          ) : quotes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center rounded-2xl" style={{ border: "2px dashed var(--color-surface-border)" }}>
              <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-[#f97316]/10 border border-[#f97316]/20 mx-auto mb-4">
                <i className="ri-file-list-3-line text-2xl text-[#f97316]/60" />
              </div>
              <h3 className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No saved builds yet</h3>
              <p className="text-xs max-w-xs leading-relaxed mb-2" style={{ color: "var(--color-ink-faint)" }}>
                Run the Component Wizard to get a personalised component selection sized to your system. It saves automatically when you click &quot;Save Build&quot; on the results page.
              </p>
              <p className="text-xs max-w-xs leading-relaxed mb-6" style={{ color: "var(--color-ink-faint)" }}>
                Takes about 10 minutes — you&apos;ll get a full component list with sizing rationale.
              </p>
              <button
                onClick={() => navigate("/rigs")}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white bg-[#f97316] hover:bg-[#ea580c] transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="ri-stack-line" />
                Open Component Wizard
                <i className="ri-arrow-right-line" />
              </button>
            </div>

          ) : (
            <div className="flex flex-col gap-4">
              {/* Summary strip */}
              <div className="flex items-center gap-4 px-1 mb-2">
                <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                  <span className="font-semibold" style={{ color: "var(--color-ink)" }}>{quotes.length}</span> saved build{quotes.length !== 1 ? "s" : ""}
                </p>
                <div className="flex-1 h-px" style={{ background: "#e0dbd0" }} />
                <button
                  onClick={() => navigate("/rigs")}
                  className="flex items-center gap-1.5 text-xs text-[#f97316]/60 hover:text-[#f97316] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-add-line text-xs" />
                  New build
                </button>
              </div>

              {quotes.map((quote) => {
                const sys = systems.find((s) => s.id === quote.system_id);
                const sysMeta = sys ? SYSTEM_TYPE_META[sys.type] : null;
                return (
                  <QuoteCard
                    key={quote.id}
                    quote={quote}
                    isExpanded={expandedId === quote.id}
                    onToggle={() => setExpandedId(expandedId === quote.id ? null : quote.id)}
                    onDelete={() => handleDelete(quote.id)}
                    systemName={sys?.name}
                    systemColor={sysMeta?.color}
                  />
                );
              })}
            </div>
          )}
        </div>
    </PageShell>
  );
}
