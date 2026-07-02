// ── Rule Detail Modal — Enhanced with version diff, expert badges, regional divergence ──
// Rolls Royce: elegant modal with expert hover cards, version timeline, divergence warnings,
// and structured community challenge workflow with evidence types and voting.

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import {
  getExpertProfile,
  type ExpertProfile,
  type RuleItem,
  type RuleVersion,
} from "@/mocks/rulesRegistry";

interface Props {
  rule: RuleItem | null;
  onClose: () => void;
}

type EvidenceType = "measurement" | "standard_citation" | "photo" | "video" | "manufacturer_doc" | "field_experience";

const EVIDENCE_CONFIG: Record<EvidenceType, { label: string; icon: string; placeholder: string }> = {
  measurement: { label: "Measurement / Data", icon: "ri-ruler-line", placeholder: "I measured 0.42Ω across..." },
  standard_citation: { label: "Standard Citation", icon: "ri-book-line", placeholder: "AS/NZS 3000:2018 Section 2.3 states..." },
  photo: { label: "Photo Evidence", icon: "ri-image-line", placeholder: "Photo shows terminal corrosion at..." },
  video: { label: "Video Evidence", icon: "ri-video-line", placeholder: "Video demonstrates arcing at..." },
  manufacturer_doc: { label: "Manufacturer Document", icon: "ri-file-text-line", placeholder: "Victron datasheet revision 3.2 shows..." },
  field_experience: { label: "Field Experience", icon: "ri-hammer-line", placeholder: "In 47 installs I have found..." },
};

