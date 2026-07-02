import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface WattGapTopic {
  topic: string;
  count: number;
  exampleQuestions: string[];
  lastSeen: string;
  severity: "high" | "medium" | "low";
}

const FRUSTRATION_KEYWORDS = [
  "that didn't help",
  "not what i asked",
  "still confused",
  "doesn't make sense",
  "i don't understand",
  "can you explain",
  "what do you mean",
  "that's wrong",
  "incorrect",
  "not helpful",
  "useless",
  "wrong answer",
  "try again",
  "that's not right",
  "no that's",
];

const TOPIC_PATTERNS: { pattern: RegExp; topic: string }[] = [
  { pattern: /solar\s*(panel|array|charge|watt|sizing|size)/i, topic: "Solar panel sizing" },
  { pattern: /battery\s*(bank|capacity|ah|amp.hour|lithium|agm|lifepo)/i, topic: "Battery bank sizing" },
  { pattern: /mppt|charge\s*controller/i, topic: "MPPT / charge controllers" },
  { pattern: /inverter|ac\s*power|240v|120v/i, topic: "Inverter sizing" },
  { pattern: /cable|wire|fuse|breaker|wiring/i, topic: "Wiring & fusing" },
  { pattern: /alternator|dc.dc|b2b|orion/i, topic: "Alternator charging" },
  { pattern: /trip\s*(plan|mode|planner)|destination/i, topic: "Trip planning" },
  { pattern: /add\s*(a\s*)?(rig|system|setup|build)/i, topic: "Adding a rig" },
  { pattern: /monitor|victron|cerbo|shunt/i, topic: "Monitoring setup" },
  { pattern: /load|appliance|fridge|compressor/i, topic: "Load calculations" },
  { pattern: /upgrade|replace|swap/i, topic: "System upgrades" },
  { pattern: /error|fault|problem|issue|broken|not\s*work/i, topic: "Troubleshooting" },
];

function detectTopic(text: string): string {
  for (const { pattern, topic } of TOPIC_PATTERNS) {
    if (pattern.test(text)) return topic;
  }
  return "General / uncategorised";
}

