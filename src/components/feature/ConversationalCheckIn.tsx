import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { useSocHistory, type SocDataPoint } from "@/hooks/useSocHistory";
import { useLiveMonitoring, PROVIDER_META } from "@/hooks/useLiveMonitoring";
import { useLocationDetection } from "@/hooks/useLocationDetection";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";
import { buildBriefingSolarEnrichment } from "@/lib/briefingPayloadBuilder";

// ─── Helpers ──────────────────────────────────────────────────────────────────

interface TimeContext {
  greeting: string;
  period: "morning" | "afternoon" | "evening" | "night";
  drivingRelevant: boolean;
  overnightRelevant: boolean;
  solarRelevant: boolean;
}

function getTimeContext(): TimeContext {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) {
    return { greeting: "Good morning", period: "morning", drivingRelevant: true, overnightRelevant: false, solarRelevant: true };
  }
  if (h >= 12 && h < 17) {
    return { greeting: "Good afternoon", period: "afternoon", drivingRelevant: true, overnightRelevant: false, solarRelevant: true };
  }
  if (h >= 17 && h < 22) {
    return { greeting: "Good evening", period: "evening", drivingRelevant: false, overnightRelevant: true, solarRelevant: false };
  }
  return { greeting: "Hey there", period: "night", drivingRelevant: false, overnightRelevant: true, solarRelevant: false };
}

function getOptimalTilt(lat: number): number {
  return Math.round(Math.abs(lat) * 0.76 + 3.1);
}

function getOptimalAzimuth(lat: number): string {
  return lat >= 0 ? "South" : "North";
}

function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function themeColor(metaColor: string): string {
  return cssVar("--color-build", metaColor);
}

function getYesterdaySoc(history: SocDataPoint[]): number | null {
  if (history.length < 2) return null;
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yDay = yesterday.getDate();
  const yMonth = yesterday.getMonth();
  const yYear = yesterday.getFullYear();

  for (let i = 1; i < history.length; i++) {
    const d = new Date(history[i].recorded_at);
    if (d.getDate() === yDay && d.getMonth() === yMonth && d.getFullYear() === yYear) {
      return history[i].soc_percent;
    }
  }
  return history[1]?.soc_percent ?? null;
}

function formatSocChange(current: number, previous: number | null): string {
  if (previous === null) return "";
  const diff = current - previous;
  if (diff > 0) return `up ${diff}% from yesterday's ${previous}%`;
  if (diff < 0) return `down ${Math.abs(diff)}% from yesterday's ${previous}%`;
  return `same as yesterday's ${previous}%`;
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: "watt" | "user";
  text: string;
  timestamp: Date;
  pills?: DataPill[];
}

interface DataPill {
  key: string;
  label: string;
  value: string;
  color: string;
  icon: string;
}

interface ExtractedData {
  soc: number | null;
  mood: "loving_it" | "all_good" | "struggling" | "needs_attention" | null;
  portableDeployed: boolean;
  drivingToday: boolean;
  shorePower: boolean;
  struggleReason: string | null;
  confirmed: boolean;
}

// ─── Quick reply chips ────────────────────────────────────────────────────────

const QUICK_REPLIES_INITIAL = [
  { label: "All good", icon: "ri-thumb-up-line", value: "All good, system running well" },
  { label: "Bit low", icon: "ri-battery-low-line", value: "Battery is a bit low today" },
  { label: "Struggling", icon: "ri-cloud-windy-line", value: "Struggling a bit today" },
  { label: "Loving it", icon: "ri-sun-line", value: "Loving it, everything is great!" },
];

const QUICK_REPLIES_INITIAL_EVENING = [
  { label: "All good", icon: "ri-thumb-up-line", value: "All good, system running well" },
  { label: "Low battery", icon: "ri-battery-low-line", value: "Battery is quite low" },
  { label: "Need help", icon: "ri-question-line", value: "I'm not sure what's going on" },
  { label: "Loving it", icon: "ri-sun-line", value: "Loving it, everything is great!" },
];

const QUICK_REPLIES_SOC = [
  { label: "100%", icon: "ri-battery-2-charge-line", value: "100%" },
  { label: "80%", icon: "ri-battery-2-charge-line", value: "80%" },
  { label: "60%", icon: "ri-battery-line", value: "60%" },
  { label: "40%", icon: "ri-battery-low-line", value: "40%" },
  { label: "20%", icon: "ri-battery-low-line", value: "20%" },
];

const QUICK_REPLIES_DRIVING = [
  { label: "Yes, driving today", icon: "ri-car-line", value: "Yes, I am driving today" },
  { label: "Not driving", icon: "ri-close-line", value: "No, not driving today" },
];

const QUICK_REPLIES_OVERNIGHT = [
  { label: "Shore power", icon: "ri-plug-line", value: "I'm on shore power tonight" },
  { label: "No power", icon: "ri-close-line", value: "No shore power tonight" },
  { label: "Driving tomorrow", icon: "ri-car-line", value: "I'll be driving tomorrow" },
];

const QUICK_REPLIES_PORTABLE = [
  { label: "Panels out", icon: "ri-sun-line", value: "Yes, portable panels are deployed" },
  { label: "Not deployed", icon: "ri-close-line", value: "No portable panels deployed" },
];

// ─── Claude conversation engine ───────────────────────────────────────────────

type ConvStage = "greeting" | "mood" | "soc" | "driving" | "overnight" | "portable" | "briefing" | "done";

