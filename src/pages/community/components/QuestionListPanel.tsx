import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import type { CommunityQuestion } from "@/pages/community/types";
import QuestionCard from "@/pages/community/components/QuestionCard";
import TrendingTopicsStrip from "@/pages/community/components/TrendingTopicsStrip";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";

interface Props {
  questions: CommunityQuestion[];
  displayQuestions: CommunityQuestion[];
  filterTag: string | null;
  filterStatus: "all" | "open" | "solved";
  sortMode: string;
  activeTab: "all" | "featured";
  myQuestionsOnly: boolean;
  myAnswersOnly: boolean;
  watchingOnly: boolean;
  brandFilterActive: boolean;
  brandInterests: { brand: string }[];
  isAdmin: boolean;
  isMod: boolean;
  loading: boolean;
  fetchError: string | null;
  isDemoUser: boolean;
  onSelectQuestion: (q: CommunityQuestion) => void;
  onRefetch: () => void;
  onAskQuestion: () => void;
  onSetFilterTag: (tag: string | null) => void;
  onSetSortMode: (mode: string) => void;
  onSetBrandFilterActive: (v: boolean) => void;
  onSetMyAnswersOnly: (v: boolean) => void;
  onSetWatchingOnly: (v: boolean) => void;
  onSetActiveTab: (tab: "all" | "featured") => void;
}

