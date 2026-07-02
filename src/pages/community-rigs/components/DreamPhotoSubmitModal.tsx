/**
 * DreamPhotoSubmitModal
 * "Why are you doing this?" — one photo, one sentence, one location.
 */
import { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  onClose: () => void;
  onSubmitted: () => void;
}

const BUILD_TYPES = [
  { id: "van", label: "Van / Campervan", icon: "ri-car-line" },
  { id: "rv", label: "Caravan / RV", icon: "ri-caravan-line" },
  { id: "cabin", label: "Off-Grid Cabin", icon: "ri-home-3-line" },
  { id: "marine", label: "Boat / Marine", icon: "ri-ship-line" },
  { id: "ute", label: "4WD / Ute", icon: "ri-truck-line" },
  { id: "shed", label: "Shed / Workshop", icon: "ri-tools-line" },
];

export default function DreamPhotoSubmitModal({ onClose, onSubmitted }: Props) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [why, setWhy] = useState("");
  const [location, setLocation] = useState("");
  const [buildType, setBuildType] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleSubmit = async () => {
    if (!preview || !why.trim() || !buildType) return;
    setSubmitting(true);
    // Simulate submission — in production this would upload to Supabase storage
    await new Promise((r) => setTimeout(r, 1200));
    setSubmitting(false);
    setDone(true);
    setTimeout(() => {
      onSubmitted();
      onClose();
    }, 2200);
  };

  const canSubmit = !!preview && why.trim().length >= 10 && !!buildType;

  return (
    <div
      className="fixed inset-0 z-[400] flex items-center justify-center p-4"
      style={{ background: "color-mix(in srgb, #0000.55)", backdropFilter: "blur(10px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden flex flex-col"
        style={{ background: "#fff", border: "1px solid #e0dbd0", maxHeight: "90vh" }}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex-shrink-0" style={{ borderBottom: "1px solid #f0ece4" }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-connect) 12%, transparent)" }}>
                  <i className="ri-image-line text-base" style={{ color: "var(--color-connect)" }} />
                </div>
                <h2 className="text-base font-bold" style={{ color: "#1c2b1e" }}>Share your dream</h2>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "#7a8a7c" }}>
                Not a photo of your rig — a photo of <em>why</em> you built it. The moment the system made possible.
              </p>
              {/* 3-step process overview */}
              <div className="flex items-center gap-2 mt-3 flex-wrap">
                {["Submit", "Community Votes", "Winner Announced"].map((step, i) => (
                  <div key={step} className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ background: "#f0ece4", color: "#5a6b5c" }}>
                      <span className="w-4 h-4 flex items-center justify-center rounded-full text-[9px] font-black text-white" style={{ background: "var(--color-connect)" }}>{i + 1}</span>
                      {step}
                    </div>
                    {i < 2 && <i className="ri-arrow-right-s-line text-xs" style={{ color: "#a0a89e" }} />}
                  </div>
                ))}
              </div>
            </div>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer flex-shrink-0" style={{ color: "#a0a89e" }}>
              <i className="ri-close-line text-lg" />
            </button>
          </div>
        </div>

        {done ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 py-12">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
              <i className="ri-heart-line text-3xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="text-center">
              <p className="text-base font-bold mb-1" style={{ color: "#1c2b1e" }}>Dream submitted</p>
              <p className="text-sm" style={{ color: "#7a8a7c" }}>
                Your photo is in the running for this month&apos;s feature. The community votes — winner gets a free month and their photo becomes the hero background.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">

            {/* Photo upload */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "#1c2b1e" }}>
                The photo <span style={{ color: "var(--color-connect)" }}>*</span>
              </label>
              {preview ? (
                <div className="relative rounded-xl overflow-hidden" style={{ height: "200px" }}>
                  <img src={preview} alt="Preview" className="w-full h-full object-cover" loading="lazy" />
                  <button
                    onClick={() => setPreview(null)}
                    className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
                    style={{ background: "color-mix(in srgb, #0000.55)", color: "white" }}
                  >
                    <i className="ri-close-line text-sm" />
                  </button>
                  <div className="absolute bottom-2 left-2 px-2 py-1 rounded-lg text-[10px] font-bold" style={{ background: "color-mix(in srgb, #0000.55)", color: "rgba(255,255,255,0.9)" }}>
                    Photo ready
                  </div>
                </div>
              ) : (
                <div
                  className="rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-3 cursor-pointer transition-all"
                  style={{
                    height: "160px",
                    borderColor: dragOver ? "var(--color-connect)" : "#d0c9bc",
                    background: dragOver ? "color-mix(in srgb, var(--color-connect) 5%, transparent)" : "#faf8f4",
                  }}
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                >
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "#f0ece4" }}>
                    <i className="ri-upload-cloud-line text-xl" style={{ color: "#a0a89e" }} />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold" style={{ color: "#5a6b5c" }}>Drop your photo here</p>
                    <p className="text-xs" style={{ color: "#a0a89e" }}>or click to browse · JPG, PNG, HEIC</p>
                  </div>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
              />
            </div>

            {/* The why */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "#1c2b1e" }}>
                &ldquo;This is why I built my system.&rdquo; <span style={{ color: "var(--color-connect)" }}>*</span>
              </label>
              <textarea
                value={why}
                onChange={(e) => setWhy(e.target.value.slice(0, 160))}
                placeholder="One sentence. The moment, the feeling, the reason. e.g. &quot;First morning with no alarm, no commute, nowhere to be.&quot;"
                rows={3}
                className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none"
                style={{
                  border: "1px solid #d0c9bc",
                  background: "#faf8f4",
                  color: "#1c2b1e",
                  lineHeight: "1.6",
                }}
              />
              <div className="flex items-center justify-between mt-1">
                <p className="text-[10px]" style={{ color: "#a0a89e" }}>Keep it to one sentence — that&apos;s the power of it</p>
                <p className="text-[10px]" style={{ color: why.length > 140 ? "#f97316" : "#a0a89e" }}>{why.length}/160</p>
              </div>
            </div>

            {/* Location */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "#1c2b1e" }}>Where was this?</label>
              <div className="relative">
                <i className="ri-map-pin-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "#a0a89e" }} />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Pembrokeshire Coast, Wales"
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm outline-none"
                  style={{ border: "1px solid #d0c9bc", background: "#faf8f4", color: "#1c2b1e" }}
                />
              </div>
            </div>

            {/* Build type */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "#1c2b1e" }}>
                Your setup type <span style={{ color: "var(--color-connect)" }}>*</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {BUILD_TYPES.map((bt) => (
                  <button
                    key={bt.id}
                    onClick={() => setBuildType(bt.id)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all whitespace-nowrap"
                    style={buildType === bt.id
                      ? { background: "color-mix(in srgb, var(--color-connect) 10%, transparent)", borderColor: "var(--color-connect)", color: "var(--color-connect)" }
                      : { background: "#faf8f4", borderColor: "#d0c9bc", color: "#5a6b5c" }
                    }
                  >
                    <i className={`${bt.icon} text-xs`} />
                    {bt.label.split(" / ")[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Privacy explanation */}
            <div className="rounded-xl p-3" style={{ background: "#f0ece4", border: "1px solid #d0c9bc" }}>
              <div className="flex items-start gap-2">
                <i className="ri-shield-check-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-connect)" }} />
                <div>
                  <p className="text-[11px] font-bold mb-0.5" style={{ color: "#1c2b1e" }}>How we use your photo</p>
                  <p className="text-[10px] leading-relaxed" style={{ color: "#7a8a7c" }}>
                    Your photo is displayed publicly in the Dream Gallery. We store it on our servers for the duration of the competition. You can request removal at any time by contacting support. By submitting, you grant Off Grid Setup permission to display this photo in the Dream Gallery.
                  </p>
                </div>
              </div>
            </div>

            {/* Anonymous toggle */}
            <div className="flex items-center justify-between py-3 px-4 rounded-xl" style={{ background: "#f0ece4" }}>
              <div>
                <p className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>Post anonymously</p>
                <p className="text-[10px]" style={{ color: "#7a8a7c" }}>Hide my name — my photo will still be public</p>
              </div>
              <button
                onClick={() => setAnonymous(!anonymous)}
                className="relative w-10 h-5 rounded-full transition-all cursor-pointer flex-shrink-0"
                style={{ background: anonymous ? "var(--color-connect)" : "#d0c9bc" }}
              >
                <span
                  className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                  style={{ left: anonymous ? "calc(100% - 18px)" : "2px" }}
                />
              </button>
            </div>

            {/* Prize callout */}
            <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(255,215,0,0.15)" }}>
                <i className="ri-trophy-line text-base" style={{ color: "#ffd700" }} />
              </div>
              <div>
                <p className="text-xs font-bold text-white mb-0.5">Monthly winner gets</p>
                <p className="text-[11px] leading-relaxed" style={{ color: "rgba(255,255,255,0.65)" }}>
                  Free month of Pro · Your photo becomes the hero background for 30 days · 10,000+ people see your dream
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        {!done && (
          <div className="px-6 py-4 flex gap-3 flex-shrink-0" style={{ borderTop: "1px solid #f0ece4" }}>
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all"
              style={{ borderColor: "#d0c9bc", color: "#5a6b5c" }}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!canSubmit || submitting}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40"
              style={{ background: "var(--color-connect)" }}
            >
              {submitting ? (
                <><i className="ri-loader-4-line animate-spin" /> Submitting...</>
              ) : (
                <><i className="ri-send-plane-line" /> Submit my dream</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
