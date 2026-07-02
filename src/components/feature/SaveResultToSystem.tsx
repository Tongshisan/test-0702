import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { loadAllSystems, getActiveSystemId, getDisplayName } from "@/lib/systemData";
import { useToast } from "@/contexts/ToastContext";

interface Props {
  toolLabel: string;
  resultSummary: string;
  resultData?: Record<string, unknown>;
}

export default function SaveResultToSystem({ toolLabel, resultSummary, resultData }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!user) return null;

  const systems = loadAllSystems();
  const activeId = getActiveSystemId() ?? systems[0]?.id ?? null;
  const activeSystem = systems.find((s) => s.id === activeId) ?? systems[0] ?? null;

  if (!activeSystem) return null;

  const handleSave = async () => {
    setSaving(true);
    const bodyContent = `**${toolLabel} Result** — ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}\n\n${resultSummary}${resultData ? `\n\n\`\`\`json\n${JSON.stringify(resultData, null, 2)}\n\`\`\`` : ""}`;

    const { error } = await supabase.from("build_journal_entries").insert({
      user_id: user.id,
      system_id: activeSystem.id,
      title: `${toolLabel} Result`,
      body: bodyContent,
      entry_type: "note",
      entry_date: new Date().toISOString().split("T")[0],
    });

    setSaving(false);
    if (error) {
      showToast("Failed to save result", "error");
    } else {
      setSaved(true);
      showToast(`Saved to ${getDisplayName(activeSystem)}`, "success");
      setTimeout(() => setSaved(false), 4000);
    }
  };

  return (
    <button
      onClick={handleSave}
      disabled={saving || saved}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
      style={saved
        ? { borderColor: "color-mix(in srgb, var(--color-learn) 30%, transparent)", background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)" }
        : { borderColor: "#e0dbd0", background: "#f8f6f1", color: "#6b7c6e" }
      }
    >
      {saving ? (
        <><i className="ri-loader-4-line animate-spin text-xs" />Saving...</>
      ) : saved ? (
        <><i className="ri-checkbox-circle-fill text-xs" />Saved to {getDisplayName(activeSystem)}</>
      ) : (
        <><i className="ri-save-line text-xs" />Save to {getDisplayName(activeSystem)}</>
      )}
    </button>
  );
}