export default function QuestionListPanel({
  questions,
  displayQuestions,
  filterTag,
  activeTab,
  myQuestionsOnly,
  myAnswersOnly,
  watchingOnly,
  brandFilterActive,
  brandInterests,
  isAdmin,
  isMod,
  loading,
  fetchError,
  isDemoUser,
  onSelectQuestion,
  onRefetch,
  onAskQuestion,
  onSetFilterTag,
  onSetSortMode,
  onSetBrandFilterActive,
  onSetMyAnswersOnly,
  onSetWatchingOnly,
  onSetActiveTab,
}: Props) {
  const navigate = useNavigate();
  const access = useFeatureAccess();

  const handleAskClick = useCallback(() => {
    if (isDemoUser) return;
    onAskQuestion();
  }, [isDemoUser, onAskQuestion]);

  return (
    <div className="flex-1 min-w-0">
      {/* Trending topics strip */}
      <TrendingTopicsStrip
        questions={questions}
        selectedTag={filterTag}
        onSelectTag={(tag) => { onSetFilterTag(tag); onSetSortMode("trending"); }}
      />

      {/* Brand filter active banner */}
      {brandFilterActive && brandInterests.length > 0 && !myQuestionsOnly && !myAnswersOnly && !watchingOnly && (
        <div className="flex items-center gap-2 mb-4 px-3 py-2.5 rounded-xl" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.2)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(232,160,32,0.12)" }}>
            <i className="ri-building-line text-sm" style={{ color: "#e8a020" }} />
          </div>
          <p className="text-[11px] flex-1" style={{ color: "#6b7c6e" }}>
            Showing posts related to your brands:{" "}
            <span style={{ color: "#e8a020" }}>
              {brandInterests.slice(0, 3).map((b) => b.brand).join(", ")}
              {brandInterests.length > 3 ? ` +${brandInterests.length - 3} more` : ""}
            </span>
          </p>
          <button
            onClick={() => onSetBrandFilterActive(false)}
            className="text-[10px] transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ color: "#a0b0a4" }}
            onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.color = "#6b7c6e"}
            onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.color = "#a0b0a4"}
          >
            Show all
          </button>
        </div>
      )}

      {/* Featured tab header */}
      {activeTab === "featured" && (
        <div className="flex items-center gap-2 mb-4 px-4 py-3 rounded-xl" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.2)" }}>
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
            <i className="ri-star-fill text-sm" style={{ color: "#e8a020" }} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-bold" style={{ color: "#e8a020" }}>Featured Posts</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Hand-picked by moderators — the best questions and discussions in the community</p>
          </div>
          {isAdmin && (
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "rgba(232,160,32,0.15)", color: "#e8a020", border: "1px solid rgba(232,160,32,0.25)" }}>
              Admin: click ★ on any post to feature it
            </span>
          )}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-learn) 20%, transparent)", borderTopColor: "var(--color-learn)" }} />
        </div>
      ) : fetchError ? (
        <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl" style={{ borderColor: "#e0dbd0" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "rgba(220,80,80,0.08)", border: "1px solid rgba(220,80,80,0.15)" }}>
            <i className="ri-wifi-off-line text-xl" style={{ color: "#c06060" }} />
          </div>
          <h3 className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>Couldn&apos;t load questions</h3>
          <p className="text-xs max-w-xs leading-relaxed mb-4" style={{ color: "#a0b0a4" }}>{fetchError}</p>
          <button
            onClick={onRefetch}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            style={{ border: "1px solid #e0dbd0", color: "#6b7c6e" }}
          >
            <i className="ri-refresh-line" />Try Again
          </button>
        </div>
      ) : displayQuestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed rounded-2xl" style={{ borderColor: "#e0dbd0" }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)" }}>
            <i
              className={`text-2xl ${myQuestionsOnly ? "ri-user-3-line" : myAnswersOnly ? "ri-chat-3-line" : watchingOnly ? "ri-notification-3-line" : brandFilterActive ? "ri-building-line" : activeTab === "featured" ? "ri-star-line" : "ri-question-answer-line"}`}
              style={{ color: "var(--color-learn)" }}
            />
          </div>
          <h3 className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>
            {myQuestionsOnly ? "You haven\u2019t asked anything yet"
              : myAnswersOnly ? "You haven\u2019t answered any questions yet"
              : watchingOnly ? "You\u2019re not watching any threads"
              : brandFilterActive ? "No posts match your brand filter"
              : activeTab === "featured" ? "No featured posts yet"
              : "No questions yet"}
          </h3>
          <p className="text-xs max-w-xs leading-relaxed mb-5" style={{ color: "#a0b0a4" }}>
            {myQuestionsOnly ? "Ask your first question and get help from the community."
              : myAnswersOnly ? "Browse questions and share what you know — your answers will appear here."
              : watchingOnly ? "Subscribe to any thread to get notified of new answers. They\u2019ll appear here."
              : brandFilterActive ? "Try turning off the brand filter to see all posts."
              : activeTab === "featured" ? (isAdmin ? "Feature a post by clicking the \u2605 star icon on any question card." : "Moderators haven\u2019t featured any posts yet \u2014 check back soon.")
              : "Be the first to ask a question and get the conversation started."}
          </p>
          {myQuestionsOnly ? (
            <button onClick={handleAskClick} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              <i className="ri-question-answer-line" />Ask Your First Question
            </button>
          ) : myAnswersOnly ? (
            <button onClick={() => { onSetMyAnswersOnly(false); onSetActiveTab("all"); }} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap" style={{ background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }}>
              <i className="ri-list-check" />Browse All Questions
            </button>
          ) : watchingOnly ? (
            <button onClick={() => { onSetWatchingOnly(false); onSetActiveTab("all"); }} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap" style={{ background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }}>
              <i className="ri-list-check" />Browse All Questions
            </button>
          ) : brandFilterActive ? (
            <button onClick={() => onSetBrandFilterActive(false)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap" style={{ background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }}>
              <i className="ri-global-line" />Show all posts
            </button>
          ) : activeTab !== "featured" && (
            <button onClick={handleAskClick} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
              <i className="ri-question-answer-line" />Ask a Question
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {displayQuestions.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              onClick={() => onSelectQuestion(q)}
              onEdited={onRefetch}
              isAdmin={isAdmin}
              isMod={isMod}
              onFeatureToggled={onRefetch}
            />
          ))}
        </div>
      )}
    </div>
  );
}