function parseSOC(text: string): number | null {
  const trimmed = text.trim();

  // Bare number like "13" or "85"
  const bareNumber = trimmed.match(/^\s*(\d{1,3})\s*$/);
  if (bareNumber) {
    const val = parseInt(bareNumber[1]);
    if (val >= 0 && val <= 100) return val;
  }

  // Number with % sign like "13%" or "at 85 percent"
  const percentMatch = text.match(/\b(\d{1,3})\s*%/);
  if (percentMatch) {
    const val = parseInt(percentMatch[1]);
    if (val >= 0 && val <= 100) return val;
  }

  // Word-based
  const words: Record<string, number> = {
    full: 100, "fully charged": 100, "fully": 100,
    empty: 0, flat: 0, dead: 0,
    half: 50, halfway: 50,
  };
  const lower = text.toLowerCase();
  for (const [word, val] of Object.entries(words)) {
    if (lower.includes(word)) return val;
  }
  return null;
}

function parseMood(text: string): ExtractedData["mood"] {
  const lower = text.toLowerCase();
  if (lower.includes("loving") || lower.includes("great") || lower.includes("amazing") || lower.includes("perfect") || lower.includes("excellent")) return "loving_it";
  if (lower.includes("struggling") || lower.includes("tough") || lower.includes("hard") || lower.includes("difficult") || lower.includes("bad") || lower.includes("dropped") || lower.includes("low")) return "struggling";
  if (lower.includes("attention") || lower.includes("issue") || lower.includes("problem") || lower.includes("broken") || lower.includes("fix") || lower.includes("help")) return "needs_attention";
  if (lower.includes("good") || lower.includes("fine") || lower.includes("ok") || lower.includes("alright") || lower.includes("well")) return "all_good";
  return null;
}

function parseDriving(text: string): boolean | null {
  const lower = text.toLowerCase();
  if (lower.includes("yes") || lower.includes("driving") || lower.includes("drive") || lower.includes("moving") || lower.includes("tomorrow")) return true;
  if (lower.includes("no") || lower.includes("not") || lower.includes("staying") || lower.includes("parked")) return false;
  return null;
}

function parseShorePower(text: string): boolean | null {
  const lower = text.toLowerCase();
  // Check negatives FIRST — "no shore power" must not match as true
  if (
    lower.includes("no shore") ||
    lower.includes("no power") ||
    lower.includes("not plugged") ||
    lower.includes("off grid") ||
    lower.includes("boondocking") ||
    lower.includes("no mains") ||
    (lower.includes("no") && (lower.includes("shore") || lower.includes("power") || lower.includes("plug")))
  ) return false;
  if (lower.includes("shore") || lower.includes("plugged") || lower.includes("mains") || lower.includes("240v") || lower.includes("110v") || lower.includes("power point") || lower.includes("caravan park")) return true;
  if (lower.includes("no") || lower.includes("not")) return false;
  return null;
}

function parsePortable(text: string): boolean | null {
  const lower = text.toLowerCase();
  if (lower.includes("yes") || lower.includes("out") || lower.includes("deployed") || lower.includes("set up")) return true;
  if (lower.includes("no") || lower.includes("not") || lower.includes("inside") || lower.includes("packed")) return false;
  return null;
}

function getMoodColor(mood: ExtractedData["mood"]): string {
  switch (mood) {
    case "loving_it": return "var(--color-warning)";
    case "all_good": return "var(--color-success)";
    case "struggling": return "var(--color-danger)";
    case "needs_attention": return "var(--color-warning)";
    default: return "#6b7c6e";
  }
}

function getMoodLabel(mood: ExtractedData["mood"]): string {
  switch (mood) {
    case "loving_it": return "Loving it";
    case "all_good": return "All good";
    case "struggling": return "Struggling";
    case "needs_attention": return "Needs attention";
    default: return "Unknown";
  }
}

function getSocColor(soc: number): string {
  if (soc >= 60) return "var(--color-success)";
  if (soc >= 30) return "var(--color-warning)";
  return "var(--color-danger)";
}

function getSocTone(soc: number, period: TimeContext["period"]): string {
  if (soc <= 20) {
    return period === "evening" || period === "night"
      ? "That's critically low for overnight. We need to act on this."
      : "That's critically low. You need to charge urgently.";
  }
  if (soc <= 35) {
    return period === "evening" || period === "night"
      ? "That's getting low for overnight. Let's make sure you have a plan."
      : "That's getting low — keep an eye on it.";
  }
  if (soc >= 80) {
    return "Looking healthy.";
  }
  return "Solid.";
}

// ─── Watt Avatar ──────────────────────────────────────────────────────────────

function WattAvatar({ accent, pulse }: { accent: string; pulse?: boolean }) {
  return (
    <div
      className={`w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 ${pulse ? "animate-pulse" : ""}`}
      style={{ background: `${accent}18`, border: `1.5px solid ${accent}30` }}
    >
      <i className="ri-sparkling-line text-sm" style={{ color: accent }} />
    </div>
  );
}

// ─── Message Bubble ───────────────────────────────────────────────────────────

