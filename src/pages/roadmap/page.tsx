import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import FeedbackDrawer from "@/components/feature/FeedbackDrawer";
import { safeParseJson } from "@/lib/safeStorage";

interface FeedbackRow {
  id: string; title: string | null; message: string; type: string; status: string; upvotes: number;
  created_at: string; context_page: string | null; context_product: string | null;
}

type RoadmapStatus = "under-review" | "planned" | "in-progress" | "shipped" | "declined";

const STATUS_CONFIG: Record<RoadmapStatus, { label: string; icon: string; color: string; bg: string; border: string; order: number; description: string; }> = {
  "in-progress": { label: "In Progress", icon: "ri-loader-4-line", color: "text-[#f97316]", bg: "bg-[#f97316]/10", border: "border-[#f97316]/25", order: 0, description: "We're actively building this right now" },
  "planned": { label: "Planned", icon: "ri-calendar-check-line", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", order: 1, description: "Confirmed for an upcoming release" },
  "under-review": { label: "Under Review", icon: "ri-eye-line", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]", order: 2, description: "We're evaluating this — your votes help" },
  "shipped": { label: "Shipped", icon: "ri-check-double-line", color: "text-white/40", bg: "bg-white/5", border: "border-white/10", order: 3, description: "Done and live in the product" },
  "declined": { label: "Declined", icon: "ri-close-circle-line", color: "text-white/25", bg: "bg-white/3", border: "border-white/8", order: 4, description: "Not planned at this time" },
};

const VISIBLE_STATUSES: RoadmapStatus[] = ["in-progress", "planned", "under-review", "shipped"];

function getLocalUpvotes(): Set<string> {
  try { return new Set(safeParseJson(localStorage.getItem("roadmap_upvotes"), [] as string[])); }
  catch { return new Set(); }
}
function saveLocalUpvote(id: string) {
  const set = getLocalUpvotes(); set.add(id);
  try { localStorage.setItem("roadmap_upvotes", JSON.stringify([...set])); } catch { /* ignore */ }
}

function FeatureCard({ item, hasUpvoted, onUpvote }: { item: FeedbackRow; hasUpvoted: boolean; onUpvote: (id: string) => void; }) {
  const status = (item.status as RoadmapStatus) in STATUS_CONFIG ? (item.status as RoadmapStatus) : "under-review";
  const cfg = STATUS_CONFIG[status];
  const date = new Date(item.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="bg-white border rounded-xl p-4 transition-all hover:border-brand/25 group" style={{ borderColor: "#e0dbd0" }}>
      <div className="flex items-start gap-3">
        <button onClick={() => onUpvote(item.id)} disabled={hasUpvoted} title={hasUpvoted ? "Already voted" : "Upvote this request"}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-2 rounded-xl border transition-all flex-shrink-0 cursor-pointer min-w-[44px] ${
            hasUpvoted ? `${cfg.bg} ${cfg.border} ${cfg.color}` : "bg-[#f8f6f1] border-[#e0dbd0] text-[#6b7c6e] hover:text-brand hover:border-brand/30 hover:bg-[#f0ece4]"
          } disabled:cursor-default`}>
          <i className={`ri-arrow-up-s-line text-base ${hasUpvoted ? cfg.color : ""}`} />
          <span className="text-[11px] font-bold leading-none">{item.upvotes}</span>
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <span className={`flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.border} ${cfg.color}`}>
              <i className={`${cfg.icon} text-[8px] ${status === "in-progress" ? "animate-spin" : ""}`} />{cfg.label}
            </span>
            {item.context_page && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#f0ece4] text-[#6b7c6e] border border-[#e0dbd0] truncate max-w-[100px]">{item.context_page.replace("/", "")}</span>
            )}
          </div>
          <p className="text-sm font-semibold mb-1 leading-snug" style={{ color: "var(--color-ink)" }}>{item.title ?? item.message.slice(0, 80)}</p>
          {item.title && item.message && <p className="text-[11px] leading-relaxed line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{item.message}</p>}
          <p className="text-[9px] mt-2" style={{ color: "var(--color-ink-faint)" }}>{date}</p>
        </div>
      </div>
    </div>
  );
}

function HowItWorks() {
  const steps = [
    { icon: "ri-lightbulb-line", color: "#e8a020", title: "Submit your idea", desc: "Got a feature you wish existed? Tell us. No idea is too small." },
    { icon: "ri-arrow-up-s-line", color: "var(--color-learn)", title: "Community votes", desc: "Other members upvote what matters to them. Popular requests rise to the top." },
    { icon: "ri-eye-line", color: "#e8a020", title: "We review & prioritise", desc: "High-vote items move to Under Review, then Planned. You can see exactly where things stand." },
    { icon: "ri-check-double-line", color: "var(--color-learn)", title: "It ships", desc: "When it's done, it moves to Shipped. You helped make it happen." },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-10">
      {steps.map((step, i) => (
        <div key={step.title} className="relative bg-white border rounded-xl p-4" style={{ borderColor: "#e0dbd0" }}>
          {i < steps.length - 1 && <div className="hidden lg:block absolute top-6 -right-1.5 w-3 h-px z-10" style={{ background: "#e0dbd0" }} />}
          <div className="w-8 h-8 flex items-center justify-center rounded-lg mb-3" style={{ backgroundColor: `${step.color}12`, border: `1px solid ${step.color}20` }}>
            <i className={`${step.icon} text-sm`} style={{ color: step.color }} />
          </div>
          <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>{step.title}</p>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{step.desc}</p>
        </div>
      ))}
    </div>
  );
}

export default function RoadmapPage() {
  const { authReady } = useAuth();
  const [items, setItems] = useState<FeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeStatus, setActiveStatus] = useState<RoadmapStatus | "all">("all");
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(getLocalUpvotes());
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [optimisticUpvotes, setOptimisticUpvotes] = useState<Record<string, number>>();

  const fetchItems = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("feedback").select("id, title, message, type, status, upvotes, created_at, context_page, context_product")
      .eq("type", "feature").not("status", "eq", "pending").not("status", "eq", "declined")
      .order("upvotes", { ascending: false }).order("created_at", { ascending: false });
    if (!error && data) setItems(data as FeedbackRow[]);
    setLoading(false);
  }, []);

  useEffect(() => { if (authReady) fetchItems(); }, [fetchItems, authReady]);

  const handleUpvote = async (id: string) => {
    if (upvotedIds.has(id)) return;
    setUpvotedIds((prev) => new Set([...prev, id]));
    setOptimisticUpvotes((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    saveLocalUpvote(id);
    const item = items.find((i) => i.id === id);
    if (item) await supabase.from("feedback").update({ upvotes: item.upvotes + 1 + (optimisticUpvotes[id] ?? 0) }).eq("id", id);
  };

  const filtered = activeStatus === "all" ? items : items.filter((i) => i.status === activeStatus);
  const grouped = VISIBLE_STATUSES.reduce<Record<string, FeedbackRow[]>>((acc, s) => { acc[s] = items.filter((i) => i.status === s); return acc; }, {});
  const totalItems = items.length;
  const inProgressCount = items.filter((i) => i.status === "in-progress").length;
  const shippedCount = items.filter((i) => i.status === "shipped").length;
  const underReviewCount = items.filter((i) => i.status === "under-review").length;

  return (
    <PageShell
      seoTitle="Product Roadmap — Community-Driven Off-Grid Features | DIY Off-Grid Advisor"
      seoDescription="Vote on features, submit ideas, and track what's being built. The DIY Off-Grid Advisor roadmap is shaped by the community — see what's in progress, planned, and shipped."
      ogType="website"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Roadmap" }]}
          title="Have Your Say"
          subtitle="This isn't a corporate roadmap handed down from above. It's shaped by the people building off-grid systems — you. Vote on what matters, submit ideas, and watch them move from request to reality."
          badge={{ label: "Community Driven", color: "var(--color-learn)", icon: "ri-lightbulb-line" }}
        />
      }
    >
      <div className="max-w-4xl mx-auto px-6 py-10">
        {/* Stats strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-10">
          {[{ label: "Feature requests", value: totalItems, icon: "ri-lightbulb-line", color: "#6b7c6e" }, { label: "In progress now", value: inProgressCount, icon: "ri-loader-4-line", color: "#e8a020" }, { label: "Under review", value: underReviewCount, icon: "ri-eye-line", color: "#e8a020" }, { label: "Shipped", value: shippedCount, icon: "ri-check-double-line", color: "var(--color-learn)" }].map((stat) => (
            <div key={stat.label} className="bg-white border rounded-xl px-4 py-3" style={{ borderColor: "#e0dbd0" }}>
              <div className="flex items-center gap-1.5 mb-1"><i className={`${stat.icon} text-xs`} style={{ color: stat.color }} /></div>
              <p className="text-2xl font-black" style={{ color: stat.color }}>{stat.value}</p>
              <p className="text-[9px] uppercase tracking-wide mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-3 mb-8">
          <button onClick={() => setFeedbackOpen(true)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-bold transition-all cursor-pointer whitespace-nowrap" style={{ backgroundColor: "var(--color-learn)" }}>
            <i className="ri-lightbulb-line" />Submit a Feature Request
          </button>
          <button onClick={() => setFeedbackOpen(true)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap" style={{ background: "white", borderColor: "#e0dbd0", color: "#6b7c6e" }}>
            <i className="ri-bug-line" />Report a Bug
          </button>
        </div>

        {/* How it works */}
        <div className="mb-2">
          <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>How it works</p>
          <HowItWorks />
        </div>

        {/* Your votes matter callout */}
        <div className="flex items-start gap-4 border rounded-xl px-5 py-4 mb-8" style={{ background: "color-mix(in srgb, var(--color-learn) 0.05)", borderColor: "color-mix(in srgb, var(--color-learn) 0.2)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-learn) 0.12)" }}>
            <i className="ri-arrow-up-s-line text-base" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Your votes actually move things</p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Items under review with the most upvotes get prioritised first. If you want something built, vote for it — and get others in the community to vote too. We check this list every sprint.</p>
          </div>
          <div className="ml-auto flex-shrink-0">
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.2)", color: "var(--color-learn)" }}>
              {upvotedIds.size} vote{upvotedIds.size !== 1 ? "s" : ""} cast
            </span>
          </div>
        </div>

        {/* Status filter pills */}
        <div className="flex items-center gap-2 mb-6 flex-wrap">
          <button onClick={() => setActiveStatus("all")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap"
            style={activeStatus === "all" ? { background: "var(--color-learn)", borderColor: "var(--color-learn)", color: "white" } : { background: "white", borderColor: "#e0dbd0", color: "#6b7c6e" }}>
            All ({totalItems})
          </button>
          {VISIBLE_STATUSES.map((s) => {
            const cfg = STATUS_CONFIG[s];
            const count = grouped[s]?.length ?? 0;
            if (count === 0) return null;
            return (
              <button key={s} onClick={() => setActiveStatus(s)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${activeStatus === s ? `${cfg.bg} ${cfg.border} ${cfg.color}` : "bg-white border-[#e0dbd0] text-[#6b7c6e]"}`}>
                <i className={`${cfg.icon} text-[10px] ${s === "in-progress" && activeStatus === s ? "animate-spin" : ""}`} />{cfg.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-5 h-5 border-2 rounded-full animate-spin mr-3" style={{ borderColor: "color-mix(in srgb, var(--color-learn) 0.2)", borderTopColor: "var(--color-learn)" }} />
            <span className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Loading roadmap...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20 bg-white border rounded-2xl" style={{ borderColor: "#e0dbd0" }}>
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)" }}>
              <i className="ri-lightbulb-line text-2xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <p className="text-base font-bold mb-2" style={{ color: "var(--color-ink)" }}>No requests yet — be the first</p>
            <p className="text-sm mb-6 max-w-xs mx-auto leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>The roadmap is shaped by the community. Submit the first feature request and get the ball rolling.</p>
            <button onClick={() => setFeedbackOpen(true)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-bold transition-all cursor-pointer whitespace-nowrap" style={{ backgroundColor: "var(--color-learn)" }}>
              <i className="ri-lightbulb-line" />Submit a Feature Request
            </button>
          </div>
        ) : activeStatus === "all" ? (
          <div className="space-y-10">
            {VISIBLE_STATUSES.map((s) => {
              const group = grouped[s] ?? [];
              if (group.length === 0) return null;
              const cfg = STATUS_CONFIG[s];
              return (
                <div key={s}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`w-7 h-7 flex items-center justify-center rounded-lg ${cfg.bg} border ${cfg.border}`}>
                      <i className={`${cfg.icon} text-sm ${cfg.color} ${s === "in-progress" ? "animate-spin" : ""}`} />
                    </div>
                    <div>
                      <h2 className={`text-sm font-bold ${cfg.color}`}>{cfg.label}</h2>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{cfg.description}</p>
                    </div>
                    <span className={`ml-auto text-[9px] font-bold px-2 py-0.5 rounded-full ${cfg.bg} border ${cfg.border} ${cfg.color}`}>{group.length}</span>
                  </div>
                  <div className="space-y-2">
                    {group.map((item) => (
                      <FeatureCard key={item.id} item={{ ...item, upvotes: item.upvotes + (optimisticUpvotes[item.id] ?? 0) }} hasUpvoted={upvotedIds.has(item.id)} onUpvote={handleUpvote} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.length === 0 ? (
              <div className="text-center py-12 text-sm" style={{ color: "var(--color-ink-muted)" }}>Nothing in this category yet.</div>
            ) : (
              filtered.map((item) => <FeatureCard key={item.id} item={{ ...item, upvotes: item.upvotes + (optimisticUpvotes[item.id] ?? 0) }} hasUpvoted={upvotedIds.has(item.id)} onUpvote={handleUpvote} />)
            )}
          </div>
        )}

        {/* Bottom CTA */}
        {!loading && items.length > 0 && (
          <div className="mt-12 bg-white border rounded-2xl p-7 text-center" style={{ borderColor: "#e0dbd0" }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.2)" }}>
              <i className="ri-lightbulb-flash-line text-xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <h3 className="text-base font-bold mb-2" style={{ color: "var(--color-ink)" }}>Don't see what you need?</h3>
            <p className="text-sm leading-relaxed mb-5 max-w-md mx-auto" style={{ color: "var(--color-ink-muted)" }}>Submit a feature request and the community can vote on it. The more votes it gets, the faster it moves up the priority list.</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button onClick={() => setFeedbackOpen(true)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-bold transition-all cursor-pointer whitespace-nowrap" style={{ backgroundColor: "var(--color-learn)" }}>
                <i className="ri-lightbulb-line" />Submit a Feature Request
              </button>
              <Link to="/community" className="flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap" style={{ background: "white", borderColor: "#e0dbd0", color: "#6b7c6e" }}>
                <i className="ri-question-answer-line" />Ask in Community Q&amp;A
              </Link>
            </div>
          </div>
        )}
      </div>

      <FeedbackDrawer open={feedbackOpen} onClose={() => setFeedbackOpen(false)} context={{ prefillType: "feature" }} />
    </PageShell>
  );
}