export default function RuleDetailModal({ rule, onClose }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [challengeText, setChallengeText] = useState("");
  const [evidenceType, setEvidenceType] = useState<EvidenceType>("measurement");
  const [evidenceSource, setEvidenceSource] = useState("");
  const [showVersions, setShowVersions] = useState(false);
  const [hoveredExpert, setHoveredExpert] = useState<string | null>(null);
  const [showDivergence, setShowDivergence] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (rule) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [rule]);

  if (!rule) return null;

  const severityConfig = {
    hard: { color: "var(--color-danger)", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.2)", label: "Hard Rule — Must Follow" },
    soft: { color: "var(--color-warning)", bg: "rgba(249,115,22,0.08)", border: "rgba(249,115,22,0.2)", label: "Soft Rule — Recommend" },
    info: { color: "var(--color-info)", bg: "color-mix(in srgb, var(--color-info) 8%, transparent)", border: "color-mix(in srgb, var(--color-info) 20%, transparent)", label: "Info — Good Practice" },
  };

  const sev = severityConfig[rule.severity];

  const confidenceConfig = {
    established: { color: "var(--color-success)", label: "Well-Established Physics" },
    expert: { color: "var(--color-learn)", label: "Expert Verified" },
    community: { color: "var(--color-warning)", label: "Community Consensus" },
    pending: { color: "var(--color-ink-muted)", label: "Pending Review" },
  };

  const conf = confidenceConfig[rule.confidence];

  const hasDivergence = rule.id === "RO-001" || rule.id === "RO-002";
  const divergenceNote = hasDivergence
    ? "QLD inspectors enforce 120V strictly. WA accepts up to 150V in some regions. Check your local jurisdiction."
    : null;

  const handleSubmitChallenge = async () => {
    if (!challengeText.trim()) return;
    if (!user) {
      showToast("Sign in to submit challenges", "error");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("fact_check_claims").insert({
        user_id: user.id,
        claim_text: challengeText,
        evidence_type: evidenceType,
        evidence_source: evidenceSource || null,
        status: "pending",
        created_at: new Date().toISOString(),
      });

      if (error) throw error;

      showToast("Challenge submitted — experts will review", "success");
      setChallengeOpen(false);
      setChallengeText("");
      setEvidenceSource("");
    } catch {
      showToast("Could not submit challenge", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      style={{ background: "rgba(28,43,30,0.5)", backdropFilter: "blur(8px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="rounded-2xl border overflow-hidden w-full max-w-2xl max-h-[90vh] flex flex-col modal-content"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
      >
        {/* Header */}
        <div className="flex items-start gap-4 p-6 border-b flex-shrink-0" style={{ borderColor: "var(--color-surface-border)", background: sev.bg }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: sev.border }}>
            <i className="ri-file-list-3-line text-xl" style={{ color: sev.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-[10px] font-black px-2 py-0.5 rounded" style={{ background: sev.border, color: sev.color }}>
                {rule.id}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: conf.color + "15", color: conf.color }}>
                {conf.label}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: sev.border, color: sev.color }}>
                {sev.label}
              </span>
            </div>
            <h2 className="text-base font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>
              {rule.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0 transition-colors"
            style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-close-line" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Regional Divergence Warning */}
          {hasDivergence && (
            <div className="rounded-xl border p-3" style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.2)" }}>
              <div className="flex items-center gap-2 mb-1">
                <i className="ri-earth-line text-sm" style={{ color: "var(--color-warning)" }} />
                <span className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>Regional Divergence Warning</span>
              </div>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{divergenceNote}</p>
              <button
                onClick={() => setShowDivergence(!showDivergence)}
                className="text-[10px] font-semibold mt-1 cursor-pointer"
                style={{ color: "var(--color-learn)" }}
              >
                {showDivergence ? "Hide details" : "See regional details"}
              </button>
              {showDivergence && (
                <div className="mt-2 space-y-1.5">
                  {[
                    { region: "Queensland", stance: "Strict 120V DC ELV limit. Licensed electrician required above this.", color: "var(--color-danger)" },
                    { region: "Western Australia", stance: "Some inspectors accept up to 150V DC for off-grid systems. Check with local council.", color: "var(--color-warning)" },
                    { region: "Victoria", stance: "Follows AS/NZS 3000 strictly. 120V limit enforced.", color: "var(--color-danger)" },
                    { region: "Tasmania", stance: "120V limit. Alpine regions may have additional requirements.", color: "var(--color-danger)" },
                  ].map((d) => (
                    <div key={d.region} className="flex items-start gap-2">
                      <span className="w-2 h-2 rounded-full flex-shrink-0 mt-1" style={{ background: d.color }} />
                      <div>
                        <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{d.region}:</span>
                        <span className="text-[10px] ml-1" style={{ color: "var(--color-ink-muted)" }}>{d.stance}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* The Rule */}
          <div>
            <h3 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              The Rule
            </h3>
            <div className="rounded-xl border p-4" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
              <p className="text-sm leading-relaxed font-semibold" style={{ color: "var(--color-ink)" }}>
                {rule.rule}
              </p>
            </div>
          </div>

          {/* Explanation */}
          <div>
            <h3 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Why This Matters
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {rule.explanation}
            </p>
          </div>

          {/* Citations */}
          {rule.citations.length > 0 && (
            <div>
              <h3 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
                Citations
              </h3>
              <div className="flex flex-wrap gap-2">
                {rule.citations.map((cite) => (
                  <span
                    key={cite}
                    className="text-[10px] font-semibold px-3 py-1.5 rounded-lg"
                    style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
                  >
                    <i className="ri-book-line mr-1" />
                    {cite}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Verified by — with expert hover cards */}
          <div>
            <h3 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Verified By
            </h3>
            <div className="flex flex-wrap gap-2">
              {rule.verifiedBy.map((verifier) => {
                const profile = getExpertProfile(verifier);
                return (
                  <div
                    key={verifier}
                    className="relative"
                    onMouseEnter={() => setHoveredExpert(verifier)}
                    onMouseLeave={() => setHoveredExpert(null)}
                  >
                    <span
                      className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                      style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}
                    >
                      <i className="ri-shield-check-line text-xs" />
                      {verifier}
                      {profile && <i className="ri-information-line text-xs opacity-60" />}
                    </span>
                    {hoveredExpert === verifier && profile && (
                      <ExpertHoverCard profile={profile} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Affected rig types */}
          <div>
            <h3 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Applies To
            </h3>
            <div className="flex flex-wrap gap-2">
              {rule.affectedRigTypes.map((type) => (
                <span
                  key={type}
                  className="text-[10px] font-semibold px-2 py-1 rounded-full capitalize"
                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                >
                  {type.replace(/_/g, " ")}
                </span>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div>
            <h3 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Tags
            </h3>
            <div className="flex flex-wrap gap-2">
              {rule.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-semibold px-2 py-1 rounded-full"
                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* Version History */}
          {rule.versions && rule.versions.length > 0 && (
            <div>
              <button
                onClick={() => setShowVersions(!showVersions)}
                className="flex items-center gap-2 text-xs font-bold cursor-pointer mb-2"
                style={{ color: "var(--color-ink)" }}
              >
                <i className="ri-git-branch-line" style={{ color: "var(--color-learn)" }} />
                Version History ({rule.versions.length} versions)
                <i className={showVersions ? "ri-arrow-up-s-line ml-auto" : "ri-arrow-down-s-line ml-auto"} />
              </button>
              {showVersions && (
                <div className="space-y-2">
                  {rule.versions.map((v, i) => (
                    <VersionDiffCard key={v.version} version={v} isLatest={i === 0} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Meta */}
          <div className="flex items-center gap-4 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            <span><i className="ri-time-line mr-1" />Last verified: {rule.lastVerified}</span>
            <span><i className="ri-git-branch-line mr-1" />Version: {rule.version}</span>
            <span><i className="ri-user-line mr-1" />Authored by: {rule.authoredBy}</span>
          </div>

          {/* Challenge section */}
          {rule.challengeCount > 0 && (
            <div className="rounded-xl border p-4" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.15)" }}>
              <div className="flex items-center gap-2 mb-2">
                <i className="ri-flag-line text-sm" style={{ color: "var(--color-danger)" }} />
                <span className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>
                  {rule.challengeCount} Challenge{rule.challengeCount > 1 ? "s" : ""}
                </span>
                <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  ({rule.challengeResolved} resolved)
                </span>
              </div>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                This rule has active challenges from the community. Experts are reviewing. Results will update the rule version.
              </p>
            </div>
          )}

          {/* Challenge button */}
          <div className="border-t pt-4" style={{ borderColor: "var(--color-surface-border)" }}>
            {!challengeOpen ? (
              <button
                onClick={() => setChallengeOpen(true)}
                className="flex items-center gap-2 text-xs font-semibold cursor-pointer transition-colors"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <i className="ri-flag-line" />
                Challenge this rule — submit a correction or cite conflicting evidence
              </button>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  Submit a challenge
                </p>

                {/* Evidence type selector */}
                <div>
                  <label className="text-[10px] font-bold uppercase block mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                    Evidence Type
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(EVIDENCE_CONFIG) as EvidenceType[]).map((type) => (
                      <button
                        key={type}
                        onClick={() => setEvidenceType(type)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all"
                        style={{
                          background: evidenceType === type ? "rgba(239,68,68,0.1)" : "var(--color-surface-muted)",
                          color: evidenceType === type ? "var(--color-danger)" : "var(--color-ink-muted)",
                          border: `1px solid ${evidenceType === type ? "rgba(239,68,68,0.25)" : "var(--color-surface-border)"}`,
                        }}
                      >
                        <i className={EVIDENCE_CONFIG[type].icon} />
                        {EVIDENCE_CONFIG[type].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Challenge text */}
                <textarea
                  value={challengeText}
                  onChange={(e) => setChallengeText(e.target.value)}
                  placeholder={EVIDENCE_CONFIG[evidenceType].placeholder}
                  className="w-full rounded-xl border p-3 text-sm resize-none"
                  style={{
                    background: "var(--color-surface-alt)",
                    borderColor: "var(--color-surface-border)",
                    color: "var(--color-ink)",
                    minHeight: "100px",
                  }}
                  maxLength={500}
                />

                {/* Source citation */}
                <input
                  type="text"
                  value={evidenceSource}
                  onChange={(e) => setEvidenceSource(e.target.value)}
                  placeholder="Citation or source URL (optional)"
                  className="w-full rounded-xl border p-3 text-sm"
                  style={{
                    background: "var(--color-surface-alt)",
                    borderColor: "var(--color-surface-border)",
                    color: "var(--color-ink)",
                  }}
                />

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => { setChallengeOpen(false); setChallengeText(""); setEvidenceSource(""); }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ border: "1px solid var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmitChallenge}
                    disabled={!challengeText.trim() || submitting}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-50 flex items-center gap-2"
                    style={{ background: "var(--color-danger)" }}
                  >
                    {submitting && <i className="ri-loader-4-line animate-spin" />}
                    <i className="ri-flag-line" />
                    Submit Challenge
                  </button>
                </div>

                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-information-line mr-1" />
                  Challenges are reviewed by verified experts. False positives may reduce your community reputation.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Expert Hover Card ────────────────────────────────────────────────────────
function ExpertHoverCard({ profile }: { profile: ExpertProfile }) {
  const badgeConfig = {
    verified_electrician: { color: "var(--color-success)", icon: "ri-shield-check-line", label: "Verified Electrician" },
    installer_certified: { color: "var(--color-learn)", icon: "ri-tools-line", label: "Installer Certified" },
    engineer: { color: "var(--color-info)", icon: "ri-cpu-line", label: "Engineer" },
    community_expert: { color: "var(--color-warning)", icon: "ri-user-star-line", label: "Community Expert" },
  };
  const badge = badgeConfig[profile.badge];

  return (
    <div
      className="absolute z-[400] left-0 top-full mt-1 w-64 rounded-xl border p-3 shadow-lg"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${badge.color}12` }}>
          <i className={`${badge.icon} text-sm`} style={{ color: badge.color }} />
        </div>
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{profile.name}</p>
          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>@{profile.handle}</p>
        </div>
      </div>
      <span
        className="text-[9px] font-bold px-2 py-0.5 rounded-full"
        style={{ background: `${badge.color}10`, color: badge.color }}
      >
        {badge.label}
      </span>
      <p className="text-[10px] mt-2" style={{ color: "var(--color-ink-muted)" }}>
        <i className="ri-map-pin-line mr-1" />{profile.jurisdiction}
      </p>
      <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-lightbulb-line mr-1" />Specialization: {profile.specialization.join(", ")}
      </p>
      <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-shield-check-line mr-1" />{profile.totalVerifications} verifications · Verified since {profile.verifiedSince}
      </p>
    </div>
  );
}

// ── Version Diff Card ────────────────────────────────────────────────────────
function VersionDiffCard({ version, isLatest }: { version: RuleVersion; isLatest: boolean }) {
  const changeTypeConfig = {
    added: { color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)", label: "Added" },
    removed: { color: "var(--color-danger)", bg: "rgba(239,68,68,0.08)", label: "Removed" },
    modified: { color: "var(--color-warning)", bg: "rgba(249,115,22,0.08)", label: "Modified" },
    clarified: { color: "var(--color-info)", bg: "color-mix(in srgb, var(--color-info) 8%, transparent)", label: "Clarified" },
    expanded: { color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 8%, transparent)", label: "Expanded" },
  };
  const ct = changeTypeConfig[version.changeType];

  return (
    <div className="rounded-xl border p-3" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{version.version}</span>
        {isLatest && (
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
            Latest
          </span>
        )}
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: ct.bg, color: ct.color }}>
          {ct.label}
        </span>
        <span className="text-[9px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-time-line mr-1" />{version.date}
        </span>
      </div>
      <p className="text-[10px] mb-1" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-user-line mr-1" />{version.changedBy}
      </p>
      <div className="space-y-1">
        {version.changes.map((change, i) => (
          <div key={i} className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: ct.color }} />
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{change}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
