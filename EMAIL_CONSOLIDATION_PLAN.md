# Email Provider Consolidation Plan

## Current State: Three Email Providers

| Provider | Usage | Functions | Status |
|----------|-------|-----------|--------|
| **Gmail SMTP** (denomailer) | Admin notifications | 13 edge functions | Legacy, needs migration |
| **Resend API** | User-facing + admin notifications | 2 edge functions | Modern, preferred |
| **Supabase Auth** | OTP, magic links, confirmations | Built-in | Can be configured to use Resend SMTP |

---

## Phase 1: Resend SMTP Setup (Prerequisite)

### Step 1.1: Configure Resend Custom Domain
- **Required action:** Verify `noreply@diyoffgridadvisor.com` in Resend dashboard
- **Required action:** Add SPF and DKIM records to your DNS
- **Why:** Resend's SMTP requires domain verification for deliverability
- **Deliverability benefit:** DKIM-signed emails, no "via Gmail" sender line

### Step 1.2: Get Resend SMTP Credentials
- **Required action:** In Resend dashboard → Settings → SMTP, generate SMTP credentials
- **What you get:** `smtp.resend.com` + username + password (NOT the same as API key)
- **Security:** These go into Supabase secrets as `RESEND_SMTP_USER` and `RESEND_SMTP_PASSWORD`
- **Required action:** Add these to Supabase Edge Function secrets

### Step 1.3: Configure Supabase Auth Custom SMTP
- **Required action:** In Supabase Dashboard → Authentication → Email Templates → SMTP
- **Host:** `smtp.resend.com`
- **Port:** `465` (TLS) or `587` (STARTTLS)
- **Username:** `RESEND_SMTP_USER` (from step 1.2)
- **Password:** `RESEND_SMTP_PASSWORD` (from step 1.2)
- **Sender name:** `DIY Off-Grid Advisor`
- **Sender email:** `noreply@diyoffgridadvisor.com`
- **What this gives us:** All Supabase Auth emails (OTP, magic links, password resets) now send through Resend

---

## Phase 2: Admin Notifications → Resend API

### Step 2.1: Create a Shared Email Client

Create a reusable email sender module that both SMTP and API paths can use:

```typescript
// supabase/functions/lib/emailClient.ts
// Resend API client (preferred)
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM_EMAIL = Deno.env.get("ADMIN_EMAIL") ?? "noreply@diyoffgridadvisor.com";

export async function sendEmailViaResendAPI({
  to,
  subject,
  html,
  from = `DIY Off-Grid Advisor <${FROM_EMAIL}>`,
}: {
  to: string;
  subject: string;
  html: string;
  from?: string;
}): Promise<void> {
  if (!RESEND_API_KEY) {
    console.log("[Resend] No RESEND_API_KEY — email not sent:", subject);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) {
    const err = await res.text();
    console.error("[Resend] API error:", err);
  } else {
    console.log("[Resend] Email sent:", subject, "→", to);
  }
}
```

### Step 2.2: Migrate All Gmail SMTP Functions to Resend API

Migrate these 13 edge functions from Gmail SMTP to Resend API:

| Function | Type | Email Type |
|----------|------|------------|
| `notify-brand-request` | Admin | Brand suggestion |
| `notify-brand-request-outcome` | User | Approval/rejection |
| `notify-experience-report-outcome` | User | Approval/rejection |
| `notify-fact-check-outcome` | User | Fact check result |
| `notify-learn-request` | Admin | Content request |
| `notify-learn-request-outcome` | User | Content decision |
| `notify-load-request` | Admin | Load suggestion |
| `notify-load-request-outcome` | User | Load decision |
| `notify-new-community-question` | Admin | Community question |
| `notify-new-experience-report` | Admin | Experience report |
| `notify-new-product` | Admin + User | Product submission |
| `notify-product-request` | Admin | Product request |
| `notify-product-request-outcome` | User | Product decision |
| `unified-notify` | Admin | Generic dispatcher |
| `weekly-community-digest` | Admin | Weekly digest |

### Step 2.3: Per-Function Migration Pattern

Replace this pattern in each function:

```typescript
// OLD — Gmail SMTP
import { SMTPClient } from "https://deno.land/x/denomailer/mod.ts";
const client = new SMTPClient({
  connection: { hostname: "smtp.gmail.com", port: 465, tls: true,
    auth: { username: Deno.env.get("GMAIL_USER"), password: Deno.env.get("GMAIL_APP_PASSWORD") } },
});
await client.send({ from: `... <${gmailUser}>`, to: adminEmail, subject, html });
await client.close();

// NEW — Resend API
import { sendEmailViaResendAPI } from "../lib/emailClient.ts";
await sendEmailViaResendAPI({ to: adminEmail, subject, html });
```

