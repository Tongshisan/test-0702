import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface SpecTask {
  id: string;
  product_id: string;
  field_name: string;
  current_value: string | null;
  source_url: string | null;
  status: string;
  priority: string | null;
  created_at: string;
  productName?: string;
  productBrand?: string;
}

interface QuickReviewModalProps {
  task: SpecTask;
  onClose: () => void;
  onComplete: (taskId: string) => void;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

function QuickReviewModal({
  task,
  onClose,
  onComplete,
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
}: QuickReviewModalProps) {
  const { user } = useAuth();
  const [verdict, setVerdict] = useState<"confirmed" | "corrected" | null>(null);
  const [correctedValue, setCorrectedValue] = useState("");
  const [sourceUrl, setSourceUrl] = useState(task.source_url ?? "");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    if (!verdict || !user) return;
    setSubmitting(true);
    try {
      await supabase.from("product_spec_reviews").update({
        status: "confirmed",
        claimed_by: user.id,
        last_reviewed_at: new Date().toISOString(),
        reviewer_notes: notes || null,
        source_url: sourceUrl || null,
        corrected_value: verdict === "corrected" ? correctedValue : null,
      }).eq("id", task.id);

      setDone(true);
      setTimeout(() => {
        onComplete(task.id);
        onClose();
      }, 1000);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl max-h-[90vh] overflow-y-auto"
        style={{ background: cardBg, border: `1px solid ${border}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-5 py-4 sticky top-0 z-10 rounded-t-2xl"
          style={{ background: cardBg, borderBottom: `1px solid ${border}` }}
        >
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${accent}15` }}
          >
            <i className="ri-database-2-line text-base" style={{ color: accent }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold truncate" style={{ color: text }}>
              Quick Spec Check
            </p>
            <p className="text-[10px] truncate" style={{ color: textFaint }}>
              {task.productBrand} · {task.productName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
            style={{ color: textMuted }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {/* What to check */}
          <div
            className="rounded-xl p-3"
            style={{ background: `${accent}06`, border: `1px solid ${accent}20` }}
          >
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>
              Field to verify
            </p>
            <p className="text-sm font-bold" style={{ color: text }}>
              {task.field_name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
            </p>
            {task.current_value && (
              <p className="text-xs mt-1" style={{ color: textMuted }}>
                Current value: <strong style={{ color: text }}>{task.current_value}</strong>
              </p>
            )}
          </div>

          {/* Source URL */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>
              Source URL (manufacturer spec sheet)
            </p>
            <input
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://manufacturer.com/product-spec.pdf"
              className="w-full px-3 py-2 rounded-xl text-xs focus:outline-none"
              style={{ border: `1px solid ${border}`, color: text, background: `${textFaint}08` }}
            />
            {task.source_url && (
              <a
                href={task.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 mt-1.5 text-[10px] cursor-pointer"
                style={{ color: accent }}
              >
                <i className="ri-external-link-line text-[9px]" />
                Open existing source
              </a>
            )}
          </div>

          {/* Verdict */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>
              Your verdict
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setVerdict("confirmed")}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold cursor-pointer transition-all"
                style={{
                  border: `1px solid ${verdict === "confirmed" ? "var(--color-success)" : border}`,
                  background: verdict === "confirmed" ? "#22c55e12" : sidebarBg,
                  color: verdict === "confirmed" ? "var(--color-success)" : textMuted,
                }}
              >
                <i className="ri-checkbox-circle-line" />
                Looks correct
              </button>
              <button
                onClick={() => setVerdict("corrected")}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold cursor-pointer transition-all"
                style={{
                  border: `1px solid ${verdict === "corrected" ? "#f97316" : border}`,
                  background: verdict === "corrected" ? "#f9731612" : sidebarBg,
                  color: verdict === "corrected" ? "#f97316" : textMuted,
                }}
              >
                <i className="ri-edit-line" />
                Needs correction
              </button>
            </div>
          </div>

          {/* Corrected value */}
          {verdict === "corrected" && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>
                Correct value
              </p>
              <input
                value={correctedValue}
                onChange={(e) => setCorrectedValue(e.target.value)}
                placeholder="Enter the correct value from the spec sheet..."
                className="w-full px-3 py-2 rounded-xl text-xs focus:outline-none"
                style={{ border: `1px solid ${border}`, color: text, background: `${textFaint}08` }}
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>
              Notes (optional)
            </p>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any context about this spec..."
              rows={2}
              maxLength={300}
              className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none resize-none"
              style={{ border: `1px solid ${border}`, color: text, background: `${textFaint}08` }}
            />
          </div>

          <button
            onClick={handleSubmit}
            disabled={!verdict || submitting || done || (verdict === "corrected" && !correctedValue.trim())}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-50"
            style={{ background: done ? "var(--color-success)" : accent }}
          >
            {done ? (
              <><i className="ri-check-line" />Submitted!</>
            ) : submitting ? (
              <><i className="ri-loader-3-line animate-spin" />Submitting...</>
            ) : (
              <><i className="ri-send-plane-line" />Submit review</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SpecQuickReviewPanel({
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
}: {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tasks, setTasks] = useState<SpecTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState<SpecTask | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sessionCount, setSessionCount] = useState(0);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from("product_spec_reviews")
        .select("id, product_id, field_name, current_value, source_url, status, priority, created_at")
        .eq("status", "pending")
        .is("claimed_by", null)
        .order("priority", { ascending: false })
        .limit(10);

      if (!data || data.length === 0) {
        setTasks([]);
        setLoading(false);
        return;
      }

      const productIds = [...new Set(data.map((t) => t.product_id))];
      const { data: products } = await supabase
        .from("products")
        .select("id, name, brand")
        .in("id", productIds);

      const productMap = new Map((products ?? []).map((p) => [p.id, p]));

      setTasks(
        data.map((t) => ({
          ...t,
          productName: productMap.get(t.product_id)?.name ?? "Unknown product",
          productBrand: productMap.get(t.product_id)?.brand ?? "",
        }))
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const handleComplete = (taskId: string) => {
    setCompletedIds((prev) => new Set([...prev, taskId]));
    setSessionCount((c) => c + 1);
  };

  // Derive categories from tasks
  const categories = ["all", ...new Set(tasks.map((t) => t.field_name.split("_")[0]).filter(Boolean))];

  const visibleTasks = tasks.filter((t) => {
    if (completedIds.has(t.id)) return false;
    if (categoryFilter !== "all" && !t.field_name.startsWith(categoryFilter)) return false;
    return true;
  });

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ border: `1px solid ${border}` }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: `${accent}15` }}
          >
            <i className="ri-database-2-line text-xs" style={{ color: accent }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: text }}>
              Spec Quick Review
            </p>
            <p className="text-[9px]" style={{ color: textFaint }}>
              {visibleTasks.length} task{visibleTasks.length !== 1 ? "s" : ""} waiting
              {sessionCount > 0 && (
                <span className="ml-1.5 font-bold" style={{ color: accent }}>
                  · {sessionCount} done today
                </span>
              )}
            </p>
          </div>
        </div>
        <button
          onClick={() => navigate("/spec-review")}
          className="text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-70"
          style={{ color: accent }}
        >
          Full hub →
        </button>
      </div>

      {/* Category filter */}
      {categories.length > 2 && (
        <div className="px-3 pt-3 flex items-center gap-1.5 flex-wrap" style={{ background: cardBg }}>
          {categories.slice(0, 6).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className="px-2 py-1 rounded-md text-[9px] font-bold transition-all cursor-pointer whitespace-nowrap"
              style={{
                border: `1px solid ${categoryFilter === cat ? accent : border}`,
                color: categoryFilter === cat ? accent : textFaint,
                background: categoryFilter === cat ? `${accent}10` : "transparent",
              }}
            >
              {cat === "all" ? "All" : cat.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="p-3" style={{ background: cardBg }}>
        {loading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 rounded-xl animate-pulse"
                style={{ background: `${accent}06` }}
              />
            ))}
          </div>
        ) : visibleTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl mb-2"
              style={{ background: `${accent}10` }}
            >
              <i className="ri-checkbox-circle-line text-lg" style={{ color: accent }} />
            </div>
            <p className="text-xs font-bold mb-0.5" style={{ color: text }}>
              {completedIds.size > 0 ? "All done!" : "No tasks right now"}
            </p>
            <p className="text-[10px]" style={{ color: textFaint }}>
              {completedIds.size > 0
                ? `You reviewed ${completedIds.size} spec${completedIds.size !== 1 ? "s" : ""} this session`
                : "Check back later for new spec tasks"}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {visibleTasks.slice(0, 5).map((task) => (
              <button
                key={task.id}
                onClick={() => setSelectedTask(task)}
                className="w-full flex items-start gap-2.5 p-3 rounded-xl text-left transition-all cursor-pointer"
                style={{ border: `1px solid ${border}`, background: sidebarBg }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = accent;
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = border;
                }}
              >
                <div
                  className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                  style={{ background: `${accent}12` }}
                >
                  <i className="ri-database-2-line text-xs" style={{ color: accent }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: text }}>
                    {task.productBrand} {task.productName}
                  </p>
                  <p className="text-[10px] truncate" style={{ color: textFaint }}>
                    Verify: {task.field_name.replace(/_/g, " ")}
                    {task.current_value ? ` · Current: ${task.current_value}` : ""}
                  </p>
                </div>
                <div
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold flex-shrink-0"
                  style={{ background: `${accent}12`, color: accent }}
                >
                  <i className="ri-arrow-right-line text-[8px]" />
                  Check
                </div>
              </button>
            ))}
            {visibleTasks.length > 5 && (
              <button
                onClick={() => navigate("/spec-review")}
                className="w-full py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                style={{ border: `1px solid ${border}`, color: textMuted }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.color = accent;
                  (e.currentTarget as HTMLElement).style.borderColor = accent;
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.color = textMuted;
                  (e.currentTarget as HTMLElement).style.borderColor = border;
                }}
              >
                +{visibleTasks.length - 5} more in Specs Hub →
              </button>
            )}
          </div>
        )}
      </div>

      {selectedTask && (
        <QuickReviewModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onComplete={handleComplete}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
          cardBg={cardBg}
          sidebarBg={sidebarBg}
        />
      )}
    </div>
  );
}
