/**
 * SanitationRulesAlert — Shows regional grey/black water rules
 * Appears on trip mode and campsite pages when user is in a regulated region
 */
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface SanitationRule {
  id: string;
  country_code: string;
  region_code: string | null;
  black_water_dumping_legal: boolean | null;
  grey_water_restrictions: string | null;
  cassette_required: boolean | null;
  notes: string | null;
  source_url: string | null;
}

interface Props {
  country: string | null;
  region?: string | null;
  compact?: boolean;
}

export default function SanitationRulesAlert({ country, region, compact = false }: Props) {
  const [rule, setRule] = useState<SanitationRule | null>(null);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!country) return;
    setLoading(true);
    const fetchRule = async () => {
      try {
        const params = new URLSearchParams({ country });
        if (region) params.set("region", region);
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(
          `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/get-regional-sanitation-rules?${params}`,
          { headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {} }
        );
        if (res.ok) {
          const json = await res.json();
          if (json.rule) setRule(json.rule as SanitationRule);
        }
      } catch { /* silent */ }
      setLoading(false);
    };
    fetchRule();
  }, [country, region]);

  if (loading || !rule || dismissed) return null;

  // Only show if there are actual restrictions
  const hasRestrictions = rule.black_water_dumping_legal === false
    || rule.grey_water_restrictions
    || rule.cassette_required;

  if (!hasRestrictions) return null;

  const regionLabel = rule.region_code
    ? `${rule.region_code}, ${rule.country_code}`
    : rule.country_code;

  if (compact) {
    return (
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(217,119,6,0.06)", border: "1px solid rgba(217,119,6,0.2)" }}>
        <i className="ri-government-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#d97706" }} />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold" style={{ color: "#92400e" }}>
            Sanitation rules apply in {regionLabel}
          </p>
          {rule.grey_water_restrictions && (
            <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "#92400e" }}>{rule.grey_water_restrictions}</p>
          )}
        </div>
        <button onClick={() => setDismissed(true)} className="flex-shrink-0 cursor-pointer" style={{ color: "#d97706" }}>
          <i className="ri-close-line text-xs" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid rgba(217,119,6,0.3)" }}>
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "rgba(217,119,6,0.15)", background: "rgba(217,119,6,0.04)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(217,119,6,0.1)" }}>
            <i className="ri-government-line text-sm" style={{ color: "#d97706" }} />
          </div>
          <p className="text-sm font-black" style={{ color: "#1c2b1e" }}>Sanitation Rules — {regionLabel}</p>
        </div>
        <button onClick={() => setDismissed(true)} className="cursor-pointer" style={{ color: "#d97706" }}>
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {rule.black_water_dumping_legal === false && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)" }}>
            <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#dc2626" }} />
            <div>
              <p className="text-xs font-bold" style={{ color: "#dc2626" }}>Black water dumping prohibited</p>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "#7f1d1d" }}>
                Dumping black water on public land is illegal in {regionLabel}. Use designated dump stations only.
              </p>
            </div>
          </div>
        )}

        {rule.grey_water_restrictions && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "rgba(217,119,6,0.06)", border: "1px solid rgba(217,119,6,0.2)" }}>
            <i className="ri-water-flash-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#d97706" }} />
            <div>
              <p className="text-xs font-bold" style={{ color: "#d97706" }}>Grey water restrictions</p>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "#92400e" }}>{rule.grey_water_restrictions}</p>
            </div>
          </div>
        )}

        {rule.cassette_required && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "rgba(124,58,237,0.06)", border: "1px solid rgba(124,58,237,0.2)" }}>
            <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#7c3aed" }} />
            <div>
              <p className="text-xs font-bold" style={{ color: "#7c3aed" }}>Cassette toilet required</p>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "#4c1d95" }}>
                Most campsites in {regionLabel} require a cassette toilet system. Fixed tanks may not be accepted at some sites.
              </p>
            </div>
          </div>
        )}

        {rule.notes && (
          <p className="text-[11px] leading-relaxed" style={{ color: "#7a8a7c" }}>{rule.notes}</p>
        )}

        {rule.source_url && (
          <a
            href={rule.source_url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer"
            style={{ color: "#d97706" }}
          >
            <i className="ri-external-link-line text-[10px]" />
            View official regulations
          </a>
        )}
      </div>
    </div>
  );
}