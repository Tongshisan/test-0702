import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

interface PatternAlert {
  type: string;
  severity: "critical" | "medium" | "low";
  userId: string;
  description: string;
  evidence: Record<string, unknown>;
}

async function detectMassMessaging(): Promise<PatternAlert[]> {
  const alerts: PatternAlert[] = [];
  const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  
  const { data: recentMessages } = await supabase
    .from("chat_messages")
    .select("sender_id, receiver_id, created_at")
    .gte("created_at", cutoff);
  
  if (!recentMessages) return alerts;
  
  const senderMap = new Map<string, { receivers: Set<string>; count: number }>();
  for (const msg of recentMessages) {
    if (!senderMap.has(msg.sender_id)) {
      senderMap.set(msg.sender_id, { receivers: new Set(), count: 0 });
    }
    const entry = senderMap.get(msg.sender_id)!;
    entry.receivers.add(msg.receiver_id);
    entry.count++;
  }
  
  for (const [senderId, data] of senderMap) {
    if (data.count >= 5 && data.receivers.size >= 3) {
      const { data: replies } = await supabase
        .from("chat_messages")
        .select("id")
        .in("sender_id", [...data.receivers])
        .eq("receiver_id", senderId)
        .gte("created_at", cutoff);
      
      const replyCount = replies?.length ?? 0;
      if (replyCount === 0) {
        alerts.push({
          type: "mass_messaging_no_replies",
          severity: "medium",
          userId: senderId,
          description: `Sent ${data.count} messages to ${data.receivers.size} users with 0 replies in 10 minutes`,
          evidence: { messageCount: data.count, receiverCount: data.receivers.size, replyCount },
        });
      }
    }
  }
  
  return alerts;
}

async function detectNewAccountSpam(): Promise<PatternAlert[]> {
  const alerts: PatternAlert[] = [];
  const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  
  const { data: newUsers } = await supabase
    .from("profiles")
    .select("id, created_at")
    .gte("created_at", dayAgo);
  
  if (!newUsers) return alerts;
  
  for (const user of newUsers) {
    const { data: messages } = await supabase
      .from("chat_messages")
      .select("receiver_id")
      .eq("sender_id", user.id)
      .gte("created_at", cutoff);
    
    const uniqueReceivers = new Set(messages?.map((m) => m.receiver_id) ?? []);
    if (uniqueReceivers.size >= 10) {
      alerts.push({
        type: "new_account_spam",
        severity: "critical",
        userId: user.id,
        description: `New account messaged ${uniqueReceivers.size} users within first hour`,
        evidence: { receiverCount: uniqueReceivers.size, accountAge: "<24h" },
      });
    }
  }
  
  return alerts;
}

async function detectMassBlocks(): Promise<PatternAlert[]> {
  const alerts: PatternAlert[] = [];
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  
  const { data: blocks } = await supabase
    .from("user_blocks")
    .select("blocked_id, created_at")
    .gte("created_at", cutoff);
  
  if (!blocks) return alerts;
  
  const blockedCount = new Map<string, number>();
  for (const block of blocks) {
    blockedCount.set(block.blocked_id, (blockedCount.get(block.blocked_id) ?? 0) + 1);
  }
  
  for (const [blockedId, count] of blockedCount) {
    if (count >= 5) {
      alerts.push({
        type: "mass_blocked",
        severity: "critical",
        userId: blockedId,
        description: `Blocked by ${count} users in 24 hours`,
        evidence: { blockCount: count },
      });
    }
  }
  
  return alerts;
}

async function detectImpersonation(): Promise<PatternAlert[]> {
  const alerts: PatternAlert[] = [];
  
  const { data: highRepUsers } = await supabase
    .from("profiles")
    .select("id, display_name, community_points_total")
    .gte("community_points_total", 500);
  
  if (!highRepUsers) return alerts;
  
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: newUsers } = await supabase
    .from("profiles")
    .select("id, display_name")
    .gte("created_at", weekAgo);
  
  if (!newUsers) return alerts;
  
  function similarity(a: string, b: string): number {
    const longer = a.length > b.length ? a : b;
    const shorter = a.length > b.length ? b : a;
    if (longer.length === 0) return 1.0;
    const costs = new Array(shorter.length + 1);
    for (let i = 0; i <= shorter.length; i++) costs[i] = i;
    for (let i = 1; i <= longer.length; i++) {
      let nw = costs[0];
      costs[0] = i;
      for (let j = 1; j <= shorter.length; j++) {
        const cj = Math.min(1 + Math.min(costs[j], costs[j - 1]), (longer[i - 1] === shorter[j - 1] ? 0 : 1) + nw);
        nw = costs[j];
        costs[j] = cj;
      }
    }
    return (longer.length - costs[shorter.length]) / longer.length;
  }
  
  for (const newUser of newUsers) {
    for (const repUser of highRepUsers) {
      if (newUser.id === repUser.id) continue;
      const sim = similarity(
        (newUser.display_name ?? "").toLowerCase(),
        (repUser.display_name ?? "").toLowerCase()
      );
      if (sim >= 0.8) {
        alerts.push({
          type: "impersonation",
          severity: "medium",
          userId: newUser.id,
          description: `Display name "${newUser.display_name}" is ${Math.round(sim * 100)}% similar to verified user "${repUser.display_name}"`,
          evidence: { similarity: sim, similarTo: repUser.id },
        });
      }
    }
  }
  
  return alerts;
}

async function storeAlerts(alerts: PatternAlert[]) {
  for (const alert of alerts) {
    await supabase.from("connection_audit_log").insert({
      user_id: alert.userId,
      action: "report",
      target_user_id: alert.userId,
      metadata: {
        alert_type: alert.type,
        severity: alert.severity,
        description: alert.description,
        evidence: alert.evidence,
        auto_generated: true,
      },
    });
  }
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

  const startMs = Date.now();
  try {
    const [massMessaging, newAccountSpam, massBlocks, impersonation] = await Promise.all([
      detectMassMessaging(),
      detectNewAccountSpam(),
      detectMassBlocks(),
      detectImpersonation(),
    ]);
    
    const allAlerts = [...massMessaging, ...newAccountSpam, ...massBlocks, ...impersonation];
    
    if (allAlerts.length > 0) {
      await storeAlerts(allAlerts);
    }
    
    await supabase.from("pattern_detection_runs").insert({
      alerts_found: allAlerts.length,
      alert_types: allAlerts.map((a) => a.type),
      duration_ms: Date.now() - startMs,
      status: "success",
    });
    
    return new Response(
      JSON.stringify({ alertsFound: allAlerts.length, alerts: allAlerts }),
      { status: 200, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});