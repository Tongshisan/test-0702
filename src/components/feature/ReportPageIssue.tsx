import { useState } from "react";
import { useLocation } from "react-router-dom";
import FeedbackDrawer from "@/components/feature/FeedbackDrawer";

type IssueType = "bug" | "data" | "feature";

interface ReportPageIssueProps {
  /**
   * Context label shown in the pre-filled title — e.g. "Cable & Fuse Checker"
   * or "Electrical Basics — Ohm's Law section"
   */
  pageLabel: string;
  /**
   * Default tab to open. Tools → "bug" (calculation error). Learn → "data" (wrong info).
   * Defaults to "bug".
   */
  defaultType?: IssueType;
  /**
   * Optional extra field name pre-fill — e.g. "Fuse size formula"
   */
  fieldName?: string;
  /** Visual variant: "inline" (default) shows a subtle text link; "banner" shows a small strip */
  variant?: "inline" | "banner";
}

/**
 * Contextual "Found an error?" link for Tools and Learn pages.
 * Opens the FeedbackDrawer pre-filled with the page context.
 * Designed to sit at the bottom of a page or section — unobtrusive but always accessible.
 */
export default function ReportPageIssue({
  pageLabel,
  defaultType = "bug",
  fieldName,
  variant = "inline",
}: ReportPageIssueProps) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const context = {
    prefillType: defaultType as IssueType,
    productName: pageLabel,
    fieldName: fieldName,
    reportedValue: location.pathname,
  };

  if (variant === "banner") {
    return (
      <>
        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-white/3 border border-white/8 rounded-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 flex-shrink-0">
              <i className="ri-flag-line text-white/30 text-sm" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white/50">Found an error on this page?</p>
              <p className="text-[10px] text-white/25 mt-0.5 truncate">
                {defaultType === "bug"
                  ? "Report a calculation error, broken feature, or unexpected result"
                  : "Report incorrect information, outdated specs, or missing content"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/6 border border-white/12 hover:bg-white/10 hover:border-white/20 text-[10px] font-semibold text-white/50 hover:text-white transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
          >
            <i className="ri-flag-line text-[10px]" />
            Report issue
          </button>
        </div>

        <FeedbackDrawer open={open} onClose={() => setOpen(false)} context={context} />
      </>
    );
  }

  // Default: inline subtle link
  return (
    <>
      <div className="flex items-center justify-center gap-1.5 py-2">
        <i className="ri-flag-line text-white/15 text-[10px]" />
        <button
          onClick={() => setOpen(true)}
          className="text-[10px] text-white/20 hover:text-white/50 transition-colors cursor-pointer"
        >
          Found an error or something missing?{" "}
          <span className="underline underline-offset-2">Report it</span>
        </button>
      </div>

      <FeedbackDrawer open={open} onClose={() => setOpen(false)} context={context} />
    </>
  );
}
