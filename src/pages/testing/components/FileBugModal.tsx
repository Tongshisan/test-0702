import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { type BugPriority, PRIORITY_CONFIG } from "./bugReportConstants";

interface FileBugModalProps {
  onClose: () => void;
  onSubmitted: () => void;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  initialUrl?: string;
  initialPath?: string;
  initialFeatureContext?: string;
}

export function FileBugModal({ onClose, onSubmitted, accent, border, text, textMuted, textFaint, initialUrl, initialPath, initialFeatureContext }: FileBugModalProps) {
  const { user, profile } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState("");
  const [priority, setPriority] = useState<BugPriority>("medium");
  const [pageUrl, setPageUrl] = useState(initialUrl ?? window.location.href);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [similarBugs, setSimilarBugs] = useState<{ id: string; title: string; status: string; priority: string }[]>([]);
  const [checkingDupes, setCheckingDupes] = useState(false);

  // Pre-fill title with feature context when coming from "Found a bug" shortcut
  useEffect(() => {
    if (initialFeatureContext) {
      setTitle(`[${initialFeatureContext}] `);
    }
  }, [initialFeatureContext]);

  // Duplicate detection — debounced on title change
  useEffect(() => {
    if (title.trim().length < 5) { setSimilarBugs([]); return; }
    const timeout = setTimeout(async () => {
      setCheckingDupes(true);
      const path = initialPath ?? "/";
      const { data } = await supabase
        .from("bug_reports")
        .select("id, title, status, priority")
        .eq("page_path", path)
        .in("status", ["open", "investigating"])
        .limit(5);
      if (data && data.length > 0) {
        // Simple fuzzy match — show if title words overlap
        const titleWords = title.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
        const matches = (data as { id: string; title: string; status: string; priority: string }[]).filter((b) => {
          const bugWords = b.title.toLowerCase().split(/\s+/);
          return titleWords.some((w) => bugWords.some((bw) => bw.includes(w) || w.includes(bw)));
        });
        setSimilarBugs(matches);
      } else {
        setSimilarBugs([]);
      }
      setCheckingDupes(false);
    }, 600);
    return () => clearTimeout(timeout);
  }, [title, initialPath]);

  const handleSubmit = async () => {
    if (!user || !title.trim() || !description.trim()) {
      setError("Title and description are required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const { error: err } = await supabase.from("bug_reports").insert({
      filed_by: user.id,
      filed_by_email: user.email ?? profile?.email,
      filed_by_name: profile?.display_name ?? user.email?.split("@")[0],
      page_url: pageUrl,
      page_path: initialPath ?? new URL(pageUrl).pathname,
      title: title.trim(),
      description: description.trim(),
      steps_to_reproduce: steps.trim() || null,
      priority,
      tester_role: profile?.role ?? null,
      browser_info: navigator.userAgent,
      screen_size: `${window.screen.width}x${window.screen.height}`,
    });
    setSubmitting(false);
    if (err) { setError("Failed to submit. Please try again."); return; }

    // Notify all admins if critical or high priority
    if (priority === "critical" || priority === "high") {
      const { data: admins } = await supabase
        .from("profiles")
        .select("id")
        .eq("role", "admin");
      if (admins && admins.length > 0) {
        await supabase.from("community_notifications").insert(
          admins.map((a: { id: string }) => ({
            user_id: a.id,
            type: priority === "critical" ? "critical_bug_filed" : "high_bug_filed",
            title: `${priority === "critical" ? "Critical" : "High"} bug filed: ${title.trim().slice(0, 60)}`,
            body: `On ${initialPath ?? pageUrl} by ${profile?.display_name ?? user.email}`,
            link: "/admin?tab=bug_reports",
            is_read: false,
            created_at: new Date().toISOString(),
          }))
        );
      }
    }

    onSubmitted();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #0000.5)" }}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden flex flex-col" style={{ background: "#fff", maxHeight: "90vh" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${border}` }}>
          <div>
            <h2 className="text-sm font-black" style={{ color: text }}>Report a Bug</h2>
            <p className="text-[11px] mt-0.5" style={{ color: textFaint }}>Be specific — more detail = faster fix</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: textMuted }}>
            <i className="ri-close-line" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-4">
          {/* Page URL */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Page URL</label>
            <input
              value={pageUrl}
              onChange={(e) => setPageUrl(e.target.value)}
              className="w-full rounded-xl px-3 py-2.5 text-xs font-mono focus:outline-none"
              style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
            />
          </div>

          {/* Title */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Bug Title <span className="text-[var(--color-danger)]">*</span></label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short, specific summary of what's broken"
              maxLength={120}
              className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
              style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
            />
          </div>

          {/* Similar bugs hint */}
          {(checkingDupes || similarBugs.length > 0) && (
            <div className="rounded-xl p-3" style={{ background: "rgba(234,179,8,0.06)", border: "1px solid rgba(234,179,8,0.25)" }}>
              {checkingDupes ? (
                <p className="text-[10px]" style={{ color: textMuted }}>Checking for similar reports on this page...</p>
              ) : (
                <>
                  <p className="text-[10px] font-bold mb-2" style={{ color: "#92400e" }}>
                    <i className="ri-error-warning-line mr-1" />
                    {similarBugs.length} similar open bug{similarBugs.length > 1 ? "s" : ""} already filed on this page — check before submitting:
                  </p>
                  <div className="flex flex-col gap-1">
                    {similarBugs.map((b) => (
                      <div key={b.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg" style={{ background: "rgba(255,255,255,0.7)" }}>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${PRIORITY_CONFIG[b.priority as BugPriority]?.bg ?? "#f2ede6"}`, color: PRIORITY_CONFIG[b.priority as BugPriority]?.color ?? textMuted }}>
                          {b.priority}
                        </span>
                        <p className="text-[10px] flex-1 truncate" style={{ color: textMuted }}>{b.title}</p>
                        <span className="text-[9px]" style={{ color: textFaint }}>{b.status}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] mt-2" style={{ color: textMuted }}>You can still submit if yours is different.</p>
                </>
              )}
            </div>
          )}

          {/* Priority */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Priority</label>
            <div className="flex gap-2 flex-wrap">
              {(["critical", "high", "medium", "low"] as BugPriority[]).map((p) => {
                const cfg = PRIORITY_CONFIG[p];
                const isActive = priority === p;
                return (
                  <button
                    key={p}
                    onClick={() => setPriority(p)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
                    style={isActive
                      ? { background: cfg.bg, borderColor: cfg.border, color: cfg.color }
                      : { background: "transparent", borderColor: border, color: textMuted }
                    }
                  >
                    <i className={`${cfg.icon} text-xs`} />
                    {cfg.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] mt-1.5" style={{ color: textFaint }}>
              {priority === "critical" && "App-breaking — blocks testing entirely"}
              {priority === "high" && "Major feature broken, significant user impact"}
              {priority === "medium" && "Feature degraded but has a workaround"}
              {priority === "low" && "Minor visual or cosmetic issue"}
            </p>
          </div>

          {/* Description */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>What happened? <span className="text-[var(--color-danger)]">*</span></label>
            <textarea
              value={description}
              onChange={(e) => { if (e.target.value.length <= 500) setDescription(e.target.value); }}
              placeholder="Describe what went wrong. Include what you expected vs what actually happened."
              rows={4}
              maxLength={500}
              className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
              style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
            />
            <p className="text-[10px] text-right mt-0.5" style={{ color: textFaint }}>{description.length}/500</p>
          </div>

          {/* Steps to reproduce */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Steps to reproduce <span style={{ color: textFaint }}>(optional)</span></label>
            <textarea
              value={steps}
              onChange={(e) => { if (e.target.value.length <= 500) setSteps(e.target.value); }}
              placeholder={"1. Go to...\n2. Click...\n3. Expected X, got Y"}
              rows={3}
              maxLength={500}
              className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
              style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
            />
            <p className="text-[10px] text-right mt-0.5" style={{ color: textFaint }}>{steps.length}/500</p>
          </div>

          {error && (
            <div className="px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
              <p className="text-xs text-[var(--color-danger)]">{error}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-4 flex items-center gap-3" style={{ borderTop: `1px solid ${border}` }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ border: `1px solid ${border}`, color: textMuted }}>
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || !title.trim() || !description.trim()}
            className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
            style={{ background: accent }}
          >
            {submitting ? "Submitting…" : "File Bug Report"}
          </button>
        </div>
      </div>
    </div>
  );
}