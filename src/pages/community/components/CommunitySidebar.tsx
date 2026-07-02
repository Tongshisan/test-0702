import { useState } from "react";
import TagCloud from "@/pages/community/components/TagCloud";
import CommunityLeaderboard from "@/pages/community/components/CommunityLeaderboard";
import type { BrandInterest } from "@/pages/community/components/BrandInterestPicker";
import type { CommunityQuestion } from "@/pages/community/page";

type SortMode = "newest" | "most_votes" | "most_answers" | "unanswered" | "trending";
type TabMode = "all" | "featured";

interface Props {
  user: { id: string } | null;
  isMod: boolean;
  activeTab: TabMode;
  sortMode: SortMode;
  filterStatus: "all" | "open" | "solved";
  filterTag: string | null;
  myQuestionsOnly: boolean;
  myAnswersOnly: boolean;
  watchingOnly: boolean;
  brandInterests: BrandInterest[];
  brandFilterActive: boolean;
  questions: CommunityQuestion[];
  myQuestions: CommunityQuestion[];
  myAnsweredQuestions: CommunityQuestion[];
  watchingQuestions: CommunityQuestion[];
  searchQuery: string;
  featuredCount: number;
  isOpen: boolean; // mobile drawer open
  onClose: () => void;
  onSetActiveTab: (tab: TabMode) => void;
  onSetSortMode: (mode: SortMode) => void;
  onSetFilterStatus: (s: "all" | "open" | "solved") => void;
  onSetFilterTag: (tag: string | null) => void;
  onSetMyQuestionsOnly: (v: boolean) => void;
  onSetMyAnswersOnly: (v: boolean) => void;
  onSetWatchingOnly: (v: boolean) => void;
  onSetBrandFilterActive: (v: boolean) => void;
  onOpenBrandPicker: () => void;
  onSetSearchQuery: (q: string) => void;
}

const sortOptions: { id: SortMode; label: string; icon: string }[] = [
  { id: "newest", label: "Newest", icon: "ri-time-line" },
  { id: "trending", label: "Trending", icon: "ri-fire-line" },
  { id: "most_votes", label: "Most Votes", icon: "ri-arrow-up-line" },
  { id: "most_answers", label: "Most Answers", icon: "ri-chat-3-line" },
  { id: "unanswered", label: "Unanswered", icon: "ri-question-mark" },
];

