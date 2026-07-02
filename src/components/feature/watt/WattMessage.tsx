/**
 * WattMessage — World-class message rendering
 *
 * Principles:
 * - Hover-reveal actions, not permanent clutter
 * - 14px body text, proper line height
 * - Smart date grouping (today/yesterday/older)
 * - Rich markdown: headings, lists, code, tables, citations
 * - Topic-tagged with color accent borders
 * - Streaming with elegant cursor
 * - RAG citation chips (Sprint SA-7)
 */

import { useState, useCallback, useMemo } from "react";
import { type ThreadMessage, type WattActionIntent, type WattCitation } from "./types";
import { getActionMeta } from "@/lib/wattActions";
import { detectTopicFromText, type WattTopic } from "@/hooks/useWattMemory";
import WattRagCitationChip, { parseRagCitations } from "./WattRagCitationChip";
import WattComponentCards, { type ComponentRecommendation } from "./WattComponentCards";

interface Props {
  message: ThreadMessage;
  index: number;
  isLast: boolean;
  streamingText?: string;
  onRate: (rating: "up" | "down") => void;
  onSelectFollowup: (text: string) => void;
  onAction: (actionId: string, params?: Record<string, unknown>) => void;
  lastUserMessage?: string;
  transparencyReason?: string | null;
  onForgetConversation?: () => void;
}

/* ═════════════════════════════════════════════════════════════════
   THEME TOKENS
   ═════════════════════════════════════════════════════════════════ */
const T = {
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  border: "var(--color-watt-border)",
  surface: "var(--color-watt-surface)",
  build: "var(--color-build)",
  userBubble: "var(--color-build)",
};

/* ═════════════════════════════════════════════════════════════════
   TOPIC COLORS (no blue/purple per design rules)
   ═════════════════════════════════════════════════════════════════ */
const TOPIC_META: Record<WattTopic, { color: string; icon: string; label: string }> = {
  battery:        { color: "var(--color-success)", icon: "ri-battery-2-charge-line", label: "Battery" },
  solar_panels:   { color: "#e8a020", icon: "ri-sun-line",            label: "Solar" },
  mppt:           { color: "#0891b2", icon: "ri-flashlight-line",     label: "MPPT" },
  inverter:       { color: "var(--color-danger)", icon: "ri-plug-line",           label: "Inverter" },
  cable_sizing:   { color: "var(--color-warning)", icon: "ri-git-branch-line",     label: "Cables" },
  regulations:    { color: "#14b8a6", icon: "ri-shield-check-line",   label: "Regs" },
  monitoring:     { color: "#8b5cf6", icon: "ri-dashboard-line",      label: "Monitor" },
  loads:          { color: "var(--color-warning)", icon: "ri-plug-2-line",         label: "Loads" },
  charging:       { color: "var(--color-success)", icon: "ri-charging-pile-line",  label: "Charging" },
  troubleshooting:{ color: "var(--color-danger)", icon: "ri-first-aid-kit-line",  label: "Fix" },
};

/* ═════════════════════════════════════════════════════════════════
   INLINE TEXT RENDERER — bold, code, citations
   ═════════════════════════════════════════════════════════════════ */
