import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import StripeSetupTab from "./StripeSetupTab";
import StripePriceSyncTab from "./StripePriceSyncTab";

interface InfraTabProps {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

const SUPABASE_PROJECT_ID = (() => {
  const url = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string ?? "";
  const match = url.match(/https:\/\/([^.]+)\.supabase\.co/);
  return match?.[1] ?? "";
})();

const SUPABASE_LINKS = [
  { icon: "ri-shield-keyhole-line", title: "RLS Policies", desc: "Manage Row Level Security for all tables — must be on for every user-data table", label: "Auth & Policies", path: "auth/policies", color: "#16a34a" },
  { icon: "ri-database-2-line", title: "Database / SQL Editor", desc: "Browse table structures, run queries, manage schema", label: "SQL Editor", path: "editor", color: "#0284c7" },
  { icon: "ri-code-s-slash-line", title: "Edge Functions", desc: "Monitor, view logs, and redeploy all edge functions", label: "Edge Functions", path: "functions", color: "#d97706" },
  { icon: "ri-bar-chart-line", title: "Logs & Monitoring", desc: "Query logs, error rates, and API usage analytics", label: "Log Explorer", path: "logs/explorer", color: "#7c3aed" },
];

const AI_MODELS = [
  { value: "claude-sonnet-4-5-20250929", label: "Claude Sonnet 4.5 (latest)" },
  { value: "claude-3-7-sonnet-20250219", label: "Claude 3.7 Sonnet" },
  { value: "claude-3-5-sonnet-20241022", label: "Claude 3.5 Sonnet (stable)" },
];

export default function InfraTab({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: InfraTabProps) {
  const [stripeOpen, setStripeOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [aiModel, setAiModel] = useState("");
  const [aiModelSaving, setAiModelSaving] = useState(false);
  const [aiModelSaved, setAiModelSaved] = useState(false);

  useEffect(() => {
    supabase
      .from("site_config")
      .select("ai_model_override")
      .eq("id", "global")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.ai_model_override) setAiModel(data.ai_model_override);
        else setAiModel(AI_MODELS[0].value);
      });
  }, []);

  const handleSaveAiModel = async () => {
    setAiModelSaving(true);
    await supabase
      .from("site_config")
      .update({ ai_model_override: aiModel })
      .eq("id", "global");
    setAiModelSaving(false);
    setAiModelSaved(true);
    setTimeout(() => setAiModelSaved(false), 2000);
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div>
        <h2 className="text-lg font-extrabold mb-1" style={{ color: text }}>Infrastructure</h2>
        <p className="text-xs" style={{ color: textMuted }}>
          Database security, RLS policies, and edge function health are managed directly in Supabase.
          Stripe product setup is a one-time operation below.
        </p>
      </div>

      {/* Supabase links grid */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Supabase Dashboard</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SUPABASE_LINKS.map((item) => (
            <a
              key={item.title}
              href={`https://supabase.com/dashboard/project/${SUPABASE_PROJECT_ID}/${item.path}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-4 p-5 rounded-2xl transition-all cursor-pointer group"
              style={{ background: cardBg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = item.color; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
            >
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${item.color}10`, border: `1px solid ${item.color}20` }}>
                <i className={`${item.icon} text-base`} style={{ color: item.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold mb-0.5" style={{ color: text }}>{item.title}</p>
                <p className="text-xs mb-2" style={{ color: textMuted }}>{item.desc}</p>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold transition-colors" style={{ color: item.color }}>
                  {item.label} <i className="ri-external-link-line text-[10px]" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* AI Model Override */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>AI Model</p>
        <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.2)" }}>
              <i className="ri-robot-line text-base" style={{ color: "#16a34a" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold mb-0.5" style={{ color: text }}>Claude Model Override</p>
              <p className="text-xs mb-3" style={{ color: textMuted }}>
                Change the AI model used by Quick Question and all AI features. Takes effect immediately — no deploy needed.
                The system automatically falls back to older models if the selected one is unavailable.
              </p>
              <div className="flex items-center gap-3">
                <select
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg text-xs focus:outline-none cursor-pointer"
                  style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                >
                  {AI_MODELS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
                <button
                  onClick={handleSaveAiModel}
                  disabled={aiModelSaving}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                  style={{ background: aiModelSaved ? "#16a34a" : "#1a5c3a" }}
                >
                  {aiModelSaving ? (
                    <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
                  ) : aiModelSaved ? (
                    <><i className="ri-checkbox-circle-line" /> Saved!</>
                  ) : (
                    <><i className="ri-save-line" /> Save</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RLS reminder */}
      <div className="rounded-xl p-4 text-xs leading-relaxed" style={{ background: `${accent}06`, border: `1px solid ${accent}15`, color: textMuted }}>
        <strong style={{ color: text }}>RLS reminder:</strong> Every table that stores user data must have Row Level Security enabled with correct policies.
        If something seems inaccessible or a feature stops working after a schema change, check RLS policies first.
        Use the Supabase Policy Editor — it lets you test rules against real user sessions in real time.
      </div>

      {/* License Price Sync Check */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>Price Sync</p>
        <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
          <button
            onClick={() => setSyncOpen((v) => !v)}
            className="w-full flex items-center gap-4 p-5 text-left cursor-pointer transition-colors"
            style={{ background: syncOpen ? sidebarBg : cardBg }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <i className="ri-secure-payment-line text-base" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold mb-0.5" style={{ color: text }}>License Price Sync Check</p>
              <p className="text-xs" style={{ color: textMuted }}>
                Verify Stripe prices match the pricing page. Flags mismatches, missing prices, and inactive price IDs.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", color: "var(--color-success)" }}>
                Week 7
              </span>
              <i className={syncOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} style={{ color: textFaint }} />
            </div>
          </button>
          {syncOpen && (
            <div className="p-5" style={{ borderTop: `1px solid ${border}`, background: cardBg }}>
              <StripePriceSyncTab />
            </div>
          )}
        </div>
      </div>

      {/* Stripe Setup — collapsible */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>One-Time Setup</p>
        <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
          <button
            onClick={() => setStripeOpen((v) => !v)}
            className="w-full flex items-center gap-4 p-5 text-left cursor-pointer transition-colors"
            style={{ background: stripeOpen ? sidebarBg : cardBg }}
            onMouseEnter={(e) => { if (!stripeOpen) (e.currentTarget as HTMLElement).style.background = sidebarBg; }}
            onMouseLeave={(e) => { if (!stripeOpen) (e.currentTarget as HTMLElement).style.background = cardBg; }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(124,58,237,0.08)", border: "1px solid rgba(124,58,237,0.2)" }}>
              <i className="ri-store-3-line text-base" style={{ color: "#7c3aed" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold mb-0.5" style={{ color: text }}>Stripe Product Setup</p>
              <p className="text-xs" style={{ color: textMuted }}>
                One-time tool to create all 4 products and 40 prices in Stripe. Run once, then copy the price IDs back.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(124,58,237,0.08)", border: "1px solid rgba(124,58,237,0.2)", color: "#7c3aed" }}>
                One-time
              </span>
              <i className={stripeOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} style={{ color: textFaint }} />
            </div>
          </button>

          {stripeOpen && (
            <div className="p-5" style={{ borderTop: `1px solid ${border}`, background: cardBg }}>
              <StripeSetupTab />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
