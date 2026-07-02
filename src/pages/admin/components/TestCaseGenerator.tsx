import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";

interface BugReport {
  id: string;
  title: string;
  description: string;
  steps_to_reproduce: string | null;
  priority: string;
  status: string;
}

interface Props {
  bug: BugReport;
  onGenerated: () => void;
}

export default function TestCaseGenerator({ bug, onGenerated }: Props) {
  const { showToast } = useToast();
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      // Create test case from bug report
      const { error } = await supabase.from("test_cases").insert({
        title: `[Auto] ${bug.title}`,
        description: bug.description,
        steps: bug.steps_to_reproduce ?? "Steps not provided — see bug report",
        priority: bug.priority,
        source_bug_id: bug.id,
        status: "draft",
        created_at: new Date().toISOString(),
      });

      if (error) throw error;

      // Mark bug as converted
      await supabase
        .from("bug_reports")
        .update({ converted_to_test_case: bug.id, converted_at: new Date().toISOString() })
        .eq("id", bug.id);

      showToast("Test case generated from bug report", "success");
      onGenerated();
    } catch {
      showToast("Failed to generate test case", "error");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <button
      onClick={handleGenerate}
      disabled={generating}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50 transition-all"
      style={{ background: "#8b5cf610", border: "1px solid #8b5cf625", color: "#8b5cf6" }}
    >
      {generating ? (
        <><i className="ri-loader-4-line animate-spin" />Generating...</>
      ) : (
        <><i className="ri-test-tube-line" />Create Test Case</>
      )}
    </button>
  );
}