function InlineText({ text }: { text: string }) {
  const parts: Array<{ type: "text" | "bold" | "code" | "citation"; value: string }> = [];
  let remaining = text;
  const patterns = [
    { regex: /\*\*([^*]+)\*\*/, type: "bold" as const },
    { regex: /`([^`]+)`/, type: "code" as const },
    { regex: /\[(\d+)\]/, type: "citation" as const },
  ];

  while (remaining.length > 0) {
    let earliest: { index: number; match: RegExpMatchArray; type: "bold" | "code" | "citation" } | null = null;
    for (const p of patterns) {
      const m = remaining.match(p.regex);
      if (m && m.index !== undefined) {
        if (!earliest || m.index < earliest.index) earliest = { index: m.index, match: m, type: p.type };
      }
    }
    if (!earliest) { parts.push({ type: "text", value: remaining }); break; }
    if (earliest.index > 0) parts.push({ type: "text", value: remaining.slice(0, earliest.index) });
    parts.push({ type: earliest.type, value: earliest.match[1] });
    remaining = remaining.slice(earliest.index + earliest.match[0].length);
  }

  return (
    <>
      {parts.map((part, i) => {
        if (part.type === "bold") return <strong key={i} className="font-semibold" style={{ color: T.ink }}>{part.value}</strong>;
        if (part.type === "code") return (
          <code key={i} className="px-1.5 py-0.5 rounded-md text-xs font-mono" style={{ background: "var(--color-watt-surface)", color: "var(--color-build)", border: `1px solid ${T.border}` }}>{part.value}</code>
        );
        if (part.type === "citation") return (
          <sup key={i} className="text-[10px] font-bold cursor-pointer ml-0.5" style={{ color: T.build }}>[{part.value}]</sup>
        );
        return <span key={i}>{part.value}</span>;
      })}
    </>
  );
}

/* ═════════════════════════════════════════════════════════════════
   CODE BLOCK
   ═════════════════════════════════════════════════════════════════ */
function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl overflow-hidden my-3" style={{ background: "var(--color-watt-surface)", border: `1px solid ${T.border}` }}>
      <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: `1px solid ${T.border}` }}>
        <span className="text-[10px] font-mono font-bold" style={{ color: "var(--color-ink-faint)" }}>{language || "code"}</span>
        <button
          onClick={async () => {
            try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
          }}
          className="text-[10px] font-bold cursor-pointer transition-colors"
          style={{ color: copied ? "var(--color-success)" : "var(--color-ink-faint)" }}
        >
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <pre className="px-3 py-3 overflow-x-auto text-xs font-mono leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{code}</pre>
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════
   TABLE
   ═════════════════════════════════════════════════════════════════ */
function TableBlock({ rows }: { rows: string[] }) {
  const parsed = rows.map((r) => r.split("|").filter((c) => c.trim()).map((c) => c.trim()));
  if (parsed.length === 0) return null;
  const headers = parsed[0];
  const body = parsed.slice(1).filter((r) => r.some((c) => c));
  return (
    <div className="overflow-x-auto my-3 rounded-xl" style={{ border: `1px solid ${T.border}` }}>
      <table className="w-full text-xs">
        <thead>
          <tr style={{ background: "var(--color-watt-surface)" }}>
            {headers.map((h, i) => (
              <th key={i} className="px-3 py-2 text-left font-bold" style={{ color: "var(--color-ink-muted)", borderBottom: `1px solid ${T.border}` }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci} className="px-3 py-2" style={{ color: "var(--color-ink-muted)", borderBottom: ri < body.length - 1 ? `1px solid ${T.border}` : "none" }}>
                  <InlineText text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════
   MARKDOWN PARSER
   ═════════════════════════════════════════════════════════════════ */
interface Block {
  type: "paragraph" | "heading" | "bullet" | "numbered" | "code_block" | "divider" | "table_row";
  content: string;
  level?: number;
  language?: string;
  num?: number;
}

function parseMarkdown(text: string): Block[] {
  const blocks: Block[] = [];
  const lines = text.split("\n");
  let inCode = false;
  let codeLines: string[] = [];
  let codeLang = "";

  for (const line of lines) {
    if (line.startsWith("```")) {
      if (!inCode) { inCode = true; codeLang = line.slice(3).trim(); codeLines = []; }
      else { inCode = false; blocks.push({ type: "code_block", content: codeLines.join("\n"), language: codeLang }); }
      continue;
    }
    if (inCode) { codeLines.push(line); continue; }
    if (line.match(/^---+$/)) { blocks.push({ type: "divider", content: "" }); continue; }
    const heading = line.match(/^(#{1,3})\s+(.+)/);
    if (heading) { blocks.push({ type: "heading", content: heading[2], level: heading[1].length }); continue; }
    if (line.match(/^[-*]\s+/)) { blocks.push({ type: "bullet", content: line.replace(/^[-*]\s+/, "") }); continue; }
    const num = line.match(/^(\d+)\.\s+(.*)/);
    if (num) { blocks.push({ type: "numbered", content: num[2], num: parseInt(num[1]) }); continue; }
    if (line.startsWith("|") && line.endsWith("|")) {
      if (!line.match(/^\|[-| ]+\|$/)) blocks.push({ type: "table_row", content: line });
      continue;
    }
    if (line.trim()) blocks.push({ type: "paragraph", content: line });
  }
  return blocks;
}

