/**
 * WattHealthChat — Functional chat panel for platform health advisor
 *
 * Actually connects to ask-my-system edge function.
 * Handles streaming responses, message history, and loading states.
 */

import { useState, useRef, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  isStreaming?: boolean;
}

const ACCENT = "#1a5c3a";

interface Props {
  prefillMessage?: string | null;
  onClose: () => void;
}

export default function WattHealthChat({ prefillMessage, onClose }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Handle prefill message
  useEffect(() => {
    if (prefillMessage && messages.length === 0) {
      const assistantMsg: ChatMessage = {
        id: `prefill_${Date.now()}`,
        role: "assistant",
        content: `I've analyzed the platform and found an issue. Here's what I recommend:\n\n**${prefillMessage}**\n\nWould you like me to implement this? Just say "yes, do it" or ask me to modify the plan.`,
        timestamp: Date.now(),
      };
      setMessages([assistantMsg]);
    }
  }, [prefillMessage]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: "user",
      content: text.trim(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);
    setError(null);

    const assistantId = `assistant_${Date.now()}`;
    setMessages((prev) => [...prev, {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isStreaming: true,
    }]);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const url = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/ask-my-system`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          query: text.trim(),
          mode: "direct",
          systemContext: "You are Watt, the platform health advisor. Help the user understand platform issues and guide them on what to build or fix next.",
          maxTokens: 1200,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("No response body");
      }

      const decoder = new TextDecoder();
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const dataStr = line.slice(6).trim();
          if (!dataStr) continue;
          try {
            const data = safeParseJson(dataStr, null) as Record<string, unknown> | null;
            if (!data) continue;
            if (data.token) {
              fullText += data.token;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: fullText }
                    : m
                )
              );
            }
          } catch { /* ignore malformed JSON */ }
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: fullText || "I received your request. Let me know if you need anything else!", isStreaming: false }
            : m
        )
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setError(errMsg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: `Sorry, something went wrong: ${errMsg}`, isStreaming: false }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  const handleSubmit = useCallback(() => {
    sendMessage(input);
  }, [input, sendMessage]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }, [handleSubmit]);

  return (
    <div
      className="fixed inset-0 z-[400] flex items-end sm:items-center justify-end"
      style={{ background: "color-mix(in srgb, #000 55%, transparent)", backdropFilter: "blur(14px)" }}
      onClick={onClose}
    >
      <div
        className="w-full sm:w-[760px] lg:w-[960px] h-[100dvh] sm:h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden"
        style={{
          background: "linear-gradient(180deg, #18181c 0%, #0e0e11 100%)",
          border: "1px solid rgba(255,255,255,0.07)",
          boxShadow: "0 32px 100px color-mix(in srgb, #000 70%, transparent)",
          animation: "wattSlideIn 0.25s cubic-bezier(0.16,1,0.3,1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          @keyframes wattSlideIn {
            from { opacity: 0; transform: translateY(20px) scale(0.98); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
        `}</style>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 flex-shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-3">
            <div className="relative w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "linear-gradient(135deg, #1a5c3a 0%, #0f4c2a 100%)" }}>
              <i className="ri-robot-line text-sm text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-white/90">Watt</p>
              <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>Platform health advisor</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "rgba(255,255,255,0.3)" }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3 min-h-0">
          {messages.length === 0 && !prefillMessage && (
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(26,92,58,0.2)" }}>
                <i className="ri-robot-line text-xs" style={{ color: ACCENT }} />
              </div>
              <div className="flex-1">
                <div className="rounded-2xl px-4 py-3" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.75)" }}>
                    Hey! I'm Watt, your platform health advisor. I can:
                  </p>
                  <div className="flex flex-col gap-1 mt-2">
                    {[
                      "Analyze user churn and tell you why users are leaving",
                      "Spot competitive gaps and what to build next",
                      "Check table health and data quality issues",
                      "Suggest quick wins ranked by impact vs effort",
                      "Generate exact commands you can give me to fix things",
                    ].map((item, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="flex-shrink-0 mt-1.5 w-1 h-1 rounded-full" style={{ background: ACCENT }} />
                        <span className="text-xs" style={{ color: "rgba(255,255,255,0.6)" }}>{item}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs mt-3" style={{ color: "rgba(255,255,255,0.4)" }}>
                    Try asking: <em>&quot;What's the biggest problem right now?&quot;</em> or <em>&quot;Show me quick wins&quot;</em>
                  </p>
                </div>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-3">
              {msg.role === "assistant" && (
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(26,92,58,0.2)" }}>
                  <i className="ri-robot-line text-xs" style={{ color: ACCENT }} />
                </div>
              )}
              {msg.role === "user" && (
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(255,255,255,0.08)" }}>
                  <i className="ri-user-line text-xs" style={{ color: "rgba(255,255,255,0.5)" }} />
                </div>
              )}
              <div className="flex-1">
                <div
                  className="rounded-2xl px-4 py-3"
                  style={{
                    background: msg.role === "assistant" ? "rgba(255,255,255,0.04)" : "rgba(26,92,58,0.15)",
                    border: msg.role === "assistant" ? "1px solid rgba(255,255,255,0.06)" : "1px solid rgba(26,92,58,0.2)",
                  }}
                >
                  <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: msg.role === "assistant" ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.9)" }}>
                    {msg.content}
                    {msg.isStreaming && (
                      <span className="inline-block w-1.5 h-3 ml-0.5 animate-pulse" style={{ background: ACCENT }} />
                    )}
                  </p>
                </div>
              </div>
            </div>
          ))}

          {error && (
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(220,38,38,0.2)" }}>
                <i className="ri-error-warning-line text-xs" style={{ color: "#dc2626" }} />
              </div>
              <div className="flex-1">
                <div className="rounded-2xl px-4 py-3" style={{ background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.2)" }}>
                  <p className="text-sm" style={{ color: "#fca5a5" }}>{error}</p>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="flex-shrink-0 px-4 py-3" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={prefillMessage ? "Say 'yes, do it' or ask me to modify..." : "Ask Watt about platform health..."}
                className="w-full px-4 py-3 rounded-xl text-sm resize-none focus:outline-none"
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  color: "rgba(255,255,255,0.8)",
                  minHeight: 44,
                  maxHeight: 120,
                  lineHeight: "1.5",
                }}
                rows={1}
                disabled={isLoading}
              />
            </div>
            <button
              onClick={handleSubmit}
              disabled={!input.trim() || isLoading}
              className="w-10 h-10 flex items-center justify-center rounded-xl cursor-pointer transition-all disabled:opacity-40"
              style={{ background: ACCENT, color: "#fff" }}
            >
              {isLoading ? (
                <i className="ri-loader-4-line animate-spin text-sm" />
              ) : (
                <i className="ri-arrow-up-line text-sm" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}