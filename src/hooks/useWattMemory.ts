import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { safeJsonParse } from "@/lib/storageSchemas";

// ── Topic taxonomy ────────────────────────────────────────────────────────────
export const WATT_TOPICS = [
  "battery", "solar_panels", "mppt", "inverter", "cable_sizing",
  "regulations", "monitoring", "loads", "charging", "troubleshooting",
] as const;

export type WattTopic = typeof WATT_TOPICS[number];
export type TopicConfidence = Record<WattTopic, number>;

const DEFAULT_CONFIDENCE: TopicConfidence = {
  battery: 0.5, solar_panels: 0.5, mppt: 0.5, inverter: 0.5,
  cable_sizing: 0.5, regulations: 0.5, monitoring: 0.5, loads: 0.5,
  charging: 0.5, troubleshooting: 0.5,
};

// ── Explicit memory item ──────────────────────────────────────────────────────
export interface ExplicitMemory {
  id: string;
  text: string;           // what Watt should remember
  source: string;         // the message snippet it came from
  topic: WattTopic | null;
  savedAt: number;
  usedCount: number;      // how many times Watt has referenced this
}

// ── Session signal ────────────────────────────────────────────────────────────
export type SessionOutcome = "acted" | "abandoned" | "rated_up" | "rated_down" | "followed_up";

export interface SessionSignal {
  sessionId: string;
  outcome: SessionOutcome;
  topic: WattTopic | null;
  messageCount: number;
  ts: number;
}

// ── Topic decay ───────────────────────────────────────────────────────────────
export interface TopicDecay {
  topic: WattTopic;
  lastReadAt: number;       // timestamp of last learn section read
  lastQuizzedAt: number;    // timestamp of last quiz
  decayScore: number;       // 0 = forgotten, 1 = fresh
  shouldReview: boolean;
}

// ── Pattern count ─────────────────────────────────────────────────────────────
export interface PatternCount {
  topic: WattTopic;
  count: number;            // how many times asked in last 14 days
  lastAskedAt: number;
  deepDiveOffered: boolean; // have we offered a deep dive yet?
}

// ── Skill signal types ────────────────────────────────────────────────────────
export type SkillSignalType =
  | "understood" | "confused" | "extended" | "i_know_this"
  | "quiz_correct" | "quiz_wrong" | "learn_read" | "learn_quizzed";

export interface SkillSignal {
  topic: WattTopic;
  signal: SkillSignalType;
  ts: number;
}

export interface WattMemory {
  recentTopics: string[];
  weakTopics: string[];
  strongTopics: string[];
  topicConfidence: TopicConfidence;
  pageHistory: Array<{ page: string; question: string; answer: string; ts: number }>;
  conversationCount: number;
  // Explicit memories
  explicitMemories: ExplicitMemory[];
  // Session signals
  sessionSignals: SessionSignal[];
  // Topic decay
  topicDecay: TopicDecay[];
  // Pattern counts
  patternCounts: PatternCount[];
  // Methods
  recordInteraction: (question: string, answer: string, page?: string) => void;
  recordQuizResult: (topic: string, correct: boolean) => void;
  recordLearnSection: (section: string, depth: "skimmed" | "read" | "quizzed") => void;
  recordSkillSignal: (topic: WattTopic, signal: SkillSignalType) => void;
  saveExplicitMemory: (text: string, source: string, topic: WattTopic | null) => ExplicitMemory;
  deleteExplicitMemory: (id: string) => void;
  recordSessionSignal: (sessionId: string, outcome: SessionOutcome, topic: WattTopic | null, messageCount: number) => void;
  markPatternDeepDiveOffered: (topic: WattTopic) => void;
  getTopicLevel: (topic: WattTopic) => "beginner" | "intermediate" | "advanced";
  getOverallLevel: () => "beginner" | "intermediate" | "advanced";
  getDecayingTopics: () => TopicDecay[];
  getRepeatedTopics: () => PatternCount[];
}

