import { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useSearchParams, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ga4SignUp } from "@/lib/ga4";
import PageSEO from "@/components/base/PageSEO";
import { getEmailSuggestion, getAuthHeroImage, getOnboardingSetupType } from "@/lib/authHelpers";
import { getActivePalette } from "@/lib/palette";

type Step = "choose" | "code-entry";

export default function LoginPage() {
  const { signInWithOtpCode, checkEmailRegistered, verifyOtpCode, signInWithGoogle, user, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSignupIntent = searchParams.get("intent") === "signup" || searchParams.get("intent") === "convert-preview";
  const returnTo = searchParams.get("returnTo");
  const [step, setStep] = useState<Step>(() => searchParams.get("step") === "code" ? "code-entry" : "choose");
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [sending, setSending] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailCheckLoading, setEmailCheckLoading] = useState(false);
  const [emailNotFound, setEmailNotFound] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(() => {
    try { return localStorage.getItem("offgrid_remember_me") !== "false"; } catch { return true; }
  });
  const [cantGetInOpen, setCantGetInOpen] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastSentAtRef = useRef<number>(0);

  const palette = getActivePalette();
  // Use onboarding setup type (pre-login) for image personalisation
  const setupType = getOnboardingSetupType();
  const heroImage = getAuthHeroImage(palette.id, setupType);

  useEffect(() => {
    if (!loading && user) {
      const returnTo = searchParams.get("returnTo");
      const intent = searchParams.get("intent");

      // GA4: fire sign_up event on successful login (only once per session)
      const gaSignUpFired = sessionStorage.getItem("offgrid_ga_signup_fired");
      if (!gaSignUpFired) {
        const fromSignup = sessionStorage.getItem("offgrid_from_signup") === "1";
        ga4SignUp(fromSignup ? "email_otp" : "return_login", "scout");
        sessionStorage.setItem("offgrid_ga_signup_fired", "1");
      }

      if (intent === "convert-preview") {
        if (returnTo) { navigate(returnTo); return; }
        navigate("/rigs");
        return;
      }
      if (returnTo) { navigate(returnTo); return; }
      // All users land on / first — home page handles soft landing & onboarding routing
      navigate("/");
    }
  }, [user, loading, navigate, searchParams]);

  useEffect(() => {
    if (step === "code-entry") setTimeout(() => inputRefs.current[0]?.focus(), 100);
  }, [step]);

  useEffect(() => {
    return () => { if (cooldownRef.current) clearInterval(cooldownRef.current); };
  }, []);

  useEffect(() => {
    if (email.includes("@")) setEmailSuggestion(getEmailSuggestion(email));
    else setEmailSuggestion(null);
  }, [email]);

  const startCooldown = () => {
    setResendCooldown(60);
    cooldownRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) { if (cooldownRef.current) clearInterval(cooldownRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    // Temporarily disabled — coming soon
    await new Promise((resolve) => setTimeout(resolve, 800));
    setGoogleLoading(false);
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    // Debounce: prevent rapid-fire clicks (3-second guard)
    const now = Date.now();
    const elapsed = now - lastSentAtRef.current;
    if (elapsed < 3000) {
      setEmailError("Please wait a moment before requesting another code.");
      return;
    }
    setSending(true);
    setEmailError(null);
    setEmailNotFound(false);

    // Persist remember-me choice so the AuthContext can enforce it after login
    try { sessionStorage.setItem("offgrid_remember_me_pending", String(rememberMe)); } catch { /* noop */ }

    // Sign-up mode: always send code to create account
    if (isSignupIntent) {
      const { error } = await signInWithOtpCode(email.trim(), { shouldCreateUser: true });
      lastSentAtRef.current = Date.now();
      setSending(false);
      if (error) setEmailError(error);
      else {
        setStep("code-entry");
        startCooldown();
        sessionStorage.setItem("offgrid_from_signup", "1");
      }
      return;
    }

    // Sign-in mode: must verify account exists first
    setEmailCheckLoading(true);
    const { exists, error: checkError } = await checkEmailRegistered(email.trim());
    setEmailCheckLoading(false);

    if (checkError) {
      setSending(false);
      setEmailError(checkError);
      return;
    }

    if (!exists) {
      setSending(false);
      setEmailNotFound(true);
      return;
    }

    // Account exists — send sign-in code (don't create user)
    const { error } = await signInWithOtpCode(email.trim(), { shouldCreateUser: false });
    lastSentAtRef.current = Date.now();
    setSending(false);
    if (error) setEmailError(error);
    else {
      setStep("code-entry");
      startCooldown();
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    // Debounce: prevent rapid-fire resend clicks
    const now = Date.now();
    const elapsed = now - lastSentAtRef.current;
    if (elapsed < 3000) {
      setCodeError("Please wait a moment before requesting another code.");
      return;
    }
    setCodeError(null);
    setCode(["", "", "", "", "", ""]);
    const { error } = await signInWithOtpCode(email.trim());
    lastSentAtRef.current = Date.now();
    if (!error) { startCooldown(); inputRefs.current[0]?.focus(); }
    else { setCodeError(error); }
  };

  const handleCodeInput = (index: number, value: string) => {
    if (value.length > 1) {
      const digits = value.replace(/\D/g, "").slice(0, 6).split("");
      const newCode = [...code];
      digits.forEach((d, i) => { if (index + i < 6) newCode[index + i] = d; });
      setCode(newCode);
      const nextIndex = Math.min(index + digits.length, 5);
      inputRefs.current[nextIndex]?.focus();
      if (newCode.every((d) => d !== "")) handleVerify(newCode.join(""));
      return;
    }
    const digit = value.replace(/\D/g, "");
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);
    if (digit && index < 5) inputRefs.current[index + 1]?.focus();
    if (digit && index === 5) { const full = newCode.join(""); if (full.length === 6) handleVerify(full); }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !code[index] && index > 0) inputRefs.current[index - 1]?.focus();
  };

  const handleVerify = async (codeStr?: string) => {
    const token = codeStr ?? code.join("");
    if (token.length !== 6) return;
    setVerifyLoading(true);
    setCodeError(null);
    const { error } = await verifyOtpCode(email.trim(), token);
    setVerifyLoading(false);
    if (error) {
      // Detect 403 / expired OTP specifically
      const isExpired = error.toLowerCase().includes("expired") ||
        error.toLowerCase().includes("invalid") ||
        error.toLowerCase().includes("otp") ||
        error.toLowerCase().includes("token") ||
        error.toLowerCase().includes("403") ||
        error.toLowerCase().includes("forbidden") ||
        error.toLowerCase().includes("not found") ||
        error.toLowerCase().includes("does not exist");
      if (isExpired) {
        setCodeError("__EXPIRED__");
      } else {
        setCodeError("That code didn't work — try requesting a fresh one.");
      }
      setCode(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 50);
    }
    // On success, the useEffect watching `user` will redirect
  };

  // ── Loading skeleton — show card outline, not blank screen ────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex" style={{ background: "#f8f6f1" }}>
        {/* Left image skeleton */}
        <div className="hidden lg:block w-[45%] bg-gray-200 animate-pulse" />
        {/* Right form skeleton */}
        <div className="flex-1 flex flex-col items-center justify-center px-8">
          <div className="w-full max-w-sm">
            <div className="h-8 w-32 bg-gray-200 rounded-lg animate-pulse mb-8" />
            <div className="h-6 w-48 bg-gray-200 rounded animate-pulse mb-2" />
            <div className="h-4 w-64 bg-gray-100 rounded animate-pulse mb-8" />
            <div className="h-12 w-full bg-gray-200 rounded-xl animate-pulse mb-3" />
            <div className="h-12 w-full bg-gray-100 rounded-xl animate-pulse mb-3" />
            <div className="h-12 w-full bg-gray-100 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (user) {
    const returnTo = searchParams.get("returnTo");
    const intent = searchParams.get("intent");

    // GA4: fire sign_up event on successful login (only once per session)
    const gaSignUpFired = sessionStorage.getItem("offgrid_ga_signup_fired");
    if (!gaSignUpFired) {
      const isSignup = sessionStorage.getItem("offgrid_from_signup") === "1";
      ga4SignUp(isSignup ? "email_otp" : "return_login", "scout");
      sessionStorage.setItem("offgrid_ga_signup_fired", "1");
    }

    if (intent === "convert-preview") {
      if (returnTo) { return <Navigate to={returnTo} replace />; }
      return <Navigate to="/rigs" replace />;
    }
    if (returnTo) { return <Navigate to={returnTo} replace />; }

    // All users land on / first — home page handles soft landing & onboarding routing
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen flex" style={{ background: "#f8f6f1" }}>
      <PageSEO title="Sign In — DIY Off-Grid Advisor" description="Sign in to your DIY Off-Grid Advisor account to access your saved setups, calculations and system data." noIndex />

      {/* ── Left: palette-aware hero image ── */}
      <div className="hidden lg:block relative w-[45%] flex-shrink-0 overflow-hidden">
        <img
          src={heroImage}
          alt="Off-grid adventure"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* Dark overlay for text legibility */}
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(10,20,12,0.45) 0%, rgba(10,20,12,0.25) 50%, rgba(10,20,12,0.65) 100%)" }} />

        {/* Logo top-left */}
        <Link to="/" className="absolute top-8 left-8 flex items-center gap-2.5 cursor-pointer z-10">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: palette.learn }}>
            <i className="ri-leaf-line text-white text-sm" />
          </div>
          <span className="font-bold text-sm text-white tracking-wide">DIY Off-Grid Advisor</span>
        </Link>

        {/* Bottom quote */}
        <div className="absolute bottom-10 left-8 right-8 z-10">
          <p className="text-white/90 text-lg font-bold leading-snug mb-2">
            "Your off-grid command centre — built by the community, for the community."
          </p>
          <p className="text-white/60 text-sm leading-relaxed">
            Solar forecasts, SOC tracking, trip planning, load sizing, cable checking, community Q&A, and 50+ tools — all in one place. For vans, caravans, boats, cabins and more.
          </p>
        </div>
      </div>

      {/* ── Right: form panel ── */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile logo */}
        <div className="lg:hidden flex items-center justify-between px-6 py-5 border-b" style={{ borderColor: "#e0dbd0" }}>
          <Link to="/" className="flex items-center gap-2.5 cursor-pointer">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: palette.learn }}>
              <i className="ri-leaf-line text-white text-xs" />
            </div>
            <span className="font-bold text-sm tracking-wide" style={{ color: "var(--color-ink)" }}>DIY Off-Grid Advisor</span>
          </Link>
          <Link to="/signup" className="text-xs font-semibold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-learn)" }}>
            Create account
          </Link>
        </div>

        {/* Form centred vertically */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm">

            {/* ── Step 1: Email ── */}
            {step === "choose" && (
              <>
                <div className="mb-8">
                  <h1 className="font-bold text-2xl mb-1.5" style={{ color: "var(--color-ink)" }}>{isSignupIntent ? "Create your free account" : "Welcome back"}</h1>
                  <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
                    {isSignupIntent 
                      ? "One account connects your rig, loads, trips, and community across all devices." 
                      : "Sign in to sync your setups, calcs & builds across devices."}
                  </p>
                </div>

                <form onSubmit={handleSendCode} className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none transition-colors"
                      style={{ background: "#ffffff", border: "1px solid #d0cbc0", color: "#1c2b1e" }}
                      onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${palette.learn}80`; }}
                      onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#d0cbc0"; }}
                      required
                      autoComplete="email"
                      data-lpignore="true"
                      data-form-type="other"
                    />
                    {emailSuggestion && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.25)" }}>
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
                  {emailError && <p className="text-[var(--color-danger)] text-xs">{emailError}</p>}

                  {/* Email not found — show sign-up prompt */}
                  {emailNotFound && (
                    <div className="rounded-xl p-4 flex flex-col gap-2.5" style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.2)" }}>
                      <div className="flex items-center gap-2">
                        <i className="ri-error-warning-line text-sm" style={{ color: "var(--color-danger)" }} />
                        <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>No account found</p>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        We don&apos;t have an account for <strong>{email}</strong>. You need to create one first before signing in.
                      </p>
                      <Link
                        to={`/auth?intent=signup${returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""}`}
                        className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                        style={{ background: palette.learn }}
                      >
                        <i className="ri-user-add-line" /> Create free account
                      </Link>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full disabled:opacity-50 text-white font-semibold text-sm py-3.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    style={{ background: palette.learn }}
                    onMouseEnter={(e) => { if (!sending) (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                  >
                    {sending || emailCheckLoading ? "Checking..." : (isSignupIntent ? "Send Sign-up Code" : "Send Sign-in Code")}
                  </button>
                </form>

                <p className="text-xs text-center mt-2" style={{ color: "#a0b0a4" }}>
                  {isSignupIntent 
                    ? "No password needed — we'll email you a 6-digit code to create your account." 
                    : "No password needed — we'll email you a 6-digit sign-in code."}
                </p>

                {/* Can't get in? */}
                <div className="mt-5 pt-4" style={{ borderTop: "1px solid #e0dbd0" }}>
                  <button
                    type="button"
                    onClick={() => setCantGetInOpen((v) => !v)}
                    className="flex items-center gap-2 text-xs cursor-pointer transition-colors w-full"
                    style={{ color: "#a0b0a4" }}
                  >
                    <i className="ri-question-line text-sm" style={{ color: cantGetInOpen ? "var(--color-learn)" : "#a0b0a4" }} />
                    <span style={{ color: cantGetInOpen ? "var(--color-learn)" : "#a0b0a4" }}>Can't get in?</span>
                    <i className={`${cantGetInOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} ml-auto text-sm`} />
                  </button>
                  {cantGetInOpen && (
                    <div className="mt-3 rounded-xl p-4 flex flex-col gap-3" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
                      {[
                        { icon: "ri-mail-line", title: "Not sure which email you used?", body: "Try each email you own — we'll send a code if it matches an account, nothing if it doesn't." },
                        { icon: "ri-spam-2-line", title: "Code not arriving?", body: "Check spam/junk. The email comes from noreply@mail.app.supabase.io — add it to contacts." },
                      ].map((item) => (
                        <div key={item.title} className="flex items-start gap-2.5">
                          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <i className={`${item.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
                          </div>
                          <div>
                            <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>{item.title}</p>
                            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.body}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Don't have an account? */}
                <div className="mt-5 pt-4 text-center" style={{ borderTop: "1px solid #e0dbd0" }}>
                  <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
                    {isSignupIntent ? (
                      <>
                        Already have an account?{" "}
                        <Link to={`/auth${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`} className="font-semibold underline cursor-pointer" style={{ color: "var(--color-learn)" }}>
                          Sign in
                        </Link>
                      </>
                    ) : (
                      <>
                        Don&apos;t have an account?{" "}
                        <Link to={`/auth?intent=signup${returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""}`} className="font-semibold underline cursor-pointer" style={{ color: "var(--color-learn)" }}>
                          Create one free
                        </Link>
                      </>
                    )}
                  </p>
                </div>
              </>
            )}

            {/* ── Step 2: Code entry ── */}
            {step === "code-entry" && (
              <div className="text-center">
                <div className="w-16 h-16 flex items-center justify-center rounded-full mx-auto mb-5" style={{ background: `${palette.learn}18` }}>
                  <i className="ri-mail-check-line text-2xl" style={{ color: palette.learn }} />
                </div>
                <h1 className="font-bold text-2xl mb-1" style={{ color: "var(--color-ink)" }}>{isSignupIntent ? "Check your email to finish" : "Check your email"}</h1>
                <p className="text-sm mb-1" style={{ color: "var(--color-ink-muted)" }}>We sent a 6-digit code to</p>
                <p className="text-sm font-bold mb-8 px-3 py-1.5 rounded-lg inline-block" style={{ color: "#1c2b1e", background: "#f0ece4", border: "1px solid #e0dbd0" }}>{email}</p>

                <div className="flex gap-2 justify-center mb-5">
                  {code.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { inputRefs.current[i] = el; }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleCodeInput(i, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(i, e)}
                      onFocus={(e) => e.target.select()}
                      autoComplete="one-time-code"
                      data-lpignore="true"
                      data-form-type="other"
                      className="w-12 h-16 text-center text-2xl font-bold rounded-xl focus:outline-none transition-all cursor-text"
                      style={{
                        background: "#ffffff",
                        border: codeError ? "2px solid var(--color-danger)" : digit ? `2px solid ${palette.learn}` : "1px solid #d0cbc0",
                        color: "#1c2b1e",
                      }}
                    />
                  ))}
                </div>

                {codeError && codeError !== "__EXPIRED__" && <p className="text-[var(--color-danger)] text-xs mb-3">{codeError}</p>}

                {/* Session health indicator — 403 expired OTP */}
                {codeError === "__EXPIRED__" && (
                  <div className="rounded-xl p-4 mb-3 flex flex-col gap-2.5" style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.2)" }}>
                    <div className="flex items-center gap-2">
                      <i className="ri-time-line text-sm" style={{ color: "var(--color-danger)" }} />
                      <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Code expired</p>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      OTP codes expire after 10 minutes. Request a new one and enter it straight away.
                    </p>
                    <button
                      onClick={async () => {
                        const now = Date.now();
                        const elapsed = now - lastSentAtRef.current;
                        if (elapsed < 3000) {
                          setCodeError("Please wait a moment before requesting another code.");
                          return;
                        }
                        setCodeError(null);
                        setCode(["", "", "", "", "", ""]);
                        const { error } = await signInWithOtpCode(email.trim());
                        lastSentAtRef.current = Date.now();
                        if (!error) { startCooldown(); inputRefs.current[0]?.focus(); }
                        else { setCodeError(error); }
                      }}
                      disabled={resendCooldown > 0}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                      style={{ background: palette.learn }}
                    >
                      <i className="ri-mail-send-line" />
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Send a new code"}
                    </button>
                  </div>
                )}

                {code.every((d) => d !== "") && !verifyLoading && (
                  <button
                    onClick={() => handleVerify()}
                    className="w-full text-white font-semibold text-sm py-3.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap mb-5"
                    style={{ background: palette.learn }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                  >
                    {isSignupIntent ? "Verify & Create Account" : "Verify & Sign In"}
                  </button>
                )}

                {verifyLoading && (
                  <div className="flex items-center justify-center gap-2 mb-5">
                    <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: `${palette.learn}30`, borderTopColor: palette.learn }} />
                    <span className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Verifying...</span>
                  </div>
                )}

                <p className="text-xs mb-5 leading-relaxed" style={{ color: "#a0b0a4" }}>
                  The code expires in 10 minutes.<br />Check your spam folder if you don't see it.
                </p>

                <div className="flex items-center justify-center gap-4 text-sm">
                  <button
                    onClick={handleResend}
                    disabled={resendCooldown > 0}
                    className="transition-colors cursor-pointer disabled:cursor-not-allowed"
                    style={{ color: resendCooldown > 0 ? "#a0b0a4" : palette.learn }}
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                  </button>
                  <span style={{ color: "#d0cbc0" }}>·</span>
                  <button
                    onClick={() => { setStep("choose"); setCode(["", "", "", "", "", ""]); setCodeError(null); }}
                    className="transition-colors cursor-pointer"
                    style={{ color: "var(--color-ink-muted)" }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#1c2b1e"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }}
                  >
                    Change email
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer strip */}
        <div className="px-6 py-4 flex items-center justify-between flex-wrap gap-3" style={{ borderTop: "1px solid #e0dbd0" }}>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="text-xs cursor-pointer transition-colors" style={{ color: "#a0b0a4" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}>Privacy</Link>
            <Link to="/terms" className="text-xs cursor-pointer transition-colors" style={{ color: "#a0b0a4" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}>Terms</Link>
            <Link to="/support" className="text-xs cursor-pointer transition-colors" style={{ color: "#a0b0a4" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}>Support</Link>
          </div>
          <Link to="/" className="text-xs cursor-pointer transition-colors" style={{ color: "#a0b0a4" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6b7c6e"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#a0b0a4"; }}>
            &larr; Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