/* ═════════════════════════════════════════════════════════════════
   RICH CONTENT RENDERER
   ═════════════════════════════════════════════════════════════════ */
function RichContent({ content, topic }: { content: string; topic: WattTopic | null }) {
  const blocks = parseMarkdown(content);
  const tableRows: string[] = [];
  const result: React.ReactNode[] = [];

  const flushTable = () => {
    if (tableRows.length > 0) {
      result.push(<TableBlock key={`tbl_${result.length}`} rows={[...tableRows]} />);
      tableRows.length = 0;
    }
  };

  const icon = topic ? TOPIC_META[topic].icon : "ri-check-line";
  const accent = topic ? TOPIC_META[topic].color : undefined;

  blocks.forEach((block, i) => {
    if (block.type === "table_row") { tableRows.push(block.content); return; }
    flushTable();

    switch (block.type) {
      case "heading":
        result.push(
          <p key={i} className={`font-bold mt-4 mb-2 ${block.level === 1 ? "text-sm" : "text-xs"}`} style={{ color: T.ink }}>
            <InlineText text={block.content} />
          </p>
        );
        break;
      case "bullet":
        result.push(
          <div key={i} className="flex items-start gap-2.5 my-1 pl-1">
            <span className="flex-shrink-0 mt-[5px] w-5 h-5 flex items-center justify-center rounded" style={{ background: accent ? `${accent}10` : "var(--color-watt-surface)" }}>
              <i className={`${icon} text-[10px]`} style={{ color: accent || "var(--color-ink-faint)" }} />
            </span>
            <span className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}><InlineText text={block.content} /></span>
          </div>
        );
        break;
      case "numbered":
        result.push(
          <div key={i} className="flex items-start gap-2.5 my-1 pl-1">
            <span className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold mt-0.5" style={{ background: accent ? `${accent}12` : `${T.build}12`, color: accent || T.build, minWidth: 20 }}>
              {block.num}
            </span>
            <span className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}><InlineText text={block.content} /></span>
          </div>
        );
        break;
      case "code_block":
        result.push(<CodeBlock key={i} code={block.content} language={block.language || ""} />);
        break;
      case "divider":
        result.push(<div key={i} className="my-4" style={{ borderTop: `1px solid ${T.border}` }} />);
        break;
      case "paragraph":
        result.push(<p key={i} className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}><InlineText text={block.content} /></p>);
        break;
    }
  });
  flushTable();
  return <>{result}</>;
}

/* ═════════════════════════════════════════════════════════════════
   CITATIONS
   ═════════════════════════════════════════════════════════════════ */
