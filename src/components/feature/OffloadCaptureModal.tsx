import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import FadeIn from "@/components/base/FadeIn";
import FeatureIntroModal, { hasSeenFeatureIntro } from "@/components/feature/FeatureIntroModal";

import { useOffloadCount, broadcastOffloadCountUpdate } from "@/hooks/useOffloadCount";
import {
  loadInbox,
  saveInbox,
  saveGTDItemToCloud,
  type GTDItem,
  type CaptureType,
  type ProcessDest,
  type GTDStatus,
} from "@/lib/gtdItems";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useBrandPreferences } from "@/hooks/useBrandPreferences";

// ── AI classification via edge function ─────────────────────────────────────

interface AIClassification {
  type: CaptureType;
  dest: ProcessDest | null;
  confidence: "high" | "medium" | "low";
  suggestedRigId: string | null;
  suggestedRigName: string | null;
  reasoning: string;
}

interface PlatformContext {
  brandPreferences?: string[];
  existingComponents?: string[];
  upcomingTrips?: { destination?: string; startDate?: string }[];
  healthCheckItems?: { label: string; status: string }[];
  socPercent?: number | null;
  weatherSummary?: string | null;
}

async function classifyWithAI(
  text: string,
  activeRig: { id: string; name: string; type?: string } | null,
  allRigs: { id: string; name: string; type?: string }[],
  recentItems: { text: string; system_id?: string }[],
  platformCtx: PlatformContext = {}
): Promise<AIClassification> {
  try {
    const { data, error } = await supabase.functions.invoke("offload-classify", {
      body: {
        text,
        activeRig: activeRig ? { id: activeRig.id, name: activeRig.name, type: activeRig.type } : null,
        allRigs: allRigs.map((r) => ({ id: r.id, name: r.name, type: r.type })),
        recentItems: recentItems.slice(0, 10),
        ...platformCtx,
      },
    });
    if (error || !data?.result) {
      console.warn("[OffloadCapture] AI classify failed, falling back:", error);
      return fallbackClassify(text);
    }
    return data.result as AIClassification;
  } catch (err) {
    console.warn("[OffloadCapture] AI classify error, falling back:", err);
    return fallbackClassify(text);
  }
}

/** Fallback regex-based classification when AI is unavailable */
function fallbackClassify(text: string): AIClassification {
  const t = text.toLowerCase().trim();

  // Part / shopping
  if (/\b(buy|order|purchase|get a|need a|need to get|pick up|grab)\b/.test(t)) {
    return { type: "part", dest: "shopping", confidence: "high", suggestedRigId: null, suggestedRigName: null, reasoning: "Contains purchase keywords" };
  }

  // Question
  if (t.endsWith("?") || /^(why|how|what|when|where|which|is it|does it|can i|should i|will it|would it)\b/.test(t)) {
    return { type: "question", dest: "watt", confidence: "high", suggestedRigId: null, suggestedRigName: null, reasoning: "Ends with question mark or starts with question word" };
  }

  // Waiting for
  if (/\b(waiting|waiting for|ordered|asked|requested|pending|chasing|following up)\b/.test(t)) {
    return { type: "task", dest: "waiting", confidence: "high", suggestedRigId: null, suggestedRigName: null, reasoning: "Contains waiting keywords" };
  }

  // Someday
  if (/\b(someday|one day|eventually|future|later|when i|would be cool|might|could add)\b/.test(t)) {
    return { type: "idea", dest: "someday", confidence: "high", suggestedRigId: null, suggestedRigName: null, reasoning: "Contains future-oriented keywords" };
  }

  // Idea
  if (/\b(idea|what if|maybe|consider|think about|could|might want to)\b/.test(t)) {
    return { type: "idea", dest: null, confidence: "medium", suggestedRigId: null, suggestedRigName: null, reasoning: "Contains idea keywords" };
  }

  // Decision
  if (/\b(decide|decision|choose|vs|versus|or|which one|should i go with)\b/.test(t)) {
    return { type: "decision", dest: null, confidence: "medium", suggestedRigId: null, suggestedRigName: null, reasoning: "Contains decision keywords" };
  }

  // Note
  if (/\b(note|remember|fyi|reminder|don.t forget|keep in mind|setting|configured|set to)\b/.test(t)) {
    return { type: "note", dest: null, confidence: "medium", suggestedRigId: null, suggestedRigName: null, reasoning: "Contains note keywords" };
  }

  return { type: "task", dest: null, confidence: "low", suggestedRigId: null, suggestedRigName: null, reasoning: "Default task classification" };
}

