export interface Thread {
  id: string;
  title: string;
  folder: "general" | "build" | "travel" | "troubleshooting" | "pinned";
  isPinned: boolean;
  isShared: boolean;
  tags: string[];
  messages: ThreadMessage[];
  lastMessagePreview?: string;
  createdAt: number;
  updatedAt: number;
  // Supabase sync
  supabaseId?: string;
  synced?: boolean;
}

export interface ThreadMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
  ts: number;
  streaming?: boolean;
  confidence?: "high" | "medium" | "low";
  rating?: "up" | "down" | null;
  relatedArticles?: Array<{ id: string; title: string; excerpt: string; type: string }>;
  followups?: string[];
  artifacts?: WattArtifact[];
  actionIntents?: WattActionIntent[];
  citations?: WattCitation[];
  imageUrl?: string;
  editedAt?: number;
  reactions?: Record<string, number>;
  transparencyReason?: string | null;
  // Lena privacy: if user clicked "forget this conversation"
  forgotten?: boolean;
  /** Spec confidence — how many panel electrical specs were resolved from the product database */
  specConfidence?: {
    level: "verified" | "partial" | "not_entered";
    total: number;
    verified: number;
    manual: number;
    missing: number;
  } | null;
}

export interface WattActionIntent {
  id: string;
  label: string;
  actionId: string;
  params?: Record<string, unknown>;
  executed?: boolean;
}

export interface WattArtifact {
  id: string;
  type: "chart_line" | "chart_bar" | "chart_pie" | "chart_area" | "table" | "diagram" | "comparison" | "checklist" | "component_recommendations";
  title: string;
  data: unknown;
  description?: string;
}

export interface WattCitation {
  id: number;
  title: string;
  url?: string;
  type: "kb" | "fault" | "spec" | "community";
  excerpt?: string;
}

export const THREADS_KEY = (userId: string) => `watt_threads_v3_${userId}`;
export const MAX_THREADS = 100;

export interface PageContextData {
  page: string;
  data: Record<string, unknown>;
}

export interface WattMemory {
  recentTopics: string[];
  weakTopics: string[];
  strongTopics: string[];
  pageHistory: Array<{ page: string; question: string; answer: string; ts: number }>;
  recordInteraction: (question: string, answer: string, page?: string) => void;
}

export const WATT_FOLDERS = [
  { id: "general", label: "General", icon: "ri-chat-3-line" },
  { id: "build", label: "Rig", icon: "ri-tools-line" },
  { id: "travel", label: "Travel", icon: "ri-road-map-line" },
  { id: "troubleshooting", label: "Troubleshoot", icon: "ri-bug-line" },
] as const;