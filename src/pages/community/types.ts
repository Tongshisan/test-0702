export interface CommunityQuestion {
  id: string;
  user_id: string | null;
  display_name: string | null;
  title: string;
  body: string;
  tags: string[];
  system_type: string | null;
  voltage: number | null;
  upvotes: number;
  answer_count: number;
  best_answer_id: string | null;
  is_solved: boolean;
  is_locked: boolean;
  is_featured?: boolean;
  featured_at?: string | null;
  status: string;
  flag_count?: number;
  moderation_note?: string;
  photo_urls?: string[];
  attached_system?: Record<string, unknown> | null;
  reactions?: Record<string, number>;
  created_at: string;
}

export type SortMode = "newest" | "most_votes" | "most_answers" | "unanswered" | "trending";
export type TabMode = "all" | "featured";