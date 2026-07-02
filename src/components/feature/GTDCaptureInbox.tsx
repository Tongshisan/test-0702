import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  loadInbox as loadInboxCloud,
  saveInbox as saveInboxCloud,
  type GTDItem,
  type CaptureType,
  type ProcessDest,
} from "@/lib/gtdItems";
import FadeIn from "@/components/base/FadeIn";
import GTDOnboarding from "@/components/feature/GTDOnboarding";
import { safeParseJson } from "@/lib/safeStorage";

// ── Re-export types for backward compat ───────────────────────────────────────
export type { CaptureType, ProcessDest };

export interface CaptureItem {
  id: string;
  text: string;
  type: CaptureType;
  created_at: string;
  processed: boolean;
  dest?: ProcessDest;
  deferUntil?: string;
  context?: string;
  projectId?: string;
}

export const TYPE_META: Record<CaptureType, { icon: string; color: string; label: string }> = {
  task:     { icon: "ri-checkbox-circle-line", color: "var(--color-success)",  label: "Task" },
  idea:     { icon: "ri-lightbulb-line",       color: "var(--color-warning)",  label: "Idea" },
  question: { icon: "ri-question-line",         color: "#0891b2",  label: "Question" },
  part:     { icon: "ri-shopping-cart-line",    color: "#8b5cf6",  label: "Part to buy" },
  note:     { icon: "ri-sticky-note-line",      color: "#e8a020",  label: "Note" },
  decision: { icon: "ri-scales-3-line",         color: "var(--color-danger)",  label: "Decision" },
};

export const DEST_META: Record<ProcessDest, { icon: string; label: string; color: string }> = {
  project:     { icon: "ri-kanban-view-2",        label: "Add to Project",       color: "var(--color-success)" },
  journal:     { icon: "ri-book-open-line",        label: "Save to Journal",      color: "#8b5cf6" },
  watt:        { icon: "ri-robot-line",            label: "Ask Watt",             color: "#1a5c3a" },
  shopping:    { icon: "ri-shopping-cart-line",    label: "Shopping List",        color: "var(--color-warning)" },
  community:   { icon: "ri-group-line",            label: "Post to Community",    color: "#0891b2" },
  maintenance: { icon: "ri-tools-line",            label: "Log to Maintenance",   color: "#6366f1" },
  waiting:     { icon: "ri-time-line",             label: "Waiting For",          color: "#e8a020" },
  someday:     { icon: "ri-archive-line",          label: "Someday/Maybe",          color: "#a0a89e" },
  dismiss:     { icon: "ri-delete-bin-line",       label: "Discard",              color: "#c0c8be" },
};

export const STORAGE_KEY = "offgrid_gtd_inbox";
const ONBOARDING_KEY = "offgrid_gtd_onboarded";

// ── GTDItem ↔ CaptureItem helpers ─────────────────────────────────────────────
function gtdToCapture(item: GTDItem): CaptureItem {
  return {
    id: item.id,
    text: item.text,
    type: item.capture_type || "task",
    created_at: item.created_at,
    processed: item.processed,
    dest: item.dest,
    deferUntil: item.defer_until,
    context: item.context,
    projectId: item.project_id,
  };
}

function captureToGTD(item: CaptureItem): GTDItem {
  return {
    id: item.id,
    item_type: "inbox",
    text: item.text,
    capture_type: item.type,
    processed: item.processed,
    dest: item.dest,
    defer_until: item.deferUntil,
    context: item.context,
    project_id: item.projectId,
    created_at: item.created_at,
  };
}

