import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

const REQUEST_AREAS = [
  {
    group: "Learn Modules",
    icon: "ri-book-open-line",
    color: "text-[#f97316]",
    items: [
      { id: "electrical-basics", label: "Electrical 101" },
      { id: "electrical-deep-dive", label: "Electrical Deep Dive" },
      { id: "guides", label: "How-To Guides" },
      { id: "troubleshooting", label: "Troubleshooting" },
      { id: "regulations", label: "Regulations" },
      { id: "faq", label: "FAQ" },
      { id: "glossary", label: "Glossary" },
      { id: "buyers-guide", label: "Buyer's Guide" },
      { id: "resource-hub", label: "Resource Hub" },
    ],
  },
  {
    group: "Tools & Calculators",
    icon: "ri-tools-line",
    color: "text-[var(--color-info)]",
    items: [
      { id: "my-rigs", label: "My Rigs" },
      { id: "locations", label: "Locations" },
      { id: "loads", label: "Load Planner" },
      { id: "component-wizard", label: "Component Wizard" },
      { id: "cable-checker", label: "Cable & Fuse Checker" },
      { id: "panel-checker", label: "Panel Compatibility Checker" },
      { id: "solar-wiring", label: "Solar Wiring Config" },
      { id: "battery-bank", label: "Battery Bank Config" },
      { id: "voltage-upgrade", label: "Voltage Upgrade Calculator" },
      { id: "lithium-upgrade", label: "Lithium Upgrade Calculator" },
    ],
  },
];

// Flat list for label lookup
const ALL_AREAS = REQUEST_AREAS.flatMap((g) => g.items);

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultPage?: string;
}

type SubmitState = "idle" | "submitting" | "done" | "error";

export default function LearnRequestModal({ isOpen, onClose, defaultPage }: Props) {
  const { user } = useAuth();
  const [page, setPage] = useState(defaultPage ?? "electrical-basics");
  const [text, setText] = useState("");
  const [submitState, setSubmitState] = useState<SubmitState>("idle");

  const pageLabel = ALL_AREAS.find((p) => p.id === page)?.label ?? page;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !text.trim() || submitState !== "idle") return;
    setSubmitState("submitting");

    const { data: inserted, error } = await supabase.from("learn_requests").insert({
      user_id: user.id,
      page,
      page_label: pageLabel,
      request_text: text.trim(),
    }).select().maybeSingle();

    if (error) {
      setSubmitState("error");
    } else {
      // Fire unified-notify (non-blocking)
      if (inserted) {
        fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/unified-notify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "learn_request", record: { ...inserted, user_id: user.id, submitter_email: user.email } }),
        }).catch(() => {});
      }
      setSubmitState("done");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white border border-surface-border rounded-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center bg-primary/10 rounded-lg">
              <i className="ri-lightbulb-line text-primary text-sm" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink">Suggest Content</h3>
              <p className="text-[10px] text-ink-muted">Request something to be added to a learn module</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-surface-subtle hover:bg-surface-muted text-ink-muted hover:text-ink transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {!user ? (
            <div className="text-center py-6">
              <div className="w-12 h-12 flex items-center justify-center bg-surface-subtle rounded-xl mx-auto mb-3">
                <i className="ri-lock-line text-ink-muted text-xl" />
              </div>
              <p className="text-sm font-semibold text-ink mb-1">Sign in to suggest content</p>
              <p className="text-xs text-ink-muted mb-4">You need to be logged in to submit a request. We&apos;ll notify you when it&apos;s reviewed.</p>
              <Link
                to="/auth"
                onClick={onClose}
                className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-colors cursor-pointer"
              >
                Sign In
              </Link>
            </div>
          ) : submitState === "done" ? (
            <div className="text-center py-6">
              <div className="w-12 h-12 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] rounded-xl mx-auto mb-3">
                <i className="ri-check-line text-[var(--color-success)] text-xl" />
              </div>
              <p className="text-sm font-semibold text-ink mb-1">Request submitted!</p>
              <p className="text-xs text-ink-muted mb-4 leading-relaxed">
                We&apos;ll review your suggestion and notify you by email when it&apos;s been actioned. You can track your requests in your profile.
              </p>
              <div className="flex gap-2 justify-center">
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-surface-border text-ink-muted hover:text-ink text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Close
                </button>
                <Link
                  to="/profile"
                  onClick={onClose}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary/10 border border-primary/30 text-primary text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  View in Profile <i className="ri-arrow-right-line text-xs" />
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} data-readdy-form>
              <div className="mb-4">
                <label className="block text-xs font-semibold text-ink-muted mb-1.5">Which area?</label>
                <select
                  value={page}
                  onChange={(e) => setPage(e.target.value)}
                  className="w-full bg-surface-subtle border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-primary/50 transition-colors cursor-pointer"
                >
                  {REQUEST_AREAS.map((group) => (
                    <optgroup key={group.group} label={group.group} className="bg-white text-ink-muted">
                      {group.items.map((p) => (
                        <option key={p.id} value={p.id} className="bg-white text-ink">
                          {p.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="mb-4">
                <label className="block text-xs font-semibold text-ink-muted mb-1.5">
                  What would you like to see added?
                </label>
                <textarea
                  name="request_text"
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, 500))}
                  placeholder="e.g. A section on how to size a DC-DC charger for a 24V system, or a worked example for a boat installation..."
                  rows={4}
                  maxLength={500}
                  required
                  className="w-full bg-surface-subtle border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none focus:border-primary/50 transition-colors resize-none"
                />
                <p className="text-[10px] text-ink-faint mt-1 text-right">{text.length}/500</p>
              </div>

              {submitState === "error" && (
                <p className="text-xs text-[var(--color-danger)] mb-3">Something went wrong. Please try again.</p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-surface-border text-ink-muted hover:text-ink text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!text.trim() || submitState === "submitting"}
                  className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {submitState === "submitting" ? (
                    <><div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />Submitting...</>
                  ) : (
                    <><i className="ri-send-plane-line text-sm" />Submit Request</>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// Inline trigger button for use at the bottom of learn pages
export function SuggestContentButton({ page }: { page: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-subtle border border-surface-border hover:border-surface-border text-ink-muted hover:text-ink text-xs font-medium transition-all cursor-pointer whitespace-nowrap"
      >
        <div className="w-4 h-4 flex items-center justify-center">
          <i className="ri-lightbulb-line text-primary text-sm" />
        </div>
        Suggest something to add
      </button>
      <LearnRequestModal isOpen={open} onClose={() => setOpen(false)} defaultPage={page} />
    </>
  );
}
