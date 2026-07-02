import { useState } from "react";
import InstallerReviewModal from "@/pages/installer-finder/components/InstallerReviewModal";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface Installer {
  id: string;
  name: string;
  business_name: string | null;
  location: string;
  state: string | null;
  country: string;
  lat: number | null;
  lng: number | null;
  specialties: string[];
  contact_url: string | null;
  contact_email: string | null;
  phone: string | null;
  website: string | null;
  verified_count: number;
  rating_avg: number;
  rating_count: number;
  is_verified: boolean;
  created_at: string;
}

const SPECIALTY_META: Record<string, { icon: string; color: string }> = {
  "Van / Caravan":  { icon: "ri-car-line",          color: "#f97316" },
  "Marine":         { icon: "ri-ship-line",          color: "#38bdf8" },
  "Cabin / Off-Grid": { icon: "ri-home-3-line",      color: "#22c55e" },
  "Residential":    { icon: "ri-building-line",      color: "#a78bfa" },
  "Commercial":     { icon: "ri-briefcase-line",     color: "#e8a020" },
  "Victron":        { icon: "ri-settings-3-line",    color: "var(--color-learn)" },
  "Redarc":         { icon: "ri-settings-3-line",    color: "#dc2626" },
};

interface Props {
  installer: Installer;
  onReview?: (installer: Installer) => void;
}

