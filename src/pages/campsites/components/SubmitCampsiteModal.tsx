import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import GeoLocator from "@/components/setup/GeoLocator";

interface SubmitCampsiteModalProps {
  onClose: () => void;
  onSubmitted: () => void;
}

const FACILITY_OPTIONS = [
  { key: "toilets", label: "Toilets", icon: "ri-community-line" },
  { key: "showers", label: "Showers", icon: "ri-drop-line" },
  { key: "drinking_water", label: "Drinking Water", icon: "ri-drop-line" },
  { key: "bbq", label: "BBQ", icon: "ri-fire-line" },
  { key: "power", label: "Power", icon: "ri-plug-2-line" },
  { key: "dump_point", label: "Dump Point", icon: "ri-recycle-line" },
  { key: "pets_ok", label: "Pets OK", icon: "ri-bear-smile-line" },
  { key: "fire_pit", label: "Fire Pit", icon: "ri-fire-line" },
];

const TYPE_OPTIONS = [
  { value: "free", label: "Free Camp" },
  { value: "caravan_park", label: "Caravan Park" },
  { value: "national_park", label: "National Park" },
  { value: "station", label: "Station Stay" },
  { value: "rest_area", label: "Rest Area" },
];

export default function SubmitCampsiteModal({ onClose, onSubmitted }: SubmitCampsiteModalProps) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [locationResult, setLocationResult] = useState<{ name: string; lat: number; lon: number } | null>(null);
  const [type, setType] = useState("free");
  const [country, setCountry] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [address, setAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [isFree, setIsFree] = useState(true);
  const [fees, setFees] = useState("");
  const [facilities, setFacilities] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const toggleFacility = (key: string) => {
    setFacilities((prev) => prev.includes(key) ? prev.filter((f) => f !== key) : [...prev, key]);
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length + photoFiles.length > 5) {
      setError("Max 5 photos");
      return;
    }
    setPhotoFiles((prev) => [...prev, ...files]);
    const urls = files.map((f) => URL.createObjectURL(f));
    setPhotoPreviewUrls((prev) => [...prev, ...urls]);
    setError(null);
  };

  const removePhoto = (index: number) => {
    setPhotoFiles((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!user) { setError("Please sign in first"); return; }
    if (!name.trim()) { setError("Campsite name is required"); return; }
    if (!locationResult) { setError("Location is required"); return; }

    setSubmitting(true);
    setError(null);

    try {
      // Upload photos to Supabase Storage
      const photoUrls: string[] = [];
      for (const file of photoFiles) {
        const fileName = `campsite-submissions/${user.id}/${Date.now()}-${file.name}`;
        const { error: uploadError } = await supabase.storage.from("campsite-photos").upload(fileName, file, { upsert: false });
        if (!uploadError) {
          const { data: urlData } = supabase.storage.from("campsite-photos").getPublicUrl(fileName);
          if (urlData) photoUrls.push(urlData.publicUrl);
        }
      }

      const { error: insertError } = await supabase.from("campsite_submissions").insert({
        user_id: user.id,
        name: name.trim(),
        lat: locationResult.lat,
        lng: locationResult.lon,
        type,
        country: country.trim() || null,
        state_region: stateRegion.trim() || null,
        address: address.trim() || null,
        website: website.trim() || null,
        is_free: isFree,
        facilities: JSON.stringify(facilities),
        description: description.trim() || null,
        photo_urls: JSON.stringify(photoUrls),
        status: "pending",
      });

      if (insertError) throw insertError;
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl" style={{ background: "#fff" }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 pt-5 pb-3" style={{ background: "#fff" }}>
          <div>
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>Submit a Campsite</p>
            <p className="text-[11px]" style={{ color: "#9a9a8a" }}>Step {step} of 3 · Share a spot with the community</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}>
            <i className="ri-close-line text-sm" style={{ color: "#7a8a7c" }} />
          </button>
        </div>

        {/* Step indicators */}
        <div className="flex items-center gap-2 px-5 pb-4">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex-1 h-1 rounded-full" style={{ background: s <= step ? "var(--color-build, #f97316)" : "#f0ece4" }} />
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="mx-5 mb-3 p-3 rounded-xl flex items-center gap-2" style={{ background: "rgba(244,63,94,0.08)", border: "1px solid rgba(244,63,94,0.2)" }}>
            <i className="ri-error-warning-line text-sm" style={{ color: "#f43f5e" }} />
            <p className="text-xs font-semibold" style={{ color: "#f43f5e" }}>{error}</p>
          </div>
        )}

        {!user && (
          <div className="mx-5 mb-3 rounded-xl border p-4 flex items-start gap-3"
            style={{ background: "color-mix(in srgb, var(--color-learn) 6%, #faf8f4)", borderColor: "color-mix(in srgb, var(--color-learn) 18%, #e8e3da)" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, #f0ece4)" }}>
              <i className="ri-map-pin-add-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold mb-0.5" style={{ color: "#1c2b1e" }}>Sign up to share campsites</p>
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: "#7a8a7c" }}>
                Submit free campsites and help the community discover great spots. Free accounts get full wiring diagrams and compatibility checks too.
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <a href="/auth" className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white transition-all hover:opacity-90 whitespace-nowrap"
                  style={{ background: "var(--color-learn)" }}>
                  Create free account
                </a>
                <button onClick={onClose} className="px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  style={{ color: "#7a8a7c", background: "#f0ece4", border: "1px solid #e8e3da" }}>
                  Maybe later
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 1: Basic Info */}
        {step === 1 && (
          <div className="px-5 pb-5 flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Campsite Name *</p>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lake Eildon Free Camp"
                className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
                style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
              />
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Location *</p>
              <GeoLocator onLocation={(r) => setLocationResult(r.name ? { name: r.name, lat: r.lat, lon: r.lon } : null)} color="var(--color-warning)" />
              {locationResult && (
                <p className="text-[11px] mt-1.5" style={{ color: "var(--color-success)" }}>
                  <i className="ri-check-line mr-1" />{locationResult.name} ({locationResult.lat.toFixed(3)}, {locationResult.lon.toFixed(3)})
                </p>
              )}
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Type</p>
              <div className="flex flex-wrap gap-2">
                {TYPE_OPTIONS.map((t) => (
                  <button
                    key={t.value}
                    onClick={() => setType(t.value)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
                    style={type === t.value
                      ? { background: "rgba(249,115,22,0.10)", borderColor: "rgba(249,115,22,0.30)", color: "var(--color-warning)" }
                      : { background: "#faf8f4", borderColor: "#e8e3da", color: "#7a8a7c" }
                    }
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Country</p>
                <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="AU" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }} />
              </div>
              <div>
                <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>State/Region</p>
                <input type="text" value={stateRegion} onChange={(e) => setStateRegion(e.target.value)} placeholder="Victoria" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }} />
              </div>
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Address</p>
              <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street address or directions" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }} />
            </div>

            <button
              onClick={() => setStep(2)}
              disabled={!name.trim() || !locationResult}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white cursor-pointer disabled:opacity-40"
              style={{ background: "var(--color-build, #f97316)" }}
            >
              Next: Details <i className="ri-arrow-right-line" />
            </button>
          </div>
        )}

        {/* Step 2: Details */}
        {step === 2 && (
          <div className="px-5 pb-5 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsFree(true)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                style={isFree ? { background: "rgba(34,197,94,0.10)", borderColor: "rgba(34,197,94,0.30)", color: "var(--color-success)" } : { background: "#faf8f4", borderColor: "#e8e3da", color: "#7a8a7c" }}
              >
                <i className="ri-price-tag-3-line" />Free
              </button>
              <button
                onClick={() => setIsFree(false)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                style={!isFree ? { background: "rgba(249,115,22,0.10)", borderColor: "rgba(249,115,22,0.30)", color: "var(--color-warning)" } : { background: "#faf8f4", borderColor: "#e8e3da", color: "#7a8a7c" }}
              >
                <i className="ri-money-dollar-circle-line" />Paid
              </button>
            </div>

            {!isFree && (
              <div>
                <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Fee per night ($)</p>
                <input type="number" value={fees} onChange={(e) => setFees(e.target.value)} placeholder="25" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }} />
              </div>
            )}

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Website (optional)</p>
              <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none" style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }} />
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Facilities</p>
              <div className="flex flex-wrap gap-2">
                {FACILITY_OPTIONS.map((f) => (
                  <button
                    key={f.key}
                    onClick={() => toggleFacility(f.key)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
                    style={facilities.includes(f.key)
                      ? { background: "rgba(34,197,94,0.10)", borderColor: "rgba(34,197,94,0.30)", color: "var(--color-success)" }
                      : { background: "#faf8f4", borderColor: "#e8e3da", color: "#7a8a7c" }
                    }
                  >
                    <i className={`${f.icon}`} />{f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Description</p>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Road condition, access notes, best spots, solar tips..."
                rows={3}
                maxLength={500}
                className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none resize-none"
                style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
              />
              <p className="text-[10px] mt-1 text-right" style={{ color: "#a0b0a4" }}>{description.length}/500</p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setStep(1)}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold border cursor-pointer whitespace-nowrap"
                style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#7a8a7c" }}
              >
                <i className="ri-arrow-left-line" />Back
              </button>
              <button
                onClick={() => setStep(3)}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-build, #f97316)" }}
              >
                Next: Photos <i className="ri-arrow-right-line" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Photos + Submit */}
        {step === 3 && (
          <div className="px-5 pb-5 flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold mb-2" style={{ color: "#a0b0a4" }}>Photos (optional, max 5)</p>
              <div className="flex flex-wrap gap-2">
                {photoPreviewUrls.map((url, i) => (
                  <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden flex-shrink-0" style={{ border: "1px solid #e8e3da" }}>
                    <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
                    <button
                      onClick={() => removePhoto(i)}
                      className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer"
                      style={{ background: "color-mix(in srgb, #0000.5)" }}
                    >
                      <i className="ri-close-line text-white text-[10px]" />
                    </button>
                  </div>
                ))}
                {photoFiles.length < 5 && (
                  <label className="w-20 h-20 flex flex-col items-center justify-center rounded-xl border-2 border-dashed cursor-pointer transition-all" style={{ borderColor: "#e8e3da" }}>
                    <i className="ri-camera-line text-lg" style={{ color: "#a0b0a4" }} />
                    <span className="text-[9px] mt-1" style={{ color: "#a0b0a4" }}>Add</span>
                    <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoSelect} />
                  </label>
                )}
              </div>
            </div>

            {/* Review */}
            <div className="rounded-xl p-3 flex flex-col gap-1.5" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
              <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Review</p>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{name || "—"}</p>
              <p className="text-[11px]" style={{ color: "#7a8a7c" }}>{locationResult?.name || "—"} · {TYPE_OPTIONS.find((t) => t.value === type)?.label} · {isFree ? "Free" : fees ? `$${fees}/night` : "Paid"}</p>
              {facilities.length > 0 && (
                <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{facilities.length} facility{facilities.length !== 1 ? "ies" : "y"} selected</p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setStep(2)}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold border cursor-pointer whitespace-nowrap"
                style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#7a8a7c" }}
              >
                <i className="ri-arrow-left-line" />Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting || !name.trim() || !locationResult}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white cursor-pointer disabled:opacity-40"
                style={{ background: "var(--color-success)" }}
              >
                <i className={`${submitting ? "ri-loader-4-line animate-spin" : "ri-check-line"}`} />
                {submitting ? "Submitting..." : "Submit for Review"}
              </button>
            </div>

            <p className="text-[10px] text-center" style={{ color: "#a0b0a4" }}>
              Submissions are reviewed before appearing in the directory. You will be credited as the discoverer.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}