import { useState } from "react";
import { useSecuritySettings } from "@/hooks/useSecuritySettings";

interface TOTPSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function TOTPSetupModal({ isOpen, onClose }: TOTPSetupModalProps) {
  const { setupTOTP, verifyTOTP, disableTOTP, settings } = useSecuritySettings();
  const [step, setStep] = useState<"intro" | "qr" | "verify" | "backup" | "disable">("intro");
  const [secret, setSecret] = useState("");
  const [otpauth, setOtpauth] = useState("");
  const [token, setToken] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    setLoading(true);
    setError("");
    const result = await setupTOTP();
    setLoading(false);
    if (result?.secret) {
      setSecret(result.secret);
      setOtpauth(result.otpauth);
      setStep("qr");
    } else {
      setError("Failed to generate setup. Try again.");
    }
  };

  const handleVerify = async () => {
    if (token.length !== 6) {
      setError("Enter the 6-digit code from your authenticator app");
      return;
    }
    setLoading(true);
    setError("");
    const result = await verifyTOTP(token);
    setLoading(false);
    if (result?.success) {
      setBackupCodes(result.backupCodes || []);
      setStep("backup");
    } else {
      setError(result?.error || "Invalid code. Check your authenticator app and try again.");
    }
  };

  const handleDisable = async () => {
    if (token.length !== 6) {
      setError("Enter your current 6-digit code to disable");
      return;
    }
    setLoading(true);
    setError("");
    const result = await disableTOTP(token);
    setLoading(false);
    if (result?.success) {
      onClose();
      setStep("intro");
      setToken("");
    } else {
      setError(result?.error || "Invalid code. Two-factor authentication remains enabled.");
    }
  };

  const copyBackupCodes = () => {
    navigator.clipboard.writeText(backupCodes.join("\n"));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">
            {settings?.totp_enabled ? "Two-Factor Authentication" : "Set Up Two-Factor Auth"}
          </h3>
          <button
            onClick={() => {
              onClose();
              setStep("intro");
              setError("");
              setToken("");
            }}
            className="text-gray-400 hover:text-gray-600"
          >
            <i className="ri-close-line text-xl" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] p-3 text-sm text-[var(--color-danger)]">
            <i className="ri-error-warning-line mr-1" />
            {error}
          </div>
        )}

        {step === "intro" && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Two-factor authentication adds an extra layer of security. Even if someone gets your password,
              they can&apos;t access your account without your authenticator app.
            </p>
            <div className="rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] p-3 text-sm text-[color-mix(in_srgb,var(--color-warning)_80%,transparent)]">
              <i className="ri-shield-check-line mr-1" />
              We recommend Google Authenticator, Authy, or Microsoft Authenticator.
            </div>
            {settings?.totp_enabled ? (
              <button
                onClick={() => setStep("disable")}
                className="w-full rounded-lg border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] px-4 py-2.5 text-sm font-medium text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]"
              >
                <i className="ri-shut-down-line mr-2" />
                Disable Two-Factor Auth
              </button>
            ) : (
              <button
                onClick={handleGenerate}
                disabled={loading}
                className="w-full rounded-lg bg-[var(--color-success)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[color-mix(in_srgb,var(--color-success)_80%,transparent)] disabled:opacity-50"
              >
                {loading ? (
                  <i className="ri-loader-4-line animate-spin" />
                ) : (
                  <>
                    <i className="ri-qr-code-line mr-2" />
                    Set Up Authenticator
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {step === "qr" && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Scan this QR code with your authenticator app, or enter the secret key manually.
            </p>
            <div className="flex justify-center">
              <div className="rounded-lg bg-gray-100 p-4">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(otpauth)}`}
                  alt="QR Code for authenticator setup"
                  className="h-48 w-48"
                />
              </div>
            </div>
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs text-gray-500">Secret key (manual entry):</p>
              <p className="mt-1 font-mono text-sm text-gray-800 break-all">{secret}</p>
            </div>
            <button
              onClick={() => setStep("verify")}
              className="w-full rounded-lg bg-[var(--color-success)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[color-mix(in_srgb,var(--color-success)_80%,transparent)]"
            >
              I&apos;ve Scanned It — Continue
            </button>
          </div>
        )}

        {step === "verify" && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Enter the 6-digit code from your authenticator app to confirm it&apos;s working.
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={token}
              onChange={(e) => setToken(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="w-full rounded-lg border border-gray-200 px-4 py-3 text-center text-2xl font-mono tracking-widest focus:border-[var(--color-success)] focus:outline-none"
            />
            <button
              onClick={handleVerify}
              disabled={loading || token.length !== 6}
              className="w-full rounded-lg bg-[var(--color-success)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[color-mix(in_srgb,var(--color-success)_80%,transparent)] disabled:opacity-50"
            >
              {loading ? <i className="ri-loader-4-line animate-spin" /> : "Verify & Enable"}
            </button>
          </div>
        )}

        {step === "backup" && (
          <div className="space-y-4">
            <div className="rounded-lg bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] p-3 text-sm text-[color-mix(in_srgb,var(--color-success)_80%,transparent)]">
              <i className="ri-check-line mr-1" />
              Two-factor authentication is now enabled!
            </div>
            <p className="text-sm text-gray-600">
              <strong>Save these backup codes.</strong> If you lose your authenticator app, you&apos;ll need one of these to access your account.
            </p>
            <div className="rounded-lg bg-gray-50 p-4">
              <div className="grid grid-cols-2 gap-2">
                {backupCodes.map((code, i) => (
                  <code key={i} className="font-mono text-sm text-gray-700">{code}</code>
                ))}
              </div>
            </div>
            <button
              onClick={copyBackupCodes}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <i className="ri-file-copy-line mr-2" />
              Copy Backup Codes
            </button>
            <button
              onClick={() => {
                onClose();
                setStep("intro");
                setToken("");
              }}
              className="w-full rounded-lg bg-[var(--color-success)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[color-mix(in_srgb,var(--color-success)_80%,transparent)]"
            >
              Done — I&apos;ve Saved Them
            </button>
          </div>
        )}

        {step === "disable" && (
          <div className="space-y-4">
            <div className="rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] p-3 text-sm text-[var(--color-danger)]">
              <i className="ri-alert-line mr-1" />
              Disabling two-factor authentication makes your account less secure.
            </div>
            <p className="text-sm text-gray-600">
              Enter your current 6-digit code from your authenticator app to confirm.
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={token}
              onChange={(e) => setToken(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="w-full rounded-lg border border-gray-200 px-4 py-3 text-center text-2xl font-mono tracking-widest focus:border-[var(--color-danger)] focus:outline-none"
            />
            <button
              onClick={handleDisable}
              disabled={loading || token.length !== 6}
              className="w-full rounded-lg bg-[var(--color-danger)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[color-mix(in_srgb,var(--color-danger)_80%,transparent)] disabled:opacity-50"
            >
              {loading ? <i className="ri-loader-4-line animate-spin" /> : "Disable 2FA"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}