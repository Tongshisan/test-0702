/**
 * SubsequentRigWizard — Compact wizard for adding a 2nd+ rig
 *
 * Inherits from active rig where possible:
 * - Knowledge level: hidden (already known)
 * - Location: "Same area?" Yes/No
 * - Power intent: "Same for this one?" Yes/No
 * - Voltage: ALWAYS ask (no assumption)
 * - Brands: pre-filled, "Same brands?" Yes/No/Different
 */

import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  type WizardAnswers,
  EMPTY_ANSWERS,
  RIG_TYPE_OPTIONS,
  NICKNAME_SUGGESTIONS,
  VOLTAGE_OPTIONS,
  VOLTAGE_SUGGESTIONS,
  POWER_INTENT_OPTIONS,
  calculateHealthScore,
  getHealthScoreColor,
  isLazyRigName,
  generateWattNameSuggestions,
} from "@/lib/wizardData";
import {
  type SystemType,
  type VoltageNum,
  type BuildStatus,
  SYSTEM_TYPE_META,
  generateId,
  EMPTY_COMPONENTS,
} from "@/lib/systemData";
import { supabase } from "@/lib/supabase";

interface Props {
  onClose: () => void;
  onComplete: (systemId: string) => void;
  inheritedValues: Partial<WizardAnswers>;
}

