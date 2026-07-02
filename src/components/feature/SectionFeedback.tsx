import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  page: string;
  sectionId: string;
  sectionLabel: string;
  /** "dark" (default) for dark-background pages, "light" for light-background pages */
  theme?: "dark" | "light";
}

type FeedbackState = "idle" | "submitting" | "done";

export default function SectionFeedback({ page, sectionId, sectionLabel, theme = "dark" }: Props) {
  const { user } = useAuth();
  const [state, setState] = useState<FeedbackState>("idle");
  const [voted, setVoted] = useState<boolean | null>(null);

  const submit = async (helpful: boolean) => {
    if (state !== "idle") return;
    setState("submitting");
    setVoted(helpful);

    await supabase.from("section_feedback").insert({
      page,
      section_id: sectionId,
      section_label: sectionLabel,
      helpful,
      user_id: user?.id ?? null,
    });

    setState("done");
  };

  const isLight = theme === "light";

  if (state === "done") {
    return (
      <div className="flex items-center gap-2 py-3">
        <div className="w-5 h-5 flex items-center justify-center">
          <i className={`text-sm ${voted ? "ri-thumb-up-fill text-[var(--color-success)]" : isLight ? "ri-thumb-down-fill text-stone-400" : "ri-thumb-down-fill text-white/40"}`} />
        </div>
        <p className={`text-xs ${isLight ? "text-stone-400" : "text-white/35"}`}>
          {voted ? "Glad it helped!" : "Thanks — we'll look at improving this section."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 py-3">
      <p className={`text-xs ${isLight ? "text-stone-400" : "text-white/30"}`}>Was this section helpful?</p>
      <button
        onClick={() => submit(true)}
        disabled={state === "submitting"}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all cursor-pointer text-xs font-medium disabled:opacity-50 whitespace-nowrap ${
          isLight
            ? "bg-stone-50 border-stone-200 text-stone-500 hover:bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] hover:border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] hover:text-[var(--color-success)]"
            : "bg-white/5 border-white/10 text-white/40 hover:bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] hover:border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] hover:text-[var(--color-success)]"
        }`}
      >
        <div className="w-3.5 h-3.5 flex items-center justify-center">
          <i className="ri-thumb-up-line text-xs" />
        </div>
        Yes
      </button>
      <button
        onClick={() => submit(false)}
        disabled={state === "submitting"}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all cursor-pointer text-xs font-medium disabled:opacity-50 whitespace-nowrap ${
          isLight
            ? "bg-stone-50 border-stone-200 text-stone-500 hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] hover:border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] hover:text-[var(--color-danger)]"
            : "bg-white/5 border-white/10 text-white/40 hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] hover:border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] hover:text-[var(--color-danger)]"
        }`}
      >
        <div className="w-3.5 h-3.5 flex items-center justify-center">
          <i className="ri-thumb-down-line text-xs" />
        </div>
        No
      </button>
    </div>
  );
}
