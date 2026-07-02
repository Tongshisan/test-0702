import { Link } from "react-router-dom";

interface LastRead {
  page: string;
  pageLabel: string;
  sectionId: string;
  sectionLabel: string;
}

interface Props {
  lastRead: LastRead | null;
}

export default function ContinueStrip({ lastRead }: Props) {
  if (!lastRead) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-4 flex items-center gap-4">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 bg-stone-50">
          <i className="ri-book-open-line text-base text-stone-400" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold text-stone-700">Start your learning journey</p>
          <p className="text-xs text-stone-400">Electrical 101 is the best place to begin — no engineering degree required.</p>
        </div>
        <Link
          to="/electrical-basics"
          className="flex items-center gap-1.5 text-white text-xs font-bold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: "var(--color-learn)" }}
        >
          Start Reading <i className="ri-arrow-right-line" />
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 flex items-center gap-4">
      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn-10)" }}>
        <i className="ri-bookmark-line text-base" style={{ color: "var(--color-learn)" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-0.5">Continue where you left off</p>
        <p className="text-sm font-bold text-stone-800 truncate">{lastRead.sectionLabel}</p>
        <p className="text-xs text-stone-400">{lastRead.pageLabel}</p>
      </div>
      <Link
        to={`${lastRead.page}#${lastRead.sectionId}`}
        className="flex items-center gap-1.5 text-white text-xs font-bold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0"
        style={{ background: "var(--color-learn)" }}
      >
        Resume <i className="ri-arrow-right-line" />
      </Link>
    </div>
  );
}