import { useState } from "react";

// The exact 10 Stripe products you need to create — AUD only, Adaptive Pricing handles the rest
const STRIPE_PRODUCTS = [
  {
    group: "Regular Plans",
    color: "var(--color-ink-muted)",
    items: [
      { secret: "STRIPE_PRICE_BUILDER_MONTHLY",   label: "Builder — Monthly",   aud: "A$25/mo",  note: "Recurring monthly" },
      { secret: "STRIPE_PRICE_BUILDER_ANNUAL",    label: "Builder — Annual",    aud: "A$228/yr", note: "Recurring annual (= A$19/mo)" },
      { secret: "STRIPE_PRICE_TRAVELLER_MONTHLY", label: "Traveller — Monthly", aud: "A$25/mo",  note: "Recurring monthly" },
      { secret: "STRIPE_PRICE_TRAVELLER_ANNUAL",  label: "Traveller — Annual",  aud: "A$228/yr", note: "Recurring annual (= A$19/mo)" },
      { secret: "STRIPE_PRICE_VANLIFER_MONTHLY",  label: "Vanlifer — Monthly",  aud: "A$45/mo",  note: "Recurring monthly" },
      { secret: "STRIPE_PRICE_VANLIFER_ANNUAL",   label: "Vanlifer — Annual",   aud: "A$408/yr", note: "Recurring annual (= A$34/mo)" },
      { secret: "STRIPE_PRICE_FLEET_MONTHLY",     label: "Fleet — Monthly",     aud: "A$99/mo",  note: "Recurring monthly" },
      { secret: "STRIPE_PRICE_FLEET_ANNUAL",      label: "Fleet — Annual",      aud: "A$948/yr", note: "Recurring annual (= A$79/mo)" },
    ],
  },
  {
    group: "Founding Member (Annual only — locked forever)",
    color: "#eab308",
    items: [
      { secret: "STRIPE_PRICE_BUILDER_FOUNDING",  label: "Founding Builder",  aud: "A$199/yr", note: "Annual, founding rate — locked forever (~A$3.83/wk)" },
      { secret: "STRIPE_PRICE_VANLIFER_FOUNDING", label: "Founding Vanlifer", aud: "A$329/yr", note: "Annual, founding rate — locked forever (~A$6.33/wk)" },
    ],
  },
];

