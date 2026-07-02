/**
 * AuditExistingRig — Photo-based reverse engineering for pre-built vans
 *
 * 1. User selects "I bought a van with solar already"
 * 2. Uploads photos of battery, panels, charge controller, inverter
 * 3. Claude Vision identifies each component
 * 4. Fuzzy-matches against products database
 * 5. Auto-populates rig with confidence scores
 * 6. User reviews + confirms
 */

import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";

interface Props {
  systemId: string;
  onComplete: () => void;
}

interface AuditResult {
  component: string;
  detected: string;
  confidence: number;
  matchedProduct: { brand: string; model: string; specs: Record<string, unknown> } | null;
}

export default function AuditExistingRig({ systemId, onComplete }: Props) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [step, setStep] = useState<"intro" | "upload" | "processing" | "review">("intro");
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [results, setResults] = useState<AuditResult[]>([]);
  const [uploading, setUploading] = useState(false);

  const handlePhotoUpload = useCallback(async (category: string, file: File) => {
    setUploading(true);
    try {
      // Upload to Supabase Storage
      const fileName = `${systemId}/${category}_${Date.now()}.jpg`;
      const { data, error } = await supabase.storage
        .from("build_photos")
        .upload(fileName, file, { contentType: "image/jpeg" });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from("build_photos")
        .getPublicUrl(data.path);

      setPhotos((prev) => ({ ...prev, [category]: urlData.publicUrl }));
      showToast(`${category} photo uploaded`, "success");
    } catch {
      showToast("Upload failed", "error");
    } finally {
      setUploading(false);
    }
  }, [systemId, showToast]);

  const handleAnalyze = useCallback(async () => {
    setStep("processing");
    try {
      // Call edge function to analyze photos with Claude Vision
      const { data, error } = await supabase.functions.invoke("analyze-product-submission", {
        body: { photos, systemId },
      });

      if (error) throw error;

      // Use real results from Claude Vision, or show empty if none
      const realResults: AuditResult[] = data?.results ?? [];
      
      if (realResults.length === 0) {
        showToast("No components clearly identified — try clearer photos with labels visible", "info");
      }
      
      setResults(realResults);
      setStep("review");
    } catch {
      showToast("Analysis failed — try again with clearer photos", "error");
      setStep("upload");
    }
  }, [photos, systemId, showToast]);

  const handleConfirm = useCallback(async () => {
    // Save detected components to system
    const confirmed = results.filter((r) => r.confidence >= 60 && r.matchedProduct);
    if (confirmed.length === 0) {
      showToast("No high-confidence components to save", "info");
      return;
    }
    
    try {
      // Save each confirmed component to the rig
      for (const result of confirmed) {
        // Map to system_devices
        await supabase.from("system_devices").upsert({
          system_id: systemId,
          type: mapComponentType(result.component),
          brand: result.matchedProduct?.brand ?? result.detected.split(" ")[0] ?? "Unknown",
          model: result.matchedProduct?.model ?? "Unknown",
          specs: result.matchedProduct?.specs ?? {},
          status: "active",
        }, { onConflict: "system_id,type,brand,model" });
      }
      
      showToast(`${confirmed.length} component${confirmed.length !== 1 ? "s" : ""} saved to your rig`, "success");
      onComplete();
    } catch {
      showToast("Failed to save components", "error");
    }
  }, [results, systemId, showToast, onComplete]);

  if (step === "intro") {
    return (
      <div className="rounded-2xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#6366f115" }}>
          <i className="ri-camera-line text-2xl" style={{ color: "#6366f1" }} />
        </div>
        <h3 className="text-lg font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>Audit Your Existing Rig</h3>
        <p className="text-sm mb-5 max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>
          Bought a van with solar already? Take photos of your components and we&apos;ll identify them and add them to your rig.
        </p>
        <button
          onClick={() => setStep("upload")}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: "#6366f1" }}
        >
          <i className="ri-camera-line" />Start Audit
        </button>
      </div>
    );
  }

  if (step === "upload") {
    const categories = [
      { id: "battery", label: "Battery", icon: "ri-battery-2-charge-line", desc: "Photo of battery label/specs" },
      { id: "panels", label: "Solar Panels", icon: "ri-sun-line", desc: "Photo of panel labels" },
      { id: "mppt", label: "Charge Controller", icon: "ri-cpu-line", desc: "Photo of MPPT display/label" },
      { id: "inverter", label: "Inverter", icon: "ri-flashlight-line", desc: "Photo of inverter label" },
    ];

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Upload Component Photos</h3>
          <button onClick={() => setStep("intro")} className="text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Back</button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {categories.map((cat) => (
            <div key={cat.id} className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#6366f110" }}>
                  <i className={`${cat.icon} text-sm`} style={{ color: "#6366f1" }} />
                </div>
                <div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{cat.label}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{cat.desc}</p>
                </div>
              </div>

              {photos[cat.id] ? (
                <div className="relative">
                  <img src={photos[cat.id]} alt={cat.label} className="w-full h-32 object-cover rounded-lg" loading="lazy" />
                  <button
                    onClick={() => setPhotos((prev) => { const next = { ...prev }; delete next[cat.id]; return next; })}
                    className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-full bg-black/50 text-white cursor-pointer"
                  >
                    <i className="ri-close-line text-xs" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center gap-2 p-6 rounded-lg border border-dashed cursor-pointer transition-all" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}>
                  <i className="ri-upload-cloud-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Click to upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handlePhotoUpload(cat.id, file);
                    }}
                  />
                </label>
              )}
            </div>
          ))}
        </div>

        <button
          onClick={handleAnalyze}
          disabled={Object.keys(photos).length === 0 || uploading}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
          style={{ background: "#6366f1" }}
        >
          {uploading ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-magic-line" />}
          {uploading ? "Uploading..." : "Analyze Components"}
        </button>
      </div>
    );
  }

  if (step === "processing") {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <i className="ri-loader-4-line text-3xl animate-spin mb-4" style={{ color: "#6366f1" }} />
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Analyzing your photos...</p>
        <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>Claude Vision is identifying your components</p>
      </div>
    );
  }

  // Review step
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Review Detected Components</h3>
        <button onClick={() => setStep("upload")} className="text-[10px] font-bold cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Re-upload</button>
      </div>

      {results.length === 0 ? (
        <div className="rounded-xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)" }}>
            <i className="ri-question-line text-xl" style={{ color: "var(--color-warning)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No components identified</p>
          <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>Try uploading clearer photos with component labels visible</p>
          <button
            onClick={() => setStep("upload")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "#6366f1" }}
          >
            <i className="ri-camera-line" />Re-upload Photos
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {results.map((result) => (
            <div key={result.component} className="flex items-start gap-3 p-4 rounded-xl border" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: result.confidence >= 70 ? "color-mix(in srgb, var(--color-success) 6%, transparent)" : "color-mix(in srgb, var(--color-warning) 6%, transparent)" }}>
                <i className={`${result.confidence >= 70 ? "ri-check-line" : "ri-question-line"} text-lg`} style={{ color: result.confidence >= 70 ? "var(--color-success)" : "var(--color-warning)" }} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{result.component}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: result.confidence >= 70 ? "color-mix(in srgb, var(--color-success) 8%, transparent)" : "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: result.confidence >= 70 ? "var(--color-success)" : "var(--color-warning)" }}>
                    {result.confidence}% match
                  </span>
                </div>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Detected: {result.detected}</p>
                {result.matchedProduct && (
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                    Matched: {result.matchedProduct.brand} {result.matchedProduct.model}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {results.length > 0 && (
        <div className="flex gap-3">
          <button
            onClick={() => navigate(`/rigs/${systemId}?tab=components`)}
            className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}
          >
            Edit Manually
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "#6366f1" }}
          >
            <i className="ri-check-line mr-1" />Confirm & Save
          </button>
        </div>
      )}
    </div>
  );
}

// Helper to map component name to system device type
function mapComponentType(component: string): string {
  const map: Record<string, string> = {
    "Battery": "battery",
    "Solar Panels": "solar_panel",
    "Charge Controller": "standalone_mppt",
    "Inverter": "standalone_inverter",
  };
  return map[component] ?? "load_device";
}