// ── Type & destination metadata (shared with OffloadPage) ──────────────────
const TYPE_META: Record<CaptureType, { icon: string; color: string; label: string }> = {
  task:     { icon: "ri-checkbox-circle-line", color: "var(--color-success)",  label: "Task" },
  idea:     { icon: "ri-lightbulb-line",       color: "var(--color-warning)",  label: "Idea" },
  question: { icon: "ri-question-line",         color: "#0891b2",  label: "Question" },
  part:     { icon: "ri-shopping-cart-line",    color: "#8b5cf6",  label: "Part to buy" },
  note:     { icon: "ri-sticky-note-line",      color: "#e8a020",  label: "Note" },
  decision: { icon: "ri-scales-3-line",         color: "var(--color-danger)",  label: "Decision" },
};

const DEST_META: Record<ProcessDest, { icon: string; label: string; color: string }> = {
  project:     { icon: "ri-kanban-view-2",        label: "Project",       color: "var(--color-success)" },
  journal:     { icon: "ri-book-open-line",        label: "Journal",      color: "#8b5cf6" },
  watt:        { icon: "ri-robot-line",            label: "Ask Watt",             color: "#1a5c3a" },
  shopping:    { icon: "ri-shopping-cart-line",    label: "Shopping",        color: "var(--color-warning)" },
  community:   { icon: "ri-group-line",            label: "Community",    color: "#0891b2" },
  maintenance: { icon: "ri-tools-line",            label: "Maintenance",   color: "#6366f1" },
  waiting:     { icon: "ri-time-line",             label: "Waiting",          color: "#e8a020" },
  someday:     { icon: "ri-archive-line",          label: "Someday",          color: "#a0a89e" },
  dismiss:     { icon: "ri-delete-bin-line",       label: "Discard",              color: "#c0c8be" },
};

// ── Smart pill generation (deterministic, contextual, cached) ───────────────

interface PillSuggestion {
  text: string;
  priority: number; // higher = more relevant, shown first
  category: string;
}