const MEMORY_KEY = "watt_memory_v4";
const MAX_HISTORY = 50;
const DECAY_HALF_LIFE_DAYS = 14; // confidence halves every 14 days without reinforcement

const STOPWORDS = new Set(["what","how","why","when","does","should","would","could","need","want","know","this","that","with","from","have","will","your","their","about","into","than","then","them","they","been","also","more","some","such","only","very","just","like","make","give","take","come","here","there","these","those","each","both","many","much","most","other","same","even","back","after","before","because","between","through","during","without","within","the","and","for","are","but","not","you","all","can","had","her","was","one","our","out","day","get","has","him","his","its","may","new","now","old","see","two","way","who","did","she","use","try","ask","end","let","put","own","tell","said","which","first","never","think","where","being","every","great","might","shall","still","those","while","long","over","such","take","well","were"]);

function extractTopics(text: string): string[] {
  const words = text.toLowerCase().match(/\b[a-z]{4,}\b/g) || [];
  return [...new Set(words.filter((w) => !STOPWORDS.has(w)))].slice(0, 8);
}

const TOPIC_KEYWORDS: Record<WattTopic, string[]> = {
  battery: ["battery","batteries","lithium","lifepo4","agm","gel","soc","capacity","amp","ah","bms","cell"],
  solar_panels: ["panel","panels","solar","pv","watt","watts","array","string","voc","isc","monocrystalline"],
  mppt: ["mppt","charge","controller","victron","renogy","epever","absorption","float","bulk"],
  inverter: ["inverter","inverters","ac","pure","sine","modified","waveform","multiplus","quattro"],
  cable_sizing: ["cable","wire","gauge","awg","mm2","fuse","breaker","voltage","drop","ampacity","run"],
  regulations: ["regulation","compliance","standard","code","legal","permit","inspection","wiring","rule"],
  monitoring: ["monitor","monitoring","victron","cerbo","shunt","smartshunt","bmv","dashboard","reading"],
  loads: ["load","loads","consumption","wh","kwh","appliance","fridge","kettle","usage","daily"],
  charging: ["charging","alternator","dcdc","shore","generator","mains","charger","boost","isolator"],
  troubleshooting: ["fault","error","problem","issue","not","working","broken","fail","alarm","warning"],
};

export function detectTopicFromText(text: string): WattTopic | null {
  const lower = text.toLowerCase();
  let best: WattTopic | null = null;
  let bestScore = 0;
  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS) as [WattTopic, string[]][]) {
    const score = keywords.filter((kw) => lower.includes(kw)).length;
    if (score > bestScore) { bestScore = score; best = topic; }
  }
  return bestScore > 0 ? best : null;
}

