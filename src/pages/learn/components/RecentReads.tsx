import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { safeParseJson } from "@/lib/safeStorage";

interface ReadEntry {
  page: string;
  pageLabel: string;
  sectionId: string;
  sectionLabel: string;
  timestamp: number;
}

const READ_HISTORY_KEY = "learn_read_history_v1";
const PAGE_LABELS: Record<string, string> = {
  "/electrical-basics": "Electrical 101",
  "/electrical-deep-dive": "Deep Dive",
  "/guides": "How-To Guides",
  "/troubleshooting": "Troubleshooting",
  "/faq": "FAQ",
  "/buyers-guide": "Buyer's Guide",
  "/regulations": "Regulations",
  "/glossary": "Glossary",
};

function loadReadHistory(): ReadEntry[] {
  try {
    const raw = localStorage.getItem(READ_HISTORY_KEY);
    if (!raw) return [];
    const parsed = safeParseJson(raw, [] as ReadEntry[]);
    // Only keep entries from last 30 days
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return parsed.filter((e) => e.timestamp > cutoff).slice(0, 5);
  } catch {
    return [];
  }
}

function formatTimeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

export default function RecentReads() {
  const [reads, setReads] = useState<ReadEntry[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setReads(loadReadHistory());
    setMounted(true);
  }, []);

  if (!mounted || reads.length === 0) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <p className="text-sm font-bold text-stone-700 mb-1">Recent Activity</p>
        <p className="text-xs text-stone-400">Start reading and your activity will appear here.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-stone-800">Recent Activity</h2>
        <span className="text-[10px] text-stone-400">{reads.length} recent</span>
      </div>
      <div className="flex flex-col gap-2">
        {reads.map((read, i) => (
          <Link
            key={`${read.page}-${read.sectionId}-${i}`}
            to={`${read.page}#${read.sectionId}`}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-stone-200 bg-white transition-all hover:border-stone-300 cursor-pointer"
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 bg-stone-50">
              <i className="ri-time-line text-sm text-stone-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-stone-700 truncate">{read.sectionLabel}</p>
              <p className="text-[10px] text-stone-400">{PAGE_LABELS[read.page] ?? read.pageLabel}</p>
            </div>
            <span className="text-[10px] text-stone-400 flex-shrink-0">{formatTimeAgo(read.timestamp)}</span>
            <i className="ri-arrow-right-line text-xs text-stone-300 flex-shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}