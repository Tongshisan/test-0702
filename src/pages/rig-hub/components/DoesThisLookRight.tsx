/**
 * DoesThisLookRight — Watt-powered visual/text check for installed components
 * User describes or photos their install, Watt checks it against best practices
 */

import { useState, useRef } from "react";
import { useWatt } from "@/contexts/WattContext";
import { usePhotoUpload } from "@/hooks/usePhotoUpload";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  categoryId: string;
  categoryLabel: string;
  systemId: string;
  onClose: () => void;
}

const CATEGORY_PROMPTS: Record<string, string[]> = {
  power_storage: [
    "Battery terminals are tight and no corrosion",
    "BMS is wired correctly with all cell sense wires",
    "Fuse is within 300mm of positive terminal",
    "Batteries are secured and can't move",
  ],
  power_generation: [
    "Panels are mounted flat with no flex",
    "All roof penetrations are sealed with Sikaflex",
    "Cable entry gland is properly sealed",
    "MC4 connectors are fully clicked in",
  ],
  solar_charging: [
    "MPPT is mounted vertically with airflow clearance",
    "Battery was connected before solar",
    "Battery type and voltage are configured correctly",
    "Fuse is installed on battery cable",
  ],
  dc_charging: [
    "Ignition sense wire is connected to switched 12V",
    "Both input and output cables are fused",
    "Isolated DC-DC used on modern vehicle",
    "Cable size matches current rating",
  ],
  power_conversion: [
    "ANL fuse is within 300mm of battery",
    "Cable size is correct for inverter wattage",
    "Inverter has adequate ventilation",
    "AC output is properly protected",
  ],
  power_distribution: [
    "Every circuit has its own fuse",
    "All wires are labelled at both ends",
    "Negative busbar is used (not chassis ground)",
    "No bare wire ends exposed",
  ],
  monitoring: [
    "Shunt is in the negative cable only",
    "All negatives connect to load side of shunt",
    "Battery capacity is configured correctly",
    "Monitor has been synchronised to 100%",
  ],
};

