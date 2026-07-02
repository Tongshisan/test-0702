import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface AdventurePin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  location_name: string;
  country: string | null;
  region: string | null;
  visit_date: string | null;
  days_stayed: number | null;
  avg_sun_hours: number | null;
  mood: string | null;
  notes: string | null;
}

interface Props {
  pins: AdventurePin[];
}

export default function AIAdventureJournal({ pins }: Props) {
  const { user } = useAuth();
  const [journal, setJournal] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const beenThere = pins.filter((p) => p.pin_type === "been_there");

  async function generate() {
    if (!user || beenThere.length === 0) return;
    setGenerating(true);
    setError("");
    setJournal("");

    const pinSummary = beenThere
      .sort((a, b) => {
        if (!a.visit_date) return 1;
        if (!b.visit_date) return -1;
        return new Date(a.visit_date).getTime() - new Date(b.visit_date).getTime();
      })
      .map((p) => ({
        location: p.location_name,
        country: p.country,
        date: p.visit_date,
        days: p.days_stayed,
        sun: p.avg_sun_hours,
        mood: p.mood,
        notes: p.notes,
      }));

    const countries = new Set(beenThere.map((p) => p.country).filter(Boolean));
    const totalDays = beenThere.reduce((s, p) => s + (p.days_stayed ?? 1), 0);
    const avgSun = beenThere.filter((p) => p.avg_sun_hours).length > 0
      ? (beenThere.filter((p) => p.avg_sun_hours).reduce((s, p) => s + (p.avg_sun_hours ?? 0), 0) / beenThere.filter((p) => p.avg_sun_hours).length).toFixed(1)
      : null;

    try {
      const { data, error: fnErr } = await supabase.functions.invoke("generate-adventure-journal", {
        body: {
          pins: pinSummary,
          stats: {
            total_places: beenThere.length,
            countries: Array.from(countries),
            total_days: totalDays,
            avg_sun_hours: avgSun,
          },
        },
      });

      if (fnErr || !data?.journal) {
        // Fallback: generate locally
        const journal = generateLocalJournal(beenThere, Array.from(countries) as string[], totalDays, avgSun);
        setJournal(journal);
      } else {
        setJournal(data.journal);
      }
    } catch {
      const journal = generateLocalJournal(beenThere, Array.from(countries) as string[], totalDays, avgSun);
      setJournal(journal);
    }

    setGenerating(false);
  }

  function generateLocalJournal(
    pins: AdventurePin[],
    countries: string[],
    totalDays: number,
    avgSun: string | null
  ): string {
    const sorted = [...pins].sort((a, b) => {
      if (!a.visit_date) return 1;
      if (!b.visit_date) return -1;
      return new Date(a.visit_date).getTime() - new Date(b.visit_date).getTime();
    });

    const firstYear = sorted[0]?.visit_date ? new Date(sorted[0].visit_date).getFullYear() : new Date().getFullYear();
    const lastYear = sorted[sorted.length - 1]?.visit_date ? new Date(sorted[sorted.length - 1].visit_date!).getFullYear() : new Date().getFullYear();
    const yearRange = firstYear === lastYear ? `${firstYear}` : `${firstYear}–${lastYear}`;

    const highlights = sorted.slice(0, 3).map((p) => p.location_name).join(", ");
    const moodCounts: Record<string, number> = {};
    pins.forEach((p) => { if (p.mood) moodCounts[p.mood] = (moodCounts[p.mood] ?? 0) + 1; });
    const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "adventurous";

    const moodWords: Record<string, string> = {
      epic: "epic and unforgettable",
      peaceful: "peaceful and restorative",
      adventurous: "adventurous and bold",
      challenging: "challenging and character-building",
      relaxing: "relaxing and rejuvenating",
    };

    let text = `My Off-Grid Adventures: ${yearRange}\n\n`;
    text += `Over ${totalDays} days off-grid across ${pins.length} locations`;
    if (countries.length > 1) text += ` in ${countries.length} countries (${countries.join(", ")})`;
    else if (countries.length === 1) text += ` in ${countries[0]}`;
    text += `, this journey has been nothing short of ${moodWords[topMood] ?? "incredible"}.\n\n`;

    if (highlights) {
      text += `Highlights included ${highlights}`;
      if (sorted.length > 3) text += ` and ${sorted.length - 3} more incredible spots`;
      text += `.\n\n`;
    }

    if (avgSun) {
      text += `The solar gods were kind — averaging ${avgSun} hours of sun per day meant the batteries stayed healthy and the adventures kept rolling. `;
    }

    const notedPins = sorted.filter((p) => p.notes).slice(0, 2);
    if (notedPins.length > 0) {
      text += `\n\nStanding out in memory: ${notedPins[0].location_name}`;
      if (notedPins[0].notes) text += ` — "${notedPins[0].notes}"`;
      text += `.`;
    }

    text += `\n\nEvery kilometre driven, every sunset watched from the roof, every morning waking up somewhere new — this is what off-grid living is all about.`;

    return text;
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(journal);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to generate your journal</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>AI Adventure Journal</p>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Watt generates a narrative from your {beenThere.length} adventure{beenThere.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={generate}
          disabled={generating || beenThere.length === 0}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: generating || beenThere.length === 0 ? "var(--color-ink-faint)" : "var(--color-connect)" }}
        >
          <div className="w-4 h-4 flex items-center justify-center">
            <i className={generating ? "ri-loader-4-line animate-spin text-xs" : "ri-quill-pen-line text-xs"} />
          </div>
          {generating ? "Writing..." : journal ? "Regenerate" : "Generate Journal"}
        </button>
      </div>

      {beenThere.length === 0 && (
        <div className="flex flex-col items-center justify-center py-10 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
          <div className="w-12 h-12 flex items-center justify-center mb-3">
            <i className="ri-quill-pen-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No adventures yet</p>
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Add some &ldquo;Been There&rdquo; pins to generate your journal.</p>
        </div>
      )}

      {error && (
        <div className="px-3 py-2 rounded-xl text-xs" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" }}>
          {error}
        </div>
      )}

      {journal && (
        <div className="flex flex-col gap-3">
          <div className="p-5 rounded-2xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
            <pre className="text-sm leading-relaxed whitespace-pre-wrap font-sans" style={{ color: "var(--color-ink)" }}>
              {journal}
            </pre>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={copied ? { background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" } : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={copied ? "ri-check-line text-xs" : "ri-clipboard-line text-xs"} />
              </div>
              {copied ? "Copied!" : "Copy Text"}
            </button>
            <button
              onClick={() => {
                const blob = new Blob([journal], { type: "text/plain" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "my-adventure-journal.txt";
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className="ri-download-line text-xs" />
              </div>
              Download
            </button>
          </div>
        </div>
      )}
    </div>
  );
}