const STEPS = [
  {
    num: 1,
    title: "Enable Adaptive Pricing in Stripe",
    icon: "ri-global-line",
    color: "var(--color-success)",
    content: (
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          Adaptive Pricing automatically converts your AUD prices to clean local amounts for each customer
          (e.g. A$149 → US$99 → £79 → €89) instead of showing a weird FX conversion like &quot;US$96.43&quot;.
          This is the right call — one set of prices, professional in every market.
        </p>
        <div className="rounded-xl p-4 text-sm font-mono leading-relaxed" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>
          Stripe Dashboard → Settings → Billing → Adaptive Pricing → Enable
        </div>
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.2)" }}>
          <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#eab308" }} />
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Adaptive Pricing is free. Stripe handles the FX. You receive AUD. Customers see their local currency.
            You can always add per-country price overrides later if needed.
          </p>
        </div>
      </div>
    ),
  },
  {
    num: 2,
    title: "Create 10 products in Stripe",
    icon: "ri-price-tag-3-line",
    color: "var(--color-success)",
    content: null, // rendered separately
  },
  {
    num: 3,
    title: "Add price IDs as Supabase secrets",
    icon: "ri-key-2-line",
    color: "var(--color-success)",
    content: (
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          After creating each product in Stripe, copy the <strong style={{ color: "var(--color-ink)" }}>Price ID</strong> (starts with <code className="px-1 py-0.5 rounded text-xs" style={{ background: "#f0ece4" }}>price_</code>)
          and add it as a Supabase Edge Function secret with the exact name shown below.
        </p>
        <div className="rounded-xl p-4 text-sm font-mono leading-relaxed" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>
          Supabase Dashboard → Edge Functions → Secrets → Add new secret
        </div>
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
          <i className="ri-shield-check-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Price IDs are stored as secrets (not in code) so they&apos;re never exposed to the frontend.
            The checkout edge function reads them at runtime.
          </p>
        </div>
      </div>
    ),
  },
  {
    num: 4,
    title: "Add your Stripe Webhook endpoint",
    icon: "ri-webhook-line",
    color: "var(--color-success)",
    content: (
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          The webhook is what updates user roles after payment. It&apos;s already built — you just need to register the endpoint in Stripe.
        </p>
        <div className="rounded-xl p-4 text-sm font-mono leading-relaxed" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>
          {`Stripe Dashboard → Developers → Webhooks → Add endpoint\n\nEndpoint URL:\n${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/stripe-webhook\n\nEvents to listen for:\n• checkout.session.completed\n• customer.subscription.updated\n• customer.subscription.deleted\n• invoice.paid\n• invoice.payment_failed`}
        </div>
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
          <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            After adding the endpoint, Stripe will show you a <strong style={{ color: "var(--color-ink)" }}>Signing secret</strong> (starts with <code className="px-1 py-0.5 rounded" style={{ background: "#f0ece4" }}>whsec_</code>). Copy it and add it as a Supabase secret named <code className="px-1 py-0.5 rounded" style={{ background: "#f0ece4" }}>STRIPE_WEBHOOK_SECRET</code>.
          </p>
        </div>
      </div>
    ),
  },
  {
    num: 5,
    title: "Test a checkout flow",
    icon: "ri-test-tube-line",
    color: "var(--color-success)",
    content: (
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          Use Stripe&apos;s test card to verify the full flow before going live.
        </p>
        <div className="rounded-xl p-4 text-sm font-mono leading-relaxed" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>
          {`Test card: 4242 4242 4242 4242\nExpiry: any future date\nCVC: any 3 digits\n\nTest flow:\n1. Go to /pricing\n2. Click "Claim Founding Builder"\n3. Complete checkout with test card\n4. Check /pricing/success shows ceremony\n5. Check your profile role updated to "builder"`}
        </div>
      </div>
    ),
  },
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all flex-shrink-0"
      style={{
        background: copied ? "rgba(34,197,94,0.1)" : "color-mix(in srgb, #000 5%, transparent)",
        border: `1px solid ${copied ? "rgba(34,197,94,0.3)" : "var(--color-border)"}`,
        color: copied ? "var(--color-success)" : "var(--color-ink-faint)",
      }}
    >
      <i className={`${copied ? "ri-check-line" : "ri-file-copy-line"} text-[10px]`} />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export default function StripeSetupGuide() {
  const [openStep, setOpenStep] = useState<number>(1);
  const [checkedSecrets, setCheckedSecrets] = useState<Set<string>>(new Set());

  const toggleSecret = (secret: string) => {
    setCheckedSecrets((prev) => {
      const next = new Set(prev);
      if (next.has(secret)) next.delete(secret);
      else next.add(secret);
      return next;
    });
  };

  const totalSecrets = STRIPE_PRODUCTS.flatMap((g) => g.items).length;
  const checkedCount = checkedSecrets.size;
  const allDone = checkedCount === totalSecrets;

  return (
    <div className="flex flex-col gap-5 max-w-3xl">

      {/* 🚨 CRITICAL: Webhook registration banner */}
      <div className="rounded-2xl border p-5 flex items-start gap-4" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.3)" }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(239,68,68,0.1)" }}>
          <i className="ri-error-warning-line text-xl" style={{ color: "var(--color-danger)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="text-sm font-extrabold" style={{ color: "var(--color-danger)" }}>Critical: Stripe Webhook Not Registered</p>
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 25%, transparent)" }}>ACTION REQUIRED</span>
          </div>
          <p className="text-sm leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
            Without the webhook registered, <strong style={{ color: "var(--color-ink)" }}>user profiles will never upgrade after payment</strong>. Founding spots won&apos;t be claimed. Referral credits won&apos;t apply. This is the single most important action before launch.
          </p>
          <div className="rounded-xl p-3 text-xs font-mono leading-relaxed mb-3" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>
            <p className="font-bold mb-1" style={{ color: "var(--color-ink-muted)" }}>Stripe Dashboard → Developers → Webhooks → Add endpoint</p>
            <p className="break-all">{import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/stripe-webhook</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="https://dashboard.stripe.com/webhooks"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-danger)" }}
            >
              <i className="ri-external-link-line text-xs" />
              Open Stripe Webhooks
            </a>
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
              <i className="ri-key-2-line text-xs" />
              Then add <code className="font-mono ml-1">STRIPE_WEBHOOK_SECRET</code> to Supabase secrets
            </div>
          </div>
        </div>
      </div>

      {/* Header */}
      <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(234,179,8,0.1)", border: "1px solid rgba(234,179,8,0.25)" }}>
            <i className="ri-bank-card-line text-xl" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Stripe Setup — Launch Checklist</h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              You need <strong style={{ color: "var(--color-ink)" }}>10 price IDs</strong> from Stripe — all in AUD.
              Stripe&apos;s Adaptive Pricing handles every other currency automatically.
              Founding prices: <strong style={{ color: "var(--color-warning)" }}>Builder A$199/yr</strong> and <strong style={{ color: "var(--color-warning)" }}>Vanlifer A$329/yr</strong>.
              This is a one-time setup. Follow the steps below.
            </p>
            <div className="flex items-center gap-3 mt-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: allDone ? "var(--color-success)" : "var(--color-border)" }} />
                <span className="text-xs font-semibold" style={{ color: allDone ? "var(--color-success)" : "var(--color-ink-faint)" }}>
                  {checkedCount}/{totalSecrets} secrets added
                </span>
              </div>
              {allDone && (
                <span className="text-xs font-black px-2.5 py-1 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)", color: "var(--color-success)" }}>
                  Ready to launch!
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Steps */}
      {STEPS.map((step) => (
        <div key={step.num} className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <button
            onClick={() => setOpenStep(openStep === step.num ? 0 : step.num)}
            className="w-full flex items-center gap-4 px-5 py-4 cursor-pointer text-left"
            style={{ background: openStep === step.num ? "var(--color-surface-muted)" : "var(--color-card)" }}
          >
            <div
              className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 text-sm font-black"
              style={{
                background: openStep === step.num ? step.color : "color-mix(in srgb, #000 6%, transparent)",
                color: openStep === step.num ? "white" : "#6b7c6e",
              }}
            >
              {step.num}
            </div>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <i className={`${step.icon} text-sm`} style={{ color: openStep === step.num ? step.color : "#a0b0a4" }} />
              <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{step.title}</span>
            </div>
            <i
              className={`${openStep === step.num ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-lg flex-shrink-0`}
              style={{ color: "var(--color-ink-faint)" }}
            />
          </button>

          {openStep === step.num && (
            <div className="px-5 pb-5 border-t" style={{ borderColor: "var(--color-border)" }}>
              <div className="pt-4">
                {/* Step 2 — product table */}
                {step.num === 2 ? (
                  <div className="flex flex-col gap-5">
                    <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      Create each product in Stripe, then copy the <strong style={{ color: "var(--color-ink)" }}>Price ID</strong> and add it as a Supabase secret.
                      Tick each one off as you go. All prices are in <strong style={{ color: "var(--color-ink)" }}>AUD</strong>.
                    </p>

                    {STRIPE_PRODUCTS.map((group) => (
                      <div key={group.group}>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: group.color }} />
                          <span className="text-xs font-black uppercase tracking-widest" style={{ color: group.color }}>
                            {group.group}
                          </span>
                        </div>
                        <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--color-border)" }}>
                          {group.items.map((item, idx) => (
                            <div
                              key={item.secret}
                              className="flex items-center gap-3 px-4 py-3 border-b last:border-0"
                              style={{
                                borderColor: "var(--color-border)",
                                background: checkedSecrets.has(item.secret) ? "rgba(34,197,94,0.04)" : idx % 2 === 0 ? "var(--color-card)" : "var(--color-surface-alt)",
                              }}
                            >
                              {/* Checkbox */}
                              <button
                                onClick={() => toggleSecret(item.secret)}
                                className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0 cursor-pointer transition-all"
                                style={{
                                  background: checkedSecrets.has(item.secret) ? "var(--color-success)" : "white",
                                  border: `1.5px solid ${checkedSecrets.has(item.secret) ? "var(--color-success)" : "var(--color-border)"}`,
                                }}
                              >
                                {checkedSecrets.has(item.secret) && (
                                  <i className="ri-check-line text-[10px] text-white" />
                                )}
                              </button>

                              {/* Label */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{item.label}</span>
                                  <span
                                    className="text-[10px] font-black px-2 py-0.5 rounded-full"
                                    style={{ background: `${group.color}12`, color: group.color }}
                                  >
                                    {item.aud}
                                  </span>
                                </div>
                                <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{item.note}</p>
                              </div>

                              {/* Secret name */}
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <code
                                  className="text-[10px] font-mono px-2 py-1 rounded-lg hidden sm:block"
                                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)", border: "1px solid var(--color-border)" }}
                                >
                                  {item.secret}
                                </code>
                                <CopyButton text={item.secret} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    {/* Progress */}
                    <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
                      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-border)" }}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${(checkedCount / totalSecrets) * 100}%`, background: "var(--color-success)" }}
                        />
                      </div>
                      <span className="text-xs font-bold flex-shrink-0" style={{ color: checkedCount === totalSecrets ? "var(--color-success)" : "var(--color-ink-faint)" }}>
                        {checkedCount}/{totalSecrets} done
                      </span>
                    </div>
                  </div>
                ) : (
                  step.content
                )}
              </div>
            </div>
          )}
        </div>
      ))}

      {/* All done banner */}
      {allDone && (
        <div
          className="rounded-2xl border p-5 flex items-center gap-4"
          style={{ background: "rgba(34,197,94,0.06)", borderColor: "rgba(34,197,94,0.3)" }}
        >
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.12)" }}>
            <i className="ri-rocket-2-line text-xl" style={{ color: "var(--color-success)" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-success)" }}>All 10 secrets added — you&apos;re ready to launch!</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              Run a test checkout with Stripe&apos;s test card (4242 4242 4242 4242) to verify the full flow before going live.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