function MessageBubble({ message, accent }: { message: Message; accent: string }) {
  const isWatt = message.role === "watt";

  return (
    <div className={`flex gap-2.5 ${isWatt ? "items-start" : "items-start flex-row-reverse"}`}>
      {isWatt && <WattAvatar accent={accent} />}

      <div className={`flex flex-col gap-1.5 max-w-[80%] ${isWatt ? "items-start" : "items-end"}`}>
        <div
          className="px-4 py-3 rounded-2xl text-sm leading-relaxed"
          style={isWatt
            ? { background: "color-mix(in srgb, #000 4%, transparent)", color: "#1c2b1e", borderRadius: "4px 18px 18px 18px" }
            : { background: accent, color: "white", borderRadius: "18px 4px 18px 18px" }
          }
        >
          {message.text}
        </div>

        {/* Data pills extracted from this message */}
        {message.pills && message.pills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {message.pills.map((pill) => (
              <div
                key={pill.key}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold"
                style={{ background: `${pill.color}12`, border: `1px solid ${pill.color}25`, color: pill.color }}
              >
                <i className={`${pill.icon} text-[9px]`} />
                {pill.label}: {pill.value}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Typing indicator ─────────────────────────────────────────────────────────

function TypingIndicator({ accent }: { accent: string }) {
  return (
    <div className="flex gap-2.5 items-start">
      <WattAvatar accent={accent} pulse />
      <div className="px-4 py-3 rounded-2xl flex items-center gap-1.5" style={{ background: "color-mix(in srgb, #000 4%, transparent)", borderRadius: "4px 18px 18px 18px" }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-1.5 h-1.5 rounded-full animate-bounce"
            style={{ background: accent, animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Quick Reply Chips ────────────────────────────────────────────────────────

function QuickReplies({ replies, onSelect, accent }: {
  replies: { label: string; icon: string; value: string }[];
  onSelect: (value: string) => void;
  accent: string;
}) {
  return (
    <div className="flex flex-wrap gap-2 px-1">
      {replies.map((r) => (
        <button
          key={r.label}
          onClick={() => onSelect(r.value)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold cursor-pointer transition-all whitespace-nowrap"
          style={{ background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}20`; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = `${accent}10`; }}
        >
          <i className={`${r.icon} text-[10px]`} />
          {r.label}
        </button>
      ))}
    </div>
  );
}

// ─── Panel Tip Card ───────────────────────────────────────────────────────────

function PanelTipCard({ locationProfile, accent }: { locationProfile: LocationProfile | null; accent: string }) {
  const navigate = useNavigate();
  if (!locationProfile?.lat) return null;
  const tilt = getOptimalTilt(locationProfile.lat);
  const direction = getOptimalAzimuth(locationProfile.lat);

  return (
    <div
      className="mx-1 p-4 rounded-2xl cursor-pointer transition-all"
      style={{ background: "color-mix(in srgb, #000 3%, transparent)", border: "1px solid color-mix(in srgb, #000 8%, transparent)" }}
      onClick={() => navigate(`/panel-positioner?lat=${locationProfile.lat}&lon=${locationProfile.lon ?? 0}`)}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <i className="ri-compass-3-line text-sm" style={{ color: accent }} />
          <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: accent }}>Panel Tip</span>
        </div>
        <span className="text-[10px] font-semibold" style={{ color: "#9aab9d" }}>Open positioner →</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-xl" style={{ background: "rgba(255,255,255,0.8)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0b0a4" }}>Face</p>
          <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>{direction}</p>
        </div>
        <div className="p-2.5 rounded-xl" style={{ background: "rgba(255,255,255,0.8)" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0b0a4" }}>Tilt</p>
          <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>{tilt}°</p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  totalWh: number;
  userId: string | null;
  onClose: () => void;
  onSaved: () => void;
  onNavigate?: (path: string) => void;
}

export default function ConversationalCheckIn({
  system, locationProfile, totalWh, userId, onClose, onSaved, onNavigate,
}: Props) {
  const navigate = useNavigate();
  const meta = SYSTEM_TYPE_META[system.type];
  const accent = themeColor(meta.color);
  const { history, latestSoc: manualSoc, saveCheckIn } = useSocHistory(system.id, 30);
  const { isConnected: isLiveConnected, latestReading: liveReading, activeConnection: liveConnection } = useLiveMonitoring(system.id);
  const locationDetection = useLocationDetection(locationProfile);
  const timeCtx = getTimeContext();

  const liveSoc = isLiveConnected && liveReading?.soc_percent !== null ? liveReading?.soc_percent ?? null : null;
  const knownSoc = liveSoc ?? manualSoc;
  const yesterdaySoc = getYesterdaySoc(history);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [convStage, setConvStage] = useState<ConvStage>("greeting");
  const [quickReplies, setQuickReplies] = useState<{ label: string; icon: string; value: string }[]>([]);
  const [extracted, setExtracted] = useState<ExtractedData>({
    soc: knownSoc ?? null,
    mood: null,
    portableDeployed: false,
    drivingToday: false,
    shorePower: false,
    struggleReason: null,
    confirmed: false,
  });
  const [briefing, setBriefing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showFallbackForm, setShowFallbackForm] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const msgIdRef = useRef(0);

  const nextId = () => `msg-${++msgIdRef.current}`;

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  }, []);

  const addWattMessage = useCallback((text: string, pills?: DataPill[]) => {
    setMessages((prev) => [...prev, {
      id: nextId(),
      role: "watt",
      text,
      timestamp: new Date(),
      pills,
    }]);
    scrollToBottom();
  }, [scrollToBottom]);

  const addUserMessage = useCallback((text: string, pills?: DataPill[]) => {
    setMessages((prev) => [...prev, {
      id: nextId(),
      role: "user",
      text,
      timestamp: new Date(),
      pills,
    }]);
    scrollToBottom();
  }, [scrollToBottom]);

  const simulateTyping = useCallback((delay = 800) => {
    setIsTyping(true);
    return new Promise<void>((resolve) => setTimeout(() => {
      setIsTyping(false);
      resolve();
    }, delay));
  }, []);

  // ── Greeting on mount ──────────────────────────────────────────────────────
  useEffect(() => {
    const systemName = system.name;
    const hasLive = isLiveConnected && liveSoc !== null;
    const socChange = formatSocChange(knownSoc ?? 0, yesterdaySoc);

    // Detect if previous check-in was bad (low SOC, struggling mood)
    const lastEntry = history.length > 0
      ? [...history].sort((a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime())[0]
      : null;
    const lastWasBad = lastEntry && lastEntry.soc_percent <= 30;
    const lastWasCritical = lastEntry && lastEntry.soc_percent <= 20;
    const lastSocVal = lastEntry?.soc_percent ?? null;

    // Was the last check-in yesterday (not today)?
    const lastWasYesterday = lastEntry ? (() => {
      const d = new Date(lastEntry.recorded_at);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      return d.toDateString() === yesterday.toDateString();
    })() : false;

    let openingLine = `${timeCtx.greeting}! How's ${systemName} doing?`;

    // Proactive follow-up if yesterday was bad
    if (lastWasBad && lastWasYesterday && lastSocVal !== null) {
      if (lastWasCritical) {
        openingLine = `Hey — yesterday ${systemName} was critically low at ${lastSocVal}%. That had me worried. How did it turn out overnight? Did you manage to get a charge in?`;
      } else {
        openingLine = `${timeCtx.greeting}! Yesterday ${systemName} was sitting at ${lastSocVal}% — not great. How's it looking today? Did things recover?`;
      }
    } else if (hasLive) {
      openingLine = `${timeCtx.greeting}! I can see ${systemName} is at ${liveSoc}% right now${socChange ? ` — ${socChange}` : ""}. How are things going?`;
    } else if (knownSoc !== null) {
      openingLine = `${timeCtx.greeting}! Last I heard, ${systemName} was at ${knownSoc}%${socChange ? ` — ${socChange}` : ""}. What's it sitting at now?`;
    }

    setTimeout(() => {
      setIsTyping(true);
      setTimeout(() => {
        setIsTyping(false);
        addWattMessage(openingLine);
        setConvStage("mood");
        setQuickReplies(timeCtx.period === "evening" || timeCtx.period === "night"
          ? QUICK_REPLIES_INITIAL_EVENING
          : QUICK_REPLIES_INITIAL);
      }, 900);
    }, 400);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Process user input ─────────────────────────────────────────────────────
  const processUserInput = useCallback(async (text: string) => {
    addUserMessage(text);
    setInput("");
    setQuickReplies([]);

    await simulateTyping(700 + Math.random() * 400);

    if (convStage === "mood") {
      const mood = parseMood(text);
      const socFromText = parseSOC(text);

      const newExtracted = { ...extracted, mood };
      if (socFromText !== null) newExtracted.soc = socFromText;
      setExtracted(newExtracted);

      const pills: DataPill[] = [];
      if (mood) pills.push({ key: "mood", label: "Mood", value: getMoodLabel(mood), color: getMoodColor(mood), icon: "ri-emotion-line" });
      if (socFromText !== null) pills.push({ key: "soc", label: "SOC", value: `${socFromText}%`, color: getSocColor(socFromText), icon: "ri-battery-2-charge-line" });

      if (pills.length > 0) {
        setMessages((prev) => {
          const updated = [...prev];
          const lastUser = [...updated].reverse().find((m) => m.role === "user");
          if (lastUser) lastUser.pills = pills;
          return updated;
        });
      }

      if (socFromText !== null) {
        // They gave us SOC already — skip to next relevant question
        const tone = getSocTone(socFromText, timeCtx.period);

        if (timeCtx.period === "evening" || timeCtx.period === "night") {
          addWattMessage(`${socFromText}% — ${tone} Are you on shore power tonight, or running off-grid?`);
          setConvStage("overnight");
          setQuickReplies(QUICK_REPLIES_OVERNIGHT);
        } else {
          if (mood === "struggling" || mood === "needs_attention") {
            addWattMessage(`${socFromText}% — ${tone} Are you driving today? That could help top things up.`);
          } else {
            addWattMessage(`${socFromText}% — ${tone} Are you planning to drive today?`);
          }
          setConvStage("driving");
          setQuickReplies(QUICK_REPLIES_DRIVING);
        }
      } else {
        // Need SOC
        if (mood === "struggling" || mood === "needs_attention") {
          addWattMessage("Ah, that's rough. What's your battery sitting at right now? Just the number is fine — like '13' or '85%'");
        } else if (mood === "loving_it") {
          addWattMessage("Love to hear it! What's your battery at? Just the number works.");
        } else {
          addWattMessage("Good to know. What's your battery sitting at? Just the number is fine.");
        }
        setConvStage("soc");
        setQuickReplies(QUICK_REPLIES_SOC);
      }
    } else if (convStage === "soc") {
      const soc = parseSOC(text);
      if (soc === null) {
        addWattMessage("I didn't catch that — just tell me the percentage. '13', '85%', or 'half' all work.");
        setQuickReplies(QUICK_REPLIES_SOC);
        return;
      }

      const newExtracted = { ...extracted, soc };
      setExtracted(newExtracted);

      setMessages((prev) => {
        const updated = [...prev];
        const lastUser = [...updated].reverse().find((m) => m.role === "user");
        if (lastUser) lastUser.pills = [{ key: "soc", label: "SOC", value: `${soc}%`, color: getSocColor(soc), icon: "ri-battery-2-charge-line" }];
        return updated;
      });

      const tone = getSocTone(soc, timeCtx.period);

      if (timeCtx.period === "evening" || timeCtx.period === "night") {
        addWattMessage(`${soc}% — ${tone} Are you on shore power tonight?`);
        setConvStage("overnight");
        setQuickReplies(QUICK_REPLIES_OVERNIGHT);
      } else {
        if (soc < 30) {
          addWattMessage(`${soc}% — ${tone} Are you driving today? Your alternator or DC-DC charger could help recover that.`);
        } else if (soc >= 80) {
          addWattMessage(`${soc}% — ${tone} Are you planning to drive today?`);
        } else {
          addWattMessage(`${soc}% — ${tone} Are you driving today?`);
        }
        setConvStage("driving");
        setQuickReplies(QUICK_REPLIES_DRIVING);
      }
    } else if (convStage === "driving") {
      const driving = parseDriving(text);
      const newExtracted = { ...extracted, drivingToday: driving ?? false };
      setExtracted(newExtracted);

      if (driving !== null) {
        setMessages((prev) => {
          const updated = [...prev];
          const lastUser = [...updated].reverse().find((m) => m.role === "user");
          if (lastUser) lastUser.pills = [{ key: "driving", label: "Driving", value: driving ? "Yes" : "No", color: "var(--color-warning)", icon: "ri-car-line" }];
          return updated;
        });
      }

      addWattMessage("Do you have any portable or blanket panels you could put out today?");
      setConvStage("portable");
      setQuickReplies(QUICK_REPLIES_PORTABLE);
    } else if (convStage === "overnight") {
      const shore = parseShorePower(text);
      const driving = parseDriving(text);
      const newExtracted = {
        ...extracted,
        shorePower: shore ?? false,
        drivingToday: driving ?? extracted.drivingToday,
      };
      setExtracted(newExtracted);

      if (shore !== null) {
        setMessages((prev) => {
          const updated = [...prev];
          const lastUser = [...updated].reverse().find((m) => m.role === "user");
          if (lastUser) lastUser.pills = [{ key: "shore", label: "Shore power", value: shore ? "Yes" : "No", color: "var(--color-success)", icon: "ri-plug-line" }];
          return updated;
        });
      }

      // Generate briefing for evening/night
      setConvStage("briefing");
      setQuickReplies([]);
      addWattMessage("Let me pull together your evening briefing...");

      await simulateTyping(1200);
      await generateBriefing(newExtracted);
    } else if (convStage === "portable") {
      const portable = parsePortable(text);
      const newExtracted = { ...extracted, portableDeployed: portable ?? false };
      setExtracted(newExtracted);

      if (portable !== null) {
        setMessages((prev) => {
          const updated = [...prev];
          const lastUser = [...updated].reverse().find((m) => m.role === "user");
          if (lastUser) lastUser.pills = [{ key: "portable", label: "Portables", value: portable ? "Deployed" : "Not deployed", color: "var(--color-warning)", icon: "ri-sun-line" }];
          return updated;
        });
      }

      // Generate briefing
      setConvStage("briefing");
      setQuickReplies([]);
      addWattMessage("Let me pull together your briefing...");

      await simulateTyping(1200);
      await generateBriefing(newExtracted);
    }
  }, [convStage, extracted, system, locationProfile, totalWh, meta, liveReading, liveConnection, timeCtx, addUserMessage, addWattMessage, simulateTyping]);

  const generateBriefing = useCallback(async (currentExtracted: ExtractedData) => {
    const ec = system.existingComponents;
    const avgSunHours = locationProfile?.avgSunHours ?? 5;
    const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
    const usable = ec.battery?.chemistry === "lifepo4" ? 0.90 : 0.50;
    const totalAh = ec.battery ? ec.battery.ah * ec.battery.qty : 0;
    const usableWh = totalAh * system.voltage * usable;
    const dailyYield = panelWatts * avgSunHours * 0.80;
    const netDaily = dailyYield - totalWh;
    const soc = currentExtracted.soc ?? knownSoc ?? 75;
    const endOfDaySoc = usableWh > 0 ? Math.min(100, Math.max(0, soc + (netDaily / usableWh) * 100)) : soc;

    // Build load-shedding context for Claude
    const highDrawLoads = (() => {
      try {
        const profiles = safeParseJson(localStorage.getItem("offgrid_load_profiles"), [] as Array<{ setupId: string; dcLoads: Array<{ label: string; watts: number; hoursPerDay: number; enabled: boolean; loadCycle?: number }>; acLoads: Array<{ label: string; watts: number; hoursPerDay: number; enabled: boolean; loadCycle?: number }> }>);
        const lp = profiles.find((p) => p.setupId === system.id);
        if (!lp) return [];
        const essentialKeywords = ["fridge", "freezer", "anchor", "bilge", "nav", "alarm", "security"];
        return [...lp.dcLoads, ...lp.acLoads]
          .filter((l) => l.enabled)
          .filter((l) => !essentialKeywords.some((k) => l.label.toLowerCase().includes(k)))
          .map((l) => ({ label: l.label, whPerDay: Math.round(l.watts * (l.loadCycle ?? 1) * l.hoursPerDay) }))
          .filter((l) => l.whPerDay > 50)
          .sort((a, b) => b.whPerDay - a.whPerDay)
          .slice(0, 5);
      } catch { return []; }
    })();

    const noChargeOptions = !currentExtracted.shorePower && !currentExtracted.drivingToday && !currentExtracted.portableDeployed;

    // Build solar enrichment for panel positioning advice
    const enrichment = buildBriefingSolarEnrichment(system, locationProfile, totalWh);

    const context = {
      greeting: timeCtx.greeting,
      systemName: system.name,
      systemType: meta.label,
      voltage: system.voltage,
      location: locationProfile?.locationName ?? null,
      avgSunHours,
      currentSoc: soc,
      endOfDaySocProjected: Math.round(endOfDaySoc),
      dailyYieldWh: Math.round(dailyYield),
      dailyLoadWh: Math.round(totalWh),
      netDailyWh: Math.round(netDaily),
      batteryAh: totalAh,
      batteryChemistry: ec.battery?.chemistry ?? null,
      panelWatts,
      hasPanels: panelWatts > 0,
      hasBattery: !!ec.battery,
      hasLoads: totalWh > 0,
      mood: currentExtracted.mood ?? "all_good",
      moodLabel: getMoodLabel(currentExtracted.mood),
      portableDeployed: currentExtracted.portableDeployed,
      drivingToday: currentExtracted.drivingToday,
      // IMPORTANT: shorePower is exactly what the user said — false means NO shore power
      shorePower: currentExtracted.shorePower,
      noChargeOptions,
      highDrawLoads,
      timePeriod: timeCtx.period,
      overnightRelevant: timeCtx.overnightRelevant,
      optimalTilt: locationProfile?.lat != null ? getOptimalTilt(locationProfile.lat) : null,
      optimalAzimuth: locationProfile?.lat != null ? getOptimalAzimuth(locationProfile.lat) : null,
      incompleteProfile: !locationProfile || !ec.battery || totalWh === 0,
      isFirstCheckIn: history.length <= 1,
      yesterdaySoc,
      arrivedAt: null,
      // CRITICAL INSTRUCTION for Claude: if shorePower is false, do NOT say the user has shore power
      systemInstruction: currentExtracted.shorePower === false
        ? "The user explicitly said they have NO shore power tonight. Do NOT mention shore power as a solution or say they will be fine because of shore power. Instead, focus on load management and what they can do without shore power."
        : undefined,
      liveMonitoring: liveReading ? {
        soc: liveReading.soc_percent,
        pvPower: liveReading.pv_power_w,
        dailyYield: liveReading.daily_yield_wh,
        isLive: liveReading.is_live,
        provider: liveConnection?.provider ?? null,
      } : null,
      // Solar positioning enrichment — enables panel deployment advice
      ...(enrichment ? {
        solarArrays: enrichment.solarArrays,
        tomorrowHourly: enrichment.tomorrowHourly,
        fixedRoofDailyWh: enrichment.fixedRoofDailyWh,
      } : {}),
    };

    try {
      const { data } = await supabase.functions.invoke("morning-briefing", { body: { context } });
      if (data?.briefing) {
        setBriefing(data.briefing as string);
        addWattMessage(data.briefing as string);
      } else {
        throw new Error("No briefing");
      }
    } catch {
      const fallback = generateFallbackBriefing(soc, endOfDaySoc, currentExtracted, netDaily, usableWh);
      setBriefing(fallback);
      addWattMessage(fallback);
    }

    setConvStage("done");
    setExtracted((prev) => ({ ...prev, confirmed: true }));
  }, [system, locationProfile, totalWh, meta, liveReading, liveConnection, timeCtx, knownSoc, history.length, yesterdaySoc, addWattMessage]);

  const generateFallbackBriefing = (soc: number, endOfDaySoc: number, currentExtracted: ExtractedData, netDaily: number, usableWh: number): string => {
    const isEvening = timeCtx.period === "evening" || timeCtx.period === "night";
    const ec = system.existingComponents;

    // Build load-shedding advice from actual loads
    const buildLoadSheddingAdvice = (): string => {
      const lp = (() => {
        try {
          const profiles = safeParseJson(localStorage.getItem("offgrid_load_profiles"), [] as Array<{ setupId: string; dcLoads: Array<{ label: string; watts: number; hoursPerDay: number; enabled: boolean; loadCycle?: number }>; acLoads: Array<{ label: string; watts: number; hoursPerDay: number; enabled: boolean; loadCycle?: number }> }>);
          return profiles.find((p) => p.setupId === system.id) ?? null;
        } catch { return null; }
      })();

      if (!lp) return "";

      // Find high-draw optional loads (not fridge, not essential)
      const essentialKeywords = ["fridge", "freezer", "anchor", "bilge", "nav", "alarm", "security"];
      const highDrawLoads = [...lp.dcLoads, ...lp.acLoads]
        .filter((l) => l.enabled)
        .filter((l) => !essentialKeywords.some((k) => l.label.toLowerCase().includes(k)))
        .map((l) => ({ ...l, effectiveWh: l.watts * (l.loadCycle ?? 1) * l.hoursPerDay }))
        .filter((l) => l.effectiveWh > 50)
        .sort((a, b) => b.effectiveWh - a.effectiveWh)
        .slice(0, 3);

      if (highDrawLoads.length === 0) return "";
      const names = highDrawLoads.map((l) => l.label).join(", ");
      return ` Tonight, consider skipping or reducing: ${names}. That could save you ${Math.round(highDrawLoads.reduce((s, l) => s + l.effectiveWh, 0))}Wh.`;
    };

    if (isEvening) {
      const noChargeOptions = !currentExtracted.shorePower && !currentExtracted.drivingToday;

      if (soc <= 20) {
        if (currentExtracted.shorePower) {
          return `You're at ${soc}% with shore power connected — that's the right call. Keep it plugged in overnight and check again in the morning.`;
        }
        // Critical + no shore + not driving = load shedding is the only option
        const advice = buildLoadSheddingAdvice();
        return `You're at ${soc}% with no shore power and no charge coming in tonight. That's critical — you need to cut your loads right now.${advice} Anything non-essential should be off. Fridge stays on, everything else is optional.`;
      }

      if (soc <= 40) {
        if (currentExtracted.shorePower) {
          return `You're at ${soc}% with shore power — you'll be fine overnight. Good call.`;
        }
        if (noChargeOptions) {
          const advice = buildLoadSheddingAdvice();
          return `You're at ${soc}% with no shore power and no drive planned. That's tight for overnight.${advice} Be smart about what you run tonight.`;
        }
        return `You're at ${soc}% running off-grid tonight. Keep an eye on it. If you have shore power available, it might be worth plugging in.`;
      }

      return `You're at ${soc}% — comfortable for overnight. ${currentExtracted.shorePower ? "Shore power connected, so you're all set." : "Running off-grid, but you've got enough buffer."}`;
    }

    // Morning / afternoon
    const noChargeOptions = !currentExtracted.shorePower && !currentExtracted.drivingToday && !currentExtracted.portableDeployed;
    const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
    const avgSunHours = locationProfile?.avgSunHours ?? 5;
    const hasSolar = panelWatts > 0 && avgSunHours > 2;

    if (endOfDaySoc >= 70) {
      return `You're at ${soc}% and looking good — solar should cover your loads today with ${Math.round(Math.abs(netDaily))}Wh to spare. ${currentExtracted.portableDeployed ? "Good call getting those portables out." : ""}`;
    }

    if (noChargeOptions && !hasSolar && soc <= 50) {
      const advice = buildLoadSheddingAdvice();
      return `Battery at ${soc}% with no solar, no shore power, and no drive planned. You're running on reserves today.${advice} The less you draw, the longer you'll last.`;
    }

    return `Battery at ${soc}% with a ${Math.round(Math.abs(netDaily))}Wh shortfall projected. ${currentExtracted.drivingToday ? "Driving will help — make sure your isolator is on." : "Consider shore power or a drive tonight."}`;
  };

  const handleSend = useCallback(() => {
    const text = input.trim();
    if (!text || isTyping) return;
    processUserInput(text);
  }, [input, isTyping, processUserInput]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const handleSave = useCallback(async () => {
    if (!userId) { onClose(); return; }
    setSaving(true);

    const soc = extracted.soc ?? knownSoc ?? 75;
    const ec = system.existingComponents;
    const avgSunHours = locationProfile?.avgSunHours ?? 5;
    const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
    const usable = ec.battery?.chemistry === "lifepo4" ? 0.90 : 0.50;
    const totalAh = ec.battery ? ec.battery.ah * ec.battery.qty : 0;
    const usableWh = totalAh * system.voltage * usable;
    const dailyYield = panelWatts * avgSunHours * 0.80;
    const netDaily = dailyYield - totalWh;
    const endOfDaySoc = usableWh > 0 ? Math.min(100, Math.max(0, soc + (netDaily / usableWh) * 100)) : soc;

    const notesParts = [
      extracted.mood ? `Mood: ${getMoodLabel(extracted.mood)}` : null,
      extracted.struggleReason ? `Struggle: ${extracted.struggleReason}` : null,
    ].filter(Boolean);

    const ok = await saveCheckIn({
      system_id: system.id,
      user_id: userId,
      soc_percent: soc,
      portable_panels_deployed: extracted.portableDeployed,
      drove_today: extracted.drivingToday,
      shore_power_last_night: extracted.shorePower,
      end_of_day_soc_predicted: Math.round(endOfDaySoc * 10) / 10,
      notes: notesParts.length > 0 ? notesParts.join(" | ") : undefined,
    });

    setSaving(false);
    if (ok) {
      setSaved(true);
      setTimeout(() => {
        onSaved();
        onClose();
      }, 800);
    }
  }, [userId, extracted, system, locationProfile, totalWh, knownSoc, saveCheckIn, onSaved, onClose]);

  const handleBackdrop = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  }, [onClose]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "color-mix(in srgb, #000 45%, transparent)", backdropFilter: "blur(8px)" }}
      onClick={handleBackdrop}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl overflow-hidden flex flex-col"
        style={{
          background: "rgba(255,255,255,0.85)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.6)",
          boxShadow: "0 24px 80px color-mix(in srgb, #000 15%, transparent), 0 0 0 1px rgba(255,255,255,0.3)",
          maxHeight: "88vh",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div
          className="flex items-center justify-between px-5 py-4 flex-shrink-0"
          style={{ borderBottom: "1px solid color-mix(in srgb, #000 6%, transparent)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl"
              style={{ background: `${accent}15` }}
            >
              <i className={`${meta.icon} text-base`} style={{ color: accent }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>{system.name}</p>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
                <p className="text-[10px]" style={{ color: "#6b7c6e" }}>
                  {isLiveConnected && liveConnection
                    ? `Live · ${PROVIDER_META[liveConnection.provider]?.label ?? "Monitoring"}`
                    : "Daily check-in"
                  }
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Mini SOC preview */}
            {extracted.soc !== null && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                style={{
                  background: `${getSocColor(extracted.soc)}12`,
                  border: `1px solid ${getSocColor(extracted.soc)}25`,
                }}
              >
                <i className="ri-battery-2-charge-line text-[10px]" style={{ color: getSocColor(extracted.soc) }} />
                <span className="text-[10px] font-bold" style={{ color: getSocColor(extracted.soc) }}>
                  {extracted.soc}%
                </span>
              </div>
            )}
            <button
              onClick={() => setShowFallbackForm(true)}
              className="text-[10px] font-semibold cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-lg transition-all"
              style={{ color: "#9aab9d", background: "color-mix(in srgb, #000 4%, transparent)" }}
              title="Switch to form mode"
            >
              Use form
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer transition-all"
              style={{ background: "color-mix(in srgb, #000 5%, transparent)", color: "#6b7c6e" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 8%, transparent)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 5%, transparent)"; }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        {/* ── Messages ── */}
        <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4">
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} accent={accent} />
          ))}

          {isTyping && <TypingIndicator accent={accent} />}

          {/* Panel tip card */}
          {convStage === "done" && briefing && timeCtx.solarRelevant && (
            <PanelTipCard locationProfile={locationProfile} accent={accent} />
          )}

          {/* Panel positioner deep link when solar is relevant */}
          {convStage === "done" && briefing && timeCtx.solarRelevant && locationProfile?.lat && (
            <button
              onClick={() => navigate(`/panel-positioner?lat=${locationProfile.lat}&lon=${locationProfile.lon ?? 0}`)}
              className="mx-1 flex items-center gap-2.5 px-4 py-3 rounded-2xl cursor-pointer transition-all w-full text-left"
              style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
                <i className="ri-compass-3-line text-sm" style={{ color: accent }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: accent }}>Open Panel Positioner</p>
                <p className="text-[10px]" style={{ color: "#9aab9d" }}>Live compass + tilt guide for exact panel placement</p>
              </div>
              <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: `${accent}60` }} />
            </button>
          )}

          {/* Data summary when done */}
          {convStage === "done" && (
            <div className="flex flex-wrap gap-1.5 px-1">
              {extracted.soc !== null && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ background: `${getSocColor(extracted.soc)}12`, border: `1px solid ${getSocColor(extracted.soc)}25`, color: getSocColor(extracted.soc) }}>
                  <i className="ri-battery-2-charge-line text-[9px]" />
                  {extracted.soc}% now
                </div>
              )}
              {extracted.mood && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ background: `${getMoodColor(extracted.mood)}12`, border: `1px solid ${getMoodColor(extracted.mood)}25`, color: getMoodColor(extracted.mood) }}>
                  <i className="ri-emotion-line text-[9px]" />
                  {getMoodLabel(extracted.mood)}
                </div>
              )}
              {extracted.drivingToday && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ background: "rgba(249,115,22,0.10)", border: "1px solid rgba(249,115,22,0.20)", color: "var(--color-warning)" }}>
                  <i className="ri-car-line text-[9px]" />
                  Driving today
                </div>
              )}
              {extracted.shorePower && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ background: "rgba(34,197,94,0.10)", border: "1px solid rgba(34,197,94,0.20)", color: "var(--color-success)" }}>
                  <i className="ri-plug-line text-[9px]" />
                  Shore power
                </div>
              )}
              {extracted.portableDeployed && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ background: "rgba(249,115,22,0.10)", border: "1px solid rgba(249,115,22,0.20)", color: "var(--color-warning)" }}>
                  <i className="ri-sun-line text-[9px]" />
                  Portables out
                </div>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ── Quick Replies ── */}
        {quickReplies.length > 0 && !isTyping && (
          <div className="px-4 pb-3 flex-shrink-0">
            <QuickReplies replies={quickReplies} onSelect={processUserInput} accent={accent} />
          </div>
        )}

        {/* ── Input ── */}
        {convStage !== "done" ? (
          <div
            className="px-4 py-3 flex-shrink-0 flex items-center gap-2"
            style={{ borderTop: "1px solid color-mix(in srgb, #000 6%, transparent)" }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2.5 rounded-full text-sm outline-none transition-all"
              style={{
                background: "color-mix(in srgb, #000 4%, transparent)",
                color: "#1c2b1e",
                border: "1px solid color-mix(in srgb, #000 8%, transparent)",
              }}
              onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${accent}40`; (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 2%, transparent)"; }}
              onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "color-mix(in srgb, #000 8%, transparent)"; (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, #000 4%, transparent)"; }}
              disabled={isTyping}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              className="w-10 h-10 flex items-center justify-center rounded-full cursor-pointer transition-all flex-shrink-0 disabled:opacity-40"
              style={{ background: accent, color: "white" }}
              onMouseEnter={(e) => { if (input.trim() && !isTyping) (e.currentTarget as HTMLElement).style.transform = "scale(1.05)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.transform = "scale(1)"; }}
            >
              <i className="ri-send-plane-fill text-sm" />
            </button>
          </div>
        ) : (
          /* ── Save button ── */
          <div
            className="px-4 py-4 flex-shrink-0"
            style={{ borderTop: "1px solid color-mix(in srgb, #000 6%, transparent)" }}
          >
            {userId ? (
              <button
                onClick={handleSave}
                disabled={saving || saved}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-70"
                style={{
                  background: saved ? "var(--color-success)" : accent,
                  color: "white",
                  boxShadow: saved ? "0 4px 16px rgba(34,197,94,0.3)" : "none",
                }}
              >
                {saved ? (
                  <><i className="ri-check-line text-sm" />Saved!</>
                ) : saving ? (
                  <><i className="ri-loader-4-line animate-spin text-sm" />Saving...</>
                ) : (
                  <><i className="ri-save-line text-sm" />Save Check-In</>
                )}
              </button>
            ) : (
              <button
                onClick={onClose}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap"
                style={{ background: accent, color: "white" }}
              >
                <i className="ri-arrow-right-line text-sm" />
                Done
              </button>
            )}
            <p className="text-[10px] text-center mt-2" style={{ color: "#a0b0a4" }}>
              You can update your SOC any time from the dashboard
            </p>
          </div>
        )}
      </div>

      {/* Fallback form modal */}
      {showFallbackForm && (
        <div className="absolute inset-0 z-10" onClick={() => setShowFallbackForm(false)}>
          <div className="flex items-center justify-center h-full p-4" onClick={(e) => e.stopPropagation()}>
            <div
              className="rounded-2xl p-6 max-w-sm w-full text-center"
              style={{
                background: "rgba(255,255,255,0.9)",
                backdropFilter: "blur(16px)",
                border: "1px solid rgba(255,255,255,0.6)",
                boxShadow: "0 16px 48px color-mix(in srgb, #000 12%, transparent)",
              }}
            >
              <i className="ri-information-line text-2xl mb-3 block" style={{ color: accent }} />
              <p className="text-sm font-bold mb-2" style={{ color: "#1c2b1e" }}>Switch to form mode?</p>
              <p className="text-xs mb-4" style={{ color: "#6b7c6e" }}>The classic check-in form is still available. Close this and reopen to use it.</p>
              <button onClick={() => setShowFallbackForm(false)} className="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer" style={{ background: `${accent}15`, color: accent }}>
                Stay in chat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
