import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface AiUsageAnalyticsTabProps {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
}

interface UsageRow {
  function_name: string;
  model: string;
  call_count: number;
  total_input_tokens: number;
  total_output_tokens: number;
  avg_latency_ms: number;
  cache_hits: number;
  fallback_uses: number;
}

interface TopUser {
  user_id: string;
  email: string | null;
  call_count: number;
  total_tokens: number;
}

interface DailyUsage {
  day: string;
  call_count: number;
  total_tokens: number;
}

type TimeRange = "24h" | "7d" | "30d";

// Estimated cost per 1M tokens (USD) — approximate
const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "claude-haiku-4-5-20251001": { input: 0.80, output: 4.00 },
  "claude-3-haiku-20240307": { input: 0.25, output: 1.25 },
  "claude-sonnet-4-5-20250929": { input: 3.00, output: 15.00 },
  "claude-3-7-sonnet-20250219": { input: 3.00, output: 15.00 },
};

function estimateCost(inputTokens: number, outputTokens: number, model: string): number {
  const costs = MODEL_COSTS[model] ?? { input: 1.00, output: 5.00 };
  return (inputTokens / 1_000_000) * costs.input + (outputTokens / 1_000_000) * costs.output;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

export default function AiUsageAnalyticsTab({ accent, border, text, textMuted, textFaint, cardBg }: AiUsageAnalyticsTabProps) {
  const [range, setRange] = useState<TimeRange>("7d");
  const [loading, setLoading] = useState(true);
  const [functionStats, setFunctionStats] = useState<UsageRow[]>([]);
  const [topUsers, setTopUsers] = useState<TopUser[]>([]);
  const [dailyUsage, setDailyUsage] = useState<DailyUsage[]>([]);
  const [totalCalls, setTotalCalls] = useState(0);
  const [totalTokens, setTotalTokens] = useState(0);
  const [estimatedCostUsd, setEstimatedCostUsd] = useState(0);
  const [aiInteractionCount, setAiInteractionCount] = useState(0);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const rangeHours = range === "24h" ? 24 : range === "7d" ? 168 : 720;
      const since = new Date(Date.now() - rangeHours * 3600 * 1000).toISOString();

      // Load from ai_usage_log
      const { data: usageData } = await supabase
        .from("ai_usage_log")
        .select("function_name, model, input_tokens, output_tokens, latency_ms, cache_hit, fallback_used, user_id, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(5000);

      // Load from ai_interactions (Watt conversations)
      const { count: interactionCount } = await supabase
        .from("ai_interactions")
        .select("id", { count: "exact", head: true })
        .gte("created_at", since);

      setAiInteractionCount(interactionCount ?? 0);

      if (!usageData || usageData.length === 0) {
        setFunctionStats([]);
        setTopUsers([]);
        setDailyUsage([]);
        setTotalCalls(0);
        setTotalTokens(0);
        setEstimatedCostUsd(0);
        setLoading(false);
        return;
      }

      // Aggregate by function
      const fnMap: Record<string, UsageRow> = {};
      let totalIn = 0, totalOut = 0, totalCallsCount = 0;
      let totalCostUsd = 0;

      usageData.forEach((row) => {
        const key = row.function_name;
        if (!fnMap[key]) {
          fnMap[key] = {
            function_name: key,
            model: row.model,
            call_count: 0,
            total_input_tokens: 0,
            total_output_tokens: 0,
            avg_latency_ms: 0,
            cache_hits: 0,
            fallback_uses: 0,
          };
        }
        fnMap[key].call_count++;
        fnMap[key].total_input_tokens += row.input_tokens ?? 0;
        fnMap[key].total_output_tokens += row.output_tokens ?? 0;
        fnMap[key].avg_latency_ms += row.latency_ms ?? 0;
        if (row.cache_hit) fnMap[key].cache_hits++;
        if (row.fallback_used) fnMap[key].fallback_uses++;
        totalIn += row.input_tokens ?? 0;
        totalOut += row.output_tokens ?? 0;
        totalCallsCount++;
        totalCostUsd += estimateCost(row.input_tokens ?? 0, row.output_tokens ?? 0, row.model);
      });

      // Average latency
      Object.values(fnMap).forEach((fn) => {
        fn.avg_latency_ms = Math.round(fn.avg_latency_ms / fn.call_count);
      });

      const sortedFns = Object.values(fnMap).sort((a, b) => b.call_count - a.call_count);
      setFunctionStats(sortedFns);
      setTotalCalls(totalCallsCount);
      setTotalTokens(totalIn + totalOut);
      setEstimatedCostUsd(totalCostUsd);

      // Top users by call count
      const userMap: Record<string, { call_count: number; total_tokens: number }> = {};
      usageData.forEach((row) => {
        if (!row.user_id) return;
        if (!userMap[row.user_id]) userMap[row.user_id] = { call_count: 0, total_tokens: 0 };
        userMap[row.user_id].call_count++;
        userMap[row.user_id].total_tokens += (row.input_tokens ?? 0) + (row.output_tokens ?? 0);
      });

      const topUserIds = Object.entries(userMap)
        .sort((a, b) => b[1].call_count - a[1].call_count)
        .slice(0, 10)
        .map(([uid, stats]) => ({ user_id: uid, email: null, ...stats }));

      // Fetch emails for top users
      if (topUserIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, email")
          .in("id", topUserIds.map((u) => u.user_id));
        const emailMap: Record<string, string> = {};
        profiles?.forEach((p) => { emailMap[p.id] = p.email ?? ""; });
        topUserIds.forEach((u) => { u.email = emailMap[u.user_id] ?? null; });
      }

      setTopUsers(topUserIds);

      // Daily usage
      const dayMap: Record<string, { call_count: number; total_tokens: number }> = {};
      usageData.forEach((row) => {
        const day = row.created_at.slice(0, 10);
        if (!dayMap[day]) dayMap[day] = { call_count: 0, total_tokens: 0 };
        dayMap[day].call_count++;
        dayMap[day].total_tokens += (row.input_tokens ?? 0) + (row.output_tokens ?? 0);
      });
      const sortedDays = Object.entries(dayMap)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([day, stats]) => ({ day, ...stats }));
      setDailyUsage(sortedDays);

      setLoading(false);
    };

    load();
  }, [range]);

  const hasData = functionStats.length > 0 || aiInteractionCount > 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold mb-1" style={{ color: text }}>AI Usage Analytics</h2>
          <p className="text-xs" style={{ color: textMuted }}>
            Per-function token usage, cost estimates, and top users. Data from <code className="font-mono">ai_usage_log</code> table.
          </p>
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded-lg" style={{ background: "#f0ece4" }}>
          {(["24h", "7d", "30d"] as TimeRange[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className="px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
              style={range === r ? { background: "#ffffff", color: accent } : { color: textMuted }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: accent }} />
            <p className="text-sm" style={{ color: textMuted }}>Loading usage data...</p>
          </div>
        </div>
      ) : !hasData ? (
        <div className="rounded-2xl border p-10 flex flex-col items-center justify-center gap-4 text-center" style={{ background: cardBg, borderColor: border }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: `${accent}10` }}>
            <i className="ri-bar-chart-2-line text-2xl" style={{ color: accent }} />
          </div>
          <div>
            <p className="text-base font-bold mb-1" style={{ color: text }}>No usage data yet</p>
            <p className="text-sm max-w-sm" style={{ color: textMuted }}>
              AI usage data will appear here once edge functions start logging to the <code className="font-mono text-xs">ai_usage_log</code> table.
            </p>
          </div>
          <div className="rounded-xl p-4 text-left max-w-md" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
            <p className="text-xs font-bold mb-2" style={{ color: text }}>To enable logging, add this to each edge function:</p>
            <pre className="text-[10px] font-mono overflow-x-auto" style={{ color: textMuted }}>
{`// After each Claude call:
await supabase.from("ai_usage_log").insert({
  user_id: userId,
  function_name: "function-slug",
  model: CLAUDE_MODEL,
  input_tokens: usage.input_tokens,
  output_tokens: usage.output_tokens,
  latency_ms: Date.now() - start,
  cache_hit: usage.cache_creation_input_tokens > 0,
  fallback_used: usedFallback,
});`}
            </pre>
          </div>
          {aiInteractionCount > 0 && (
            <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
              <i className="ri-chat-3-line text-sm" style={{ color: accent }} />
              <p className="text-xs" style={{ color: textMuted }}>
                <strong style={{ color: text }}>{aiInteractionCount.toLocaleString()}</strong> Watt conversations in the last {range} (from <code className="font-mono">ai_interactions</code>)
              </p>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Total AI Calls", value: totalCalls.toLocaleString(), icon: "ri-robot-line", color: accent },
              { label: "Total Tokens", value: formatTokens(totalTokens), icon: "ri-text", color: "#d97706" },
              { label: "Est. Cost (USD)", value: `$${estimatedCostUsd.toFixed(2)}`, icon: "ri-money-dollar-circle-line", color: estimatedCostUsd > 50 ? "#dc2626" : "#16a34a" },
              { label: "Watt Conversations", value: aiInteractionCount.toLocaleString(), icon: "ri-chat-3-line", color: "#7c3aed" },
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

          {/* Daily usage sparkline */}
          {dailyUsage.length >= 2 && (
            <div className="rounded-xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <p className="text-sm font-bold mb-4" style={{ color: text }}>Daily Call Volume</p>
              <div className="flex items-end gap-1 h-16">
                {dailyUsage.map((day) => {
                  const maxCalls = Math.max(...dailyUsage.map((d) => d.call_count));
                  const height = maxCalls > 0 ? Math.max(4, (day.call_count / maxCalls) * 64) : 4;
                  return (
                    <div key={day.day} className="flex-1 flex flex-col items-center gap-1 group relative">
                      <div
                        className="w-full rounded-t-sm transition-all"
                        style={{ height, background: accent, opacity: 0.7 }}
                        title={`${day.day}: ${day.call_count} calls`}
                      />
                      <span className="text-[8px] hidden group-hover:block absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1 py-0.5 rounded" style={{ background: text, color: "#fff" }}>
                        {day.call_count}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-[9px]" style={{ color: textFaint }}>{dailyUsage[0]?.day}</span>
                <span className="text-[9px]" style={{ color: textFaint }}>{dailyUsage[dailyUsage.length - 1]?.day}</span>
              </div>
            </div>
          )}

          {/* Function breakdown */}
          <div className="rounded-xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="px-5 py-3.5 border-b" style={{ borderColor: border }}>
              <p className="text-sm font-bold" style={{ color: text }}>Function Breakdown</p>
            </div>
            <div className="divide-y" style={{ borderColor: border }}>
              {functionStats.map((fn) => {
                const cost = estimateCost(fn.total_input_tokens, fn.total_output_tokens, fn.model);
                const cacheRate = fn.call_count > 0 ? Math.round((fn.cache_hits / fn.call_count) * 100) : 0;
                return (
                  <div key={fn.function_name} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate" style={{ color: text }}>{fn.function_name}</p>
                      <p className="text-[10px]" style={{ color: textFaint }}>
                        <code className="font-mono">{fn.model}</code>
                        {fn.fallback_uses > 0 && <span className="ml-2 text-[var(--color-warning)]">{fn.fallback_uses} fallbacks</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0 text-right">
                      <div>
                        <p className="text-sm font-bold" style={{ color: text }}>{fn.call_count.toLocaleString()}</p>
                        <p className="text-[9px]" style={{ color: textFaint }}>calls</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold" style={{ color: text }}>{formatTokens(fn.total_input_tokens + fn.total_output_tokens)}</p>
                        <p className="text-[9px]" style={{ color: textFaint }}>tokens</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold" style={{ color: cost > 10 ? "#dc2626" : "#16a34a" }}>${cost.toFixed(2)}</p>
                        <p className="text-[9px]" style={{ color: textFaint }}>est. cost</p>
                      </div>
                      {cacheRate > 0 && (
                        <div>
                          <p className="text-sm font-bold" style={{ color: "#16a34a" }}>{cacheRate}%</p>
                          <p className="text-[9px]" style={{ color: textFaint }}>cache hit</p>
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-bold" style={{ color: text }}>{fn.avg_latency_ms}ms</p>
                        <p className="text-[9px]" style={{ color: textFaint }}>avg latency</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top users */}
          {topUsers.length > 0 && (
            <div className="rounded-xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
              <div className="px-5 py-3.5 border-b" style={{ borderColor: border }}>
                <p className="text-sm font-bold" style={{ color: text }}>Top AI Users</p>
                <p className="text-[10px]" style={{ color: textFaint }}>Heaviest consumers in the last {range}</p>
              </div>
              <div className="divide-y" style={{ borderColor: border }}>
                {topUsers.map((user, i) => (
                  <div key={user.user_id} className="flex items-center gap-4 px-5 py-3">
                    <div className="w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-black flex-shrink-0" style={{ background: i < 3 ? `${accent}15` : `${border}`, color: i < 3 ? accent : textFaint }}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate" style={{ color: text }}>{user.email ?? user.user_id.slice(0, 8) + "..."}</p>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0 text-right">
                      <div>
                        <p className="text-sm font-bold" style={{ color: text }}>{user.call_count}</p>
                        <p className="text-[9px]" style={{ color: textFaint }}>calls</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold" style={{ color: text }}>{formatTokens(user.total_tokens)}</p>
                        <p className="text-[9px]" style={{ color: textFaint }}>tokens</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cost projection */}
          <div className="rounded-xl p-5" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
                <i className="ri-line-chart-line text-sm" style={{ color: accent }} />
              </div>
              <div>
                <p className="text-sm font-bold mb-1" style={{ color: text }}>Cost Projection</p>
                <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                  {range === "24h" && `At this rate: ~$${(estimatedCostUsd * 30).toFixed(0)}/month`}
                  {range === "7d" && `At this rate: ~$${(estimatedCostUsd * 4.3).toFixed(0)}/month`}
                  {range === "30d" && `This month: ~$${estimatedCostUsd.toFixed(0)}`}
                  {" "}· Estimates based on public Anthropic pricing. Actual costs may vary with prompt caching discounts.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
