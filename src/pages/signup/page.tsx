import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { isDemoMode, clearDemoData } from "@/components/feature/DemoModeBanner";
import { useAuth } from "@/contexts/AuthContext";
import { getEmailSuggestion, getAuthHeroImage, getOnboardingSetupType } from "@/lib/authHelpers";
import { getActivePalette } from "@/lib/palette";
import { getGuestSelection } from "@/components/feature/InteractiveHero";

// ── Testimonials ──────────────────────────────────────────────────────────────
const TESTIMONIALS = [
  { name: "Mark T.", role: "Sprinter Builder", text: "Sized my entire van system in 20 minutes. The wizard told me exactly what battery and solar I needed.", avatar: "https://i.pravatar.cc/80?img=11" },
  { name: "Sarah K.", role: "Caravan Traveller", text: "Finally a tool that actually understands off-grid setups. My 300Ah battery recommendation was spot on.", avatar: "https://i.pravatar.cc/80?img=5" },
  { name: "James R.", role: "Cabin Owner", text: "Went from zero knowledge to a complete 24V system design. The community helped me avoid a $2,000 mistake.", avatar: "https://i.pravatar.cc/80?img=3" },
];

// ── Rotating Testimonial ────────────────────────────────────────────────────
function RotatingTestimonial() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % TESTIMONIALS.length), 5000);
    return () => clearInterval(t);
  }, []);
  const t = TESTIMONIALS[idx];
  return (
    <div className="rounded-xl p-4 mb-6" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
      <div className="flex items-start gap-3">
        <img src={t.avatar} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" loading="lazy" />
        <div>
          <p className="text-xs leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>&ldquo;{t.text}&rdquo;</p>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{t.name}</span>
            <span className="text-[10px]" style={{ color: "#a0b0a4" }}>{t.role}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1 mt-2">
        {TESTIMONIALS.map((_, i) => (
          <div key={i} className="rounded-full transition-all" style={{ width: i === idx ? "16px" : "4px", height: "4px", background: i === idx ? "var(--color-learn)" : "#d0cbc0" }} />
        ))}
      </div>
    </div>
  );
}

// ── Account Creation Form (OTP-based — no password) ──────────────────────────

