import { useState } from "react";

interface WaitlistBannerProps {
  featureName: string;
  featureIcon: string;
  tagline: string;
  description: string;
  formUrl: string;
  accentColor?: string;
}

export default function WaitlistBanner({
  featureName,
  featureIcon,
  tagline,
  description,
  formUrl,
  accentColor = "var(--color-learn)",
}: WaitlistBannerProps) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const body = new URLSearchParams({ email: email.trim() });
      const res = await fetch(formUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) throw new Error("Submission failed");
      setSubmitted(true);
    } catch {
      setError("Something went wrong — please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ border: `1px solid ${accentColor}25`, background: `${accentColor}08` }}
    >
      <div className="px-6 py-8 flex flex-col items-center text-center max-w-lg mx-auto">
        <div
          className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4"
          style={{ background: `${accentColor}15`, border: `1px solid ${accentColor}30` }}
        >
          <i className={`${featureIcon} text-2xl`} style={{ color: accentColor }} />
        </div>

        <span
          className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full mb-3"
          style={{ color: accentColor, background: `${accentColor}15`, border: `1px solid ${accentColor}25` }}
        >
          Coming Soon
        </span>

        <h3 className="text-xl font-black mb-2" style={{ color: "#1c2b1e" }}>{featureName}</h3>
        <p className="text-sm font-semibold mb-2" style={{ color: "#3d5c45" }}>{tagline}</p>
        <p className="text-xs leading-relaxed mb-6" style={{ color: "#6b7c6e" }}>{description}</p>

        {submitted ? (
          <div
            className="flex items-center gap-3 px-5 py-3.5 rounded-xl w-full justify-center"
            style={{ background: `${accentColor}12`, border: `1px solid ${accentColor}30` }}
          >
            <i className="ri-checkbox-circle-fill text-lg" style={{ color: accentColor }} />
            <div className="text-left">
              <p className="text-sm font-bold" style={{ color: accentColor }}>You&apos;re on the list!</p>
              <p className="text-xs" style={{ color: "#6b7c6e" }}>We&apos;ll email you when {featureName} launches.</p>
            </div>
          </div>
        ) : (
          <form
            data-readdy-form
            onSubmit={handleSubmit}
            className="w-full flex flex-col sm:flex-row gap-2"
          >
            <input
              type="email"
              name="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              className="flex-1 rounded-xl px-4 py-3 text-sm focus:outline-none"
              style={{
                background: "#ffffff",
                border: "1px solid #d6cfc4",
                color: "#1c2b1e",
              }}
            />
            <button
              type="submit"
              disabled={submitting || !email.trim()}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              style={{ background: accentColor }}
            >
              {submitting ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <i className="ri-notification-line text-sm" />
                  Notify Me
                </>
              )}
            </button>
          </form>
        )}

        {error && (
          <p className="text-xs text-[var(--color-danger)] mt-2">{error}</p>
        )}

        <p className="text-[10px] mt-3" style={{ color: "#b5c4b8" }}>
          No spam — one email when it launches, that&apos;s it.
        </p>
      </div>
    </div>
  );
}
