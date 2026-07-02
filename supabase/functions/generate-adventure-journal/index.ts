import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

serve(async (req) => {
  const { pins, stats } = await req.json();

  const sorted = [...pins].sort((a: any, b: any) => {
    if (!a.date) return 1;
    if (!b.date) return -1;
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });

  const firstYear = sorted[0]?.date ? new Date(sorted[0].date).getFullYear() : new Date().getFullYear();
  const lastYear = sorted[sorted.length - 1]?.date ? new Date(sorted[sorted.length - 1].date).getFullYear() : new Date().getFullYear();
  const yearRange = firstYear === lastYear ? `${firstYear}` : `${firstYear}–${lastYear}`;

  const highlights = sorted.slice(0, 3).map((p: any) => p.location).join(", ");
  const moodCounts: Record<string, number> = {};
  pins.forEach((p: any) => { if (p.mood) moodCounts[p.mood] = (moodCounts[p.mood] ?? 0) + 1; });
  const topMood = Object.entries(moodCounts).sort((a: any, b: any) => b[1] - a[1])[0]?.[0] ?? "adventurous";

  const moodWords: Record<string, string> = {
    epic: "epic and unforgettable",
    peaceful: "peaceful and restorative",
    adventurous: "adventurous and bold",
    challenging: "challenging and character-building",
    relaxing: "relaxing and rejuvenating",
  };

  let text = `My Off-Grid Adventures: ${yearRange}\n\n`;
  text += `Over ${stats.total_days} days off-grid across ${stats.total_places} locations`;
  if (stats.countries.length > 1) text += ` in ${stats.countries.length} countries (${stats.countries.join(", ")})`;
  else if (stats.countries.length === 1) text += ` in ${stats.countries[0]}`;
  text += `, this journey has been nothing short of ${moodWords[topMood] ?? "incredible"}.\n\n`;

  if (highlights) {
    text += `Highlights included ${highlights}`;
    if (sorted.length > 3) text += ` and ${sorted.length - 3} more incredible spots`;
    text += `.\n\n`;
  }

  if (stats.avg_sun_hours) {
    text += `The solar gods were kind — averaging ${stats.avg_sun_hours} hours of sun per day meant the batteries stayed healthy and the adventures kept rolling. `;
  }

  const notedPins = sorted.filter((p: any) => p.notes).slice(0, 2);
  if (notedPins.length > 0) {
    text += `\n\nStanding out in memory: ${notedPins[0].location}`;
    if (notedPins[0].notes) text += ` — "${notedPins[0].notes}"`;
    text += `.`;
  }

  text += `\n\nEvery kilometre driven, every sunset watched from the roof, every morning waking up somewhere new — this is what off-grid living is all about.`;

  return new Response(JSON.stringify({ journal: text }), {
    headers: { "Content-Type": "application/json" },
  });
});