export default function DoesThisLookRight({ categoryId, categoryLabel, systemId, onClose }: Props) {
  const { openWatt } = useWatt();
  const { user } = useAuth();
  const { upload } = usePhotoUpload("build_photos");
  const [description, setDescription] = useState("");
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const prompts = CATEGORY_PROMPTS[categoryId] ?? [];

  const toggleCheck = (item: string) => {
    setCheckedItems((prev) => {
      const next = new Set(prev);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `build-checks/${user.id}/${systemId}/${Date.now()}.${ext}`;
      const { publicUrl } = await upload(path, file);
      setPhotoUrl(publicUrl);
    } catch {
      // ignore
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = () => {
    setSubmitting(true);
    const checkedList = Array.from(checkedItems);
    const uncheckedList = prompts.filter((p) => !checkedItems.has(p));

    let question = `I've just installed my ${categoryLabel} and want to know if it looks right.\n\n`;

    if (checkedList.length > 0) {
      question += `I've confirmed these are correct:\n${checkedList.map((c) => `✓ ${c}`).join("\n")}\n\n`;
    }
    if (uncheckedList.length > 0) {
      question += `I'm not sure about these:\n${uncheckedList.map((c) => `? ${c}`).join("\n")}\n\n`;
    }
    if (description.trim()) {
      question += `Additional details: ${description.trim()}\n\n`;
    }
    if (photoUrl) {
      question += `I've attached a photo of my installation.`;
    }
    question += `\nPlease review this and tell me if anything looks wrong or needs attention. Be specific about any safety concerns.`;

    openWatt({ question, page: "rig-hub-does-this-look-right", photoUrl: photoUrl ?? undefined });
    onClose();
  };

  const allChecked = prompts.length > 0 && checkedItems.size === prompts.length;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-5 border-b flex-shrink-0" style={{ borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
            <i className="ri-eye-line text-lg" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Does This Look Right?</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Watt will check your {categoryLabel} install</p>
          </div>
        </div>
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {/* Checklist */}
        {prompts.length > 0 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>
              Quick Checklist — tick what you&apos;ve verified
            </p>
            <div className="space-y-2">
              {prompts.map((item) => {
                const checked = checkedItems.has(item);
                return (
                  <button
                    key={item}
                    onClick={() => toggleCheck(item)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all"
                    style={{
                      background: checked ? "color-mix(in srgb, var(--color-success) 6%, transparent)" : "#faf8f4",
                      borderColor: checked ? "color-mix(in srgb, var(--color-success) 25%, transparent)" : "#e8e3da",
                    }}
                  >
                    <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: checked ? "var(--color-success)" : "#f0ece4", border: checked ? "none" : "1px solid #d0c9bc" }}>
                      {checked && <i className="ri-check-line text-[10px] text-white" />}
                    </div>
                    <p className="text-xs" style={{ color: checked ? "var(--color-success)" : "#4a5c4e" }}>{item}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Photo upload */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>
            Add a Photo (optional but recommended)
          </p>
          {photoUrl ? (
            <div className="relative rounded-xl overflow-hidden" style={{ height: 160 }}>
              <img src={photoUrl} alt="Install photo" className="w-full h-full object-cover" loading="lazy" />
              <button
                onClick={() => setPhotoUrl(null)}
                className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
                style={{ background: "color-mix(in srgb, #0000.5)", color: "#fff" }}
              >
                <i className="ri-close-line text-xs" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="w-full flex flex-col items-center justify-center gap-2 p-6 rounded-xl border border-dashed cursor-pointer transition-all"
              style={{ borderColor: "#d0c9bc", background: "#faf8f4" }}
            >
              {uploading ? (
                <i className="ri-loader-4-line text-xl animate-spin" style={{ color: "#a0a89e" }} />
              ) : (
                <>
                  <i className="ri-camera-line text-xl" style={{ color: "#a0a89e" }} />
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>Tap to add a photo of your install</p>
                  <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Watt can spot issues from photos</p>
                </>
              )}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
        </div>

        {/* Description */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>
            Describe anything you&apos;re unsure about
          </p>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={`e.g. "The fuse is 50cm from the battery, is that OK?" or "I'm not sure if I need an isolated DC-DC charger for my 2022 Transit"`}
            rows={3}
            maxLength={500}
            className="w-full px-3 py-2.5 rounded-xl border text-xs resize-none"
            style={{ borderColor: "#e0dbd0", background: "#faf8f4", color: "#1c1c1c" }}
          />
          <p className="text-[10px] text-right mt-1" style={{ color: "#a0b0a4" }}>{description.length}/500</p>
        </div>

        {/* Status summary */}
        {prompts.length > 0 && (
          <div className="rounded-xl p-3 border" style={{ background: allChecked ? "color-mix(in srgb, var(--color-success) 6%, transparent)" : "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: allChecked ? "color-mix(in srgb, var(--color-success) 20%, transparent)" : "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
            <div className="flex items-center gap-2">
              <i className={`${allChecked ? "ri-checkbox-circle-line" : "ri-error-warning-line"} text-sm`} style={{ color: allChecked ? "var(--color-success)" : "var(--color-warning)" }} />
              <p className="text-xs font-semibold" style={{ color: allChecked ? "var(--color-success)" : "var(--color-warning)" }}>
                {allChecked
                  ? "All items checked — Watt will do a final review"
                  : `${prompts.length - checkedItems.size} item${prompts.length - checkedItems.size !== 1 ? "s" : ""} not yet verified — Watt will focus on these`}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-5 border-t flex-shrink-0" style={{ borderColor: "#e0dbd0" }}>
        <button
          onClick={handleSubmit}
          disabled={submitting || (prompts.length === 0 && !description.trim() && !photoUrl)}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 transition-all"
          style={{ background: "var(--color-build)" }}
        >
          <i className="ri-robot-line" />
          Ask Watt to Review My Install
        </button>
        <p className="text-[10px] text-center mt-2" style={{ color: "#a0b0a4" }}>
          Watt will check against best practices and flag any safety concerns
        </p>
      </div>
    </div>
  );
}