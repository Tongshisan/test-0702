import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") ?? "info@diyoffgridadvisor.com";
const FROM_EMAIL = "DIY Off-Grid Advisor <noreply@diyoffgridadvisor.com>";

// Map DB trigger table names → notification types
const TABLE_TO_TYPE: Record<string, string> = {
  brand_requests: "brand_request",
  learn_requests: "learn_request",
  load_requests: "load_request",
  product_requests: "product_request",
};

interface NotificationTemplate {
  subject: (record: Record<string, unknown>) => string;
  title: string;
  color: string;
  tableRows: (record: Record<string, unknown>) => Array<{ label: string; value: string; highlight?: boolean }>;
  contextLabel: string;
}

const TEMPLATES: Record<string, NotificationTemplate> = {
  brand_request: {
    subject: (r) => `[Off-Grid Tool] New Brand Request — ${(r.brand_name as string) ?? "Unknown brand"}`,
    title: "New Brand Request",
    color: "#f97316",
    contextLabel: "Component Wizard",
    tableRows: (r) => [
      { label: "Brand Name", value: (r.brand_name as string) ?? "—", highlight: true },
      { label: "Category", value: (r.category as string) ?? "—" },
      { label: "Reason", value: (r.reason as string) ?? "" },
    ],
  },
  learn_request: {
    subject: (r) => `[Off-Grid Tool] New Content Request — ${(r.page_label as string) ?? (r.page as string) ?? "Unknown area"}`,
    title: "New Content Request",
    color: "#f97316",
    contextLabel: "Learn Hub",
    tableRows: (r) => [
      { label: "Area", value: (r.page_label as string) ?? (r.page as string) ?? "—", highlight: true },
      { label: "Request", value: (r.request_text as string) ?? "" },
    ],
  },
  load_request: {
    subject: (r) => `[Off-Grid Tool] New Load Suggestion — ${((r.load_type as string) ?? "dc").toUpperCase()}: ${(r.load_name as string) ?? "Unknown load"}`,
    title: "New Load Suggestion",
    color: "#f97316",
    contextLabel: "Load Calculator",
    tableRows: (r) => [
      { label: "Load Name", value: (r.load_name as string) ?? "—", highlight: true },
      { label: "Type", value: ((r.load_type as string) ?? "dc").toUpperCase() },
      { label: "Typical Watts", value: r.typical_watts ? `${r.typical_watts}W` : "—" },
      { label: "Category", value: (r.category as string) ?? "—" },
      { label: "Description", value: (r.description as string) ?? "" },
    ],
  },
  product_request: {
    subject: (r) => `[Off-Grid Tool] New Product Request — ${(r.product_name as string) ?? "Unknown product"}`,
    title: "New Product Request",
    color: "#f97316",
    contextLabel: "Product Wizard",
    tableRows: (r) => [
      { label: "Product Name", value: (r.product_name as string) ?? "—", highlight: true },
      { label: "Category", value: (r.category as string) ?? "—" },
      { label: "Brand", value: (r.brand as string) ?? "—" },
      { label: "Reason", value: (r.reason as string) ?? "" },
    ],
  },
  feedback: {
    subject: (r) => `[Off-Grid Tool] New Feedback — ${(r.category as string) ?? "General"}`,
    title: "New Feedback Submission",
    color: "#22c55e",
    contextLabel: "Platform Feedback",
    tableRows: (r) => [
      { label: "Category", value: (r.category as string) ?? "—", highlight: true },
      { label: "Message", value: (r.message as string) ?? "" },
      { label: "Rating", value: r.rating ? `${r.rating}/5` : "—" },
    ],
  },
  product_request_outcome: {
    subject: (r) => `[Off-Grid Tool] Product Request ${(r.outcome as string) ?? "Updated"}`,
    title: "Product Request Outcome",
    color: "#0891b2",
    contextLabel: "Admin Decision",
    tableRows: (r) => [
      { label: "Outcome", value: (r.outcome as string) ?? "—", highlight: true },
      { label: "Product", value: (r.product_name as string) ?? "—" },
      { label: "Notes", value: (r.notes as string) ?? "" },
    ],
  },
  brand_request_outcome: {
    subject: (r) => `[Off-Grid Tool] Brand Request ${(r.outcome as string) ?? "Updated"}`,
    title: "Brand Request Outcome",
    color: "#0891b2",
    contextLabel: "Admin Decision",
    tableRows: (r) => [
      { label: "Outcome", value: (r.outcome as string) ?? "—", highlight: true },
      { label: "Brand", value: (r.brand_name as string) ?? "—" },
    ],
  },
  learn_request_outcome: {
    subject: (r) => `[Off-Grid Tool] Content Request ${(r.outcome as string) ?? "Updated"}`,
    title: "Content Request Outcome",
    color: "#0891b2",
    contextLabel: "Admin Decision",
    tableRows: (r) => [
      { label: "Outcome", value: (r.outcome as string) ?? "—", highlight: true },
      { label: "Page", value: (r.page_label as string) ?? "—" },
    ],
  },
  load_request_outcome: {
    subject: (r) => `[Off-Grid Tool] Load Request ${(r.outcome as string) ?? "Updated"}`,
    title: "Load Request Outcome",
    color: "#0891b2",
    contextLabel: "Admin Decision",
    tableRows: (r) => [
      { label: "Outcome", value: (r.outcome as string) ?? "—", highlight: true },
      { label: "Load", value: (r.load_name as string) ?? "—" },
    ],
  },
  fact_check_outcome: {
    subject: (r) => `[Off-Grid Tool] Fact Check ${(r.verdict as string) ?? "Result"}`,
    title: "Fact Check Outcome",
    color: "#8b5cf6",
    contextLabel: "Sentinel Program",
    tableRows: (r) => [
      { label: "Verdict", value: (r.verdict as string) ?? "—", highlight: true },
      { label: "Claim", value: (r.claim as string) ?? "—" },
    ],
  },
  new_community_question: {
    subject: (r) => `[Off-Grid Tool] New Community Question`,
    title: "New Community Question",
    color: "#0891b2",
    contextLabel: "Community Hub",
    tableRows: (r) => [
      { label: "Title", value: (r.title as string) ?? "—", highlight: true },
      { label: "Preview", value: (r.body as string) ?? "" },
    ],
  },
  new_experience_report: {
    subject: (r) => `[Off-Grid Tool] New Experience Report`,
    title: "New Experience Report",
    color: "#0891b2",
    contextLabel: "Community Hub",
    tableRows: (r) => [
      { label: "Location", value: (r.location_name as string) ?? "—", highlight: true },
      { label: "Summary", value: (r.summary as string) ?? "" },
    ],
  },
  user_event: {
    subject: (r) => `[Off-Grid Tool] User Event — ${(r.event_type as string) ?? "Notification"}`,
    title: "User Notification",
    color: "#6366f1",
    contextLabel: "Platform",
    tableRows: (r) => [
      { label: "Event", value: (r.event_type as string) ?? "—", highlight: true },
      { label: "Message", value: (r.message as string) ?? "" },
    ],
  },
  new_product: {
    subject: (r) => {
      const isUserSubmission = (r.isUserSubmission as boolean) ?? false;
      return isUserSubmission
        ? `[Off-Grid Tool] New product submission pending review: ${(r.brand as string) ?? ""} ${(r.productName as string) ?? ""}`
        : `[Off-Grid Tool] New product added: ${(r.brand as string) ?? ""} ${(r.productName as string) ?? ""}`;
    },
    title: "New Product",
    color: "#f97316",
    contextLabel: "Product Database",
    tableRows: (r) => [
      { label: "Brand", value: (r.brand as string) ?? "—", highlight: true },
      { label: "Model", value: (r.productName as string) ?? "—" },
      { label: "Category", value: (r.category as string) ?? "—" },
      { label: "Product ID", value: (r.productId as string) ?? "—" },
      { label: "Submitted by", value: (r.submittedByEmail as string) ?? "—" },
    ],
  },
  experience_report_outcome: {
    subject: (r) => `[Off-Grid Tool] Experience Report ${(r.status as string) ?? "Updated"} — ${(r.brand as string) ?? ""} ${(r.productName as string) ?? ""}`,
    title: "Experience Report Outcome",
    color: "#f59e0b",
    contextLabel: "Admin Decision",
    tableRows: (r) => [
      { label: "Status", value: (r.status as string) ?? "—", highlight: true },
      { label: "Brand", value: (r.brand as string) ?? "—" },
      { label: "Product", value: (r.productName as string) ?? "—" },
      { label: "Report", value: (r.reportTitle as string) ?? "—" },
      { label: "Notes", value: (r.adminNotes as string) ?? "" },
    ],
  },
};