export default function CommunitySidebar({
  user, isMod, activeTab, sortMode, filterStatus, filterTag,
  myQuestionsOnly, myAnswersOnly, watchingOnly,
  brandInterests, brandFilterActive, questions,
  myQuestions, myAnsweredQuestions, watchingQuestions,
  searchQuery, featuredCount, isOpen, onClose,
  onSetActiveTab, onSetSortMode, onSetFilterStatus, onSetFilterTag,
  onSetMyQuestionsOnly, onSetMyAnswersOnly, onSetWatchingOnly,
  onSetBrandFilterActive, onOpenBrandPicker, onSetSearchQuery,
}: Props) {
  const [localSearch, setLocalSearch] = useState(searchQuery);

  const handleSearchChange = (v: string) => {
    setLocalSearch(v);
    onSetSearchQuery(v);
  };

  const sidebarContent = (
    <div className="flex flex-col gap-0">
      {/* Tab switcher */}
      <div className="mb-4 flex gap-1 p-1 rounded-xl flex-wrap bg-[var(--color-surface)] border border-[var(--color-surface-border)]">
        <button
          onClick={() => { onSetActiveTab("all"); onSetMyQuestionsOnly(false); onSetMyAnswersOnly(false); onSetWatchingOnly(false); onClose(); }}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${activeTab === "all" ? "bg-[var(--color-card)] text-[var(--color-ink-primary)] border border-[var(--color-surface-border)]" : "text-[var(--color-ink-tertiary)]"}`}
        >
          <i className="ri-list-check text-xs" />All
        </button>
        <button
          onClick={() => { onSetActiveTab("featured"); onSetMyQuestionsOnly(false); onSetMyAnswersOnly(false); onSetWatchingOnly(false); onClose(); }}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${activeTab === "featured" ? "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" : "text-[var(--color-ink-tertiary)]"}`}
        >
          <i className="ri-star-line text-xs" />Featured
          {featuredCount > 0 && (
            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${activeTab === "featured" ? "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)]" : "bg-[var(--color-surface-border)] text-[var(--color-ink-tertiary)]"}`}>{featuredCount}</span>
          )}
        </button>
      </div>

      {/* Platform Help shortcut */}
      <button
        onClick={() => { onSetFilterTag(filterTag === "Platform Help" ? null : "Platform Help"); onSetActiveTab("all"); onSetMyQuestionsOnly(false); onSetMyAnswersOnly(false); onSetWatchingOnly(false); onClose(); }}
        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-sm font-bold transition-colors cursor-pointer mb-4 min-h-[44px] ${filterTag === "Platform Help" ? "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]" : "bg-[var(--color-surface)] border-[var(--color-surface-border)] text-[var(--color-ink-tertiary)]"}`}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <i className="ri-question-mark text-sm" />
        </div>
        <span className="flex-1 text-left text-sm">Platform Help</span>
        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap ${filterTag === "Platform Help" ? "bg-[var(--color-success)]/10 text-[var(--color-success)]" : "bg-[var(--color-surface-border)] text-[var(--color-ink-tertiary)]"}`}>5</span>
      </button>

      {/* Brand filter */}
      {user && brandInterests.length > 0 && (
        <div className="mb-4">
          <button
            onClick={() => onSetBrandFilterActive(!brandFilterActive)}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-sm font-bold transition-colors cursor-pointer min-h-[44px] ${brandFilterActive ? "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)]" : "bg-[var(--color-surface)] border-[var(--color-surface-border)] text-[var(--color-ink-tertiary)]"}`}
          >
            <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
              <i className="ri-building-line text-sm" />
            </div>
            <span className="flex-1 text-left text-sm">My Brands</span>
            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap ${brandFilterActive ? "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)]" : "bg-[var(--color-surface-border)] text-[var(--color-ink-tertiary)]"}`}>{brandInterests.length}</span>
          </button>
          {brandFilterActive && (
            <div className="mt-1.5 px-1 flex flex-wrap gap-1">
              {brandInterests.slice(0, 4).map((b) => (
                <span key={b.brand} className="text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap text-[var(--color-ink-tertiary)] bg-[var(--color-surface)] border border-[var(--color-surface-border)]">{b.brand.split(" ")[0]}</span>
              ))}
              {brandInterests.length > 4 && <span className="text-[9px] text-[var(--color-ink-tertiary)]">+{brandInterests.length - 4}</span>}
            </div>
          )}
          <button onClick={onOpenBrandPicker} className="mt-1 text-[10px] flex items-center gap-1 cursor-pointer px-1 text-[var(--color-ink-tertiary)] hover:text-[var(--color-success)] transition-colors">
            <i className="ri-pencil-line text-[10px]" />Edit brand preferences
          </button>
        </div>
      )}

      {user && brandInterests.length === 0 && (
        <div className="mb-4">
          <button onClick={onOpenBrandPicker} className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-[var(--color-surface-border)] text-xs text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-secondary)] hover:border-stone-400 transition-colors cursor-pointer min-h-[44px]">
            <i className="ri-building-line text-xs" />
            <span className="flex-1 text-left">Set brand preferences</span>
            <i className="ri-arrow-right-line text-xs" />
          </button>
        </div>
      )}

      {/* My Questions / Answers / Watching */}
      {user && (
        <div className="mb-4 flex flex-col gap-1">
          {[
            { label: "My Questions", icon: "ri-user-3-line", active: myQuestionsOnly, count: myQuestions.length, onClick: () => { onSetMyQuestionsOnly(!myQuestionsOnly); onSetMyAnswersOnly(false); onSetWatchingOnly(false); onSetActiveTab("all"); onClose(); }, color: "green" },
            { label: "My Answers", icon: "ri-chat-3-line", active: myAnswersOnly, count: myAnsweredQuestions.length, onClick: () => { onSetMyAnswersOnly(!myAnswersOnly); onSetMyQuestionsOnly(false); onSetWatchingOnly(false); onSetActiveTab("all"); onClose(); }, color: "green" },
            { label: "Watching", icon: "ri-notification-3-line", active: watchingOnly, count: watchingQuestions.length, onClick: () => { onSetWatchingOnly(!watchingOnly); onSetMyQuestionsOnly(false); onSetMyAnswersOnly(false); onSetActiveTab("all"); onClose(); }, color: "amber" },
          ].map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-sm font-bold transition-colors cursor-pointer min-h-[44px] ${item.active ? (item.color === "amber" ? "bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[var(--color-warning)]" : "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]") : "bg-[var(--color-surface)] border-[var(--color-surface-border)] text-[var(--color-ink-tertiary)]"}`}
            >
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                <i className={`${item.icon} text-sm`} />
              </div>
              <span className="flex-1 text-left text-sm">{item.label}</span>
              {item.count > 0 && (
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap ${item.active ? (item.color === "amber" ? "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)]" : "bg-[var(--color-success)]/10 text-[var(--color-success)]") : "bg-[var(--color-surface-border)] text-[var(--color-ink-tertiary)]"}`}>{item.count}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="relative mb-4">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--color-ink-tertiary)]" />
        <input
          type="text"
          placeholder="Search questions..."
          value={localSearch}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="w-full rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none bg-[var(--color-card)] border border-[var(--color-surface-border)] text-[var(--color-ink-primary)] focus:border-[var(--color-success)]/30 min-h-[44px]"
        />
      </div>

      {/* Sort */}
      <div className="mb-4">
        <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-[var(--color-ink-tertiary)]">Sort By</p>
        {sortOptions.map((s) => (
          <button
            key={s.id}
            onClick={() => { onSetSortMode(s.id); onClose(); }}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm mb-1 transition-colors cursor-pointer text-left min-h-[44px] ${sortMode === s.id ? "bg-[var(--color-success)]/8 text-[var(--color-success)] border border-[var(--color-success)]/20" : "text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-secondary)]"}`}
          >
            <i className={`text-xs ${s.icon}`} />{s.label}
            {s.id === "unanswered" && questions.filter(q => q.answer_count === 0 && q.status === "approved").length > 0 && (
              <span className="ml-auto text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)]">{questions.filter(q => q.answer_count === 0 && q.status === "approved").length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Status filter */}
      <div className="mb-4">
        <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-[var(--color-ink-tertiary)]">Status</p>
        {(["all", "open", "solved"] as const).map((s) => (
          <button
            key={s}
            onClick={() => { onSetFilterStatus(s); onClose(); }}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm mb-1 transition-colors cursor-pointer text-left min-h-[44px] ${filterStatus === s ? "bg-[var(--color-success)]/8 text-[var(--color-success)] border border-[var(--color-success)]/20" : "text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-secondary)]"}`}
          >
            <i className={`text-xs ${s === "all" ? "ri-list-check" : s === "open" ? "ri-time-line" : "ri-checkbox-circle-line"}`} />
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {/* Tag Cloud */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-[var(--color-ink-tertiary)]">Filter by Tag</p>
        <TagCloud selectedTag={filterTag} onSelectTag={(t) => { onSetFilterTag(t); onClose(); }} />
        {filterTag && (
          <button onClick={() => { onSetFilterTag(null); onClose(); }} className="mt-2 text-[10px] flex items-center gap-1 cursor-pointer whitespace-nowrap text-[var(--color-ink-tertiary)] hover:text-[var(--color-success)] transition-colors min-h-[44px]">
            <i className="ri-close-line" />Clear filter
          </button>
        )}
      </div>

      {/* Leaderboard */}
      <div className="mt-4 pt-4 border-t border-[var(--color-surface-border)]">
        <CommunityLeaderboard />
      </div>

      {/* Community Hub */}
      {isMod && (
        <div className="mt-6 pt-4 border-t border-[var(--color-surface-border)]">
          <a href="/moderation" className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-[var(--color-ink-tertiary)] border border-[var(--color-surface-border)] hover:text-[var(--color-warning)] hover:border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] min-h-[44px]">
            <i className="ri-heart-pulse-line text-xs" />
            Advocate Hub
            <i className="ri-arrow-right-line text-xs ml-auto" />
          </a>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden lg:block lg:w-56 flex-shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile/tablet drawer overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-[200] lg:hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
          <div className="absolute left-0 top-0 bottom-0 w-72 bg-[var(--color-card)] overflow-y-auto p-5 flex flex-col gap-0">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-black text-[var(--color-ink-primary)]">Filters</p>
              <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg border border-[var(--color-surface-border)] cursor-pointer text-[var(--color-ink-tertiary)]">
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
