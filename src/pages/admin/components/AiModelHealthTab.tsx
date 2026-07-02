import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface AiModelHealthTabProps {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

// Registry of all Claude-using edge functions with their current model and status
// Update this list whenever a new function is added or a model is changed
const FUNCTION_REGISTRY = [
  {
    slug: "ask-my-system",
    name: "Ask My System (Watt)",
    model: "claude-sonnet-4-5-20250929",
    fallbacks: ["claude-3-7-sonnet-20250219", "claude-3-5-sonnet-20241022"],
    tier: "sonnet",
    status: "current",
    hasFallback: true,
    hasCaching: true,
    hasRateLimit: true,
    note: "Prompt caching + rate limiting (guest:3, free:5, paid:unlimited)",
    costTier: "high",
  },
  {
    slug: "express-build-intake",
    name: "Express Build Intake",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    note: "Photo parsing — switched from Opus (saves ~$600/mo)",
    costTier: "low",
  },
  {
    slug: "diagnose-build",
    name: "Diagnose Build",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "explain-learn-section",
    name: "Explain Learn Section",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    note: "Updated from deprecated 3.5-haiku",
    costTier: "low",
  },
  {
    slug: "quiz-learn-section",
    name: "Quiz Learn Section",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "skill-assessment",
    name: "Skill Assessment",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    note: "Updated from deprecated 3.5-haiku",
    costTier: "low",
  },
  {
    slug: "hero-brief-rewriter",
    name: "Hero Brief Rewriter",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    note: "Updated from deprecated 3.5-haiku",
    costTier: "low",
  },
  {
    slug: "ai-trip-builder",
    name: "AI Trip Builder",
    model: "claude-sonnet-4-5-20250929",
    fallbacks: ["claude-3-7-sonnet-20250219", "claude-3-5-sonnet-20241022"],
    tier: "sonnet",
    status: "current",
    hasFallback: true,
    note: "Updated from deprecated 3.5-sonnet",
    costTier: "medium",
  },
  {
    slug: "morning-briefing",
    name: "Morning Briefing",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    note: "Pinned to versioned model (was using alias)",
    costTier: "low",
  },
  {
    slug: "smart-search",
    name: "Smart Search",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: true,
    hasRateLimit: false,
    note: "Prompt caching on content index (~$40/mo savings)",
    costTier: "low",
  },
  {
    slug: "location-smart-defaults",
    name: "Location Smart Defaults",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "generate-cheat-sheet",
    name: "Generate Cheat Sheet",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "analyse-trip-result",
    name: "Analyse Trip Result",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "explain-wizard-results",
    name: "Explain Wizard Results",
    model: "claude-haiku-4-5-20251001",
    fallbacks: [],
    tier: "haiku",
    status: "current",
    hasFallback: false,
    note: null,
    costTier: "low",
  },
  {
    slug: "explain-upgrade-stage",
    name: "Explain Upgrade Stage",
    model: "claude-haiku-4-5-20251001",
    fallbacks: [],
    tier: "haiku",
    status: "current",
    hasFallback: false,
    note: null,
    costTier: "low",
  },
  {
    slug: "learn-path-advisor",
    name: "Learn Path Advisor",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "suggest-community-reply",
    name: "Suggest Community Reply",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "tag-journal-entry",
    name: "Tag Journal Entry",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Local-first keyword matcher — Claude only for edge cases (~$15/mo savings)",
    costTier: "low",
  },
  {
    slug: "task-rewriter",
    name: "Task Rewriter",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "validate-load",
    name: "Validate Load",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
  {
    slug: "generate-test-scenarios",
    name: "Generate Test Scenarios",
    model: "claude-haiku-4-5-20251001",
    fallbacks: ["claude-3-haiku-20240307"],
    tier: "haiku",
    status: "current",
    hasFallback: true,
    hasCaching: false,
    hasRateLimit: false,
    note: "Added fallback chain",
    costTier: "low",
  },
];

// Known deprecated models — if any function uses these, flag them
const DEPRECATED_MODELS = new Set([
  "claude-3-5-haiku-20241022",
  "claude-3-5-sonnet-20241022",
  "claude-opus-4-5",
  "claude-haiku-4-5", // alias — should use versioned
  "claude-3-haiku-20240307", // old but still works as fallback
]);

const TIER_COLORS: Record<string, string> = {
  haiku: "var(--color-success)",
  sonnet: "#d97706",
  opus: "var(--color-danger)",
};

const COST_LABELS: Record<string, { label: string; color: string }> = {
  low: { label: "Low cost", color: "var(--color-success)" },
  medium: { label: "Med cost", color: "#d97706" },
  high: { label: "High cost", color: "#ea580c" },
};

const STATUS_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  current: { icon: "ri-checkbox-circle-line", color: "var(--color-success)", label: "Current" },
  deprecated: { icon: "ri-error-warning-line", color: "var(--color-danger)", label: "Deprecated" },
  warning: { icon: "ri-alert-line", color: "#d97706", label: "Warning" },
};

interface PingResult {
  slug: string;
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export default function AiModelHealthTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: AiModelHealthTabProps) {
  const [pingResults, setPingResults] = useState<Record<string, PingResult>>({});
  const [pinging, setPinging] = useState(false);
  const [pingProgress, setPingProgress] = useState(0);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [filterTier, setFilterTier] = useState<"all" | "haiku" | "sonnet" | "opus">("all");

  // Compute effective status for each function
  const functionsWithStatus = FUNCTION_REGISTRY.map((fn) => {
    const isDeprecated = DEPRECATED_MODELS.has(fn.model) && !fn.model.includes("20240307");
    const pingResult = pingResults[fn.slug];
    return {
      ...fn,
      effectiveStatus: isDeprecated ? "deprecated" : fn.status,
      pingResult,
    };
  });

  const deprecatedCount = functionsWithStatus.filter((f) => f.effectiveStatus === "deprecated").length;
  const noFallbackCount = functionsWithStatus.filter((f) => !f.hasFallback).length;
  const filteredFunctions = filterTier === "all" ? functionsWithStatus : functionsWithStatus.filter((f) => f.tier === filterTier);

  const pingAllFunctions = useCallback(async () => {
    setPinging(true);
    setPingProgress(0);
    const results: Record<string, PingResult> = {};

    // Ping ask-my-system as a proxy health check (it has a ping mode)
    const pingTargets = ["ask-my-system"];
    for (let i = 0; i < pingTargets.length; i++) {
      const slug = pingTargets[i];
      const start = Date.now();
      try {
        const { data, error } = await supabase.functions.invoke(slug, {
          body: { mode: "ping" },
        });
        const latencyMs = Date.now() - start;
        results[slug] = {
          slug,
          ok: !error && data?.ok === true,
          latencyMs,
          error: error ? String(error) : undefined,
        };
      } catch (err) {
        results[slug] = { slug, ok: false, latencyMs: Date.now() - start, error: String(err) };
      }
      setPingProgress(Math.round(((i + 1) / pingTargets.length) * 100));
    }

    setPingResults(results);
    setLastChecked(new Date());
    setPinging(false);
  }, []);

  const haikusCount = functionsWithStatus.filter((f) => f.tier === "haiku").length;
  const sonnetsCount = functionsWithStatus.filter((f) => f.tier === "sonnet").length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold mb-1" style={{ color: text }}>AI Model Health</h2>
          <p className="text-xs" style={{ color: textMuted }}>
            All {FUNCTION_REGISTRY.length} Claude-powered edge functions — model versions, fallback chains, and cost tiers.
            {lastChecked && (
              <span style={{ color: textFaint }}> Last checked: {lastChecked.toLocaleTimeString()}</span>
            )}
          </p>
        </div>
        <button
          onClick={pingAllFunctions}
          disabled={pinging}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60 flex-shrink-0"
          style={{ background: "#1a5c3a" }}
        >
          {pinging ? (
            <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Checking... {pingProgress}%</>
          ) : (
            <><i className="ri-pulse-line" /> Ping Watt</>
          )}
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Functions", value: FUNCTION_REGISTRY.length, icon: "ri-function-line", color: "#1a5c3a" },
          { label: "Deprecated Models", value: deprecatedCount, icon: "ri-error-warning-line", color: deprecatedCount > 0 ? "var(--color-danger)" : "var(--color-success)" },
          { label: "No Fallback", value: noFallbackCount, icon: "ri-shield-cross-line", color: noFallbackCount > 5 ? "var(--color-warning)" : "var(--color-success)" },
          { label: "Haiku / Sonnet", value: `${haikusCount} / ${sonnetsCount}`, icon: "ri-robot-line", color: "#d97706" },
        ].map((card) => (
          <div key={card.label} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `${card.color}15` }}>
                <i className={`${card.icon} text-xs`} style={{ color: card.color }} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: textFaint }}>{card.label}</span>
            </div>
            <p className="text-xl font-black" style={{ color: card.color }}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Deprecation alert */}
      {deprecatedCount > 0 && (
        <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(220,38,38,0.1)" }}>
            <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
          </div>
          <div>
            <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-danger)" }}>{deprecatedCount} function{deprecatedCount > 1 ? "s" : ""} using deprecated models</p>
            <p className="text-xs" style={{ color: textMuted }}>
              Deprecated models may be retired by Anthropic without notice, causing 404 errors. Redeploy affected functions with current model versions.
            </p>
          </div>
        </div>
      )}

      {/* No-fallback warning */}
      {noFallbackCount > 0 && (
        <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "rgba(217,119,6,0.06)", border: "1px solid rgba(217,119,6,0.2)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(217,119,6,0.1)" }}>
            <i className="ri-shield-cross-line text-sm" style={{ color: "#d97706" }} />
          </div>
          <div>
            <p className="text-sm font-bold mb-0.5" style={{ color: "#d97706" }}>{noFallbackCount} functions have no fallback model</p>
            <p className="text-xs" style={{ color: textMuted }}>
              If Anthropic overloads or retires these models, these functions will fail hard. Consider adding a fallback chain (e.g. haiku-4-5 → claude-3-haiku-20240307).
            </p>
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-2">
        {(["all", "haiku", "sonnet"] as const).map((tier) => (
          <button
            key={tier}
            onClick={() => setFilterTier(tier)}
            className="px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{
              background: filterTier === tier ? (tier === "all" ? "#1a5c3a" : TIER_COLORS[tier]) : `${border}`,
              color: filterTier === tier ? "white" : textMuted,
              border: `1px solid ${filterTier === tier ? "transparent" : border}`,
            }}
          >
            {tier === "all" ? `All (${FUNCTION_REGISTRY.length})` : `${tier.charAt(0).toUpperCase() + tier.slice(1)} (${FUNCTION_REGISTRY.filter(f => f.tier === tier).length})`}
          </button>
        ))}
      </div>

      {/* Function list */}
      <div className="flex flex-col gap-2">
        {filteredFunctions.map((fn) => {
          const statusCfg = STATUS_CONFIG[fn.effectiveStatus] ?? STATUS_CONFIG.current;
          const costCfg = COST_LABELS[fn.costTier];
          const isExpanded = expandedSlug === fn.slug;
          const pingResult = fn.pingResult;

          return (
            <div
              key={fn.slug}
              className="rounded-xl overflow-hidden transition-all"
              style={{ background: cardBg, border: `1px solid ${fn.effectiveStatus === "deprecated" ? "rgba(220,38,38,0.3)" : border}` }}
            >
              <button
                onClick={() => setExpandedSlug(isExpanded ? null : fn.slug)}
                className="w-full flex items-center gap-3 p-4 text-left cursor-pointer"
              >
                {/* Status icon */}
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${statusCfg.color}12` }}>
                  <i className={`${statusCfg.icon} text-sm`} style={{ color: statusCfg.color }} />
                </div>

                {/* Name + model */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold" style={{ color: text }}>{fn.name}</span>
                    {fn.note && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: "rgba(22,163,74,0.1)", color: "#16a34a" }}>
                        {fn.note}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <code className="text-[10px] font-mono" style={{ color: TIER_COLORS[fn.tier] ?? textMuted }}>{fn.model}</code>
                    {fn.hasFallback && (
                      <span className="text-[10px]" style={{ color: textFaint }}>
                        <i className="ri-arrow-right-line" /> {fn.fallbacks.length} fallback{fn.fallbacks.length > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>

                {/* Badges */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${TIER_COLORS[fn.tier]}15`, color: TIER_COLORS[fn.tier] }}>
                    {fn.tier}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full hidden sm:inline-flex" style={{ background: `${costCfg.color}12`, color: costCfg.color }}>
                    {costCfg.label}
                  </span>
                  {pingResult && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: pingResult.ok ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: pingResult.ok ? "var(--color-success)" : "var(--color-danger)" }}>
                      {pingResult.ok ? `${pingResult.latencyMs}ms` : "fail"}
                    </span>
                  )}
                  <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: textFaint }} />
                </div>
              </button>

              {/* Expanded detail */}
              {isExpanded && (
                <div className="px-4 pb-4 pt-0" style={{ borderTop: `1px solid ${border}` }}>
                  <div className="pt-3 flex flex-col gap-3">
                    {/* Model chain */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: textFaint }}>Model Chain</p>
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${TIER_COLORS[fn.tier]}15` }}>
                            <i className="ri-star-line text-[10px]" style={{ color: TIER_COLORS[fn.tier] }} />
                          </div>
                          <code className="text-xs font-mono font-bold" style={{ color: text }}>{fn.model}</code>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>primary</span>
                          {DEPRECATED_MODELS.has(fn.model) && !fn.model.includes("20240307") && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>deprecated</span>
                          )}
                        </div>
                        {fn.fallbacks.map((fb, i) => (
                          <div key={fb} className="flex items-center gap-2 ml-2">
                            <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${border}` }}>
                              <i className="ri-arrow-down-line text-[10px]" style={{ color: textFaint }} />
                            </div>
                            <code className="text-xs font-mono" style={{ color: textMuted }}>{fb}</code>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: `${border}`, color: textFaint }}>fallback {i + 1}</span>
                          </div>
                        ))}
                        {fn.fallbacks.length === 0 && (
                          <div className="flex items-center gap-2 ml-2">
                            <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "rgba(217,119,6,0.1)" }}>
                              <i className="ri-close-line text-[10px]" style={{ color: "#d97706" }} />
                            </div>
                            <span className="text-xs" style={{ color: "#d97706" }}>No fallback — will hard-fail if model unavailable</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Supabase link */}
                    <div className="flex items-center gap-3">
                      <a
                        href={`https://supabase.com/dashboard/project/brphbpdwbluahdhyasjt/functions/${fn.slug}/details`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                        style={{ color: accent }}
                      >
                        <i className="ri-external-link-line text-xs" />
                        View in Supabase
                      </a>
                      <span style={{ color: border }}>·</span>
                      <a
                        href={`https://supabase.com/dashboard/project/brphbpdwbluahdhyasjt/logs/edge-functions?search=${fn.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                        style={{ color: textMuted }}
                      >
                        <i className="ri-file-list-line text-xs" />
                        View Logs
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Redundancy guide */}
      <div className="rounded-xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <p className="text-sm font-bold mb-3" style={{ color: text }}>Redundancy Best Practices</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              icon: "ri-shield-check-line",
              title: "Always use versioned model IDs",
              desc: "Never use aliases like \"claude-haiku-4-5\" — pin to \"claude-haiku-4-5-20251001\". Aliases can silently change behaviour.",
              color: "#16a34a",
            },
            {
              icon: "ri-arrow-go-forward-line",
              title: "Add fallback chains to high-traffic functions",
              desc: "Watt, Trip Builder, and Build Intake should always have 2-3 fallbacks. Haiku functions can use claude-3-haiku-20240307 as last resort.",
              color: "#d97706",
            },
            {
              icon: "ri-database-2-line",
              title: "Use site_config for model overrides",
              desc: "The ai_model_override field in site_config lets you switch Watt's model without a redeploy. Use this for emergency rollbacks.",
              color: "#0284c7",
            },
            {
              icon: "ri-notification-3-line",
              title: "Watch Anthropic deprecation notices",
              desc: "Anthropic announces deprecations 6 months in advance. Check the Anthropic changelog monthly and update this registry.",
              color: "#7c3aed",
            },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${item.color}12` }}>
                <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
              </div>
              <div>
                <p className="text-xs font-bold mb-0.5" style={{ color: text }}>{item.title}</p>
                <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Anthropic changelog link */}
      <div className="rounded-xl p-4 flex items-center justify-between gap-4" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
        <div>
          <p className="text-xs font-bold mb-0.5" style={{ color: text }}>Check Anthropic Model Changelog</p>
          <p className="text-xs" style={{ color: textMuted }}>
            Anthropic publishes deprecation notices and new model releases here. Check monthly.
          </p>
        </div>
        <a
          href="https://docs.anthropic.com/en/docs/about-claude/models"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: "#1a5c3a" }}
        >
          <i className="ri-external-link-line" />
          Anthropic Docs
        </a>
      </div>
    </div>
  );
}