export function detectSkillSignalFromText(text: string): SkillSignalType | null {
  const t = text.toLowerCase().trim();
  if (/\b(makes sense|got it|understood|thanks|perfect|clear|yep|yup|cheers|great|awesome|nice one)\b/.test(t)) return "understood";
  if (/\b(don'?t (get|understand)|what (does|is|do)|can you explain|confused|lost|huh|what\?|not sure|unclear)\b/.test(t)) return "confused";
  if (/\b(but what (about|if)|and if|what about|also|additionally|follow.?up|another question)\b/.test(t)) return "extended";
  return null;
}

// ── Decay calculation ─────────────────────────────────────────────────────────
function calculateDecayScore(lastReinforcedAt: number): number {
  const daysSince = (Date.now() - lastReinforcedAt) / (1000 * 60 * 60 * 24);
  return Math.pow(0.5, daysSince / DECAY_HALF_LIFE_DAYS);
}

interface MemoryStore {
  recentTopics: string[];
  weakTopics: string[];
  strongTopics: string[];
  topicConfidence: TopicConfidence;
  pageHistory: Array<{ page: string; question: string; answer: string; ts: number }>;
  quizResults: Array<{ topic: string; correct: boolean; ts: number }>;
  learnSections: Array<{ section: string; depth: string; ts: number }>;
  skillSignals: SkillSignal[];
  conversationCount: number;
  // New fields
  explicitMemories: ExplicitMemory[];
  sessionSignals: SessionSignal[];
  topicLastReinforced: Partial<Record<WattTopic, number>>;
  patternCounts: Partial<Record<WattTopic, { count: number; lastAskedAt: number; deepDiveOffered: boolean }>>;
}

function loadMemory(): MemoryStore {
  const saved = localStorage.getItem(MEMORY_KEY);
  if (!saved) return defaultMemory();
  const parsed = (() => { try { return JSON.parse(saved) as Record<string, unknown>; } catch { return null; } })();
  if (!parsed) return defaultMemory();
  // Defensively merge defaults for all fields
  return {
    recentTopics: Array.isArray(parsed.recentTopics) ? parsed.recentTopics : [],
    weakTopics: Array.isArray(parsed.weakTopics) ? parsed.weakTopics : [],
    strongTopics: Array.isArray(parsed.strongTopics) ? parsed.strongTopics : [],
    topicConfidence: { ...DEFAULT_CONFIDENCE, ...(parsed.topicConfidence || {}) },
    pageHistory: Array.isArray(parsed.pageHistory) ? parsed.pageHistory : [],
    quizResults: Array.isArray(parsed.quizResults) ? parsed.quizResults : [],
    learnSections: Array.isArray(parsed.learnSections) ? parsed.learnSections : [],
    skillSignals: Array.isArray(parsed.skillSignals) ? parsed.skillSignals : [],
    conversationCount: typeof parsed.conversationCount === "number" ? parsed.conversationCount : 0,
    explicitMemories: Array.isArray(parsed.explicitMemories) ? parsed.explicitMemories : [],
    sessionSignals: Array.isArray(parsed.sessionSignals) ? parsed.sessionSignals : [],
    topicLastReinforced: parsed.topicLastReinforced || {},
    patternCounts: parsed.patternCounts || {},
  };
}

function defaultMemory(): MemoryStore {
  return {
    recentTopics: [], weakTopics: [], strongTopics: [],
    topicConfidence: { ...DEFAULT_CONFIDENCE },
    pageHistory: [], quizResults: [], learnSections: [],
    skillSignals: [], conversationCount: 0,
    explicitMemories: [], sessionSignals: [],
    topicLastReinforced: {}, patternCounts: {},
  };
}

function saveMemory(memory: MemoryStore) {
  try { localStorage.setItem(MEMORY_KEY, JSON.stringify(memory)); } catch { /* ignore */ }
}

function deriveWeakTopics(quizResults: MemoryStore["quizResults"]): string[] {
  const topicMap: Record<string, { correct: number; total: number }> = {};
  for (const r of quizResults) {
    if (!topicMap[r.topic]) topicMap[r.topic] = { correct: 0, total: 0 };
    topicMap[r.topic].total++;
    if (r.correct) topicMap[r.topic].correct++;
  }
  return Object.entries(topicMap)
    .filter(([, v]) => v.total >= 2 && v.correct / v.total < 0.6)
    .sort((a, b) => (a[1].correct / a[1].total) - (b[1].correct / b[1].total))
    .map(([topic]) => topic).slice(0, 5);
}

function deriveStrongTopics(quizResults: MemoryStore["quizResults"]): string[] {
  const topicMap: Record<string, { correct: number; total: number }> = {};
  for (const r of quizResults) {
    if (!topicMap[r.topic]) topicMap[r.topic] = { correct: 0, total: 0 };
    topicMap[r.topic].total++;
    if (r.correct) topicMap[r.topic].correct++;
  }
  return Object.entries(topicMap)
    .filter(([, v]) => v.total >= 2 && v.correct / v.total >= 0.8)
    .map(([topic]) => topic).slice(0, 5);
}

function applySkillSignal(confidence: TopicConfidence, topic: WattTopic, signal: SkillSignalType): TopicConfidence {
  const current = confidence[topic] ?? 0.5;
  const delta: Record<SkillSignalType, number> = {
    understood: 0.05, confused: -0.08, extended: 0.10, i_know_this: 0.15,
    quiz_correct: 0.08, quiz_wrong: -0.10, learn_read: 0.04, learn_quizzed: 0.07,
  };
  const updated = Math.max(0.05, Math.min(0.95, current + (delta[signal] ?? 0)));
  return { ...confidence, [topic]: updated };
}

function confidenceToLevel(score: number): "beginner" | "intermediate" | "advanced" {
  if (score < 0.4) return "beginner";
  if (score < 0.7) return "intermediate";
  return "advanced";
}

// ── Supabase sync ─────────────────────────────────────────────────────────────
async function syncToSupabase(memory: MemoryStore) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;
    await supabase.from("watt_memory").upsert({
      user_id: session.user.id,
      recent_topics: memory.recentTopics,
      weak_topics: memory.weakTopics,
      strong_topics: memory.strongTopics,
      quiz_results: memory.quizResults,
      learn_sections: memory.learnSections,
      topic_confidence: memory.topicConfidence,
      skill_signals: memory.skillSignals.slice(0, 100),
      conversation_count: memory.conversationCount,
      explicit_memories: memory.explicitMemories,
      session_signals: memory.sessionSignals.slice(0, 200),
      topic_decay: memory.topicLastReinforced,
      pattern_counts: memory.patternCounts,
      last_calibration_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
  } catch { /* ignore */ }
}

async function loadFromSupabase(): Promise<Partial<MemoryStore> | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return null;
    const { data } = await supabase
      .from("watt_memory")
      .select("recent_topics,weak_topics,strong_topics,quiz_results,learn_sections,topic_confidence,skill_signals,conversation_count,explicit_memories,session_signals,topic_decay,pattern_counts")
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (!data) return null;
    const d = data as Record<string, unknown>;
    return {
      recentTopics: (d.recent_topics as string[]) ?? undefined,
      weakTopics: (d.weak_topics as string[]) ?? undefined,
      strongTopics: (d.strong_topics as string[]) ?? undefined,
      quizResults: (d.quiz_results as MemoryStore["quizResults"]) ?? undefined,
      learnSections: (d.learn_sections as MemoryStore["learnSections"]) ?? undefined,
      topicConfidence: d.topic_confidence ? { ...DEFAULT_CONFIDENCE, ...(d.topic_confidence as TopicConfidence) } : undefined,
      skillSignals: (d.skill_signals as SkillSignal[]) ?? undefined,
      conversationCount: (d.conversation_count as number) ?? undefined,
      explicitMemories: (d.explicit_memories as ExplicitMemory[]) ?? undefined,
      sessionSignals: (d.session_signals as SessionSignal[]) ?? undefined,
      topicLastReinforced: (d.topic_decay as Partial<Record<WattTopic, number>>) ?? undefined,
      patternCounts: (d.pattern_counts as MemoryStore["patternCounts"]) ?? undefined,
    };
  } catch { return null; }
}