function CitationsBar({ citations }: { citations: WattCitation[] }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${T.border}` }}>
      <button onClick={() => setExpanded((v) => !v)} className="flex items-center gap-1.5 text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-book-open-line text-[10px]" />
        {citations.length} source{citations.length !== 1 ? "s" : ""}
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[10px]`} />
      </button>
      {expanded && (
        <div className="mt-1.5 flex flex-col gap-1">
          {citations.map((c) => (
            <div key={c.id} className="flex items-start gap-2 px-2 py-1.5 rounded-lg" style={{ background: "var(--color-watt-surface)" }}>
              <span className="text-[10px] font-bold flex-shrink-0 mt-0.5" style={{ color: T.build }}>[{c.id}]</span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink-muted)" }}>{c.title}</p>
                {c.excerpt && <p className="text-[10px] mt-0.5 line-clamp-2" style={{ color: "var(--color-ink-faint)" }}>{c.excerpt}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════
   ACTION CHIPS
   ═════════════════════════════════════════════════════════════════ */
function ActionChips({ intents, onAction }: { intents: WattActionIntent[]; onAction: (id: string, params?: Record<string, unknown>) => void }) {
  const [executed, setExecuted] = useState<Set<string>>(new Set());
  if (!intents?.length) return null;

  return (
    <div className="flex flex-wrap gap-1.5 mt-2" role="list" aria-label="Suggested actions">
      {intents.map((intent) => {
        const meta = getActionMeta(intent.actionId);
        const done = executed.has(intent.id);
        return (
          <button
            key={intent.id}
            onClick={() => {
              if (done) return;
              setExecuted((prev) => new Set([...prev, intent.id]));
              onAction(intent.actionId, intent.params);
            }}
            role="listitem"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
            style={{
              background: done ? "rgba(34,197,94,0.06)" : `${meta.color}10`,
              color: done ? "#22c55e" : meta.color,
              border: `1px solid ${done ? "rgba(34,197,94,0.12)" : `${meta.color}20`}`,
              opacity: done ? 0.6 : 1,
            }}
          >
            <i className={`${done ? "ri-check-line" : meta.icon} text-[10px]`} />
            {done ? "Done" : intent.label}
          </button>
        );
      })}
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════
   FORGET BUTTON
   ═════════════════════════════════════════════════════════════════ */
function ForgetButton({ onForget }: { onForget: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [forgotten, setForgotten] = useState(false);

  if (forgotten) return <i className="ri-shield-check-line text-base" style={{ color: "var(--color-success)" }} />;
  if (confirming) {
    return (
      <div className="flex items-center gap-1">
        <button onClick={() => { onForget(); setForgotten(true); }} className="px-2 py-1 rounded-lg text-[9px] font-bold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-danger-10)", color: "var(--color-danger)" }}>Forget</button>
        <button onClick={() => setConfirming(false)} className="px-2 py-1 rounded-lg text-[9px] font-semibold cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Cancel</button>
      </div>
    );
  }
  return (
    <button onClick={() => setConfirming(true)} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: "var(--color-ink-faint)" }} title="Forget this response">
      <i className="ri-delete-bin-line text-base" />
    </button>
  );
}

/* ═════════════════════════════════════════════════════════════════
   TRANSPARENCY REASON
   ═════════════════════════════════════════════════════════════════ */
function TransparencyReason({ reason }: { reason: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="mt-1">
      <button onClick={() => setExpanded((v) => !v)} className="flex items-center gap-1.5 text-[10px] font-semibold cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-information-line text-[9px]" />
        Why am I seeing this?
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[9px]`} />
      </button>
      {expanded && <p className="mt-1 text-[11px] leading-relaxed pl-4" style={{ color: "var(--color-ink-faint)" }}>{reason}</p>}
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════
   SPEC CONFIDENCE BADGE
   ═════════════════════════════════════════════════════════════════ */
function SpecConfidenceBadge({
  spec,
}: {
  spec: NonNullable<import("./types").ThreadMessage["specConfidence"]>;
}) {
  const [show, setShow] = useState(false);
  const isVerified = spec.level === "verified";
  const isPartial = spec.level === "partial";
  const color = isVerified ? "var(--color-success)" : isPartial ? "var(--color-warm)" : "var(--color-ink-faint)";
  const icon = isVerified ? "ri-shield-check-line" : isPartial ? "ri-alert-line" : "ri-shield-line";
  const label = isVerified ? "Specs verified" : isPartial ? "Specs partial" : "Specs missing";

  return (
    <div className="relative">
      <button
        onClick={() => setShow((v) => !v)}
        className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer"
        style={{ background: `${color}10`, color, border: `1px solid ${color}20` }}
      >
        <i className={`${icon} text-[9px]`} />
        {label}
      </button>
      {show && (
        <div
          className="absolute top-6 left-0 z-50 rounded-xl p-3 w-52 shadow-sm"
          style={{ background: "var(--color-watt-surface)", border: `1px solid var(--color-watt-border)` }}
        >
          <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Panel Spec Confidence</p>
          <div className="space-y-1">
            {spec.verified > 0 && (
              <div className="flex items-center gap-2 text-[11px]">
                <i className="ri-shield-check-line text-xs" style={{ color: "var(--color-success)" }} />
                <span style={{ color: "var(--color-ink-muted)" }}>{spec.verified}/{spec.total} from product database</span>
              </div>
            )}
            {spec.manual > 0 && (
              <div className="flex items-center gap-2 text-[11px]">
                <i className="ri-edit-line text-xs" style={{ color: "#e8a020" }} />
                <span style={{ color: "var(--color-ink-muted)" }}>{spec.manual}/{spec.total} manually entered</span>
              </div>
            )}
            {spec.missing > 0 && (
              <div className="flex items-center gap-2 text-[11px]">
                <i className="ri-question-line text-xs" style={{ color: "#9ca3af" }} />
                <span style={{ color: "var(--color-ink-muted)" }}>{spec.missing}/{spec.total} specs not entered</span>
              </div>
            )}
          </div>
          {spec.missing > 0 && (
            <p className="text-[10px] mt-2 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
              Add Voc, Vmp, Isc, Imp to your panel in the rig builder for precision calculations.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════
   TOPIC DETECTION
   ═════════════════════════════════════════════════════════════════ */
function detectTopic(text: string): WattTopic | null {
  return detectTopicFromText(text);
}

function TopicTag({ topic }: { topic: WattTopic }) {
  const meta = TOPIC_META[topic];
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap" style={{ background: `${meta.color}10`, color: meta.color, border: `1px solid ${meta.color}15` }}>
      <i className={`${meta.icon} text-[9px]`} />
      {meta.label}
    </span>
  );
}

/* ═════════════════════════════════════════════════════════════════
   MAIN MESSAGE COMPONENT
   ═════════════════════════════════════════════════════════════════ */
export default function WattMessage({
  message, index, isLast, streamingText, onRate, onSelectFollowup,
  onAction, lastUserMessage, transparencyReason, onForgetConversation,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [showActions, setShowActions] = useState(false);

  const isUser = message.role === "user";
  const display = message.streaming && streamingText !== undefined ? streamingText : message.content;
  const isLong = display.split("\n").filter(Boolean).length > 8 || display.length > 800;
  const [collapsed, setCollapsed] = useState(isLong);

  // Sprint SA-7: Parse RAG citations from message text
  const { cleanText, citations: ragCitations } = useMemo(() => {
    if (message.streaming || isUser) return { cleanText: display, citations: [] };
    return parseRagCitations(display);
  }, [message.streaming, isUser, display]);

  const topic = useMemo(() => {
    if (message.streaming || isUser) return null;
    return detectTopic(cleanText);
  }, [message.streaming, isUser, cleanText]);

  const handleCopy = useCallback(async () => {
    try { await navigator.clipboard.writeText(display); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  }, [display]);

  const hasActions = message.actionIntents && message.actionIntents.length > 0 && !message.streaming;
  const hasCitations = message.citations && message.citations.length > 0 && !message.streaming;
  const hasFollowups = isLast && message.followups && message.followups.length > 0 && !message.streaming;

  /* ── User bubble ────────────────────────────────────────────── */
  if (isUser) {
    return (
      <div className="flex items-start gap-3 justify-end group">
        <div className="max-w-[85%] flex flex-col gap-1 items-end">
          {message.imageUrl && (
            <img src={message.imageUrl} alt="Attached" className="rounded-xl max-h-44 w-auto object-cover" style={{ border: `1px solid ${T.border}` }} />
          )}
          <div className="rounded-2xl px-4 py-2.5" style={{ background: T.userBubble, color: "#fff" }}>
            <p className="text-sm leading-relaxed">{display}</p>
          </div>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {new Date(message.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
        <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 mt-1" style={{ background: "var(--color-watt-surface)", border: `1px solid ${T.border}` }}>
          <i className="ri-user-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      </div>
    );
  }

  /* ── Assistant bubble ───────────────────────────────────────── */
  const confidenceColor = message.confidence === "high" ? "var(--color-success)" : message.confidence === "medium" ? "var(--color-warning)" : "var(--color-danger)";
  const confidenceLabel = message.confidence === "high" ? "High confidence" : message.confidence === "medium" ? "Medium confidence" : "Low confidence";

  return (
    <div
      className="flex items-start gap-3 group"
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* Watt avatar */}
      <div
        className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5 relative"
        style={{ background: "var(--color-build)" }}
      >
        <i className="ri-robot-2-line text-sm text-white" />
        {message.streaming && (
          <span className="absolute inset-0 rounded-xl animate-ping opacity-15" style={{ background: "var(--color-build)" }} />
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        {/* Topic + confidence + spec badge */}
        {!message.streaming && topic && (
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <TopicTag topic={topic} />
            {message.confidence && (
              <span className="text-[10px] font-bold flex items-center gap-1" style={{ color: confidenceColor }}>
                <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: confidenceColor }} />
                {confidenceLabel}
              </span>
            )}
            {message.specConfidence && (
              <SpecConfidenceBadge spec={message.specConfidence} />
            )}
          </div>
        )}

        {/* Message bubble */}
        <div
          className="rounded-2xl px-4 py-3"
          style={{
            background: "var(--color-watt-surface)",
            border: `1px solid ${T.border}`,
            borderLeft: topic ? `3px solid ${TOPIC_META[topic].color}` : undefined,
          }}
        >
          {message.imageUrl && (
            <img src={message.imageUrl} alt="Analyzed" className="rounded-xl max-h-44 w-auto object-cover mb-3" style={{ border: `1px solid ${T.border}` }} />
          )}

          <div className="flex flex-col gap-1">
            <RichContent content={cleanText} topic={topic} />
          </div>

          {/* Sprint SA-7: RAG Citation Chips */}
          {ragCitations.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3 pt-2" style={{ borderTop: `1px solid ${T.border}` }}>
              {ragCitations.map((cite, i) => (
                <WattRagCitationChip key={i} sourceType={cite.sourceType} label={cite.label} />
              ))}
            </div>
          )}

          {message.streaming && (
            <span className="inline-block w-0.5 h-4 ml-0.5 animate-pulse" style={{ background: "var(--color-build)", verticalAlign: "middle" }} />
          )}

          {hasCitations && <CitationsBar citations={message.citations!} />}
        </div>

        {/* Component recommendations (AI component builder output) */}
        {message.artifacts?.filter((a) => a.type === "component_recommendations").map((artifact) => {
          const data = artifact.data as { summary: string; components: ComponentRecommendation[] } | null;
          if (!data?.components?.length) return null;
          return (
            <WattComponentCards
              key={artifact.id}
              recommendations={data.components}
              summary={data.summary || artifact.description || ""}
              onAddComponent={(rec) => {
                const actionId = "suggest_upgrade";
                const params: Record<string, unknown> = {
                  context: `Add ${rec.qty > 1 ? `${rec.qty}\u00d7 ` : ""}${rec.brand} ${rec.model} (${rec.category})`,
                };
                onAction(actionId, params);
              }}
            />
          );
        })}

        {/* Action chips */}
        {hasActions && <ActionChips intents={message.actionIntents!} onAction={onAction} />}

        {/* Hover action bar */}
        {!message.streaming && (
          <div
            className="flex items-center gap-0.5 ml-1 transition-opacity duration-150"
            style={{ opacity: showActions ? 1 : 0.3 }}
          >
            <button onClick={handleCopy} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: copied ? "var(--color-success)" : "var(--color-ink-faint)" }} title="Copy">
              <i className={`${copied ? "ri-checkbox-circle-line" : "ri-file-copy-line"} text-base`} />
            </button>
            <button onClick={() => onRate("up")} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: message.rating === "up" ? "var(--color-success)" : "var(--color-ink-faint)" }} title="Helpful">
              <i className="ri-thumb-up-line text-base" />
            </button>
            <button onClick={() => onRate("down")} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-colors" style={{ color: message.rating === "down" ? "var(--color-danger)" : "var(--color-ink-faint)" }} title="Not helpful">
              <i className="ri-thumb-down-line text-base" />
            </button>
            {onForgetConversation && (
              <div className="w-8 h-8 flex items-center justify-center">
                <ForgetButton onForget={onForgetConversation} />
              </div>
            )}
            <span className="text-[10px] ml-1" style={{ color: "var(--color-ink-faint)" }}>
              {new Date(message.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        )}

        {/* Transparency */}
        {transparencyReason && !message.streaming && <TransparencyReason reason={transparencyReason} />}

        {/* Follow-up suggestions */}
        {hasFollowups && (
          <div className="flex flex-wrap gap-1.5 mt-1">
            {message.followups!.map((f, i) => (
              <button
                key={i}
                onClick={() => onSelectFollowup(f)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                style={{ background: "var(--color-watt-surface)", color: "var(--color-ink-muted)", border: `1px solid ${T.border}` }}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}