function generateSmartPills(
  components: Record<string, { label?: string; name?: string } | null>,
  socPercent: number | null,
  upcomingTrip: { destination?: string; startDate?: string; daysUntil: number } | null,
  brand: string,
  hasLoads: boolean
): PillSuggestion[] {
  const pills: PillSuggestion[] = [];

  // Detect what they have
  const hasBattery = !!components.battery || !!components.battery_bank || !!components.one_core;
  const hasShunt = !!components.shunt || !!components.battery_monitor || !!components.smart_shunt || !!components.bmv;
  const hasSolar = !!components.solar || !!components.solar_panel || !!components.solar_blanket || !!components.panels;
  const hasSolarBlanket = !!components.solar_blanket;
  const hasInverter = !!components.inverter || !!components.inverter_charger;
  const hasDcDc = !!components.dc_dc || !!components.dc_dc_charger || !!components.dcdc;
  const hasMppt = !!components.mppt || !!components.charge_controller;
  const hasAlternator = !!components.alternator || !!components.vehicle;
  const hasWater = !!components.water_pump || !!components.water_tank;
  const hasFridge = !!components.fridge || !!components.refrigerator;
  const hasLights = !!components.lights || !!components.led_strip;

  // ── ALWAYS relevant (high priority base suggestions) ──
  pills.push({ text: "What gauge cable for 60A at 4m?", priority: 80, category: "electrical" });

  // ── SOC-aware (highest priority when battery exists) ──
  if (hasBattery && socPercent !== null) {
    if (socPercent < 30) {
      if (hasSolarBlanket) {
        pills.push({ text: `Deploy solar blanket — SOC at ${Math.round(socPercent)}%`, priority: 100, category: "soc" });
      }
      if (hasSolar) {
        pills.push({ text: `Check solar output — SOC at ${Math.round(socPercent)}%`, priority: 95, category: "soc" });
      }
      pills.push({ text: `SOC is critically low at ${Math.round(socPercent)}% — find charge source`, priority: 98, category: "soc" });
    } else if (socPercent < 60) {
      if (hasSolarBlanket) {
        pills.push({ text: `Deploy solar blanket — SOC at ${Math.round(socPercent)}%`, priority: 92, category: "soc" });
      } else if (hasSolar) {
        pills.push({ text: `SOC at ${Math.round(socPercent)}% — check solar output`, priority: 88, category: "soc" });
      } else {
        pills.push({ text: `SOC at ${Math.round(socPercent)}% — need to charge`, priority: 85, category: "soc" });
      }
    } else if (socPercent > 90) {
      if (hasSolar) {
        pills.push({ text: "Clean solar panels — getting good sun", priority: 75, category: "maintenance" });
      }
      if (hasBattery) {
        pills.push({ text: "Check battery balance — SOC at full charge", priority: 70, category: "maintenance" });
      }
    }
  }

  // ── Battery maintenance (only if they have a battery) ──
  if (hasBattery) {
    pills.push({ text: "Need to torque the battery terminals", priority: 78, category: "maintenance" });
    pills.push({ text: "Check battery terminal corrosion", priority: 65, category: "maintenance" });
  }

  // ── Upcoming trip (high priority) ──
  if (upcomingTrip?.destination) {
    if (upcomingTrip.daysUntil <= 3) {
      pills.push({ text: `Check pack list for ${upcomingTrip.destination} trip`, priority: 96, category: "trip" });
      pills.push({ text: `Charge batteries before ${upcomingTrip.destination}`, priority: 94, category: "trip" });
    } else if (upcomingTrip.daysUntil <= 14) {
      pills.push({ text: `Check pack list for ${upcomingTrip.destination} trip`, priority: 90, category: "trip" });
      pills.push({ text: `Plan charging for ${upcomingTrip.destination}`, priority: 82, category: "trip" });
    } else {
      pills.push({ text: `Plan charging for ${upcomingTrip.destination}`, priority: 72, category: "trip" });
    }
  }

  // ── Shopping — ONLY if they DON'T have the component ──
  if (!hasShunt && hasBattery) {
    pills.push({ text: `Buy a ${brand} battery monitor`, priority: 84, category: "shopping" });
  } else if (hasShunt) {
    pills.push({ text: "Calibrate shunt readings", priority: 66, category: "maintenance" });
  }

  if (hasBattery && !hasDcDc && hasAlternator) {
    pills.push({ text: "Research DC-DC charger options for vehicle charging", priority: 83, category: "shopping" });
  }

  if (!hasSolar && hasBattery) {
    pills.push({ text: "Add solar panels to the build", priority: 81, category: "shopping" });
  }

  if (!hasMppt && hasSolar) {
    pills.push({ text: `Buy a ${brand} MPPT charge controller`, priority: 80, category: "shopping" });
  }

  if (!hasInverter && hasBattery) {
    pills.push({ text: "Add an inverter for 240V appliances", priority: 77, category: "shopping" });
  }

  if (!hasWater && hasBattery) {
    pills.push({ text: "Add a water pump to the build", priority: 60, category: "shopping" });
  }

  if (!hasFridge && hasBattery && hasSolar) {
    pills.push({ text: "Research 12V fridge options", priority: 58, category: "shopping" });
  }

  // ── Existing component maintenance (only if they HAVE it) ──
  if (hasSolar) {
    pills.push({ text: "Inspect solar panel mounting brackets", priority: 67, category: "maintenance" });
    pills.push({ text: "Check solar cable gland seal", priority: 64, category: "maintenance" });
  }
  if (hasDcDc) {
    pills.push({ text: "Check DC-DC charger fuse and connections", priority: 68, category: "maintenance" });
  }
  if (hasInverter) {
    pills.push({ text: "Test inverter transfer switch", priority: 63, category: "maintenance" });
  }
  if (hasLights) {
    pills.push({ text: "Check all LED strip connections for voltage drop", priority: 62, category: "maintenance" });
  }

  // ── Future / Someday ideas (only if they have a base system) ──
  if (hasBattery && hasSolar) {
    pills.push({ text: "Add a second battery bank someday", priority: 55, category: "idea" });
    pills.push({ text: "Upgrade to lithium battery when budget allows", priority: 54, category: "idea" });
  }
  if (hasBattery && !hasSolarBlanket && hasSolar) {
    pills.push({ text: "Add a portable solar blanket for cloudy days", priority: 56, category: "idea" });
  }

  // ── No-rig suggestions (if they don't have much yet) ──
  if (!hasBattery && !hasSolar) {
    pills.push({ text: "Start with battery and solar as foundation", priority: 79, category: "guide" });
  }

  // ── Electrical questions (always useful) ──
  if (hasBattery) {
    pills.push({ text: "Check battery C-rate for my loads", priority: 71, category: "electrical" });
    pills.push({ text: "Review fuse sizing for all cable runs", priority: 69, category: "electrical" });
  }
  if (hasInverter) {
    pills.push({ text: "Calculate inverter surge capacity for my appliances", priority: 61, category: "electrical" });
  }

  return pills;
}

