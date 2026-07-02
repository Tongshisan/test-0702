/**
 * TripLegalAdvisor
 * Scans trip stops for legal camping issues and surfaces warnings.
 * Shows night limit violations, permit requirements, and legal zone info.
 */
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Link } from "react-router-dom";

interface Stop {
  id: string;
  location_name: string;
  nights: number | null;
  campsite_id?: string | null;
  lat?: number | null;
  lng?: number | null;
}

interface LegalIssue {
  stopId: string;
  stopName: string;
  type: "night_limit" | "permit_required" | "restricted" | "unknown";
  message: string;
  severity: "warning" | "info";
  actionUrl?: string;
  actionLabel?: string;
}

interface Props {
  stops: Stop[];
}

export default function TripLegalAdvisor({ stops }: Props) {
  const [issues, setIssues] = useState<LegalIssue[]>([]);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const campsiteIds = stops.filter(s => s.campsite_id).map(s => s.campsite_id!);
    const unmatchedNames = stops.filter(s => !s.campsite_id && s.location_name).map(s => s.location_name);
    
    setLoading(true);
    
    Promise.all([
      // Fetch by explicit campsite IDs
      campsiteIds.length > 0 
        ? supabase.from("campsites").select("id, name, legal_status, max_nights_limit, permit_required, permit_url, night_rules").in("id", campsiteIds)
        : Promise.resolve({ data: [] as { id: string; name: string; legal_status: string | null; max_nights_limit: number | null; permit_required: boolean; permit_url: string | null; night_rules: string | null }[] }),
      // Search by name for unmatched stops — only if we have names, and only top 3
      unmatchedNames.length > 0
        ? supabase.from("campsites").select("id, name, legal_status, max_nights_limit, permit_required, permit_url, night_rules")
            .or(unmatchedNames.slice(0, 3).map(n => `name.ilike.%${n.split(" ")[0]}%`).join(","))
            .limit(20)
        : Promise.resolve({ data: [] as { id: string; name: string; legal_status: string | null; max_nights_limit: number | null; permit_required: boolean; permit_url: string | null; night_rules: string | null }[] }),
    ]).then(([explicitRes, nameRes]) => {
      const allCampsites = [...(explicitRes.data || []), ...(nameRes.data || [])];
      
      if (!allCampsites || allCampsites.length === 0) {
        setIssues([]);
        setLoading(false);
        return;
      }
      
      const found: LegalIssue[] = [];
      
      for (const stop of stops) {
        // Find matching campsite by ID or fuzzy name match
        let campsite = allCampsites.find(c => c.id === stop.campsite_id);
        if (!campsite && stop.location_name) {
          const stopName = stop.location_name.toLowerCase();
          campsite = allCampsites.find(c => 
            c.name.toLowerCase().includes(stopName) || 
            stopName.includes(c.name.toLowerCase())
          );
        }
        
        if (!campsite) continue;
        
        const nights = stop.nights ?? 1;
        
        // Night limit violation
        if (campsite.max_nights_limit && nights > campsite.max_nights_limit) {
          found.push({
            stopId: stop.id,
            stopName: stop.location_name,
            type: "night_limit",
            severity: "warning",
            message: `You have ${nights} nights planned but the limit here is ${campsite.max_nights_limit} nights. Consider splitting this stop.`,
          });
        }
        
        // Permit required
        if (campsite.permit_required) {
          found.push({
            stopId: stop.id,
            stopName: stop.location_name,
            type: "permit_required",
            severity: "warning",
            message: `A permit is required to camp here.`,
            actionUrl: campsite.permit_url ?? undefined,
            actionLabel: campsite.permit_url ? "Book permit" : undefined,
          });
        }
        
        // Restricted status
        if (campsite.legal_status === "free_restricted") {
          found.push({
            stopId: stop.id,
            stopName: stop.location_name,
            type: "restricted",
            severity: "info",
            message: campsite.night_rules ?? "Camping here has restrictions — check local bylaws before arriving.",
          });
        }
      }
      
      setIssues(found);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [stops]);

  if (loading || dismissed || issues.length === 0) return null;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(234,179,8,0.30)", background: "#fff" }}>
      <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: "rgba(234,179,8,0.15)", background: "rgba(234,179,8,0.05)" }}>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(234,179,8,0.12)" }}>
          <i className="ri-shield-line text-sm" style={{ color: "#d97706" }} />
        </div>
        <div className="flex-1">
          <p className="text-xs font-black" style={{ color: "#1c2b1e" }}>
            Legal Camping Check — {issues.length} issue{issues.length !== 1 ? "s" : ""} found
          </p>
          <p className="text-[10px]" style={{ color: "#7a8a7c" }}>Based on verified campsite data</p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer"
          style={{ background: "color-mix(in srgb, #0000.06)" }}
        >
          <i className="ri-close-line text-[10px]" style={{ color: "#7a8a7c" }} />
        </button>
      </div>

      <div className="p-4 flex flex-col gap-2.5">
        {issues.map((issue, i) => (
          <div
            key={i}
            className="flex items-start gap-3 p-3 rounded-xl"
            style={{
              background: issue.severity === "warning" ? "rgba(234,179,8,0.05)" : "rgba(148,163,184,0.05)",
              border: issue.severity === "warning" ? "1px solid rgba(234,179,8,0.20)" : "1px solid rgba(148,163,184,0.20)",
            }}
          >
            <i
              className={`${issue.type === "night_limit" ? "ri-moon-line" : issue.type === "permit_required" ? "ri-file-list-3-line" : "ri-shield-line"} text-sm flex-shrink-0`}
              style={{ color: issue.severity === "warning" ? "#d97706" : "#94a3b8" }}
            />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold" style={{ color: "#1c2b1e" }}>{issue.stopName}</p>
              <p className="text-[10px] leading-relaxed" style={{ color: "#6b7c6e" }}>{issue.message}</p>
              {issue.actionUrl && (
                <a
                  href={issue.actionUrl}
                  target="_blank"
                  rel="nofollow noopener"
                  className="inline-flex items-center gap-1 text-[10px] font-bold mt-1 cursor-pointer"
                  style={{ color: "#d97706" }}
                >
                  {issue.actionLabel} <i className="ri-external-link-line text-[9px]" />
                </a>
              )}
            </div>
          </div>
        ))}

        <div className="flex items-center justify-between pt-1">
          <Link
            to="/campsites"
            className="text-[10px] font-semibold cursor-pointer"
            style={{ color: "#a0b0a4" }}
          >
            <i className="ri-tent-line text-[9px] mr-1" />Find compliant campsites
          </Link>
          <p className="text-[9px]" style={{ color: "#b0b8b4" }}>Data crowd-verified — always confirm locally</p>
        </div>
      </div>
    </div>
  );
}
