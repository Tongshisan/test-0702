import { useState } from "react";
import { useSecuritySettings } from "@/hooks/useSecuritySettings";
import TOTPSetupModal from "@/components/feature/TOTPSetupModal";

export default function SecurityPanel() {
  const { settings, auditLog, anomalies, identities, identityLoading, loading, updateSettings, logSecurityEvent, refresh } = useSecuritySettings();
  const [showTOTPModal, setShowTOTPModal] = useState(false);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [showIdentities, setShowIdentities] = useState(true);

  if (loading) {
    return (
      <div className="rounded-xl border border-gray-100 bg-white p-6">
        <div className="h-4 w-32 animate-pulse rounded bg-gray-200" />
      </div>
    );
  }

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <i className="ri-error-warning-fill" style={{ color: "var(--color-danger)" }} />;
      case "warning":
        return <i className="ri-alert-line" style={{ color: "var(--color-warning)" }} />;
      default:
        return <i className="ri-information-line text-blue-500" />;
    }
  };

  const getEventIcon = (eventType: string) => {
    if (eventType.includes("login")) return <i className="ri-login-box-line" />;
    if (eventType.includes("logout")) return <i className="ri-logout-box-line" />;
    if (eventType.includes("totp")) return <i className="ri-shield-check-line" />;
    if (eventType.includes("password")) return <i className="ri-key-line" />;
    if (eventType.includes("block")) return <i className="ri-forbid-line" />;
    if (eventType.includes("report")) return <i className="ri-flag-line" />;
    if (eventType.includes("identity")) return <i className="ri-shield-user-line" />;
    if (eventType.includes("link")) return <i className="ri-link-m" />;
    if (eventType.includes("unlink")) return <i className="ri-link-unlink-m" />;
    return <i className="ri-shield-line" />;
  };

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case "email": return <i className="ri-mail-line" style={{ color: "var(--color-success)" }} />;
      case "google": return <i className="ri-google-fill text-blue-500" />;
      default: return <i className="ri-shield-user-line text-gray-500" />;
    }
  };

  const getProviderColor = (provider: string) => {
    switch (provider) {
      case "email": return "text-[var(--color-success)]";
      case "google": return "text-blue-500";
      default: return "text-gray-500";
    }
  };

  const getProviderBg = (provider: string) => {
    switch (provider) {
      case "email": return "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]";
      case "google": return "bg-blue-50";
      default: return "bg-gray-50";
    }
  };

  return (
    <div className="space-y-6">
      {/* Security Status */}
      <div className="rounded-xl border border-gray-100 bg-white p-6">
        <h3 className="mb-4 text-base font-semibold text-gray-900">Security Status</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
              <i className="ri-shield-check-line" style={{ color: "var(--color-success)" }} />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900">Passwordless Auth</p>
              <p className="text-xs text-gray-500">Email OTP + Google OAuth</p>
            </div>
          </div>

          <div
            className={`flex items-center gap-3 rounded-lg p-4 ${
              settings?.totp_enabled ? "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]" : "bg-gray-50"
            }`}
          >
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-full ${
                settings?.totp_enabled ? "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)]" : "bg-gray-200"
              }`}
            >
              <i
                className={`${
                  settings?.totp_enabled ? "ri-shield-check-line" : "ri-shield-line text-gray-500"
                }`}
              />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">Two-Factor Auth</p>
              <p className="text-xs text-gray-500">
                {settings?.totp_enabled ? "Enabled" : "Not enabled — recommended"}
              </p>
            </div>
            <button
              onClick={() => setShowTOTPModal(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                settings?.totp_enabled
                  ? "text-white"
                  : "text-white"
              }`}
            >
              {settings?.totp_enabled ? "Manage" : "Enable"}
            </button>
          </div>

          <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
              <i className="ri-bell-line text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">Login Alerts</p>
              <p className="text-xs text-gray-500">
                {settings?.login_alerts_enabled ? "On — you'll be notified" : "Off"}
              </p>
            </div>
            <button
              onClick={() => updateSettings({ login_alerts_enabled: !settings?.login_alerts_enabled })}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                settings?.login_alerts_enabled ? "bg-[var(--color-success)]" : "bg-gray-300"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings?.login_alerts_enabled ? "left-6" : "left-0.5"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-100">
              <i className="ri-spy-line text-purple-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">Anomaly Detection</p>
              <p className="text-xs text-gray-500">
                {settings?.anomaly_detection_enabled ? "On — auto-detects" : "Off"}
              </p>
            </div>
            <button
              onClick={() =>
                updateSettings({ anomaly_detection_enabled: !settings?.anomaly_detection_enabled })
              }
              className={`relative h-6 w-11 rounded-full transition-colors ${
                settings?.anomaly_detection_enabled ? "bg-[var(--color-success)]" : "bg-gray-300"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings?.anomaly_detection_enabled ? "left-6" : "left-0.5"
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ── Sign-in Methods ── */}
      <div className="rounded-xl border border-gray-100 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">Sign-in Methods</h3>
          <button
            onClick={() => setShowIdentities(!showIdentities)}
            className="text-sm"
            style={{ color: "var(--color-success)" }}
          >
            {showIdentities ? "Hide" : "Show"}
          </button>
        </div>
        {showIdentities && (
          <>
            <p className="text-xs text-gray-500 mb-3">
              These are the ways you can sign in. Having at least two is recommended so you never get locked out of your account.
            </p>
            {identityLoading && (
              <div className="flex items-center gap-2 py-3">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600" />
                <span className="text-xs text-gray-500">Loading sign-in methods...</span>
              </div>
            )}
            <div className="space-y-2">
              {identities.map((identity) => (
                <div
                  key={identity.id}
                  className={`flex items-center justify-between rounded-lg ${getProviderBg(identity.provider)} p-3`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white">
                      {getProviderIcon(identity.provider)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900 capitalize">
                        {identity.provider === "email" ? "Email OTP" : identity.provider}
                      </p>
                      <p className="text-xs text-gray-500">
                        {identity.identity_data?.email ?? (identity.identity_data?.sub ? identity.identity_data.sub.slice(0, 12) + "..." : "Unknown")}
                        {identity.last_sign_in_at && (
                          <span className="ml-1">· Last used {new Date(identity.last_sign_in_at).toLocaleDateString()}</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    identity.provider === "email"
                      ? "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] text-[var(--color-success)]"
                      : identity.provider === "google"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-gray-100 text-gray-600"
                  }`}>
                    {identities.length >= 2 ? "Linked" : "Primary"}
                  </span>
                </div>
              ))}
              {identities.length === 0 && !identityLoading && (
                <p className="text-sm text-gray-500">No sign-in methods found. Refresh to try again.</p>
              )}
            </div>
            {identities.length < 2 && !identityLoading && (
              <div className="mt-3 rounded-lg p-3" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                <div className="flex items-start gap-2">
                  <i className="ri-error-warning-line mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-xs" style={{ color: "var(--color-warning)" }}>
                    You only have one sign-in method. If you lose access to it, you could get locked out of your account.
                    <button
                      onClick={() => refresh()}
                      className="ml-1 font-bold underline"
                    >
                      Refresh to check for updates
                    </button>
                    or go to Account Settings to add Google sign-in.
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Active Anomalies */}
      {anomalies.length > 0 && (
        <div className="rounded-xl p-6" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
          <h3 className="mb-3 flex items-center gap-2 text-base font-semibold" style={{ color: "color-mix(in srgb, var(--color-danger) 80%, transparent)" }}>
            <i className="ri-error-warning-line" />
            Security Alerts ({anomalies.length})
          </h3>
          <div className="space-y-2">
            {anomalies.map((anomaly) => (
              <div
                key={anomaly.id}
                className="flex items-start gap-3 rounded-lg bg-white p-3"
              >
                {getSeverityIcon(anomaly.severity)}
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {anomaly.anomaly_type === "new_device" && "New device detected"}
                    {anomaly.anomaly_type === "new_location" && "Login from new location"}
                    {anomaly.anomaly_type === "multiple_failures" && "Multiple failed login attempts"}
                    {anomaly.anomaly_type === "unusual_time" && "Unusual login time"}
                  </p>
                  <p className="text-xs text-gray-500">
                    {anomaly.location_approx || "Unknown location"} ·{" "}
                    {new Date(anomaly.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Security Audit Log */}
      <div className="rounded-xl border border-gray-100 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">Security Activity</h3>
          <button
            onClick={() => setShowAuditLog(!showAuditLog)}
            className="text-sm"
            style={{ color: "var(--color-success)" }}
          >
            {showAuditLog ? "Hide" : "View All"}
          </button>
        </div>

        {!showAuditLog && auditLog.length > 0 && (
          <div className="space-y-2">
            {auditLog.slice(0, 5).map((entry) => (
              <div key={entry.id} className="flex items-start gap-3 rounded-lg bg-gray-50 p-3">
                <span className="mt-0.5 text-gray-400">{getEventIcon(entry.event_type)}</span>
                <div className="flex-1">
                  <p className="text-sm text-gray-800">{entry.event_description}</p>
                  <p className="text-xs text-gray-500">
                    {entry.location_approx || "Unknown"} ·{" "}
                    {new Date(entry.created_at).toLocaleString()}
                  </p>
                </div>
                {entry.severity !== "info" && getSeverityIcon(entry.severity)}
              </div>
            ))}
          </div>
        )}

        {showAuditLog && (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {auditLog.map((entry) => (
              <div key={entry.id} className="flex items-start gap-3 rounded-lg bg-gray-50 p-3">
                <span className="mt-0.5 text-gray-400">{getEventIcon(entry.event_type)}</span>
                <div className="flex-1">
                  <p className="text-sm text-gray-800">{entry.event_description}</p>
                  <p className="text-xs text-gray-500">
                    {entry.ip_address || "Unknown IP"} · {entry.location_approx || "Unknown"} ·{" "}
                    {new Date(entry.created_at).toLocaleString()}
                  </p>
                </div>
                {entry.severity !== "info" && getSeverityIcon(entry.severity)}
              </div>
            ))}
            {auditLog.length === 0 && (
              <p className="text-sm text-gray-500">No security activity recorded yet.</p>
            )}
          </div>
        )}
      </div>

      <TOTPSetupModal isOpen={showTOTPModal} onClose={() => setShowTOTPModal(false)} />
    </div>
  );
}