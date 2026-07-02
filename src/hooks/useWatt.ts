import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

// ── Types ───────────────────────────────────────────────────────────────────

export interface WattMemory {
  id: string;
  user_id: string;
  thread_id: string;
  key: string;
  value: string;
  category: string;
  confidence: number;
  created_at: string;
  updated_at: string;
}

export interface WattMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
  thread_id: string;
}

export interface WattStats {
  totalMessages: number;
  userMessages: number;
  assistantMessages: number;
  threadsCreated: number;
  lastActive: string | null;
  favoriteTopics: string[];
}

export interface DailyBriefing {
  greeting: string;
  weather?: { temp: number; condition: string; location: string };
  systemStatus?: { soc: number | null; healthScore: number | null; lastSync: string | null };
  tips: string[];
  actions: { label: string; url: string; icon: string }[];
}

// ── Unified useWatt hook ──────────────────────────────────────────────────

interface UseWattOptions {
  threadId?: string | null;
}

export function useWatt(options: UseWattOptions = {}) {
  const { user, authReady } = useAuth();
  const [memories, setMemories] = useState<WattMemory[]>([]);
  const [messages, setMessages] = useState<WattMessage[]>([]);
  const [stats, setStats] = useState<WattStats | null>(null);
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null);
  const [loading, setLoading] = useState(false);

  // Load memories
  const loadMemories = useCallback(async () => {
    if (!user || !authReady) return;
    const { data } = await supabase.from("watt_memory").select("*").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(50);
    if (data) setMemories(data as WattMemory[]);
  }, [user, authReady]);

  // Load messages for thread
  const loadMessages = useCallback(async () => {
    if (!user || !authReady || !options.threadId) return;
    const { data } = await supabase.from("watt_messages").select("*").eq("thread_id", options.threadId).order("created_at", { ascending: true }).limit(100);
    if (data) setMessages(data as WattMessage[]);
  }, [user, authReady, options.threadId]);

  // Load stats
  const loadStats = useCallback(async () => {
    if (!user || !authReady) return;
    const [{ count: totalMessages }, { count: userMessages }, { count: assistantMessages }, { count: threadsCreated }, { data: lastMessage }] = await Promise.all([
      supabase.from("watt_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("watt_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user"),
      supabase.from("watt_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "assistant"),
      supabase.from("watt_threads").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("watt_messages").select("created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);

    const { data: topicData } = await supabase.from("watt_memory").select("category").eq("user_id", user.id);
    const categoryCounts: Record<string, number> = {};
    (topicData ?? []).forEach((m) => { categoryCounts[m.category as string] = (categoryCounts[m.category as string] ?? 0) + 1; });
    const favoriteTopics = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([cat]) => cat);

    setStats({
      totalMessages: totalMessages ?? 0,
      userMessages: userMessages ?? 0,
      assistantMessages: assistantMessages ?? 0,
      threadsCreated: threadsCreated ?? 0,
      lastActive: (lastMessage as { created_at?: string } | null)?.created_at ?? null,
      favoriteTopics,
    });
  }, [user, authReady]);

  // Fetch daily briefing
  const fetchBriefing = useCallback(async () => {
    if (!user || !authReady) return;
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/morning-briefing`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ user_id: user.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setBriefing(data as DailyBriefing);
      } else {
        console.error("[useWatt] morning-briefing returned", res.status);
      }
    } catch (err) {
      console.error("[useWatt] fetchBriefing failed:", err);
    }
    setLoading(false);
  }, [user, authReady]);

  // Initial loads
  useEffect(() => { loadMemories(); }, [loadMemories]);
  useEffect(() => { loadMessages(); }, [loadMessages]);
  useEffect(() => { loadStats(); }, [loadStats]);

  // Computed
  const memoryCount = memories.length;
  const hasMemories = memories.length > 0;
  const topMemories = useMemo(() => memories.slice(0, 10), [memories]);

  return {
    // Memories
    memories,
    memoryCount,
    hasMemories,
    topMemories,
    loadMemories,
    // Messages
    messages,
    loadMessages,
    // Stats
    stats,
    loadStats,
    // Briefing
    briefing,
    fetchBriefing,
    briefingLoading: loading,
  };
}

// ── Standalone daily briefing hook (lightweight) ───────────────────────────

export function useWattDailyBriefing() {
  const { user, authReady } = useAuth();
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchBriefing = useCallback(async () => {
    if (!user || !authReady) return;
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/morning-briefing`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ user_id: user.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setBriefing(data as DailyBriefing);
      } else {
        console.error("[useWattDailyBriefing] morning-briefing returned", res.status);
      }
    } catch (err) {
      console.error("[useWattDailyBriefing] fetch failed:", err);
    }
    setLoading(false);
  }, [user, authReady]);

  return { briefing, fetchBriefing, loading };
}

// ── Standalone memory hook (lightweight) ─────────────────────────────────

export function useWattMemory() {
  const { user, authReady } = useAuth();
  const [memories, setMemories] = useState<WattMemory[]>([]);

  const loadMemories = useCallback(async () => {
    if (!user || !authReady) return;
    const { data } = await supabase.from("watt_memory").select("*").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(50);
    if (data) setMemories(data as WattMemory[]);
  }, [user, authReady]);

  useEffect(() => { loadMemories(); }, [loadMemories]);

  return { memories, memoryCount: memories.length, hasMemories: memories.length > 0, loadMemories };
}

// ── Standalone stats hook (lightweight) ───────────────────────────────────

export function useWattStats() {
  const { user, authReady } = useAuth();
  const [stats, setStats] = useState<WattStats | null>(null);

  const loadStats = useCallback(async () => {
    if (!user || !authReady) return;
    const [{ count: totalMessages }, { count: threadsCreated }] = await Promise.all([
      supabase.from("watt_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("watt_threads").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    ]);
    setStats({ totalMessages: totalMessages ?? 0, userMessages: 0, assistantMessages: 0, threadsCreated: threadsCreated ?? 0, lastActive: null, favoriteTopics: [] });
  }, [user, authReady]);

  useEffect(() => { loadStats(); }, [loadStats]);

  return { stats, loadStats };
}