export default function InstallerCard({ installer, onReview }: Props) {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [localInstaller, setLocalInstaller] = useState(installer);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);

  const handleVerify = async () => {
    if (verifying || verified) return;
    setVerifying(true);
    // Optimistic update
    setLocalInstaller((prev) => ({ ...prev, verified_count: prev.verified_count + 1 }));
    setVerified(true);
    // Write to Supabase if logged in
    if (user) {
      try {
        await supabase.from("community_installers").upsert({
          installer_id: installer.id,
          user_id: user.id,
          verified_at: new Date().toISOString(),
        }, { onConflict: "installer_id,user_id" });
        // Also increment the verified_count on the installer record
        await supabase.rpc("increment_installer_verified", { installer_id_param: installer.id }).catch(() => {
          // RPC may not exist yet — fallback to direct update
          supabase.from("community_installers")
            .update({ verified_count: localInstaller.verified_count + 1 })
            .eq("id", installer.id)
            .then(() => {});
        });
      } catch { /* silent — optimistic already applied */ }
    }
    setVerifying(false);
  };

  const stars = Math.round(installer.rating_avg);

  return (
    <div className="rounded-2xl overflow-hidden transition-all" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0 font-black text-lg text-white" style={{ background: "var(--color-learn)" }}>
            {installer.name[0].toUpperCase()}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{installer.name}</h3>
                  {installer.is_verified && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.2)" }}>
                      <i className="ri-verified-badge-line text-[10px]" />Verified
                    </span>
                  )}
                </div>
                {installer.business_name && (
                  <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{installer.business_name}</p>
                )}
                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                  <i className="ri-map-pin-line text-xs" style={{ color: "#9aab9d" }} />
                  <span className="text-xs" style={{ color: "#9aab9d" }}>{installer.location}</span>
                </div>
              </div>

              {/* Rating */}
              {installer.rating_count > 0 && (
                <div className="flex flex-col items-end flex-shrink-0">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <i key={s} className={`text-xs ${s <= stars ? "ri-star-fill" : "ri-star-line"}`} style={{ color: s <= stars ? "#e8a020" : "#d6cfc4" }} />
                    ))}
                  </div>
                  <span className="text-[10px] mt-0.5" style={{ color: "#9aab9d" }}>{installer.rating_avg.toFixed(1)} · {installer.rating_count} review{installer.rating_count !== 1 ? "s" : ""}</span>
                </div>
              )}
            </div>

            {/* Specialties */}
            {installer.specialties.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {installer.specialties.map((spec) => {
                  const m = SPECIALTY_META[spec];
                  return (
                    <span key={spec} className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full" style={{ background: m ? `${m.color}10` : "#f0ece4", color: m ? m.color : "#6b7c6e", border: `1px solid ${m ? m.color + "25" : "#e0dbd0"}` }}>
                      {m && <i className={`${m.icon} text-[10px]`} />}
                      {spec}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Community verified count */}
            {installer.verified_count > 0 && (
              <p className="text-[11px] mt-2 flex items-center gap-1" style={{ color: "#9aab9d" }}>
                <i className="ri-group-line text-[11px]" />
                {installer.verified_count} community member{installer.verified_count !== 1 ? "s" : ""} used this installer
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 mt-4 flex-wrap">
          {installer.website && (
            <a href={installer.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)", color: "#fff" }}>
              <i className="ri-external-link-line text-xs" />Visit Website
            </a>
          )}
          {installer.contact_email && (
            <a href={`mailto:${installer.contact_email}`} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap" style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#faf8f4" }}>
              <i className="ri-mail-line text-xs" />Email
            </a>
          )}
          {installer.phone && (
            <a href={`tel:${installer.phone}`} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap" style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "#faf8f4" }}>
              <i className="ri-phone-line text-xs" />Call
            </a>
          )}
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ml-auto"
            style={{ border: "1px solid #e0dbd0", color: "#6b7c6e" }}
          >
            <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} />
            {expanded ? "Less" : "Reviews"}
          </button>
          <button
            onClick={() => setShowReviewModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={{ border: "1px solid rgba(232,160,32,0.3)", color: "#e8a020", background: "rgba(232,160,32,0.08)" }}
          >
            <i className="ri-star-line text-xs" />Leave Review
          </button>
          <button
            onClick={handleVerify}
            disabled={verifying || verified}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
            style={verified
              ? { border: "1px solid color-mix(in srgb, var(--color-learn) 0.4)", color: "var(--color-learn)", background: "color-mix(in srgb, var(--color-learn) 0.12)" }
              : { border: "1px solid color-mix(in srgb, var(--color-learn) 0.25)", color: "var(--color-learn)", background: "color-mix(in srgb, var(--color-learn) 0.06)" }
            }
            title={verified ? "Thanks for verifying!" : "Confirm you've used this installer"}
          >
            <i className={`${verified ? "ri-checkbox-circle-fill" : "ri-checkbox-circle-line"} text-xs`} />
            {verified ? "Verified!" : "I've used them"}
          </button>
        </div>

        {/* Expanded reviews placeholder */}
        {expanded && (
          <div className="mt-4 pt-4" style={{ borderTop: "1px solid #f0ece4" }}>
            {localInstaller.rating_count === 0 ? (
              <div className="text-center py-4">
                <p className="text-xs mb-2" style={{ color: "#9aab9d" }}>No reviews yet — be the first to review this installer.</p>
                <button
                  onClick={() => setShowReviewModal(true)}
                  className="text-xs font-bold cursor-pointer transition-colors"
                  style={{ color: "#e8a020" }}
                >
                  Write a review →
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <p className="text-xs" style={{ color: "#9aab9d" }}>{localInstaller.rating_count} review{localInstaller.rating_count !== 1 ? "s" : ""} · avg {localInstaller.rating_avg.toFixed(1)} stars</p>
                <button
                  onClick={() => setShowReviewModal(true)}
                  className="text-xs font-bold cursor-pointer transition-colors"
                  style={{ color: "#e8a020" }}
                >
                  Add yours →
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {showReviewModal && (
        <InstallerReviewModal
          installer={localInstaller}
          onClose={() => setShowReviewModal(false)}
          onSubmitted={() => {
            setLocalInstaller((prev) => ({
              ...prev,
              rating_count: prev.rating_count + 1,
              verified_count: prev.verified_count + 1,
            }));
          }}
        />
      )}
    </div>
  );
}