export default function WattGapMonitorTab({
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
}: {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}) {
  const [gaps, setGaps] = useState<WattGapTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const fetchGaps = useCallback(async () => {
    setLoading(true);
    try {
      const cutoff = new Date(Date.now() - 14 * 86400000).toISOString();

      // Get user messages that contain frustration signals
      const { data: messages } = await supabase
        .from("watt_messages")
        .select("id, user_id, content, created_at, thread_id")
        .eq("role", "user")
        .gte("created_at", cutoff)
        .order("created_at", { ascending: false })
        .limit(500);

      if (!messages || messages.length === 0) {
        setGaps([]);
        setLoading(false);
        return;
      }

      // Filter to frustration messages
      const frustrated = messages.filter((m) => {
        const lower = (m.content ?? "").toLowerCase();
        return FRUSTRATION_KEYWORDS.some((k) => lower.includes(k));
      });

      // Group by topic
      const topicMap = new Map<string, { count: number; examples: string[]; lastSeen: string }>();

      frustrated.forEach((m) => {
        const topic = detectTopic(m.content ?? "");
        if (!topicMap.has(topic)) {
          topicMap.set(topic, { count: 0, examples: [], lastSeen: m.created_at });
        }
        const entry = topicMap.get(topic)!;
        entry.count++;
        if (entry.examples.length < 3) {
          const snippet = (m.content ?? "").slice(0, 100);
          if (!entry.examples.includes(snippet)) entry.examples.push(snippet);
        }
        if (m.created_at > entry.lastSeen) entry.lastSeen = m.created_at;
      });

      const result: WattGapTopic[] = [...topicMap.entries()]
        .map(([topic, data]) => ({
          topic,
          count: data.count,
          exampleQuestions: data.examples,
          lastSeen: data.lastSeen,
          severity: data.count >= 5 ? "high" : data.count >= 2 ? "medium" : "low",
        }))
        .sort((a, b) => b.count - a.count);

      setGaps(result);
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGaps();
  }, [fetchGaps]);

  const severityColor = (s: WattGapTopic["severity"]) =>
    s === "high" ? "#ef4444" : s === "medium" ? "#f97316" : "#e8a020";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div
        className="rounded-xl p-4"
        style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: `${accent}15` }}
            >
              <i className="ri-robot-line text-sm" style={{ color: accent }} />
            </div>
            <div>
              <p className="text-sm font-bold mb-1" style={{ color: text }}>
                Watt Gap Monitor
              </p>
              <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                Topics where Watt is consistently failing users — detected from frustration signals in
                follow-up messages. Use this to proactively answer these questions in the community,
                and flag patterns to the team for Watt training.
              </p>
            </div>
          </div>
          <button
            onClick={fetchGaps}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 flex-shrink-0"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
        <p className="text-[10px] mt-2" style={{ color: textFaint }}>
          Last 14 days · Last refreshed {lastRefresh.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>

      {/* What to do with this */}
      <div
        className="rounded-xl p-3 flex flex-col gap-2"
        style={{ background: `${textFaint}06`, border: `1px solid ${border}` }}
      >
        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: textFaint }}>
          What to do with this
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { icon: "ri-question-answer-line", label: "Answer proactively", desc: "Post answers to these topics in the community before users ask" },
            { icon: "ri-flag-line", label: "Flag to team", desc: "Report recurring gaps to the product team for Watt training" },
            { icon: "ri-heart-pulse-line", label: "Watch for signals", desc: "Users asking these topics are likely to appear in Adoption Intel" },
          ].map((a) => (
            <div key={a.label} className="flex items-start gap-2">
              <div
                className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5"
                style={{ background: `${accent}12` }}
              >
                <i className={`${a.icon} text-[9px]`} style={{ color: accent }} />
              </div>
              <div>
                <p className="text-[11px] font-bold" style={{ color: text }}>{a.label}</p>
                <p className="text-[10px]" style={{ color: textFaint }}>{a.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="h-16 rounded-xl animate-pulse"
              style={{ background: `${accent}06`, border: `1px solid ${border}` }}
            />
          ))}
        </div>
      ) : gaps.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center py-16 rounded-2xl text-center"
          style={{ border: `1px solid ${border}`, background: `${accent}04` }}
        >
          <div
            className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4"
            style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}
          >
            <i className="ri-robot-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="text-base font-bold mb-1" style={{ color: text }}>
            No Watt gaps detected
          </p>
          <p className="text-sm" style={{ color: textMuted }}>
            No frustration signals found in the last 14 days. Watt is doing well!
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {gaps.map((gap) => {
            const color = severityColor(gap.severity);
            const isExpanded = expanded === gap.topic;
            const daysSince = Math.floor(
              (Date.now() - new Date(gap.lastSeen).getTime()) / 86400000
            );
            return (
              <div
                key={gap.topic}
                className="rounded-xl overflow-hidden"
                style={{ border: `1px solid ${gap.severity === "high" ? `${color}30` : border}` }}
              >
                <button
                  onClick={() => setExpanded(isExpanded ? null : gap.topic)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all cursor-pointer"
                  style={{ background: gap.severity === "high" ? `${color}04` : cardBg }}
                >
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${color}12` }}
                  >
                    <i className="ri-robot-line text-sm" style={{ color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <p className="text-sm font-bold" style={{ color: text }}>
                        {gap.topic}
                      </p>
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                        style={{ color, background: `${color}12` }}
                      >
                        {gap.severity === "high" ? "High frequency" : gap.severity === "medium" ? "Medium" : "Low"}
                      </span>
                    </div>
                    <p className="text-[10px]" style={{ color: textFaint }}>
                      {gap.count} frustration signal{gap.count !== 1 ? "s" : ""} ·{" "}
                      {daysSince === 0 ? "Last seen today" : `Last seen ${daysSince}d ago`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span
                      className="text-xl font-black"
                      style={{ color }}
                    >
                      {gap.count}
                    </span>
                    <i
                      className={isExpanded ? "ri-arrow-up-s-line text-sm" : "ri-arrow-down-s-line text-sm"}
                      style={{ color: textFaint }}
                    />
                  </div>
                </button>

                {isExpanded && gap.exampleQuestions.length > 0 && (
                  <div
                    className="px-4 pb-4 pt-2 flex flex-col gap-2"
                    style={{ borderTop: `1px solid ${border}`, background: `${textFaint}04` }}
                  >
                    <p
                      className="text-[10px] font-bold uppercase tracking-widest"
                      style={{ color: textFaint }}
                    >
                      Example messages from users
                    </p>
                    {gap.exampleQuestions.map((q, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 p-2.5 rounded-lg"
                        style={{ background: `${color}06`, border: `1px solid ${color}15` }}
                      >
                        <i
                          className="ri-chat-3-line text-xs flex-shrink-0 mt-0.5"
                          style={{ color }}
                        />
                        <p className="text-xs italic" style={{ color: textMuted }}>
                          &ldquo;{q}{q.length >= 100 ? "..." : ""}&rdquo;
                        </p>
                      </div>
                    ))}
                    <div className="flex gap-2 mt-1">
                      <a
                        href="/community"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                        style={{ background: `${accent}12`, border: `1px solid ${accent}25`, color: accent }}
                      >
                        <i className="ri-question-answer-line text-xs" />
                        Answer in community
                      </a>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
