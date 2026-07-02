/**
 * offloadData.ts — Offload system data and classification logic
 *
 * Renamed from GTD to Offload. All user-facing strings use "Offload".
 * The underlying data structures are compatible with GTDCaptureInbox.
 */

import type { CaptureType, ProcessDest } from "@/components/feature/GTDCaptureInbox";

export interface OffloadClassification {
  type: CaptureType;
  dest?: ProcessDest;
  confidence: "high" | "medium" | "low";
}

/**
 * Auto-classify a capture text into a type and suggested destination.
 * Uses simple keyword heuristics — no AI needed for this.
 */
export function autoClassifyOffload(text: string): OffloadClassification {
  const t = text.toLowerCase().trim();

  // Part / shopping
  if (/\b(buy|order|purchase|get a|need a|need to get|pick up|grab)\b/.test(t)) {
    return { type: "part", dest: "shopping", confidence: "high" };
  }

  // Question — ends with ? or starts with question word
  if (t.endsWith("?") || /^(why|how|what|when|where|which|is it|does it|can i|should i|will it|would it)\b/.test(t)) {
    return { type: "question", dest: "watt", confidence: "high" };
  }

  // Waiting for
  if (/\b(waiting|waiting for|ordered|asked|requested|pending|chasing|following up)\b/.test(t)) {
    return { type: "task", dest: "waiting", confidence: "high" };
  }

  // Someday / maybe
  if (/\b(someday|one day|eventually|future|later|when i|would be cool|might|could add)\b/.test(t)) {
    return { type: "idea", dest: "someday", confidence: "high" };
  }

  // Idea
  if (/\b(idea|what if|maybe|consider|think about|could|might want to)\b/.test(t)) {
    return { type: "idea", dest: undefined, confidence: "medium" };
  }

  // Decision
  if (/\b(decide|decision|choose|vs|versus|or|which one|should i go with)\b/.test(t)) {
    return { type: "decision", dest: undefined, confidence: "medium" };
  }

  // Note / reference
  if (/\b(note|remember|fyi|reminder|don.t forget|keep in mind|setting|configured|set to)\b/.test(t)) {
    return { type: "note", dest: undefined, confidence: "medium" };
  }

  // Default: task
  return { type: "task", dest: undefined, confidence: "low" };
}

/** User-facing label for the Offload system */
export const OFFLOAD_LABEL = "Offload";

/** Short description shown in nav tooltip */
export const OFFLOAD_DESCRIPTION = "Get it out of your head";