### Step 2.4: Update Environment Variables

**Remove from Supabase secrets:**
- `GMAIL_USER`
- `GMAIL_APP_PASSWORD`

**Verify exists in Supabase secrets:**
- `RESEND_API_KEY` (already in use by `notify-feedback` and `notify-user-event`)
- `RESEND_SMTP_USER` (new, from step 1.2)
- `RESEND_SMTP_PASSWORD` (new, from step 1.2)
- `ADMIN_EMAIL` (existing, used as fallback recipient)

---

## Phase 3: Consolidate Existing Resend Functions

### Step 3.1: Update `notify-feedback` and `notify-user-event`

These already use Resend API. Clean them up to use the shared `emailClient.ts`:

- `notify-feedback` → import from `../lib/emailClient.ts`
- `notify-user-event` → import from `../lib/emailClient.ts`
- Remove inline `fetch("https://api.resend.com/emails", ...)` from both

### Step 3.2: Unified From Address

All emails should come from: `DIY Off-Grid Advisor <noreply@diyoffgridadvisor.com>`

- Update `notify-user-event` from-address (currently uses `FROM_EMAIL` constant)
- Update `notify-feedback` from-address (currently hardcoded)
- Ensure Supabase Auth emails are configured with the same sender name

---

## Phase 4: Cleanup & Verification

### Step 4.1: Delete Gmail Dependencies

After all functions are migrated:
- Remove `https://deno.land/x/denomailer` imports from all edge functions
- Delete the `SMTPClient` usage from `unified-notify`
- Verify no `GMAIL_USER` or `GMAIL_APP_PASSWORD` references remain

### Step 4.2: Test Matrix

| Test | How |
|------|-----|
| Supabase Auth email | Trigger password reset or OTP login |
| Admin notification | Submit a new product request via the UI |
| User outcome email | Approve a product request in admin panel |
| Weekly digest | Trigger `weekly-community-digest` manually |
| Feedback | Submit a feedback form |
| User event | Post a community reply that triggers notification |

### Step 4.3: Resend Dashboard Monitoring

- Check Resend dashboard for delivery rates, bounces, spam complaints
- Verify all email types appear in Resend logs
- Set up Resend webhook for bounce handling (optional)

---

## Post-Consolidation Architecture

| Layer | Provider | Method |
|-------|----------|--------|
| **Auth emails** (OTP, magic link, reset) | Resend | SMTP (via Supabase Auth config) |
| **Admin notifications** | Resend | API (`notify-*`, `unified-notify`) |
| **User outcome emails** | Resend | API (`notify-*-outcome`, `notify-user-event`) |
| **Feedback** | Resend | API (`notify-feedback`) |

**Result: One provider, one dashboard, one set of credentials.**

---

## Effort Estimate

| Phase | Effort | Files Changed |
|-------|--------|---------------|
| Phase 1: Resend SMTP setup | 30 min (manual config) | 0 (dashboard only) |
| Phase 2.1: Shared client | 30 min | 1 new file |
| Phase 2.2: Migrate 13 functions | 2-3 hours | 13-15 files |
| Phase 3: Consolidate existing | 30 min | 2 files |
| Phase 4: Cleanup & test | 1 hour | 2-3 files |
| **Total** | **~4.5 hours** | **~17 files** |

---

## Risk & Mitigation

| Risk | Mitigation |
|------|------------|
| Resend free tier limit (100 emails/day) | Monitor usage; upgrade to paid plan if needed |
| Supabase Auth SMTP misconfiguration | Test OTP/magic link immediately after config change |
| Emails land in spam | Ensure DKIM/SPF records are correctly set up in DNS |
| Resend API downtime | Resend API is highly available; no additional mitigation needed |
| DNS propagation delay | Set up DNS records 24h before switching Supabase Auth SMTP |

---

## Immediate Action Items

1. **Verify Resend domain:** Check if `diyoffgridadvisor.com` is already verified in Resend dashboard
2. **Generate SMTP credentials:** In Resend dashboard → Settings → SMTP
3. **Add to Supabase secrets:** `RESEND_SMTP_USER`, `RESEND_SMTP_PASSWORD`
4. **Configure Supabase Auth:** Dashboard → Auth → SMTP → Resend settings
5. **Test auth email:** Send yourself a password reset to verify
6. **Migrate functions:** Batch-replace Gmail SMTP with Resend API
7. **Remove Gmail secrets:** `GMAIL_USER`, `GMAIL_APP_PASSWORD`

---

*Plan created: May 2026*
*Single provider: Resend*
*Migration target: All Gmail SMTP functions → Resend API*
*Auth email target: Supabase built-in → Resend SMTP*