function AccountForm({ onSuccess }: { onSuccess: (hadDemo: boolean, email: string) => void }) {
  const { signInWithOtpCode } = useAuth();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const palette = getActivePalette();

  useEffect(() => {
    if (email.includes("@")) setEmailSuggestion(getEmailSuggestion(email));
    else setEmailSuggestion(null);
  }, [email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return;
    setLoading(true);

    if (displayName.trim()) {
      try { sessionStorage.setItem("offgrid_pending_display_name", displayName.trim()); } catch { /* noop */ }
    }

    const { error: otpError } = await signInWithOtpCode(email.trim());
    setLoading(false);
    if (otpError) {
      setError(otpError);
    } else {
      // Flag so login page knows to redirect to /?onboarding=true after OTP verify
      try { sessionStorage.setItem("offgrid_from_signup", "1"); } catch { /* noop */ }
      onSuccess(isDemoMode(), email.trim());
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className="block text-[#6b7c6e] text-xs font-semibold mb-1.5 uppercase tracking-wider">
          Display Name <span className="text-[#a0b0a4] normal-case font-normal">(optional)</span>
        </label>
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="How should we call you?"
          className="w-full bg-[#f8f6f1] border border-[#e0dbd0] text-[#1c2b1e] placeholder-[#a0b0a4] text-sm rounded-xl px-4 py-3 outline-none transition-colors"
          onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${palette.learn}80`; }}
          onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; }}
        />
      </div>
      <div>
        <label className="block text-[#6b7c6e] text-xs font-semibold mb-1.5 uppercase tracking-wider">Email Address *</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          placeholder="you@example.com"
          className="w-full bg-[#f8f6f1] border border-[#e0dbd0] text-[#1c2b1e] placeholder-[#a0b0a4] text-sm rounded-xl px-4 py-3 outline-none transition-colors"
          onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${palette.learn}80`; }}
          onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; }}
          autoComplete="email"
        />
        {emailSuggestion && (
          <div className="flex items-center gap-2 mt-1.5 px-3 py-2 rounded-lg text-xs" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.25)" }}>
            <i className="ri-error-warning-line flex-shrink-0" style={{ color: "#e8a020" }} />
            <span style={{ color: "var(--color-ink-muted)" }}>
              Did you mean{" "}
              <button type="button" onClick={() => { setEmail(emailSuggestion); setEmailSuggestion(null); }} className="font-bold underline cursor-pointer" style={{ color: "var(--color-learn)" }}>
                {emailSuggestion}
              </button>?
            </span>
            <button type="button" onClick={() => setEmailSuggestion(null)} className="ml-auto cursor-pointer" style={{ color: "#a0b0a4" }}>
              <i className="ri-close-line text-xs" />
            </button>
          </div>
        )}
      </div>
      {error && (
        <div className="flex items-start gap-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl px-3 py-2.5">
          <i className="ri-error-warning-line text-[var(--color-danger)] text-sm flex-shrink-0 mt-0.5" />
          <p className="text-[var(--color-danger)] text-xs leading-relaxed">{error}</p>
        </div>
      )}
      <button
        type="submit"
        disabled={loading}
        className="w-full disabled:opacity-60 text-white font-semibold text-sm py-3.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap mt-1"
        style={{ backgroundColor: palette.learn }}
        onMouseEnter={(e) => { if (!loading) (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
      >
        {loading ? <><i className="ri-loader-4-line animate-spin" />Sending code…</> : <><i className="ri-mail-send-line" />Send Sign-in Code</>}
      </button>
      <p className="text-[#a0b0a4] text-xs text-center leading-relaxed">
        No password needed — we'll email you a 6-digit code to verify your account.
        By signing up you agree to our{" "}
        <Link to="/terms" className="text-[#6b7c6e] hover:text-[#1c2b1e] underline">Terms</Link>{" "}and{" "}
        <Link to="/privacy" className="text-[#6b7c6e] hover:text-[#1c2b1e] underline">Privacy Policy</Link>.
      </p>
    </form>
  );
}

// ── Demo Migration Prompt ─────────────────────────────────────────────────────

function DemoMigrationPrompt({ onKeep, onClear }: { onKeep: () => void; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center text-center py-6 gap-5">
      <div className="w-14 h-14 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] rounded-2xl border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
        <i className="ri-flask-line text-[var(--color-warning)] text-2xl" />
      </div>
      <div>
        <h3 className="font-extrabold text-lg mb-2" style={{ color: "var(--color-ink)" }}>You were in demo mode</h3>
        <p className="text-[#6b7c6e] text-sm max-w-xs leading-relaxed">
          You have a sample system loaded. Want to keep it to keep exploring, or clear it and start fresh with your own real build?
        </p>
      </div>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <button onClick={onKeep} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap" style={{ backgroundColor: "var(--color-learn)" }}>
          <i className="ri-stack-line text-sm" />Keep sample — I'll explore more
        </button>
        <button onClick={onClear} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold border border-[#e0dbd0] text-[#6b7c6e] hover:text-[#1c2b1e] hover:border-brand/40 transition-colors cursor-pointer whitespace-nowrap">
          <i className="ri-delete-bin-line text-sm" />Clear it — I'll build my own
        </button>
      </div>
    </div>
  );
}

// ── OTP Sent State ────────────────────────────────────────────────────────────

function OtpSentState({ email, onBack, returnTo }: { email: string; onBack: () => void; returnTo?: string }) {
  const navigate = useNavigate();
  // Always carry intent=signup so the auth page knows this is a fresh signup flow
  const loginUrl = returnTo
    ? `/auth?intent=signup&email=${encodeURIComponent(email)}&step=code&returnTo=${encodeURIComponent(returnTo)}`
    : `/auth?intent=signup&email=${encodeURIComponent(email)}&step=code`;
  return (
    <div className="flex flex-col items-center text-center py-4 gap-5">
      <div className="w-16 h-16 flex items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}>
        <i className="ri-mail-check-line text-3xl" style={{ color: "var(--color-learn)" }} />
      </div>
      <div>
        <h3 className="font-extrabold text-xl mb-2" style={{ color: "var(--color-ink)" }}>Code sent!</h3>
        <p className="text-[#6b7c6e] text-sm leading-relaxed max-w-xs">We sent a 6-digit sign-in code to</p>
        <p className="font-bold text-sm mt-1 mb-3 px-3 py-1.5 rounded-lg bg-[#f0ece4] border border-[#e0dbd0] inline-block" style={{ color: "var(--color-ink)" }}>{email}</p>
        <p className="text-[#a0b0a4] text-xs leading-relaxed max-w-xs">
          Enter the code to activate your account and sign in. Check your spam folder if it doesn't arrive within a minute.
        </p>
      </div>
      <div className="flex flex-col gap-2 w-full max-w-xs">
        <button onClick={() => navigate(loginUrl)} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap" style={{ backgroundColor: "var(--color-learn)" }}>
          <i className="ri-keyboard-line text-sm" />Enter my code →
        </button>
        <button onClick={onBack} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border border-[#e0dbd0] text-[#6b7c6e] hover:text-[#1c2b1e] hover:border-brand/40 transition-colors cursor-pointer whitespace-nowrap">
          <i className="ri-arrow-left-line text-sm" />Use a different email
        </button>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function SignupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get("returnTo") ?? undefined;

  // Capture referral code from ?ref= param and persist to sessionStorage
  useEffect(() => {
    const ref = searchParams.get("ref");
    if (ref) {
      try { sessionStorage.setItem("offgrid_referral_code", ref); } catch { /* noop */ }
    }
  }, [searchParams]);
  const [otpSent, setOtpSent] = useState(false);
  const [sentEmail, setSentEmail] = useState("");
  const [showDemoPrompt, setShowDemoPrompt] = useState(false);
  const [demoEmail, setDemoEmail] = useState("");

  const palette = getActivePalette();
  // Use guest selection or onboarding setup type for image personalisation
  const guestType = getGuestSelection();
  const setupType = guestType ?? getOnboardingSetupType();
  const heroImage = getAuthHeroImage(palette.id, setupType);

  // Personalized header based on guest selection
  const buildTypeLabel = guestType
    ? { van: "Van", caravan: "Caravan", cabin: "Cabin", boat: "Boat", ute: "4WD", shed: "Shed" }[guestType] ?? "Build"
    : "Off-Grid System";

  const handleSignupSuccess = (hadDemo: boolean, email: string) => {
    if (hadDemo) {
      setDemoEmail(email);
      setShowDemoPrompt(true);
    } else {
      setSentEmail(email);
      setOtpSent(true);
    }
  };

  const handleKeepDemo = () => {
    try { sessionStorage.removeItem("offgrid_demo_mode"); } catch { /* noop */ }
    setShowDemoPrompt(false);
    setSentEmail(demoEmail);
    setOtpSent(true);
  };

  const handleClearDemo = () => {
    clearDemoData();
    setShowDemoPrompt(false);
    setSentEmail(demoEmail);
    setOtpSent(true);
  };

  return (
    <PageShell
      seoTitle={`Start Building Your ${buildTypeLabel} — DIY Off-Grid Advisor`}
      seoDescription="Create your free Scout account. Access the load calculator, solar forecast, component wizard, and community Q&A — no credit card required."
    >
      <main>

        {/* ── Hero strip — palette-aware image ── */}
        <section className="relative overflow-hidden border-b" style={{ borderColor: "#e0dbd0" }}>
          <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url(${heroImage})` }} />
          <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(28,43,30,0.75) 0%, rgba(28,43,30,0.65) 50%, #f8f6f1 100%)" }} />
          <div className="relative z-10 max-w-3xl mx-auto px-6 py-16 text-center">
            <span className="inline-flex items-center gap-2 bg-[#a8d5b5]/20 border border-[#a8d5b5]/40 text-[#a8d5b5] text-xs font-bold px-4 py-1.5 rounded-full tracking-widest uppercase mb-5">
              <i className="ri-compass-3-line" />Scout — Free to Start
            </span>
            <h1 className="text-white text-3xl md:text-4xl font-black leading-tight mb-4">
              Start building your<br /><span style={{ color: "#a8d5b5" }}>{buildTypeLabel.toLowerCase()} system. Free.</span>
            </h1>
            <p className="text-white/70 text-base leading-relaxed max-w-xl mx-auto mb-6">
              Load calculator, solar forecast, component wizard, community Q&A — all free on Scout. No credit card. No time limit. Just sign up and start building.
            </p>
            {/* Social proof strip */}
            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="flex items-center gap-2">
                <div className="flex -space-x-2">
                  {["https://i.pravatar.cc/80?img=1", "https://i.pravatar.cc/80?img=5", "https://i.pravatar.cc/80?img=8", "https://i.pravatar.cc/80?img=12", "https://i.pravatar.cc/80?img=15"].map((src, i) => (
                    <img key={i} src={src} alt="" className="w-7 h-7 rounded-full border-2 border-white/30 object-cover" loading="lazy" />
                  ))}
                </div>
                <span className="text-xs font-semibold text-white/80">12,000+ members</span>
              </div>
              <span className="text-white/30 hidden sm:inline">·</span>
              <span className="flex items-center gap-1 text-white/80">
                <i className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning)" }} />
                <i className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning)" }} />
                <i className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning)" }} />
                <i className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning)" }} />
                <i className="ri-star-half-fill text-[10px]" style={{ color: "var(--color-warning)" }} />
                <span className="text-xs font-semibold ml-1">4.8/5</span>
              </span>
            </div>
          </div>
        </section>

        {/* ── Account creation ── */}
        <section id="create-account" className="border-b py-14 px-4" style={{ background: "#f0ece4", borderColor: "#e0dbd0" }}>
          <div className="max-w-4xl mx-auto">
            <div className="bg-white border rounded-2xl overflow-hidden flex flex-col lg:flex-row" style={{ borderColor: "#e0dbd0" }}>
              {/* Left — Scout free value + testimonials */}
              <div className="w-full lg:w-[42%] border-b lg:border-b-0 lg:border-r p-8 lg:p-10 flex flex-col justify-center" style={{ background: "color-mix(in srgb, var(--color-learn) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-learn) 15%, transparent)" }}>
                <div className="mb-6">
                  <p className="text-xs font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-learn)" }}>Scout — Free Plan</p>
                  <h2 className="text-xl font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>
                    All the tools.<br /><span style={{ color: "var(--color-learn)" }}>Zero cost.</span>
                  </h2>
                </div>

                {/* Progress indicator */}
                <div className="flex items-center gap-2 mb-6">
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: "var(--color-learn)" }}>1</div>
                    <span className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>Account</span>
                  </div>
                  <div className="flex-1 h-px" style={{ background: "#d0cbc0" }} />
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-bold" style={{ background: "#e0dbd0", color: "#a0b0a4" }}>2</div>
                    <span className="text-[10px] font-bold" style={{ color: "#a0b0a4" }}>Verify</span>
                  </div>
                  <div className="flex-1 h-px" style={{ background: "#e0dbd0" }} />
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-bold" style={{ background: "#e0dbd0", color: "#a0b0a4" }}>3</div>
                    <span className="text-[10px] font-bold" style={{ color: "#a0b0a4" }}>Build</span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 mb-6">
                  {[
                    { icon: "ri-plug-2-line", text: "Load Planner — size your daily energy use" },
                    { icon: "ri-sun-line", text: "Solar Forecast — real sun hours for your location" },
                    { icon: "ri-cpu-line", text: "Component Wizard — get sized recommendations" },
                    { icon: "ri-question-answer-line", text: "Community Q&A — ask and answer real members" },
                    { icon: "ri-price-tag-3-line", text: "Price Tracker — see real market prices" },
                    { icon: "ri-heart-pulse-line", text: "System Health Score — know if you're sized right" },
                  ].map((p) => (
                    <div key={p.text} className="flex items-start gap-3">
                      <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ backgroundColor: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                        <i className={`${p.icon} text-xs`} style={{ color: "var(--color-learn)" }} />
                      </div>
                      <span className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{p.text}</span>
                    </div>
                  ))}
                </div>

                {/* Testimonial */}
                <RotatingTestimonial />

                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}>
                  <i className="ri-time-line text-sm flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-learn)" }}>
                    <strong>Outfitter &amp; Convoy</strong> — paid tiers with advanced features coming soon
                  </p>
                </div>
                <div className="pt-4 border-t" style={{ borderColor: "#e0dbd0" }}>
                  <p className="text-xs leading-relaxed" style={{ color: "#a0b0a4" }}>
                    Already have an account?{" "}
                    <button onClick={() => navigate("/auth")} className="underline cursor-pointer font-semibold" style={{ color: "var(--color-learn)" }}>Sign in here</button>
                  </p>
                </div>
              </div>
              {/* Right — form */}
              <div className="w-full lg:w-[58%] p-8 lg:p-10">
                {otpSent ? (
                  <OtpSentState email={sentEmail} onBack={() => setOtpSent(false)} returnTo={returnTo} />
                ) : showDemoPrompt ? (
                  <DemoMigrationPrompt onKeep={handleKeepDemo} onClear={handleClearDemo} />
                ) : (
                  <>
                    <div className="mb-6">
                      <h3 className="font-extrabold text-lg mb-1" style={{ color: "var(--color-ink)" }}>Create your free Scout account</h3>
                      <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>No password, no credit card — we'll send you a 6-digit sign-in code.</p>
                    </div>
                    <AccountForm onSuccess={handleSignupSuccess} />
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── What you get on Scout ── */}
        <section className="max-w-5xl mx-auto px-6 py-14">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-black mb-2" style={{ color: "var(--color-ink)" }}>What Scout gives you — free</h2>
            <p className="text-sm max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
              Not a trial. Not a demo. The real tools, free on Scout during beta — and core tools stay free after.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
            {[
              { icon: "ri-plug-2-line", color: "var(--color-learn)", title: "Load Planner", body: "Enter every appliance, get your exact daily kWh. The foundation of any good system design." },
              { icon: "ri-sun-line", color: "#e8a020", title: "Solar Forecast", body: "Real sun hours for your exact location, every month of the year. Not a guess — actual irradiance data." },
              { icon: "ri-cpu-line", color: "var(--color-learn)", title: "Component Wizard", body: "Tell us your setup and we size your battery, solar, MPPT and inverter. Properly, not generically." },
              { icon: "ri-question-answer-line", color: "var(--color-learn)", title: "Community Q&A", body: "Ask questions, get answers from real members who've done exactly what you're trying to do." },
              { icon: "ri-price-tag-3-line", color: "#e8a020", title: "Price Tracker", body: "See what real people are paying for components. No more guessing if you're getting ripped off." },
              { icon: "ri-heart-pulse-line", color: "var(--color-learn)", title: "System Health Score", body: "Know instantly if your battery, solar and inverter are sized right for your loads and location." },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-4 bg-white border rounded-xl p-5" style={{ borderColor: "#e0dbd0" }}>
                <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${item.color}12` }}>
                  <i className={`${item.icon} text-base`} style={{ color: item.color }} />
                </div>
                <div>
                  <p className="font-bold text-sm mb-1" style={{ color: "var(--color-ink)" }}>{item.title}</p>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.body}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Paid tiers coming soon strip */}
          <div className="rounded-2xl border p-6 text-center" style={{ background: "rgba(232,160,32,0.04)", borderColor: "rgba(232,160,32,0.2)" }}>
            <div className="flex items-center justify-center gap-2 mb-2">
              <i className="ri-time-line text-sm" style={{ color: "#e8a020" }} />
              <p className="text-sm font-black" style={{ color: "#e8a020" }}>Outfitter &amp; Convoy — coming soon</p>
            </div>
            <p className="text-xs leading-relaxed max-w-md mx-auto mb-4" style={{ color: "var(--color-ink-muted)" }}>
              Paid tiers with unlimited systems, PDF exports, build journal, and community publishing are in development. Sign up free now to be first in line.
            </p>
            <button
              onClick={() => navigate("/pricing")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
              style={{ borderColor: "rgba(232,160,32,0.3)", color: "#e8a020", background: "rgba(232,160,32,0.06)" }}
            >
              <i className="ri-arrow-right-line" />See full pricing &amp; waitlist
            </button>
          </div>
        </section>

      </main>
    </PageShell>
  );
}
