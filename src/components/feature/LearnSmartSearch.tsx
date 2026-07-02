import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { SEARCH_INDEX } from "@/mocks/searchIndex";
import { tokenise, expandTokens } from "@/lib/smartSearch";
import { safeParseJson } from "@/lib/safeStorage";

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

const TAG_COLORS: Record<string, string> = {
  "101":       "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]",
  "Deep":      "bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-success)]/20",
  "Guide":     "bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",
  "Fix":       "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
  "FAQ":       "bg-[var(--color-info)]/10 text-[var(--color-info)] border-[var(--color-info)]/20",
  "Glossary":  "bg-[var(--color-accent)]/10 text-[var(--color-accent)] border-[var(--color-accent)]/20",
  "Buy":       "bg-yellow-100 text-yellow-700 border-yellow-200",
  "Regs":      "bg-stone-100 text-stone-600 border-stone-200",
  "Tool":      "bg-teal-100 text-teal-700 border-teal-200",
  "Community": "bg-pink-100 text-pink-700 border-pink-200",
};

interface SmartResult {
  title: string;
  desc: string;
  to: string;
  tag: string;
  relevance?: string;
}

interface LearnSmartSearchProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  accentColor?: string;
  resultCount?: number;
  resultLabel?: string;
  pageContext?: string;
}

/** Score a SEARCH_INDEX item against a query using token matching */
function localSearch(query: string, maxResults = 6): SmartResult[] {
  if (!query.trim()) return [];
  const tokens = expandTokens(tokenise(query));
  if (tokens.length === 0) return [];

  const scored = SEARCH_INDEX.map((item) => {
    const haystack = `${item.title} ${item.desc} ${item.tag} ${item.page}`.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (item.title.toLowerCase().includes(token)) score += 3;
      else if (item.tag.toLowerCase().includes(token)) score += 2;
      else if (haystack.includes(token)) score += 1;
    }
    return { item, score };
  });

  return scored
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map(({ item }) => ({
      title: item.title,
      desc: item.desc,
      to: item.to,
      tag: item.tag,
    }));
}