async function sendEmail(record: Record<string, unknown>, notificationType: string) {
  const template = TEMPLATES[notificationType];
  if (!template) {
    console.log(`Unknown notification type: ${notificationType}`);
    return;
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  let userName = "A user";
  let userEmail = (record.submitter_email as string) ?? (record.user_email as string) ?? "unknown";
  const userId = (record.submitted_by as string) ?? (record.user_id as string);

  if (userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, email")
      .eq("id", userId)
      .maybeSingle();
    if (profile) {
      userName = (profile as { display_name?: string; email?: string }).display_name ?? userName;
      userEmail = (profile as { display_name?: string; email?: string }).email ?? userEmail;
    }
  }

  const submittedAt = record.created_at
    ? new Date(record.created_at as string).toLocaleString("en-AU", { timeZone: "Australia/Sydney" })
    : new Date().toLocaleString("en-AU", { timeZone: "Australia/Sydney" });

  const subject = template.subject(record);

  const rowsHtml = template.tableRows(record)
    .filter((row) => row.value && row.value.trim().length > 0)
    .map((row) => `
      <tr>
        <td style="color: rgba(255,255,255,0.4); font-size: 12px; padding: 6px 0; width: 130px; vertical-align: top;">${row.label}</td>
        <td style="color: ${row.highlight ? template.color : "#fff"}; font-size: 13px; padding: 6px 0; line-height: 1.6; ${row.highlight ? "font-weight: bold;" : ""}">${row.value}</td>
      </tr>
    `).join("");

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background: #0d0d0d; color: #fff; padding: 32px; border-radius: 12px;">
      <div style="background: ${template.color}; width: 40px; height: 4px; border-radius: 2px; margin-bottom: 24px;"></div>
      <h2 style="color: #fff; margin: 0 0 8px;">${template.title}</h2>
      <p style="color: rgba(255,255,255,0.5); margin: 0 0 24px; font-size: 14px;">Off-Grid Setup Tool — ${template.contextLabel}</p>
      <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 20px; margin-bottom: 20px;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="color: rgba(255,255,255,0.4); font-size: 12px; padding: 6px 0; width: 130px;">From</td>
            <td style="color: #fff; font-size: 13px; padding: 6px 0;">${userName} (${userEmail})</td>
          </tr>
          ${rowsHtml}
          <tr>
            <td style="color: rgba(255,255,255,0.4); font-size: 12px; padding: 6px 0;">Submitted</td>
            <td style="color: #fff; font-size: 13px; padding: 6px 0;">${submittedAt} AEST</td>
          </tr>
        </table>
      </div>
      <div style="margin-top: 24px;">
        <a href="https://diyoffgrid.com.au/admin" style="background: ${template.color}; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 13px;">
          Review in Admin Dashboard
        </a>
      </div>
      <p style="color: rgba(255,255,255,0.2); font-size: 11px; margin-top: 32px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 16px;">
        Off-Grid Setup Tool · ${template.title} Notification
      </p>
    </div>
  `;

  if (RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [ADMIN_EMAIL],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error(`[unified-notify] Resend error:`, err);
    } else {
      console.log(`[unified-notify] ${notificationType} sent to:`, ADMIN_EMAIL);
    }
  } else {
    console.log(`[unified-notify] Resend not configured — would have sent ${notificationType}`);
  }

  // ── User confirmation email for new_product ──
  if (notificationType === "new_product" && (record.isUserSubmission as boolean) && record.submittedByEmail) {
    const submitterEmail = record.submittedByEmail as string;
    const brand = (record.brand as string) ?? "";
    const productName = (record.productName as string) ?? "";
    const category = (record.category as string) ?? "";

    const userSubject = `We've received your product submission — ${brand} ${productName}`;
    const userHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background: #0d0d0d; color: #fff; padding: 32px; border-radius: 12px;">
        <div style="background: #f97316; width: 40px; height: 4px; border-radius: 2px; margin-bottom: 24px;"></div>
        <h2 style="color: #fff; margin: 0 0 8px;">Thanks for your submission!</h2>
        <p style="color: rgba(255,255,255,0.6); margin: 0 0 24px; font-size: 15px; line-height: 1.6;">
          We've received your product submission and it's now in our review queue.
        </p>
        <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 20px; margin-bottom: 24px;">
          <p style="color: rgba(255,255,255,0.4); font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 12px;">Submission details</p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="color: rgba(255,255,255,0.4); font-size: 12px; padding: 6px 0; width: 120px;">Brand</td><td style="color: #f97316; font-size: 13px; font-weight: bold; padding: 6px 0;">${brand}</td></tr>
            <tr><td style="color: rgba(255,255,255,0.4); font-size: 12px; padding: 6px 0;">Model</td><td style="color: #fff; font-size: 13px; padding: 6px 0;">${productName}</td></tr>
            <tr><td style="color: rgba(255,255,255,0.4); font-size: 12px; padding: 6px 0;">Category</td><td style="color: #fff; font-size: 13px; padding: 6px 0;">${category}</td></tr>
          </table>
        </div>
        <p style="color: rgba(255,255,255,0.2); font-size: 11px; margin-top: 32px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 16px;">
          DIY Off-Grid Advisor · You're receiving this because you submitted a product.
        </p>
      </div>
    `;

    if (RESEND_API_KEY) {
      const userRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [submitterEmail],
          subject: userSubject,
          html: userHtml,
        }),
      });
      if (!userRes.ok) {
        const err = await userRes.text();
        console.error(`[unified-notify] User confirmation Resend error:`, err);
      } else {
        console.log(`[unified-notify] User confirmation sent to:`, submitterEmail);
      }
    }
  }

  // ── User notification for experience_report_outcome ──
  if (notificationType === "experience_report_outcome" && record.submitterEmail) {
    const submitterEmail = record.submitterEmail as string;
    const status = (record.status as string) ?? "updated";
    const reportTitle = (record.reportTitle as string) ?? "";
    const notes = (record.adminNotes as string) ?? "";
    const brand = (record.brand as string) ?? "";
    const productName = (record.productName as string) ?? "";

    const userSubject = `Your experience report has been ${status} — ${brand} ${productName}`;
    const userHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background: #0d0d0d; color: #fff; padding: 32px; border-radius: 12px;">
        <div style="background: #f59e0b; width: 40px; height: 4px; border-radius: 2px; margin-bottom: 24px;"></div>
        <h2 style="color: #fff; margin: 0 0 8px;">Experience Report ${status.charAt(0).toUpperCase() + status.slice(1)}</h2>
        <p style="color: rgba(255,255,255,0.5); margin: 0 0 24px; font-size: 14px;">Your report for ${brand} ${productName} has been reviewed.</p>
        <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 20px; margin-bottom: 20px;">
          <p style="color: rgba(255,255,255,0.4); font-size: 11px; text-transform: uppercase; margin: 0 0 8px;">Report</p>
          <p style="color: #fff; font-size: 13px; margin: 0;">${reportTitle}</p>
          <p style="color: rgba(255,255,255,0.5); font-size: 12px; margin: 8px 0 0;">Status: <strong style="color: ${status === "approved" ? "#22c55e" : status === "rejected" ? "#ef4444" : "#f59e0b"}">${status}</strong></p>
          ${notes ? `<p style="color: rgba(255,255,255,0.4); font-size: 11px; margin-top: 12px; font-style: italic;">"${notes}"</p>` : ""}
        </div>
        <p style="color: rgba(255,255,255,0.2); font-size: 11px; margin-top: 32px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 16px;">
          DIY Off-Grid Advisor · Experience Reports
        </p>
      </div>
    `;

    if (RESEND_API_KEY) {
      const userRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [submitterEmail],
          subject: userSubject,
          html: userHtml,
        }),
      });
      if (!userRes.ok) {
        const err = await userRes.text();
        console.error(`[unified-notify] Experience report outcome user email error:`, err);
      } else {
        console.log(`[unified-notify] Experience report outcome sent to user:`, submitterEmail);
      }
    }
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    // Support both formats:
    // 1. Frontend: { type: "new_brand_request", record: {...} }
    // 2. DB trigger: { record: {...}, table: "brand_requests", type: "INSERT", schema: "public" }
    const record = payload.record ?? payload;
    const notificationType =
      (payload.type as string)
      ?? (payload.table ? TABLE_TO_TYPE[payload.table as string] : undefined)
      ?? (record.notification_type as string)
      ?? "user_event";

    if (!record || (!record.id && !record.user_id && !record.questionId && !record.reportId && !record.productId)) {
      return new Response(JSON.stringify({ ok: true, skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    (globalThis as unknown as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } })
      .EdgeRuntime?.waitUntil(
        sendEmail(record, notificationType).catch((err) =>
          console.error(`[unified-notify] ${notificationType} email error:`, err)
        )
      );

    return new Response(JSON.stringify({ ok: true, type: notificationType }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    console.error("unified-notify error:", err);
    return new Response(JSON.stringify({ ok: true, emailError: String(err) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  }
});