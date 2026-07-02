/**
 * /watt — Watt Open Page
 *
 * Full-page Watt experience (not a modal).
 * Design: Claude-like clean layout — dark sidebar, chat area, header bar.
 * 7 pillars, 6 cycling questions, license-gating with upgrade CTA.
 */

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUserTier } from "@/hooks/useUserTier";
import { TIER_RANK } from "@/hooks/useFeatureAccess";
import { useWattMemory, detectTopicFromText } from "@/hooks/useWattMemory";
import { useWattQuota } from "@/hooks/useWattQuota";
import { useSkillProfile } from "@/hooks/useSkillProfile";
import { usePageContext } from "@/hooks/usePageContext";
import { supabase } from "@/lib/supabase";
import { getActiveSystem } from "@/lib/systemData";
import { getModelById } from "@/lib/manufacturerModels";
import { executeAction } from "@/lib/wattActions";
import { getSavedRegion } from "@/lib/regionData";
import { safeParseJson } from "@/lib/safeStorage";
import { soundManager } from "@/lib/soundManager";
import { hapticManager } from "@/lib/hapticManager";
import WattOpenEmptyState from "@/components/feature/watt/WattOpenEmptyState";
import WattMessage from "@/components/feature/watt/WattMessage";
import WattInput from "@/components/feature/watt/WattInput";
import { useSmartSuggestions } from "@/components/feature/watt/useSmartSuggestions";
import { detectGatedPillar, type PillarQuestion, PILLAR_QUESTIONS } from "@/components/feature/watt/wattPillarData";

function getTierLabel(tier: string | null): string {
  const labels: Record<string, string> = {
    scout: "Scout",
    builder: "Builder",
    traveller: "Traveller",
    vanlifer: "Vanlifer",
    fleet: "Fleet",
    installer: "Installer",
    admin: "Admin",
  };
  return labels[tier ?? "scout"] ?? "Scout";
}

import {
  type Thread,
  type ThreadMessage,
  THREADS_KEY,
  MAX_THREADS,
} from "@/components/feature/watt/types";
import PageSEO from "@/components/base/PageSEO";

/* ── Thread storage helper ─────────────────────────────────────────────── */
function getGuestSessionId(): string {
  try {
    const existing = sessionStorage.getItem("watt_guest_session_id");
    if (existing) return existing;
    const newId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem("watt_guest_session_id", newId);
    return newId;
  } catch {
    return `guest_${Date.now()}`;
  }
}

