/**
 * screen-message — R017
 * Edge Function for DM content screening
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const HARASSMENT_PATTERNS = [
  /\b(stupid|idiot|moron|dumb|retard)\b/gi,
  /\b(shut up|go away|leave me alone|fuck off)\b/gi,
  /\b(scam|fraud|rip.?off|con)\b/gi,
  /\b(send money|wire transfer|bitcoin|crypto payment)\b/gi,
  /\b(click here|verify account|urgent action required)\b/gi,
];

const THREAT_PATTERNS = [
  /\b(kill|hurt|harm|attack|destroy)\b/gi,
  /\b(i know where you live|i will find you)\b/gi,
];

const INAPPROPRIATE_PATTERNS = [
  /\b(nude|naked|sex|porn|explicit)\b/gi,
];

function screenContent(content: string): { allowed: boolean; reason: string | null; confidence: number } {
  let score = 0;
  let reason: string | null = null;

  for (const pattern of HARASSMENT_PATTERNS) {
    const matches = content.match(pattern);
    if (matches) {
      score += matches.length * 0.25;
      reason = reason ?? "Potentially harassing language detected";
    }
  }

  for (const pattern of THREAT_PATTERNS) {
    const matches = content.match(pattern);
    if (matches) {
      score += matches.length * 0.5;
      reason = "Threatening language detected";
    }
  }

  for (const pattern of INAPPROPRIATE_PATTERNS) {
    const matches = content.match(pattern);
    if (matches) {
      score += matches.length * 0.4;
      reason = reason ?? "Inappropriate content detected";
    }
  }

  const capsRatio = (content.match(/[A-Z]/g)?.length ?? 0) / content.length;
  if (capsRatio > 0.7 && content.length > 20) {
    score += 0.15;
    reason = reason ?? "Excessive capitalization detected";
  }

  const exclamationCount = (content.match(/!/g) ?? []).length;
  if (exclamationCount > 3) {
    score += 0.1;
  }

  const confidence = Math.min(1, score);
  return {
    allowed: confidence < 0.5,
    reason: confidence >= 0.5 ? (reason ?? "Content flagged by screening system") : null,
    confidence,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { content, senderId, receiverId } = (await req.json()) as {
      content: string;
      senderId: string;
      receiverId: string;
    };

    const result = screenContent(content);

    if (!result.allowed) {
      await supabase.from("held_messages").insert({
        sender_id: senderId,
        receiver_id: receiverId,
        original_content: content,
        hold_reason: result.reason ?? "Flagged by screening",
        confidence_score: result.confidence,
      });
    }

    return new Response(
      JSON.stringify(result),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  }
});