export default function SubsequentRigWizard({ onClose, onComplete, inheritedValues }: Props) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<WizardAnswers>({
    ...EMPTY_ANSWERS,
    knowledgeLevel: (profile?.knowledge_level as WizardAnswers["knowledgeLevel"]) ?? "beginner",
    ...inheritedValues,
  });
  const [saving, setSaving] = useState(false);

  const updateAnswer = useCallback(<K extends keyof WizardAnswers>(key: K, value: WizardAnswers[K]) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  }, []);

  const steps = [
    { id: "type", title: "Rig Type", required: true },
    { id: "name", title: "Rig Name", required: true },
    { id: "inherit", title: "Quick Setup", required: true },
    { id: "voltage", title: "Voltage", required: true },
    { id: "confirm", title: "Confirm", required: true },
  ];

  const handleSave = useCallback(async () => {
    if (!user) return;
    setSaving(true);
    try {
      const systemId = generateId("sys");
      const now = new Date().toISOString();
      const meta = answers.systemType ? SYSTEM_TYPE_META[answers.systemType] : SYSTEM_TYPE_META.van;
      const voltageNum = answers.voltage === "unknown" ? 12 : (answers.voltage as VoltageNum);

      const { error } = await supabase.from("saved_systems").insert({
        id: systemId,
        user_id: user.id,
        name: answers.rigName.trim() || `My ${meta.label.split(" / ")[0]}`,
        system_type: answers.systemType ?? "van",
        system_label: meta.label,
        system_color: meta.color,
        voltage: `${voltageNum}V`,
        voltage_num: voltageNum,
        power_mode: answers.powerIntent === "dc-only" ? "dc-only" : "ac-dc",
        build_status: "planning",
        primary_use: "weekend",
        location_hint: answers.location.locationName,
        location_country: answers.location.country,
        location_lat: answers.location.lat,
        location_lon: answers.location.lon,
        existing_components: EMPTY_COMPONENTS,
        created_at: now,
        updated_at: now,
      });

      if (error) throw error;

      // Update profile rig count
      await supabase.from("profiles").update({
        rig_count: (profile?.rig_count ?? 0) + 1,
        updated_at: now,
      }).eq("id", user.id);

      showToast("Rig created — let\'s add your loads and components!", "success");
      // Navigate into the full wizard to add loads + components instead of leaving an empty shell
      onComplete(systemId);
      // After a short delay navigate the user into the wizard at the loads step
      setTimeout(() => {
        navigate(`/new-rig?editSystemId=${systemId}&entryStep=pluggedIn`);
      }, 300);
    } catch {
      showToast("Failed to add rig", "error");
    } finally {
      setSaving(false);
    }
  }, [user, answers, profile, showToast, onComplete]);

  const progress = ((step + 1) / steps.length) * 100;

  return (
    <div className="fixed inset-0 z-[300] flex flex-col" style={{ background: "#f8f6f1" }}>
      {/* Header */}
      <div className="flex-shrink-0 border-b px-4 py-3" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
        <div className="max-w-lg mx-auto flex items-center gap-3">
          {step > 0 && (
            <button onClick={() => setStep((s) => s - 1)} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
              <i className="ri-arrow-left-line" />
            </button>
          )}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>
                Step {step + 1} of {steps.length}
              </span>
              <span className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>{Math.round(progress)}%</span>
            </div>
            <div className="h-1 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 6%, transparent)" }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: "var(--color-learn)" }} />
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
            <i className="ri-close-line" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto px-4 py-6">
          {/* Step 0: Type */}
          {step === 0 && (
            <>
              <div className="text-center mb-6">
                <h2 className="text-xl font-black" style={{ color: "var(--color-ink)" }}>What type of rig?</h2>
                <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>Adding a new rig to your profile</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {RIG_TYPE_OPTIONS.map((opt) => {
                  const meta = SYSTEM_TYPE_META[opt.id];
                  const isSelected = answers.systemType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => updateAnswer("systemType", opt.id)}
                      className="flex flex-col items-center gap-2 p-4 rounded-xl border cursor-pointer transition-all text-center"
                      style={isSelected
                        ? { background: `${meta.color}08`, borderColor: `${meta.color}40`, color: meta.color }
                        : { background: "#faf8f4", borderColor: "#e8e3da", color: "#6b7c6e" }
                      }
                    >
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: isSelected ? `${meta.color}15` : "color-mix(in srgb, #000 4%, transparent)" }}>
                        <i className={`${opt.icon} text-lg`} style={{ color: isSelected ? meta.color : "#a0b0a4" }} />
                      </div>
                      <p className="text-sm font-bold">{opt.label}</p>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Step 1: Name */}
          {step === 1 && (
            <>
              <div className="text-center mb-6">
                <h2 className="text-xl font-black" style={{ color: "var(--color-ink)" }}>What are you calling it?</h2>
                <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>Give it a name you&apos;ll actually recognise</p>
              </div>

              <input
                type="text"
                value={answers.rigName}
                onChange={(e) => updateAnswer("rigName", e.target.value)}
                placeholder="e.g. The Cabin, Work Ute, Big Red..."
                maxLength={30}
                className="w-full px-4 py-3.5 rounded-xl border text-base font-semibold mb-3"
                style={{
                  borderColor: answers.rigName.trim() && isLazyRigName(answers.rigName) ? "#f97316" : "#e0dbd0",
                  background: "#faf8f4",
                  color: "#1c2b1e",
                }}
                autoFocus
              />

              {/* Lazy name warning */}
              {answers.rigName.trim() && isLazyRigName(answers.rigName) && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl mb-4" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.2)" }}>
                  <i className="ri-robot-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#f97316" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold mb-0.5" style={{ color: "#1c2b1e" }}>Watt thinks you can do better</p>
                    <p className="text-[11px] leading-relaxed" style={{ color: "#6b7c6e" }}>
                      This name will show up everywhere on your rig hub. Something personal makes it feel like yours.
                    </p>
                  </div>
                </div>
              )}

              {/* Watt suggestions */}
              {answers.systemType && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>Watt suggests</p>
                  <div className="flex flex-wrap gap-2">
                    {generateWattNameSuggestions(
                      answers.systemType,
                      null,
                      null,
                      answers.powerIntent,
                      answers.location?.locationName ?? null,
                    ).map((s) => (
                      <button
                        key={s.name}
                        onClick={() => updateAnswer("rigName", s.name)}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-all"
                        style={{
                          background: answers.rigName === s.name ? "color-mix(in srgb, var(--color-learn) 8%, white)" : "#faf8f4",
                          borderColor: answers.rigName === s.name ? "color-mix(in srgb, var(--color-learn) 30%, transparent)" : "#e8e3da",
                          color: answers.rigName === s.name ? "var(--color-learn)" : "#6b7c6e",
                        }}
                      >
                        <i className="ri-robot-line text-[9px]" style={{ color: answers.rigName === s.name ? "var(--color-learn)" : "#a0a89e" }} />
                        {s.name}
                        <span className="text-[9px] opacity-60">{s.vibe}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Step 2: Inheritance */}
          {step === 2 && (
            <>
              <div className="text-center mb-6">
                <h2 className="text-xl font-black" style={{ color: "var(--color-ink)" }}>Quick setup</h2>
                <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>Copy settings from your other rig?</p>
              </div>
              <div className="flex flex-col gap-3">
                {/* Location */}
                {inheritedValues.location?.locationName && (
                  <div className="rounded-xl p-4 border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                    <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink)" }}>
                      <i className="ri-map-pin-line text-xs mr-1" style={{ color: "var(--color-learn)" }} />
                      Location: {inheritedValues.location.locationName}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateAnswer("location", inheritedValues.location!)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer"
                        style={{ background: "var(--color-learn)" }}
                      >
                        Same location
                      </button>
                      <button
                        onClick={() => updateAnswer("location", { country: null, subRegion: null, locationName: null, lat: null, lon: null })}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{ color: "#a0b0a4" }}
                      >
                        Different
                      </button>
                    </div>
                  </div>
                )}

                {/* Power intent */}
                {inheritedValues.powerIntent && (
                  <div className="rounded-xl p-4 border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                    <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink)" }}>
                      <i className="ri-flashlight-line text-xs mr-1" style={{ color: "#e8a020" }} />
                      Power: {POWER_INTENT_OPTIONS.find((p) => p.id === inheritedValues.powerIntent)?.label}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateAnswer("powerIntent", inheritedValues.powerIntent!)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer"
                        style={{ background: "var(--color-learn)" }}
                      >
                        Same power intent
                      </button>
                      <button
                        onClick={() => updateAnswer("powerIntent", null)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{ color: "#a0b0a4" }}
                      >
                        Different
                      </button>
                    </div>
                  </div>
                )}

                {/* Brands */}
                {inheritedValues.brandInterests && inheritedValues.brandInterests.length > 0 && (
                  <div className="rounded-xl p-4 border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
                    <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink)" }}>
                      <i className="ri-price-tag-3-line text-xs mr-1" style={{ color: "#a78bfa" }} />
                      Brands: {inheritedValues.brandInterests.join(", ")}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateAnswer("brandInterests", inheritedValues.brandInterests!)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer"
                        style={{ background: "var(--color-learn)" }}
                      >
                        Same brands
                      </button>
                      <button
                        onClick={() => updateAnswer("brandInterests", [])}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{ color: "#a0b0a4" }}
                      >
                        Different
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Step 3: Voltage (ALWAYS ask) */}
          {step === 3 && (
            <>
              <div className="text-center mb-6">
                <h2 className="text-xl font-black" style={{ color: "var(--color-ink)" }}>What voltage?</h2>
                <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>We always ask this — never assume</p>
              </div>
              {answers.systemType && (
                <div className="rounded-xl p-3 mb-4" style={{ background: "#faf8f4", border: "1px solid #e8e3da" }}>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-lightbulb-line text-xs mr-1" style={{ color: "#e8a020" }} />
                    Typical for {SYSTEM_TYPE_META[answers.systemType].label.split(" / ")[0]}: {VOLTAGE_SUGGESTIONS[answers.systemType]}V
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-3">
                {VOLTAGE_OPTIONS.map((opt) => {
                  const isSelected = answers.voltage === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => updateAnswer("voltage", opt.value)}
                      className="flex items-center gap-3 p-4 rounded-xl border text-left cursor-pointer transition-all w-full"
                      style={isSelected
                        ? { background: "color-mix(in srgb, var(--color-learn) 4%)", borderColor: "color-mix(in srgb, var(--color-learn) 25%)", color: "var(--color-learn)" }
                        : { background: "#faf8f4", borderColor: "#e8e3da", color: "#6b7c6e" }
                      }
                    >
                      <div className="w-12 h-12 flex items-center justify-center rounded-xl font-bold text-lg" style={{ background: isSelected ? "color-mix(in srgb, var(--color-learn) 10%)" : "color-mix(in srgb, #000 4%, transparent)", color: isSelected ? "var(--color-learn)" : "#a0b0a4" }}>
                        {opt.value}V
                      </div>
                      <div>
                        <p className="text-sm font-bold" style={{ color: isSelected ? "#1c2b1e" : "#6b7c6e" }}>{opt.label}</p>
                        <p className="text-xs" style={{ color: isSelected ? "var(--color-learn)" : "#a0b0a4" }}>{opt.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Step 4: Confirm */}
          {step === 4 && (
            <>
              <div className="text-center mb-6">
                <h2 className="text-xl font-black" style={{ color: "var(--color-ink)" }}>Ready to go</h2>
                <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>Here&apos;s what we&apos;re setting up</p>
              </div>
              <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
                <div className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    {answers.systemType && (
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${SYSTEM_TYPE_META[answers.systemType].color}15` }}>
                        <i className={`${SYSTEM_TYPE_META[answers.systemType].icon} text-lg`} style={{ color: SYSTEM_TYPE_META[answers.systemType].color }} />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{answers.rigName || "My Rig"}</p>
                      <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                        {answers.systemType ? SYSTEM_TYPE_META[answers.systemType].label : ""} · {answers.voltage && answers.voltage !== "unknown" ? `${answers.voltage}V` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {answers.location.locationName && (
                      <div className="flex items-center gap-2 text-xs" style={{ color: "var(--color-ink-muted)" }}>
                        <i className="ri-map-pin-line text-xs" style={{ color: "var(--color-learn)" }} />
                        {answers.location.locationName}
                      </div>
                    )}
                    {answers.powerIntent && (
                      <div className="flex items-center gap-2 text-xs" style={{ color: "var(--color-ink-muted)" }}>
                        <i className="ri-flashlight-line text-xs" style={{ color: "#e8a020" }} />
                        {POWER_INTENT_OPTIONS.find((p) => p.id === answers.powerIntent)?.label}
                      </div>
                    )}
                    {answers.brandInterests.length > 0 && (
                      <div className="flex items-center gap-2 text-xs" style={{ color: "var(--color-ink-muted)" }}>
                        <i className="ri-price-tag-3-line text-xs" style={{ color: "#a78bfa" }} />
                        {answers.brandInterests.join(", ")}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 rounded-lg p-2" style={{ background: "color-mix(in srgb, var(--color-learn) 4%)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%)" }}>
                    <p className="text-xs font-bold" style={{ color: "var(--color-learn)" }}>
                      Health score will start at {calculateHealthScore(answers)}%
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex-shrink-0 border-t px-4 py-4" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
        <div className="max-w-lg mx-auto">
          <button
            onClick={() => {
              if (step < steps.length - 1) {
                setStep((s) => s + 1);
              } else {
                handleSave();
              }
            }}
            disabled={saving || (step === 0 && !answers.systemType) || (step === 1 && !answers.rigName.trim()) || (step === 3 && !answers.voltage)}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
            style={{ background: "var(--color-learn)" }}
          >
            {saving ? (
              <><i className="ri-loader-4-line animate-spin text-xs" /> Saving...</>
            ) : step === steps.length - 1 ? (
              <><i className="ri-check-line" /> Create Rig</>
            ) : (
              <><i className="ri-arrow-right-line" /> Continue</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}