export function useWattMemory(): WattMemory {
  const [memory, setMemory] = useState<MemoryStore>(loadMemory);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadFromSupabase().then((cloud) => {
      if (cancelled || !cloud) return;
      setMemory((prev) => {
        const merged: MemoryStore = {
          recentTopics: [...new Set([...(cloud.recentTopics ?? []), ...prev.recentTopics])].slice(0, 20),
          weakTopics: cloud.weakTopics ?? prev.weakTopics,
          strongTopics: cloud.strongTopics ?? prev.strongTopics,
          topicConfidence: { ...DEFAULT_CONFIDENCE, ...(cloud.topicConfidence ?? {}), ...prev.topicConfidence },
          pageHistory: prev.pageHistory,
          quizResults: [...(cloud.quizResults ?? []), ...prev.quizResults].slice(0, 200),
          learnSections: [...(cloud.learnSections ?? []), ...prev.learnSections].slice(0, 100),
          skillSignals: [...(cloud.skillSignals ?? []), ...prev.skillSignals].slice(0, 200),
          conversationCount: Math.max(cloud.conversationCount ?? 0, prev.conversationCount),
          explicitMemories: cloud.explicitMemories ?? prev.explicitMemories,
          sessionSignals: [...(cloud.sessionSignals ?? []), ...prev.sessionSignals].slice(0, 200),
          topicLastReinforced: { ...(cloud.topicLastReinforced ?? {}), ...prev.topicLastReinforced },
          patternCounts: { ...(cloud.patternCounts ?? {}), ...prev.patternCounts },
        };
        saveMemory(merged);
        return merged;
      });
    });
    return () => { cancelled = true; };
  }, []);

  const debouncedSync = useCallback((updated: MemoryStore) => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => syncToSupabase(updated), 3000);
  }, []);

  const recordInteraction = useCallback((question: string, answer: string, page?: string) => {
    const questionTopics = extractTopics(question);
    const answerTopics = extractTopics(answer);
    const allTopics = [...new Set([...questionTopics, ...answerTopics])];
    const signalType = detectSkillSignalFromText(question);
    const detectedTopic = detectTopicFromText(question) ?? detectTopicFromText(answer);

    setMemory((prev) => {
      let updatedConfidence = { ...prev.topicConfidence };
      const newSignals = [...prev.skillSignals];
      const updatedLastReinforced = { ...prev.topicLastReinforced };
      const updatedPatternCounts = { ...prev.patternCounts };

      if (signalType && detectedTopic) {
        updatedConfidence = applySkillSignal(updatedConfidence, detectedTopic, signalType);
        newSignals.unshift({ topic: detectedTopic, signal: signalType, ts: Date.now() });
      }

      // Update topic reinforcement timestamp
      if (detectedTopic) {
        updatedLastReinforced[detectedTopic] = Date.now();
        // Update pattern counts (14-day window)
        const existing = updatedPatternCounts[detectedTopic];
        const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
        if (existing && existing.lastAskedAt > fourteenDaysAgo) {
          updatedPatternCounts[detectedTopic] = {
            ...existing,
            count: existing.count + 1,
            lastAskedAt: Date.now(),
          };
        } else {
          updatedPatternCounts[detectedTopic] = {
            count: 1,
            lastAskedAt: Date.now(),
            deepDiveOffered: false,
          };
        }
      }

      const updated: MemoryStore = {
        ...prev,
        recentTopics: [...new Set([...allTopics, ...prev.recentTopics])].slice(0, 20),
        pageHistory: [{ page: page || "", question, answer, ts: Date.now() }, ...prev.pageHistory].slice(0, MAX_HISTORY),
        topicConfidence: updatedConfidence,
        skillSignals: newSignals.slice(0, 200),
        conversationCount: prev.conversationCount + 1,
        topicLastReinforced: updatedLastReinforced,
        patternCounts: updatedPatternCounts,
      };
      saveMemory(updated);
      debouncedSync(updated);
      return updated;
    });
  }, [debouncedSync]);

  const recordSkillSignal = useCallback((topic: WattTopic, signal: SkillSignalType) => {
    setMemory((prev) => {
      const updatedConfidence = applySkillSignal(prev.topicConfidence, topic, signal);
      const newSignals = [{ topic, signal, ts: Date.now() }, ...prev.skillSignals].slice(0, 200);
      const weakTopics = WATT_TOPICS.filter((t) => updatedConfidence[t] < 0.4).map(String);
      const strongTopics = WATT_TOPICS.filter((t) => updatedConfidence[t] >= 0.75).map(String);
      const updatedLastReinforced = { ...prev.topicLastReinforced, [topic]: Date.now() };
      const updated: MemoryStore = {
        ...prev,
        topicConfidence: updatedConfidence,
        skillSignals: newSignals,
        weakTopics,
        strongTopics,
        topicLastReinforced: updatedLastReinforced,
      };
      saveMemory(updated);
      debouncedSync(updated);
      return updated;
    });
  }, [debouncedSync]);

  const recordQuizResult = useCallback((topic: string, correct: boolean) => {
    setMemory((prev) => {
      const quizResults = [{ topic, correct, ts: Date.now() }, ...prev.quizResults].slice(0, 200);
      const wattTopic = detectTopicFromText(topic);
      let updatedConfidence = { ...prev.topicConfidence };
      const updatedLastReinforced = { ...prev.topicLastReinforced };
      if (wattTopic) {
        updatedConfidence = applySkillSignal(updatedConfidence, wattTopic, correct ? "quiz_correct" : "quiz_wrong");
        updatedLastReinforced[wattTopic] = Date.now();
      }
      const updated: MemoryStore = {
        ...prev,
        quizResults,
        weakTopics: deriveWeakTopics(quizResults),
        strongTopics: deriveStrongTopics(quizResults),
        topicConfidence: updatedConfidence,
        topicLastReinforced: updatedLastReinforced,
      };
      saveMemory(updated);
      debouncedSync(updated);
      return updated;
    });
  }, [debouncedSync]);

  const recordLearnSection = useCallback((section: string, depth: "skimmed" | "read" | "quizzed") => {
    setMemory((prev) => {
      const learnSections = [
        { section, depth, ts: Date.now() },
        ...prev.learnSections.filter((s) => s.section !== section),
      ].slice(0, 100);
      const wattTopic = detectTopicFromText(section);
      let updatedConfidence = { ...prev.topicConfidence };
      const updatedLastReinforced = { ...prev.topicLastReinforced };
      if (wattTopic) {
        updatedConfidence = applySkillSignal(updatedConfidence, wattTopic, depth === "quizzed" ? "learn_quizzed" : "learn_read");
        updatedLastReinforced[wattTopic] = Date.now();
      }
      const updated: MemoryStore = { ...prev, learnSections, topicConfidence: updatedConfidence, topicLastReinforced: updatedLastReinforced };
      saveMemory(updated);
      debouncedSync(updated);
      return updated;
    });
  }, [debouncedSync]);

  // ── Explicit memory ───────────────────────────────────────────────────────
  const saveExplicitMemory = useCallback((text: string, source: string, topic: WattTopic | null): ExplicitMemory => {
    const newMemory: ExplicitMemory = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text,
      source,
      topic,
      savedAt: Date.now(),
      usedCount: 0,
    };
    setMemory((prev) => {
      const updated: MemoryStore = {
        ...prev,
        explicitMemories: [newMemory, ...prev.explicitMemories].slice(0, 50),
      };
      saveMemory(updated);
      debouncedSync(updated);
      return updated;
    });
    return newMemory;
  }, [debouncedSync]);

  const deleteExplicitMemory = useCallback((id: string) => {
    setMemory((prev) => {
      const updated: MemoryStore = {
        ...prev,
        explicitMemories: prev.explicitMemories.filter((m) => m.id !== id),
      };
      saveMemory(updated);
      debouncedSync(updated);
      return updated;
    });
  }, [debouncedSync]);

  // ── Session signal ────────────────────────────────────────────────────────
  const recordSessionSignal = useCallback((sessionId: string, outcome: SessionOutcome, topic: WattTopic | null, messageCount: number) => {
    setMemory((prev) => {
      const signal: SessionSignal = { sessionId, outcome, topic, messageCount, ts: Date.now() };
      const updated: MemoryStore = {
        ...prev,
        sessionSignals: [signal, ...prev.sessionSignals].slice(0, 200),
      };
      saveMemory(updated);
      debouncedSync(updated);
      return updated;
    });
  }, [debouncedSync]);

  // ── Pattern deep dive offered ─────────────────────────────────────────────
  const markPatternDeepDiveOffered = useCallback((topic: WattTopic) => {
    setMemory((prev) => {
      const existing = prev.patternCounts[topic];
      if (!existing) return prev;
      const updated: MemoryStore = {
        ...prev,
        patternCounts: {
          ...prev.patternCounts,
          [topic]: { ...existing, deepDiveOffered: true },
        },
      };
      saveMemory(updated);
      debouncedSync(updated);
      return updated;
    });
  }, [debouncedSync]);

  // ── Derived getters ───────────────────────────────────────────────────────
  const getTopicLevel = useCallback((topic: WattTopic): "beginner" | "intermediate" | "advanced" => {
    return confidenceToLevel(memory.topicConfidence[topic] ?? 0.5);
  }, [memory.topicConfidence]);

  const getOverallLevel = useCallback((): "beginner" | "intermediate" | "advanced" => {
    const values = Object.values(memory.topicConfidence);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    return confidenceToLevel(avg);
  }, [memory.topicConfidence]);

  // Topics that are decaying (read > 14 days ago, not quizzed recently)
  const getDecayingTopics = useCallback((): TopicDecay[] => {
    return WATT_TOPICS.map((topic) => {
      const lastReinforced = memory.topicLastReinforced[topic] ?? 0;
      const decayScore = lastReinforced > 0 ? calculateDecayScore(lastReinforced) : 0;
      const lastLearnSection = memory.learnSections.find((s) => detectTopicFromText(s.section) === topic);
      const lastReadAt = lastLearnSection?.ts ?? 0;
      const lastQuizResult = memory.quizResults.find((r) => detectTopicFromText(r.topic) === topic);
      const lastQuizzedAt = lastQuizResult?.ts ?? 0;
      const hasBeenLearned = lastReadAt > 0 || lastQuizzedAt > 0;
      const daysSinceReinforced = lastReinforced > 0 ? (Date.now() - lastReinforced) / (1000 * 60 * 60 * 24) : 999;
      return {
        topic,
        lastReadAt,
        lastQuizzedAt,
        decayScore,
        shouldReview: hasBeenLearned && daysSinceReinforced > 14 && decayScore < 0.5,
      };
    }).filter((t) => t.shouldReview);
  }, [memory.learnSections, memory.quizResults, memory.topicLastReinforced]);

  // Topics asked 3+ times in 14 days without a deep dive offered
  const getRepeatedTopics = useCallback((): PatternCount[] => {
    const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
    return WATT_TOPICS
      .map((topic) => {
        const pc = memory.patternCounts[topic];
        if (!pc) return null;
        if (pc.lastAskedAt < fourteenDaysAgo) return null;
        if (pc.count < 3) return null;
        if (pc.deepDiveOffered) return null;
        return { topic, count: pc.count, lastAskedAt: pc.lastAskedAt, deepDiveOffered: pc.deepDiveOffered };
      })
      .filter((t): t is PatternCount => t !== null);
  }, [memory.patternCounts]);

  return useMemo(() => ({
    ...memory,
    topicDecay: getDecayingTopics(),
    patternCounts: WATT_TOPICS
      .map((t) => {
        const pc = memory.patternCounts[t];
        if (!pc) return null;
        return { topic: t, count: pc.count, lastAskedAt: pc.lastAskedAt, deepDiveOffered: pc.deepDiveOffered };
      })
      .filter((t): t is PatternCount => t !== null),
    recordInteraction,
    recordQuizResult,
    recordLearnSection,
    recordSkillSignal,
    saveExplicitMemory,
    deleteExplicitMemory,
    recordSessionSignal,
    markPatternDeepDiveOffered,
    getTopicLevel,
    getOverallLevel,
    getDecayingTopics,
    getRepeatedTopics,
  }), [memory, recordInteraction, recordQuizResult, recordLearnSection, recordSkillSignal, saveExplicitMemory, deleteExplicitMemory, recordSessionSignal, markPatternDeepDiveOffered, getTopicLevel, getOverallLevel, getDecayingTopics, getRepeatedTopics]);
}
