import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { safeParseJson } from "@/lib/safeStorage";

interface SearchResult {
  title: string;
  desc: string;
  to: string;
  tag: string;
  relevance?: string;
}

interface SearchResponse {
  answer: string | null;
  answerType: string | null;
  results: SearchResult[];
  source?: string;
}

interface SmartSearchProps {
  compact?: boolean;
}

const TAG_STYLES: Record<string, string> = {
  "101":       "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
  "Deep":      "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  "Guide":     "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  "Fix":       "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",
  "FAQ":       "bg-[var(--color-info)]/15 text-[var(--color-info)] border-[var(--color-info)]/25",
  "Glossary":  "bg-[var(--color-accent)]/15 text-[var(--color-accent)] border-[var(--color-accent)]/25",
  "Buy":       "bg-yellow-400/15 text-yellow-400 border-yellow-400/25",
  "Regs":      "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  "Tool":      "bg-teal-400/15 text-teal-400 border-teal-400/25",
  "Community": "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
};

const TAG_ICONS: Record<string, string> = {
  "101":       "ri-seedling-line",
  "Deep":      "ri-microscope-line",
  "Guide":     "ri-hammer-line",
  "Fix":       "ri-tools-line",
  "FAQ":       "ri-question-answer-line",
  "Glossary":  "ri-file-list-line",
  "Buy":       "ri-shopping-bag-line",
  "Regs":      "ri-shield-check-line",
  "Tool":      "ri-settings-3-line",
  "Community": "ri-group-line",
};

const SUGGESTIONS = [
  "what size MPPT for 400W panels?",
  "LiFePO4 vs AGM",
  "how to size a battery bank",
  "12V vs 24V system",
];

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

const THINKING_MESSAGES = [
  "Searching your rig knowledge...",
  "Checking electrical basics...",
  "Scanning component guides...",
  "Analysing your query...",
  "Finding the best matches...",
];