// ── Modal state machine ─────────────────────────────────────────────────────
type ModalPhase = "intro" | "input" | "classifying" | "confirm" | "done" | "first-capture";

interface CaptureDraft {
  text: string;
  aiClassification: AIClassification;
  selectedType: CaptureType;
  selectedDest?: ProcessDest;
  systemId?: string;
  reasoning?: string;
}

interface OffloadCaptureModalProps {
  open: boolean;
  onClose: () => void;
}

const FIRST_CAPTURE_KEY = "offgrid_first_capture_done";

function hasDoneFirstCapture(): boolean {
  try { return localStorage.getItem(FIRST_CAPTURE_KEY) === "1"; }
  catch { return false; }
}

function markFirstCaptureDone(): void {
  try { localStorage.setItem(FIRST_CAPTURE_KEY, "1"); }
  catch { /* ignore */ }
}

export default function OffloadCaptureModal({ open, onClose }: OffloadCaptureModalProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { activeRig, allRigs } = useActiveRig();
  const { preferredBrands } = useBrandPreferences();
  const breakdown = useOffloadCount();
  const captureCount = breakdown.inbox;
  const totalCount = breakdown.total;
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [phase, setPhase] = useState<ModalPhase>("input");
  const [showIntro, setShowIntro] = useState(false);
  const [introChecked, setIntroChecked] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<CaptureDraft | null>(null);
  const [isFirstCapture, setIsFirstCapture] = useState(false);
  // Platform context for smart pills
  const [platformContext, setPlatformContext] = useState<{
    components: Record<string, { label?: string; name?: string } | null>;
    socPercent: number | null;
    upcomingTrip: { destination?: string; startDate?: string; daysUntil: number } | null;
    brand: string;
    hasLoads: boolean;
  }>({
    components: {},
    socPercent: null,
    upcomingTrip: null,
    brand: "",
    hasLoads: false,
  });

  // ── Load platform context once when modal opens (cached by rig + user) ──
  useEffect(() => {
    if (!open || !user?.id) return;
    let cancelled = false;
    const loadContext = async () => {
      try {
        let components: Record<string, { label?: string; name?: string } | null> = {};
        let socPercent: number | null = null;
        let upcomingTrip: { destination?: string; startDate?: string; daysUntil: number } | null = null;
        let hasLoads = false;

        // Load rig components
        if (activeRig?.id) {
          const { data: sysData } = await supabase
            .from("saved_systems")
            .select("existing_components")
            .eq("id", activeRig.id)
            .maybeSingle();
          if (sysData?.existing_components) {
            components = sysData.existing_components as Record<string, { label?: string; name?: string } | null>;
          }
        }

        // Load latest SOC from monitoring
        if (activeRig?.id) {
          const { data: monData } = await supabase
            .from("monitoring_readings")
            .select("soc_percent")
            .eq("system_id", activeRig.id)
            .order("timestamp", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (monData?.soc_percent != null) {
            socPercent = monData.soc_percent as number;
          }
        }

        // Load upcoming trip
        const { data: tripData } = await supabase
          .from("trips")
          .select("destination, start_date")
          .eq("user_id", user.id)
          .gte("start_date", new Date().toISOString().split("T")[0])
          .order("start_date", { ascending: true })
          .limit(1)
          .maybeSingle();
        if (tripData) {
          const daysUntil = Math.ceil((new Date(tripData.start_date as string).getTime() - Date.now()) / 86400000);
          upcomingTrip = {
            destination: tripData.destination as string,
            startDate: tripData.start_date as string,
            daysUntil,
          };
        }

        // Check if user has loads entered
        if (activeRig?.id) {
          const { data: loadData } = await supabase
            .from("load_profiles")
            .select("id")
            .eq("system_id", activeRig.id)
            .limit(1)
            .maybeSingle();
          hasLoads = !!loadData;
        }

        const brand = preferredBrands.includes("renogy") ? "Renogy" : preferredBrands.includes("victron") ? "Victron" : preferredBrands.includes("redarc") ? "Redarc" : preferredBrands.includes("enerdrive") ? "Enerdrive" : "Bluetooth";

        if (!cancelled) {
          setPlatformContext({ components, socPercent, upcomingTrip, brand, hasLoads });
        }
      } catch {
        // Fallback to empty context — pills will still work with defaults
      }
    };
    loadContext();
    return () => { cancelled = true; };
  }, [open, user?.id, activeRig?.id, preferredBrands]);

  // ── Generate pills deterministically from context (stable, no random) ──
  const smartPills = useMemo(() => {
    const allPills = generateSmartPills(
      platformContext.components,
      platformContext.socPercent,
      platformContext.upcomingTrip,
      platformContext.brand,
      platformContext.hasLoads
    );
    // Sort by priority descending, take top 4
    const sorted = allPills.sort((a, b) => b.priority - a.priority);
    return sorted.slice(0, 4).map((p) => p.text);
  }, [platformContext]);

  // Check for intro and existing items when modal opens
  useEffect(() => {
    if (open && !introChecked) {
      setIntroChecked(true);
      if (!hasSeenFeatureIntro("offload")) {
        setShowIntro(true);
        setPhase("intro");
      } else {
        setPhase("input");
        checkExistingItems();
      }
    }
    if (!open) {
      setIntroChecked(false);
      setShowIntro(false);
      setText("");
      setDraft(null);
      setPhase("input");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, introChecked]);

  // Focus input when entering input phase
  useEffect(() => {
    if (open && phase === "input") {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open, phase]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (phase === "confirm" || phase === "done" || phase === "first-capture") {
          setPhase("input");
          setDraft(null);
          setText("");
        } else {
          onClose();
        }
      }
      if (e.key === "Enter" && !e.shiftKey && text.trim() && phase === "input") {
        e.preventDefault();
        handleSubmit();
      }
    };
    if (open) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, phase, text, onClose]);

  const checkExistingItems = async () => {
    try {
      const items = await loadInbox(user?.id ?? null);
      setIsFirstCapture(items.length === 0);
    } catch {
      setIsFirstCapture(false);
    }
  };

  const handleSubmit = useCallback(async () => {
    if (!text.trim()) return;
    const trimmed = text.trim();

    setPhase("classifying");

    // Load recent items for context
    let recentItems: { text: string; system_id?: string }[] = [];
    try {
      const inbox = await loadInbox(user?.id ?? null);
      recentItems = inbox.slice(0, 10).map((i) => ({ text: i.text, system_id: i.system_id }));
    } catch { /* ignore */ }

    // Gather platform context for smart classification
    let platformCtx: PlatformContext = {};
    try {
      // Brand prefs
      if (preferredBrands.length > 0) {
        platformCtx.brandPreferences = preferredBrands;
      }

      // Existing components from active rig
      if (activeRig?.id && user?.id) {
        const { data: sysData } = await supabase
          .from("saved_systems")
          .select("existing_components")
          .eq("id", activeRig.id)
          .maybeSingle();
        if (sysData?.existing_components) {
          const ec = sysData.existing_components as Record<string, { label?: string; name?: string } | null>;
          const componentLabels = Object.entries(ec)
            .filter(([, v]) => v != null)
            .map(([k, v]) => v?.label ?? v?.name ?? k);
          if (componentLabels.length > 0) platformCtx.existingComponents = componentLabels;
        }
      }

      // Upcoming trips
      if (user?.id) {
        const { data: tripData } = await supabase
          .from("trips")
          .select("destination, start_date")
          .eq("user_id", user.id)
          .gte("start_date", new Date().toISOString().split("T")[0])
          .order("start_date", { ascending: true })
          .limit(3);
        if (tripData && tripData.length > 0) {
          platformCtx.upcomingTrips = tripData.map((t) => ({
            destination: t.destination as string,
            startDate: t.start_date as string,
          }));
        }
      }
    } catch {
      // Platform context is best-effort, don't block classification
    }

    // Call real AI classifier
    const aiResult = await classifyWithAI(
      trimmed,
      activeRig ? { id: activeRig.id, name: activeRig.name || "My Rig", type: activeRig.type } : null,
      allRigs.map((r) => ({ id: r.id, name: r.name || "Rig", type: r.type })),
      recentItems,
      platformCtx
    );

    // Use AI's rig suggestion if available, otherwise fall back to active rig
    const detectedRigId = aiResult.suggestedRigId || activeRig?.id || undefined;

    setDraft({
      text: trimmed,
      aiClassification: aiResult,
      selectedType: aiResult.type,
      selectedDest: aiResult.dest ?? undefined,
      systemId: detectedRigId,
      reasoning: aiResult.reasoning,
    });

    setPhase("confirm");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, activeRig, allRigs, user?.id, preferredBrands]);

  const handleFile = useCallback(async () => {
    if (!draft) return;
    const { text: draftText, selectedType, selectedDest, systemId } = draft;

    const status: GTDStatus = selectedDest === "waiting" ? "waiting" : selectedDest === "someday" ? "someday" : "inbox";

    const item: GTDItem = {
      id: crypto.randomUUID(),
      item_type: "inbox",
      text: draftText,
      capture_type: selectedType,
      processed: false,
      status,
      system_id: systemId || undefined,
      created_at: new Date().toISOString(),
    };

    // Save to unified system
    try {
      const currentItems = await loadInbox(user?.id ?? null);
      const updated = [item, ...currentItems];
      await saveInbox(user?.id ?? null, updated);
      if (user?.id) {
        await saveGTDItemToCloud(user.id, item);
      }
      broadcastOffloadCountUpdate();
    } catch (err) {
      console.error("[OffloadCapture] save failed:", err);
    }

    // Handle special destinations that need side effects
    if (selectedDest === "watt") {
      onClose();
      window.dispatchEvent(new CustomEvent("offgrid:open-watt", {
        detail: { question: draftText },
      }));
      return;
    }

    if (selectedDest === "project") {
      onClose();
      navigate("/project-hub");
      return;
    }

    if (selectedDest === "community") {
      onClose();
      navigate("/community-hub?tab=qa");
      return;
    }

    if (selectedDest === "journal" && user) {
      try {
        await supabase.from("build_journal_entries").insert({
          user_id: user.id,
          title: draftText.slice(0, 60),
          body: draftText,
          entry_type: selectedType,
          system_id: systemId || null,
          created_at: new Date().toISOString(),
        });
      } catch { /* ignore */ }
    }

    // Show first-capture education if this is their first ever capture
    if (isFirstCapture && !hasDoneFirstCapture()) {
      markFirstCaptureDone();
      setPhase("first-capture");
      setTimeout(() => {
        setPhase("input");
        setDraft(null);
        setText("");
      }, 3500);
    } else {
      setPhase("done");
      setTimeout(() => {
        setPhase("input");
        setDraft(null);
        setText("");
      }, 1200);
    }
  }, [draft, user, isFirstCapture, onClose, navigate]);

  const handleVoice = useCallback(() => {
    const SpeechRecognition = (window as { SpeechRecognition?: typeof window.SpeechRecognition; webkitSpeechRecognition?: typeof window.SpeechRecognition }).SpeechRecognition
      || (window as { SpeechRecognition?: typeof window.SpeechRecognition; webkitSpeechRecognition?: typeof window.SpeechRecognition }).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      setText(event.results[0][0].transcript);
    };
    recognition.start();
  }, []);

  const handleIntroDone = () => {
    setShowIntro(false);
    setPhase("input");
    checkExistingItems();
  };

  if (!open) return null;

  // Show feature intro first
  if (showIntro && phase === "intro") {
    return (
      <FeatureIntroModal
        featureKey="offload"
        onDone={handleIntroDone}
        onDismiss={handleIntroDone}
      />
    );
  }

  const pageColor = "#1a5c3a";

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
          <div className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "rgba(26,92,58,0.1)" }}>
                <i className="ri-brain-line text-sm" style={{ color: pageColor }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Offload</p>
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
                  {totalCount > 0
                    ? `${breakdown.inbox} inbox · ${breakdown.tasks} tasks · ${breakdown.waiting} waiting`
                    : "What's on your mind?"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onClose();
                  // Smart route: inbox if items there, else tasks, waiting, someday
                  let view = "";
                  if (breakdown.inbox > 0) view = "";
                  else if (breakdown.tasks > 0) view = "?view=tasks";
                  else if (breakdown.waiting > 0) view = "?view=waiting";
                  else if (breakdown.someday > 0) view = "?view=someday";
                  navigate(`/offload${view}`);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "#f5f2ec", color: "#6b7c6e", border: "1px solid #e8e3da" }}
              >
                <i className="ri-inbox-line text-xs" />
                Review
                {captureCount > 0 && (
                  <span className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white" style={{ background: "#ef4444" }}>
                    {captureCount > 9 ? "9+" : captureCount}
                  </span>
                )}
              </button>
              <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
                <i className="ri-close-line text-sm" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">

            {/* ── INPUT PHASE ── */}
            {phase === "input" && (
              <div className="flex flex-col gap-4">
                {/* Empty state prompts */}
                {!text && (
                  <div className="flex flex-col items-center justify-center py-6 text-center">
                    <div className="w-12 h-12 flex items-center justify-center rounded-2xl mb-3" style={{ background: "rgba(26,92,58,0.08)" }}>
                      <i className="ri-brain-line text-xl" style={{ color: pageColor }} />
                    </div>
                    <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>What&apos;s on your mind?</p>
                    <p className="text-[11px] leading-relaxed max-w-xs" style={{ color: "#9a9a8a" }}>
                      Tasks, ideas, worries, questions, parts to buy — anything. Just get it out of your head. I&apos;ll handle the rest.
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3 justify-center">
                      {smartPills.map((prompt) => (
                        <button
                          key={prompt}
                          onClick={() => setText(prompt)}
                          className="px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                          style={{ background: "#f5f2ec", color: "#6b7c6e", border: "1px solid #e8e3da" }}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Text input */}
                <div className="flex items-end gap-2">
                  <div className="flex-1 relative">
                    <textarea
                      ref={inputRef}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="What's on your mind? Tasks, ideas, questions, anything..."
                      rows={3}
                      maxLength={500}
                      className="w-full px-4 py-3 rounded-2xl text-sm focus:outline-none resize-none"
                      style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#1c2b1e", lineHeight: "1.5" }}
                    />
                    <span className="absolute bottom-2 right-3 text-[10px]" style={{ color: "#c0c8be" }}>
                      {text.length}/500
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5 flex-shrink-0">
                    <button
                      onClick={handleVoice}
                      className="w-9 h-9 flex items-center justify-center rounded-xl cursor-pointer transition-all"
                      style={{ background: "#f5f2ec", color: "#9a9a8a", border: "1px solid #e8e3da" }}
                      title="Voice input"
                    >
                      <i className="ri-mic-line text-sm" />
                    </button>
                    <button
                      onClick={handleSubmit}
                      disabled={!text.trim()}
                      className="w-9 h-9 flex items-center justify-center rounded-xl cursor-pointer transition-all disabled:opacity-40"
                      style={{ background: pageColor, color: "#fff" }}
                      title="Send (Enter)"
                    >
                      <i className="ri-send-plane-fill text-sm" />
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-center" style={{ color: "#c0c8be" }}>
                  Enter to send · Shift+Enter for new line · Esc to close
                </p>
              </div>
            )}

            {/* ── CLASSIFYING PHASE ── */}
            {phase === "classifying" && (
              <div className="flex flex-col items-center justify-center py-10 gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-xl" style={{ background: "rgba(26,92,58,0.1)" }}>
                    <i className="ri-robot-line text-xs" style={{ color: pageColor }} />
                  </div>
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          background: "#a0b0a4",
                          animation: `wattDot 1.2s ease-in-out ${i * 0.2}s infinite`,
                        }}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs" style={{ color: "#9a9a8a" }}>Watt is figuring out what this is...</p>
              </div>
            )}

            {/* ── CONFIRM PHASE ── */}
            {phase === "confirm" && draft && (
              <div className="flex flex-col gap-4">
                {/* The captured text */}
                <div className="px-4 py-3 rounded-2xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
                  <p className="text-sm font-semibold" style={{ color: "#1c2b1e" }}>{draft.text}</p>
                </div>

                {/* AI classification review card — read only */}
                <div className="rounded-2xl border p-4" style={{ borderColor: "#e8e3da", background: "#faf8f4" }}>
                  <div className="flex items-center gap-2 mb-3">
                    <i className="ri-sparkling-line text-xs" style={{ color: pageColor }} />
                    <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#9a9a8a" }}>Watt classified this as</p>
                  </div>

                  {/* Type + destination */}
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl"
                      style={{ background: `${TYPE_META[draft.selectedType].color}12` }}
                    >
                      <i className={`${TYPE_META[draft.selectedType].icon} text-lg`} style={{ color: TYPE_META[draft.selectedType].color }} />
                    </div>
                    <div>
                      <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>
                        {TYPE_META[draft.selectedType].label}
                      </p>
                      {draft.selectedDest && (
                        <p className="text-[11px] flex items-center gap-1" style={{ color: "#6b7c6e" }}>
                          <i className="ri-arrow-right-line text-[10px]" />
                          Filing to <strong style={{ color: DEST_META[draft.selectedDest].color }}>{DEST_META[draft.selectedDest].label}</strong>
                        </p>
                      )}
                      {!draft.selectedDest && (
                        <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Keeping in your inbox</p>
                      )}
                    </div>
                  </div>

                  {/* Rig detection — read only */}
                  {draft.systemId && allRigs.find((r) => r.id === draft.systemId) && (
                    <div className="flex items-center gap-1.5 mb-3">
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "rgba(26,92,58,0.08)", border: "1px solid rgba(26,92,58,0.15)" }}>
                        <i className="ri-car-line text-[10px]" style={{ color: pageColor }} />
                        <span className="text-[10px] font-bold" style={{ color: pageColor }}>
                          {allRigs.find((r) => r.id === draft.systemId)?.name ?? "Your Rig"}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Confidence + reasoning */}
                  <div className="flex items-center gap-2 mb-3">
                    <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "#e8e3da" }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: draft.aiClassification.confidence === "high" ? "90%" : draft.aiClassification.confidence === "medium" ? "60%" : "35%",
                          background: draft.aiClassification.confidence === "high" ? "var(--color-success)" : draft.aiClassification.confidence === "medium" ? "#e8a020" : "#a0a89e",
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-bold" style={{ color: "#9a9a8a" }}>
                      {draft.aiClassification.confidence} confidence
                    </span>
                  </div>
                  {draft.reasoning && (
                    <p className="text-[10px] mb-3 italic" style={{ color: "#9a9a8a" }}>{draft.reasoning}</p>
                  )}

                  {/* Single action: File it */}
                  <button
                    onClick={handleFile}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: pageColor }}
                  >
                    <i className="ri-inbox-archive-line" />
                    File it
                  </button>
                </div>
              </div>
            )}

            {/* ── DONE PHASE ── */}
            {phase === "done" && (
              <div className="flex flex-col items-center justify-center py-10 gap-3">
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: "rgba(34,197,94,0.1)" }}>
                  <i className="ri-check-line text-xl" style={{ color: "var(--color-success)" }} />
                </div>
                <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Filed!</p>
                <p className="text-[11px]" style={{ color: "#9a9a8a" }}>It&apos;s in your inbox. Press C to capture another.</p>
              </div>
            )}

            {/* ── FIRST CAPTURE PHASE ── */}
            {phase === "first-capture" && (
              <div className="flex flex-col items-center justify-center py-8 gap-4 text-center">
                <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: "rgba(26,92,58,0.1)" }}>
                  <i className="ri-brain-line text-2xl" style={{ color: pageColor }} />
                </div>
                <div>
                  <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>Your first capture!</p>
                  <p className="text-[11px] leading-relaxed max-w-xs" style={{ color: "#6b7c6e" }}>
                    This went to your <strong>Inbox</strong>. The Offload page is your review hub — where you process, complete, and organise everything you&apos;ve captured.
                  </p>
                </div>
                <div className="flex flex-col gap-2 w-full max-w-xs">
                  <button
                    onClick={() => {
                      onClose();
                      navigate("/offload");
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: pageColor }}
                  >
                    <i className="ri-inbox-line mr-1" />
                    Go to Offload
                  </button>
                  <button
                    onClick={() => {
                      setPhase("input");
                      setDraft(null);
                      setText("");
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "#f5f2ec", color: "#6b7c6e", border: "1px solid #e8e3da" }}
                  >
                    Capture another
                  </button>
                </div>
                <p className="text-[10px]" style={{ color: "#c0c8be" }}>Tip: Press <kbd className="px-1 py-0.5 rounded text-[9px] font-bold" style={{ background: "#f0ece4", color: "#6b7c6e" }}>C</kbd> anywhere to open this instantly</p>
              </div>
            )}
          </div>
        </div>
      </FadeIn>

      <style>{`
        @keyframes wattDot {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-4px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}