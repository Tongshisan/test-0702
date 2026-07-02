import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getEmailSuggestion } from "@/lib/authHelpers";

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  contextMessage?: string;
  onSuccess?: () => void;
}

type Step = "choose" | "code-entry" | "success";

const T = {
  accent: "var(--color-learn)",
  accentHover: "color-mix(in srgb, var(--color-learn) 80%, black)",
  bg: "#f8f6f1",
  cardBg: "#ffffff",
  border: "#e0dbd0",
  text: "#1c2b1e",
  textMuted: "#6b7c6e",
  textFaint: "#a0b0a4",
};

export default function LoginModal({ open, onClose, contextMessage, onSuccess }: LoginModalProps) {
  const { signInWithGoogle, signInWithOtpCode, verifyOtpCode, user } = useAuth();
  const [step, setStep] = useState<Step>("choose");
  const [email, setEmail] = useState("");
  const [isNewUser, setIsNewUser] = useState(false);
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [emailLoading, setEmailLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [cantGetInOpen, setCantGetInOpen] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const successFiredRef = useRef(false);

  // Auto-close if user becomes authenticated while modal is open (handles race
  // conditions where onAuthStateChange fires before verifyOtpCode resolves)
  useEffect(() => {
    if (!open || !user) return;
    if (successFiredRef.current) return;
    successFiredRef.current = true;
    const fromSignup = sessionStorage.getItem("offgrid_from_signup") === "1";
    setIsNewUser(fromSignup);
    setVerifyLoading(false);
    setStep("success");
    setTimeout(() => { handleClose(); onSuccess?.(); }, 900);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, open]);

  // Email typo detection
  useEffect(() => {
    if (email.includes("@")) {
      setEmailSuggestion(getEmailSuggestion(email));
    } else {
      setEmailSuggestion(null);
    }
  }, [email]);

  useEffect(() => {
    if (step === "code-entry") {
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    }
  }, [step]);

  useEffect(() => {
    return () => { if (cooldownRef.current) clearInterval(cooldownRef.current); };
  }, []);

  if (!open) return null;

  const startCooldown = () => {
    setResendCooldown(60);
    cooldownRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) { if (cooldownRef.current) clearInterval(cooldownRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setEmailLoading(true);
    setEmailError(null);
    const { error } = await signInWithOtpCode(email.trim());
    setEmailLoading(false);
    if (error) {
      setEmailError(error);
    } else {
      setStep("code-entry");
      startCooldown();
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setCodeError(null);
    setCode(["", "", "", "", "", ""]);
    const { error } = await signInWithOtpCode(email.trim());
    if (!error) { startCooldown(); inputRefs.current[0]?.focus(); }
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
    if (digit && index === 5) {
      const fullCode = newCode.join("");
      if (fullCode.length === 6) handleVerify(fullCode);
    }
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
    // If the user watcher already fired (race condition), don't double-close
    if (successFiredRef.current) return;
    setVerifyLoading(false);
    if (error) {
      setCodeError("That code didn't work — try requesting a fresh one.");
      setCode(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } else {
      successFiredRef.current = true;
      const fromSignup = sessionStorage.getItem("offgrid_from_signup") === "1";
      setIsNewUser(fromSignup);
      setStep("success");
      setTimeout(() => { handleClose(); onSuccess?.(); }, 900);
    }
  };

  const handleClose = () => {
    setStep("choose");
    setEmail("");
    setCode(["", "", "", "", "", ""]);
    setEmailError(null);
    setCodeError(null);
    setEmailSuggestion(null);
    setResendCooldown(0);
    setGoogleLoading(false);
    setCantGetInOpen(false);
    successFiredRef.current = false;
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    // Temporarily disabled — coming soon
    await new Promise((resolve) => setTimeout(resolve, 800));
    setGoogleLoading(false);
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center backdrop-blur-sm"
      style={{ background: "rgba(28,43,30,0.6)" }}
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        className="w-full max-w-md mx-4 rounded-2xl overflow-hidden"
        style={{ background: T.cardBg, border: `1px solid ${T.border}` }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4" style={{ borderBottom: `1px solid ${T.border}` }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
              <i className="ri-leaf-line text-base" style={{ color: T.accent }} />
            </div>
            <div>
              <h2 className="font-bold text-lg" style={{ color: T.text }}>Sign in</h2>
              <p className="text-xs" style={{ color: T.textFaint }}>Save your work across all devices</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ color: T.textFaint }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 8%, transparent)"; (e.currentTarget as HTMLElement).style.color = T.text; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = T.textFaint; }}
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="px-6 pb-6 pt-5">
          {/* Context message */}
          {contextMessage && step === "choose" && (
            <div className="flex items-center gap-3 rounded-xl px-4 py-3 mb-5" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, transparent)" }}>
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                <i className="ri-lock-line text-sm" style={{ color: T.accent }} />
              </div>
              <p className="text-sm" style={{ color: T.textMuted }}>{contextMessage}</p>
            </div>
          )}

          {/* ── Step 1: Email entry ── */}
          {step === "choose" && (
            <>
              <form onSubmit={handleSendCode} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none transition-colors"
                    style={{ background: T.bg, border: `1px solid ${T.border}`, color: T.text }}
                    onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "color-mix(in srgb, var(--color-learn) 60%, transparent)"; }}
                    onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                    required
                    autoFocus
                    autoComplete="email"
                    data-lpignore="true"
                    data-form-type="other"
                  />
                  {/* Typo suggestion */}
                  {emailSuggestion && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs" style={{ background: "rgba(232,160,32,0.08)", border: "1px solid rgba(232,160,32,0.25)" }}>
                      <i className="ri-error-warning-line flex-shrink-0" style={{ color: "#e8a020" }} />
                      <span style={{ color: T.textMuted }}>
                        Did you mean{" "}
                        <button type="button" onClick={() => { setEmail(emailSuggestion); setEmailSuggestion(null); }} className="font-bold underline cursor-pointer" style={{ color: "var(--color-learn)" }}>
                          {emailSuggestion}
                        </button>?
                      </span>
                      <button type="button" onClick={() => setEmailSuggestion(null)} className="ml-auto cursor-pointer" style={{ color: T.textFaint }}>
                        <i className="ri-close-line text-xs" />
                      </button>
                    </div>
                  )}
                </div>
                {emailError && <p className="text-[var(--color-danger)] text-xs">{emailError}</p>}
                <button
                  type="submit"
                  disabled={emailLoading}
                  className="w-full text-white font-semibold text-sm py-3 rounded-xl transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  style={{ background: T.accent }}
                  onMouseEnter={(e) => { if (!emailLoading) (e.currentTarget as HTMLElement).style.background = T.accentHover; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = T.accent; }}
                >
                  {emailLoading ? "Sending code..." : "Send Sign-in Code"}
                </button>
              </form>

              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px" style={{ background: T.border }} />
                <span className="text-xs" style={{ color: T.textFaint }}>or</span>
                <div className="flex-1 h-px" style={{ background: T.border }} />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading}
                className="w-full flex items-center justify-center gap-3 font-semibold text-sm py-3 rounded-xl transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                style={{ background: T.bg, border: `1px solid ${T.border}`, color: T.textMuted }}
                onMouseEnter={(e) => { if (!googleLoading) (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = T.bg; }}
              >
                <svg className="w-4 h-4 flex-shrink-0 opacity-50" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span className="opacity-60">Google sign-in — coming soon</span>
                <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: T.accent }}>
                  Soon
                </span>
              </button>

              <p className="text-xs text-center mt-4" style={{ color: T.textFaint }}>
                No password needed — we'll email you a 6-digit sign-in code.
              </p>

              {/* Can't get in? */}
              <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${T.border}` }}>
                <button
                  type="button"
                  onClick={() => setCantGetInOpen((v) => !v)}
                  className="flex items-center gap-2 text-xs cursor-pointer transition-colors w-full"
                  style={{ color: T.textFaint }}
                >
                  <i className="ri-question-line text-sm" style={{ color: cantGetInOpen ? T.accent : T.textFaint }} />
                  <span style={{ color: cantGetInOpen ? T.accent : T.textFaint }}>Can't get in?</span>
                  <i className={`${cantGetInOpen ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} ml-auto text-sm`} />
                </button>
                {cantGetInOpen && (
                  <div className="mt-3 rounded-xl p-4 flex flex-col gap-3" style={{ background: "#f0ece4", border: `1px solid ${T.border}` }}>
                    {[
                      { icon: "ri-mail-line", title: "Not sure which email you used?", body: "Try each email you own — we'll send a code if it matches, nothing if it doesn't." },
                      { icon: "ri-spam-2-line", title: "Code not arriving?", body: "Check spam/junk. The email comes from noreply@mail.app.supabase.io — add it to contacts." },
                    ].map((item) => (
                      <div key={item.title} className="flex items-start gap-2.5">
                        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <i className={`${item.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
                        </div>
                        <div>
                          <p className="text-xs font-bold mb-0.5" style={{ color: T.text }}>{item.title}</p>
                          <p className="text-xs leading-relaxed" style={{ color: T.textMuted }}>{item.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ── Step 2: Code entry ── */}
          {step === "code-entry" && (
            <div className="text-center">
              <div className="w-14 h-14 flex items-center justify-center rounded-full mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                <i className="ri-mail-check-line text-2xl" style={{ color: T.accent }} />
              </div>
              <h3 className="font-bold text-lg mb-1" style={{ color: T.text }}>Check your email</h3>
              <p className="text-sm mb-1" style={{ color: T.textMuted }}>We sent a 6-digit code to</p>
              <p className="text-sm font-semibold mb-6" style={{ color: T.accent }}>{email}</p>

              <div className="flex gap-2 justify-center mb-4">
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
                    className="w-11 h-14 text-center text-xl font-bold rounded-xl focus:outline-none transition-all cursor-text"
                    style={{
                      background: T.bg,
                      border: `1px solid ${codeError ? "#ef4444" : digit ? "color-mix(in srgb, var(--color-learn) 60%, transparent)" : T.border}`,
                      color: T.text,
                    }}
                  />
                ))}
              </div>

              {codeError && <p className="text-[var(--color-danger)] text-xs mb-3">{codeError}</p>}

              {code.every((d) => d !== "") && !verifyLoading && (
                <button
                  onClick={() => handleVerify()}
                  className="w-full text-white font-semibold text-sm py-3 rounded-xl transition-colors cursor-pointer whitespace-nowrap mb-4"
                  style={{ background: T.accent }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = T.accentHover; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = T.accent; }}
                >
                  Verify Code
                </button>
              )}

              {verifyLoading && (
                <div className="flex items-center justify-center gap-2 mb-4">
                  <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-learn) 30%, transparent)", borderTopColor: T.accent }} />
                  <span className="text-sm" style={{ color: T.textMuted }}>Verifying...</span>
                </div>
              )}

              <p className="text-xs mb-4" style={{ color: T.textFaint }}>
                Code expires in 10 minutes. Check spam if you don't see it.
              </p>

              <div className="flex items-center justify-center gap-4 text-sm">
                <button
                  onClick={handleResend}
                  disabled={resendCooldown > 0}
                  className="transition-colors cursor-pointer disabled:cursor-not-allowed"
                  style={{ color: resendCooldown > 0 ? T.textFaint : T.accent }}
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                </button>
                <span style={{ color: T.border }}>·</span>
                <button
                  onClick={() => { setStep("choose"); setCode(["", "", "", "", "", ""]); setCodeError(null); }}
                  className="transition-colors cursor-pointer"
                  style={{ color: T.textMuted }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = T.text; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = T.textMuted; }}
                >
                  Change email
                </button>
              </div>
            </div>
          )}

          {/* ── Step 3: Success — new vs returning ── */}
          {step === "success" && (
            <div className="text-center py-10">
              <div className="w-16 h-16 flex items-center justify-center rounded-full mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                <i className="ri-checkbox-circle-line text-3xl" style={{ color: T.accent }} />
              </div>
              <h3 className="font-bold text-lg mb-2" style={{ color: T.text }}>
                {isNewUser ? "Account created!" : "You're signed in!"}
              </h3>
              <p className="text-sm" style={{ color: T.textMuted }}>
                {isNewUser ? "Let's get your first setup going." : "Welcome back — picking up where you left off."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