export default function SmartSearch({ compact = false }: SmartSearchProps) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  // Streaming answer builds word-by-word while Claude is still generating
  const [streamingAnswer, setStreamingAnswer] = useState<string>("");
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [thinkingIdx, setThinkingIdx] = useState(0);
  const [dropUp, setDropUp] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const thinkingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const navigate = useNavigate();

  // Pre-warm the edge function container on mount
  useEffect(() => {
    const warm = () => {
      fetch(`${SUPABASE_URL}/functions/v1/smart-search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ mode: "ping" }),
      }).catch(() => {});
    };
    const t = setTimeout(warm, 1500);
    return () => clearTimeout(t);
  }, []);

  // Detect dropdown flip direction
  useEffect(() => {
    if (!focused) return;
    const check = () => {
      if (!wrapperRef.current) return;
      const rect = wrapperRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setDropUp(spaceBelow < 280 && spaceAbove > spaceBelow);
    };
    check();
    window.addEventListener("resize", check);
    window.addEventListener("scroll", check);
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("scroll", check);
    };
  }, [focused]);

  // Cycle thinking messages while loading
  useEffect(() => {
    if (loading) {
      setThinkingIdx(0);
      thinkingRef.current = setInterval(() => {
        setThinkingIdx((i) => (i + 1) % THINKING_MESSAGES.length);
      }, 1800);
    } else {
      if (thinkingRef.current) clearInterval(thinkingRef.current);
    }
    return () => {
      if (thinkingRef.current) clearInterval(thinkingRef.current);
    };
  }, [loading]);

  useEffect(() => {
    try {
      const stored = safeParseJson(localStorage.getItem("offgrid_recent_searches"), [] as string[]);
      setRecentSearches(Array.isArray(stored) ? stored.slice(0, 5) : []);
    } catch {
      setRecentSearches([]);
    }
  }, []);

  const saveSearch = (q: string) => {
    try {
      const existing = safeParseJson(localStorage.getItem("offgrid_recent_searches"), [] as string[]);
      const updated = [q, ...existing.filter((s: string) => s !== q)].slice(0, 5);
      localStorage.setItem("offgrid_recent_searches", JSON.stringify(updated));
      setRecentSearches(updated);
    } catch (_e) {
      // ignore storage errors
    }
  };

  const doSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setResponse(null);
      setStreamingAnswer("");
      setLoading(false);
      return;
    }

    // Cancel any in-flight request
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setLoading(true);
    setStreamingAnswer("");
    setResponse(null);

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/smart-search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ query: q }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = res.headers.get("content-type") ?? "";

      // ── Local-first fast path: plain JSON response ────────────────────────
      if (contentType.includes("application/json")) {
        const data: SearchResponse = await res.json();
        setResponse(data);
        setLoading(false);
        return;
      }

      // ── Streaming path: text/event-stream ────────────────────────────────
      if (!res.body) throw new Error("No response body");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulatedAnswer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;

          try {
            const event = safeParseJson(jsonStr, null) as Record<string, unknown> | null;
            if (!event) continue;

            if (event.token !== undefined) {
              // Streaming token — build answer incrementally
              accumulatedAnswer += event.token;
              // Try to extract answer from partial JSON as it builds
              const answerMatch = accumulatedAnswer.match(/"answer"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
              if (answerMatch) {
                const partial = answerMatch[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
                setStreamingAnswer(partial);
                // Show dropdown as soon as first words arrive
                setLoading(false);
              }
            }

            if (event.done) {
              // Final parsed result
              setResponse({
                answer: event.answer ?? null,
                answerType: event.answerType ?? null,
                results: event.results ?? [],
                source: event.source,
              });
              setStreamingAnswer("");
              setLoading(false);
            }

            if (event.error) {
              throw new Error(event.error);
            }
          } catch {
            // Ignore malformed chunks
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setResponse({ answer: null, answerType: null, results: [] });
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) {
      setResponse(null);
      setStreamingAnswer("");
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => {
      doSearch(query);
    }, 420);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, doSearch]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setFocused(true);
      }
      if (e.key === "Escape") {
        setFocused(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleSelect = (to: string, title: string) => {
    saveSearch(query || title);
    setQuery("");
    setFocused(false);
    setResponse(null);
    setStreamingAnswer("");
    const [path, hash] = to.split("#");
    navigate(path);
    if (hash) {
      setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
    }
  };

  const handleSuggestion = (s: string) => {
    setQuery(s);
    inputRef.current?.focus();
    setFocused(true);
  };

  // The answer to display — streaming partial takes priority until done event arrives
  const displayAnswer = streamingAnswer || response?.answer || null;
  const isStreaming = streamingAnswer.length > 0 && !response;

  const showDropdown = focused && (
    loading ||
    isStreaming ||
    (response && (response.answer || response.results.length > 0)) ||
    (query.trim().length === 0 && recentSearches.length > 0)
  );

  const allResults = response?.results ?? [];

  return (
    <div ref={wrapperRef} className="relative w-full max-w-2xl mx-auto">
      {/* Input */}
      <div
        className={`flex items-center gap-3 rounded-2xl transition-all duration-200 ${
          compact ? "px-4 py-3.5" : "px-5 py-4"
        } ${
          focused
            ? "bg-white shadow-xl shadow-black/30 ring-2 ring-[color-mix(in_srgb,var(--color-warning)_50%,transparent)]"
            : "bg-white/95 hover:bg-white shadow-lg shadow-black/20"
        }`}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          {loading ? (
            <i className="ri-loader-4-line text-[var(--color-warning)] text-lg animate-spin" />
          ) : (
            <i className="ri-search-line text-[var(--color-warning)] text-lg" />
          )}
        </div>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setSelectedIdx(-1); }}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 180)}
          placeholder="Ask anything about your rig — battery sizing, MPPT, wiring..."
          className="flex-1 bg-transparent text-gray-800 placeholder:text-gray-400 focus:outline-none text-sm font-medium"
        />
        {query ? (
          <button
            onClick={() => { setQuery(""); setResponse(null); setStreamingAnswer(""); }}
            className="w-5 h-5 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer flex-shrink-0 transition-colors"
          >
            <i className="ri-close-line text-sm" />
          </button>
        ) : null}
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <div
          className="absolute left-0 right-0 bg-[#1a1a1a] border border-white/12 rounded-2xl overflow-hidden z-[9999] shadow-2xl"
          style={dropUp
            ? { bottom: "calc(100% + 8px)", top: "auto", maxHeight: "70vh", overflowY: "auto" }
            : { top: "calc(100% + 8px)", bottom: "auto", maxHeight: "70vh", overflowY: "auto" }
          }
        >
          {/* Loading state — only shown before first streaming token */}
          {loading && !isStreaming && (
            <div className="px-5 py-5 flex items-center gap-4">
              <div className="flex items-center gap-1 flex-shrink-0">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-[var(--color-warning)]"
                    style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
                  />
                ))}
              </div>
              <div className="flex-1 min-w-0">
                <p
                  key={thinkingIdx}
                  className="text-sm text-white/50 transition-all duration-500"
                  style={{ animation: "fadeSlideIn 0.4s ease-out" }}
                >
                  {THINKING_MESSAGES[thinkingIdx]}
                </p>
                <p className="text-[10px] text-white/20 mt-0.5">Powered by Off-Grid Advisor AI</p>
              </div>
              <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                <i className="ri-sparkling-2-line text-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] text-sm animate-pulse" />
              </div>
            </div>
          )}

          {/* Recent searches */}
          {!loading && !isStreaming && query.trim().length === 0 && recentSearches.length > 0 && (
            <div>
              <div className="px-5 pt-3 pb-1">
                <p className="text-[10px] font-bold text-white/25 uppercase tracking-widest">Recent searches</p>
              </div>
              {recentSearches.map((s, i) => (
                <button
                  key={i}
                  onMouseDown={() => handleSuggestion(s)}
                  className="w-full flex items-center gap-3 px-5 py-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                    <i className="ri-history-line text-white/25 text-sm" />
                  </div>
                  <span className="text-sm text-white/55 truncate">{s}</span>
                </button>
              ))}
            </div>
          )}

          {/* AI answer — streams in word by word */}
          {displayAnswer && (
            <div className="px-5 py-4 border-b border-white/8" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)" }}>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i className={`ri-sparkling-2-fill text-[var(--color-warning)] text-sm ${isStreaming ? "animate-pulse" : ""}`} />
                </div>
                <div className="flex-1">
                  <p className="text-[10px] font-bold text-[var(--color-warning)]/70 uppercase tracking-widest mb-1.5">
                    Answer{isStreaming ? <span className="ml-1 opacity-50">·</span> : ""}
                  </p>
                  <p className="text-sm text-white/80 leading-relaxed">
                    {displayAnswer}
                    {isStreaming && (
                      <span className="inline-block w-0.5 h-3.5 bg-[color-mix(in_srgb,var(--color-warning)_60%,transparent)] ml-0.5 animate-pulse align-middle" />
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Results */}
          {allResults.length > 0 && (
            <div>
              {displayAnswer && (
                <div className="px-5 pt-3 pb-1">
                  <p className="text-[10px] font-bold text-white/25 uppercase tracking-widest">Related content</p>
                </div>
              )}
              {allResults.map((item, i) => (
                <button
                  key={i}
                  onMouseDown={() => handleSelect(item.to, item.title)}
                  className={`w-full flex items-center gap-4 px-5 py-3.5 text-left transition-colors cursor-pointer border-b border-white/5 last:border-0 ${
                    selectedIdx === i ? "bg-white/8" : "hover:bg-white/5"
                  }`}
                >
                  <div className="w-8 h-8 flex items-center justify-center bg-white/5 rounded-lg flex-shrink-0">
                    <i className={`${TAG_ICONS[item.tag] ?? "ri-file-line"} text-[var(--color-warning)] text-sm`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                    <p className="text-xs text-white/30 truncate mt-0.5">
                      {item.relevance ?? item.desc}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex-shrink-0 ${
                      TAG_STYLES[item.tag] ?? "bg-white/10 text-white/40 border-white/15"
                    }`}
                  >
                    {item.tag}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* No results */}
          {!loading && !isStreaming && query.trim().length > 1 && response && allResults.length === 0 && !response.answer && (
            <div className="px-5 py-5 text-center">
              <p className="text-sm text-white/30">No results for &quot;{query}&quot;</p>
              <p className="text-xs text-white/20 mt-1">Try &quot;battery sizing&quot;, &quot;MPPT&quot;, or &quot;fuse types&quot;</p>
            </div>
          )}

          {/* Footer */}
          {(allResults.length > 0 || displayAnswer) && (
            <div className="px-5 py-2.5 border-t border-white/5 bg-white/[0.01] flex items-center gap-2">
              <i className="ri-sparkling-line text-[var(--color-warning)]/40 text-[10px]" />
              <p className="text-[10px] text-white/20">
                {response?.source === "local"
                  ? "Instant local match · no AI needed"
                  : "Powered by Off-Grid Advisor AI · searches all learn content"}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Suggestion chips */}
      {!focused && (
        <div className="flex flex-nowrap items-center justify-center gap-2 mt-3 overflow-hidden">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => handleSuggestion(s)}
              className="text-[11px] rounded-full px-3 py-1 cursor-pointer transition-all whitespace-nowrap border"
              style={{ background: "color-mix(in srgb, #000 4%, transparent)", borderColor: "color-mix(in srgb, #000 10%, transparent)", color: "var(--dash-muted)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 8%, transparent)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 4%, transparent)"; }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
