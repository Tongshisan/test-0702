import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") ?? "info@diyoffgridadvisor.com";
const FROM_EMAIL = "DIY Off-Grid Advisor <noreply@diyoffgridadvisor.com>";

interface DigestQuestion {
  id: string;
  title: string;
  body: string;
  tags: string[];
  display_name: string;
  answer_count: number;
  created_at: string;
}

interface DigestRig {
  id: string;
  title: string;
  system_type: string;
  voltage: number | null;
  display_name: string;
  created_at: string;
}

interface DigestBuildEntry {
  id: string;
  title: string;
  display_name: string;
  phase: string | null;
  created_at: string;
}

async function buildDigestHtml(
  questions: DigestQuestion[],
  rigs: DigestRig[],
  buildEntries: DigestBuildEntry[],
  weekLabel: string
): Promise<string> {
  const accentGreen = "#2d6a4f";
  const accentOrange = "#f97316";
  const accentBuild = "#c8860a";

  const questionsHtml = questions.length === 0
    ? `<p style="color:#888;font-size:13px;font-style:italic;">No new questions this week.</p>`
    : questions.map((q) => {
        const tagsHtml = (q.tags ?? []).slice(0, 3).map((t: string) =>
          `<span style="background:rgba(249,115,22,0.12);border:1px solid rgba(249,115,22,0.25);color:#f97316;padding:2px 8px;border-radius:20px;font-size:10px;margin-right:4px;">${t}</span>`
        ).join("");
        return `
          <div style="border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:16px;margin-bottom:12px;background:rgba(255,255,255,0.03);">
            <p style="color:#fff;font-size:14px;font-weight:700;margin:0 0 6px;line-height:1.4;">${q.title}</p>
            <p style="color:rgba(255,255,255,0.45);font-size:12px;margin:0 0 8px;line-height:1.5;">${(q.body ?? "").slice(0, 120)}${(q.body ?? "").length > 120 ? "…" : ""}</p>
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
              <div>${tagsHtml}</div>
              <div style="display:flex;align-items:center;gap:12px;">
                <span style="color:rgba(255,255,255,0.3);font-size:11px;">by ${q.display_name}</span>
                ${q.answer_count > 0 ? `<span style="color:#22c55e;font-size:11px;font-weight:700;">${q.answer_count} answer${q.answer_count !== 1 ? "s" : ""}</span>` : `<span style="color:rgba(255,255,255,0.2);font-size:11px;">No answers yet</span>`}
              </div>
            </div>
          </div>
        `;
      }).join("");

  const rigsHtml = rigs.length === 0
    ? `<p style="color:#888;font-size:13px;font-style:italic;">No new rigs shared this week.</p>`
    : rigs.map((b) => `
        <div style="border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;margin-bottom:10px;background:rgba(255,255,255,0.03);">
          <p style="color:#fff;font-size:13px;font-weight:700;margin:0 0 4px;">${b.title}</p>
          <p style="color:rgba(255,255,255,0.35);font-size:11px;margin:0;">
            ${b.system_type ?? "Off-grid rig"}${b.voltage ? ` · ${b.voltage}V` : ""} · by ${b.display_name}
          </p>
        </div>
      `).join("");

  const buildHtml = buildEntries.length === 0
    ? `<p style="color:#888;font-size:13px;font-style:italic;">No build activity shared this week.</p>`
    : buildEntries.map((e) => `
        <div style="border:1px solid rgba(200,134,10,0.2);border-radius:10px;padding:14px;margin-bottom:10px;background:rgba(200,134,10,0.05);">
          <p style="color:#fff;font-size:13px;font-weight:700;margin:0 0 4px;">${e.title}</p>
          <p style="color:rgba(255,255,255,0.35);font-size:11px;margin:0;">
            ${e.phase ? `Phase: ${e.phase} · ` : ""}by ${e.display_name}
          </p>
        </div>
      `).join("");

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;background:#0d0d0d;color:#fff;padding:32px;border-radius:12px;">
      <div style="background:${accentGreen};width:40px;height:4px;border-radius:2px;margin-bottom:24px;"></div>
      <h1 style="color:#fff;font-size:22px;font-weight:900;margin:0 0 4px;">Weekly Community Digest</h1>
      <p style="color:rgba(255,255,255,0.4);font-size:13px;margin:0 0 28px;">DIY Off-Grid Advisor · ${weekLabel}</p>
      <div style="display:flex;gap:12px;margin-bottom:28px;flex-wrap:wrap;">
        <div style="background:rgba(45,106,79,0.12);border:1px solid rgba(45,106,79,0.25);border-radius:10px;padding:12px 16px;flex:1;min-width:100px;">
          <p style="color:${accentGreen};font-size:20px;font-weight:900;margin:0;">${questions.length}</p>
          <p style="color:rgba(255,255,255,0.4);font-size:11px;margin:4px 0 0;">New Questions</p>
        </div>
        <div style="background:rgba(249,115,22,0.10);border:1px solid rgba(249,115,22,0.22);border-radius:10px;padding:12px 16px;flex:1;min-width:100px;">
          <p style="color:${accentOrange};font-size:20px;font-weight:900;margin:0;">${rigs.length}</p>
          <p style="color:rgba(255,255,255,0.4);font-size:11px;margin:4px 0 0;">New Rigs</p>
        </div>
        <div style="background:rgba(200,134,10,0.10);border:1px solid rgba(200,134,10,0.22);border-radius:10px;padding:12px 16px;flex:1;min-width:100px;">
          <p style="color:${accentBuild};font-size:20px;font-weight:900;margin:0;">${buildEntries.length}</p>
          <p style="color:rgba(255,255,255,0.4);font-size:11px;margin:4px 0 0;">Build Updates</p>
        </div>
      </div>
      <div style="margin-bottom:28px;">
        <p style="color:rgba(255,255,255,0.3);font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:0.08em;margin:0 0 14px;">Top Questions This Week</p>
        ${questionsHtml}
      </div>
      ${buildEntries.length > 0 ? `
      <div style="margin-bottom:28px;">
        <p style="color:rgba(200,134,10,0.7);font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:0.08em;margin:0 0 14px;">Build Activity This Week</p>
        ${buildHtml}
        <a href="https://diyoffgridadvisor.com/build-guide"
           style="display:inline-block;background:rgba(200,134,10,0.15);border:1px solid rgba(200,134,10,0.3);color:${accentBuild};padding:8px 16px;border-radius:8px;text-decoration:none;font-weight:700;font-size:12px;margin-top:8px;">
          Open Build Guide →
        </a>
      </div>
      ` : ""}
      <div style="margin-bottom:28px;">
        <p style="color:rgba(255,255,255,0.3);font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:0.08em;margin:0 0 14px;">New Community Rigs</p>
        ${rigsHtml}
      </div>
      <div style="text-align:center;margin-bottom:28px;">
        <a href="https://diyoffgridadvisor.com/community-hub"
           style="display:inline-block;background:${accentGreen};color:#fff;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">
          Join the Conversation →
        </a>
      </div>
      <p style="color:rgba(255,255,255,0.15);font-size:11px;margin-top:24px;border-top:1px solid rgba(255,255,255,0.08);padding-top:16px;text-align:center;">
        DIY Off-Grid Advisor · Weekly Digest · You&apos;re receiving this because you&apos;re a member.\u003cbr/\u003e
        <a href="https://diyoffgridadvisor.com/profile" style="color:rgba(255,255,255,0.25);text-decoration:underline;">Manage notification preferences</a>
      </p>
    </div>
  `;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ ok: false, error: "Resend not configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400,
      });
    }

    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const weekLabel = `${weekAgo.toLocaleDateString("en-AU", { day: "numeric", month: "short" })} – ${now.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}`;

    const { data: rawQuestions } = await supabaseAdmin
      .from("community_questions")
      .select("id, title, body, tags, display_name, created_at")
      .eq("status", "approved")
      .gte("created_at", weekAgo.toISOString())
      .order("created_at", { ascending: false })
      .limit(5);

    const questions: DigestQuestion[] = [];
    for (const q of (rawQuestions ?? [])) {
      const { count } = await supabaseAdmin
        .from("community_answers")
        .select("id", { count: "exact", head: true })
        .eq("question_id", q.id);
      questions.push({ ...q, answer_count: count ?? 0 });
    }
    questions.sort((a, b) => b.answer_count - a.answer_count);

    const { data: rawRigs } = await supabaseAdmin
      .from("community_rigs")
      .select("id, title, system_type, voltage, display_name, created_at")
      .gte("created_at", weekAgo.toISOString())
      .order("created_at", { ascending: false })
      .limit(5);
    const rigs: DigestRig[] = (rawRigs ?? []) as DigestRig[];

    const { data: rawBuildPosts } = await supabaseAdmin
      .from("community_posts")
      .select("id, title, display_name, tags, created_at")
      .eq("post_type", "journal")
      .eq("is_published", true)
      .gte("created_at", weekAgo.toISOString())
      .order("created_at", { ascending: false })
      .limit(5);

    const buildEntries: DigestBuildEntry[] = (rawBuildPosts ?? []).map((p: Record<string, unknown>) => ({
      id: p.id as string,
      title: p.title as string,
      display_name: p.display_name as string,
      phase: ((p.tags as string[]) ?? []).find((t: string) => ["prep", "battery", "solar", "distribution", "commissioning"].includes(t)) ?? null,
      created_at: p.created_at as string,
    }));

    if (questions.length === 0 && rigs.length === 0 && buildEntries.length === 0) {
      return new Response(JSON.stringify({ ok: true, skipped: true, reason: "No new content this week" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const html = await buildDigestHtml(questions, rigs, buildEntries, weekLabel);

    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("email, display_name")
      .not("email", "is", null);

    const recipients = (profiles ?? []).filter((p: { email?: string | null }) => p.email);

    // Send admin preview
    const adminRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [ADMIN_EMAIL],
        subject: `[DIGEST PREVIEW] Weekly Community Digest — ${weekLabel} (${questions.length} questions, ${rigs.length} rigs, ${buildEntries.length} build updates, ${recipients.length} recipients)`,
        html,
      }),
    });
    if (!adminRes.ok) {
      const err = await adminRes.text();
      console.error("[weekly-digest] Resend admin error:", err);
    }

    // Send to all recipients
    let sentCount = 0;
    for (const profile of recipients) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: FROM_EMAIL,
            to: [profile.email!],
            subject: `Weekly Off-Grid Digest — ${weekLabel}`,
            html,
          }),
        });
        if (res.ok) {
          sentCount++;
        } else {
          console.error(`Failed to send to ${profile.email}:`, await res.text());
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      } catch (err) {
        console.error(`Failed to send to ${profile.email}:`, err);
      }
    }

    return new Response(JSON.stringify({
      ok: true,
      weekLabel,
      questions: questions.length,
      rigs: rigs.length,
      buildEntries: buildEntries.length,
      sent: sentCount,
      recipients: recipients.length,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("Digest error:", err);
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500,
    });
  }
});
