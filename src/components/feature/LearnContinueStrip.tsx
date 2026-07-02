import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { safeParseJson } from "@/lib/safeStorage";

const LAST_SECTION_KEY = "learn_last_section_v1";

interface LastSection {
  page: string;
  pageLabel: string;
  sectionId: string;
  sectionLabel: string;
  savedAt: string;
}

function loadLastSection(): LastSection | null {
  try {
    const raw = localStorage.getItem(LAST_SECTION_KEY);
    return safeParseJson(raw, null) as LastSection | null;
  } catch {
    return null;
  }
}

export function saveLastSection(data: Omit<LastSection, "savedAt">) {
  try {
    localStorage.setItem(LAST_SECTION_KEY, JSON.stringify({ ...data, savedAt: new Date().toISOString() }));
  } catch {
    // noop
  }
}

interface Props {
  /** The current page path — used to suppress the strip when already on that page */
  currentPage: string;
}

/**
 * Shows a "Continue where you left off" strip if the user has a saved section
 * from a different learn page. Appears below the LearnPathStrip.
 */
export default function LearnContinueStrip({ currentPage }: Props) {
  const [last, setLast] = useState<LastSection | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const data = loadLastSection();
    if (data && data.page !== currentPage) {
      setLast(data);
    }
  }, [currentPage]);

  if (!last || dismissed) return null;

  return (
    <div className="border-b border-stone-200 bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]/60">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-2">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
            <i className="ri-bookmark-line text-[var(--color-warning)] text-xs" />
          </div>
          <p className="text-xs text-stone-600 flex-1 min-w-0">
            <span className="font-semibold text-stone-800">Continue where you left off:</span>
            {" "}{last.pageLabel} — {last.sectionLabel}
          </p>
          <Link
            to={`${last.page}#${last.sectionId}`}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap cursor-pointer transition-opacity hover:opacity-80"
            style={{ background: "rgba(217,119,6,0.12)", color: "#b45309", border: "1px solid rgba(217,119,6,0.25)" }}
          >
            <i className="ri-arrow-right-line text-[10px]" />
            Jump back
          </Link>
          <button
            onClick={() => setDismissed(true)}
            className="w-5 h-5 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0 text-stone-400 hover:text-stone-600 transition-colors"
            aria-label="Dismiss"
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      </div>
    </div>
  );
}