/* ── Upgrade gate overlay ───────────────────────────────────────────────── */
function UpgradeGate({
  pillar,
  onClose,
  onUpgrade,
}: {
  pillar: PillarQuestion;
  onClose: () => void;
  onUpgrade: () => void;
}) {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center z-50 p-6"
      style={{ background: "rgba(14,14,17,0.92)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <div
        className="max-w-sm w-full rounded-2xl p-6 text-center"
        style={{
          background: "#18181c",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 24px 80px color-mix(in srgb, #0000.5)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4"
          style={{
            background: `${pillar.pillarColor}12`,
            border: `1px solid ${pillar.pillarColor}25`,
          }}
        >
          <i className={`${pillar.pillarIcon} text-2xl`} style={{ color: pillar.pillarColor }} />
        </div>
        <h3 className="text-lg font-bold text-white/90 mb-2">
          {pillar.pillarLabel} — {pillar.requiredTier} tier
        </h3>
        <p className="text-sm leading-relaxed mb-5" style={{ color: "rgba(255,255,255,0.45)" }}>
          &ldquo;{pillar.question}&rdquo;
          <br /><br />
          This topic is covered by Watt at the{" "}
          <strong style={{ color: pillar.pillarColor }}>{pillar.requiredTier}</strong> tier and above.
          Upgrade to unlock it.
        </p>
        <button
          onClick={onUpgrade}
          className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap mb-3"
          style={{ background: "var(--color-build)" }}
        >
          <i className="ri-vip-crown-line" />
          {pillar.ctaLabel}
        </button>
        <button
          onClick={onClose}
          className="text-xs font-semibold cursor-pointer"
          style={{ color: "rgba(255,255,255,0.25)" }}
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}

/* ── Tier gate banner (inline) ──────────────────────────────────────────── */
function TierGateBanner({
  pillar,
  onUpgrade,
  onDismiss,
}: {
  pillar: PillarQuestion;
  onUpgrade: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className="mx-5 mb-4 rounded-xl px-4 py-3.5 flex items-start gap-3"
      style={{
        background: "rgba(200,134,10,0.07)",
        border: "1px solid rgba(200,134,10,0.2)",
      }}
    >
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
        style={{ background: "rgba(200,134,10,0.12)" }}
      >
        <i className="ri-lock-line text-sm" style={{ color: "#c8860a" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold mb-1" style={{ color: "#c8860a" }}>
          {pillar.pillarLabel} is locked on your current plan
        </p>
        <p className="text-[11px] leading-relaxed mb-2.5" style={{ color: "rgba(255,255,255,0.45)" }}>
          This topic requires the <strong style={{ color: "#c8860a" }}>{pillar.requiredTier}</strong> tier.
          Upgrade Watt to unlock {pillar.pillarLabel.toLowerCase()}, {pillar.question.toLowerCase()}, and more.
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={onUpgrade}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap text-white"
            style={{ background: "#c8860a" }}
          >
            <i className="ri-vip-crown-line text-[10px]" />
            {pillar.ctaLabel}
          </button>
          <button
            onClick={onDismiss}
            className="text-[11px] font-semibold cursor-pointer"
            style={{ color: "rgba(255,255,255,0.25)" }}
          >
            Dismiss
          </button>
        </div>
      </div>
      <button onClick={onDismiss} className="flex-shrink-0 w-6 h-6 flex items-center justify-center cursor-pointer" style={{ color: "rgba(255,255,255,0.2)" }}>
        <i className="ri-close-line text-xs" />
      </button>
    </div>
  );
}

/* ── Sidebar thread list ─────────────────────────────────────────────────── */
function ThreadSidebar({
  threads,
  currentThreadId,
  onSwitch,
  onNew,
  onDelete,
}: {
  threads: Thread[];
  currentThreadId: string | null;
  onSwitch: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}) {
  const sorted = [...threads].reverse();

  return (
    <aside
      className="hidden lg:flex flex-col w-64 flex-shrink-0 h-full"
      style={{
        borderRight: "1px solid rgba(255,255,255,0.06)",
        background: "rgba(255,255,255,0.02)",
      }}
    >
      {/* Sidebar header */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 flex items-center justify-center rounded-lg"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-robot-2-line text-[10px] text-white" />
          </div>
          <span className="text-sm font-bold text-white/80">Watt</span>
        </div>
        <button
          onClick={onNew}
          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all"
          style={{ color: "rgba(255,255,255,0.3)" }}
          title="New conversation"
        >
          <i className="ri-add-line text-sm" />
        </button>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto py-2 px-2">
        {sorted.length === 0 && (
          <p className="text-[11px] text-center py-6" style={{ color: "rgba(255,255,255,0.2)" }}>
            No conversations yet
          </p>
        )}
        {sorted.map((t) => {
          const isActive = t.id === currentThreadId;
          return (
            <div key={t.id} className="group relative">
              <button
                onClick={() => onSwitch(t.id)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-all mb-0.5"
                style={{
                  background: isActive ? "rgba(26,92,58,0.12)" : "transparent",
                  border: isActive
                    ? "1px solid rgba(26,92,58,0.2)"
                    : "1px solid transparent",
                }}
              >
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                  style={{ background: "rgba(255,255,255,0.04)" }}
                >
                  <i className="ri-chat-1-line text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className="text-[12px] font-medium truncate"
                    style={{ color: isActive ? "var(--color-build)" : "rgba(255,255,255,0.6)" }}
                  >
                    {t.title}
                  </p>
                  <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                    {t.messages.length} msg{t.messages.length !== 1 ? "s" : ""}
                  </p>
                </div>
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(t.id); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ color: "rgba(255,255,255,0.3)" }}
                title="Delete"
              >
                <i className="ri-delete-bin-line text-[10px]" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom — pillars quick nav */}
      <div
        className="px-3 py-3"
        style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}
      >
        <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.2)" }}>
          7 Pillars
        </p>
        <div className="flex flex-wrap gap-1">
          {PILLAR_QUESTIONS.map((p) => (
            <div
              key={p.pillarId}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold"
              style={{
                background: `${p.pillarColor}10`,
                color: p.pillarColor,
              }}
            >
              <i className={`${p.pillarIcon} text-[8px]`} />
              {p.pillarLabel}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

/* ── Build rig context ────────────────────────────────────────────────────── */
function buildRigContext(system: ReturnType<typeof getActiveSystem>): string {
  if (!system) return "No rig saved.";
  const ec = system.existingComponents;
  const lines = [
    `Name: ${system.name}`,
    `Type: ${system.type}`,
    `Voltage: ${system.voltage}V`,
    `Vehicle: ${system.vehicleMake || ""} ${system.vehicleModel || ""} ${system.vehicleYear || ""}`.trim(),
    ec.battery ? `Battery: ${ec.battery.qty}x ${ec.battery.ah}Ah ${ec.battery.chemistry.toUpperCase()}` : "Battery: not configured",
    ec.panels ? `Solar: ${ec.panels.qty}x ${ec.panels.watts}W` : "Solar: not configured",
    ec.mppt ? `MPPT: ${ec.mppt.brand || ""} ${ec.mppt.maxChargeA}A` : "MPPT: not configured",
    ec.inverter ? `Inverter: ${ec.inverter.watts}W ${ec.inverter.type}` : "Inverter: not configured",
    ec.dcdc ? `DC-DC: ${ec.dcdc.brand || ""} ${ec.dcdc.outputA}A` : "DC-DC: not configured",
  ];
  return lines.join("\n");
}

/* ══════════════════════════════════════════════════════════════════════════
   MAIN PAGE
   ══════════════════════════════════════════════════════════════════════════ */
export default function WattOpenPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { tier: userTier } = useUserTier();
  const memory = useWattMemory();
  const wattQuota = useWattQuota();
  const { profile: skillProfile } = useSkillProfile();
  const pageCtx = usePageContext();
  const activeSystem = getActiveSystem();
  const userRank = TIER_RANK[userTier ?? "scout"] ?? 0;
  const smartSuggestions = useSmartSuggestions();

  const [threads, setThreads] = useState<Thread[]>([]);
  const [currentThreadId, setCurrentThreadId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradePillar, setUpgradePillar] = useState<PillarQuestion | null>(null);
  const [tierBannerPillar, setTierBannerPillar] = useState<PillarQuestion | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const guestSessionId = useRef(getGuestSessionId());
  const storageKey = THREADS_KEY(user?.id ?? "anon");
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hardTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTokenTimeRef = useRef(0);

  const currentThread = threads.find((t) => t.id === currentThreadId) ?? null;
  const messages = currentThread?.messages ?? [];
  const hasMessages = messages.length > 0;

  /* ── Load threads ────────────────────────────────────────────── */
  // Best practice (Claude / ChatGPT / Perplexity pattern):
  // Every page open starts a clean, empty conversation.
  // Past threads live in the sidebar for easy recall but the
  // active view is always fresh — no stale context carried over.
  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    const parsed = safeParseJson(saved, null) as Thread[] | null;
    if (parsed && parsed.length > 0) {
      // Restore thread history to the sidebar
      setThreads(parsed);
    }
    // Always open with a brand-new empty thread
    createNewThread();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  /* ── Auto scroll ─────────────────────────────────────────────── */
  const lastMessageCountRef = useRef(0);
  useEffect(() => {
    if (messages.length > lastMessageCountRef.current) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    lastMessageCountRef.current = messages.length;
  }, [messages.length]);

  const persistThreads = useCallback(
    (updated: Thread[]) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated.slice(-MAX_THREADS)));
      } catch { /* ignore */ }
    },
    [storageKey]
  );

  const createNewThread = useCallback(() => {
    const newThread: Thread = {
      id: `watt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: "New conversation",
      folder: "general",
      isPinned: false,
      isShared: false,
      tags: [],
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setThreads((prev) => {
      const updated = [...prev, newThread];
      persistThreads(updated);
      return updated;
    });
    setCurrentThreadId(newThread.id);
  }, [persistThreads]);

  const handleDeleteThread = useCallback(
    (id: string) => {
      setThreads((prev) => {
        const updated = prev.filter((t) => t.id !== id);
        persistThreads(updated);
        if (currentThreadId === id) {
          if (updated.length > 0) setCurrentThreadId(updated[updated.length - 1].id);
          else createNewThread();
        }
        return updated;
      });
    },
    [persistThreads, currentThreadId, createNewThread]
  );

  /* ── Send handler ────────────────────────────────────────────── */
  const handleSend = useCallback(
    async (text: string, imageUrl?: string) => {
      if (!text.trim() && !imageUrl) return;
      if (!currentThreadId) return;

      // Check if the free-text question is gated by tier
      const gated = detectGatedPillar(text, userTier ?? "scout");
      if (gated) {
        setTierBannerPillar(gated);
        return;
      }

      if (!wattQuota.isUnlimited && wattQuota.isExhausted) {
        setError("You've used all your Watt questions. Upgrade for unlimited access.");
        return;
      }

      const q = text.trim();
      if (!wattQuota.isUnlimited) {
        await wattQuota.incrementUsage();
      }

      const userMsg: ThreadMessage = { role: "user", content: q, ts: Date.now(), imageUrl };
      const assistantMsg: ThreadMessage = { role: "assistant", content: "", ts: Date.now() + 1, streaming: true };

      const updatedThread: Thread = {
        ...currentThread!,
        messages: [...(currentThread?.messages ?? []), userMsg, assistantMsg],
        updatedAt: Date.now(),
      };
      const updatedThreads = threads.map((t) => (t.id === currentThreadId ? updatedThread : t));
      setThreads(updatedThreads);
      persistThreads(updatedThreads);
      setLoading(true);
      setError(null);
      setStreamingText("");
      setIsStreaming(true);
      setTierBannerPillar(null);

      soundManager.play?.("click");
      hapticManager.trigger("send");

      const rigContext = buildRigContext(activeSystem);
      const fullContext = [
        rigContext,
        pageCtx ? `Current page: ${pageCtx.page}` : "",
        memory.recentTopics.length > 0
          ? `User topics: ${memory.recentTopics.slice(0, 3).join(", ")}`
          : "",
      ].filter(Boolean).join("\n");

      const messageHistory = updatedThread.messages
        .filter((m) => m.role === "user" || (m.role === "assistant" && m.content && !m.streaming))
        .map((m) => ({ role: m.role, content: m.content }));

      const abortController = new AbortController();
      abortRef.current = abortController;

      let fullText = "";
      let streamAlive = true;
      const STALL_MS = 12000;
      const HARD_MS = 45000;

      const clearStall = () => { if (stallTimerRef.current) { clearTimeout(stallTimerRef.current); stallTimerRef.current = null; } };
      const clearHard = () => { if (hardTimeoutRef.current) { clearTimeout(hardTimeoutRef.current); hardTimeoutRef.current = null; } };
      const resetStall = () => {
        clearStall();
        lastTokenTimeRef.current = Date.now();
        stallTimerRef.current = setTimeout(() => {
          if (!streamAlive) return;
          streamAlive = false;
          abortController.abort();
        }, STALL_MS);
      };

      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        const url = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/ask-my-system`;
        const anonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

        hardTimeoutRef.current = setTimeout(() => {
          if (!streamAlive) return;
          streamAlive = false;
          abortController.abort();
        }, HARD_MS);

        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(anonKey ? { apikey: anonKey } : {}),
          },
          body: JSON.stringify({
            query: q,
            mode: "direct",
            systemContext: fullContext,
            systemSnapshot: activeSystem,
            messages: messageHistory,
            maxTokens: 1400,
            contextBudget: Math.min(3000, Math.max(800, fullContext.length + messageHistory.reduce((s, m) => s + m.content.length, 0))),
            threadId: currentThreadId,
            generateTitle: messages.length === 0,
            country: getSavedRegion().countryCode,
            skillProfile: skillProfile ? {
              skillLevel: skillProfile.skillLevel,
              lifeStage: skillProfile.lifeStage,
            } : null,
            guestSessionId: user ? undefined : guestSessionId.current,
            manufacturerRig: (() => {
              if (!activeSystem?.manufacturerModelId) return null;
              const model = getModelById(activeSystem.manufacturerModelId);
              return model ? { brand: model.brand, model: model.model, yearFrom: model.yearFrom } : null;
            })(),
          }),
          signal: abortController.signal,
        });

        if (response.status === 429) {
          clearHard(); clearStall();
          throw new Error("Daily limit reached — upgrade for unlimited access");
        }
        if (!response.ok) {
          const errText = await response.text().catch(() => "");
          throw new Error(`HTTP ${response.status}: ${errText.slice(0, 100)}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

        resetStall();
        const decoder = new TextDecoder();
        let aiTitle: string | null = null;
        let finalFollowups: string[] = [];

        while (true) {
          let done: boolean;
          let value: Uint8Array | undefined;
          try {
            const r = await reader.read();
            done = r.done;
            value = r.value;
          } catch {
            break;
          }
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            const dataStr = line.slice(6).trim();
            if (!dataStr) continue;
            try {
              const data = safeParseJson(dataStr, null) as Record<string, unknown> | null;
              if (!data) continue;
              if (data.error) throw new Error(data.error as string);
              if (data.token) {
                fullText += data.token;
                resetStall();
                const display = fullText.includes("---ACTIONS---")
                  ? fullText.slice(0, fullText.indexOf("---ACTIONS---")).trim()
                  : fullText.includes("---FOLLOWUPS---")
                    ? fullText.slice(0, fullText.indexOf("---FOLLOWUPS---")).trim()
                    : fullText;
                setStreamingText(display);
              }
              if (data.done) {
                streamAlive = false;
                clearStall();
                clearHard();
                if (data.title) aiTitle = data.title as string;
                if (data.followups) finalFollowups = data.followups as string[];
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message.length < 200) throw parseErr;
            }
          }
        }

        let answerOnly = fullText;
        if (answerOnly.includes("---ACTIONS---")) answerOnly = answerOnly.slice(0, answerOnly.indexOf("---ACTIONS---")).trim();
        else if (answerOnly.includes("---FOLLOWUPS---")) answerOnly = answerOnly.slice(0, answerOnly.indexOf("---FOLLOWUPS---")).trim();

        streamAlive = false;
        clearStall();
        clearHard();

        const finalAssistant: ThreadMessage = {
          ...assistantMsg,
          content: answerOnly,
          streaming: false,
          followups: finalFollowups,
        };

        const finalThread: Thread = {
          ...updatedThread,
          messages: updatedThread.messages.map((m) => m.streaming ? finalAssistant : m),
          title: aiTitle || (messages.length === 0 ? q.slice(0, 40) : currentThread?.title ?? "New conversation"),
          updatedAt: Date.now(),
        };
        const finalThreads = updatedThreads.map((t) => (t.id === currentThreadId ? finalThread : t));
        setThreads(finalThreads);
        persistThreads(finalThreads);
        setStreamingText("");
        setIsStreaming(false);
        setLoading(false);

        memory.recordInteraction(q, answerOnly, "/watt");
        const topic = detectTopicFromText(q);
        void topic; // tracked internally

        soundManager.play?.("wattMessage");

        // Save to Supabase if logged in
        if (user) {
          try {
            await supabase.from("watt_messages").insert([
              { role: "user", content: q },
              { role: "assistant", content: answerOnly },
            ]);
          } catch { /* ignore */ }
        }
      } catch (err) {
        streamAlive = false;
        clearStall();
        clearHard();
        const errMsg = err instanceof Error ? err.message : String(err);
        const isAbort = errMsg.toLowerCase().includes("abort") || errMsg.includes("signal");
        if (isAbort && fullText.length > 0) {
          const partial: ThreadMessage = { ...assistantMsg, content: fullText.trim() || "(stopped)", streaming: false };
          const partialThread: Thread = { ...updatedThread, messages: updatedThread.messages.map((m) => m.streaming ? partial : m), updatedAt: Date.now() };
          setThreads(updatedThreads.map((t) => (t.id === currentThreadId ? partialThread : t)));
          persistThreads(updatedThreads.map((t) => (t.id === currentThreadId ? partialThread : t)));
          setStreamingText("");
          setIsStreaming(false);
          setLoading(false);
          return;
        }
        const errThread: Thread = {
          ...updatedThread,
          messages: updatedThread.messages.map((m) =>
            m.streaming ? { ...m, content: `Watt hit a problem: ${errMsg.slice(0, 120)}`, confidence: "low" as const, streaming: false } : m
          ),
          updatedAt: Date.now(),
        };
        setThreads(updatedThreads.map((t) => (t.id === currentThreadId ? errThread : t)));
        persistThreads(updatedThreads.map((t) => (t.id === currentThreadId ? errThread : t)));
        setError(errMsg.slice(0, 140));
        setStreamingText("");
        setIsStreaming(false);
        setLoading(false);
        soundManager.play?.("error");
      } finally {
        abortRef.current = null;
        streamAlive = false;
        clearStall();
        clearHard();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentThreadId, currentThread, threads, activeSystem, memory, messages.length, persistThreads, wattQuota, skillProfile, userTier, userRank, user]
  );

  const handleStop = () => {
    if (abortRef.current) { abortRef.current.abort(); abortRef.current = null; }
    setIsStreaming(false);
    setStreamingText("");
    setLoading(false);
  };

  const handleRate = useCallback(
    (msgIndex: number, rating: "up" | "down") => {
      if (!currentThread) return;
      const updated = currentThread.messages.map((m, i) => i === msgIndex ? { ...m, rating: m.rating === rating ? null : rating } : m);
      const upd = { ...currentThread, messages: updated };
      const all = threads.map((t) => t.id === currentThreadId ? upd : t);
      setThreads(all);
      persistThreads(all);
    },
    [currentThread, currentThreadId, threads, persistThreads]
  );

  const handleAction = useCallback(
    async (actionId: string, params?: Record<string, unknown>) => {
      await executeAction(actionId, params ?? {}, navigate, user?.id ?? null);
    },
    [navigate, user?.id]
  );

  return (
    <>
      <PageSEO
        title="Watt — AI Off-Grid Advisor"
        description="Ask Watt anything about your off-grid solar, battery, wiring, or travel. 7 pillars, license-aware, grounded in your rig data."
        keywords="off-grid AI, solar advisor, Watt AI, vanlife assistant, battery sizing AI"
        noIndex={false}
      />

      <div
        className="flex h-screen overflow-hidden"
        style={{ background: "linear-gradient(180deg, #18181c 0%, #0e0e11 100%)" }}
      >
        {/* Sidebar */}
        <ThreadSidebar
          threads={threads}
          currentThreadId={currentThreadId}
          onSwitch={setCurrentThreadId}
          onNew={createNewThread}
          onDelete={handleDeleteThread}
        />

        {/* Main area */}
        <div className="flex-1 flex flex-col min-w-0 relative">

          {/* Top bar */}
          <header
            className="flex items-center justify-between px-5 py-3 flex-shrink-0"
            style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
          >
            <div className="flex items-center gap-3">
              <Link
                to="/"
                className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
                style={{ color: "rgba(255,255,255,0.3)" }}
              >
                <i className="ri-arrow-left-line text-sm" />
              </Link>
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 flex items-center justify-center rounded-xl"
                  style={{ background: "var(--color-build)" }}
                >
                  <i className="ri-robot-2-line text-[11px] text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white/85">Watt</p>
                  <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                    {isStreaming ? "Thinking..." : loading ? "Connecting..." : "Off-Grid AI Advisor"}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Rig name */}
              {activeSystem?.name && (
                <div
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.07)",
                    color: "rgba(255,255,255,0.45)",
                  }}
                >
                  <i className="ri-caravan-line text-[10px]" style={{ color: "var(--color-build)" }} />
                  {activeSystem.name}
                </div>
              )}
              <button
                onClick={createNewThread}
                className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer"
                style={{ color: "rgba(255,255,255,0.3)" }}
                title="New conversation"
              >
                <i className="ri-add-line text-sm" />
              </button>
            </div>
          </header>

          {/* Tier gate banner */}
          {tierBannerPillar && (
            <TierGateBanner
              pillar={tierBannerPillar}
              onUpgrade={() => navigate("/pricing")}
              onDismiss={() => setTierBannerPillar(null)}
            />
          )}

          {/* Chat area */}
          <main className="flex-1 overflow-y-auto relative min-h-0">
            {!hasMessages && (
              <div className="flex flex-col items-center justify-center h-full px-5 py-8">
                <WattOpenEmptyState
                  onSelectSuggestion={handleSend}
                />
                <div className="w-full max-w-2xl mx-auto mt-6">
                  <WattInput
                    onSend={handleSend}
                    onStop={handleStop}
                    isStreaming={isStreaming}
                    loading={loading}
                    pageContext={null}
                    isOffline={false}
                    disabled={!wattQuota.isUnlimited && wattQuota.isExhausted}
                    isDarkBackground={true}
                    isConversationEmpty={!hasMessages}
                    typewriterSuggestions={smartSuggestions}
                    centeredMode={true}
                  />
                </div>
                {/* Tier badge + quick suggestions below input — Claude-style */}
                <div className="mt-5 flex flex-col items-center gap-3">
                  <div
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold"
                    style={{
                      background: "rgba(26,92,58,0.12)",
                      border: "1px solid rgba(26,92,58,0.25)",
                      color: "var(--color-build)",
                    }}
                  >
                    <i className="ri-vip-crown-line text-[9px]" />
                    {getTierLabel(userTier)} plan
                  </div>
                  {smartSuggestions.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg">
                      {smartSuggestions.slice(0, 4).map((s, i) => (
                        <button
                          key={i}
                          onClick={() => handleSend(s)}
                          className="px-3 py-1.5 rounded-full text-[11px] font-medium cursor-pointer transition-all whitespace-nowrap"
                          style={{
                            background: "rgba(255,255,255,0.04)",
                            border: "1px solid rgba(255,255,255,0.08)",
                            color: "rgba(255,255,255,0.4)",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                            e.currentTarget.style.color = "rgba(255,255,255,0.6)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                            e.currentTarget.style.color = "rgba(255,255,255,0.4)";
                          }}
                        >
                          {s.length > 40 ? `${s.slice(0, 40)}...` : s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            {hasMessages && (
              <div className="px-5 py-5 flex flex-col gap-4">

            {messages.map((msg, idx) => (
              <WattMessage
                key={msg.ts}
                message={msg}
                index={idx}
                isLast={idx === messages.length - 1}
                streamingText={msg.streaming ? streamingText : undefined}
                onRate={(r) => handleRate(idx, r)}
                onSelectFollowup={handleSend}
                onAction={handleAction}
                lastUserMessage={
                  msg.role === "assistant"
                    ? messages.slice(0, idx).filter((m) => m.role === "user").at(-1)?.content
                    : undefined
                }
              />
            ))}

            {loading && !isStreaming && hasMessages && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)" }}>
                <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: "rgba(26,92,58,0.12)" }}>
                  <i className="ri-robot-line text-[10px]" style={{ color: "var(--color-build)" }} />
                </div>
                <div className="flex items-center gap-1">
                  {[0, 150, 300].map((d) => (
                    <span key={d} className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--color-build)", animationDelay: `${d}ms` }} />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl px-5 py-4 mb-2" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}>
                <p className="text-xs font-bold mb-1" style={{ color: "#ef4444" }}>Watt couldn&apos;t respond</p>
                <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.4)" }}>{error}</p>
                <button
                  onClick={() => setError(null)}
                  className="mt-2 text-[11px] font-semibold cursor-pointer"
                  style={{ color: "rgba(255,255,255,0.25)" }}
                >
                  Dismiss
                </button>
              </div>
            )}

            <div ref={chatEndRef} />

            {/* Upgrade gate overlay */}
            {upgradePillar && (
              <UpgradeGate
                pillar={upgradePillar}
                onClose={() => setUpgradePillar(null)}
                onUpgrade={() => navigate("/pricing")}
              />
            )}
            </div>
            )}
          </main>

          {/* Input — only in messages mode; empty state renders its own centered input */}
          {hasMessages && (
            <WattInput
              onSend={handleSend}
              onStop={handleStop}
              isStreaming={isStreaming}
              loading={loading}
              pageContext={null}
              isOffline={false}
              disabled={!wattQuota.isUnlimited && wattQuota.isExhausted}
              isDarkBackground={true}
              isConversationEmpty={false}
              typewriterSuggestions={smartSuggestions}
            />
          )}
        </div>
      </div>
    </>
  );
}