export default function LearnSmartSearch({
  value,
  onChange,
  placeholder = "Search...",
  accentColor = "focus:border-[var(--color-success)]/50",
  resultCount,
  resultLabel = "result",
  pageContext,
}: LearnSmartSearchProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [aiResults, setAiResults] = useState<SmartResult[]>([]);
  const [localResults, setLocalResults] = useState<SmartResult[]>([]);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [streamingAnswer, setStreamingAnswer] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [aiError, setAiError] = useState(false);

  // Pre-warm on mount
  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`${SUPABASE_URL}/functions/v1/smart-search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ mode: "ping" }),
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const runAiSearch = useCallback(async (query: string) => {
    if (query.trim().length < 3) {
      setAiResults([]);
      setLocalResults([]);
      setAiAnswer(null);
      setStreamingAnswer("");
      setShowDropdown(false);
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setAiLoading(true);
    setAiError(false);
    setAiAnswer(null);
    setStreamingAnswer("");
    setShowDropdown(true);

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/smart-search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          query,
          context: pageContext ?? "",
          mode: "standard",
        }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = res.headers.get("content-type") ?? "";

      if (contentType.includes("application/json")) {
        const data = await res.json();
        setAiResults(data?.results ?? []);
        setAiAnswer(data?.answer ?? null);
        setAiLoading(false);
        return;
      }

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
              accumulatedAnswer += event.token;
              const answerMatch = accumulatedAnswer.match(/"answer"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
              if (answerMatch) {
                const partial = answerMatch[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
                setStreamingAnswer(partial);
                setAiLoading(false);
              }
            }

            if (event.done) {
              setAiResults(event.results ?? []);
              setAiAnswer(event.answer ?? null);
              setStreamingAnswer("");
              setAiLoading(false);
            }

            if (event.error) throw new Error(event.error);
          } catch {
            // Ignore malformed chunks
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      // AI failed — run local fallback
      const fallback = localSearch(query);
      setLocalResults(fallback);
      setAiError(true);
      setAiResults([]);
      setAiAnswer(null);
      setStreamingAnswer("");
      setAiLoading(false);
    }
  }, [pageContext]);

  const handleChange = (val: string) => {
    onChange(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (val.trim().length < 3) {
      setAiResults([]);
      setLocalResults([]);
      setAiAnswer(null);
      setStreamingAnswer("");
      setShowDropdown(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      runAiSearch(val);
    }, 500);
  };

  const handleClear = () => {
    onChange("");
    setAiResults([]);
    setLocalResults([]);
    setAiAnswer(null);
    setStreamingAnswer("");
    setShowDropdown(false);
    inputRef.current?.focus();
  };

  const handleResultClick = (to: string) => {
    setShowDropdown(false);
    onChange("");
    if (to.startsWith("/")) navigate(to);
  };

  const displayAnswer = streamingAnswer || aiAnswer;
  const isStreaming = streamingAnswer.length > 0 && !aiAnswer;
  const displayResults = aiError ? localResults : aiResults;
  const hasDropdownContent = aiLoading || displayAnswer || displayResults.length > 0 || (aiError && localResults.length === 0);

  return (
    <div ref={containerRef} className="py-5 border-b border-stone-200 relative">
      {/* Search input */}
      <div className="relative">
        <div className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center pointer-events-none">
          {aiLoading ? (
            <i className="ri-loader-4-line text-[var(--color-success)]/60 text-sm animate-spin" />
          ) : (
            <i className="ri-search-line text-stone-400 text-sm" />
          )}
        </div>
        <input
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => { if (hasDropdownContent) setShowDropdown(true); }}
          className={`w-full bg-white border border-stone-200 rounded-xl pl-10 pr-24 py-3 text-stone-800 text-sm focus:outline-none ${accentColor} placeholder:text-stone-400 transition-colors`}
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
          <div className="flex items-center gap-1 bg-[var(--color-success)]/8 border border-[var(--color-success)]/20 rounded-full px-2 py-0.5">
            <i className="ri-sparkling-line text-[var(--color-success)] text-[10px]" />
            <span className="text-[9px] font-bold text-[var(--color-success)] uppercase tracking-wider">AI</span>
          </div>
          {value && (
            <button
              onClick={handleClear}
              className="w-4 h-4 flex items-center justify-center text-stone-400 hover:text-stone-600 cursor-pointer transition-colors"
            >
              <i className="ri-close-line text-sm" />
            </button>
          )}
        </div>
      </div>

      {/* Local result count */}
      {value && resultCount !== undefined && !showDropdown && (
        <p className="text-xs text-stone-400 mt-2 pl-1">
          <span className="text-stone-700 font-semibold">{resultCount}</span>{" "}
          {resultLabel}{resultCount !== 1 ? "s" : ""} found on this page
        </p>
      )}

      {/* AI dropdown */}
      {showDropdown && hasDropdownContent && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-stone-200 rounded-2xl overflow-hidden z-50 shadow-lg">

          {/* Loading */}
          {aiLoading && !isStreaming && (
            <div className="px-5 py-4 flex items-center gap-3">
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                <i className="ri-loader-4-line text-[var(--color-success)] text-sm animate-spin" />
              </div>
              <p className="text-xs text-stone-400">Searching with AI...</p>
            </div>
          )}

          {/* Error notice (only when no local results either) */}
          {aiError && localResults.length === 0 && (
            <div className="px-5 py-4 flex items-center gap-3">
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                <i className="ri-wifi-off-line text-stone-400 text-sm" />
              </div>
              <p className="text-xs text-stone-400">AI search unavailable — no local matches found either</p>
            </div>
          )}

          {/* AI answer */}
          {displayAnswer && (
            <div className="px-5 py-4 border-b border-stone-100 bg-[var(--color-success)]/5">
              <div className="flex items-start gap-3">
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i className={`ri-sparkling-line text-[var(--color-success)] text-sm ${isStreaming ? "animate-pulse" : ""}`} />
                </div>
                <div className="flex-1">
                  <p className="text-[10px] font-bold text-[var(--color-success)] uppercase tracking-wider mb-1">Quick Answer</p>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    {displayAnswer}
                    {isStreaming && (
                      <span className="inline-block w-0.5 h-3 bg-[var(--color-success)]/60 ml-0.5 animate-pulse align-middle" />
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Results (AI or local fallback) */}
          {displayResults.length > 0 && (
            <div>
              <div className="px-5 py-2 border-b border-stone-100">
                <p className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
                  {aiError && <><i className="ri-database-2-line text-[10px]" /> Local results</>}
                  {!aiError && <>{displayResults.length} relevant {displayResults.length === 1 ? "result" : "results"}</>}
                </p>
              </div>
              {displayResults.map((result, i) => (
                <button
                  key={i}
                  onClick={() => handleResultClick(result.to)}
                  className="w-full flex items-start gap-3 px-5 py-3.5 hover:bg-stone-50 transition-colors cursor-pointer text-left border-b border-stone-50 last:border-0"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-sm font-semibold text-stone-800 leading-snug">{result.title}</span>
                      <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border flex-shrink-0 ${TAG_COLORS[result.tag] ?? "bg-stone-100 text-stone-500 border-stone-200"}`}>
                        {result.tag}
                      </span>
                    </div>
                    <p className="text-xs text-stone-400 leading-relaxed line-clamp-1">{result.desc}</p>
                    {result.relevance && (
                      <p className="text-[10px] text-[var(--color-success)]/70 mt-0.5 italic">{result.relevance}</p>
                    )}
                  </div>
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="ri-arrow-right-line text-stone-300 text-xs" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* No results */}
          {!aiLoading && !aiError && displayResults.length === 0 && !displayAnswer && (
            <div className="px-5 py-5 text-center">
              <p className="text-xs text-stone-400">No results found — try different keywords</p>
            </div>
          )}

          {/* Footer */}
          {(displayResults.length > 0 || displayAnswer) && (
            <div className="px-5 py-2.5 border-t border-stone-100 bg-stone-50 flex items-center gap-2">
              {aiError ? (
                <>
                  <i className="ri-database-2-line text-stone-400 text-[10px]" />
                  <p className="text-[10px] text-stone-400">Local search · AI unavailable · showing best matches from site index</p>
                </>
              ) : (
                <>
                  <i className="ri-sparkling-line text-[var(--color-success)]/50 text-[10px]" />
                  <p className="text-[10px] text-stone-400">Powered by Off-Grid Advisor AI · searches all learn content</p>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