// ── Smart auto-classify ───────────────────────────────────────────────────────
function autoClassify(text: string): { type: CaptureType; dest?: ProcessDest } {
  const t = text.toLowerCase();
  if (/\b(buy|order|purchase|get|need a|need to get)\b/.test(t)) return { type: "part", dest: "shopping" };
  if (/\b(why|how|what|when|where|which|is it|does it|can i|should i)\b/.test(t) && t.includes("?")) return { type: "question", dest: "watt" };
  if (/\b(idea|what if|maybe|could|consider|think about)\b/.test(t)) return { type: "idea" };
  if (/\b(decide|decision|choose|vs|versus|or)\b/.test(t)) return { type: "decision" };
  if (/\b(waiting|waiting for|ordered|asked|requested|pending)\b/.test(t)) return { type: "task", dest: "waiting" };
  if (/\b(someday|one day|eventually|future|later|when i)\b/.test(t)) return { type: "idea", dest: "someday" };
  return { type: "task" };
}

// ── Inbox aging ───────────────────────────────────────────────────────────────
function getAgeDays(created_at: string): number {
  return Math.floor((Date.now() - new Date(created_at).getTime()) / 86400000);
}

function AgeIndicator({ created_at }: { created_at: string }) {
  const days = getAgeDays(created_at);
  if (days < 3) return null;
  const color = days >= 7 ? "var(--color-danger)" : "#e8a020";
  return (
    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${color}12`, color }}>
      {days}d old
    </span>
  );
}

// Backward-compat localStorage helpers (used by non-component consumers)
export function loadInbox(): CaptureItem[] {
  return safeParseJson(localStorage.getItem(STORAGE_KEY), [] as CaptureItem[]);
}

export function saveInbox(items: CaptureItem[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* ignore */ }
}

// ── Floating Capture Button ───────────────────────────────────────────────────
export function GTDCaptureButton({ onClick, unprocessedCount }: { onClick: () => void; unprocessedCount: number }) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="fixed bottom-24 right-5 z-[90] flex items-center gap-2 cursor-pointer transition-all duration-200 whitespace-nowrap"
      style={{
        background: "var(--color-learn, #1a5c3a)",
        color: "#fff",
        borderRadius: hovered ? "20px" : "50%",
        width: hovered ? "auto" : "44px",
        height: "44px",
        padding: hovered ? "0 16px 0 12px" : "0",
        justifyContent: "center",
        boxShadow: "0 4px 20px rgba(26,92,58,0.35)",
      }}
      aria-label="Capture to inbox"
      title="Capture (C)"
    >
      <i className="ri-inbox-line text-base flex-shrink-0" />
      {hovered && <span className="text-xs font-bold">Capture</span>}
      {unprocessedCount > 0 && (
        <span
          className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-black text-white"
          style={{ background: "var(--color-danger)", border: "2px solid #fff" }}
        >
          {unprocessedCount > 9 ? "9+" : unprocessedCount}
        </span>
      )}
    </button>
  );
}

// ── Main Inbox Modal ──────────────────────────────────────────────────────────
interface GTDCaptureInboxProps {
  open: boolean;
  onClose: () => void;
  prefillText?: string;
}

type InboxView = "capture" | "inbox" | "waiting" | "someday";

export default function GTDCaptureInbox({ open, onClose, prefillText }: GTDCaptureInboxProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [view, setView] = useState<InboxView>("capture");
  const [text, setText] = useState("");
  const [type, setType] = useState<CaptureType>("task");
  const [inbox, setInbox] = useState<CaptureItem[]>([]);
  const [processingItem, setProcessingItem] = useState<CaptureItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [deferDate, setDeferDate] = useState("");
  const [showDeferInput, setShowDeferInput] = useState(false);
  const [suggestion, setSuggestion] = useState<{ type: CaptureType; dest?: ProcessDest } | null>(null);
  const [batchMode, setBatchMode] = useState(false);
  const [batchSelected, setBatchSelected] = useState<Set<string>>(new Set());
  const [isListening, setIsListening] = useState(false);
  const [loadingInbox, setLoadingInbox] = useState(false);

  // Load inbox on open (async, cloud first)
  useEffect(() => {
    if (open) {
      setLoadingInbox(true);
      loadInboxCloud(user?.id ?? null)
        .then((items) => setInbox(items.map(gtdToCapture)))
        .catch(() => setInbox(loadInbox())) // ultimate fallback
        .finally(() => setLoadingInbox(false));
      setTimeout(() => inputRef.current?.focus(), 100);
      // Show onboarding for first-timers
      const onboarded = localStorage.getItem(ONBOARDING_KEY);
      if (!onboarded) setShowOnboarding(true);
    }
  }, [open, user?.id]);

  // Prefill from URL or prop
  useEffect(() => {
    if (open && prefillText) {
      setText(prefillText);
      const classified = autoClassify(prefillText);
      setType(classified.type);
      setSuggestion(classified);
    }
  }, [open, prefillText]);

  // Auto-classify as user types
  useEffect(() => {
    if (text.length > 8) {
      const classified = autoClassify(text);
      setSuggestion(classified);
    } else {
      setSuggestion(null);
    }
  }, [text]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && view === "capture") handleCapture();
    };
    if (open) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose, view, text]);

  const unprocessed = inbox.filter((i) => !i.processed && !i.deferUntil);
  const waitingFor = inbox.filter((i) => i.dest === "waiting" && !i.processed);
  const somedayMaybe = inbox.filter((i) => i.dest === "someday" && !i.processed);

  // Deferred items that are now due
  const dueDeferred = inbox.filter((i) => {
    if (!i.deferUntil || i.processed) return false;
    return new Date(i.deferUntil) <= new Date();
  });

  const persistInbox = useCallback(async (items: CaptureItem[]) => {
    setInbox(items);
    const gtdItems = items.map(captureToGTD);
    await saveInboxCloud(user?.id ?? null, gtdItems);
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
  }, [user?.id]);

  const handleCapture = useCallback(() => {
    if (!text.trim()) return;
    const item: CaptureItem = {
      id: `cap_${Date.now()}`,
      text: text.trim(),
      type,
      created_at: new Date().toISOString(),
      processed: false,
    };
    const updated = [item, ...inbox];
    persistInbox(updated);
    setText("");
    setSuggestion(null);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1500);
  }, [text, type, inbox, persistInbox]);

  // Voice capture
  const handleVoiceCapture = useCallback(() => {
    const SpeechRecognition = (window as { SpeechRecognition?: typeof window.SpeechRecognition; webkitSpeechRecognition?: typeof window.SpeechRecognition }).SpeechRecognition
      || (window as { SpeechRecognition?: typeof window.SpeechRecognition; webkitSpeechRecognition?: typeof window.SpeechRecognition }).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setIsListening(true);
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0][0].transcript;
      setText(transcript);
      const classified = autoClassify(transcript);
      setType(classified.type);
      setSuggestion(classified);
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  }, []);

  const handleProcess = useCallback(async (item: CaptureItem, dest: ProcessDest, deferUntilDate?: string) => {
    setSaving(true);
    try {
      if (dest === "journal" && user) {
        const { error } = await supabase.from("build_journal_entries").insert({
          user_id: user.id,
          title: item.text.slice(0, 60),
          body: item.text,
          entry_type: item.type,
          created_at: new Date().toISOString(),
        });
        if (error) console.warn("[GTD] journal insert failed:", error.message);
      } else if (dest === "community") {
        onClose();
        navigate(`/tasks?capture=${encodeURIComponent(item.text)}`);
      } else if (dest === "watt") {
        onClose();
        // Open Watt directly with the question pre-filled
        window.dispatchEvent(new CustomEvent("offgrid:open-watt", { detail: { question: item.text } }));
      } else if (dest === "project") {
        onClose();
        navigate(`/tasks`);
      } else if (dest === "shopping") {
        // Store in shopping list localStorage
        try {
          const raw = localStorage.getItem("offgrid_shopping_list") ?? "[]";
          const list = safeParseJson(raw, [] as { id: string; text: string; added: string }[]);
          list.push({ id: `shop_${Date.now()}`, text: item.text, added: new Date().toISOString() });
          localStorage.setItem("offgrid_shopping_list", JSON.stringify(list));
          window.dispatchEvent(new StorageEvent("storage", { key: "offgrid_shopping_list" }));
        } catch { /* ignore */ }
      } else if (dest === "maintenance") {
        // Log to rig maintenance expense log
        try {
          const maintenanceKeys = Object.keys(localStorage).filter((k) => k.startsWith("offgrid_maintenance_v2_"));
          const key = maintenanceKeys[0];
          if (key) {
            const raw = localStorage.getItem(key);
            const data = safeParseJson(raw, {} as Record<string, unknown>);
            const expenses = (data.expenses as unknown[]) ?? [];
            const newExpense = {
              id: `exp-gtd-${Date.now()}`,
              created_at: new Date().toISOString(),
              date: new Date().toISOString().split("T")[0],
              merchant: item.text.slice(0, 60),
              category: "maintenance",
              amount: 0,
              currency: "AUD",
              notes: `Captured from GTD inbox: ${item.text}`,
            };
            expenses.unshift(newExpense);
            localStorage.setItem(key, JSON.stringify({ ...data, expenses }));
            window.dispatchEvent(new StorageEvent("storage", { key }));
          }
        } catch { /* ignore */ }
      }

      // Handle defer
      if (deferUntilDate) {
        const updated = inbox.map((i) =>
          i.id === item.id ? { ...i, deferUntil: deferUntilDate, dest } : i
        );
        await persistInbox(updated);
      } else if (dest === "waiting" || dest === "someday") {
        // Move to special list — mark with dest but not fully processed
        const updated = inbox.map((i) =>
          i.id === item.id ? { ...i, dest, processed: false } : i
        );
        await persistInbox(updated);
      } else {
        const updated = inbox.map((i) =>
          i.id === item.id ? { ...i, processed: true, dest } : i
        );
        await persistInbox(updated);
      }

      setProcessingItem(null);
    } catch { /* ignore */ } finally {
      setSaving(false);
    }
  }, [inbox, user, navigate, onClose, persistInbox]);

  const handleBatchProcess = useCallback(async (dest: ProcessDest) => {
    const updated = inbox.map((i) =>
      batchSelected.has(i.id) ? { ...i, processed: true, dest } : i
    );
    await persistInbox(updated);
    setBatchSelected(new Set());
    setBatchMode(false);
  }, [inbox, batchSelected, persistInbox]);

  const handleDelete = useCallback(async (id: string) => {
    const updated = inbox.filter((i) => i.id !== id);
    await persistInbox(updated);
    if (processingItem?.id === id) setProcessingItem(null);
  }, [inbox, processingItem, persistInbox]);

  const handleClearProcessed = useCallback(async () => {
    const updated = inbox.filter((i) => !i.processed);
    await persistInbox(updated);
  }, [inbox, persistInbox]);

  if (!open) return null;

  if (showOnboarding) {
    return (
      <GTDOnboarding
        onComplete={() => {
          localStorage.setItem(ONBOARDING_KEY, "1");
          setShowOnboarding(false);
        }}
        onSkip={() => {
          localStorage.setItem(ONBOARDING_KEY, "1");
          setShowOnboarding(false);
        }}
      />
    );
  }

  const tabCounts: Record<InboxView, number> = {
    capture: 0,
    inbox: unprocessed.length + dueDeferred.length,
    waiting: waitingFor.length,
    someday: somedayMaybe.length,
  };

  return (
    <div
      className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center"
      style={{ background: "rgba(10,25,15,0.55)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <FadeIn delay={0} duration={200}>
        <div
          className="w-full sm:max-w-lg mx-0 sm:mx-4 rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col"
          style={{ background: "#fff", border: "1px solid #e0dbd0", maxHeight: "90vh" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
                <i className="ri-inbox-line text-sm" style={{ color: "var(--color-learn)" }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Task Inbox</p>
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
                  {loadingInbox ? "Syncing..." :
                    unprocessed.length > 0 ? `${unprocessed.length} to process` : "Inbox zero — nice work"}
                  {waitingFor.length > 0 && ` · ${waitingFor.length} waiting`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* Tab switcher */}
              <div className="flex items-center rounded-xl p-0.5 overflow-x-auto" style={{ background: "#f5f2ec" }}>
                {(["capture", "inbox", "waiting", "someday"] as InboxView[]).map((v) => {
                  const labels: Record<InboxView, string> = { capture: "Capture", inbox: "Inbox", waiting: "Waiting", someday: "Someday" };
                  const count = tabCounts[v];
                  return (
                    <button
                      key={v}
                      onClick={() => setView(v)}
                      className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap flex items-center gap-1"
                      style={view === v
                        ? { background: "#fff", color: "var(--color-learn)", boxShadow: "0 1px 3px color-mix(in srgb, #000 8%, transparent)" }
                        : { background: "transparent", color: "#9a9a8a" }
                      }
                    >
                      {labels[v]}
                      {count > 0 && (
                        <span className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white" style={{ background: v === "inbox" && count > 0 ? "var(--color-danger)" : "#a0a89e" }}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
                <i className="ri-close-line text-sm" />
              </button>
            </div>
          </div>

          {/* ── Capture View ── */}
          {view === "capture" && (
            <div className="flex flex-col gap-4 p-5 overflow-y-auto">
              {/* Smart suggestion */}
              {suggestion && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: `${TYPE_META[suggestion.type].color}08`, border: `1px solid ${TYPE_META[suggestion.type].color}20` }}>
                  <i className="ri-sparkling-line text-xs" style={{ color: TYPE_META[suggestion.type].color }} />
                  <p className="text-[11px] flex-1" style={{ color: "#6b7c6e" }}>
                    Looks like a <strong>{TYPE_META[suggestion.type].label}</strong>
                    {suggestion.dest && <> → <strong>{DEST_META[suggestion.dest].label}</strong></>}
                  </p>
                  <button
                    onClick={() => { setType(suggestion.type); setSuggestion(null); }}
                    className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ color: TYPE_META[suggestion.type].color }}
                  >
                    Use
                  </button>
                </div>
              )}

              {/* Type selector */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "#9a9a8a" }}>What is this?</p>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.entries(TYPE_META) as [CaptureType, typeof TYPE_META[CaptureType]][]).map(([key, meta]) => (
                    <button
                      key={key}
                      onClick={() => setType(key)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
                      style={type === key
                        ? { background: `${meta.color}15`, color: meta.color, border: `1px solid ${meta.color}40` }
                        : { background: "#f5f2ec", color: "#9a9a8a", border: "1px solid transparent" }
                      }
                    >
                      <i className={`${meta.icon} text-[10px]`} />
                      {meta.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Text input + voice */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#9a9a8a" }}>Capture it</p>
                  <button
                    onClick={handleVoiceCapture}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                    style={isListening
                      ? { background: "rgba(239,68,68,0.1)", color: "var(--color-danger)", border: "1px solid rgba(239,68,68,0.25)" }
                      : { background: "#f5f2ec", color: "#9a9a8a", border: "1px solid transparent" }
                    }
                    title="Voice capture"
                  >
                    <i className={`${isListening ? "ri-mic-fill" : "ri-mic-line"} text-[10px]`} />
                    {isListening ? "Listening..." : "Voice"}
                  </button>
                </div>
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    type === "task" ? "What needs to be done? e.g. 'Torque battery terminals to 8Nm'" :
                    type === "idea" ? "What's the idea? e.g. 'Add a second 100Ah battery for winter'" :
                    type === "question" ? "What do you need to know? e.g. 'What gauge cable for 60A at 3m?'" :
                    type === "part" ? "What do you need to buy? e.g. 'Victron SmartShunt 500A'" :
                    type === "note" ? "What do you want to remember? e.g. 'MPPT absorption voltage set to 14.4V'" :
                    "What decision needs to be made? e.g. 'Lithium vs AGM for the upgrade'"
                  }
                  rows={4}
                  maxLength={500}
                  className="w-full px-4 py-3 rounded-2xl text-sm focus:outline-none resize-none"
                  style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#1c2b1e" }}
                />
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[10px]" style={{ color: "#c0c8be" }}>{text.length}/500 · ⌘↵ to save</span>
                  {justSaved && (
                    <span className="text-[10px] font-bold flex items-center gap-1" style={{ color: "var(--color-success)" }}>
                      <i className="ri-check-line" />Captured!
                    </span>
                  )}
                </div>
              </div>

              {/* Defer option */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowDeferInput((v) => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
                  style={showDeferInput
                    ? { background: "rgba(232,160,32,0.1)", color: "#e8a020", border: "1px solid rgba(232,160,32,0.25)" }
                    : { background: "#f5f2ec", color: "#9a9a8a", border: "1px solid transparent" }
                  }
                >
                  <i className="ri-calendar-line text-[10px]" />
                  Defer to date
                </button>
                {showDeferInput && (
                  <input
                    type="date"
                    value={deferDate}
                    onChange={(e) => setDeferDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    className="flex-1 px-3 py-1.5 rounded-lg text-xs focus:outline-none"
                    style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#1c2b1e" }}
                  />
                )}
              </div>

              {/* Capture button */}
              <button
                onClick={handleCapture}
                disabled={!text.trim()}
                className="w-full py-3 rounded-2xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-inbox-archive-line" />
                Capture to Inbox
              </button>

              {/* GTD tip */}
              <div className="rounded-xl p-3 flex items-start gap-2.5" style={{ background: "#f8f6f1", border: "1px solid #f0ece4" }}>
                <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#a0b0a4" }} />
                <p className="text-[11px] leading-relaxed" style={{ color: "#9a9a8a" }}>
                  <strong style={{ color: "#6b7c6e" }}>Offload tip:</strong> Don&apos;t decide what to do with it now — just get it out of your head. You&apos;ll process your inbox later when you have time to think.
                </p>
              </div>

              {unprocessed.length > 0 && (
                <button
                  onClick={() => setView("inbox")}
                  className="w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                  style={{ background: "#f5f2ec", color: "#6b7c6e", border: "1px solid #e8e3da" }}
                >
                  <i className="ri-inbox-line text-xs" />
                  Process inbox ({unprocessed.length} item{unprocessed.length === 1 ? "" : "s"})
                </button>
              )}
            </div>
          )}

          {/* ── Inbox View ── */}
          {view === "inbox" && (
            <div className="flex flex-col overflow-hidden flex-1">
              {unprocessed.length === 0 && dueDeferred.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f5f2ec" }}>
                    <i className="ri-inbox-line text-2xl" style={{ color: "#c0c8be" }} />
                  </div>
                  <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>Inbox zero</p>
                  <p className="text-xs" style={{ color: "#9a9a8a" }}>Nothing to process — switch to Capture to add something</p>
                  <button onClick={() => setView("capture")} className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}>
                    <i className="ri-add-line mr-1" />Capture something
                  </button>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto">
                  {/* Batch mode toolbar */}
                  <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-danger)" }}>
                      To Process ({unprocessed.length + dueDeferred.length})
                    </p>
                    <div className="flex items-center gap-2">
                      {batchMode && batchSelected.size > 0 && (
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => handleBatchProcess("project")} className="px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>→ Project</button>
                          <button onClick={() => handleBatchProcess("dismiss")} className="px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: "#f5f2ec", color: "#9a9a8a" }}>Discard</button>
                        </div>
                      )}
                      <button
                        onClick={() => { setBatchMode((v) => !v); setBatchSelected(new Set()); }}
                        className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
                        style={{ color: batchMode ? "var(--color-learn)" : "#9a9a8a" }}
                      >
                        {batchMode ? "Cancel" : "Batch"}
                      </button>
                    </div>
                  </div>

                  <div className="px-4 pb-2 flex flex-col gap-2">
                    {[...dueDeferred, ...unprocessed].map((item) => {
                      const meta = TYPE_META[item.type];
                      const isExpanded = processingItem?.id === item.id;
                      const isDue = !!item.deferUntil;
                      return (
                        <div key={item.id} className="rounded-2xl border overflow-hidden transition-all" style={{ borderColor: isExpanded ? `${meta.color}40` : isDue ? "rgba(232,160,32,0.4)" : "#e8e3da", background: isExpanded ? `${meta.color}04` : "#fff" }}>
                          <button
                            onClick={() => {
                              if (batchMode) {
                                setBatchSelected((prev) => {
                                  const next = new Set(prev);
                                  next.has(item.id) ? next.delete(item.id) : next.add(item.id);
                                  return next;
                                });
                              } else {
                                setProcessingItem(isExpanded ? null : item);
                              }
                            }}
                            className="w-full flex items-start gap-3 p-3.5 text-left cursor-pointer"
                          >
                            {batchMode && (
                              <div className="w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 mt-0.5" style={{ borderColor: batchSelected.has(item.id) ? "var(--color-learn)" : "#d8d3c8", background: batchSelected.has(item.id) ? "var(--color-learn)" : "transparent" }}>
                                {batchSelected.has(item.id) && <i className="ri-check-line text-[9px] text-white" />}
                              </div>
                            )}
                            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${meta.color}12` }}>
                              <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold leading-snug" style={{ color: "#1c2b1e" }}>{item.text}</p>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${meta.color}12`, color: meta.color }}>{meta.label}</span>
                                {isDue && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(232,160,32,0.12)", color: "#e8a020" }}>Due today</span>}
                                <AgeIndicator created_at={item.created_at} />
                                <span className="text-[9px]" style={{ color: "#c0c8be" }}>
                                  {new Date(item.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}
                                </span>
                              </div>
                            </div>
                            {!batchMode && <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0 mt-1`} style={{ color: "#c0c8be" }} />}
                          </button>

                          {isExpanded && !batchMode && (
                            <div className="px-3.5 pb-3.5 border-t" style={{ borderColor: `${meta.color}20` }}>
                              <p className="text-[10px] font-bold uppercase tracking-widest mt-3 mb-2" style={{ color: "#9a9a8a" }}>Where does this go?</p>
                              <div className="grid grid-cols-2 gap-1.5">
                                {(Object.entries(DEST_META) as [ProcessDest, typeof DEST_META[ProcessDest]][]).map(([dest, dm]) => (
                                  <button
                                    key={dest}
                                    onClick={() => handleProcess(item, dest)}
                                    disabled={saving}
                                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap disabled:opacity-50"
                                    style={{ background: `${dm.color}08`, color: dm.color, border: `1px solid ${dm.color}20` }}
                                    onMouseEnter={(e) => { e.currentTarget.style.background = `${dm.color}18`; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.background = `${dm.color}08`; }}
                                  >
                                    <i className={`${dm.icon} text-[10px]`} />
                                    {dm.label}
                                  </button>
                                ))}
                              </div>
                              {/* Defer option */}
                              <div className="mt-2 flex items-center gap-2">
                                <input
                                  type="date"
                                  min={new Date().toISOString().split("T")[0]}
                                  className="flex-1 px-2 py-1.5 rounded-lg text-xs focus:outline-none"
                                  style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#1c2b1e" }}
                                  onChange={(e) => {
                                    if (e.target.value) handleProcess(item, "someday", e.target.value);
                                  }}
                                  placeholder="Defer to..."
                                />
                                <button onClick={() => handleDelete(item.id)} className="px-2 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "#c0c8be" }}>
                                  <i className="ri-delete-bin-line" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Processed section */}
                  {inbox.filter((i) => i.processed).length > 0 && (
                    <div className="px-5 py-3 border-t" style={{ borderColor: "#f0ece4" }}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-success)" }}>
                          Processed ({inbox.filter((i) => i.processed).length})
                        </p>
                        <button onClick={handleClearProcessed} className="text-[10px] font-bold cursor-pointer" style={{ color: "#a0b0a4" }}>Clear all</button>
                      </div>
                      <div className="flex flex-col gap-1.5 max-h-28 overflow-y-auto">
                        {inbox.filter((i) => i.processed).map((item) => {
                          const meta = TYPE_META[item.type];
                          const destMeta = item.dest ? DEST_META[item.dest] : null;
                          return (
                            <div key={item.id} className="flex items-center gap-2.5 px-3 py-2 rounded-xl" style={{ background: "#f8f6f1" }}>
                              <i className={`${meta.icon} text-xs flex-shrink-0`} style={{ color: "#c0c8be" }} />
                              <p className="text-xs flex-1 truncate" style={{ color: "#a0b0a4", textDecoration: "line-through" }}>{item.text}</p>
                              {destMeta && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${destMeta.color}10`, color: destMeta.color }}>{destMeta.label}</span>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── Waiting For View ── */}
          {view === "waiting" && (
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
              <div>
                <p className="text-xs font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Waiting For</p>
                <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Things you&apos;re blocked on — ordered parts, pending replies, delegated tasks</p>
              </div>
              {waitingFor.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <i className="ri-time-line text-3xl mb-3" style={{ color: "#c0c8be" }} />
                  <p className="text-sm font-bold mb-1" style={{ color: "#9a9a8a" }}>Nothing waiting</p>
                  <p className="text-xs" style={{ color: "#c0c8be" }}>When you process an item as &quot;Waiting For&quot; it appears here</p>
                </div>
              ) : (
                waitingFor.map((item) => {
                  const meta = TYPE_META[item.type];
                  const age = getAgeDays(item.created_at);
                  return (
                    <div key={item.id} className="flex items-start gap-3 p-3.5 rounded-2xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "rgba(232,160,32,0.1)" }}>
                        <i className="ri-time-line text-xs" style={{ color: "#e8a020" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold" style={{ color: "#1c2b1e" }}>{item.text}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${meta.color}12`, color: meta.color }}>{meta.label}</span>
                          <span className="text-[9px]" style={{ color: age > 7 ? "#ef4444" : "#c0c8be" }}>{age}d waiting</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <button onClick={() => handleProcess(item, "project")} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-success)" }}>Arrived</button>
                        <button onClick={() => handleDelete(item.id)} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "#c0c8be" }}>Remove</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ── Someday/Maybe View ── */}
          {view === "someday" && (
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
              <div>
                <p className="text-xs font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Someday / Maybe</p>
                <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Ideas that aren&apos;t actionable now but you don&apos;t want to lose</p>
              </div>
              {somedayMaybe.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <i className="ri-archive-line text-3xl mb-3" style={{ color: "#c0c8be" }} />
                  <p className="text-sm font-bold mb-1" style={{ color: "#9a9a8a" }}>Nothing here yet</p>
                  <p className="text-xs" style={{ color: "#c0c8be" }}>Process an item as &quot;Someday/Maybe&quot; to park it here</p>
                </div>
              ) : (
                somedayMaybe.map((item) => {
                  const meta = TYPE_META[item.type];
                  return (
                    <div key={item.id} className="flex items-start gap-3 p-3.5 rounded-2xl border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "#f0ece4" }}>
                        <i className={`${meta.icon} text-xs`} style={{ color: "#a0a89e" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold" style={{ color: "#6b7c6e" }}>{item.text}</p>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full mt-1 inline-block" style={{ background: "#f0ece4", color: "#a0a89e" }}>{meta.label}</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <button onClick={() => handleProcess(item, "project")} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>Activate</button>
                        <button onClick={() => handleDelete(item.id)} className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "#c0c8be" }}>Remove</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </FadeIn>
    </div>
  );
}